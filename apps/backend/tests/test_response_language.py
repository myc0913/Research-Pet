"""Tests for response language preference contract."""

import pytest

from research_pet.core.response_language import (
    DEFAULT_RESPONSE_LANGUAGE,
    build_response_language_instruction,
    get_response_language,
    is_allowed_language,
)


class TestGetResponseLanguage:
    def test_default_is_zh_cn(self):
        assert get_response_language() == "zh-CN"


class TestIsAllowedLanguage:
    def test_zh_cn_is_allowed(self):
        assert is_allowed_language("zh-CN") is True

    def test_en_us_not_allowed_yet(self):
        assert is_allowed_language("en-US") is False

    def test_unknown_not_allowed(self):
        assert is_allowed_language("ja-JP") is False


class TestBuildResponseLanguageInstruction:
    def test_default_returns_zh_cn_instruction(self):
        instr = build_response_language_instruction()
        assert "Simplified Chinese" in instr
        assert "zh-CN" in instr
        assert "Chinese" in instr

    def test_zh_cn_instruction_mentions_preserve_keys(self):
        instr = build_response_language_instruction("zh-CN")
        assert "JSON keys" in instr
        assert "schema field names" in instr
        assert "English" in instr  # "MUST remain in English"

    def test_zh_cn_instruction_mentions_evidence_excerpts(self):
        instr = build_response_language_instruction("zh-CN")
        assert "excerpts" in instr.lower() or "Excerpt" in instr
        assert "translate" in instr.lower()

    def test_zh_cn_instruction_mentions_preserve_identifiers(self):
        instr = build_response_language_instruction("zh-CN")
        assert "authors" in instr.lower() or "titles" in instr.lower()
        assert "DOI" in instr

    def test_unsupported_language_raises(self):
        with pytest.raises(ValueError, match="Unsupported"):
            build_response_language_instruction("en-US")

    def test_zh_cn_explicit_passes(self):
        instr = build_response_language_instruction("zh-CN")
        assert isinstance(instr, str)
        assert len(instr) > 50

    def test_none_uses_default(self):
        instr1 = build_response_language_instruction(None)
        instr2 = build_response_language_instruction(DEFAULT_RESPONSE_LANGUAGE)
        assert instr1 == instr2
