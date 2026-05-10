"""Tests for config status endpoint and config module."""
import pytest
from fastapi.testclient import TestClient

from research_pet.main import create_app
from research_pet.core.config import get_settings, override_settings_for_test
from research_pet.core.paths import override_paths_for_test


@pytest.fixture
def client(tmp_path):
    data_dir = tmp_path / "ResearchPet"
    override_settings_for_test(app_env="test", app_data_dir=str(data_dir))
    override_paths_for_test(str(data_dir))
    app = create_app()
    return TestClient(app)


def test_config_status_returns_redacted_config(client, tmp_path):
    resp = client.get("/api/config/status")
    assert resp.status_code == 200
    data = resp.json()
    assert data["app_env"] == "test"
    assert data["backend_host"] == "127.0.0.1"
    assert data["backend_port"] == 18080
    assert data["log_level"] == "INFO"
    # Secrets must not appear
    assert "api_key" not in str(data).lower()
    assert "secret" not in str(data).lower()
    assert "token" not in str(data).lower()
    # Data dir should be inside tmp_path
    assert str(tmp_path) in data["data_dir"]


def test_config_status_no_secrets(client):
    resp = client.get("/api/config/status")
    data = resp.json()
    # All keys should be non-secret config
    allowed_keys = {"app_env", "backend_host", "backend_port", "data_dir", "log_dir", "log_level"}
    assert set(data.keys()) == allowed_keys


def test_settings_defaults():
    """Test that default settings are reasonable."""
    # Force fresh settings for this test
    import research_pet.core.config as cfg
    cfg._settings = None
    # Set env vars before first get_settings()
    import os
    os.environ["RP_APP_ENV"] = "dev"
    os.environ.pop("RP_APP_DATA_DIR", None)
    settings = get_settings()
    assert settings.app_env in ("dev", "test")
    assert settings.backend_host == "127.0.0.1"
    assert settings.backend_port == 18080
    assert settings.log_level == "INFO"


def test_override_settings_for_test():
    override_settings_for_test(app_env="test", backend_port=9999)
    settings = get_settings()
    assert settings.app_env == "test"
    assert settings.backend_port == 9999
