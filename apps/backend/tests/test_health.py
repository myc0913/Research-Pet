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


def test_health_ready_includes_structured_parser_diagnostics(client):
    """Parser check must be a structured object, never blank/empty."""
    resp = client.get("/api/health/ready")
    assert resp.status_code == 200
    data = resp.json()
    parser = data["checks"]["parser"]
    assert isinstance(parser, dict), "parser must be a structured dict, never blank/empty"
    assert "ok" in parser, "parser must include 'ok' field"
    assert "name" in parser, "parser must include 'name' field"
    assert "version" in parser, "parser must include 'version' field"
    assert "error_code" in parser, "parser must include 'error_code' field"
    assert "message" in parser, "parser must include 'message' field"
    assert parser["name"] == "pymupdf"
    assert parser["ok"] is True
    assert parser["error_code"] is None
    assert parser["message"] is None
    assert isinstance(parser["version"], str)


def test_health_ready_parser_ok_true_when_fitz_available(client):
    """When PyMuPDF is importable, parser.ok must be true."""
    resp = client.get("/api/health/ready")
    assert resp.status_code == 200
    data = resp.json()
    assert data["checks"]["parser"]["ok"] is True


def test_health_ready_parser_import_failure_sets_not_ready(mocker, client):
    """Simulated parser import failure must set status=not_ready with structured diagnostics."""
    mocker.patch(
        "research_pet.api.health._check_parser",
        return_value={
            "ok": False,
            "name": "pymupdf",
            "version": None,
            "error_code": "parser_import_failed",
            "message": "PyMuPDF (fitz) import failed: No module named 'fitz'",
        },
    )
    resp = client.get("/api/health/ready")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "not_ready"
    parser = data["checks"]["parser"]
    assert parser["ok"] is False
    assert parser["error_code"] == "parser_import_failed"
    assert "fitz" in parser["message"]


def test_health_ready_status_ready_when_parser_ok_and_dirs_writable(client):
    """When all directory checks pass and parser is ok, status must be 'ready'."""
    resp = client.get("/api/health/ready")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ready"
    for key in ["data_dir", "log_dir", "raw_documents_dir", "parsed_dir",
                "chunks_dir", "summaries_dir", "config_dir"]:
        assert data["checks"][key] is True, f"directory check '{key}' must be True"


def test_parser_check_endpoint_returns_structured_diagnostics(client):
    """The dedicated /api/health/parser-check endpoint must return structured diagnostics."""
    resp = client.get("/api/health/parser-check")
    assert resp.status_code == 200
    data = resp.json()
    assert "ok" in data
    assert "name" in data
    assert "version" in data
    assert "error_code" in data
    assert "message" in data
    assert isinstance(data["ok"], bool)


def test_parser_check_endpoint_never_blank(client):
    """parser-check must never return an empty object."""
    resp = client.get("/api/health/parser-check")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) >= 5, "parser check must have at least ok, name, version, error_code, message"
