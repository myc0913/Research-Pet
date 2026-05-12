"""Ask This Paper API endpoint.

POST /api/documents/{document_id}/ask
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException

from research_pet.schemas.ask_this_paper import AskRequest
from research_pet.services.ask_this_paper_service import ask_this_paper

logger = logging.getLogger("research_pet")
router = APIRouter(prefix="/api/documents", tags=["ask"])


@router.post("/{document_id}/ask")
async def ask_document(document_id: str, request: AskRequest):
    """Ask a question about a specific document and get an evidence-grounded answer."""
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="问题不能为空。")

    result = await ask_this_paper(document_id, request)

    if result.answer_status == "failed":
        raise HTTPException(
            status_code=400,
            detail=result.user_message or "回答生成失败。",
        )

    response = result.model_dump()
    # Remove diagnostics from normal response unless debug was requested
    if not request.debug:
        response.pop("diagnostics", None)
    return response
