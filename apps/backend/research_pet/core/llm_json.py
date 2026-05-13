"""Shared LLM JSON extraction, repair, and diagnostics utilities.

All three LLM pipelines (quick summary, deep reading, ask) must use this
module instead of inline fence-stripping + json.loads().

Rules:
- Strip markdown code fences.
- Extract first valid JSON object from extra prose only when unambiguous.
- Unwrap common safe wrappers ({result, data, answer}).
- Reject ambiguous multiple JSON blocks.
- Detect truncation / incomplete JSON.
- Record parse_error_type and validation_error_type.
- Record raw_output_excerpt for diagnostics only (never user-visible).
- If repair would guess missing evidence, fail instead.
"""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from typing import Any

logger = logging.getLogger("research_pet")

# ── Diagnostics tags ──────────────────────────────────────────────────

SAFE_WRAPPERS = {"result", "data", "answer"}


@dataclass
class ParseDiagnostics:
    """Diagnostics from the JSON extraction step. Hidden from normal UI."""

    parse_error_type: str = "none"  # none, markdown_fence_stripped, json_decode_error, no_json_found, ambiguous_multiple_json, truncation_detected, wrapper_unwrapped
    validation_error_type: str = "none"  # none, pydantic_validation_error
    attempted_modes: list[str] = field(default_factory=list)
    retry_count: int = 0
    raw_output_excerpt: str = ""
    finish_reason: str | None = None
    truncation_hint: bool = False
    structured_mode: str = "prompt_only"


# ── Core extractors ───────────────────────────────────────────────────


def strip_markdown_fences(text: str) -> tuple[str, bool]:
    """Strip ```json / ``` fences from text. Returns (cleaned_text, was_fenced)."""
    cleaned = text.strip()
    was_fenced = False

    if cleaned.startswith("```"):
        was_fenced = True
        lines = cleaned.split("\n")
        # Remove first fence line
        if lines[0].startswith("```"):
            lines = lines[1:]
        # Remove last fence line if it's a lone ```
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        # Also handle trailing ``` after JSON on same line
        if lines and lines[-1].rstrip().endswith("```"):
            last = lines[-1].rstrip()
            if last.endswith("```"):
                lines[-1] = last[:-3].rstrip()
        cleaned = "\n".join(lines).strip()
        was_fenced = True

    return cleaned, was_fenced


def detect_truncation(text: str) -> bool:
    """Heuristic: check if JSON-like text looks truncated (unclosed braces/brackets)."""
    brace_depth = 0
    bracket_depth = 0
    in_string = False
    escape_next = False

    for ch in text:
        if escape_next:
            escape_next = False
            continue
        if ch == "\\" and in_string:
            escape_next = True
            continue
        if ch == '"' and not escape_next:
            in_string = not in_string
            continue
        if in_string:
            continue
        if ch == "{":
            brace_depth += 1
        elif ch == "}":
            brace_depth -= 1
        elif ch == "[":
            bracket_depth += 1
        elif ch == "]":
            bracket_depth -= 1

    return brace_depth > 0 or bracket_depth > 0 or in_string


def unwrap_common_wrappers(data: dict) -> tuple[dict, str | None]:
    """Unwrap known safe wrappers like {"result": {...}}. Returns (unwrapped, wrapper_key)."""
    if not isinstance(data, dict):
        return data, None
    for key in SAFE_WRAPPERS:
        if key in data and isinstance(data[key], dict) and len(data) == 1:
            # Only unwrap when it's the sole key — avoids false matches
            return data[key], key
    return data, None


def _find_json_boundaries(text: str) -> list[tuple[int, int]]:
    """Find all balanced { ... } regions in text. Returns list of (start, end_exclusive)."""
    regions: list[tuple[int, int]] = []
    depth = 0
    start = -1
    in_string = False
    escape_next = False

    for i, ch in enumerate(text):
        if escape_next:
            escape_next = False
            continue
        if ch == "\\" and in_string:
            escape_next = True
            continue
        if ch == '"' and not escape_next:
            in_string = not in_string
            continue
        if in_string:
            continue
        if ch == "{":
            if depth == 0:
                start = i
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0 and start >= 0:
                regions.append((start, i + 1))
                start = -1

    return regions


def extract_json_object(text: str) -> tuple[dict | None, str]:
    """Extract the first valid JSON object from text.

    Returns (parsed_dict_or_None, error_tag).
    error_tag is "none" on success, or an error tag string.
    """
    cleaned, was_fenced = strip_markdown_fences(text)

    # First: try direct parse on the whole cleaned text
    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed, "none"
        # It parsed but wasn't a dict (e.g., a list or string) — still return it
        if isinstance(parsed, list):
            # Wrap list in a dict under a safe key for downstream handling
            logger.debug("LLM returned JSON array instead of object")
            return None, "json_decode_error"
        return None, "json_decode_error"
    except json.JSONDecodeError:
        pass

    # Second: find balanced { ... } regions and try each
    regions = _find_json_boundaries(cleaned)
    if not regions:
        return None, "no_json_found"

    parsed_candidates: list[dict] = []
    for start, end in regions:
        candidate = cleaned[start:end]
        try:
            parsed = json.loads(candidate)
            if isinstance(parsed, dict):
                parsed_candidates.append(parsed)
        except json.JSONDecodeError:
            continue

    if len(parsed_candidates) == 0:
        # Check for truncation
        if detect_truncation(cleaned):
            return None, "truncation_detected"
        return None, "no_json_found"

    if len(parsed_candidates) > 1:
        # Ambiguous: multiple valid JSON objects — reject
        logger.warning(
            "Ambiguous LLM output: %d valid JSON objects found, rejecting",
            len(parsed_candidates),
        )
        return None, "ambiguous_multiple_json"

    return parsed_candidates[0], "none"


# ── Main entry point ──────────────────────────────────────────────────


def parse_llm_json(
    raw_response: str,
    finish_reason: str | None = None,
    structured_mode: str = "prompt_only",
) -> tuple[dict | None, ParseDiagnostics]:
    """Extract and validate JSON from an LLM response.

    Returns (parsed_dict_or_None, ParseDiagnostics).

    The parsed dict is NEVER forwarded to user-visible state without
    further Pydantic schema validation by the caller.

    diagnostic.parse_error_type tags:
      - "none" — successful parse
      - "markdown_fence_stripped" — fences were stripped (informational, parse may succeed)
      - "json_decode_error" — json.loads failed, no valid JSON object found
      - "no_json_found" — no balanced { ... } region found
      - "ambiguous_multiple_json" — multiple valid JSON objects, rejected
      - "truncation_detected" — suspected incomplete JSON
      - "wrapper_unwrapped" — JSON found inside safe wrapper key
    """
    diag = ParseDiagnostics(
        structured_mode=structured_mode,
        finish_reason=finish_reason,
        raw_output_excerpt=raw_response[:500] if len(raw_response) > 500 else raw_response,
    )

    # Check for truncation before trying to parse
    if detect_truncation(raw_response.strip()):
        diag.truncation_hint = True
        # Don't fail yet — some truncated JSON can still parse partially
        logger.debug("Truncation suspected in LLM output (%d chars)", len(raw_response))

    # Step 1: Extract JSON object
    parsed, error_tag = extract_json_object(raw_response)

    if parsed is None:
        diag.parse_error_type = error_tag
        return None, diag

    # Step 2: Check for and unwrap safe wrappers
    unwrapped, wrapper_key = unwrap_common_wrappers(parsed)
    if wrapper_key is not None:
        diag.parse_error_type = "wrapper_unwrapped"
        parsed = unwrapped

    return parsed, diag


def build_repair_prompt(
    schema_description: str,
    validation_error: str,
    original_response: str,
) -> str:
    """Build a repair retry prompt with validation-aware error info.

    Tells the model exactly what was wrong. Does NOT ask the model to
    invent missing evidence — only to fix the JSON structure.
    """
    return (
        "Your previous JSON output was invalid.\n\n"
        f"Schema requirement:\n{schema_description}\n\n"
        f"Validation error:\n{validation_error}\n\n"
        "Please output ONLY the corrected valid JSON. "
        "Do NOT include markdown fences, code blocks, or extra text. "
        "Do NOT invent or add new evidence_ids that were not in the original context. "
        "Only fix the structural/schema issues described above."
    )
