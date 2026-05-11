"""Central path resolver.

All user-data-directory paths must be resolved through this module.
No other module may construct paths under the data directory manually.
"""

from __future__ import annotations

import os
from pathlib import Path


class AppPaths:
    """Resolved application paths derived from the configured data directory."""

    def __init__(self, data_dir: str) -> None:
        self.data_dir = Path(data_dir)
        self.log_dir = self.data_dir / "logs"
        self.sqlite_path = self.data_dir / "sqlite" / "research_pet.sqlite3"
        self.raw_documents_dir = self.data_dir / "raw" / "documents"
        self.parsed_dir = self.data_dir / "parsed"
        self.chunks_dir = self.data_dir / "chunks"
        self.summaries_dir = self.data_dir / "summaries"
        self.config_dir = self.data_dir / "config"

    def ensure_directories(self) -> list[str]:
        """Create all required directories. Returns list of created paths."""
        created: list[str] = []
        for p in [
            self.data_dir,
            self.log_dir,
            self.raw_documents_dir,
            self.parsed_dir,
            self.chunks_dir,
            self.summaries_dir,
            self.config_dir,
        ]:
            if not p.exists():
                p.mkdir(parents=True, exist_ok=True)
                created.append(str(p))
        return created

    def check_readiness(self) -> dict[str, bool]:
        """Check whether required directories exist and are writable."""
        status: dict[str, bool] = {}
        for name, p in [
            ("data_dir", self.data_dir),
            ("log_dir", self.log_dir),
            ("raw_documents_dir", self.raw_documents_dir),
            ("parsed_dir", self.parsed_dir),
            ("chunks_dir", self.chunks_dir),
            ("summaries_dir", self.summaries_dir),
            ("config_dir", self.config_dir),
        ]:
            exists = p.exists()
            writable = os.access(str(p), os.W_OK) if exists else os.access(str(p.parent), os.W_OK)
            status[name] = exists and writable
        return status


_paths: AppPaths | None = None


def get_paths() -> AppPaths:
    """Return the cached AppPaths instance."""
    global _paths
    if _paths is None:
        from research_pet.core.config import get_settings

        _paths = AppPaths(get_settings().app_data_dir)
    return _paths


def override_paths_for_test(data_dir: str) -> AppPaths:
    """Override paths for testing."""
    global _paths
    _paths = AppPaths(data_dir)
    return _paths
