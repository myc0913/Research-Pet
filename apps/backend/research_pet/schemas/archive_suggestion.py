"""Archive suggestion schemas.

Phase 4-C: lightweight, deterministic, user-confirmed project suggestions
for the current document. No automatic writes, no persistence.
"""

from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field


class ArchiveSuggestionItem(BaseModel):
    """A single project suggestion for the current document."""

    project_id: str
    project_name: str
    reason: str
    confidence: str = Field(default="low")  # "high" | "medium" | "low"
    score: float = Field(default=0.0)
    already_added: bool = Field(default=False)
    matched_signals: list[str] = Field(default_factory=list)


class ArchiveSuggestionResponse(BaseModel):
    """Response for archive suggestion request."""

    document_id: str
    suggestions: list[ArchiveSuggestionItem] = Field(default_factory=list)
    suggestion_count: int = Field(default=0)
    status: str = Field(default="no_signal")  # "suggested" | "no_projects" | "no_signal" | "already_archived" | "failed"
    user_message: str = Field(default="")
    no_signal_reason: str = Field(
        default="",
        description="When status is no_signal: document_has_no_signals | no_overlap. Empty otherwise.",
    )
    diagnostics: dict = Field(
        default_factory=dict,
        description="Internal diagnostics: signal sources used, token counts, etc. Hidden from normal UI.",
    )
