"""Quick summary schemas."""

from __future__ import annotations

from datetime import datetime, timezone

from pydantic import BaseModel, Field


class QuickSummary(BaseModel):
    document_id: str
    version_id: str
    title_or_filename: str
    one_sentence_summary: str
    research_problem: str = ""
    method_overview: str = ""
    key_contributions: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    confidence_note: str = ""
    provider: str = ""
    model: str = ""
    token_usage: dict = Field(default_factory=dict)
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class SummarizeRequest(BaseModel):
    provider_name: str = Field(default="openai")
    model: str = Field(default="gpt-4.1-mini")
    base_url: str = Field(default="")
    api_key: str = Field(default="")


class SummarizeResponse(BaseModel):
    summary: QuickSummary | None = None
    diagnostics: dict = Field(default_factory=dict)
