"""Tests for health check endpoints."""
import pytest
from fastapi.testclient import TestClient

from research_pet.main import create_app
from research_pet.core.config import override_settings_for_test
from research_pet.core.paths import override_paths_for_test


@pytest.fixture
def client(tmp_path):
    """Create a test client with isolated data directory."""
    data_dir = tmp_path / "ResearchPet"
    override_settings_for_test(app_env="test", app_data_dir=str(data_dir))
    override_paths_for_test(str(data_dir))
    app = create_app()
    return TestClient(app)


def test_health_live_returns_ok(client):
    resp = client.get("/api/health/live")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_health_ready_creates_dirs_and_returns_ready(client):
    resp = client.get("/api/health/ready")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ready"
    assert data["checks"]["data_dir"] is True
    assert data["checks"]["log_dir"] is True


def test_health_ready_is_idempotent(client):
    resp1 = client.get("/api/health/ready")
    resp2 = client.get("/api/health/ready")
    assert resp1.status_code == 200
    assert resp2.status_code == 200
    assert resp1.json() == resp2.json()
