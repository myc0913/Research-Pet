"""Ask This Paper schemas: request, response, and LLM answer draft.

Phase 4-A: single-paper QA with evidence-grounded answers.
"""

from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field

from research_pet.schemas.evidence import EvidenceRef


class AskRequest(BaseModel):
    """Request to ask a question about the current paper."""

    question: str = Field(..., min_length=1, max_length=2000)
    provider_name: str = Field(default="openai")
    model: str = Field(default="gpt-4.1-mini")
    base_url: str = Field(default="")
    api_key: str = Field(default="")
    version_id: Optional[str] = None
    max_context_chunks: int = Field(default=15, ge=1, le=50)
    debug: bool = False


class CitedChunk(BaseModel):
    """Compact citation payload for a cited chunk."""

    evidence_id: str
    chunk_id: str
    page_start: int
    page_end: int
    excerpt: str = ""


class AskResponse(BaseModel):
    """Response to an Ask This Paper question."""

    document_id: str
    version_id: str
    question: str
    answer: str = ""
    answer_status: str = "insufficient_evidence"  # answered | insufficient_evidence | failed
    evidence_refs: list[EvidenceRef] = Field(default_factory=list)
    cited_chunks: list[CitedChunk] = Field(default_factory=list)
    user_message: str = ""
    pet_message: str = ""
    diagnostics: Optional[dict] = None


# ── LLM output schema ────────────────────────────────────────────────

class LLMAnswerDraft(BaseModel):
    """What we expect the LLM to return as JSON for a single-paper question."""

    answer: str = ""
    answerable: bool = False
    evidence_ids: list[str] = Field(default_factory=list)
    confidence_note: str = "insufficient_context"  # sufficient_context | partial_context | insufficient_context
