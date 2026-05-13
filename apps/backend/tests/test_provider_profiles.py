"""Tests for provider profile CRUD endpoints."""

import pytest
from fastapi.testclient import TestClient

from research_pet.main import create_app
from research_pet.core.config import override_settings_for_test
from research_pet.core.paths import override_paths_for_test


@pytest.fixture
def client(tmp_path):
    data_dir = tmp_path / "ResearchPet"
    override_settings_for_test(app_env="test", app_data_dir=str(data_dir))
    override_paths_for_test(str(data_dir))
    app = create_app()
    return TestClient(app)


def _create_profile(client, overrides=None) -> dict:
    base = {
        "name": "Test Profile",
        "provider": "openai",
        "base_url": "https://api.openai.com/v1",
        "model": "gpt-4.1-mini",
        "is_default": False,
        "has_api_key": False,
    }
    if overrides:
        base.update(overrides)
    resp = client.post("/api/providers/profiles", json=base)
    assert resp.status_code == 201, resp.text
    return resp.json()


# ── CRUD ────────────────────────────────────────────────────────


def test_create_profile(client):
    """Create a provider profile."""
    profile = _create_profile(client)
    assert profile["profile_id"]
    assert profile["name"] == "Test Profile"
    assert profile["provider"] == "openai"
    assert profile["model"] == "gpt-4.1-mini"
    assert profile["is_default"] is False
    assert profile["has_api_key"] is False
    assert "api_key" not in profile


def test_list_profiles(client):
    """List all provider profiles."""
    _create_profile(client, {"name": "Profile A"})
    _create_profile(client, {"name": "Profile B"})

    resp = client.get("/api/providers/profiles")
    assert resp.status_code == 200
    profiles = resp.json()
    assert len(profiles) == 2
    names = {p["name"] for p in profiles}
    assert names == {"Profile A", "Profile B"}


def test_list_profiles_empty(client):
    """List profiles when none exist returns empty list."""
    resp = client.get("/api/providers/profiles")
    assert resp.status_code == 200
    assert resp.json() == []


def test_get_nonexistent_profile(client):
    """Updating a nonexistent profile returns 404."""
    resp = client.patch("/api/providers/profiles/nonexistent", json={"name": "X"})
    assert resp.status_code == 404


def test_update_profile(client):
    """Update an existing provider profile."""
    profile = _create_profile(client)

    resp = client.patch(
        f"/api/providers/profiles/{profile['profile_id']}",
        json={"name": "Updated Name", "model": "gpt-4.1"},
    )
    assert resp.status_code == 200
    updated = resp.json()
    assert updated["name"] == "Updated Name"
    assert updated["model"] == "gpt-4.1"
    assert updated["provider"] == "openai"  # unchanged
    assert updated["updated_at"] != profile["created_at"]


def test_delete_profile(client):
    """Delete a provider profile."""
    profile = _create_profile(client)

    resp = client.delete(f"/api/providers/profiles/{profile['profile_id']}")
    assert resp.status_code == 200
    assert resp.json() == {"profile_id": profile["profile_id"], "deleted": True}

    # Verify gone
    resp2 = client.get("/api/providers/profiles")
    assert resp2.json() == []


def test_delete_nonexistent_profile(client):
    """Deleting a nonexistent profile returns 404."""
    resp = client.delete("/api/providers/profiles/nonexistent")
    assert resp.status_code == 404


# ── Default profile uniqueness ──────────────────────────────────


def test_only_one_default_profile(client):
    """Setting a second profile as default clears the first."""
    p1 = _create_profile(client, {"name": "First", "is_default": True})
    p2 = _create_profile(client, {"name": "Second", "is_default": True})

    profiles = client.get("/api/providers/profiles").json()
    defaults = [p for p in profiles if p["is_default"]]
    assert len(defaults) == 1
    assert defaults[0]["profile_id"] == p2["profile_id"]


def test_set_default_endpoint(client):
    """POST /set-default makes the target the only default."""
    p1 = _create_profile(client, {"name": "First", "is_default": True})
    p2 = _create_profile(client, {"name": "Second"})

    resp = client.post(f"/api/providers/profiles/{p2['profile_id']}/set-default")
    assert resp.status_code == 200

    profiles = client.get("/api/providers/profiles").json()
    defaults = [p for p in profiles if p["is_default"]]
    assert len(defaults) == 1
    assert defaults[0]["profile_id"] == p2["profile_id"]


def test_set_default_nonexistent(client):
    """Setting default on nonexistent profile returns 404."""
    resp = client.post("/api/providers/profiles/nonexistent/set-default")
    assert resp.status_code == 404


# ── API key NOT in response ─────────────────────────────────────


def test_profile_response_never_contains_api_key(client):
    """Profile responses must never include an api_key field."""
    profile = _create_profile(client, {"has_api_key": True})

    # GET list
    resp = client.get("/api/providers/profiles")
    for p in resp.json():
        assert "api_key" not in p

    # GET single (via list first since there's no single GET endpoint)
    # Just verify the create and list responses are clean
    assert "api_key" not in profile

    # Update response
    resp = client.patch(
        f"/api/providers/profiles/{profile['profile_id']}",
        json={"name": "New Name"},
    )
    assert "api_key" not in resp.json()


# ── Provider test still works ───────────────────────────────────


def test_provider_test_still_works_with_api_key_per_request(mocker, client):
    """Provider test endpoint still accepts api_key per request."""
    mock_response = mocker.MagicMock()
    mock_choice = mocker.MagicMock()
    mock_choice.message.content = "Hello!"
    mock_choice.finish_reason = "stop"
    mock_response.choices = [mock_choice]

    mock_client = mocker.MagicMock()
    mock_client.chat.completions.create = mocker.AsyncMock(return_value=mock_response)
    mocker.patch("openai.AsyncOpenAI", return_value=mock_client)

    resp = client.post("/api/providers/test", json={
        "provider_name": "openai",
        "model": "gpt-4.1-mini",
        "base_url": "https://api.openai.com/v1",
        "api_key": "test-key",
    })
    assert resp.status_code == 200
    assert resp.json()["success"] is True
    assert "test-key" not in resp.text


# ── Summarize still works ───────────────────────────────────────


def test_summarize_still_works_with_api_key_per_request(mocker, client):
    """Summarize endpoint still accepts api_key per request."""
    from pathlib import Path
    import json

    FIXTURES_DIR = Path(__file__).parent / "fixtures"
    SAMPLE_PDF = FIXTURES_DIR / "sample.pdf"

    # Import and parse a document
    with open(SAMPLE_PDF, "rb") as f:
        content = f.read()
    resp = client.post(
        "/api/documents/import-and-parse",
        files={"file": ("sample.pdf", content, "application/pdf")},
    )
    assert resp.status_code == 200
    doc_id = resp.json()["document_id"]

    # Mock LLM
    mock_response = mocker.MagicMock()
    mock_choice = mocker.MagicMock()
    mock_choice.message.content = json.dumps({
        "one_sentence_summary": "A test summary.",
        "research_problem": "",
        "method_overview": "",
        "key_contributions": [],
        "limitations": [],
        "confidence_note": "sufficient_context",
    })
    mock_choice.finish_reason = "stop"
    mock_response.choices = [mock_choice]
    mock_client = mocker.MagicMock()
    mock_client.chat.completions.create = mocker.AsyncMock(return_value=mock_response)
    mocker.patch("openai.AsyncOpenAI", return_value=mock_client)

    secret_key = "sk-summarize-test-key-12345"
    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json={
            "provider_name": "openai",
            "model": "gpt-4.1-mini",
            "base_url": "https://api.openai.com/v1",
            "api_key": secret_key,
        },
    )
    assert resp.status_code == 200
    assert secret_key not in resp.text


# ── Summary retrieval ───────────────────────────────────────────


def test_get_summary_returns_persisted_summary(mocker, client):
    """GET /api/documents/{id}/summary returns a previously generated summary."""
    from pathlib import Path
    import json

    FIXTURES_DIR = Path(__file__).parent / "fixtures"
    SAMPLE_PDF = FIXTURES_DIR / "sample.pdf"

    with open(SAMPLE_PDF, "rb") as f:
        content = f.read()
    resp = client.post(
        "/api/documents/import-and-parse",
        files={"file": ("sample.pdf", content, "application/pdf")},
    )
    assert resp.status_code == 200
    doc_id = resp.json()["document_id"]

    mock_response = mocker.MagicMock()
    mock_choice = mocker.MagicMock()
    mock_choice.message.content = json.dumps({
        "one_sentence_summary": "A persisted summary.",
        "research_problem": "A problem.",
        "method_overview": "A method.",
        "key_contributions": ["Contribution 1"],
        "limitations": ["Limitation 1"],
        "confidence_note": "sufficient_context",
    })
    mock_choice.finish_reason = "stop"
    mock_response.choices = [mock_choice]
    mock_client = mocker.MagicMock()
    mock_client.chat.completions.create = mocker.AsyncMock(return_value=mock_response)
    mocker.patch("openai.AsyncOpenAI", return_value=mock_client)

    # Generate summary
    resp = client.post(
        f"/api/documents/{doc_id}/summarize",
        json={
            "provider_name": "openai",
            "model": "gpt-4.1-mini",
            "base_url": "https://api.openai.com/v1",
            "api_key": "test-key",
        },
    )
    assert resp.status_code == 200

    # Retrieve it
    resp2 = client.get(f"/api/documents/{doc_id}/summary")
    assert resp2.status_code == 200
    data = resp2.json()
    assert data["one_sentence_summary"] == "A persisted summary."
    assert data["document_id"] == doc_id
    assert len(data["key_contributions"]) == 1


def test_get_summary_nonexistent(client):
    """GET summary for a document without one returns 404."""
    resp = client.get("/api/documents/nonexistent-id/summary")
    assert resp.status_code == 404
