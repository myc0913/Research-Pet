"""Tests for Ask This Paper endpoint and service."""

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


def _import_and_parse(client) -> dict:
    with open(SAMPLE_PDF, "rb") as f:
        content = f.read()
    resp = client.post(
        "/api/documents/import-and-parse",
        files={"file": ("sample.pdf", content, "application/pdf")},
    )
    assert resp.status_code == 200, resp.text
    return resp.json()


def _ask_request(overrides=None):
    base = {
        "question": "What is the main topic of this paper?",
        "provider_name": "openai",
        "model": "gpt-4.1-mini",
        "base_url": "https://api.openai.com/v1",
        "api_key": "test-key-sk-12345",
    }
    if overrides:
        base.update(overrides)
    return base


def _setup_mock_llm(mocker, content, finish_reason="stop"):
    """Mock openai.AsyncOpenAI to return the given content."""
    mock_response = mocker.MagicMock()
    mock_choice = mocker.MagicMock()
    mock_choice.message.content = content
    mock_choice.finish_reason = finish_reason
    mock_response.choices = [mock_choice]
    mock_client = mocker.MagicMock()
    mock_client.chat.completions.create = mocker.AsyncMock(return_value=mock_response)
    mocker.patch("openai.AsyncOpenAI", return_value=mock_client)


def _get_evidence_ids(client, doc_id: str) -> list[str]:
    """Get real evidence_ids from a context pack."""
    resp = client.get(f"/api/documents/{doc_id}/context-pack")
    assert resp.status_code == 200
    entries = resp.json()["entries"]
    return [e["evidence_id"] for e in entries]


def _valid_answer_json(evidence_ids: list[str], answerable: bool = True) -> str:
    """Build a valid LLM answer JSON using real evidence_ids."""
    eid0 = evidence_ids[0] if evidence_ids else "fake-001"
    eid1 = evidence_ids[1] if len(evidence_ids) > 1 else eid0
    return json.dumps({
        "answer": "This paper discusses machine learning approaches to natural language processing. The main contribution is a novel architecture for sequence modeling.",
        "answerable": answerable,
        "evidence_ids": [eid0, eid1],
        "confidence_note": "sufficient_context" if answerable else "insufficient_context",
    })


# ── Test: endpoint requires authentication-like provider config ────

class TestAskEndpointBasic:
    def test_empty_question_returns_400(self, client):
        doc = _import_and_parse(client)
        resp = client.post(
            f"/api/documents/{doc['document_id']}/ask",
            json={**_ask_request(), "question": "  "},
        )
        assert resp.status_code == 400

    def test_invalid_document_id_returns_error(self, client):
        resp = client.post(
            "/api/documents/nonexistent-doc-id/ask",
            json=_ask_request(),
        )
        assert resp.status_code == 400
        data = resp.json()
        assert "未找到" in data.get("detail", "")

    def test_unparsed_document_returns_error(self, client):
        # Import without parsing
        with open(SAMPLE_PDF, "rb") as f:
            content = f.read()
        resp = client.post(
            "/api/documents/import",
            files={"file": ("sample.pdf", content, "application/pdf")},
        )
        assert resp.status_code == 200
        doc_id = resp.json()["document_id"]

        resp2 = client.post(
            f"/api/documents/{doc_id}/ask",
            json=_ask_request(),
        )
        assert resp2.status_code == 400

    def test_no_api_key_returns_failed(self, client):
        doc = _import_and_parse(client)
        resp = client.post(
            f"/api/documents/{doc['document_id']}/ask",
            json={**_ask_request(), "api_key": ""},
        )
        assert resp.status_code == 400
        data = resp.json()
        assert "API Key" in data.get("detail", "")


# ── Test: answer with evidence when relevant chunks exist ──────────

class TestAskWithEvidence:
    def test_answer_with_evidence(self, client, mocker):
        doc = _import_and_parse(client)
        evidence_ids = _get_evidence_ids(client, doc["document_id"])
        assert evidence_ids, "Sample PDF must have at least one chunk"

        _setup_mock_llm(mocker, _valid_answer_json(evidence_ids))

        resp = client.post(
            f"/api/documents/{doc['document_id']}/ask",
            json=_ask_request({"question": "What is the main topic?"}),
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["answer_status"] == "answered"
        assert len(data["answer"]) > 0
        assert len(data["evidence_refs"]) > 0
        assert len(data["cited_chunks"]) > 0
        # Every evidence_ref should have page_start, page_end from chunk metadata
        for ref in data["evidence_refs"]:
            assert ref["page_start"] is not None
            assert ref["page_end"] is not None
            assert ref["document_id"] == doc["document_id"]

    def test_answer_returns_only_current_document_evidence(self, client, mocker):
        """Evidence refs must only reference the requested document."""
        doc1 = _import_and_parse(client)

        # Import and parse a second document
        with open(SAMPLE_PDF, "rb") as f:
            content = f.read()
        resp2 = client.post(
            "/api/documents/import-and-parse",
            files={"file": ("sample2.pdf", content, "application/pdf")},
        )
        assert resp2.status_code == 200
        doc2 = resp2.json()

        evidence_ids = _get_evidence_ids(client, doc1["document_id"])
        _setup_mock_llm(mocker, _valid_answer_json(evidence_ids))

        resp = client.post(
            f"/api/documents/{doc1['document_id']}/ask",
            json=_ask_request({"question": "What is the main topic?"}),
        )
        assert resp.status_code == 200
        data = resp.json()

        # All evidence refs must be from doc1, not doc2
        for ref in data["evidence_refs"]:
            assert ref["document_id"] == doc1["document_id"]


# ── Test: insufficient evidence when no relevant chunks ───────────

class TestAskInsufficientEvidence:
    def test_irrelevant_question_returns_insufficient_evidence(self, client, mocker):
        doc = _import_and_parse(client)
        evidence_ids = _get_evidence_ids(client, doc["document_id"])

        # LLM returns answerable=false
        unanswerable_json = json.dumps({
            "answer": "The paper does not discuss quantum computing.",
            "answerable": False,
            "evidence_ids": [],
            "confidence_note": "insufficient_context",
        })
        _setup_mock_llm(mocker, unanswerable_json)

        resp = client.post(
            f"/api/documents/{doc['document_id']}/ask",
            json=_ask_request({"question": "What quantum algorithms are used?"}),
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["answer_status"] == "insufficient_evidence"


# ── Test: invalid LLM citations are removed ─────────────────────────

class TestAskInvalidCitations:
    def test_bogus_evidence_ids_are_filtered(self, client, mocker):
        doc = _import_and_parse(client)

        # LLM returns non-existent evidence IDs
        bogus_json = json.dumps({
            "answer": "This paper makes several claims.",
            "answerable": True,
            "evidence_ids": ["nonexistent-id-001", "fake-id-002"],
            "confidence_note": "sufficient_context",
        })
        _setup_mock_llm(mocker, bogus_json)

        resp = client.post(
            f"/api/documents/{doc['document_id']}/ask",
            json=_ask_request({"question": "What claims does the paper make?"}),
        )
        assert resp.status_code == 200
        data = resp.json()
        # Should be downgraded to insufficient_evidence since no valid refs
        assert data["answer_status"] == "insufficient_evidence"
        assert len(data["evidence_refs"]) == 0

    def test_mixed_valid_and_invalid_ids(self, client, mocker):
        doc = _import_and_parse(client)
        evidence_ids = _get_evidence_ids(client, doc["document_id"])
        valid_id = evidence_ids[0]

        # LLM returns one valid and one bogus ID
        mixed_json = json.dumps({
            "answer": "The paper proposes a novel method.",
            "answerable": True,
            "evidence_ids": [valid_id, "bogus-id-xyz"],
            "confidence_note": "sufficient_context",
        })
        _setup_mock_llm(mocker, mixed_json)

        resp = client.post(
            f"/api/documents/{doc['document_id']}/ask",
            json=_ask_request({"question": "What method is proposed?"}),
        )
        assert resp.status_code == 200
        data = resp.json()
        # Should still pass because at least one valid evidence ref
        assert data["answer_status"] == "answered"
        # Only the valid one should be included
        assert len(data["evidence_refs"]) == 1
        assert data["evidence_refs"][0]["evidence_id"] == valid_id


# ── Test: provider/LLM failure ──────────────────────────────────────

class TestAskProviderFailure:
    def test_provider_auth_failure_returns_controlled_error(self, client, mocker):
        doc = _import_and_parse(client)
        import openai
        mocker.patch(
            "openai.AsyncOpenAI",
            side_effect=openai.AuthenticationError(
                "Invalid API key",
                response=mocker.MagicMock(),
                body=None,
            ),
        )

        resp = client.post(
            f"/api/documents/{doc['document_id']}/ask",
            json=_ask_request(),
        )
        # Provider failure returns 400 with user-friendly message
        assert resp.status_code == 400
        data = resp.json()
        assert "API key" in data.get("detail", "").lower() or "API Key" in data.get("detail", "")

    def test_provider_timeout_returns_controlled_error(self, client, mocker):
        doc = _import_and_parse(client)
        import openai
        mocker.patch(
            "openai.AsyncOpenAI",
            side_effect=openai.APITimeoutError("Request timed out"),
        )

        resp = client.post(
            f"/api/documents/{doc['document_id']}/ask",
            json=_ask_request(),
        )
        assert resp.status_code == 400
        data = resp.json()
        assert "超时" in data.get("detail", "")

    def test_provider_connection_error_returns_controlled_error(self, client, mocker):
        doc = _import_and_parse(client)
        import openai
        mock_req = mocker.MagicMock()
        mocker.patch(
            "openai.AsyncOpenAI",
            side_effect=openai.APIConnectionError(request=mock_req),
        )

        resp = client.post(
            f"/api/documents/{doc['document_id']}/ask",
            json=_ask_request(),
        )
        assert resp.status_code == 400
        data = resp.json()
        assert "连接" in data.get("detail", "") or "网络" in data.get("detail", "")


# ── Test: debug mode ───────────────────────────────────────────────

class TestAskDebugMode:
    def test_debug_mode_includes_diagnostics(self, client, mocker):
        doc = _import_and_parse(client)
        evidence_ids = _get_evidence_ids(client, doc["document_id"])

        _setup_mock_llm(mocker, _valid_answer_json(evidence_ids))

        resp = client.post(
            f"/api/documents/{doc['document_id']}/ask",
            json={**_ask_request(), "debug": True, "question": "What is the topic?"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data.get("diagnostics") is not None
        assert "latency_ms" in data["diagnostics"]

    def test_normal_mode_excludes_diagnostics(self, client, mocker):
        doc = _import_and_parse(client)
        evidence_ids = _get_evidence_ids(client, doc["document_id"])

        _setup_mock_llm(mocker, _valid_answer_json(evidence_ids))

        resp = client.post(
            f"/api/documents/{doc['document_id']}/ask",
            json={**_ask_request(), "debug": False, "question": "What is the topic?"},
        )
        assert resp.status_code == 200
        data = resp.json()
        # Diagnostics should not be in normal response
        assert data.get("diagnostics") is None


# ── Test: cited_chunks have correct metadata ─────────────────────────

class TestAskCitedChunks:
    def test_cited_chunks_have_page_info(self, client, mocker):
        doc = _import_and_parse(client)
        evidence_ids = _get_evidence_ids(client, doc["document_id"])

        _setup_mock_llm(mocker, _valid_answer_json(evidence_ids))

        resp = client.post(
            f"/api/documents/{doc['document_id']}/ask",
            json=_ask_request({"question": "What is the topic?"}),
        )
        assert resp.status_code == 200
        data = resp.json()

        for chunk in data["cited_chunks"]:
            assert "evidence_id" in chunk
            assert "chunk_id" in chunk
            assert chunk["page_start"] >= 1
            assert chunk["page_end"] >= chunk["page_start"]
            assert len(chunk["excerpt"]) > 0


# ── Test: pet/user messages ─────────────────────────────────────────

class TestAskMessages:
    def test_answered_response_has_messages(self, client, mocker):
        doc = _import_and_parse(client)
        evidence_ids = _get_evidence_ids(client, doc["document_id"])

        _setup_mock_llm(mocker, _valid_answer_json(evidence_ids))

        resp = client.post(
            f"/api/documents/{doc['document_id']}/ask",
            json=_ask_request({"question": "What is the topic?"}),
        )
        assert resp.status_code == 200
        data = resp.json()
        assert len(data["user_message"]) > 0
        assert len(data["pet_message"]) > 0

    def test_insufficient_evidence_has_friendly_message(self, client, mocker):
        doc = _import_and_parse(client)

        unanswerable_json = json.dumps({
            "answer": "No relevant information found.",
            "answerable": False,
            "evidence_ids": [],
            "confidence_note": "insufficient_context",
        })
        _setup_mock_llm(mocker, unanswerable_json)

        resp = client.post(
            f"/api/documents/{doc['document_id']}/ask",
            json=_ask_request({"question": "What is the color of the author's car?"}),
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["answer_status"] == "insufficient_evidence"
        assert len(data["pet_message"]) > 0


# ── Test: empty chunks / no content ──────────────────────────────

class TestAskEmptyDocument:
    def test_document_with_no_chunks_returns_insufficient_evidence(self, client):
        # Import without parsing
        with open(SAMPLE_PDF, "rb") as f:
            content = f.read()
        resp = client.post(
            "/api/documents/import",
            files={"file": ("empty.pdf", content, "application/pdf")},
        )
        assert resp.status_code == 200
        doc_id = resp.json()["document_id"]

        # Ask on unparsed doc should return 400 (not parsed)
        resp2 = client.post(
            f"/api/documents/{doc_id}/ask",
            json=_ask_request(),
        )
        assert resp2.status_code == 400


# ── DeepSeek provider tests ───────────────────────────────────────


class TestAskDeepSeek:
    def test_deepseek_fenced_json(self, mocker, client):
        """DeepSeek provider with fenced JSON returns success."""
        doc = _import_and_parse(client)
        doc_id = doc["document_id"]
        eids = _get_evidence_ids(client, doc_id)

        fenced = "```json\n" + _valid_answer_json(eids) + "\n```"
        _setup_mock_llm(mocker, fenced)

        resp = client.post(
            f"/api/documents/{doc_id}/ask",
            json=_ask_request({"provider_name": "deepseek", "model": "deepseek-chat", "debug": True}),
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["answer_status"] == "answered"
        assert data["diagnostics"]["provider_name"] == "deepseek"
        assert "structured_mode" in data["diagnostics"]

    def test_deepseek_malformed_json(self, mocker, client):
        """DeepSeek provider malformed JSON returns controlled failure."""
        doc = _import_and_parse(client)
        doc_id = doc["document_id"]

        _setup_mock_llm(mocker, "not valid json {{{")

        resp = client.post(
            f"/api/documents/{doc_id}/ask",
            json=_ask_request({"provider_name": "deepseek", "model": "deepseek-chat"}),
        )
        assert resp.status_code == 400  # Ask returns 400 on failed status
        data = resp.json()
        assert "detail" in data


# ── Extra prose around JSON ───────────────────────────────────────


class TestAskProseAroundJson:
    def test_prose_around_json_parsed(self, mocker, client):
        """LLM output with prose around JSON is parsed when unambiguous."""
        doc = _import_and_parse(client)
        doc_id = doc["document_id"]
        eids = _get_evidence_ids(client, doc_id)

        valid_json = _valid_answer_json(eids)
        prose_output = f"Here's the answer:\n{valid_json}\nHope that helps."
        _setup_mock_llm(mocker, prose_output)

        resp = client.post(
            f"/api/documents/{doc_id}/ask",
            json=_ask_request({"debug": True}),
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["answer_status"] == "answered"


# ── Repair retry ──────────────────────────────────────────────────


class TestAskRepairRetry:
    def test_repair_retry_success(self, mocker, client):
        """Schema-invalid JSON triggers repair retry that succeeds."""
        doc = _import_and_parse(client)
        doc_id = doc["document_id"]
        eids = _get_evidence_ids(client, doc_id)

        bad_json = json.dumps({
            "answer": "An answer.",
            "answerable": "not_a_bool",
            "evidence_ids": eids[:1],
            "confidence_note": "sufficient_context",
        })
        good_json = _valid_answer_json(eids)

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
            f"/api/documents/{doc_id}/ask",
            json=_ask_request({"debug": True}),
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["answer_status"] == "answered"
        assert data["diagnostics"]["retry_count"] == 1

    def test_repair_retry_failure(self, mocker, client):
        """Both initial and repair retry fail → controlled failure."""
        doc = _import_and_parse(client)
        doc_id = doc["document_id"]

        bad_json = json.dumps({
            "answer": "An answer.",
            "answerable": "not_a_bool",
            "evidence_ids": [],
            "confidence_note": "sufficient_context",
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
            f"/api/documents/{doc_id}/ask",
            json=_ask_request(),
        )
        assert resp.status_code == 400
        data = resp.json()
        assert "detail" in data


# ── Language instruction ──────────────────────────────────────────


class TestAskLanguageInstruction:
    def test_prompt_contains_zh_cn_instruction(self):
        """Ask This Paper system prompt injects zh-CN language instruction."""
        from research_pet.services.ask_this_paper_service import _build_ask_system_prompt
        prompt = _build_ask_system_prompt()
        assert "Simplified Chinese" in prompt
        assert "zh-CN" in prompt
        assert "JSON keys" in prompt or "schema field names" in prompt
        assert "excerpts" in prompt.lower() or "Excerpt" in prompt

    def test_prompt_includes_json_schema(self):
        """Ask prompt still includes the JSON schema."""
        from research_pet.services.ask_this_paper_service import _build_ask_system_prompt
        prompt = _build_ask_system_prompt()
        assert "answer" in prompt
        assert "answerable" in prompt
        assert "evidence_ids" in prompt
        assert "confidence_note" in prompt

    def test_prompt_json_keys_in_english(self):
        """Ask prompt references only English JSON keys."""
        from research_pet.services.ask_this_paper_service import _build_ask_system_prompt
        prompt = _build_ask_system_prompt()
        assert "answer" in prompt
        assert "answerable" in prompt
        assert "evidence_ids" in prompt
        assert "confidence_note" in prompt
        # No translated JSON key names
        assert "回答" not in prompt.split("answer")[0] if "回答" in prompt else True
