"""Project API endpoints.

POST   /api/projects
GET    /api/projects
GET    /api/projects/{project_id}
POST   /api/projects/{project_id}/documents
DELETE /api/projects/{project_id}/documents/{document_id}
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException

from research_pet.schemas.project import ProjectAddDocument, ProjectCreate
from research_pet.services.project_service import ProjectService, ProjectServiceError

logger = logging.getLogger("research_pet")
router = APIRouter(prefix="/api/projects", tags=["projects"])


def _get_service() -> ProjectService:
    return ProjectService()


@router.post("")
async def create_project(data: ProjectCreate):
    """Create a new project."""
    if not data.name.strip():
        raise HTTPException(status_code=400, detail="项目名称不能为空。")
    service = _get_service()
    project = service.create_project(data)
    return project.model_dump()


@router.get("")
async def list_projects():
    """List all projects."""
    service = _get_service()
    projects = service.list_projects()
    return {
        "projects": [p.model_dump() for p in projects],
    }


@router.get("/{project_id}")
async def get_project(project_id: str):
    """Get project detail with resolved document metadata."""
    try:
        service = _get_service()
        detail = service.get_project_detail(project_id)
    except ProjectServiceError as e:
        raise HTTPException(status_code=404, detail=e.message)

    return {
        "project": detail.project.model_dump(),
        "documents": detail.documents,
    }


@router.post("/{project_id}/documents")
async def add_document_to_project(project_id: str, data: ProjectAddDocument):
    """Add a document to a project (idempotent)."""
    if not data.document_id.strip():
        raise HTTPException(status_code=400, detail="文档 ID 不能为空。")
    try:
        service = _get_service()
        result = service.add_document_to_project(project_id, data)
    except ProjectServiceError as e:
        status_code = 404 if e.error_code == "PROJECT_NOT_FOUND" else 400
        raise HTTPException(status_code=status_code, detail=e.message)

    return result


@router.delete("/{project_id}/documents/{document_id}")
async def remove_document_from_project(project_id: str, document_id: str):
    """Remove a document from a project. Does not delete the document itself."""
    try:
        service = _get_service()
        result = service.remove_document_from_project(project_id, document_id)
    except ProjectServiceError as e:
        raise HTTPException(status_code=404, detail=e.message)

    return result.model_dump()
