"""Evidence validation rules.

Validates claims against the evidence rules defined in Phase 3-A acceptance gates.
Each validation function returns a (possibly mutated) claim and a list of issues.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field

from research_pet.schemas.evidence import (
    Claim,
    ClaimType,
    ConfidenceLabel,
    ValidationStatus,
)

logger = logging.getLogger("research_pet")


@dataclass
class ValidationResult:
    claim: Claim
    issues: list[str] = field(default_factory=list)


def validate_claim(claim: Claim) -> ValidationResult:
    """Run all applicable validation rules and return a corrected claim with issues."""
    issues: list[str] = []
    claim = claim.model_copy(deep=True)

    # ── Common: ensure defaults are sensible ──────────────────────
    if claim.claim_type == ClaimType.USER_NOTE:
        claim.confidence_label = ConfidenceLabel.UNCERTAIN
        claim.validation_status = ValidationStatus.WEAK
        return ValidationResult(claim=claim, issues=issues)

    # ── Direct fact ───────────────────────────────────────────────
    if claim.claim_type == ClaimType.DIRECT_FACT:
        claim = _validate_direct_fact(claim, issues)

    # ── Grounded summary ──────────────────────────────────────────
    elif claim.claim_type == ClaimType.GROUNDED_SUMMARY:
        claim = _validate_grounded_summary(claim, issues)

    # ── Model inference ───────────────────────────────────────────
    elif claim.claim_type == ClaimType.MODEL_INFERENCE:
        claim = _validate_model_inference(claim, issues)

    # ── External result ───────────────────────────────────────────
    elif claim.claim_type == ClaimType.EXTERNAL_RESULT:
        claim = _validate_external_result(claim, issues)

    # ── Final gate: invalid claims must not be user-visible ───────
    if claim.validation_status == ValidationStatus.INVALID:
        claim.user_visible = False

    return ValidationResult(claim=claim, issues=issues)


def _validate_direct_fact(claim: Claim, issues: list[str]) -> Claim:
    """direct_fact must have at least one local EvidenceRef with chunk_id or page refs."""
    local_refs = [r for r in claim.evidence_refs if r.is_local()]

    if not local_refs:
        issues.append(
            f"Claim {claim.claim_id}: direct_fact has no local evidence refs — marking invalid"
        )
        claim.validation_status = ValidationStatus.INVALID
        claim.confidence_label = ConfidenceLabel.INVALID
        claim.user_visible = False
        return claim

    # Has evidence → validated
    claim.validation_status = ValidationStatus.VALID
    claim.confidence_label = ConfidenceLabel.VERIFIED
    claim.user_visible = True
    return claim


def _validate_grounded_summary(claim: Claim, issues: list[str]) -> Claim:
    """grounded_summary should have at least two EvidenceRefs, or one strong local ref for MVP."""
    local_refs = [r for r in claim.evidence_refs if r.is_local()]
    total_refs = len(claim.evidence_refs)

    if total_refs == 0:
        issues.append(
            f"Claim {claim.claim_id}: grounded_summary has no evidence refs — marking weak/uncertain"
        )
        claim.validation_status = ValidationStatus.WEAK
        claim.confidence_label = ConfidenceLabel.UNCERTAIN
        return claim

    if total_refs == 1 and len(local_refs) == 1:
        # MVP rule: one strong local ref is acceptable
        claim.validation_status = ValidationStatus.VALID
        claim.confidence_label = ConfidenceLabel.VERIFIED
    elif total_refs >= 2:
        claim.validation_status = ValidationStatus.VALID
        claim.confidence_label = ConfidenceLabel.VERIFIED
    else:
        # One ref but not local (external) — weak
        claim.validation_status = ValidationStatus.WEAK
        claim.confidence_label = ConfidenceLabel.UNCERTAIN

    return claim


def _validate_model_inference(claim: Claim, issues: list[str]) -> Claim:
    """model_inference may have weak/no direct evidence but must be labeled ai_generated or uncertain."""
    if claim.confidence_label not in (
        ConfidenceLabel.AI_GENERATED,
        ConfidenceLabel.UNCERTAIN,
        ConfidenceLabel.INVALID,
    ):
        issues.append(
            f"Claim {claim.claim_id}: model_inference labeled as {claim.confidence_label.value} "
            f"— downgrading to ai_generated"
        )
        claim.confidence_label = ConfidenceLabel.AI_GENERATED

    # model_inference should never be "verified"
    if claim.confidence_label == ConfidenceLabel.VERIFIED:
        claim.confidence_label = ConfidenceLabel.AI_GENERATED

    if not claim.evidence_refs:
        claim.validation_status = ValidationStatus.WEAK
    else:
        claim.validation_status = ValidationStatus.WEAK  # model inference is always weak by nature

    return claim


def _validate_external_result(claim: Claim, issues: list[str]) -> Claim:
    """external_result must carry source_api/source_url/doi when used."""
    has_source = any(
        r.source_api or r.source_url or r.doi for r in claim.evidence_refs
    )

    if not has_source:
        issues.append(
            f"Claim {claim.claim_id}: external_result has no source_api/source_url/doi — marking weak"
        )
        claim.validation_status = ValidationStatus.WEAK
        claim.confidence_label = ConfidenceLabel.UNCERTAIN
    else:
        claim.validation_status = ValidationStatus.VALID
        claim.confidence_label = ConfidenceLabel.EXTERNAL

    return claim


def filter_user_visible(claims: list[Claim]) -> list[Claim]:
    """Return only claims that should be user-visible, after validation."""
    return [c for c in claims if c.user_visible and c.validation_status != ValidationStatus.INVALID]
