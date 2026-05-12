"""Evidence layer schemas: claim types, confidence labels, evidence refs, claims,
context pack entries, and the reading report skeleton.

Phase 3-A: backend foundation for evidence-traceable deep reading reports.
"""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Optional
from uuid import uuid4

from pydantic import BaseModel, Field


# ── Enums ─────────────────────────────────────────────────────────

class ClaimType(str, Enum):
    DIRECT_FACT = "direct_fact"
    GROUNDED_SUMMARY = "grounded_summary"
    MODEL_INFERENCE = "model_inference"
    EXTERNAL_RESULT = "external_result"
    USER_NOTE = "user_note"


class ConfidenceLabel(str, Enum):
    VERIFIED = "verified"
    AI_GENERATED = "ai_generated"
    EXTERNAL = "external"
    UNCERTAIN = "uncertain"
    INVALID = "invalid"


class ValidationStatus(str, Enum):
    VALID = "valid"
    WEAK = "weak"
    INVALID = "invalid"


class ElementType(str, Enum):
    TEXT = "text"
    TABLE = "table"
    FIGURE = "figure"
    CAPTION = "caption"
    METADATA = "metadata"
    EXTERNAL_API = "external_api"


# ── EvidenceRef ───────────────────────────────────────────────────

class EvidenceRef(BaseModel):
    """A stable reference to a piece of evidence from the document or external source."""

    evidence_id: str = Field(default_factory=lambda: uuid4().hex[:12])
    document_id: str
    version_id: str
    chunk_id: Optional[str] = None
    page: Optional[int] = None
    page_start: Optional[int] = None
    page_end: Optional[int] = None
    element_type: str = ElementType.TEXT.value
    excerpt: str = ""
    bbox: Optional[dict] = None
    source_api: Optional[str] = None
    source_url: Optional[str] = None
    doi: Optional[str] = None

    def is_local(self) -> bool:
        """True if this evidence ref comes from the local PDF (has chunk_id or page refs)."""
        return bool(self.chunk_id or self.page or self.page_start)


# ── Claim ─────────────────────────────────────────────────────────

class Claim(BaseModel):
    """A single claim extracted from or about the paper, bound to evidence refs."""

    claim_id: str = Field(default_factory=lambda: uuid4().hex[:12])
    document_id: str
    version_id: str
    text: str
    claim_type: ClaimType
    confidence_label: ConfidenceLabel = ConfidenceLabel.UNCERTAIN
    evidence_refs: list[EvidenceRef] = Field(default_factory=list)
    generated_by: str = ""  # e.g. "openai/gpt-4.1-mini"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    validation_status: str = ValidationStatus.WEAK.value
    user_visible: bool = True


# ── ContextPack ───────────────────────────────────────────────────

class ContextPackEntry(BaseModel):
    """A single entry in a context pack, derived from a chunk with a stable evidence_id."""

    evidence_id: str = Field(default_factory=lambda: uuid4().hex[:12])
    document_id: str
    version_id: str
    chunk_id: str
    page_start: int
    page_end: int
    element_type: str = ElementType.TEXT.value
    excerpt: str = ""  # first ~300 chars of the chunk text, safe for UI
    full_text: str = ""
    token_estimate: int = 0


class ContextPack(BaseModel):
    """A context pack built from all chunks of a document version.

    Each entry has a stable evidence_id so claims can reference these entries
    without depending on mutable chunk IDs.
    """

    document_id: str
    version_id: str
    entries: list[ContextPackEntry] = Field(default_factory=list)
    total_tokens: int = 0
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


# ── ResearchReadingReport (Phase 3-B skeleton) ────────────────────

class ResearchReadingReport(BaseModel):
    """Skeleton for a deep reading report. Will be populated in Phase 3-B."""

    document_id: str
    version_id: str
    title: str = ""
    generated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    provider: str = ""
    model: str = ""
    claims: list[Claim] = Field(default_factory=list)
    summary_sections: dict = Field(default_factory=dict)
    confidence_overview: dict = Field(default_factory=dict)
    diagnostics: dict = Field(default_factory=dict)
