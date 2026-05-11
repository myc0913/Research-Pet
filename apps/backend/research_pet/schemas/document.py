"""Document, DocumentVersion, and Chunk schemas."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Optional
from uuid import uuid4

from pydantic import BaseModel, Field


class DocumentStatus(str, Enum):
    IMPORTED = "imported"
    PARSED = "parsed"
    ERROR = "error"


class ChunkElementType(str, Enum):
    TEXT = "text"
    TABLE = "table"
    FIGURE_CAPTION = "figure_caption"


class Chunk(BaseModel):
    chunk_id: str = Field(default_factory=lambda: uuid4().hex[:12])
    document_id: str
    version_id: str
    text: str
    page_start: int
    page_end: int
    token_estimate: int = 0
    section_hint: Optional[str] = None
    element_type: str = "text"


class DocumentVersion(BaseModel):
    version_id: str = Field(default_factory=lambda: uuid4().hex[:12])
    document_id: str
    file_name: str
    file_path: str
    file_sha256: str
    file_size: int
    page_count: int = 0
    parser_version: str = "pymupdf-1.0"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class Document(BaseModel):
    document_id: str = Field(default_factory=lambda: uuid4().hex[:12])
    title: str
    file_name: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    current_version_id: Optional[str] = None
    status: str = DocumentStatus.IMPORTED.value
    user_tags: list[str] = Field(default_factory=list)


class DocumentDetail(BaseModel):
    """Document with its current version and chunk count."""
    document: Document
    version: Optional[DocumentVersion] = None
    chunk_count: int = 0
