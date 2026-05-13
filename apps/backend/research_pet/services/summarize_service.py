"""Quick summary generation service."""

from __future__ import annotations

import json
import logging
import time

from research_pet.core.llm_json import (
    ParseDiagnostics,
    build_repair_prompt,
    parse_llm_json,
)
from research_pet.core.response_language import build_response_language_instruction
from research_pet.providers.llm_client import ProviderError, chat_completion
from research_pet.repositories.document_repo import DocumentRepository
from research_pet.schemas.document import DocumentStatus
from research_pet.schemas.summary import QuickSummary, SummarizeRequest, SummarizeResponse

logger = logging.getLogger("research_pet")

# Real tokenizer not required — rough estimate is fine for context packing
TOKEN_ESTIMATE_CHARS_PER_TOKEN = 4
MAX_CONTEXT_TOKENS = 8000


def _build_context_pack(chunks, max_tokens: int = MAX_CONTEXT_TOKENS) -> str:
    """Concatenate chunk texts with page markers up to max_tokens."""
    parts: list[str] = []
    token_budget = max_tokens
    for c in chunks:
        chunk_tokens = c.token_estimate or len(c.text) // TOKEN_ESTIMATE_CHARS_PER_TOKEN
        if token_budget - chunk_tokens < 200:
            parts.append(f"[Page {c.page_start}]\n{c.text[:500]}…[truncated]")
            break
        parts.append(f"[Page {c.page_start}]\n{c.text}")
        token_budget -= chunk_tokens
    return "\n\n".join(parts)


_SUMMARY_JSON_SCHEMA_DESC = """{
  "one_sentence_summary": "string (required, 1 sentence describing what this paper is about)",
  "research_problem": "string (the problem or question the paper addresses, or empty if unclear)",
  "method_overview": "string (brief overview of approach/methods, or empty if unclear)",
  "key_contributions": ["string (list of key contributions, empty list if unclear)"],
  "limitations": ["string (list of limitations mentioned or obvious from context, empty list if unclear)"],
  "confidence_note": "string (one of: 'sufficient_context', 'partial_context', 'insufficient_context')"
}"""


def _build_summary_system_prompt() -> str:
    """Build the system prompt with language instruction injected."""
    lang_instr = build_response_language_instruction()
    return f"""You are a research assistant reading a paper. Produce a structured JSON quick summary based ONLY on the provided paper text.

Rules:
1. Output strictly valid JSON — no markdown, no code fences, no extra text.
2. Do NOT invent information absent from the context (no guessing title, authors, DOI, venue, year, experiments, datasets, or results).
3. If the context is insufficient for a field, set it to an empty string or empty list.
4. Be concise. Each field should be 1-3 sentences at most.
5. {lang_instr}

Output must match this exact JSON schema:
{_SUMMARY_JSON_SCHEMA_DESC}"""


async def generate_summary(
    document_id: str,
    request: SummarizeRequest,
    repo: DocumentRepository | None = None,
) -> SummarizeResponse:
    """Generate a quick summary for a parsed document."""
    from research_pet.core.paths import get_paths

    if repo is None:
        repo = DocumentRepository(str(get_paths().data_dir))

    diagnostics: dict = {"status": "started", "pipeline": "quick_summary"}

    # 1. Load document
    doc = repo.get_document(document_id)
    if doc is None:
        return SummarizeResponse(
            diagnostics={
                "status": "failed",
                "error_code": "document_not_found",
                "message": "文档不存在。",
            }
        )

    if doc.status != DocumentStatus.PARSED.value:
        return SummarizeResponse(
            diagnostics={
                "status": "failed",
                "error_code": "document_not_parsed",
                "message": "文档尚未解析，请先解析后再生成总结。",
            }
        )

    version = repo.get_latest_version(document_id)
    if version is None:
        return SummarizeResponse(
            diagnostics={
                "status": "failed",
                "error_code": "version_not_found",
                "message": "文档版本记录缺失。",
            }
        )

    # 2. Load chunks
    chunks = repo.get_chunks_for_document(document_id)
    if not chunks:
        return SummarizeResponse(
            diagnostics={
                "status": "failed",
                "error_code": "context_empty",
                "message": "文档解析后没有可用的文本内容，无法生成总结。",
            }
        )

    # 3. Build context pack
    context = _build_context_pack(chunks)
    if not context.strip():
        return SummarizeResponse(
            diagnostics={
                "status": "failed",
                "error_code": "context_empty",
                "message": "文档文本内容为空，无法生成总结。",
            }
        )

    user_prompt = f"Paper text:\n\n{context}\n\nProduce the JSON quick summary now."
    system_prompt = _build_summary_system_prompt()
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]

    # 4. Call LLM
    start = time.perf_counter()
    try:
        chat_result = await chat_completion(
            messages=messages,
            model=request.model,
            api_key=request.api_key,
            provider_name=request.provider_name,
            base_url=request.base_url,
            temperature=0.3,
            max_tokens=2048,
            timeout_seconds=90.0,
        )
    except ProviderError as e:
        latency_ms = (time.perf_counter() - start) * 1000
        return SummarizeResponse(
            diagnostics={
                "status": "failed",
                "error_code": e.error_code,
                "message": e.message,
                "latency_ms": round(latency_ms, 1),
            }
        )

    latency_ms = (time.perf_counter() - start) * 1000
    diagnostics["latency_ms"] = round(latency_ms, 1)
    diagnostics["provider_name"] = chat_result.provider_name
    diagnostics["structured_mode"] = chat_result.structured_mode

    # 5. Parse JSON with shared utility
    parsed, parse_diag = parse_llm_json(
        chat_result.content,
        finish_reason=chat_result.finish_reason,
        structured_mode=chat_result.structured_mode,
    )
    diagnostics["parse_error_type"] = parse_diag.parse_error_type
    diagnostics["retry_count"] = parse_diag.retry_count

    if parsed is None:
        # 5b. Attempt one repair retry
        parsed, parse_diag = await _repair_retry_summary(
            messages=messages,
            request=request,
            parse_diag=parse_diag,
            raw_content=chat_result.content,
        )
        diagnostics["parse_error_type"] = parse_diag.parse_error_type
        diagnostics["retry_count"] = parse_diag.retry_count

        if parsed is None:
            return SummarizeResponse(
                diagnostics={
                    **diagnostics,
                    "status": "failed",
                    "error_code": "json_parse_failed",
                    "message": "LLM 返回格式异常，无法解析为 JSON。请重试。",
                    "raw_output_excerpt": parse_diag.raw_output_excerpt[:200],
                }
            )

    # 6. Build and validate with Pydantic
    try:
        summary = QuickSummary(
            document_id=document_id,
            version_id=version.version_id,
            title_or_filename=doc.title or doc.file_name,
            one_sentence_summary=parsed.get("one_sentence_summary", ""),
            research_problem=parsed.get("research_problem", ""),
            method_overview=parsed.get("method_overview", ""),
            key_contributions=parsed.get("key_contributions", []),
            limitations=parsed.get("limitations", []),
            confidence_note=parsed.get("confidence_note", "partial_context"),
            provider=request.provider_name,
            model=request.model,
            token_usage=parsed.get("token_usage", {}),
        )
    except Exception as e:
        logger.warning("Pydantic validation failed for document %s: %s", document_id, e)
        diagnostics["validation_error_type"] = "pydantic_validation_error"
        # Attempt one repair retry for schema validation failure
        parsed, parse_diag = await _repair_retry_summary(
            messages=messages,
            request=request,
            parse_diag=parse_diag,
            raw_content=chat_result.content,
            validation_error=str(e),
        )
        diagnostics["retry_count"] = parse_diag.retry_count

        if parsed is None:
            return SummarizeResponse(
                diagnostics={
                    **diagnostics,
                    "status": "failed",
                    "error_code": "validation_error",
                    "message": "LLM 输出格式不符合要求，请重试。",
                }
            )

        # Retry parse succeeded, build summary from repaired result
        try:
            summary = QuickSummary(
                document_id=document_id,
                version_id=version.version_id,
                title_or_filename=doc.title or doc.file_name,
                one_sentence_summary=parsed.get("one_sentence_summary", ""),
                research_problem=parsed.get("research_problem", ""),
                method_overview=parsed.get("method_overview", ""),
                key_contributions=parsed.get("key_contributions", []),
                limitations=parsed.get("limitations", []),
                confidence_note=parsed.get("confidence_note", "partial_context"),
                provider=request.provider_name,
                model=request.model,
                token_usage=parsed.get("token_usage", {}),
            )
        except Exception:
            return SummarizeResponse(
                diagnostics={
                    **diagnostics,
                    "status": "failed",
                    "error_code": "validation_error",
                    "message": "LLM 输出格式不符合要求，请重试。",
                }
            )

    # 7. Persist
    repo.save_summary(summary)
    logger.info("Summary saved for document %s", document_id)

    diagnostics["status"] = "completed"
    return SummarizeResponse(summary=summary, diagnostics=diagnostics)


async def _repair_retry_summary(
    messages: list[dict],
    request: SummarizeRequest,
    parse_diag: ParseDiagnostics,
    raw_content: str,
    validation_error: str | None = None,
) -> tuple[dict | None, ParseDiagnostics]:
    """Attempt one repair retry for quick summary JSON."""
    error_desc = validation_error or f"JSON parse error: {parse_diag.parse_error_type}"
    repair_prompt = build_repair_prompt(
        schema_description=_SUMMARY_JSON_SCHEMA_DESC,
        validation_error=error_desc,
        original_response=raw_content,
    )

    parse_diag.retry_count += 1
    parse_diag.attempted_modes.append("repair_retry")

    try:
        repair_result = await chat_completion(
            messages=[
                *messages,
                {"role": "assistant", "content": raw_content[:2000]},
                {"role": "user", "content": repair_prompt},
            ],
            model=request.model,
            api_key=request.api_key,
            provider_name=request.provider_name,
            base_url=request.base_url,
            temperature=0.2,
            max_tokens=2048,
            timeout_seconds=90.0,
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
        logger.warning("Repair retry failed for quick summary doc")
        return None, parse_diag
