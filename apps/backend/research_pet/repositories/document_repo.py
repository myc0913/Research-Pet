"""JSON file persistence for documents, versions, and chunks.

Persists metadata under <data_dir>/documents/ as JSON files.
Designed for easy migration to SQLite later.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Optional

from research_pet.schemas.document import Chunk, Document, DocumentVersion
from research_pet.schemas.reading_report import ResearchReadingReport
from research_pet.schemas.summary import QuickSummary


class DocumentRepository:
    """CRUD operations for documents, versions, and chunks using JSON files."""

    def __init__(self, data_dir: str) -> None:
        self._base_dir = Path(data_dir) / "documents"
        self._base_dir.mkdir(parents=True, exist_ok=True)

    def _doc_dir(self, document_id: str) -> Path:
        return self._base_dir / document_id

    def _ensure_doc_dir(self, document_id: str) -> Path:
        d = self._doc_dir(document_id)
        d.mkdir(parents=True, exist_ok=True)
        return d

    def _read_json(self, path: Path) -> dict | list:
        if not path.exists():
            return {} if path.suffix == ".json" else []
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)

    def _write_json(self, path: Path, data: object) -> None:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2, default=str)

    # ── Documents ──────────────────────────────────────────────

    def save_document(self, doc: Document) -> None:
        self._ensure_doc_dir(doc.document_id)
        self._write_json(self._doc_dir(doc.document_id) / "document.json", doc.model_dump())

    def get_document(self, document_id: str) -> Optional[Document]:
        data = self._read_json(self._doc_dir(document_id) / "document.json")
        if not data:
            return None
        return Document(**data)

    def list_documents(self) -> list[Document]:
        docs: list[Document] = []
        if not self._base_dir.exists():
            return docs
        for entry in sorted(self._base_dir.iterdir(), key=lambda e: e.name, reverse=True):
            if entry.is_dir():
                doc = self.get_document(entry.name)
                if doc:
                    docs.append(doc)
        return docs

    def delete_document(self, document_id: str) -> None:
        import shutil
        doc_dir = self._doc_dir(document_id)
        if doc_dir.exists():
            shutil.rmtree(doc_dir)

    # ── Versions ───────────────────────────────────────────────

    def save_version(self, version: DocumentVersion) -> None:
        self._ensure_doc_dir(version.document_id)
        versions = self._read_json(self._doc_dir(version.document_id) / "versions.json")
        if isinstance(versions, dict):
            versions = []
        versions_list: list = list(versions)
        versions_list.append(version.model_dump())
        self._write_json(self._doc_dir(version.document_id) / "versions.json", versions_list)

    def get_version(self, version_id: str) -> Optional[DocumentVersion]:
        # Scan all document dirs (small scale; acceptable for JSON store)
        if not self._base_dir.exists():
            return None
        for doc_dir in self._base_dir.iterdir():
            if not doc_dir.is_dir():
                continue
            versions = self._read_json(doc_dir / "versions.json")
            if isinstance(versions, list):
                for v in versions:
                    if v.get("version_id") == version_id:
                        return DocumentVersion(**v)
        return None

    def get_versions_for_document(self, document_id: str) -> list[DocumentVersion]:
        versions_data = self._read_json(self._doc_dir(document_id) / "versions.json")
        if isinstance(versions_data, dict) and not versions_data:
            return []
        if not isinstance(versions_data, list):
            return []
        return [DocumentVersion(**v) for v in versions_data]

    def get_latest_version(self, document_id: str) -> Optional[DocumentVersion]:
        versions = self.get_versions_for_document(document_id)
        if not versions:
            return None
        return versions[-1]

    # ── Chunks ─────────────────────────────────────────────────

    def save_chunks(self, chunks: list[Chunk]) -> None:
        if not chunks:
            return
        doc_id = chunks[0].document_id
        self._ensure_doc_dir(doc_id)
        existing = self._read_json(self._doc_dir(doc_id) / "chunks.json")
        if isinstance(existing, dict):
            existing = []
        existing_list: list = list(existing)
        existing_list.extend([c.model_dump() for c in chunks])
        self._write_json(self._doc_dir(doc_id) / "chunks.json", existing_list)

    def get_chunks_for_document(self, document_id: str) -> list[Chunk]:
        data = self._read_json(self._doc_dir(document_id) / "chunks.json")
        if isinstance(data, dict) and not data:
            return []
        if not isinstance(data, list):
            return []
        return [Chunk(**c) for c in data]

    def get_chunk_count(self, document_id: str) -> int:
        return len(self.get_chunks_for_document(document_id))

    # ── Summaries ───────────────────────────────────────────────

    def save_summary(self, summary: QuickSummary) -> None:
        self._ensure_doc_dir(summary.document_id)
        self._write_json(
            self._doc_dir(summary.document_id) / "summary.json",
            summary.model_dump(),
        )

    def get_summary(self, document_id: str) -> Optional[QuickSummary]:
        data = self._read_json(self._doc_dir(document_id) / "summary.json")
        if isinstance(data, dict) and data:
            return QuickSummary(**data)
        return None

    # ── Reports ─────────────────────────────────────────────────

    def save_report(self, report: ResearchReadingReport) -> None:
        self._ensure_doc_dir(report.document_id)
        self._write_json(
            self._doc_dir(report.document_id) / "report.json",
            report.model_dump(),
        )

    def get_report(self, document_id: str) -> Optional[ResearchReadingReport]:
        data = self._read_json(self._doc_dir(document_id) / "report.json")
        if isinstance(data, dict) and data:
            return ResearchReadingReport(**data)
        return None
