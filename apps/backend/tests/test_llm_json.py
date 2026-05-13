"""Tests for shared LLM JSON extraction/repair utilities."""

import json

import pytest

from research_pet.core.llm_json import (
    ParseDiagnostics,
    build_repair_prompt,
    detect_truncation,
    extract_json_object,
    parse_llm_json,
    strip_markdown_fences,
    unwrap_common_wrappers,
)


# ── strip_markdown_fences ─────────────────────────────────────────────


class TestStripMarkdownFences:
    def test_plain_json_unchanged(self):
        text = '{"key": "value"}'
        cleaned, was_fenced = strip_markdown_fences(text)
        assert cleaned == '{"key": "value"}'
        assert was_fenced is False

    def test_strips_json_fence(self):
        text = '```json\n{"key": "value"}\n```'
        cleaned, was_fenced = strip_markdown_fences(text)
        assert cleaned == '{"key": "value"}'
        assert was_fenced is True

    def test_strips_plain_fence(self):
        text = '```\n{"key": "value"}\n```'
        cleaned, was_fenced = strip_markdown_fences(text)
        assert cleaned == '{"key": "value"}'
        assert was_fenced is True

    def test_strips_trailing_fence_on_same_line(self):
        text = '```json\n{"key": "value"}```'
        cleaned, was_fenced = strip_markdown_fences(text)
        assert '{"key": "value"}' in cleaned
        assert '```' not in cleaned
        assert was_fenced is True

    def test_fence_with_leading_whitespace(self):
        text = '  ```json\n{"key": "value"}\n```  '
        cleaned, was_fenced = strip_markdown_fences(text)
        assert cleaned == '{"key": "value"}'
        assert was_fenced is True


# ── detect_truncation ──────────────────────────────────────────────────


class TestDetectTruncation:
    def test_balanced_json_is_not_truncated(self):
        assert detect_truncation('{"key": "value"}') is False

    def test_unclosed_brace_is_truncated(self):
        assert detect_truncation('{"key": "value"') is True

    def test_unclosed_bracket_is_truncated(self):
        assert detect_truncation('{"list": [1, 2') is True

    def test_unclosed_string_is_truncated(self):
        assert detect_truncation('{"key": "unclosed string') is True

    def test_nested_balanced_is_ok(self):
        assert detect_truncation('{"a": {"b": [1, 2]}}') is False

    def test_nested_unbalanced_is_truncated(self):
        assert detect_truncation('{"a": {"b": [1, 2]}') is True


# ── unwrap_common_wrappers ────────────────────────────────────────────


class TestUnwrapCommonWrappers:
    def test_unwrap_result(self):
        data = {"result": {"key": "value"}}
        unwrapped, key = unwrap_common_wrappers(data)
        assert unwrapped == {"key": "value"}
        assert key == "result"

    def test_unwrap_data(self):
        data = {"data": {"key": "value"}}
        unwrapped, key = unwrap_common_wrappers(data)
        assert unwrapped == {"key": "value"}
        assert key == "data"

    def test_unwrap_answer(self):
        data = {"answer": {"text": "hello"}}
        unwrapped, key = unwrap_common_wrappers(data)
        assert unwrapped == {"text": "hello"}
        assert key == "answer"

    def test_no_unwrap_when_multiple_keys(self):
        data = {"result": {"key": "value"}, "other": 1}
        unwrapped, key = unwrap_common_wrappers(data)
        assert unwrapped == data
        assert key is None

    def test_no_unwrap_without_known_wrapper(self):
        data = {"unknown": {"key": "value"}}
        unwrapped, key = unwrap_common_wrappers(data)
        assert unwrapped == data
        assert key is None

    def test_non_dict_passes_through(self):
        assert unwrap_common_wrappers([1, 2, 3]) == ([1, 2, 3], None)


# ── extract_json_object ───────────────────────────────────────────────


class TestExtractJsonObject:
    def test_plain_json_parses(self):
        parsed, error = extract_json_object('{"key": "value"}')
        assert parsed == {"key": "value"}
        assert error == "none"

    def test_fenced_json_parses(self):
        parsed, error = extract_json_object('```json\n{"key": "value"}\n```')
        assert parsed == {"key": "value"}
        assert error == "none"

    def test_json_with_prose_prefix(self):
        text = 'Here is the result:\n{"key": "value"}'
        parsed, error = extract_json_object(text)
        assert parsed == {"key": "value"}
        assert error == "none"

    def test_json_with_prose_suffix(self):
        text = '{"key": "value"}\nThat is all.'
        parsed, error = extract_json_object(text)
        assert parsed == {"key": "value"}
        assert error == "none"

    def test_json_surrounded_by_prose(self):
        text = 'Some text before.\n{"key": "value"}\nSome text after.'
        parsed, error = extract_json_object(text)
        assert parsed == {"key": "value"}
        assert error == "none"

    def test_no_json_found(self):
        parsed, error = extract_json_object("This is just prose, no JSON here.")
        assert parsed is None
        assert error == "no_json_found"

    def test_truncated_json_detected(self):
        parsed, error = extract_json_object('{"key": "unclosed')
        assert parsed is None
        # Should detect truncation since there's an unclosed brace
        assert error in ("truncation_detected", "no_json_found")

    def test_ambiguous_multiple_json(self):
        text = '{"a": 1}\n{"b": 2}'
        parsed, error = extract_json_object(text)
        assert parsed is None
        assert error == "ambiguous_multiple_json"

    def test_nested_objects_single_top_level(self):
        text = '{"outer": {"inner": "value"}, "list": [1, 2]}'
        parsed, error = extract_json_object(text)
        assert parsed == {"outer": {"inner": "value"}, "list": [1, 2]}
        assert error == "none"

    def test_json_inside_fenced_block_with_prose(self):
        text = 'Let me give you the result:\n```json\n{"key": "value"}\n```\nHope that helps.'
        parsed, error = extract_json_object(text)
        assert parsed == {"key": "value"}
        assert error == "none"

    def test_extra_prose_but_one_valid_json(self):
        # Prose with one JSON — should succeed
        text = 'I found this: {"answer": "yes", "answerable": true, "evidence_ids": ["abc123"], "confidence_note": "sufficient_context"}'
        parsed, error = extract_json_object(text)
        assert parsed is not None
        assert error == "none"

    def test_malformed_json_rejected(self):
        parsed, error = extract_json_object("not valid json {{{")
        assert parsed is None
        assert error in ("no_json_found", "json_decode_error")


# ── parse_llm_json ────────────────────────────────────────────────────


class TestParseLlmJson:
    def test_successful_parse(self):
        parsed, diag = parse_llm_json('{"key": "value"}')
        assert parsed == {"key": "value"}
        assert diag.parse_error_type == "none"
        assert diag.raw_output_excerpt != ""

    def test_failure_with_diagnostics(self):
        parsed, diag = parse_llm_json("not json at all")
        assert parsed is None
        assert diag.parse_error_type != "none"
        assert diag.raw_output_excerpt != ""
        # raw excerpt should be capped
        assert len(diag.raw_output_excerpt) <= 510

    def test_truncation_hint_set(self):
        parsed, diag = parse_llm_json('{"key": "unclosed')
        assert parsed is None
        assert diag.truncation_hint is True or diag.parse_error_type == "truncation_detected"

    def test_finish_reason_stored(self):
        _, diag = parse_llm_json('{"key": "value"}', finish_reason="length")
        assert diag.finish_reason == "length"

    def test_structured_mode_stored(self):
        _, diag = parse_llm_json('{"key": "value"}', structured_mode="json_object")
        assert diag.structured_mode == "json_object"

    def test_wrapper_unwrapped(self):
        parsed, diag = parse_llm_json('{"result": {"key": "value"}}')
        assert parsed == {"key": "value"}
        assert diag.parse_error_type == "wrapper_unwrapped"

    def test_diagnostics_not_include_full_raw_on_success(self):
        # On success, raw_output_excerpt is stored but not user-visible
        _, diag = parse_llm_json('{"key": "value"}')
        # raw_output_excerpt exists for diagnostics but is in ParseDiagnostics (not user-visible)
        assert isinstance(diag.raw_output_excerpt, str)
        assert len(diag.raw_output_excerpt) > 0

    def test_long_response_excerpt_truncated(self):
        long_text = "x" * 2000
        _, diag = parse_llm_json(long_text)
        # excerpt should be <= 500 chars (plus some margin)
        assert len(diag.raw_output_excerpt) <= 550

    def test_empty_json_object_parses(self):
        parsed, diag = parse_llm_json("{}")
        assert parsed == {}
        assert diag.parse_error_type == "none"


# ── build_repair_prompt ───────────────────────────────────────────────


class TestBuildRepairPrompt:
    def test_includes_schema_and_error(self):
        prompt = build_repair_prompt(
            schema_description='{"required_field": "string"}',
            validation_error="Field 'required_field' is missing",
            original_response='{"wrong_field": "value"}',
        )
        assert '"required_field": "string"' in prompt
        assert "Field 'required_field' is missing" in prompt
        assert "corrected" in prompt.lower()
        assert "json" in prompt.lower()

    def test_instructs_no_extra_text(self):
        prompt = build_repair_prompt(
            schema_description="schema",
            validation_error="error",
            original_response="bad json",
        )
        assert "markdown" in prompt.lower() or "extra text" in prompt.lower() or "code blocks" in prompt.lower()
        assert "ONLY the corrected" in prompt

    def test_instructs_no_invented_evidence(self):
        prompt = build_repair_prompt(
            schema_description="schema",
            validation_error="error",
            original_response="bad",
        )
        assert "Do NOT invent" in prompt
