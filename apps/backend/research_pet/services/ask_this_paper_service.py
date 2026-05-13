"""Ask This Paper service: retrieval, LLM answer generation, and evidence validation.

Pipeline:
  question → chunk retrieval → context pack → LLM prompt → JSON parse
  → schema validate → evidence binding → evidence validation → AskResponse
"""

from __future__ import annotations

import logging
import re
import time
from typing import Optional

from research_pet.core.llm_json import (
    ParseDiagnostics,
    build_repair_prompt,
    parse_llm_json,
)
from research_pet.core.response_language import build_response_language_instruction
from research_pet.providers.llm_client import ProviderError, chat_completion
from research_pet.repositories.document_repo import DocumentRepository
from research_pet.schemas.ask_this_paper import (
    AskRequest,
    AskResponse,
    CitedChunk,
    LLMAnswerDraft,
)
from research_pet.schemas.document import DocumentStatus
from research_pet.schemas.evidence import EvidenceRef
from research_pet.services.context_pack_service import build_context_pack

logger = logging.getLogger("research_pet")

TOKEN_ESTIMATE_CHARS_PER_TOKEN = 4
DEFAULT_MAX_CONTEXT_CHUNKS = 15

_ASK_JSON_SCHEMA_DESC = """{
  "answer": "Your answer text here, with evidence citations inline if helpful.",
  "answerable": true,
  "evidence_ids": ["abc123def456", "def789ghi012"],
  "confidence_note": "sufficient_context"
}"""


def _build_ask_system_prompt() -> str:
    """Build the system prompt with language instruction injected."""
    lang_instr = build_response_language_instruction()
    return f"""You are a research assistant answering questions about a specific academic paper. You are given a context pack containing evidence entries from the paper, each with an evidence_id, page range, and full text.

RULES:
1. Output strictly valid JSON — no markdown, no code fences, no extra text.
2. Answer ONLY from the provided context. Do NOT use external knowledge.
3. If the context does not contain enough information to answer the question, set answerable=false and explain why the paper evidence is insufficient.
4. Every factual statement in your answer MUST cite one or more evidence_ids from the context entries. Use the exact evidence_id strings provided.
5. Do NOT cite any evidence_id that is NOT present in the context.
6. Do NOT invent page numbers, authors, results, or claims that are not in the context.
7. Be concise and academic in tone.
8. {lang_instr}
9. If the question is about something the paper does not discuss, say so honestly rather than guessing.
10. confidence_note: "sufficient_context" if enough evidence was available, "partial_context" if some evidence but incomplete, "insufficient_context" if virtually no evidence.

Output must match this JSON schema exactly:

{_ASK_JSON_SCHEMA_DESC}"""


def _simple_retrieve_chunks(
    question: str,
    entries: list,
    max_chunks: int = DEFAULT_MAX_CONTEXT_CHUNKS,
) -> list:
    """Simple lexical retrieval: score chunks by keyword overlap with the question."""
    question_lower = question.lower()
    q_tokens = set(re.findall(r'\w+', question_lower))
    if not q_tokens:
        return entries[:max_chunks]

    scored = []
    for idx, entry in enumerate(entries):
        text_lower = entry.full_text.lower()
        text_tokens = set(re.findall(r'\w+', text_lower))
        if not text_tokens:
            scored.append((entry, 0.0, idx))
            continue
        overlap = q_tokens & text_tokens
        score = len(overlap) / len(q_tokens)
        scored.append((entry, score, idx))

    scored.sort(key=lambda x: (-x[1], x[2]))
    top = [e for e, s, _ in scored[:max_chunks] if s > 0.0]
    if not top:
        top = [e for e, _, _ in scored[:max_chunks]]
    return top


def _build_ask_context(entries: list) -> str:
    """Build context text from retrieved entries for the LLM prompt."""
    parts: list[str] = []
    for entry in entries:
        parts.append(
            f"[evidence_id={entry.evidence_id}][pages {entry.page_start}-{entry.page_end}]\n{entry.full_text}"
        )
    return "\n\n---\n\n".join(parts)


async def ask_this_paper(
    document_id: str,
    request: AskRequest,
    repo: DocumentRepository | None = None,
) -> AskResponse:
    """Run the Ask This Paper pipeline for a document."""

    from research_pet.core.paths import get_paths

    if repo is None:
        repo = DocumentRepository(str(get_paths().data_dir))

    diagnostics: dict = {"pipeline": "ask_this_paper"} if request.debug else {}

    # ── 1. Load document ──────────────────────────────────────────

    doc = repo.get_document(document_id)
    if doc is None:
        return AskResponse(
            document_id=document_id,
            version_id="",
            question=request.question,
            answer_status="failed",
            user_message="文档未找到。",
            pet_message="咕咕找不到这篇文档…它可能已经被删除了。",
            diagnostics=diagnostics if request.debug else None,
        )

    if doc.status != DocumentStatus.PARSED.value:
        return AskResponse(
            document_id=document_id,
            version_id="",
            question=request.question,
            answer_status="failed",
            user_message="文档尚未解析，请先解析后再提问。",
            pet_message="咕咕还没读完这篇论文呢，先解析一下吧！",
            diagnostics=diagnostics if request.debug else None,
        )

    # ── 2. Resolve version ────────────────────────────────────────

    if request.version_id:
        version = repo.get_version(request.version_id)
        if version is None:
            return AskResponse(
                document_id=document_id,
                version_id=request.version_id,
                question=request.question,
                answer_status="failed",
                user_message="指定的文档版本不存在。",
                pet_message="咕咕找不到这个版本的文档…",
                diagnostics=diagnostics if request.debug else None,
            )
        if version.document_id != document_id:
            return AskResponse(
                document_id=document_id,
                version_id=request.version_id,
                question=request.question,
                answer_status="failed",
                user_message="版本与文档不匹配。",
                pet_message="这个版本不属于当前文档，咕咕有点困惑…",
                diagnostics=diagnostics if request.debug else None,
            )
    else:
        version = repo.get_latest_version(document_id)

    if version is None:
        return AskResponse(
            document_id=document_id,
            version_id="",
            question=request.question,
            answer_status="failed",
            user_message="文档版本记录缺失。",
            pet_message="咕咕找不到这篇论文的版本信息…",
            diagnostics=diagnostics if request.debug else None,
        )

    # ── 3. Build context pack ─────────────────────────────────────

    try:
        pack = build_context_pack(
            document_id=document_id,
            repo=repo,
            version_id=version.version_id,
        )
    except ValueError as e:
        return AskResponse(
            document_id=document_id,
            version_id=version.version_id,
            question=request.question,
            answer_status="failed",
            user_message=str(e),
            pet_message="咕咕无法读取这篇论文的文本内容…",
            diagnostics=diagnostics if request.debug else None,
        )

    if not pack.entries:
        return AskResponse(
            document_id=document_id,
            version_id=version.version_id,
            question=request.question,
            answer_status="insufficient_evidence",
            user_message="文档文本内容为空。",
            pet_message="这篇论文里没有可读的文本内容，咕咕没法回答关于它的问题。",
            diagnostics=diagnostics if request.debug else None,
        )

    # ── 4. Retrieve relevant chunks ───────────────────────────────

    relevant_entries = _simple_retrieve_chunks(
        question=request.question,
        entries=pack.entries,
        max_chunks=request.max_context_chunks,
    )

    if request.debug:
        diagnostics["total_chunks"] = len(pack.entries)
        diagnostics["retrieved_chunks"] = len(relevant_entries)

    if not relevant_entries:
        return AskResponse(
            document_id=document_id,
            version_id=version.version_id,
            question=request.question,
            answer="这篇论文中没有找到与该问题相关的内容。",
            answer_status="insufficient_evidence",
            user_message="未在论文中找到与该问题相关的内容。",
            pet_message="咕咕仔细找了找，这篇论文里似乎没有讨论你问的这个问题。要不要换个问法试试？",
            diagnostics=diagnostics if request.debug else None,
        )

    # ── 5. Validate provider config ───────────────────────────────

    if not request.api_key or not request.api_key.strip():
        return AskResponse(
            document_id=document_id,
            version_id=version.version_id,
            question=request.question,
            answer_status="failed",
            user_message="未提供 API Key，请先配置 AI 服务。",
            pet_message="咕咕需要 API Key 才能思考和回答…请先在设置里配置一下 AI 服务吧。",
            diagnostics=diagnostics if request.debug else None,
        )

    # ── 6. Build prompt and call LLM ──────────────────────────────

    context_text = _build_ask_context(relevant_entries)
    user_prompt = (
        f"Question: {request.question}\n\n"
        f"CONTEXT (evidence entries from the paper):\n\n{context_text}\n\n"
        f"Answer the question using ONLY the context above. Output strictly valid JSON."
    )
    system_prompt = _build_ask_system_prompt()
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
            max_tokens=2048,
            timeout_seconds=120.0,
        )
    except ProviderError as e:
        latency_ms = (time.perf_counter() - start) * 1000
        if request.debug:
            diagnostics["latency_ms"] = round(latency_ms, 1)
            diagnostics["error_code"] = e.error_code
        return AskResponse(
            document_id=document_id,
            version_id=version.version_id,
            question=request.question,
            answer_status="failed",
            user_message=e.message,
            pet_message="咕咕暂时无法回答这个问题，AI 服务好像出了点问题…",
            diagnostics=diagnostics if request.debug else None,
        )

    latency_ms = (time.perf_counter() - start) * 1000
    if request.debug:
        diagnostics["latency_ms"] = round(latency_ms, 1)
        diagnostics["provider_name"] = chat_result.provider_name
        diagnostics["structured_mode"] = chat_result.structured_mode

    # ── 7. Parse JSON with shared utility ─────────────────────────

    parsed, parse_diag = parse_llm_json(
        chat_result.content,
        finish_reason=chat_result.finish_reason,
        structured_mode=chat_result.structured_mode,
    )
    if request.debug:
        diagnostics["parse_error_type"] = parse_diag.parse_error_type
        diagnostics["retry_count"] = parse_diag.retry_count

    if parsed is None:
        # 7b. Attempt one repair retry
        parsed, parse_diag = await _repair_retry_ask(
            messages=messages,
            request=request,
            parse_diag=parse_diag,
            raw_content=chat_result.content,
        )
        if request.debug:
            diagnostics["parse_error_type"] = parse_diag.parse_error_type
            diagnostics["retry_count"] = parse_diag.retry_count

        if parsed is None:
            return AskResponse(
                document_id=document_id,
                version_id=version.version_id,
                question=request.question,
                answer_status="failed",
                user_message="AI 返回格式异常，请重试。",
                pet_message="咕咕思考了一下但回答格式出了问题…再试一次吧！",
                diagnostics=diagnostics if request.debug else None,
            )

    # ── 8. Validate with Pydantic ─────────────────────────────────

    try:
        draft = LLMAnswerDraft(**parsed)
    except Exception as e:
        logger.warning("Schema validation failed for ask doc %s: %s", document_id, e)
        if request.debug:
            diagnostics["validation_error_type"] = "pydantic_validation_error"
        # Attempt one repair retry
        parsed, parse_diag = await _repair_retry_ask(
            messages=messages,
            request=request,
            parse_diag=parse_diag,
            raw_content=chat_result.content,
            validation_error=str(e),
        )
        if request.debug:
            diagnostics["retry_count"] = parse_diag.retry_count

        if parsed is None:
            return AskResponse(
                document_id=document_id,
                version_id=version.version_id,
                question=request.question,
                answer_status="failed",
                user_message="AI 输出格式不符合要求，请重试。",
                pet_message="咕咕的回答格式不对…再试一次吧！",
                diagnostics=diagnostics if request.debug else None,
            )

        # Retry succeeded
        try:
            draft = LLMAnswerDraft(**parsed)
        except Exception as e2:
            return AskResponse(
                document_id=document_id,
                version_id=version.version_id,
                question=request.question,
                answer_status="failed",
                user_message="AI 输出格式不符合要求，请重试。",
                pet_message="咕咕的回答格式不对…再试一次吧！",
                diagnostics=diagnostics if request.debug else None,
            )

    # ── 9. Evidence validation ────────────────────────────────────

    # Build evidence map from the retrieved context
    evidence_map: dict[str, dict] = {}
    for entry in relevant_entries:
        evidence_map[entry.evidence_id] = {
            "evidence_id": entry.evidence_id,
            "document_id": entry.document_id,
            "version_id": entry.version_id,
            "chunk_id": entry.chunk_id,
            "page_start": entry.page_start,
            "page_end": entry.page_end,
            "excerpt": entry.excerpt,
            "element_type": entry.element_type,
        }

    valid_refs: list[EvidenceRef] = []
    cited_chunks: list[CitedChunk] = []
    unknown_ids: list[str] = []

    for eid in draft.evidence_ids:
        if eid in evidence_map:
            entry = evidence_map[eid]
            valid_refs.append(EvidenceRef(
                evidence_id=entry["evidence_id"],
                document_id=document_id,
                version_id=version.version_id,
                chunk_id=entry["chunk_id"],
                page_start=entry["page_start"],
                page_end=entry["page_end"],
                element_type=entry["element_type"],
                excerpt=entry["excerpt"],
            ))
            cited_chunks.append(CitedChunk(
                evidence_id=entry["evidence_id"],
                chunk_id=entry["chunk_id"],
                page_start=entry["page_start"],
                page_end=entry["page_end"],
                excerpt=entry["excerpt"],
            ))
        else:
            unknown_ids.append(eid)

    if request.debug:
        diagnostics["llm_evidence_ids"] = draft.evidence_ids
        diagnostics["valid_evidence_count"] = len(valid_refs)
        diagnostics["unknown_evidence_ids"] = unknown_ids

    # ── 10. Determine answer status ───────────────────────────────

    if not draft.answerable:
        answer_status = "insufficient_evidence"
        user_message = "论文证据不足以回答此问题。"
        pet_message = "咕咕仔细查看了论文内容，但找不到足够的证据来回答这个问题。这篇论文可能没有涉及你问的这个方面。"
    elif draft.confidence_note == "insufficient_context":
        answer_status = "insufficient_evidence"
        user_message = "论文上下文不足，无法给出可靠回答。"
        pet_message = "咕咕找到了一些相关内容，但证据不够充分，没法给出一个可靠的回答。"
    elif not valid_refs and draft.evidence_ids:
        # LLM cited evidence IDs that don't exist — downgrade
        answer_status = "insufficient_evidence"
        user_message = "AI 引用的证据无法验证，回答不可靠。"
        pet_message = "咕咕尝试回答了，但引用的证据似乎有问题…可能是文本解析出了偏差。这篇论文的证据不足以支持一个可靠回答。"
    elif not valid_refs and not draft.evidence_ids:
        # No evidence cited at all
        if draft.answerable:
            answer_status = "insufficient_evidence"
            user_message = "回答缺少证据支持。"
            pet_message = "咕咕给出了回答，但没有引用具体的论文证据，所以这个回答的可靠性存疑。"
        else:
            answer_status = "insufficient_evidence"
            user_message = "论文证据不足以回答此问题。"
            pet_message = "这篇论文中没有找到足够证据来回答这个问题。"
    else:
        answer_status = "answered"
        user_message = "回答已生成。"
        pet_message = "咕咕根据论文内容回答了你的问题！"

    # ── 11. Build response ───────────────────────────────────────

    return AskResponse(
        document_id=document_id,
        version_id=version.version_id,
        question=request.question,
        answer=draft.answer,
        answer_status=answer_status,
        evidence_refs=valid_refs,
        cited_chunks=cited_chunks,
        user_message=user_message,
        pet_message=pet_message,
        diagnostics=diagnostics if request.debug else None,
    )


async def _repair_retry_ask(
    messages: list[dict],
    request: AskRequest,
    parse_diag: ParseDiagnostics,
    raw_content: str,
    validation_error: str | None = None,
) -> tuple[dict | None, ParseDiagnostics]:
    """Attempt one repair retry for Ask This Paper JSON."""
    error_desc = validation_error or f"JSON parse error: {parse_diag.parse_error_type}"
    repair_prompt = build_repair_prompt(
        schema_description=_ASK_JSON_SCHEMA_DESC,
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
        logger.warning("Repair retry failed for ask doc")
        return None, parse_diag
