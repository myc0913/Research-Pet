"""Archive suggestion service.

Phase 4-C.1: lightweight, deterministic project suggestion for a document.
Uses local text signals only — no LLM, no embeddings, no external APIs.
Hotfix: chunk text fallback, diagnostics, no_signal differentiation.
"""

from __future__ import annotations

import logging
import re
from typing import Optional

from research_pet.core.paths import get_paths
from research_pet.repositories.document_repo import DocumentRepository
from research_pet.repositories.project_repo import ProjectRepository
from research_pet.schemas.archive_suggestion import (
    ArchiveSuggestionItem,
    ArchiveSuggestionResponse,
)

logger = logging.getLogger("research_pet")

# English stop words + common academic words with low signal
_STOP_WORDS: set[str] = {
    "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for",
    "of", "with", "by", "from", "as", "is", "was", "are", "were", "be",
    "been", "being", "have", "has", "had", "do", "does", "did", "will",
    "would", "could", "should", "may", "might", "can", "shall", "this",
    "that", "these", "those", "it", "its", "we", "they", "he", "she",
    "not", "no", "nor", "so", "if", "then", "than", "too", "very",
    "just", "about", "above", "after", "again", "all", "also", "any",
    "between", "both", "each", "few", "more", "most", "other", "some",
    "such", "only", "own", "same", "into", "over", "under", "up", "out",
    "new", "using", "used", "based", "show", "found", "results", "study",
    "paper", "approach", "method", "methods", "propose", "proposed",
    "present", "presented", "including", "include", "includes", "however",
    "therefore", "thus", "one", "two", "three", "first", "second",
    "et", "al", "journal", "conference", "volume", "issue", "pages",
    "doi", "figure", "table", "section", "model", "data", "learning",
    "research", "university", "abstract", "introduction", "conclusion",
    "references", "related", "work", "experimental", "experiment",
    "experiments", "performance", "analysis", "different", "various",
    "well", "without", "within", "also", "among", "due", "since",
    "often", "yet", "still", "many", "much", "part", "way", "set",
    "case", "made", "make", "given", "taken", "known", "however",
    "although", "though", "while", "where", "when", "which", "what",
    "who", "how", "does", "did", "been", "being", "having",
}

# Maximum chunks to sample for fallback signal (to keep it lightweight)
_MAX_CHUNK_FALLBACK = 5
# Maximum characters per chunk for fallback
_MAX_CHUNK_CHARS = 800


def _normalize(text: str) -> str:
    """Lowercase and strip punctuation for keyword extraction."""
    text = text.lower()
    text = re.sub(r"[^a-z0-9\s一-鿿]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _tokenize(text: str) -> set[str]:
    """Extract meaningful keyword tokens from normalized text."""
    normalized = _normalize(text)
    if not normalized:
        return set()
    tokens = normalized.split()
    return {t for t in tokens if len(t) >= 2 and t not in _STOP_WORDS}


def _substring_match(a: str, b: str) -> bool:
    """Check if one normalized string is a substring of the other."""
    na = _normalize(a)
    nb = _normalize(b)
    if len(na) < 3 or len(nb) < 3:
        return False
    return na in nb or nb in na


def _overlap_score(tokens_a: set[str], tokens_b: set[str]) -> float:
    """Jaccard-like overlap score between two token sets."""
    if not tokens_a or not tokens_b:
        return 0.0
    intersection = tokens_a & tokens_b
    union = tokens_a | tokens_b
    return len(intersection) / len(union) if union else 0.0


def _token_count(text: str) -> int:
    """Count meaningful tokens in a text string."""
    return len(_tokenize(text))


def _gather_document_signals(
    doc: dict, doc_repo: DocumentRepository,
) -> tuple[dict[str, str], list[str], dict]:
    """Collect text signals from a document and its artifacts.

    Returns (signals_dict, sources_used, diagnostics).
    sources_used lists which signal types contributed.
    diagnostics has per-source token counts.
    """
    signals: dict[str, str] = {}
    sources: list[str] = []
    diag: dict = {"signal_sources": {}, "total_tokens": 0}

    doc_id = doc["document_id"]

    # Title
    title = (doc.get("title") or "").strip()
    if title:
        signals["title"] = title
        sources.append("title")
        diag["signal_sources"]["title"] = {"token_count": _token_count(title)}

    # Filename (always add as separate source for fallback)
    file_name = (doc.get("file_name") or "").strip()
    if file_name and file_name != title:
        signals["file_name"] = file_name
        sources.append("file_name")
        diag["signal_sources"]["file_name"] = {"token_count": _token_count(file_name)}

    # Quick summary
    summary = doc_repo.get_summary(doc_id)
    if summary:
        parts = []
        if summary.one_sentence_summary:
            parts.append(summary.one_sentence_summary)
        if summary.research_problem:
            parts.append(summary.research_problem)
        if summary.method_overview:
            parts.append(summary.method_overview)
        # Also add key_contributions and limitations as lightweight signal
        for contrib in summary.key_contributions:
            parts.append(contrib)
        for lim in summary.limitations:
            parts.append(lim)
        if parts:
            combined = " ".join(parts)
            signals["summary"] = combined
            sources.append("summary")
            diag["signal_sources"]["summary"] = {"token_count": _token_count(combined)}

    # Reading report
    report = doc_repo.get_report(doc_id)
    if report:
        parts = []
        if report.pet_summary:
            parts.append(report.pet_summary)
        if report.one_sentence_contribution:
            parts.append(report.one_sentence_contribution)
        if report.research_problem:
            parts.append(report.research_problem)
        if report.method_overview:
            parts.append(report.method_overview)
        # Add claim text from key sections as additional signal
        for section in [
            report.key_contributions,
            report.experiments_and_results,
            report.limitations,
        ]:
            for claim in section:
                if claim.user_visible and claim.text:
                    parts.append(claim.text)
        if parts:
            combined = " ".join(parts)
            signals["report"] = combined
            sources.append("report")
            diag["signal_sources"]["report"] = {"token_count": _token_count(combined)}

    # Chunk text fallback: sample first few chunks for additional signal
    chunks = doc_repo.get_chunks_for_document(doc_id)
    if chunks:
        chunk_texts = []
        total_chars = 0
        for c in chunks[:_MAX_CHUNK_FALLBACK]:
            excerpt = c.text[: _MAX_CHUNK_CHARS]
            chunk_texts.append(excerpt)
            total_chars += len(excerpt)
            if total_chars >= _MAX_CHUNK_CHARS * 3:
                break
        if chunk_texts:
            combined = " ".join(chunk_texts)
            signals["chunks"] = combined
            sources.append("chunks")
            diag["signal_sources"]["chunks"] = {
                "token_count": _token_count(combined),
                "chunks_sampled": min(len(chunks), _MAX_CHUNK_FALLBACK),
            }

    total_tokens = sum(
        v.get("token_count", 0) for v in diag["signal_sources"].values()
    )
    diag["total_tokens"] = total_tokens
    diag["sources_used"] = sources

    return signals, sources, diag


class ArchiveSuggestionService:
    """Generates lightweight project suggestions for a document."""

    def __init__(
        self,
        project_repo: Optional[ProjectRepository] = None,
        doc_repo: Optional[DocumentRepository] = None,
    ) -> None:
        paths = get_paths()
        self._project_repo = project_repo or ProjectRepository(str(paths.data_dir))
        self._doc_repo = doc_repo or DocumentRepository(str(paths.data_dir))

    def get_suggestions(self, document_id: str) -> ArchiveSuggestionResponse:
        """Generate 0–3 project suggestions for the given document."""
        # Validate document exists
        doc = self._doc_repo.get_document(document_id)
        if doc is None:
            return ArchiveSuggestionResponse(
                document_id=document_id,
                status="failed",
                user_message="文档未找到。",
            )

        doc_dict = doc.model_dump()

        # Get all projects
        projects = self._project_repo.list_projects()

        if not projects:
            return ArchiveSuggestionResponse(
                document_id=document_id,
                status="no_projects",
                user_message="还没有项目可以推荐。先去创建一个项目吧！",
                diagnostics={"project_count": 0},
            )

        # Gather document signals
        doc_signals, doc_sources, diag = _gather_document_signals(
            doc_dict, self._doc_repo,
        )

        # If no useful signals at all
        if not doc_signals:
            return ArchiveSuggestionResponse(
                document_id=document_id,
                status="no_signal",
                no_signal_reason="document_has_no_signals",
                user_message="咕咕暂时没有足够线索推荐项目。这篇文档还没有标题、摘要或阅读报告。试试给文档生成摘要后再来看看？",
                diagnostics=diag,
            )

        # Score each project
        scored: list[dict] = []
        for project in projects:
            already = document_id in project.document_ids
            score, reason, matched = _score_project(
                project.model_dump(), doc_signals, self._doc_repo
            )

            if score > 0 or already:
                confidence = (
                    "high" if score >= 0.5
                    else "medium" if score >= 0.2
                    else "low"
                )
                scored.append({
                    "project_id": project.project_id,
                    "project_name": project.name,
                    "reason": reason,
                    "confidence": confidence,
                    "score": round(score, 3),
                    "already_added": already,
                    "matched_signals": matched,
                })

        # Sort by score descending, take top 3
        scored.sort(key=lambda x: x["score"], reverse=True)
        top = scored[:3]

        diag["project_count"] = len(projects)
        diag["projects_with_score"] = len(scored)

        if not top:
            # Differentiate: signals exist but no project overlap vs no signals at all
            has_rich_signals = any(
                s in doc_sources for s in ("summary", "report")
            )
            if has_rich_signals:
                no_signal_reason = "no_overlap"
                user_message = (
                    "咕咕看过了这篇文档的摘要和报告，但没有找到与现有项目明显匹配的线索。"
                    "你可以手动使用上方的「加入项目」将文档添加到合适的项目中。"
                )
            else:
                no_signal_reason = "no_overlap"
                user_message = (
                    "咕咕暂时没有找到与现有项目匹配的线索。"
                    "试试给文档生成摘要或深度阅读报告，可能会有更多线索。"
                )
            return ArchiveSuggestionResponse(
                document_id=document_id,
                status="no_signal",
                no_signal_reason=no_signal_reason,
                user_message=user_message,
                diagnostics=diag,
            )

        suggestions = [ArchiveSuggestionItem(**item) for item in top]

        # Determine overall status
        all_already = all(s.already_added for s in suggestions)
        if all_already:
            status = "already_archived"
            user_message = "这篇论文已经在相关项目中了。"
        else:
            status = "suggested"
            user_message = "咕咕根据文档和项目信息做了一些轻量判断，以下项目可能适合这篇文档。"

        return ArchiveSuggestionResponse(
            document_id=document_id,
            suggestions=suggestions,
            suggestion_count=len(suggestions),
            status=status,
            user_message=user_message,
            diagnostics=diag,
        )


def _score_project(
    project: dict,
    doc_signals: dict[str, str],
    doc_repo: DocumentRepository,
) -> tuple[float, str, list[str]]:
    """Score a single project against document signals.

    Returns (score, reason, matched_signals).
    """
    # Build project signal texts
    proj_name = (project.get("name") or "").strip()
    proj_desc = (project.get("description") or "").strip()

    proj_signals: dict[str, tuple[str, str]] = {}
    if proj_name:
        proj_signals["project_name"] = ("项目名称", proj_name)
    if proj_desc:
        proj_signals["project_description"] = ("项目描述", proj_desc)

    # Gather existing document titles in project
    doc_ids = project.get("document_ids", [])
    existing_titles: list[str] = []
    for did in doc_ids:
        d = doc_repo.get_document(did)
        if d and d.title:
            existing_titles.append(d.title)
    if existing_titles:
        proj_signals["existing_docs"] = ("项目中的文档标题", " ".join(existing_titles))

    if not proj_signals:
        return 0.0, "", []

    # Compute best overlap per doc-signal type
    best_score = 0.0
    best_contributions: list[tuple[str, str, float]] = []

    for ds_key, ds_text in doc_signals.items():
        ds_tokens = _tokenize(ds_text)
        if not ds_tokens:
            continue

        for _ps_key, (ps_label, ps_text) in proj_signals.items():
            ps_tokens = _tokenize(ps_text)
            if not ps_tokens:
                continue

            overlap = _overlap_score(ds_tokens, ps_tokens)

            # Substring bonus
            substring_bonus = 0.0
            if _substring_match(ds_text, ps_text):
                substring_bonus = 0.3

            combined = overlap + substring_bonus
            if combined > 0:
                best_contributions.append((ds_key, ps_label, combined))
                if combined > best_score:
                    best_score = combined

    # Cap score at 1.0
    best_score = min(best_score, 1.0)

    # Build reason from the strongest signal pair
    matched_signals: list[str] = []
    if best_contributions:
        # Sort by contribution
        best_contributions.sort(key=lambda x: x[2], reverse=True)
        top_pair = best_contributions[0]
        ds_label = _signal_label(top_pair[0])
        ps_label = top_pair[1]

        # Collect matched signal types
        seen = set()
        for ds_key, _, _ in best_contributions:
            label = _signal_label(ds_key)
            if label not in seen:
                matched_signals.append(label)
                seen.add(label)

        reason = _build_reason(ds_label, ps_label, best_score)
    else:
        reason = "文档和项目之间的信息关联较弱。"

    return best_score, reason, matched_signals


def _signal_label(key: str) -> str:
    """Human-readable label for a document signal key."""
    return {
        "title": "标题",
        "file_name": "文件名",
        "summary": "摘要",
        "report": "阅读报告",
        "chunks": "论文内容",
    }.get(key, key)


def _build_reason(doc_signal_label: str, proj_signal_label: str, score: float) -> str:
    """Build a modest, non-authoritative reason string."""
    if score >= 0.5:
        strength = "较高的相似度"
    elif score >= 0.2:
        strength = "一定的相似度"
    else:
        strength = "轻微的关联"

    return (
        f"文档{doc_signal_label}与{proj_signal_label}之间有{strength}。"
    )
