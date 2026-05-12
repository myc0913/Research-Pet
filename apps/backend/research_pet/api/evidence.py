"""Evidence and context pack API endpoints.

GET /api/documents/{document_id}/context-pack
GET /api/documents/{document_id}/evidence
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException

from research_pet.core.paths import get_paths
from research_pet.repositories.document_repo import DocumentRepository
from research_pet.services.context_pack_service import build_context_pack

logger = logging.getLogger("research_pet")
router = APIRouter(prefix="/api/documents", tags=["evidence"])


def _get_repo() -> DocumentRepository:
    return DocumentRepository(str(get_paths().data_dir))


@router.get("/{document_id}/context-pack")
async def get_context_pack(document_id: str):
    """Build and return a context pack for a parsed document.

    Each entry includes a stable evidence_id, chunk_id, page range,
    short excerpt, full text, and token estimate.
    """
    repo = _get_repo()

    doc = repo.get_document(document_id)
    if doc is None:
        raise HTTPException(status_code=404, detail="文档不存在。")

    try:
        pack = build_context_pack(document_id=document_id, repo=repo)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return pack.model_dump()


@router.get("/{document_id}/evidence")
async def get_evidence_refs(document_id: str):
    """Return all evidence references for a document's context pack entries.

    This is a lightweight endpoint that returns only the stable evidence
    metadata (evidence_id, chunk_id, page, excerpt) without full text.
    """
    repo = _get_repo()

    doc = repo.get_document(document_id)
    if doc is None:
        raise HTTPException(status_code=404, detail="文档不存在。")

    try:
        pack = build_context_pack(document_id=document_id, repo=repo)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    refs = [
        {
            "evidence_id": e.evidence_id,
            "document_id": e.document_id,
            "version_id": e.version_id,
            "chunk_id": e.chunk_id,
            "page_start": e.page_start,
            "page_end": e.page_end,
            "element_type": e.element_type,
            "excerpt": e.excerpt,
            "token_estimate": e.token_estimate,
        }
        for e in pack.entries
    ]

    return {
        "document_id": document_id,
        "version_id": pack.version_id,
        "total_entries": len(refs),
        "refs": refs,
    }
