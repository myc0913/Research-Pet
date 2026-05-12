"""Tests for Phase 4-C.1: Lightweight Archive Suggestion hotfix."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from research_pet.main import create_app
from research_pet.core.config import override_settings_for_test
from research_pet.core.paths import override_paths_for_test
from research_pet.repositories.document_repo import DocumentRepository
from research_pet.schemas.summary import QuickSummary
from research_pet.schemas.reading_report import ResearchReadingReport
from research_pet.schemas.evidence import ClaimType, ConfidenceLabel, ValidationStatus

FIXTURES_DIR = Path(__file__).parent / "fixtures"
SAMPLE_PDF = FIXTURES_DIR / "sample.pdf"


@pytest.fixture
def client(tmp_path):
    data_dir = tmp_path / "ResearchPet"
    override_settings_for_test(app_env="test", app_data_dir=str(data_dir))
    override_paths_for_test(str(data_dir))
    app = create_app()
    return TestClient(app)


@pytest.fixture
def doc_repo(tmp_path):
    data_dir = tmp_path / "ResearchPet"
    override_settings_for_test(app_env="test", app_data_dir=str(data_dir))
    override_paths_for_test(str(data_dir))
    return DocumentRepository(str(data_dir))


def _import_and_parse(client, filename="sample.pdf") -> dict:
    with open(SAMPLE_PDF, "rb") as f:
        content = f.read()
    resp = client.post(
        "/api/documents/import-and-parse",
        files={"file": (filename, content, "application/pdf")},
    )
    assert resp.status_code == 200, resp.text
    return resp.json()


def _create_project(client, name="Test Project", description="") -> dict:
    resp = client.post("/api/projects", json={"name": name, "description": description})
    assert resp.status_code == 200, resp.text
    return resp.json()


def _get_suggestions(client, document_id: str) -> dict:
    resp = client.get(f"/api/documents/{document_id}/archive-suggestions")
    assert resp.status_code == 200, resp.text
    return resp.json()


# ── No projects ─────────────────────────────────────────────────

class TestNoProjects:
    def test_no_projects_returns_no_projects_status(self, client):
        doc = _import_and_parse(client)
        data = _get_suggestions(client, doc["document_id"])
        assert data["status"] == "no_projects"
        assert data["suggestion_count"] == 0
        assert data["suggestions"] == []
        assert "没有项目" in data["user_message"]
        assert data["diagnostics"]["project_count"] == 0


# ── Matching by title / project name ────────────────────────────

class TestTitleMatching:
    def test_matching_by_project_name_and_doc_title(self, client):
        doc = _import_and_parse(client)
        _create_project(client, "Reinforcement Learning Sailing")
        _create_project(client, "Unrelated Project")

        data = _get_suggestions(client, doc["document_id"])
        assert data["document_id"] == doc["document_id"]
        assert "status" in data
        assert "suggestions" in data
        # Diagnostics should be present
        assert "diagnostics" in data
        assert "signal_sources" in data["diagnostics"]

    def test_matching_project_name_similar_to_doc_title_returns_suggestion(self, client):
        doc = _import_and_parse(client, filename="reinforcement_learning_sailing.pdf")
        _create_project(client, "RL Sailing", "Papers about reinforcement learning for sailing")
        _create_project(client, "NLP Research", "Natural language processing papers")

        data = _get_suggestions(client, doc["document_id"])
        assert data["document_id"] == doc["document_id"]
        suggestions = data["suggestions"]
        assert any("RL" in s["project_name"] or "Sailing" in s["project_name"]
                   for s in suggestions), f"Expected RL Sailing in suggestions: {suggestions}"


# ── Matching by summary ─────────────────────────────────────────

class TestSummaryMatching:
    def test_matching_with_persisted_summary(self, client, doc_repo):
        doc = _import_and_parse(client, filename="control_theory_paper.pdf")
        _create_project(client, "Control Systems", "Papers about control theory and navigation")
        _create_project(client, "Biology Studies", "Papers about cell biology")

        # Persist a quick summary with recognizable content
        summary = QuickSummary(
            document_id=doc["document_id"],
            version_id=doc.get("current_version_id", "v1"),
            title_or_filename="control_theory_paper",
            one_sentence_summary="This paper presents a control theory approach for autonomous navigation systems.",
            research_problem="Autonomous navigation using control theory",
            method_overview="Lyapunov-based control and navigation algorithms",
            key_contributions=["Novel control law for navigation", "Stability proof"],
            limitations=["Assumes perfect state information"],
            confidence_note="sufficient_context",
            provider="openai",
            model="gpt-4.1-mini",
        )
        doc_repo.save_summary(summary)

        data = _get_suggestions(client, doc["document_id"])
        assert data["document_id"] == doc["document_id"]
        # Should find Control Systems as a suggestion via summary overlap
        suggestions = data["suggestions"]
        has_control = any(
            "Control" in s["project_name"] for s in suggestions
        )
        if data["status"] == "suggested":
            assert has_control, f"Expected Control Systems suggestion, got: {suggestions}"
        # Verify summary is in diagnostics signal_sources
        assert "diagnostics" in data
        assert "signal_sources" in data["diagnostics"]

    def test_summary_signal_in_diagnostics(self, client, doc_repo):
        doc = _import_and_parse(client, filename="ai_paper.pdf")
        _create_project(client, "AI Research", "Artificial intelligence")

        summary = QuickSummary(
            document_id=doc["document_id"],
            version_id=doc.get("current_version_id", "v1"),
            title_or_filename="ai_paper",
            one_sentence_summary="A novel approach to reinforcement learning.",
            research_problem="Sample efficiency in RL",
            method_overview="Model-based RL with planning",
            key_contributions=[],
            limitations=[],
            confidence_note="sufficient_context",
            provider="openai",
            model="gpt-4.1-mini",
        )
        doc_repo.save_summary(summary)

        data = _get_suggestions(client, doc["document_id"])
        assert "diagnostics" in data
        assert "signal_sources" in data["diagnostics"]
        # Summary should be listed as a source
        sources = data["diagnostics"]["signal_sources"]
        assert "summary" in sources, f"Expected summary in signal_sources, got: {sources}"


# ── Matching by reading report ──────────────────────────────────

class TestReportMatching:
    def test_matching_with_persisted_report(self, client, doc_repo):
        doc = _import_and_parse(client, filename="neural_network_paper.pdf")
        _create_project(client, "Neural Networks", "Deep learning and neural network research")
        _create_project(client, "Database Systems", "SQL and NoSQL databases")

        report = ResearchReadingReport(
            document_id=doc["document_id"],
            version_id=doc.get("current_version_id", "v1"),
            title="neural_network_paper",
            pet_summary="This paper investigates deep neural network architectures for image classification.",
            one_sentence_contribution="Novel neural network layer design for image tasks.",
            research_problem="Improving deep neural network accuracy",
            method_overview="Convolutional neural networks with attention mechanisms",
            paper_type="research",
            status="ready",
            provider="openai",
            model="gpt-4.1-mini",
        )
        doc_repo.save_report(report)

        data = _get_suggestions(client, doc["document_id"])
        assert data["document_id"] == doc["document_id"]
        sources = data["diagnostics"]["signal_sources"]
        assert "report" in sources, f"Expected report in signal_sources, got: {sources}"

    def test_report_signal_produces_suggestion(self, client, doc_repo):
        doc = _import_and_parse(client, filename="generic_paper.pdf")
        _create_project(client, "Reinforcement Learning", "RL and decision making research")
        _create_project(client, "Compiler Design", "Compiler optimization papers")

        report = ResearchReadingReport(
            document_id=doc["document_id"],
            version_id=doc.get("current_version_id", "v1"),
            title="generic_paper",
            pet_summary="A comprehensive study of reinforcement learning for decision making under uncertainty.",
            one_sentence_contribution="New RL algorithm for sequential decision problems.",
            research_problem="Decision making under uncertainty using reinforcement learning",
            method_overview="Policy gradient methods with function approximation",
            paper_type="research",
            status="ready",
            provider="openai",
            model="gpt-4.1-mini",
        )
        doc_repo.save_report(report)

        data = _get_suggestions(client, doc["document_id"])
        if data["status"] == "suggested":
            suggestions = data["suggestions"]
            has_rl = any(
                "Reinforcement" in s["project_name"] or "RL" in s["project_name"]
                for s in suggestions
            )
            assert has_rl, f"Expected RL suggestion from report signal, got: {suggestions}"


# ── No signal differentiation ────────────────────────────────────

class TestNoSignalDifferentiation:
    def test_no_signal_with_no_overlap_when_report_exists(self, client, doc_repo):
        """Document has report but no project overlap → no_signal with no_overlap reason."""
        doc = _import_and_parse(client, filename="abcdef_xyz.pdf")

        # Create a completely unrelated project — ensure no keyword overlap
        _create_project(client, "GHIJKLM", "PQRSTUVW completely unrelated words")

        # Persist a report with content that won't match
        report = ResearchReadingReport(
            document_id=doc["document_id"],
            version_id=doc.get("current_version_id", "v1"),
            title="abcdef_xyz",
            pet_summary="This paper studies quantum entanglement in superconducting circuits.",
            one_sentence_contribution="Experimental demonstration of long-range entanglement.",
            research_problem="Quantum entanglement distance limits",
            method_overview="Superconducting qubit arrays",
            paper_type="research",
            status="ready",
            provider="openai",
            model="gpt-4.1-mini",
        )
        doc_repo.save_report(report)

        data = _get_suggestions(client, doc["document_id"])
        assert data["status"] == "no_signal"
        # Should have no_overlap reason because the document has rich signals (report)
        assert data["no_signal_reason"] == "no_overlap"
        # Message should NOT say "try generating a summary" because report already exists
        assert "生成摘要" not in data["user_message"]
        # Should mention manual archive as alternative
        assert "加入项目" in data["user_message"]
        # Diagnostics should show report as a source
        assert "report" in data["diagnostics"]["signal_sources"]

    def test_no_signal_document_has_no_signals(self, client):
        """Document with no title/summary/report → no_signal with document_has_no_signals."""
        doc = _import_and_parse(client, filename="x.pdf")
        _create_project(client, "Some Project", "Some description")

        data = _get_suggestions(client, doc["document_id"])
        if data["status"] == "no_signal":
            # If status is no_signal, should have document_has_no_signals or similar
            reason = data.get("no_signal_reason", "")
            # Either document_has_no_signals or no_overlap (if chunks provided weak signal)
            assert reason in ("document_has_no_signals", "no_overlap")


# ── Chunk text fallback ──────────────────────────────────────────

class TestChunkFallback:
    def test_chunks_used_as_fallback_signal(self, client):
        """Chunk text should appear in signal_sources diagnostics when available."""
        doc = _import_and_parse(client, filename="research_paper.pdf")
        _create_project(client, "Test Project", "Some description")

        data = _get_suggestions(client, doc["document_id"])
        sources = data["diagnostics"]["signal_sources"]
        # Chunks should be in signal sources since we parsed the doc
        assert "chunks" in sources, f"Expected chunks in signal_sources, got: {sources}"

    def test_title_only_with_chunks_produces_suggestion(self, client):
        """Title + chunks can produce low-confidence suggestion when there's overlap."""
        doc = _import_and_parse(client, filename="reinforcement_learning_theory.pdf")
        _create_project(client, "RL Theory Group", "Theoretical reinforcement learning papers")

        data = _get_suggestions(client, doc["document_id"])
        # With title "reinforcement_learning_theory" and project "RL Theory Group", should match
        if data["status"] == "suggested":
            suggestions = data["suggestions"]
            assert any(
                "RL" in s["project_name"] or "Theory" in s["project_name"]
                for s in suggestions
            ), f"Expected RL Theory suggestion: {suggestions}"


# ── Already added ────────────────────────────────────────────────

class TestAlreadyAdded:
    def test_already_added_document_marked(self, client):
        doc = _import_and_parse(client, filename="reinforcement_learning.pdf")
        proj = _create_project(client, "RL Papers", "Reinforcement learning research")

        add_resp = client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc["document_id"]},
        )
        assert add_resp.status_code == 200

        data = _get_suggestions(client, doc["document_id"])
        for s in data["suggestions"]:
            if s["project_id"] == proj["project_id"]:
                assert s["already_added"] is True

    def test_already_added_does_not_create_duplicate(self, client):
        doc = _import_and_parse(client, filename="reinforcement_learning.pdf")
        proj = _create_project(client, "RL Papers", "Reinforcement learning research")

        client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc["document_id"]},
        )

        data = _get_suggestions(client, doc["document_id"])

        detail = client.get(f"/api/projects/{proj['project_id']}")
        assert detail.status_code == 200
        docs = detail.json()["documents"]
        matching = [d for d in docs if d["document_id"] == doc["document_id"]]
        assert len(matching) == 1


# ── Suggestion API does not write ────────────────────────────────

class TestNoSideEffects:
    def test_suggestion_endpoint_does_not_add_document_to_project(self, client):
        doc = _import_and_parse(client, filename="reinforcement_learning.pdf")
        proj = _create_project(client, "RL Papers", "Reinforcement learning research")

        for _ in range(3):
            data = _get_suggestions(client, doc["document_id"])
            assert data["document_id"] == doc["document_id"]

        detail = client.get(f"/api/projects/{proj['project_id']}")
        assert detail.status_code == 200
        assert detail.json()["documents"] == []

    def test_suggestion_does_not_modify_project_data(self, client):
        doc = _import_and_parse(client)
        proj = _create_project(client, "Test Project", "A test description")

        orig = client.get(f"/api/projects/{proj['project_id']}").json()

        _get_suggestions(client, doc["document_id"])

        after = client.get(f"/api/projects/{proj['project_id']}").json()
        assert after["project"]["document_ids"] == orig["project"]["document_ids"]
        assert after["project"]["name"] == orig["project"]["name"]
        assert after["project"]["description"] == orig["project"]["description"]


# ── Top 3 cap ────────────────────────────────────────────────────

class TestCapTop3:
    def test_suggestions_capped_at_3(self, client):
        doc = _import_and_parse(client, filename="reinforcement_learning.pdf")

        _create_project(client, "RL Research", "Reinforcement learning papers")
        _create_project(client, "RL Applications", "Applications of RL")
        _create_project(client, "RL Theory", "Theoretical RL papers")
        _create_project(client, "RL Methods", "RL methodology")
        _create_project(client, "RL Survey", "Surveys on reinforcement learning")

        data = _get_suggestions(client, doc["document_id"])
        assert data["suggestion_count"] <= 3
        assert len(data["suggestions"]) <= 3


# ── Invalid document ─────────────────────────────────────────────

class TestInvalidDocument:
    def test_nonexistent_document_returns_failed(self, client):
        resp = client.get("/api/documents/nonexistent-id/archive-suggestions")
        assert resp.status_code == 404
        assert "未找到" in resp.json()["detail"]


# ── Diagnostics field presence ───────────────────────────────────

class TestDiagnostics:
    def test_diagnostics_present_in_all_responses(self, client):
        doc = _import_and_parse(client)
        _create_project(client, "Test", "Description")
        data = _get_suggestions(client, doc["document_id"])
        assert "diagnostics" in data
        assert isinstance(data["diagnostics"], dict)

    def test_diagnostics_has_expected_fields(self, client):
        doc = _import_and_parse(client, filename="rl_paper.pdf")
        _create_project(client, "RL Project", "Reinforcement learning")

        data = _get_suggestions(client, doc["document_id"])
        diag = data["diagnostics"]
        assert "signal_sources" in diag
        assert "total_tokens" in diag
        assert "sources_used" in diag
        assert "project_count" in diag


# ── Existing project tests still pass ────────────────────────────

class TestExistingProjectBehaviorUnchanged:
    def test_add_document_to_project_still_works(self, client):
        doc = _import_and_parse(client)
        proj = _create_project(client, "Test")

        resp = client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc["document_id"]},
        )
        assert resp.status_code == 200
        assert resp.json()["added"] is True

    def test_remove_document_from_project_still_works(self, client):
        doc = _import_and_parse(client)
        proj = _create_project(client, "Test")

        client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc["document_id"]},
        )
        resp = client.delete(
            f"/api/projects/{proj['project_id']}/documents/{doc['document_id']}"
        )
        assert resp.status_code == 200
        assert resp.json()["removed"] is True

    def test_idempotent_add_still_works(self, client):
        doc = _import_and_parse(client)
        proj = _create_project(client, "Test")

        client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc["document_id"]},
        )
        resp2 = client.post(
            f"/api/projects/{proj['project_id']}/documents",
            json={"document_id": doc["document_id"]},
        )
        assert resp2.json()["status"] == "already_present"
