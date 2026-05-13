"""Tests for quick summary endpoint with mocked LLM."""

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from research_pet.main import create_app
from research_pet.core.config import override_settings_for_test
from research_pet.core.paths import override_paths_for_test

FIXTURES_DIR = Path(__file__).parent / "fixtures"
SAMPLE_PDF = FIXTURES_DIR / "sample.pdf"


@pytest.fixture
def client(tmp_path):
    data_dir = tmp_path / "ResearchPet"
    override_settings_for_test(app_env="test", app_data_dir=str(data_dir))
    override_paths_for_test(str(data_dir))
    app = create_app()
    return TestClient(app)


def _summarize_request(overrides=None):
    base = {
        "provider_name": "openai",
        "model": "gpt-4.1-mini",
        "base_url": "https://api.openai.com/v1",
        "api_key": "test-key-sk-12345",
    }
    if overrides:
        base.update(overrides)
    return base


def _import_and_parse(client) -> dict:
    with open(SAMPLE_PDF, "rb") as f:
        content = f.read()
    resp = client.post(
        "/api/documents/import-and-parse",
        files={"file": ("sample.pdf", content, "application/pdf")},
    )
    assert resp.status_code == 200, resp.text
    return resp.json()


def _mock_valid_summary_json():
    return json.dumps({
        "one_sentence_summary": "This paper introduces a novel approach to machine learning.",
        "research_problem": "How to improve model efficiency.",
        "method_overview": "The authors propose a new architecture.",
        "key_contributions": ["Novel architecture", "Improved benchmarks"],
        "limitations": ["Limited dataset size"],
        "confidence_note": "sufficient_context",
    })


def _setup_mock_llm(mocker, content, finish_reason="stop"):
    """Helper: mock openai.AsyncOpenAI to return the given content."""
    mock_response = mocker.MagicMock()
    mock_choice = mocker.MagicMock()
    mock_choice.message.content = content
    mock_choice.finish_reason = finish_reason
    mock_response.choices = [mock_choice]

    mock_client = mocker.MagicMock()
    mock_client.chat.completions.create = mocker.AsyncMock(return_value=mock_response)
    mocker.patch("openai.AsyncOpenAI", return_value=mock_client)


# ── Success ────────────────────────────────────────────────────


def test_summarize_success(mocker, client):
    """Generate a quick summary from a parsed document with mocked LLM."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    _setup_mock_llm(mocker, _mock_valid_summary_json())

    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json=_summarize_request(),
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["summary"] is not None
    assert data["summary"]["one_sentence_summary"] == "This paper introduces a novel approach to machine learning."
    assert data["summary"]["document_id"] == doc_id
    assert data["summary"]["provider"] == "openai"
    assert data["summary"]["model"] == "gpt-4.1-mini"
    assert len(data["summary"]["key_contributions"]) == 2
    assert len(data["summary"]["limitations"]) == 1
    assert data["diagnostics"]["status"] == "completed"
    assert data["diagnostics"]["latency_ms"] >= 0


# ── JSON parse failure ─────────────────────────────────────────


def test_summarize_json_parse_failure(mocker, client):
    """Malformed JSON from LLM returns json_parse_failed error."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    _setup_mock_llm(mocker, "not valid json {{{")

    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json=_summarize_request(),
    )
    assert resp.status_code == 400
    assert "json" in resp.json()["detail"].lower()


# ── Validation failure ─────────────────────────────────────────


def test_summarize_validation_failure(mocker, client):
    """Wrong type for a list field causes validation_error."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    # key_contributions should be list[str], not a dict
    bad_json = json.dumps({
        "one_sentence_summary": "A summary.",
        "key_contributions": {"not": "a list"},
        "confidence_note": "sufficient_context",
    })

    _setup_mock_llm(mocker, bad_json)

    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json=_summarize_request(),
    )
    assert resp.status_code == 400


# ── Empty context ──────────────────────────────────────────────


def test_summarize_empty_context(client):
    """Document with no text chunks returns context_empty error."""
    # Import but don't parse — no chunks
    with open(SAMPLE_PDF, "rb") as f:
        content = f.read()
    resp = client.post(
        "/api/documents/import",
        files={"file": ("sample.pdf", content, "application/pdf")},
    )
    assert resp.status_code == 200
    doc_id = resp.json()["document_id"]

    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json=_summarize_request(),
    )
    assert resp.status_code == 400
    assert "解析" in resp.json()["detail"]


def test_summarize_nonexistent_document(client):
    """Summarize a nonexistent document returns error."""
    resp = client.post(
        "/api/documents/nonexistent-id/summarize",
        json=_summarize_request(),
    )
    assert resp.status_code == 400


# ── API key redacted ───────────────────────────────────────────


def test_api_key_not_leaked_in_summarize_response(mocker, client):
    """API key is not echoed back in the summarize response."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    _setup_mock_llm(mocker, _mock_valid_summary_json())

    secret_key = "sk-very-secret-summary-key-12345"
    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json=_summarize_request({"api_key": secret_key}),
    )
    assert resp.status_code == 200
    body = resp.text
    assert secret_key not in body


# ── Provider failure during summary ────────────────────────────


def test_summarize_provider_auth_failure(mocker, client):
    """Provider auth failure during summary returns classified error."""
    import openai

    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    async def raise_auth_error(*args, **kwargs):
        raise openai.AuthenticationError(
            "Invalid API key",
            response=mocker.MagicMock(),
            body={},
        )

    mock_client = mocker.MagicMock()
    mock_client.chat.completions.create = raise_auth_error
    mocker.patch("openai.AsyncOpenAI", return_value=mock_client)

    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json=_summarize_request({"api_key": "wrong-key"}),
    )
    assert resp.status_code == 400
    assert "认证" in resp.json()["detail"] or "provider_auth_failed" in resp.text


# ── Summary persistence ────────────────────────────────────────


def test_summary_persisted(mocker, client):
    """Generated summary is persisted and retrievable."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    _setup_mock_llm(mocker, _mock_valid_summary_json())

    # Generate summary
    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json=_summarize_request(),
    )
    assert resp.status_code == 200

    # Check it's persisted via repository
    from research_pet.repositories.document_repo import DocumentRepository
    from research_pet.core.paths import get_paths

    repo = DocumentRepository(str(get_paths().data_dir))
    saved = repo.get_summary(doc_id)
    assert saved is not None
    assert saved.document_id == doc_id
    assert "novel approach" in saved.one_sentence_summary.lower()
    assert saved.provider == "openai"
    assert saved.model == "gpt-4.1-mini"


# ── Markdown code fence stripping ──────────────────────────────


def test_summarize_strips_markdown_fence(mocker, client):
    """LLM output wrapped in ```json ... ``` fences is correctly parsed."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    fenced_json = "```json\n" + _mock_valid_summary_json() + "\n```"
    _setup_mock_llm(mocker, fenced_json)

    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json=_summarize_request(),
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["summary"] is not None
    assert "novel approach" in data["summary"]["one_sentence_summary"].lower()


# ── DeepSeek provider tests ───────────────────────────────────────


def test_summarize_deepseek_fenced_json(mocker, client):
    """DeepSeek provider with fenced JSON returns success."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    fenced_json = "```json\n" + _mock_valid_summary_json() + "\n```"
    _setup_mock_llm(mocker, fenced_json)

    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json=_summarize_request({"provider_name": "deepseek", "model": "deepseek-chat"}),
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["summary"] is not None
    assert data["diagnostics"]["provider_name"] == "deepseek"
    assert "structured_mode" in data["diagnostics"]


def test_summarize_deepseek_malformed_json(mocker, client):
    """DeepSeek provider malformed JSON returns controlled failure."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    _setup_mock_llm(mocker, "not valid json {{{")

    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json=_summarize_request({"provider_name": "deepseek", "model": "deepseek-chat"}),
    )
    assert resp.status_code == 400
    detail = resp.json()["detail"].lower()
    assert "json" in detail or "格式" in detail


# ── Extra prose around JSON ───────────────────────────────────────


def test_summarize_prose_around_json(mocker, client):
    """LLM output with prose around JSON is parsed when unambiguous."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    valid_json = _mock_valid_summary_json()
    prose_output = f"Here is the summary result:\n{valid_json}\nThis concludes the output."
    _setup_mock_llm(mocker, prose_output)

    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json=_summarize_request(),
    )
    assert resp.status_code == 200, resp.text


# ── Repair retry ──────────────────────────────────────────────────


def test_summarize_repair_retry_success(mocker, client):
    """Schema-invalid JSON triggers repair retry that succeeds."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    # First response: schema-invalid (key_contributions is not a list)
    bad_json = json.dumps({
        "one_sentence_summary": "A summary.",
        "key_contributions": "not a list",
        "confidence_note": "partial_context",
    })
    # Repair response: valid
    good_json = _mock_valid_summary_json()

    bad_response = mocker.MagicMock()
    bad_choice = mocker.MagicMock()
    bad_choice.message.content = bad_json
    bad_choice.finish_reason = "stop"
    bad_response.choices = [bad_choice]

    good_response = mocker.MagicMock()
    good_choice = mocker.MagicMock()
    good_choice.message.content = good_json
    good_choice.finish_reason = "stop"
    good_response.choices = [good_choice]

    mock_client = mocker.MagicMock()
    mock_client.chat.completions.create = mocker.AsyncMock(
        side_effect=[bad_response, good_response]
    )
    mocker.patch("openai.AsyncOpenAI", return_value=mock_client)

    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json=_summarize_request(),
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["summary"] is not None
    # Retry count should be 1
    assert data["diagnostics"]["retry_count"] == 1


def test_summarize_repair_retry_failure(mocker, client):
    """Both initial and repair retry fail → controlled failure."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    bad_json = json.dumps({
        "one_sentence_summary": "A summary.",
        "key_contributions": "not a list",
        "confidence_note": "partial_context",
    })

    bad_response = mocker.MagicMock()
    bad_choice = mocker.MagicMock()
    bad_choice.message.content = bad_json
    bad_choice.finish_reason = "stop"
    bad_response.choices = [bad_choice]

    mock_client = mocker.MagicMock()
    mock_client.chat.completions.create = mocker.AsyncMock(return_value=bad_response)
    mocker.patch("openai.AsyncOpenAI", return_value=mock_client)

    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json=_summarize_request(),
    )
    assert resp.status_code == 400
    assert resp.json()["detail"] is not None


# ── Diagnostics ───────────────────────────────────────────────────


def test_summarize_diagnostics_contains_parse_status(mocker, client):
    """Diagnostics include parse_error_type and retry_count."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    _setup_mock_llm(mocker, _mock_valid_summary_json())

    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json=_summarize_request(),
    )
    assert resp.status_code == 200
    data = resp.json()
    diag = data["diagnostics"]
    assert "parse_error_type" in diag
    assert "provider_name" in diag
    assert "structured_mode" in diag
    assert "retry_count" in diag
    # Raw output excerpt must NOT appear in user-visible response body
    assert "raw_output_excerpt" not in resp.text.lower()


# ── Language instruction ──────────────────────────────────────────


def test_summary_prompt_contains_zh_cn_language_instruction():
    """Quick summary system prompt injects zh-CN language instruction."""
    from research_pet.services.summarize_service import _build_summary_system_prompt
    prompt = _build_summary_system_prompt()
    assert "Simplified Chinese" in prompt
    assert "zh-CN" in prompt
    assert "JSON keys" in prompt  # JSON keys must remain English
    assert "excerpts" in prompt.lower() or "Excerpt" in prompt  # evidence excerpts preserved


def test_summary_prompt_includes_json_schema():
    """Quick summary prompt still includes the JSON schema."""
    from research_pet.services.summarize_service import _build_summary_system_prompt
    prompt = _build_summary_system_prompt()
    assert "one_sentence_summary" in prompt
    assert "key_contributions" in prompt
    assert "confidence_note" in prompt
