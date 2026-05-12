"""Tests for Project Library: CRUD, document-project relations, idempotent operations."""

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


def _create_project(client, name="Test Project", description="") -> dict:
    resp = client.post("/api/projects", json={"name": name, "description": description})
    assert resp.status_code == 200, resp.text
    return resp.json()


# ── Project CRUD ───────────────────────────────────────────────

class TestProjectCRUD:
    def test_create_project(self, client):
        data = _create_project(client, "RL Sailing", "Reinforcement learning papers")
        assert "project_id" in data
        assert data["name"] == "RL Sailing"
        assert data["description"] == "Reinforcement learning papers"
        assert len(data["document_ids"]) == 0

    def test_create_project_empty_name_returns_400(self, client):
        resp = client.post("/api/projects", json={"name": "  "})
        assert resp.status_code == 400

    def test_list_projects(self, client):
        p1 = _create_project(client, "Project A")
        p2 = _create_project(client, "Project B")
        resp = client.get("/api/projects")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data["projects"]) == 2
        ids = [p["project_id"] for p in data["projects"]]
        assert p1["project_id"] in ids
        assert p2["project_id"] in ids

    def test_list_projects_empty(self, client):
        resp = client.get("/api/projects")
        assert resp.status_code == 200
        assert resp.json()["projects"] == []

    def test_get_project_detail(self, client):
        p = _create_project(client, "My Project")
        resp = client.get(f"/api/projects/{p['project_id']}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["project"]["name"] == "My Project"
        assert data["documents"] == []

    def test_get_nonexistent_project_returns_404(self, client):
        resp = client.get("/api/projects/nonexistent")
        assert resp.status_code == 404


# ── Document-Project relations ────────────────────────────────

class TestDocumentProjectRelation:
    def test_add_document_to_project(self, client):
        doc = _import_and_parse(client)
        proj = _create_project(client, "Test")

        resp = client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc["document_id"]},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["added"] is True
        assert data["status"] == "added"

    def test_add_same_document_twice_is_idempotent(self, client):
        doc = _import_and_parse(client)
        proj = _create_project(client, "Test")

        # First add
        resp1 = client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc["document_id"]},
        )
        assert resp1.status_code == 200
        assert resp1.json()["added"] is True

        # Second add — same document
        resp2 = client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc["document_id"]},
        )
        assert resp2.status_code == 200
        data2 = resp2.json()
        assert data2["added"] is False
        assert data2["status"] == "already_present"

        # Project detail should only have one entry
        detail = client.get(f"/api/projects/{proj['project_id']}")
        assert detail.status_code == 200
        assert len(detail.json()["documents"]) == 1

    def test_project_detail_shows_documents(self, client):
        doc = _import_and_parse(client)
        proj = _create_project(client, "My Project")

        client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc["document_id"]},
        )

        resp = client.get(f"/api/projects/{proj['project_id']}")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data["documents"]) == 1
        assert data["documents"][0]["document_id"] == doc["document_id"]
        assert data["documents"][0]["title"] == doc["title"]

    def test_remove_document_from_project(self, client):
        doc = _import_and_parse(client)
        proj = _create_project(client, "Test")

        # Add then remove
        client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc["document_id"]},
        )
        resp = client.delete(
            f"/api/projects/{proj['project_id']}/documents/{doc['document_id']}"
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["removed"] is True

        # Project detail should have no documents
        detail = client.get(f"/api/projects/{proj['project_id']}")
        assert len(detail.json()["documents"]) == 0

    def test_remove_nonexistent_document_from_project_returns_false(self, client):
        doc = _import_and_parse(client)
        proj = _create_project(client, "Test")

        resp = client.delete(
            f"/api/projects/{proj['project_id']}/documents/{doc['document_id']}"
        )
        assert resp.status_code == 200
        assert resp.json()["removed"] is False

    def test_remove_from_project_does_not_delete_document(self, client):
        doc = _import_and_parse(client)
        proj = _create_project(client, "Test")

        client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc["document_id"]},
        )
        client.delete(
            f"/api/projects/{proj['project_id']}/documents/{doc['document_id']}"
        )

        # Document should still exist
        doc_resp = client.get(f"/api/documents/{doc['document_id']}")
        assert doc_resp.status_code == 200
        assert doc_resp.json()["document_id"] == doc["document_id"]

    def test_add_to_nonexistent_project_returns_404(self, client):
        doc = _import_and_parse(client)
        resp = client.post(
            "/api/projects/nonexistent/documents",
            json={"document_id": doc["document_id"]},
        )
        assert resp.status_code == 404

    def test_add_nonexistent_document_returns_400(self, client):
        proj = _create_project(client, "Test")
        resp = client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": "nonexistent-doc"},
        )
        assert resp.status_code == 400

    def test_remove_from_nonexistent_project_returns_404(self, client):
        resp = client.delete("/api/projects/nonexistent/documents/doc123")
        assert resp.status_code == 404

    def test_project_document_ids_updated_after_add(self, client):
        doc = _import_and_parse(client)
        proj = _create_project(client, "Test")

        client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc["document_id"]},
        )

        resp = client.get(f"/api/projects/{proj['project_id']}")
        data = resp.json()
        assert doc["document_id"] in data["project"]["document_ids"]


# ── Multiple documents in project ──────────────────────────────

class TestMultipleDocuments:
    def test_add_multiple_documents_to_project(self, client):
        doc1 = _import_and_parse(client)

        # Import a second document (same PDF, different doc)
        with open(SAMPLE_PDF, "rb") as f:
            content = f.read()
        resp2 = client.post(
            "/api/documents/import-and-parse",
            files={"file": ("sample2.pdf", content, "application/pdf")},
        )
        assert resp2.status_code == 200
        doc2 = resp2.json()

        proj = _create_project(client, "Multi-Doc Project")

        client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc1["document_id"]},
        )
        client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc2["document_id"]},
        )

        detail = client.get(f"/api/projects/{proj['project_id']}")
        assert len(detail.json()["documents"]) == 2


# ── Empty document_id validation ─────────────────────────────────

class TestValidation:
    def test_add_empty_document_id_returns_400(self, client):
        proj = _create_project(client, "Test")
        resp = client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": "  "},
        )
        assert resp.status_code == 400
