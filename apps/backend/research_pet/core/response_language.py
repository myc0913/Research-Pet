"""Response language preference contract.

Controls the output language for all LLM-generated user-facing text.

Current default: zh-CN (Simplified Chinese).
English is NOT exposed as a selectable option yet.

Rules:
- User-facing explanations, summaries, analysis, pet narration, error fallback
  copy should be in Simplified Chinese.
- Preserve: paper title, author names, venue, DOI, equations, variable names,
  evidence IDs, chunk IDs, page refs.
- Evidence excerpts keep original language (do not translate).
- Do NOT translate schema field names.
- Do NOT translate JSON keys.
- If the paper is in English, explain in Chinese but cite original evidence refs.

If language switching is introduced later:
- It affects only newly generated quick/deep/ask results.
- Existing reports must be regenerated.
- No midstream translation of existing reports.
"""

from __future__ import annotations

# Current default — the only supported value for now.
DEFAULT_RESPONSE_LANGUAGE = "zh-CN"

# Future: add "en-US" when English is exposed.
_ALLOWED_LANGUAGES: set[str] = {"zh-CN"}

# ── Language instruction fragments ────────────────────────────────────

_ZH_CN_INSTRUCTION = (
    "Response language: Simplified Chinese (zh-CN). "
    "All explanations, summaries, analysis, and narration MUST be written in Simplified Chinese. "
    "Preserve original paper titles, author names, venue, DOI, equations, variable names, "
    "evidence IDs, chunk IDs, and page references exactly as they appear. "
    "Evidence excerpts MUST keep their original language — do NOT translate them. "
    "JSON keys and schema field names MUST remain in English — do NOT translate them. "
    "If the paper is in English, explain in Chinese but cite original English evidence excerpts."
)

_LANGUAGE_INSTRUCTIONS: dict[str, str] = {
    "zh-CN": _ZH_CN_INSTRUCTION,
}


def get_response_language() -> str:
    """Return the current response language preference."""
    return DEFAULT_RESPONSE_LANGUAGE


def is_allowed_language(language: str) -> bool:
    """Check whether a language code is allowed."""
    return language in _ALLOWED_LANGUAGES


def build_response_language_instruction(language: str | None = None) -> str:
    """Build the language instruction string for LLM prompts.

    Args:
        language: Language code. If None, uses DEFAULT_RESPONSE_LANGUAGE.

    Returns:
        A language instruction string for inclusion in system prompts.

    Raises:
        ValueError: If the language is not in the allowed set.
    """
    lang = language or DEFAULT_RESPONSE_LANGUAGE
    if lang not in _ALLOWED_LANGUAGES:
        raise ValueError(
            f"Unsupported response language: {lang}. "
            f"Allowed: {sorted(_ALLOWED_LANGUAGES)}"
        )
    return _LANGUAGE_INSTRUCTIONS[lang]
