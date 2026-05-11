"""Document API endpoints.

POST   /api/documents/import
GET    /api/documents
GET    /api/documents/{document_id}
POST   /api/documents/{document_id}/parse
DELETE /api/documents/{document_id}
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, File, HTTPException, Query, UploadFile

from research_pet.services.document_service import DocumentService, DocumentServiceError

logger = logging.getLogger("research_pet")
router = APIRouter(prefix="/api/documents", tags=["documents"])


def _get_service() -> DocumentService:
    return DocumentService()


@router.post("/import")
async def import_document(file: UploadFile = File(...)):
    """Upload and import a PDF document."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="未提供文件名。")

    content = await file.read()

    try:
        service = _get_service()
        result = service.import_pdf(file_content=content, original_filename=file.filename)
    except DocumentServiceError as e:
        raise HTTPException(status_code=400, detail=e.message)

    return {
        "document_id": result.document.document_id,
        "title": result.document.title,
        "file_name": result.document.file_name,
        "status": result.document.status,
        "file_size": result.version.file_size if result.version else 0,
        "file_sha256": result.version.file_sha256 if result.version else "",
        "created_at": result.document.created_at,
    }


@router.post("/import-and-parse")
async def import_and_parse(file: UploadFile = File(...)):
    """Upload, import, and parse a PDF document in one step."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="未提供文件名。")

    content = await file.read()

    try:
        service = _get_service()
        imported = service.import_pdf(file_content=content, original_filename=file.filename)
        result = service.parse_document(imported.document.document_id)
    except DocumentServiceError as e:
        raise HTTPException(status_code=400, detail=e.message)

    return {
        "document_id": result.document.document_id,
        "title": result.document.title,
        "file_name": result.document.file_name,
        "status": result.document.status,
        "page_count": result.version.page_count if result.version else 0,
        "chunk_count": result.chunk_count,
        "file_size": result.version.file_size if result.version else 0,
        "created_at": result.document.created_at,
    }


@router.get("")
async def list_documents():
    """List all imported documents."""
    service = _get_service()
    details = service.list_documents()

    return {
        "documents": [
            {
                "document_id": d.document.document_id,
                "title": d.document.title,
                "file_name": d.document.file_name,
                "status": d.document.status,
                "page_count": d.version.page_count if d.version else 0,
                "chunk_count": d.chunk_count,
                "file_size": d.version.file_size if d.version else 0,
                "created_at": d.document.created_at,
            }
            for d in details
        ]
    }


@router.get("/{document_id}")
async def get_document(document_id: str):
    """Get document detail with text preview."""
    try:
        service = _get_service()
        detail = service.get_document_detail(document_id)
        text_preview = service.get_text_preview(document_id)
    except DocumentServiceError as e:
        raise HTTPException(status_code=404, detail=e.message)

    return {
        "document_id": detail.document.document_id,
        "title": detail.document.title,
        "file_name": detail.document.file_name,
        "status": detail.document.status,
        "created_at": detail.document.created_at,
        "updated_at": detail.document.updated_at,
        "page_count": detail.version.page_count if detail.version else 0,
        "chunk_count": detail.chunk_count,
        "file_size": detail.version.file_size if detail.version else 0,
        "file_sha256": detail.version.file_sha256 if detail.version else "",
        "text_preview": text_preview,
    }


@router.post("/{document_id}/parse")
async def parse_document(document_id: str):
    """Parse an already-imported document."""
    try:
        service = _get_service()
        result = service.parse_document(document_id)
    except DocumentServiceError as e:
        status_code = 404 if e.error_code == "DOCUMENT_NOT_FOUND" else 400
        raise HTTPException(status_code=status_code, detail=e.message)

    return {
        "document_id": result.document.document_id,
        "title": result.document.title,
        "status": result.document.status,
        "page_count": result.version.page_count if result.version else 0,
        "chunk_count": result.chunk_count,
    }


@router.delete("/{document_id}")
async def delete_document(document_id: str):
    """Delete a document and its associated files."""
    try:
        service = _get_service()
        service.delete_document(document_id)
    except DocumentServiceError as e:
        raise HTTPException(status_code=404, detail=e.message)

    return {"document_id": document_id, "deleted": True}
