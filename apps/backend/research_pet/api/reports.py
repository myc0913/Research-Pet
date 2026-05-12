"""Reading report API endpoints.

POST /api/documents/{document_id}/read
GET  /api/documents/{document_id}/report
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException

from research_pet.core.paths import get_paths
from research_pet.repositories.document_repo import DocumentRepository
from research_pet.services.reading_report_service import (
    ReadRequest,
    generate_reading_report,
)

logger = logging.getLogger("research_pet")
router = APIRouter(prefix="/api/documents", tags=["reports"])


@router.post("/{document_id}/read")
async def read_document(document_id: str, request: ReadRequest):
    """Generate a deep reading report for a parsed document."""
    result = await generate_reading_report(document_id, request)

    if result.diagnostics.get("status") in ("failed",):
        error_code = result.diagnostics.get("error_code", "unknown")
        message = result.diagnostics.get("message", "阅读报告生成失败")
        raise HTTPException(status_code=400, detail=message)

    return {
        "report": result.report.model_dump() if result.report else None,
        "diagnostics": result.diagnostics,
    }


@router.get("/{document_id}/report")
async def get_report(document_id: str):
    """Retrieve the latest reading report for a document."""
    repo = DocumentRepository(str(get_paths().data_dir))
    report = repo.get_report(document_id)
    if report is None:
        raise HTTPException(status_code=404, detail="该文档尚未生成阅读报告。")
    return report.model_dump()
