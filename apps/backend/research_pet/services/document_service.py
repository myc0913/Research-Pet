"""Document import, parse, and listing business logic."""

from __future__ import annotations

import hashlib
import logging
import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from research_pet.core.paths import get_paths
from research_pet.repositories.document_repo import DocumentRepository
from research_pet.schemas.document import (
    Chunk,
    ChunkElementType,
    Document,
    DocumentDetail,
    DocumentStatus,
    DocumentVersion,
)

logger = logging.getLogger("research_pet")

ALLOWED_EXTENSIONS = {".pdf"}


class DocumentServiceError(Exception):
    """Controlled service error with user-friendly message and error code."""

    def __init__(self, message: str, error_code: str = "DOCUMENT_ERROR") -> None:
        self.message = message
        self.error_code = error_code
        super().__init__(message)


class DocumentService:
    """Orchestrates document import, parsing, and listing."""

    def __init__(self, repo: Optional[DocumentRepository] = None) -> None:
        paths = get_paths()
        self._repo = repo or DocumentRepository(str(paths.data_dir))
        self._raw_dir = paths.raw_documents_dir

    # ── Import ────────────────────────────────────────────────

    def import_pdf(
        self,
        file_content: bytes,
        original_filename: str,
    ) -> DocumentDetail:
        """Import a PDF: validate, checksum, copy to user data dir, create records."""
        filename = original_filename or "untitled.pdf"
        ext = Path(filename).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise DocumentServiceError(
                f"不支持的文件类型: {ext}。请上传 PDF 文件。",
                error_code="INVALID_FILE_TYPE",
            )

        if len(file_content) < 4 or file_content[:4] != b"%PDF":
            raise DocumentServiceError(
                "文件不是有效的 PDF 格式。",
                error_code="INVALID_PDF",
            )

        file_sha256 = hashlib.sha256(file_content).hexdigest()
        file_size = len(file_content)
        display_title = Path(filename).stem

        doc = Document(
            title=display_title,
            file_name=filename,
        )
        version = DocumentVersion(
            document_id=doc.document_id,
            file_name=filename,
            file_path="",  # filled after copy
            file_sha256=file_sha256,
            file_size=file_size,
        )
        doc.current_version_id = version.version_id

        # Copy raw file to user data dir
        raw_file_dir = self._raw_dir / doc.document_id / version.version_id
        raw_file_dir.mkdir(parents=True, exist_ok=True)
        raw_file_path = raw_file_dir / filename
        with open(raw_file_path, "wb") as f:
            f.write(file_content)
        version.file_path = str(raw_file_path)

        # Persist
        self._repo.save_document(doc)
        self._repo.save_version(version)

        logger.info(
            "Imported document %s: %s (%s bytes, sha256=%s)",
            doc.document_id, filename, file_size, file_sha256[:16],
        )

        return DocumentDetail(document=doc, version=version, chunk_count=0)

    # ── Parse ─────────────────────────────────────────────────

    def parse_document(self, document_id: str) -> DocumentDetail:
        """Parse an imported PDF: extract text, generate chunks, update status."""
        doc = self._repo.get_document(document_id)
        if doc is None:
            raise DocumentServiceError(
                f"文档不存在: {document_id}",
                error_code="DOCUMENT_NOT_FOUND",
            )

        if doc.status == DocumentStatus.ERROR.value:
            raise DocumentServiceError(
                "该文档解析失败，请重新导入。",
                error_code="DOCUMENT_IN_ERROR_STATE",
            )

        version = self._repo.get_latest_version(document_id)
        if version is None:
            raise DocumentServiceError(
                "文档版本记录缺失。",
                error_code="VERSION_NOT_FOUND",
            )

        file_path = version.file_path or self._resolve_file_path(doc, version)
        if not file_path or not Path(file_path).exists():
            raise DocumentServiceError(
                "PDF 文件丢失，请重新导入。",
                error_code="FILE_NOT_FOUND",
            )

        try:
            import fitz  # noqa: F401  # pymupdf
        except ImportError as exc:
            logger.error("PDF parser (fitz/PyMuPDF) not available: %s", exc)
            raise DocumentServiceError(
                "PDF 解析组件未安装(fitz/PyMuPDF)，请联系支持。",
                error_code="PARSER_NOT_AVAILABLE",
            )

        try:
            page_count, extracted_pages = self._extract_text(file_path)
        except Exception as e:
            logger.exception("PDF text extraction failed for %s", document_id)
            doc.status = DocumentStatus.ERROR.value
            doc.updated_at = datetime.now(timezone.utc).isoformat()
            self._repo.save_document(doc)
            raise DocumentServiceError(
                f"PDF 解析失败: {e}",
                error_code="PARSE_FAILED",
            )

        # Update version page_count
        version.page_count = page_count
        # Re-save version with updated page_count
        self._repo.save_version(version)

        # Generate chunks
        chunks = self._generate_chunks(
            document_id=document_id,
            version_id=version.version_id,
            extracted_pages=extracted_pages,
        )
        self._repo.save_chunks(chunks)

        doc.status = DocumentStatus.PARSED.value
        doc.updated_at = datetime.now(timezone.utc).isoformat()
        self._repo.save_document(doc)

        chunk_count = self._repo.get_chunk_count(document_id)
        logger.info(
            "Parsed document %s: %s pages, %s chunks",
            document_id, page_count, chunk_count,
        )

        return DocumentDetail(document=doc, version=version, chunk_count=chunk_count)

    # ── Listing / Detail ──────────────────────────────────────

    def list_documents(self) -> list[DocumentDetail]:
        docs = self._repo.list_documents()
        return [
            DocumentDetail(
                document=d,
                version=self._repo.get_latest_version(d.document_id),
                chunk_count=self._repo.get_chunk_count(d.document_id),
            )
            for d in docs
        ]

    def get_document_detail(self, document_id: str) -> DocumentDetail:
        doc = self._repo.get_document(document_id)
        if doc is None:
            raise DocumentServiceError(
                f"文档不存在: {document_id}",
                error_code="DOCUMENT_NOT_FOUND",
            )
        version = self._repo.get_latest_version(document_id)
        chunk_count = self._repo.get_chunk_count(document_id)
        return DocumentDetail(document=doc, version=version, chunk_count=chunk_count)

    def delete_document(self, document_id: str) -> None:
        doc = self._repo.get_document(document_id)
        if doc is None:
            raise DocumentServiceError(
                f"文档不存在: {document_id}",
                error_code="DOCUMENT_NOT_FOUND",
            )
        # Delete raw files
        raw_dir = self._raw_dir / document_id
        if raw_dir.exists():
            shutil.rmtree(raw_dir)
        # Delete metadata
        self._repo.delete_document(document_id)
        logger.info("Deleted document %s", document_id)

    # ── Text preview ──────────────────────────────────────────

    def get_text_preview(self, document_id: str, max_chars: int = 2000) -> str:
        chunks = self._repo.get_chunks_for_document(document_id)
        if not chunks:
            return ""
        combined = "\n".join(c.text for c in chunks)
        if len(combined) > max_chars:
            return combined[:max_chars] + "…"
        return combined

    # ── Internal helpers ──────────────────────────────────────

    def _resolve_file_path(self, doc: Document, version: DocumentVersion) -> Optional[str]:
        """Try to find the raw PDF file from known paths."""
        raw_subdir = self._raw_dir / doc.document_id / version.version_id
        if raw_subdir.exists():
            for f in raw_subdir.iterdir():
                if f.suffix.lower() == ".pdf":
                    return str(f)
        return None

    @staticmethod
    def _extract_text(file_path: str) -> tuple[int, list[str]]:
        """Extract text per page from a PDF using PyMuPDF. Returns (page_count, [page_text, ...])."""
        import fitz

        doc = fitz.open(file_path)
        try:
            if doc.is_encrypted:
                raise ValueError("PDF 文件已加密，无法解析。")
            if doc.needs_pass:
                raise ValueError("PDF 文件需要密码才能打开。")
            page_texts: list[str] = []
            for page in doc:
                page_texts.append(page.get_text() or "")
            page_count = len(doc)
            if page_count == 0:
                raise ValueError("PDF 文件没有页面。")
            all_empty = all(not t.strip() for t in page_texts)
            if all_empty:
                raise ValueError("PDF 文件中未检测到可提取的文本。可能是扫描件或图片型 PDF。")
            return page_count, page_texts
        finally:
            doc.close()

    @staticmethod
    def _generate_chunks(
        document_id: str,
        version_id: str,
        extracted_pages: list[str],
    ) -> list[Chunk]:
        """Generate page-aware chunks from extracted page texts."""
        chunks: list[Chunk] = []
        for i, page_text in enumerate(extracted_pages, start=1):
            text = page_text.strip()
            if not text:
                continue
            token_estimate = max(1, len(text) // 4)
            chunks.append(
                Chunk(
                    document_id=document_id,
                    version_id=version_id,
                    text=text,
                    page_start=i,
                    page_end=i,
                    token_estimate=token_estimate,
                    element_type=ChunkElementType.TEXT.value,
                )
            )
        return chunks
