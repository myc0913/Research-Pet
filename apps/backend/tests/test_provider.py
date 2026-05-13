"""Tests for provider test endpoint with mocked LLM."""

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


def _provider_request(overrides=None):
    base = {
        "provider_name": "openai",
        "model": "gpt-4.1-mini",
        "base_url": "https://api.openai.com/v1",
        "api_key": "test-key-openai-sk-12345",
    }
    if overrides:
        base.update(overrides)
    return base


# ── Success ────────────────────────────────────────────────────


def test_provider_test_success(mocker, client):
    """Test connection succeeds with mocked openai chat completion."""
    mock_response = mocker.MagicMock()
    mock_choice = mocker.MagicMock()
    mock_choice.message.content = "Hello!"
    mock_choice.finish_reason = "stop"
    mock_response.choices = [mock_choice]

    mock_client = mocker.MagicMock()
    mock_client.chat.completions.create = mocker.AsyncMock(return_value=mock_response)

    mocker.patch("openai.AsyncOpenAI", return_value=mock_client)

    resp = client.post("/api/providers/test", json=_provider_request())
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert "连接成功" in data["message"]
    assert data["model"] == "gpt-4.1-mini"
    assert data["latency_ms"] >= 0


# ── Auth failure ───────────────────────────────────────────────


def test_provider_auth_failure(mocker, client):
    """Wrong API key returns a friendly auth failure."""
    import openai

    async def raise_auth_error(*args, **kwargs):
        raise openai.AuthenticationError(
            "Invalid API key",
            response=mocker.MagicMock(),
            body={},
        )

    mock_client = mocker.MagicMock()
    mock_client.chat.completions.create = raise_auth_error
    mocker.patch("openai.AsyncOpenAI", return_value=mock_client)

    resp = client.post("/api/providers/test", json=_provider_request({"api_key": "wrong-key"}))
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is False
    assert data["error_code"] == "provider_auth_failed"
    assert "API key" in data["message"] or "认证失败" in data["message"]


# ── Connection failure ─────────────────────────────────────────


def test_provider_connection_failure(mocker, client):
    """Unreachable base URL returns connection failure."""
    import openai

    async def raise_conn_error(*args, **kwargs):
        raise openai.APIConnectionError(request=mocker.MagicMock())

    mock_client = mocker.MagicMock()
    mock_client.chat.completions.create = raise_conn_error
    mocker.patch("openai.AsyncOpenAI", return_value=mock_client)

    resp = client.post("/api/providers/test", json=_provider_request({"base_url": "http://localhost:1/v1"}))
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is False
    assert data["error_code"] == "provider_connection_failed"


# ── Timeout ────────────────────────────────────────────────────


def test_provider_timeout(mocker, client):
    """Timeout returns a friendly timeout error."""
    import openai

    async def raise_timeout(*args, **kwargs):
        raise openai.APITimeoutError(request=mocker.MagicMock())

    mock_client = mocker.MagicMock()
    mock_client.chat.completions.create = raise_timeout
    mocker.patch("openai.AsyncOpenAI", return_value=mock_client)

    resp = client.post("/api/providers/test", json=_provider_request())
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is False
    assert data["error_code"] == "provider_timeout"


# ── API key redacted in response ────────────────────────────────


def test_api_key_not_leaked_in_response(mocker, client):
    """API key is not echoed back in the response."""
    mock_response = mocker.MagicMock()
    mock_choice = mocker.MagicMock()
    mock_choice.message.content = "Hello!"
    mock_choice.finish_reason = "stop"
    mock_response.choices = [mock_choice]

    mock_client = mocker.MagicMock()
    mock_client.chat.completions.create = mocker.AsyncMock(return_value=mock_response)
    mocker.patch("openai.AsyncOpenAI", return_value=mock_client)

    secret_key = "sk-very-secret-test-key-12345"
    resp = client.post("/api/providers/test", json=_provider_request({"api_key": secret_key}))
    assert resp.status_code == 200
    body = resp.text
    assert secret_key not in body
