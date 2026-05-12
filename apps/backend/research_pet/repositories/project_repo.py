"""JSON file persistence for projects and project-document relations.

Persists projects under <data_dir>/projects/ as JSON files.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Optional

from research_pet.schemas.project import Project


class ProjectRepository:
    """CRUD operations for projects and project-document relations using JSON files."""

    def __init__(self, data_dir: str) -> None:
        self._base_dir = Path(data_dir) / "projects"
        self._base_dir.mkdir(parents=True, exist_ok=True)

    def _project_dir(self, project_id: str) -> Path:
        return self._base_dir / project_id

    def _ensure_project_dir(self, project_id: str) -> Path:
        d = self._project_dir(project_id)
        d.mkdir(parents=True, exist_ok=True)
        return d

    def _read_json(self, path: Path) -> dict | list:
        if not path.exists():
            return {} if path.suffix == ".json" else []
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)

    def _write_json(self, path: Path, data: object) -> None:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2, default=str)

    # ── Projects ─────────────────────────────────────────────────

    def save_project(self, project: Project) -> None:
        self._ensure_project_dir(project.project_id)
        self._write_json(
            self._project_dir(project.project_id) / "project.json",
            project.model_dump(),
        )

    def get_project(self, project_id: str) -> Optional[Project]:
        data = self._read_json(self._project_dir(project_id) / "project.json")
        if isinstance(data, dict) and data:
            return Project(**data)
        return None

    def list_projects(self) -> list[Project]:
        projects: list[Project] = []
        if not self._base_dir.exists():
            return projects
        for entry in sorted(self._base_dir.iterdir(), key=lambda e: e.name):
            if entry.is_dir():
                proj = self.get_project(entry.name)
                if proj:
                    projects.append(proj)
        return projects

    def delete_project(self, project_id: str) -> None:
        import shutil
        proj_dir = self._project_dir(project_id)
        if proj_dir.exists():
            shutil.rmtree(proj_dir)

    def project_exists(self, project_id: str) -> bool:
        return self.get_project(project_id) is not None

    # ── Document-Project relations ───────────────────────────────

    def add_document_to_project(self, project_id: str, document_id: str) -> bool:
        """Add a document to a project. Returns True if added, False if already present."""
        project = self.get_project(project_id)
        if project is None:
            raise ValueError(f"Project {project_id} not found")

        if document_id in project.document_ids:
            return False  # Already present — idempotent

        project.document_ids = [*project.document_ids, document_id]
        from datetime import datetime, timezone
        project.updated_at = datetime.now(timezone.utc).isoformat()
        self.save_project(project)
        return True

    def remove_document_from_project(self, project_id: str, document_id: str) -> bool:
        """Remove a document from a project. Returns True if removed, False if not present."""
        project = self.get_project(project_id)
        if project is None:
            raise ValueError(f"Project {project_id} not found")

        if document_id not in project.document_ids:
            return False

        project.document_ids = [d for d in project.document_ids if d != document_id]
        from datetime import datetime, timezone
        project.updated_at = datetime.now(timezone.utc).isoformat()
        self.save_project(project)
        return True

    def get_project_documents(self, project_id: str) -> list[str]:
        """Get the list of document IDs in a project."""
        project = self.get_project(project_id)
        if project is None:
            return []
        return list(project.document_ids)
