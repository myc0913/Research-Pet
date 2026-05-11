"""Summary API endpoints.

POST /api/documents/{document_id}/summarize
GET  /api/documents/{document_id}/summary
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException

from research_pet.core.paths import get_paths
from research_pet.repositories.document_repo import DocumentRepository
from research_pet.schemas.summary import SummarizeRequest
from research_pet.services.summarize_service import generate_summary

logger = logging.getLogger("research_pet")
router = APIRouter(prefix="/api/documents", tags=["summaries"])


@router.post("/{document_id}/summarize")
async def summarize_document(document_id: str, request: SummarizeRequest):
    """Generate a quick summary for a parsed document."""
    result = await generate_summary(document_id, request)

    if result.diagnostics.get("status") == "failed":
        error_code = result.diagnostics.get("error_code", "unknown")
        message = result.diagnostics.get("message", "总结生成失败")
        raise HTTPException(status_code=400, detail=message)

    return {
        "summary": result.summary.model_dump() if result.summary else None,
        "diagnostics": result.diagnostics,
    }


@router.get("/{document_id}/summary")
async def get_summary(document_id: str):
    """Retrieve a previously generated summary for a document."""
    repo = DocumentRepository(str(get_paths().data_dir))
    summary = repo.get_summary(document_id)
    if summary is None:
        raise HTTPException(status_code=404, detail="该文档尚未生成总结。")
    return summary.model_dump()
