"""Context pack builder service.

Reads existing chunks from Phase 1 parsing/chunking storage and produces
a structured ContextPack with stable evidence_id values bound to chunk
metadata (page, page range, excerpt, token estimate).

Each entry gets a deterministic evidence_id derived from document_id,
version_id, and chunk_id so claims can reference the same evidence
across multiple builds.
"""

from __future__ import annotations

import hashlib
import logging
from typing import Optional

from research_pet.repositories.document_repo import DocumentRepository
from research_pet.schemas.evidence import ContextPack, ContextPackEntry

logger = logging.getLogger("research_pet")

EXCERPT_MAX_CHARS = 300


def _make_evidence_id(document_id: str, version_id: str, chunk_id: str) -> str:
    """Derive a stable 12-char evidence_id from (document_id, version_id, chunk_id)."""
    seed = f"{document_id}:{version_id}:{chunk_id}"
    return hashlib.sha256(seed.encode()).hexdigest()[:12]


def _make_excerpt(text: str, max_chars: int = EXCERPT_MAX_CHARS) -> str:
    """Return a short, safe excerpt from chunk text."""
    stripped = text.strip()
    if len(stripped) <= max_chars:
        return stripped
    return stripped[:max_chars] + "…"


def build_context_pack(
    document_id: str,
    repo: DocumentRepository,
    version_id: Optional[str] = None,
) -> ContextPack:
    """Build a context pack for the given document.

    Args:
        document_id: The document to build the pack for.
        repo: DocumentRepository to read chunks from.
        version_id: Specific version, or None to use the latest version.

    Returns:
        ContextPack with stable evidence entries.

    Raises:
        ValueError: If document has no chunks or version not found.
    """
    # Resolve version
    if version_id:
        version = repo.get_version(version_id)
    else:
        version = repo.get_latest_version(document_id)

    if version is None:
        raise ValueError(f"No version found for document {document_id}")

    if version.document_id != document_id:
        raise ValueError(
            f"Version {version_id} does not belong to document {document_id}"
        )

    # Read chunks
    chunks = repo.get_chunks_for_document(document_id)
    if not chunks:
        raise ValueError(f"No chunks found for document {document_id}")

    # Build entries
    entries: list[ContextPackEntry] = []
    total_tokens = 0

    for chunk in chunks:
        evidence_id = _make_evidence_id(
            document_id, version.version_id, chunk.chunk_id
        )
        excerpt = _make_excerpt(chunk.text)
        token_estimate = chunk.token_estimate or max(1, len(chunk.text) // 4)

        entries.append(
            ContextPackEntry(
                evidence_id=evidence_id,
                document_id=document_id,
                version_id=version.version_id,
                chunk_id=chunk.chunk_id,
                page_start=chunk.page_start,
                page_end=chunk.page_end,
                element_type=chunk.element_type,
                excerpt=excerpt,
                full_text=chunk.text,
                token_estimate=token_estimate,
            )
        )
        total_tokens += token_estimate

    logger.info(
        "Built context pack for document %s: %d entries, %d total tokens",
        document_id,
        len(entries),
        total_tokens,
    )

    return ContextPack(
        document_id=document_id,
        version_id=version.version_id,
        entries=entries,
        total_tokens=total_tokens,
    )
