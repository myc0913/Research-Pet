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


def _setup_mock_llm(mocker, content):
    """Helper: mock openai.AsyncOpenAI to return the given content."""
    mock_response = mocker.MagicMock()
    mock_response.choices = [mocker.MagicMock()]
    mock_response.choices[0].message.content = content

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
