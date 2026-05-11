"""Tests for document import, parsing, listing, and detail APIs."""
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from research_pet.main import create_app
from research_pet.core.config import override_settings_for_test
from research_pet.core.paths import override_paths_for_test

FIXTURES_DIR = Path(__file__).parent / "fixtures"
SAMPLE_PDF = FIXTURES_DIR / "sample.pdf"
CORRUPT_PDF = FIXTURES_DIR / "corrupt.pdf"


@pytest.fixture
def client(tmp_path):
    """Create a test client with isolated data and path overrides."""
    data_dir = tmp_path / "ResearchPet"
    override_settings_for_test(app_env="test", app_data_dir=str(data_dir))
    override_paths_for_test(str(data_dir))
    app = create_app()
    return TestClient(app)


def _import_sample_pdf(client, parse: bool = True) -> dict:
    """Helper: upload the sample PDF and return the response JSON."""
    with open(SAMPLE_PDF, "rb") as f:
        content = f.read()
    url = "/api/documents/import-and-parse" if parse else "/api/documents/import"
    resp = client.post(url, files={"file": ("sample.pdf", content, "application/pdf")})
    assert resp.status_code == 200, resp.text
    return resp.json()


# ── Import tests ──────────────────────────────────────────────


def test_import_valid_pdf(client):
    """Import a valid PDF: returns document metadata."""
    data = _import_sample_pdf(client, parse=False)
    assert data["status"] == "imported"
    assert data["title"] == "sample"
    assert data["file_name"] == "sample.pdf"
    assert data["file_size"] > 0
    assert len(data["file_sha256"]) == 64
    assert "document_id" in data


def test_import_and_parse_valid_pdf(client):
    """Import-and-parse a valid PDF: status is parsed, text extracted."""
    data = _import_sample_pdf(client, parse=True)
    assert data["status"] == "parsed"
    assert data["page_count"] == 2
    assert data["chunk_count"] >= 1
    assert data["title"] == "sample"


def test_raw_file_copied_outside_repo(client, tmp_path):
    """Raw PDF is stored under the test data directory, not the repo."""
    data = _import_sample_pdf(client, parse=False)
    doc_id = data["document_id"]

    # Should exist under tmp_path data dir
    data_dir = tmp_path / "ResearchPet"
    raw_dir = data_dir / "raw" / "documents" / doc_id
    assert raw_dir.exists()

    pdf_files = list(raw_dir.rglob("*.pdf"))
    assert len(pdf_files) == 1
    assert pdf_files[0].name == "sample.pdf"

    # Should NOT be inside the repo
    repo_root = Path(__file__).resolve().parents[3]
    assert str(repo_root) not in str(pdf_files[0])


def test_checksum_stored_correctly(client):
    """SHA256 checksum is stored in version metadata."""
    import hashlib
    with open(SAMPLE_PDF, "rb") as f:
        content = f.read()
    expected_sha256 = hashlib.sha256(content).hexdigest()

    data = _import_sample_pdf(client, parse=False)
    assert data["file_sha256"] == expected_sha256


def test_document_and_version_created(client):
    """Document and version records are persisted."""
    data = _import_sample_pdf(client, parse=False)
    doc_id = data["document_id"]

    detail = client.get(f"/api/documents/{doc_id}")
    assert detail.status_code == 200
    detail_data = detail.json()
    assert detail_data["document_id"] == doc_id
    assert detail_data["title"] == "sample"
    assert detail_data["file_size"] > 0
    assert len(detail_data["file_sha256"]) == 64


def test_parse_extracts_text(client):
    """Parse extracts non-empty text from the sample PDF."""
    imported = _import_sample_pdf(client, parse=False)
    doc_id = imported["document_id"]

    resp = client.post(f"/api/documents/{doc_id}/parse")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "parsed"
    assert data["page_count"] == 2
    assert data["chunk_count"] >= 1

    detail = client.get(f"/api/documents/{doc_id}")
    detail_data = detail.json()
    text = detail_data.get("text_preview", "")
    assert len(text) > 0
    assert "Hello" in text


def test_chunks_include_page_references(client):
    """Generated chunks have page_start and page_end set."""
    data = _import_sample_pdf(client, parse=True)
    doc_id = data["document_id"]

    # Direct check through service
    from research_pet.services.document_service import DocumentService
    service = DocumentService()
    chunks = service._repo.get_chunks_for_document(doc_id)
    assert len(chunks) > 0
    for chunk in chunks:
        assert chunk.page_start >= 1
        assert chunk.page_end >= chunk.page_start
        assert chunk.token_estimate > 0
        assert chunk.element_type == "text"


def test_invalid_file_type_rejected(client):
    """Non-PDF upload returns a controlled error."""
    resp = client.post(
        "/api/documents/import",
        files={"file": ("test.txt", b"hello world", "text/plain")},
    )
    assert resp.status_code == 400
    assert "不支持的文件类型" in resp.json()["detail"]


def test_corrupt_pdf_returns_error(client):
    """Corrupt PDF returns a controlled error and sets document status to error."""
    with open(CORRUPT_PDF, "rb") as f:
        content = f.read()

    # First import (import only, avoid auto-parse)
    resp = client.post(
        "/api/documents/import",
        files={"file": ("corrupt.pdf", content, "application/pdf")},
    )
    # The corrupt.pdf starts with 'not a pdf' which isn't %PDF
    assert resp.status_code == 400
    assert "有效的 PDF" in resp.json()["detail"]


def test_empty_filename_rejected(client):
    """Upload without filename returns error (400 or 422 depending on validation layer)."""
    resp = client.post(
        "/api/documents/import",
        files={"file": ("", b"%PDF-1.4 fake", "application/pdf")},
    )
    assert resp.status_code in (400, 422)


def test_list_documents_returns_imported(client):
    """List endpoint includes the imported document."""
    data = _import_sample_pdf(client, parse=True)
    doc_id = data["document_id"]

    resp = client.get("/api/documents")
    assert resp.status_code == 200
    docs = resp.json()["documents"]
    assert len(docs) >= 1

    found = next((d for d in docs if d["document_id"] == doc_id), None)
    assert found is not None
    assert found["title"] == "sample"
    assert found["status"] == "parsed"
    assert found["page_count"] == 2


def test_document_detail_returns_parse_status(client):
    """Document detail includes status, page count, and text preview."""
    data = _import_sample_pdf(client, parse=True)
    doc_id = data["document_id"]

    resp = client.get(f"/api/documents/{doc_id}")
    assert resp.status_code == 200
    detail = resp.json()
    assert detail["status"] == "parsed"
    assert detail["page_count"] == 2
    assert "text_preview" in detail
    assert len(detail["text_preview"]) > 0


def test_document_not_found_returns_404(client):
    """Nonexistent document ID returns 404."""
    resp = client.get("/api/documents/nonexistent-id")
    assert resp.status_code == 404


def test_delete_document(client):
    """Delete removes the document from the listing."""
    data = _import_sample_pdf(client, parse=False)
    doc_id = data["document_id"]

    resp = client.delete(f"/api/documents/{doc_id}")
    assert resp.status_code == 200
    assert resp.json()["deleted"] is True

    # Verify document is gone
    resp = client.get(f"/api/documents/{doc_id}")
    assert resp.status_code == 404

    # Verify not in list
    resp = client.get("/api/documents")
    docs = resp.json()["documents"]
    assert not any(d["document_id"] == doc_id for d in docs)


def test_delete_nonexistent_returns_404(client):
    """Delete nonexistent document returns 404."""
    resp = client.delete("/api/documents/nonexistent-id")
    assert resp.status_code == 404


def test_delete_removes_raw_file(client, tmp_path):
    """Delete also removes the raw PDF file from user data dir."""
    data = _import_sample_pdf(client, parse=False)
    doc_id = data["document_id"]

    data_dir = tmp_path / "ResearchPet"
    raw_dir = data_dir / "raw" / "documents" / doc_id
    assert raw_dir.exists()

    client.delete(f"/api/documents/{doc_id}")

    assert not raw_dir.exists()


def test_parse_nonexistent_document(client):
    """Parse a nonexistent document returns 404."""
    resp = client.post("/api/documents/nonexistent-id/parse")
    assert resp.status_code == 404
