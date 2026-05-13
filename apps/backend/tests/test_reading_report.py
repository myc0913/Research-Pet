"""Tests for deep reading report generation and retrieval."""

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


def _read_request(overrides=None):
    base = {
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
    """Get real evidence_ids from a context pack for test claim construction."""
    resp = client.get(f"/api/documents/{doc_id}/context-pack")
    assert resp.status_code == 200
    entries = resp.json()["entries"]
    return [e["evidence_id"] for e in entries]


def _mock_valid_report_json(evidence_ids: list[str]) -> str:
    """Build a valid reading report JSON using real evidence_ids."""
    eid0 = evidence_ids[0] if len(evidence_ids) > 0 else "fake-evidence-001"
    eid1 = evidence_ids[1] if len(evidence_ids) > 1 else "fake-evidence-002"

    report = {
        "paper_type": "research",
        "pet_summary": "This paper introduces a novel approach to machine learning. The authors propose a new architecture that improves efficiency. The experimental results show promising performance on benchmark datasets. The paper is well-structured and the contributions are clearly explained. Overall, this is a solid research contribution.",
        "one_sentence_contribution": "A novel architecture for improving model efficiency on standard benchmarks.",
        "research_problem": "How to improve model efficiency without sacrificing accuracy.",
        "method_overview": "The authors propose a new neural network architecture with attention mechanisms.",
        "key_contributions": [
            {
                "text": "The paper proposes a novel architecture for efficient learning.",
                "claim_type": "direct_fact",
                "evidence_ids": [eid0],
            },
            {
                "text": "The method improves accuracy by 5% on standard benchmarks.",
                "claim_type": "direct_fact",
                "evidence_ids": [eid0, eid1],
            },
        ],
        "experiments_and_results": [
            {
                "text": "Experiments on three datasets show consistent improvement.",
                "claim_type": "grounded_summary",
                "evidence_ids": [eid1],
            },
        ],
        "limitations": [
            {
                "text": "The dataset size is limited to 10K samples.",
                "claim_type": "grounded_summary",
                "evidence_ids": [eid0],
            },
            {
                "text": "Generalization to other domains may be uncertain.",
                "claim_type": "model_inference",
                "evidence_ids": [],
            },
        ],
        "open_questions": [
            {
                "text": "How does the method scale to larger datasets?",
                "claim_type": "model_inference",
                "evidence_ids": [],
            },
        ],
        "important_terms": [
            {"term": "Attention Mechanism", "definition": "A neural network component that weighs input importance.", "evidence_ids": [eid0]},
        ],
        "recommended_reading_order": ["Introduction", "Method", "Results", "Discussion"],
        "evidence_summary": "The evidence covers the main method and experimental results with two chunks of text. Coverage is sufficient for a basic understanding.",
        "confidence_note": "sufficient_context",
    }
    return json.dumps(report)


# ── Successful report generation ───────────────────────────────────


def test_read_success(mocker, client):
    """Generate a deep reading report from a parsed document with mocked LLM."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]
    eids = _get_evidence_ids(client, doc_id)
    assert len(eids) >= 1

    _setup_mock_llm(mocker, _mock_valid_report_json(eids))

    resp = client.post(
        f"/api/documents/{doc_id}/read",
        json=_read_request(),
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()

    report = data["report"]
    assert report is not None
    assert report["document_id"] == doc_id
    assert len(report["version_id"]) > 0
    assert report["paper_type"] == "research"
    assert len(report["pet_summary"]) > 0
    assert len(report["key_contributions"]) >= 1
    assert len(report["experiments_and_results"]) >= 1
    assert len(report["limitations"]) >= 1
    assert len(report["open_questions"]) >= 1
    assert report["status"] == "ready"
    assert report["provider"] == "openai"
    assert report["model"] == "gpt-4.1-mini"
    assert len(report["confidence_overview"]) > 0
    # Diagnostics should be hidden from normal UI
    assert "latency_ms" in report["diagnostics"]

    diag = data["diagnostics"]
    assert diag["status"] == "completed"


def test_report_persisted_and_retrievable(mocker, client):
    """Generated report is persisted and retrievable via GET /report."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]
    eids = _get_evidence_ids(client, doc_id)

    _setup_mock_llm(mocker, _mock_valid_report_json(eids))

    # Generate report
    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 200

    # Retrieve
    resp = client.get(f"/api/documents/{doc_id}/report")
    assert resp.status_code == 200, resp.text
    report = resp.json()
    assert report["document_id"] == doc_id
    assert report["paper_type"] == "research"
    assert len(report["key_contributions"]) >= 1
    assert report["status"] == "ready"


def test_report_404_when_not_generated(client):
    """GET /report returns 404 when no report exists."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    resp = client.get(f"/api/documents/{doc_id}/report")
    assert resp.status_code == 404


# ── Evidence binding: valid evidence_ids ───────────────────────────


def test_claims_bound_to_valid_evidence_ids(mocker, client):
    """Claims with valid evidence_ids get EvidenceRefs with chunk/page data."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]
    eids = _get_evidence_ids(client, doc_id)
    assert len(eids) >= 1

    _setup_mock_llm(mocker, _mock_valid_report_json(eids))

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 200
    report = resp.json()["report"]

    # First key contribution should have evidence refs bound from context pack
    kc = report["key_contributions"][0]
    assert len(kc["evidence_refs"]) >= 1
    ref = kc["evidence_refs"][0]
    assert ref["evidence_id"] == eids[0]
    assert ref["document_id"] == doc_id
    assert len(ref["chunk_id"]) == 12
    assert ref["page_start"] >= 1
    assert len(ref["excerpt"]) > 0


# ── Evidence binding: unknown evidence_ids ─────────────────────────


def test_unknown_evidence_ids_downgraded(mocker, client):
    """Claims citing unknown evidence_ids are downgraded to uncertain/model_inference."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    # Build report with a fake evidence_ids that doesn't exist in context pack
    bad_json = json.dumps({
        "paper_type": "research",
        "pet_summary": "A test summary of the paper.",
        "one_sentence_contribution": "A contribution statement.",
        "research_problem": "A research problem.",
        "method_overview": "A method overview.",
        "key_contributions": [
            {
                "text": "A claim with a non-existent evidence ID.",
                "claim_type": "direct_fact",
                "evidence_ids": ["nonexistent-evid-999"],
            },
        ],
        "experiments_and_results": [],
        "limitations": [],
        "open_questions": [],
        "important_terms": [],
        "recommended_reading_order": [],
        "evidence_summary": "",
        "confidence_note": "partial_context",
    })

    _setup_mock_llm(mocker, bad_json)

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 200, resp.text
    report = resp.json()["report"]

    # Unknown evidence_id → claim should be downgraded
    kc = report["key_contributions"][0]
    # No evidence refs because the ID was unknown
    assert len(kc["evidence_refs"]) == 0
    # Should be downgraded from direct_fact to model_inference
    assert kc["claim_type"] in ("model_inference",)
    # Should be weak or invalid
    assert kc["validation_status"] in ("weak", "invalid")
    # Report should be partial (unknown IDs)
    assert report["status"] in ("partial", "failed")

    # Diagnostics should record the unknown IDs
    assert "nonexistent-evid-999" in report["diagnostics"].get("unknown_evidence_ids", [])


# ── direct_fact without evidence hidden ────────────────────────────


def test_direct_fact_without_evidence_is_hidden(mocker, client):
    """direct_fact without any evidence_ids is hidden from user-visible claims."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    no_evidence_json = json.dumps({
        "paper_type": "research",
        "pet_summary": "A summary of the paper.",
        "one_sentence_contribution": "A contribution.",
        "research_problem": "A problem.",
        "method_overview": "A method.",
        "key_contributions": [
            {
                "text": "A claim without any evidence at all.",
                "claim_type": "direct_fact",
                "evidence_ids": [],
            },
        ],
        "experiments_and_results": [],
        "limitations": [],
        "open_questions": [],
        "important_terms": [],
        "recommended_reading_order": [],
        "evidence_summary": "",
        "confidence_note": "partial_context",
    })

    _setup_mock_llm(mocker, no_evidence_json)

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 200, resp.text
    report = resp.json()["report"]

    kc = report["key_contributions"][0]
    assert kc["user_visible"] is False
    assert kc["validation_status"] == "invalid"


# ── model_inference cannot be verified ─────────────────────────────


def test_model_inference_not_verified(mocker, client):
    """model_inference claims are always weak, never verified."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]
    eids = _get_evidence_ids(client, doc_id)

    # Even with valid evidence, model_inference should stay weak
    inference_json = json.dumps({
        "paper_type": "research",
        "pet_summary": "A summary.",
        "one_sentence_contribution": "Contribution.",
        "research_problem": "Problem.",
        "method_overview": "Method.",
        "key_contributions": [
            {
                "text": "This approach might generalize to other domains.",
                "claim_type": "model_inference",
                "evidence_ids": [eids[0]] if eids else [],
            },
        ],
        "experiments_and_results": [],
        "limitations": [],
        "open_questions": [],
        "important_terms": [],
        "recommended_reading_order": [],
        "evidence_summary": "",
        "confidence_note": "partial_context",
    })

    _setup_mock_llm(mocker, inference_json)

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 200, resp.text
    report = resp.json()["report"]

    kc = report["key_contributions"][0]
    assert kc["claim_type"] == "model_inference"
    assert kc["confidence_label"] != "verified"
    assert kc["confidence_label"] in ("ai_generated", "uncertain")
    assert kc["validation_status"] == "weak"


# ── Malformed JSON ─────────────────────────────────────────────────


def test_read_malformed_json(mocker, client):
    """Malformed JSON from LLM returns json_parse_failed error."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    _setup_mock_llm(mocker, "not valid json {{{")

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 400
    assert "json" in resp.json()["detail"].lower()


# ── Schema-invalid JSON ────────────────────────────────────────────


def test_read_schema_invalid_json(mocker, client):
    """JSON that doesn't match the schema returns schema_validation_failed."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    # key_contributions should be a list, not a string — Pydantic will reject
    bad_json = json.dumps({"key_contributions": "not a list"})

    _setup_mock_llm(mocker, bad_json)

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 400
    detail = resp.json()["detail"]
    assert "schema" in detail.lower() or "格式" in detail


# ── Empty context pack ─────────────────────────────────────────────


def test_read_empty_context(client):
    """Unparsed document returns context_pack_empty error."""
    with open(SAMPLE_PDF, "rb") as f:
        content = f.read()
    resp = client.post(
        "/api/documents/import",
        files={"file": ("sample.pdf", content, "application/pdf")},
    )
    assert resp.status_code == 200
    doc_id = resp.json()["document_id"]

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 400
    assert "解析" in resp.json()["detail"]


def test_read_nonexistent_document(client):
    """Read on nonexistent document returns error."""
    resp = client.post(
        "/api/documents/nonexistent-id/read",
        json=_read_request(),
    )
    assert resp.status_code == 400


# ── Markdown code fence stripping ──────────────────────────────────


def test_read_strips_markdown_fence(mocker, client):
    """LLM output wrapped in ```json ... ``` fences is correctly parsed."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]
    eids = _get_evidence_ids(client, doc_id)

    fenced = "```json\n" + _mock_valid_report_json(eids) + "\n```"
    _setup_mock_llm(mocker, fenced)

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 200, resp.text
    report = resp.json()["report"]
    assert report is not None
    assert report["paper_type"] == "research"


# ── API key not leaked ─────────────────────────────────────────────


def test_api_key_not_leaked_in_report_response(mocker, client):
    """API key is not echoed in the report response."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]
    eids = _get_evidence_ids(client, doc_id)

    _setup_mock_llm(mocker, _mock_valid_report_json(eids))

    secret_key = "sk-very-secret-report-key-12345"
    resp = client.post(
        f"/api/documents/{doc_id}/read",
        json=_read_request({"api_key": secret_key}),
    )
    assert resp.status_code == 200
    assert secret_key not in resp.text


# ── Provider auth failure ──────────────────────────────────────────


def test_read_provider_auth_failure(mocker, client):
    """Provider auth failure during reading returns classified error."""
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
        f"/api/documents/{doc_id}/read",
        json=_read_request({"api_key": "wrong-key"}),
    )
    assert resp.status_code == 400
    assert "认证" in resp.json()["detail"] or "provider_auth_failed" in resp.text


# ── Empty claim lists ──────────────────────────────────────────────


def test_read_all_claims_empty(mocker, client):
    """LLM returns no claims but has summary content → report status is partial."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    empty_json = json.dumps({
        "paper_type": "unknown",
        "pet_summary": "Could not extract meaningful content.",
        "one_sentence_contribution": "",
        "research_problem": "",
        "method_overview": "",
        "key_contributions": [],
        "experiments_and_results": [],
        "limitations": [],
        "open_questions": [],
        "important_terms": [],
        "recommended_reading_order": [],
        "evidence_summary": "",
        "confidence_note": "insufficient_context",
    })

    _setup_mock_llm(mocker, empty_json)

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 200, resp.text
    report = resp.json()["report"]
    assert report["status"] == "partial"


def test_read_completely_empty_returns_failed(mocker, client):
    """LLM returns entirely empty response → report status is failed."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    truly_empty_json = json.dumps({
        "paper_type": "unknown",
        "pet_summary": "",
        "one_sentence_contribution": "",
        "research_problem": "",
        "method_overview": "",
        "key_contributions": [],
        "experiments_and_results": [],
        "limitations": [],
        "open_questions": [],
        "important_terms": [],
        "recommended_reading_order": [],
        "evidence_summary": "",
        "confidence_note": "insufficient_context",
    })

    _setup_mock_llm(mocker, truly_empty_json)

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 400
    assert "no_content" in resp.text.lower() or "未能" in resp.json()["detail"]


# ── Evidence IDs stability across read requests ────────────────────


def test_evidence_ids_stable_across_reads(mocker, client):
    """The same document produces the same evidence_ids across multiple reads."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    eids1 = _get_evidence_ids(client, doc_id)
    eids2 = _get_evidence_ids(client, doc_id)
    assert eids1 == eids2

    _setup_mock_llm(mocker, _mock_valid_report_json(eids1))

    resp1 = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    resp2 = client.post(f"/api/documents/{doc_id}/read", json=_read_request())

    r1 = resp1.json()["report"]
    r2 = resp2.json()["report"]
    assert r1["version_id"] == r2["version_id"]

    # Key contributions should have same evidence refs
    kc1_evidence = [ref["evidence_id"] for ref in r1["key_contributions"][0]["evidence_refs"]]
    kc2_evidence = [ref["evidence_id"] for ref in r2["key_contributions"][0]["evidence_refs"]]
    assert kc1_evidence == kc2_evidence


# ── Confidence overview ────────────────────────────────────────────


def test_confidence_overview_counts(mocker, client):
    """Confidence overview correctly counts visible/hidden claims."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]
    eids = _get_evidence_ids(client, doc_id)

    _setup_mock_llm(mocker, _mock_valid_report_json(eids))

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 200
    overview = resp.json()["report"]["confidence_overview"]
    assert overview["total_claims"] >= 5
    assert overview["visible_claims"] >= 1
    assert "verified" in overview["by_confidence"]
    assert overview["paper_confidence"] == "sufficient_context"


# ── DeepSeek provider tests ───────────────────────────────────────


def test_read_deepseek_fenced_json(mocker, client):
    """DeepSeek provider with fenced JSON returns success."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]
    eids = _get_evidence_ids(client, doc_id)

    fenced_json = "```json\n" + _mock_valid_report_json(eids) + "\n```"
    _setup_mock_llm(mocker, fenced_json)

    resp = client.post(
        f"/api/documents/{doc_id}/read",
        json=_read_request({"provider_name": "deepseek", "model": "deepseek-chat"}),
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["report"] is not None
    assert data["diagnostics"]["provider_name"] == "deepseek"
    assert "structured_mode" in data["diagnostics"]


def test_read_deepseek_malformed_json(mocker, client):
    """DeepSeek provider malformed JSON returns controlled failure."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    _setup_mock_llm(mocker, "not valid json {{{")

    resp = client.post(
        f"/api/documents/{doc_id}/read",
        json=_read_request({"provider_name": "deepseek", "model": "deepseek-chat"}),
    )
    assert resp.status_code == 400
    detail = resp.json()["detail"].lower()
    assert "json" in detail or "格式" in detail


# ── Extra prose around JSON ───────────────────────────────────────


def test_read_prose_around_json(mocker, client):
    """LLM output with prose around JSON is parsed when unambiguous."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]
    eids = _get_evidence_ids(client, doc_id)

    valid_json = _mock_valid_report_json(eids)
    prose_output = f"Here is the reading report:\n{valid_json}\nEnd of report."
    _setup_mock_llm(mocker, prose_output)

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 200, resp.text


# ── Repair retry ──────────────────────────────────────────────────


def test_read_repair_retry_success(mocker, client):
    """Schema-invalid JSON triggers repair retry that succeeds."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]
    eids = _get_evidence_ids(client, doc_id)

    # First response: schema-invalid (key_contributions is string, not list)
    bad_json = json.dumps({
        "paper_type": "research",
        "pet_summary": "A summary.",
        "key_contributions": "not a list",
        "confidence_note": "partial_context",
    })
    good_json = _mock_valid_report_json(eids)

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

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["report"] is not None
    assert data["diagnostics"]["retry_count"] == 1


def test_read_repair_retry_failure(mocker, client):
    """Both initial and repair retry fail → controlled failure."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    bad_json = json.dumps({
        "paper_type": "research",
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

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 400
    assert resp.json()["detail"] is not None


# ── Diagnostics ───────────────────────────────────────────────────


def test_read_diagnostics_contains_parse_status(mocker, client):
    """Diagnostics include parse_error_type and provider metadata."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]
    eids = _get_evidence_ids(client, doc_id)

    _setup_mock_llm(mocker, _mock_valid_report_json(eids))

    resp = client.post(f"/api/documents/{doc_id}/read", json=_read_request())
    assert resp.status_code == 200
    data = resp.json()
    diag = data["diagnostics"]
    assert "parse_error_type" in diag
    assert "provider_name" in diag
    assert "structured_mode" in diag
    assert "retry_count" in diag
    # Raw output excerpt must NOT appear in user-visible response
    assert "raw_output_excerpt" not in resp.text.lower()


# ── Language instruction ──────────────────────────────────────────


def test_reading_prompt_contains_zh_cn_language_instruction():
    """Deep reading system prompt injects zh-CN language instruction."""
    from research_pet.services.reading_report_service import _build_reading_system_prompt
    prompt = _build_reading_system_prompt()
    assert "Simplified Chinese" in prompt
    assert "zh-CN" in prompt
    assert "JSON keys" in prompt or "schema field names" in prompt
    assert "excerpts" in prompt.lower() or "Excerpt" in prompt


def test_reading_prompt_includes_json_schema():
    """Reading prompt still includes the JSON schema."""
    from research_pet.services.reading_report_service import _build_reading_system_prompt
    prompt = _build_reading_system_prompt()
    assert "paper_type" in prompt
    assert "key_contributions" in prompt
    assert "confidence_note" in prompt


def test_reading_prompt_json_keys_in_english():
    """Reading prompt references only English JSON keys."""
    from research_pet.services.reading_report_service import _build_reading_system_prompt
    prompt = _build_reading_system_prompt()
    # Key field names remain in English
    assert "paper_type" in prompt
    assert "pet_summary" in prompt
    assert "one_sentence_contribution" in prompt
    assert "research_problem" in prompt
    assert "method_overview" in prompt
    # No translated JSON key names
    assert "论文类型" not in prompt
