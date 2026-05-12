"""Tests for evidence layer: context pack, evidence refs, claim validation."""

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


# ── Context pack API ──────────────────────────────────────────────


def test_context_pack_built_from_chunks(client):
    """Context pack can be built for a parsed document with chunks."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    resp = client.get(f"/api/documents/{doc_id}/context-pack")
    assert resp.status_code == 200, resp.text
    data = resp.json()

    assert data["document_id"] == doc_id
    assert len(data["version_id"]) > 0
    assert len(data["entries"]) >= 1
    assert data["total_tokens"] > 0

    entry = data["entries"][0]
    assert len(entry["evidence_id"]) == 12
    assert entry["document_id"] == doc_id
    assert len(entry["chunk_id"]) == 12
    assert entry["page_start"] >= 1
    assert entry["page_end"] >= entry["page_start"]
    assert len(entry["excerpt"]) > 0
    assert len(entry["full_text"]) > 0
    assert entry["token_estimate"] > 0
    assert entry["element_type"] == "text"


def test_context_pack_stable_evidence_ids(client):
    """Evidence IDs are deterministic — same chunk produces same evidence_id."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    resp1 = client.get(f"/api/documents/{doc_id}/context-pack")
    resp2 = client.get(f"/api/documents/{doc_id}/context-pack")

    entries1 = resp1.json()["entries"]
    entries2 = resp2.json()["entries"]

    assert len(entries1) == len(entries2)
    for e1, e2 in zip(entries1, entries2):
        assert e1["evidence_id"] == e2["evidence_id"]
        assert e1["chunk_id"] == e2["chunk_id"]


def test_context_pack_nonexistent_document(client):
    """Context pack for nonexistent document returns 404."""
    resp = client.get("/api/documents/nonexistent-id/context-pack")
    assert resp.status_code == 404


def test_context_pack_unparsed_document(client):
    """Context pack for imported-but-not-parsed document returns 400."""
    with open(SAMPLE_PDF, "rb") as f:
        content = f.read()
    resp = client.post(
        "/api/documents/import",
        files={"file": ("sample.pdf", content, "application/pdf")},
    )
    assert resp.status_code == 200
    doc_id = resp.json()["document_id"]

    resp = client.get(f"/api/documents/{doc_id}/context-pack")
    assert resp.status_code == 400


# ── Evidence refs API ─────────────────────────────────────────────


def test_evidence_refs_endpoint(client):
    """Evidence endpoint returns lightweight ref list without full text."""
    doc = _import_and_parse(client)
    doc_id = doc["document_id"]

    resp = client.get(f"/api/documents/{doc_id}/evidence")
    assert resp.status_code == 200, resp.text
    data = resp.json()

    assert data["document_id"] == doc_id
    assert data["total_entries"] >= 1
    ref = data["refs"][0]
    assert len(ref["evidence_id"]) == 12
    assert ref["document_id"] == doc_id
    assert ref["page_start"] >= 1
    assert len(ref["excerpt"]) > 0
    # Evidence refs endpoint should not include full_text
    assert "full_text" not in ref


# ── Claim validation: direct_fact ─────────────────────────────────


def test_direct_fact_without_evidence_is_invalid():
    """direct_fact without evidence refs becomes invalid and not user_visible."""
    from research_pet.schemas.evidence import (
        Claim, ClaimType, ConfidenceLabel, ValidationStatus,
    )
    from research_pet.services.evidence_validator import validate_claim

    claim = Claim(
        document_id="doc-1",
        version_id="ver-1",
        text="The model achieves 95% accuracy on the test set.",
        claim_type=ClaimType.DIRECT_FACT,
        confidence_label=ConfidenceLabel.VERIFIED,
        evidence_refs=[],
        generated_by="test",
    )

    result = validate_claim(claim)
    assert result.claim.validation_status == ValidationStatus.INVALID
    assert result.claim.user_visible is False
    assert len(result.issues) >= 1
    assert "no local evidence" in result.issues[0].lower()


def test_direct_fact_with_evidence_is_valid():
    """direct_fact with local evidence ref is valid and user_visible."""
    from research_pet.schemas.evidence import (
        Claim, ClaimType, ConfidenceLabel, EvidenceRef, ValidationStatus,
    )
    from research_pet.services.evidence_validator import validate_claim

    ref = EvidenceRef(
        document_id="doc-1",
        version_id="ver-1",
        chunk_id="chunk-001",
        page=5,
        excerpt="The model achieves 95% accuracy...",
    )

    claim = Claim(
        document_id="doc-1",
        version_id="ver-1",
        text="The model achieves 95% accuracy on the test set.",
        claim_type=ClaimType.DIRECT_FACT,
        confidence_label=ConfidenceLabel.VERIFIED,
        evidence_refs=[ref],
        generated_by="test",
    )

    result = validate_claim(claim)
    assert result.claim.validation_status == ValidationStatus.VALID
    assert result.claim.user_visible is True
    assert result.claim.confidence_label == ConfidenceLabel.VERIFIED


def test_direct_fact_with_page_ref_is_valid():
    """direct_fact with evidence that has page (not chunk_id) is still local and valid."""
    from research_pet.schemas.evidence import (
        Claim, ClaimType, ConfidenceLabel, EvidenceRef, ValidationStatus,
    )
    from research_pet.services.evidence_validator import validate_claim

    ref = EvidenceRef(
        document_id="doc-1",
        version_id="ver-1",
        page=3,
        page_start=3,
        page_end=3,
        excerpt="Results on page 3...",
    )

    claim = Claim(
        document_id="doc-1",
        version_id="ver-1",
        text="The method outperforms baselines.",
        claim_type=ClaimType.DIRECT_FACT,
        confidence_label=ConfidenceLabel.VERIFIED,
        evidence_refs=[ref],
        generated_by="test",
    )

    result = validate_claim(claim)
    assert result.claim.validation_status == ValidationStatus.VALID
    assert result.claim.user_visible is True


def test_invalid_claim_not_user_visible():
    """Invalid claims are forced to user_visible=False."""
    from research_pet.schemas.evidence import (
        Claim, ClaimType, ConfidenceLabel, EvidenceRef, ValidationStatus,
    )
    from research_pet.services.evidence_validator import validate_claim

    # direct_fact without evidence
    claim = Claim(
        document_id="doc-1",
        version_id="ver-1",
        text="This is a fabricated fact.",
        claim_type=ClaimType.DIRECT_FACT,
        confidence_label=ConfidenceLabel.VERIFIED,
        evidence_refs=[],
        generated_by="test",
        user_visible=True,  # try to make it visible
    )

    result = validate_claim(claim)
    assert result.claim.validation_status == ValidationStatus.INVALID
    assert result.claim.user_visible is False


# ── Claim validation: grounded_summary ────────────────────────────


def test_grounded_summary_with_two_refs_is_valid():
    """grounded_summary with >= 2 refs is valid."""
    from research_pet.schemas.evidence import (
        Claim, ClaimType, ConfidenceLabel, EvidenceRef, ValidationStatus,
    )
    from research_pet.services.evidence_validator import validate_claim

    ref1 = EvidenceRef(
        document_id="doc-1", version_id="ver-1",
        chunk_id="c1", page=2, excerpt="Method description...",
    )
    ref2 = EvidenceRef(
        document_id="doc-1", version_id="ver-1",
        chunk_id="c2", page=5, excerpt="Experimental results...",
    )

    claim = Claim(
        document_id="doc-1",
        version_id="ver-1",
        text="The paper proposes a new method and validates it experimentally.",
        claim_type=ClaimType.GROUNDED_SUMMARY,
        confidence_label=ConfidenceLabel.VERIFIED,
        evidence_refs=[ref1, ref2],
        generated_by="test",
    )

    result = validate_claim(claim)
    assert result.claim.validation_status == ValidationStatus.VALID


def test_grounded_summary_with_one_local_ref_is_valid_mvp():
    """MVP rule: one strong local ref is enough for grounded_summary."""
    from research_pet.schemas.evidence import (
        Claim, ClaimType, ConfidenceLabel, EvidenceRef, ValidationStatus,
    )
    from research_pet.services.evidence_validator import validate_claim

    ref = EvidenceRef(
        document_id="doc-1", version_id="ver-1",
        chunk_id="c1", page=2, excerpt="Overview of the approach...",
    )

    claim = Claim(
        document_id="doc-1",
        version_id="ver-1",
        text="The paper presents a new approach.",
        claim_type=ClaimType.GROUNDED_SUMMARY,
        confidence_label=ConfidenceLabel.VERIFIED,
        evidence_refs=[ref],
        generated_by="test",
    )

    result = validate_claim(claim)
    assert result.claim.validation_status == ValidationStatus.VALID


def test_grounded_summary_with_no_refs_is_weak():
    """grounded_summary with no evidence refs is marked weak/uncertain."""
    from research_pet.schemas.evidence import (
        Claim, ClaimType, ConfidenceLabel, ValidationStatus,
    )
    from research_pet.services.evidence_validator import validate_claim

    claim = Claim(
        document_id="doc-1",
        version_id="ver-1",
        text="This paper seems to be about something.",
        claim_type=ClaimType.GROUNDED_SUMMARY,
        confidence_label=ConfidenceLabel.VERIFIED,
        evidence_refs=[],
        generated_by="test",
    )

    result = validate_claim(claim)
    assert result.claim.validation_status == ValidationStatus.WEAK
    assert result.claim.confidence_label == ConfidenceLabel.UNCERTAIN


# ── Claim validation: model_inference ─────────────────────────────


def test_model_inference_cannot_be_verified():
    """model_inference labeled as verified must be downgraded to ai_generated."""
    from research_pet.schemas.evidence import (
        Claim, ClaimType, ConfidenceLabel,
    )
    from research_pet.services.evidence_validator import validate_claim

    claim = Claim(
        document_id="doc-1",
        version_id="ver-1",
        text="This approach might be applicable to NLP tasks.",
        claim_type=ClaimType.MODEL_INFERENCE,
        confidence_label=ConfidenceLabel.VERIFIED,
        evidence_refs=[],
        generated_by="test",
    )

    result = validate_claim(claim)
    assert result.claim.confidence_label != ConfidenceLabel.VERIFIED
    assert result.claim.confidence_label in (
        ConfidenceLabel.AI_GENERATED, ConfidenceLabel.UNCERTAIN,
    )


def test_model_inference_defaults_to_weak():
    """model_inference is always at most weak validation."""
    from research_pet.schemas.evidence import (
        Claim, ClaimType, ConfidenceLabel, EvidenceRef, ValidationStatus,
    )
    from research_pet.services.evidence_validator import validate_claim

    ref = EvidenceRef(
        document_id="doc-1", version_id="ver-1",
        chunk_id="c1", page=1, excerpt="Some context...",
    )

    claim = Claim(
        document_id="doc-1",
        version_id="ver-1",
        text="This might imply future work on X.",
        claim_type=ClaimType.MODEL_INFERENCE,
        confidence_label=ConfidenceLabel.AI_GENERATED,
        evidence_refs=[ref],
        generated_by="test",
    )

    result = validate_claim(claim)
    # model_inference is never VALID
    assert result.claim.validation_status == ValidationStatus.WEAK


# ── Claim validation: external_result ─────────────────────────────


def test_external_result_with_source_is_valid():
    """external_result with source_api/url is valid and labeled external."""
    from research_pet.schemas.evidence import (
        Claim, ClaimType, ConfidenceLabel, EvidenceRef, ValidationStatus,
    )
    from research_pet.services.evidence_validator import validate_claim

    ref = EvidenceRef(
        document_id="doc-1", version_id="ver-1",
        source_api="semantic_scholar",
        source_url="https://api.semanticscholar.org/paper/123",
        doi="10.1234/example",
        excerpt="External metadata...",
    )

    claim = Claim(
        document_id="doc-1",
        version_id="ver-1",
        text="This paper has 50 citations according to Semantic Scholar.",
        claim_type=ClaimType.EXTERNAL_RESULT,
        confidence_label=ConfidenceLabel.EXTERNAL,
        evidence_refs=[ref],
        generated_by="test",
    )

    result = validate_claim(claim)
    assert result.claim.validation_status == ValidationStatus.VALID
    assert result.claim.confidence_label == ConfidenceLabel.EXTERNAL


def test_external_result_without_source_is_weak():
    """external_result without source metadata is marked weak."""
    from research_pet.schemas.evidence import (
        Claim, ClaimType, ConfidenceLabel, EvidenceRef, ValidationStatus,
    )
    from research_pet.services.evidence_validator import validate_claim

    ref = EvidenceRef(
        document_id="doc-1", version_id="ver-1",
        excerpt="Claim about external data without source...",
    )

    claim = Claim(
        document_id="doc-1",
        version_id="ver-1",
        text="This paper is highly cited.",
        claim_type=ClaimType.EXTERNAL_RESULT,
        confidence_label=ConfidenceLabel.EXTERNAL,
        evidence_refs=[ref],
        generated_by="test",
    )

    result = validate_claim(claim)
    assert result.claim.validation_status == ValidationStatus.WEAK
    assert len(result.issues) >= 1


# ── filter_user_visible ───────────────────────────────────────────


def test_filter_user_visible_excludes_invalid():
    """filter_user_visible only returns valid/weak user_visible claims."""
    from research_pet.schemas.evidence import (
        Claim, ClaimType, ConfidenceLabel, EvidenceRef, ValidationStatus,
    )
    from research_pet.services.evidence_validator import filter_user_visible

    valid_claim = Claim(
        claim_id="c1", document_id="d1", version_id="v1",
        text="Valid claim.",
        claim_type=ClaimType.DIRECT_FACT,
        confidence_label=ConfidenceLabel.VERIFIED,
        evidence_refs=[
            EvidenceRef(document_id="d1", version_id="v1", chunk_id="ch1", page=1, excerpt="X"),
        ],
        validation_status=ValidationStatus.VALID,
        user_visible=True,
    )

    invalid_claim = Claim(
        claim_id="c2", document_id="d1", version_id="v1",
        text="Invalid claim.",
        claim_type=ClaimType.DIRECT_FACT,
        confidence_label=ConfidenceLabel.INVALID,
        evidence_refs=[],
        validation_status=ValidationStatus.INVALID,
        user_visible=False,
    )

    hidden_claim = Claim(
        claim_id="c3", document_id="d1", version_id="v1",
        text="Hidden claim.",
        claim_type=ClaimType.DIRECT_FACT,
        confidence_label=ConfidenceLabel.UNCERTAIN,
        evidence_refs=[
            EvidenceRef(document_id="d1", version_id="v1", chunk_id="ch1", page=2, excerpt="Y"),
        ],
        validation_status=ValidationStatus.VALID,
        user_visible=False,
    )

    visible = filter_user_visible([valid_claim, invalid_claim, hidden_claim])
    assert len(visible) == 1
    assert visible[0].claim_id == "c1"


# ── EvidenceRef.is_local ──────────────────────────────────────────


def test_evidence_ref_is_local():
    """EvidenceRef.is_local() correctly identifies local vs external refs."""
    from research_pet.schemas.evidence import EvidenceRef

    local_chunk = EvidenceRef(
        document_id="d1", version_id="v1",
        chunk_id="c1", excerpt="Local text.",
    )
    assert local_chunk.is_local() is True

    local_page = EvidenceRef(
        document_id="d1", version_id="v1",
        page=5, excerpt="Page 5 text.",
    )
    assert local_page.is_local() is True

    local_page_start = EvidenceRef(
        document_id="d1", version_id="v1",
        page_start=2, page_end=3, excerpt="Multi-page text.",
    )
    assert local_page_start.is_local() is True

    external = EvidenceRef(
        document_id="d1", version_id="v1",
        source_api="arxiv", excerpt="External metadata.",
    )
    assert external.is_local() is False


# ── Evidence IDs are stable ───────────────────────────────────────


def test_evidence_ids_are_stable_across_calls():
    """Context pack evidence IDs are deterministic across rebuilds."""
    from research_pet.repositories.document_repo import DocumentRepository
    from research_pet.core.paths import get_paths
    from research_pet.services.context_pack_service import build_context_pack

    # Import and parse a doc
    from fastapi.testclient import TestClient
    from research_pet.main import create_app
    import tempfile, os
    from research_pet.core.config import override_settings_for_test as ost
    from research_pet.core.paths import override_paths_for_test as opt

    data_dir = tempfile.mkdtemp()
    ost(app_env="test", app_data_dir=data_dir)
    opt(data_dir)
    app = create_app()
    tc = TestClient(app)

    with open(SAMPLE_PDF, "rb") as f:
        content = f.read()
    resp = tc.post(
        "/api/documents/import-and-parse",
        files={"file": ("sample.pdf", content, "application/pdf")},
    )
    assert resp.status_code == 200
    doc_id = resp.json()["document_id"]

    repo = DocumentRepository(str(get_paths().data_dir))

    pack1 = build_context_pack(doc_id, repo)
    pack2 = build_context_pack(doc_id, repo)

    assert len(pack1.entries) == len(pack2.entries)
    for e1, e2 in zip(pack1.entries, pack2.entries):
        assert e1.evidence_id == e2.evidence_id


# ── Malformed / missing chunk data ────────────────────────────────


def test_context_pack_empty_chunks_raises_value_error():
    """Document with no chunks raises ValueError gracefully."""
    from research_pet.repositories.document_repo import DocumentRepository
    from research_pet.services.context_pack_service import build_context_pack
    from research_pet.schemas.document import Document, DocumentVersion
    from research_pet.core.paths import get_paths

    repo = DocumentRepository(str(get_paths().data_dir))
    doc = Document(title="Empty Doc", file_name="empty.pdf")
    version = DocumentVersion(
        document_id=doc.document_id,
        file_name="empty.pdf",
        file_path="",
        file_sha256="abc123",
        file_size=100,
    )
    doc.current_version_id = version.version_id
    repo.save_document(doc)
    repo.save_version(version)

    with pytest.raises(ValueError, match="No chunks found"):
        build_context_pack(doc.document_id, repo)


def test_evidence_refs_with_excerpt_truncation():
    """Context pack excerpts are truncated to reasonable length."""
    from research_pet.services.context_pack_service import _make_excerpt

    short = "Short text."
    assert _make_excerpt(short) == short

    long = "x" * 500
    result = _make_excerpt(long)
    assert len(result) <= 303  # 300 chars + "…"
    assert result.endswith("…")
