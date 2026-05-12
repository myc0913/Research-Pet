"""Project business logic: CRUD, document-project relation, idempotent operations."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Optional

from research_pet.core.paths import get_paths
from research_pet.repositories.document_repo import DocumentRepository
from research_pet.repositories.project_repo import ProjectRepository
from research_pet.schemas.project import (
    Project,
    ProjectAddDocument,
    ProjectCreate,
    ProjectDetail,
    ProjectRemoveDocumentResponse,
)

logger = logging.getLogger("research_pet")


class ProjectServiceError(Exception):
    """Controlled service error with user-friendly message and error code."""

    def __init__(self, message: str, error_code: str = "PROJECT_ERROR") -> None:
        self.message = message
        self.error_code = error_code
        super().__init__(message)


class ProjectService:
    """Orchestrates project CRUD and document-project relations."""

    def __init__(
        self,
        project_repo: Optional[ProjectRepository] = None,
        doc_repo: Optional[DocumentRepository] = None,
    ) -> None:
        paths = get_paths()
        self._project_repo = project_repo or ProjectRepository(str(paths.data_dir))
        self._doc_repo = doc_repo or DocumentRepository(str(paths.data_dir))

    # ── Project CRUD ───────────────────────────────────────────

    def create_project(self, data: ProjectCreate) -> Project:
        project = Project(
            name=data.name.strip(),
            description=data.description.strip(),
        )
        self._project_repo.save_project(project)
        logger.info("Created project %s: %s", project.project_id, project.name)
        return project

    def list_projects(self) -> list[Project]:
        return self._project_repo.list_projects()

    def get_project_detail(self, project_id: str) -> ProjectDetail:
        project = self._project_repo.get_project(project_id)
        if project is None:
            raise ProjectServiceError(
                f"项目 {project_id} 未找到。",
                error_code="PROJECT_NOT_FOUND",
            )

        # Resolve document metadata for each document_id
        documents: list[dict] = []
        for doc_id in project.document_ids:
            doc = self._doc_repo.get_document(doc_id)
            if doc:
                documents.append({
                    "document_id": doc.document_id,
                    "title": doc.title,
                    "file_name": doc.file_name,
                    "status": doc.status,
                    "created_at": doc.created_at,
                })
            else:
                documents.append({
                    "document_id": doc_id,
                    "title": "文档已删除",
                    "file_name": "",
                    "status": "unknown",
                    "created_at": "",
                })

        return ProjectDetail(project=project, documents=documents)

    # ── Document-Project relations ─────────────────────────────

    def add_document_to_project(
        self, project_id: str, data: ProjectAddDocument,
    ) -> dict:
        """Add a document to a project. Idempotent: adding same document twice returns 'already_present'."""
        # Validate project exists
        if not self._project_repo.project_exists(project_id):
            raise ProjectServiceError(
                f"项目 {project_id} 未找到。",
                error_code="PROJECT_NOT_FOUND",
            )

        # Validate document exists
        doc = self._doc_repo.get_document(data.document_id)
        if doc is None:
            raise ProjectServiceError(
                f"文档 {data.document_id} 未找到。",
                error_code="DOCUMENT_NOT_FOUND",
            )

        added = self._project_repo.add_document_to_project(project_id, data.document_id)
        if added:
            logger.info("Added document %s to project %s", data.document_id, project_id)
            return {
                "project_id": project_id,
                "document_id": data.document_id,
                "added": True,
                "status": "added",
                "message": "文档已添加到项目。",
            }
        else:
            return {
                "project_id": project_id,
                "document_id": data.document_id,
                "added": False,
                "status": "already_present",
                "message": "文档已在项目中。",
            }

    def remove_document_from_project(
        self, project_id: str, document_id: str,
    ) -> ProjectRemoveDocumentResponse:
        """Remove a document from a project. Does NOT delete the document from the library."""
        if not self._project_repo.project_exists(project_id):
            raise ProjectServiceError(
                f"项目 {project_id} 未找到。",
                error_code="PROJECT_NOT_FOUND",
            )

        removed = self._project_repo.remove_document_from_project(project_id, document_id)
        if removed:
            logger.info("Removed document %s from project %s", document_id, project_id)
        return ProjectRemoveDocumentResponse(
            project_id=project_id,
            document_id=document_id,
            removed=removed,
        )
