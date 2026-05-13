"""Deep reading report generation service.

Pipeline:
  chunks → context pack → LLM prompt → JSON parse → schema validate
  → evidence binding → evidence validation → ResearchReadingReport artifact → persist
"""

from __future__ import annotations

import logging
import time
from typing import Optional

from pydantic import BaseModel, Field

from research_pet.core.llm_json import (
    ParseDiagnostics,
    build_repair_prompt,
    parse_llm_json,
)
from research_pet.core.response_language import build_response_language_instruction
from research_pet.providers.llm_client import ProviderError, chat_completion
from research_pet.repositories.document_repo import DocumentRepository
from research_pet.schemas.document import DocumentStatus
from research_pet.schemas.evidence import (
    ClaimType,
    ConfidenceLabel,
    EvidenceRef,
    ValidationStatus,
)
from research_pet.schemas.reading_report import (
    ImportantTerm,
    ReportClaim,
    ResearchReadingReport,
)
from research_pet.services.context_pack_service import build_context_pack
from research_pet.services.evidence_validator import validate_claim

logger = logging.getLogger("research_pet")

TOKEN_ESTIMATE_CHARS_PER_TOKEN = 4
MAX_CONTEXT_TOKENS = 12000  # larger budget for deep reading


# ── Intermediate LLM output schema ─────────────────────────────────

class LLMClaimDraft(BaseModel):
    text: str = ""
    claim_type: str = "grounded_summary"
    evidence_ids: list[str] = Field(default_factory=list)


class LLMReportDraft(BaseModel):
    """What we expect the LLM to return as JSON."""

    paper_type: str = "unknown"
    pet_summary: str = ""
    one_sentence_contribution: str = ""
    research_problem: str = ""
    method_overview: str = ""
    key_contributions: list[LLMClaimDraft] = Field(default_factory=list)
    experiments_and_results: list[LLMClaimDraft] = Field(default_factory=list)
    limitations: list[LLMClaimDraft] = Field(default_factory=list)
    open_questions: list[LLMClaimDraft] = Field(default_factory=list)
    important_terms: list[dict] = Field(default_factory=list)
    recommended_reading_order: list[str] = Field(default_factory=list)
    evidence_summary: str = ""
    confidence_note: str = "partial_context"


# ── Request / Response ─────────────────────────────────────────────

class ReadRequest(BaseModel):
    provider_name: str = Field(default="openai")
    model: str = Field(default="gpt-4.1-mini")
    base_url: str = Field(default="")
    api_key: str = Field(default="")


class ReadResponse(BaseModel):
    report: Optional[ResearchReadingReport] = None
    diagnostics: dict = Field(default_factory=dict)


# ── Prompt schema description (for repair retries) ─────────────────

_READING_JSON_SCHEMA_DESC = """{
  "paper_type": "research|survey|theoretical|experimental|unknown",
  "pet_summary": "3-5 sentence user-friendly summary of what this paper is about",
  "one_sentence_contribution": "one sentence describing the core contribution",
  "research_problem": "the problem or question the paper addresses",
  "method_overview": "brief overview of the approach or methods",
  "key_contributions": [
    {"text": "claim text", "claim_type": "direct_fact|grounded_summary", "evidence_ids": ["abc123"]}
  ],
  "experiments_and_results": [
    {"text": "result claim text", "claim_type": "direct_fact|grounded_summary", "evidence_ids": ["abc123"]}
  ],
  "limitations": [
    {"text": "limitation text", "claim_type": "grounded_summary|model_inference", "evidence_ids": ["abc123"]}
  ],
  "open_questions": [
    {"text": "open question text", "claim_type": "model_inference", "evidence_ids": []}
  ],
  "important_terms": [
    {"term": "TermName", "definition": "Brief definition.", "evidence_ids": ["abc123"]}
  ],
  "recommended_reading_order": ["Introduction", "Method", "Results"],
  "evidence_summary": "brief summary of evidence coverage and quality",
  "confidence_note": "sufficient_context|partial_context|insufficient_context"
}"""


def _build_reading_system_prompt() -> str:
    """Build the system prompt with language instruction injected."""
    lang_instr = build_response_language_instruction()
    return f"""You are a research assistant producing a deep reading report from a paper. You are given a context pack containing evidence entries, each with an evidence_id, page range, and full text.

RULES:
1. Output strictly valid JSON — no markdown, no code fences, no extra text.
2. Do NOT fabricate authors, year, venue, DOI, experiments, datasets, results, or citations that are not in the provided context.
3. Every factual claim MUST cite one or more evidence_ids from the context pack entries provided below. Use the exact evidence_id strings.
4. Do NOT cite any evidence_id that is NOT present in the context pack.
5. Do NOT invent page numbers or chunks.
6. Distinguish claim types:
   - "direct_fact": a specific fact directly supported by the evidence text (requires evidence_ids).
   - "grounded_summary": a summary or interpretation grounded in one or more evidence entries (requires evidence_ids).
   - "model_inference": a plausible inference or speculation not directly stated (may have weak evidence; MUST be labeled ai_generated or uncertain).
   - "external_result": any citation, metric, or comparison from outside this paper (requires source metadata — if none, label uncertain).
7. If evidence for a claim is insufficient or missing, set claim_type to "model_inference" and mark it as "ai_generated" or "uncertain" — do NOT present it as a verified fact.
8. Be concise. Each claim should be 1-3 sentences.
9. Use academic but accessible language.
10. {lang_instr}
11. important_terms: list key technical terms with brief definitions if they appear in the evidence. Cite evidence_ids when available.
12. recommended_reading_order: suggest 2-5 section reading hints based on the evidence structure.
13. evidence_summary: briefly describe what evidence was available and its quality.
14. confidence_note: one of "sufficient_context", "partial_context", or "insufficient_context".

Output must match this JSON schema exactly:

{_READING_JSON_SCHEMA_DESC}"""


def _build_context_text(pack, max_tokens: int = MAX_CONTEXT_TOKENS) -> str:
    """Build a compact context text from context pack entries."""
    parts: list[str] = []
    token_budget = max_tokens
    for entry in pack.entries:
        entry_tokens = entry.token_estimate or len(entry.full_text) // TOKEN_ESTIMATE_CHARS_PER_TOKEN
        text = entry.full_text
        if token_budget - entry_tokens < 200:
            # Truncate last entry
            text = entry.full_text[:500] + "…[truncated]"
            parts.append(
                f"[evidence_id={entry.evidence_id}][pages {entry.page_start}-{entry.page_end}]\n{text}"
            )
            break
        parts.append(
            f"[evidence_id={entry.evidence_id}][pages {entry.page_start}-{entry.page_end}]\n{text}"
        )
        token_budget -= entry_tokens
    return "\n\n---\n\n".join(parts)


# ── Main pipeline ──────────────────────────────────────────────────

async def generate_reading_report(
    document_id: str,
    request: ReadRequest,
    repo: DocumentRepository | None = None,
) -> ReadResponse:
    """Run the full deep reading pipeline for a document."""
    from research_pet.core.paths import get_paths

    if repo is None:
        repo = DocumentRepository(str(get_paths().data_dir))

    diagnostics: dict = {"status": "started", "pipeline": "reading_report"}

    # 0. Validate provider config
    if not request.api_key or not request.api_key.strip():
        return ReadResponse(diagnostics={
            **diagnostics, "status": "failed",
            "error_code": "provider_config_missing",
            "message": "未提供 API Key，请在 AI 服务配置中保存 API Key。",
        })
    if not request.provider_name or not request.provider_name.strip():
        return ReadResponse(diagnostics={
            **diagnostics, "status": "failed",
            "error_code": "provider_config_missing",
            "message": "未指定 AI 服务商，请先配置 Provider。",
        })
    if not request.model or not request.model.strip():
        return ReadResponse(diagnostics={
            **diagnostics, "status": "failed",
            "error_code": "provider_config_missing",
            "message": "未指定模型，请先配置模型名称。",
        })

    # 1. Load document
    doc = repo.get_document(document_id)
    if doc is None:
        return ReadResponse(diagnostics={
            **diagnostics, "status": "failed",
            "error_code": "document_not_found",
            "message": "文档不存在。",
        })

    if doc.status != DocumentStatus.PARSED.value:
        return ReadResponse(diagnostics={
            **diagnostics, "status": "failed",
            "error_code": "document_not_parsed",
            "message": "文档尚未解析，请先解析后再生成深度阅读报告。",
        })

    version = repo.get_latest_version(document_id)
    if version is None:
        return ReadResponse(diagnostics={
            **diagnostics, "status": "failed",
            "error_code": "version_not_found",
            "message": "文档版本记录缺失。",
        })

    # 2. Build context pack
    try:
        pack = build_context_pack(document_id=document_id, repo=repo)
    except ValueError as e:
        return ReadResponse(diagnostics={
            **diagnostics, "status": "failed",
            "error_code": "context_pack_empty",
            "message": str(e),
        })

    context_text = _build_context_text(pack)
    if not context_text.strip():
        return ReadResponse(diagnostics={
            **diagnostics, "status": "failed",
            "error_code": "context_pack_empty",
            "message": "文档文本内容为空，无法生成阅读报告。",
        })

    diagnostics["context_entries"] = len(pack.entries)
    diagnostics["context_tokens"] = pack.total_tokens

    # 3. Call LLM
    user_prompt = f"CONTEXT PACK (evidence entries with IDs):\n\n{context_text}\n\nProduce the JSON deep reading report now."
    system_prompt = _build_reading_system_prompt()
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]

    start = time.perf_counter()
    try:
        chat_result = await chat_completion(
            messages=messages,
            model=request.model,
            api_key=request.api_key,
            provider_name=request.provider_name,
            base_url=request.base_url,
            temperature=0.3,
            max_tokens=4096,
            timeout_seconds=120.0,
        )
    except ProviderError as e:
        latency_ms = (time.perf_counter() - start) * 1000
        return ReadResponse(diagnostics={
            **diagnostics, "status": "failed",
            "error_code": e.error_code,
            "message": e.message,
            "latency_ms": round(latency_ms, 1),
        })

    latency_ms = (time.perf_counter() - start) * 1000
    diagnostics["latency_ms"] = round(latency_ms, 1)
    diagnostics["provider_name"] = chat_result.provider_name
    diagnostics["structured_mode"] = chat_result.structured_mode

    # 4. Parse JSON with shared utility
    parsed, parse_diag = parse_llm_json(
        chat_result.content,
        finish_reason=chat_result.finish_reason,
        structured_mode=chat_result.structured_mode,
    )
    diagnostics["parse_error_type"] = parse_diag.parse_error_type
    diagnostics["retry_count"] = parse_diag.retry_count

    if parsed is None:
        # 4b. Attempt one repair retry
        parsed, parse_diag = await _repair_retry_reading(
            messages=messages,
            request=request,
            parse_diag=parse_diag,
            raw_content=chat_result.content,
        )
        diagnostics["parse_error_type"] = parse_diag.parse_error_type
        diagnostics["retry_count"] = parse_diag.retry_count

        if parsed is None:
            return ReadResponse(diagnostics={
                **diagnostics, "status": "failed",
                "error_code": "json_parse_failed",
                "message": "LLM 返回格式异常，无法解析为 JSON。请重试。",
            })

    # 5. Validate with Pydantic
    try:
        draft = LLMReportDraft(**parsed)
    except Exception as e:
        logger.warning("Schema validation failed for reading report doc %s: %s", document_id, e)
        diagnostics["validation_error_type"] = "pydantic_validation_error"
        # Attempt one repair retry for schema validation failure
        parsed, parse_diag = await _repair_retry_reading(
            messages=messages,
            request=request,
            parse_diag=parse_diag,
            raw_content=chat_result.content,
            validation_error=str(e),
        )
        diagnostics["retry_count"] = parse_diag.retry_count

        if parsed is None:
            return ReadResponse(diagnostics={
                **diagnostics, "status": "failed",
                "error_code": "schema_validation_failed",
                "message": f"LLM 输出格式不符合要求: {e}",
            })

        # Retry succeeded, try Pydantic again
        try:
            draft = LLMReportDraft(**parsed)
        except Exception as e2:
            return ReadResponse(diagnostics={
                **diagnostics, "status": "failed",
                "error_code": "schema_validation_failed",
                "message": f"LLM 输出格式不符合要求: {e2}",
            })

    # 6. Evidence binding
    evidence_map: dict[str, dict] = {}
    for entry in pack.entries:
        evidence_map[entry.evidence_id] = {
            "evidence_id": entry.evidence_id,
            "document_id": entry.document_id,
            "version_id": entry.version_id,
            "chunk_id": entry.chunk_id,
            "page_start": entry.page_start,
            "page_end": entry.page_end,
            "element_type": entry.element_type,
            "excerpt": entry.excerpt,
        }

    binding_issues: list[str] = []
    unknown_ids: set[str] = set()

    def _resolve_evidence_refs(
        evidence_ids: list[str],
        document_id: str,
        version_id: str,
    ) -> tuple[list[EvidenceRef], list[str]]:
        """Resolve evidence_id strings to EvidenceRef objects. Returns (refs, issues)."""
        refs: list[EvidenceRef] = []
        issues: list[str] = []
        for eid in evidence_ids:
            if eid in evidence_map:
                entry = evidence_map[eid]
                refs.append(EvidenceRef(
                    evidence_id=entry["evidence_id"],
                    document_id=document_id,
                    version_id=version_id,
                    chunk_id=entry["chunk_id"],
                    page_start=entry["page_start"],
                    page_end=entry["page_end"],
                    element_type=entry["element_type"],
                    excerpt=entry["excerpt"],
                ))
            else:
                issues.append(f"Unknown evidence_id: {eid}")
                unknown_ids.add(eid)
        return refs, issues

    def _make_report_claim(
        draft_claim: LLMClaimDraft,
        document_id: str,
        version_id: str,
        generated_by: str,
    ) -> tuple[ReportClaim, list[str]]:
        """Convert an LLM draft claim to a validated ReportClaim."""
        # Map claim_type string to enum
        ct_map = {
            "direct_fact": ClaimType.DIRECT_FACT,
            "grounded_summary": ClaimType.GROUNDED_SUMMARY,
            "model_inference": ClaimType.MODEL_INFERENCE,
            "external_result": ClaimType.EXTERNAL_RESULT,
        }
        claim_type = ct_map.get(draft_claim.claim_type, ClaimType.GROUNDED_SUMMARY)

        evidence_refs, ref_issues = _resolve_evidence_refs(
            draft_claim.evidence_ids, document_id, version_id,
        )
        binding_issues.extend(ref_issues)

        # Build a temporary Claim for validation
        from research_pet.schemas.evidence import Claim as FullClaim
        full_claim = FullClaim(
            document_id=document_id,
            version_id=version_id,
            text=draft_claim.text,
            claim_type=claim_type,
            evidence_refs=evidence_refs,
            generated_by=generated_by,
        )

        # If unknown evidence_ids present, downgrade
        if ref_issues:
            full_claim.confidence_label = ConfidenceLabel.UNCERTAIN
            if claim_type == ClaimType.DIRECT_FACT:
                full_claim.claim_type = ClaimType.MODEL_INFERENCE

        # Run evidence validator
        result = validate_claim(full_claim)

        # Convert to ReportClaim
        return ReportClaim(
            claim_id=result.claim.claim_id,
            text=result.claim.text,
            claim_type=result.claim.claim_type,
            confidence_label=result.claim.confidence_label,
            evidence_refs=result.claim.evidence_refs,
            validation_status=result.claim.validation_status,
            user_visible=result.claim.user_visible,
        ), result.issues

    generated_by = f"{request.provider_name}/{request.model}"

    def _process_claim_list(
        drafts: list[LLMClaimDraft],
    ) -> tuple[list[ReportClaim], list[str]]:
        all_claims: list[ReportClaim] = []
        all_issues: list[str] = []
        for dc in drafts:
            claim, issues = _make_report_claim(dc, document_id, version.version_id, generated_by)
            all_claims.append(claim)
            all_issues.extend(issues)
        return all_claims, all_issues

    all_validation_issues: list[str] = []

    key_contributions, issues = _process_claim_list(draft.key_contributions)
    all_validation_issues.extend(issues)

    experiments_and_results, issues = _process_claim_list(draft.experiments_and_results)
    all_validation_issues.extend(issues)

    limitations, issues = _process_claim_list(draft.limitations)
    all_validation_issues.extend(issues)

    open_questions, issues = _process_claim_list(draft.open_questions)
    all_validation_issues.extend(issues)

    # Add binding issues to diagnostics
    if binding_issues:
        all_validation_issues.extend(binding_issues)

    diagnostics["unknown_evidence_ids"] = sorted(unknown_ids)
    diagnostics["validation_issues_count"] = len(all_validation_issues)

    # 7. Determine report status
    total_claims = (
        len(key_contributions) + len(experiments_and_results) +
        len(limitations) + len(open_questions)
    )
    visible_claims = sum(1 for c in (
        *key_contributions, *experiments_and_results, *limitations, *open_questions
    ) if c.user_visible)

    has_some_content = bool(
        draft.pet_summary or draft.research_problem or draft.method_overview
    )
    if total_claims == 0 and not has_some_content:
        report_status = "failed"
        diagnostics["status"] = "failed"
        diagnostics["error_code"] = "no_content_generated"
        diagnostics["message"] = "LLM 未能生成有效内容，请重试。"
    elif total_claims == 0:
        report_status = "partial"
    elif draft.confidence_note == "insufficient_context":
        report_status = "partial"
    elif unknown_ids:
        report_status = "partial"
    elif visible_claims == 0:
        report_status = "partial"
    else:
        report_status = "ready"

    # 8. Build confidence overview
    confidence_overview = {
        "total_claims": total_claims,
        "visible_claims": visible_claims,
        "hidden_claims": total_claims - visible_claims,
        "by_confidence": {
            "verified": sum(1 for c in (
                *key_contributions, *experiments_and_results, *limitations, *open_questions
            ) if c.confidence_label == ConfidenceLabel.VERIFIED and c.user_visible),
            "ai_generated": sum(1 for c in (
                *key_contributions, *experiments_and_results, *limitations, *open_questions
            ) if c.confidence_label == ConfidenceLabel.AI_GENERATED and c.user_visible),
            "external": sum(1 for c in (
                *key_contributions, *experiments_and_results, *limitations, *open_questions
            ) if c.confidence_label == ConfidenceLabel.EXTERNAL and c.user_visible),
            "uncertain": sum(1 for c in (
                *key_contributions, *experiments_and_results, *limitations, *open_questions
            ) if c.confidence_label == ConfidenceLabel.UNCERTAIN and c.user_visible),
            "invalid_hidden": sum(1 for c in (
                *key_contributions, *experiments_and_results, *limitations, *open_questions
            ) if not c.user_visible),
        },
        "paper_confidence": draft.confidence_note,
    }

    # 9. Build important terms
    important_terms: list[ImportantTerm] = []
    for t in draft.important_terms:
        if isinstance(t, dict) and t.get("term"):
            important_terms.append(ImportantTerm(
                term=t.get("term", ""),
                definition=t.get("definition", ""),
                evidence_ids=t.get("evidence_ids", []),
            ))

    # 10. Assemble report
    report = ResearchReadingReport(
        document_id=document_id,
        version_id=version.version_id,
        title=doc.title or doc.file_name,
        paper_type=draft.paper_type,
        pet_summary=draft.pet_summary,
        one_sentence_contribution=draft.one_sentence_contribution,
        research_problem=draft.research_problem,
        method_overview=draft.method_overview,
        key_contributions=key_contributions,
        experiments_and_results=experiments_and_results,
        limitations=limitations,
        open_questions=open_questions,
        important_terms=important_terms,
        recommended_reading_order=draft.recommended_reading_order,
        evidence_summary=draft.evidence_summary,
        confidence_overview=confidence_overview,
        status=report_status,
        provider=request.provider_name,
        model=request.model,
        diagnostics={
            "context_entries": len(pack.entries),
            "context_tokens": pack.total_tokens,
            "latency_ms": diagnostics.get("latency_ms", 0),
            "unknown_evidence_ids": sorted(unknown_ids),
            "binding_issues": binding_issues,
            "validation_issues": all_validation_issues[:50],  # cap for storage
        },
    )

    # 11. Persist
    repo.save_report(report)
    logger.info("Reading report saved for document %s (status=%s)", document_id, report_status)

    diagnostics["status"] = "completed" if report_status == "ready" else report_status

    return ReadResponse(report=report, diagnostics=diagnostics)


async def _repair_retry_reading(
    messages: list[dict],
    request: ReadRequest,
    parse_diag: ParseDiagnostics,
    raw_content: str,
    validation_error: str | None = None,
) -> tuple[dict | None, ParseDiagnostics]:
    """Attempt one repair retry for deep reading JSON."""
    error_desc = validation_error or f"JSON parse error: {parse_diag.parse_error_type}"
    repair_prompt = build_repair_prompt(
        schema_description=_READING_JSON_SCHEMA_DESC,
        validation_error=error_desc,
        original_response=raw_content,
    )

    parse_diag.retry_count += 1
    parse_diag.attempted_modes.append("repair_retry")

    try:
        repair_result = await chat_completion(
            messages=[
                *messages,
                {"role": "assistant", "content": raw_content[:3000]},
                {"role": "user", "content": repair_prompt},
            ],
            model=request.model,
            api_key=request.api_key,
            provider_name=request.provider_name,
            base_url=request.base_url,
            temperature=0.2,
            max_tokens=4096,
            timeout_seconds=120.0,
            response_format={"type": "json_object"},
        )
        parsed, new_diag = parse_llm_json(
            repair_result.content,
            finish_reason=repair_result.finish_reason,
            structured_mode="repair_retry",
        )
        new_diag.retry_count = parse_diag.retry_count
        new_diag.attempted_modes = parse_diag.attempted_modes
        return parsed, new_diag
    except ProviderError:
        logger.warning("Repair retry failed for reading report doc")
        return None, parse_diag
