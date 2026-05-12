"""Deep reading report schemas: ReportClaim, ResearchReadingReport.

Phase 3-B: LLM pipeline generates structured reports with evidence-bound claims.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional
from uuid import uuid4

from pydantic import BaseModel, Field

from research_pet.schemas.evidence import (
    ClaimType,
    ConfidenceLabel,
    EvidenceRef,
    ValidationStatus,
)


class ReportClaim(BaseModel):
    """A claim within a reading report section, bound to evidence refs."""

    claim_id: str = Field(default_factory=lambda: uuid4().hex[:12])
    text: str
    claim_type: ClaimType = ClaimType.GROUNDED_SUMMARY
    confidence_label: ConfidenceLabel = ConfidenceLabel.UNCERTAIN
    evidence_refs: list[EvidenceRef] = Field(default_factory=list)
    validation_status: str = ValidationStatus.WEAK.value
    user_visible: bool = True


class ImportantTerm(BaseModel):
    term: str
    definition: str = ""
    evidence_ids: list[str] = Field(default_factory=list)


class ResearchReadingReport(BaseModel):
    """A deep reading report generated from context pack + LLM, with validated claims."""

    report_id: str = Field(default_factory=lambda: uuid4().hex[:12])
    document_id: str
    version_id: str
    title: str = ""
    paper_type: str = "unknown"  # research / survey / theoretical / experimental / unknown

    # Pet-facing summary
    pet_summary: str = ""
    one_sentence_contribution: str = ""

    # Analysis
    research_problem: str = ""
    method_overview: str = ""

    # Claim sections
    key_contributions: list[ReportClaim] = Field(default_factory=list)
    experiments_and_results: list[ReportClaim] = Field(default_factory=list)
    limitations: list[ReportClaim] = Field(default_factory=list)
    open_questions: list[ReportClaim] = Field(default_factory=list)

    # Extras
    important_terms: list[ImportantTerm] = Field(default_factory=list)
    recommended_reading_order: list[str] = Field(default_factory=list)

    # Evidence summary
    evidence_summary: str = ""
    confidence_overview: dict = Field(default_factory=dict)

    # Meta
    status: str = "ready"  # ready / partial / failed
    provider: str = ""
    model: str = ""
    generated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

    # Developer diagnostics (hidden from normal UI)
    diagnostics: dict = Field(default_factory=dict)
