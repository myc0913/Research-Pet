"""Project and project-document relation schemas.

Phase 4-B: minimal project organization for document archiving.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional
from uuid import uuid4

from pydantic import BaseModel, Field


class ProjectCreate(BaseModel):
    """Request to create a new project."""

    name: str = Field(..., min_length=1, max_length=200)
    description: str = Field(default="")


class Project(BaseModel):
    """A user-created project that groups documents."""

    project_id: str = Field(default_factory=lambda: uuid4().hex[:12])
    name: str
    description: str = ""
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    document_ids: list[str] = Field(default_factory=list)


class ProjectDetail(BaseModel):
    """Project with resolved document metadata."""

    project: Project
    documents: list[dict] = Field(default_factory=list)


class ProjectAddDocument(BaseModel):
    """Request to add a document to a project."""

    document_id: str = Field(..., min_length=1)


class ProjectRemoveDocumentResponse(BaseModel):
    """Response after removing a document from a project."""

    project_id: str
    document_id: str
    removed: bool
