"""Archive suggestion API endpoint.

GET /api/documents/{document_id}/archive-suggestions

Returns lightweight, deterministic project suggestions for the current document.
Does NOT write any project-document relations.
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException

from research_pet.services.archive_suggestion_service import ArchiveSuggestionService

logger = logging.getLogger("research_pet")
router = APIRouter(tags=["archive-suggestions"])


def _get_service() -> ArchiveSuggestionService:
    return ArchiveSuggestionService()


@router.get("/api/documents/{document_id}/archive-suggestions")
async def get_archive_suggestions(document_id: str):
    """Get lightweight project suggestions for a document.

    Returns 0–3 suggested projects based on local text signals.
    No project-document relations are created by this endpoint.
    """
    try:
        service = _get_service()
        result = service.get_suggestions(document_id)
    except Exception:
        logger.exception("Archive suggestion failed for document %s", document_id)
        raise HTTPException(
            status_code=500,
            detail="归档建议生成失败，请稍后重试。",
        )

    # Map internal status to HTTP status where appropriate
    if result.status == "failed":
        status_code = 404 if "未找到" in result.user_message else 500
        raise HTTPException(status_code=status_code, detail=result.user_message)

    return result.model_dump()
