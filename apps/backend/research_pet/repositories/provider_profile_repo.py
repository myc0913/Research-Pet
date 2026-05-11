"""JSON file persistence for provider profiles.

Stores all profiles in a single JSON array under <data_dir>/config/profiles.json.
Never stores api_key.
"""

from __future__ import annotations

import json
from pathlib import Path

from research_pet.schemas.provider import ProviderProfile


class ProviderProfileRepository:
    """CRUD for provider profiles stored as a JSON array."""

    def __init__(self, data_dir: str) -> None:
        self._config_dir = Path(data_dir) / "config"
        self._config_dir.mkdir(parents=True, exist_ok=True)
        self._file_path = self._config_dir / "profiles.json"

    def _read_all(self) -> list[dict]:
        if not self._file_path.exists():
            return []
        with open(self._file_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, list):
            return []
        return data

    def _write_all(self, profiles: list[dict]) -> None:
        with open(self._file_path, "w", encoding="utf-8") as f:
            json.dump(profiles, f, ensure_ascii=False, indent=2, default=str)

    def _find_index(self, profile_id: str) -> int | None:
        data = self._read_all()
        for i, p in enumerate(data):
            if p.get("profile_id") == profile_id:
                return i
        return None

    def list_all(self) -> list[ProviderProfile]:
        return [ProviderProfile(**p) for p in self._read_all()]

    def get(self, profile_id: str) -> ProviderProfile | None:
        for p in self._read_all():
            if p.get("profile_id") == profile_id:
                return ProviderProfile(**p)
        return None

    def get_default(self) -> ProviderProfile | None:
        for p in self._read_all():
            if p.get("is_default"):
                return ProviderProfile(**p)
        return None

    def save(self, profile: ProviderProfile) -> None:
        data = self._read_all()
        idx = self._find_index(profile.profile_id)
        if idx is not None:
            data[idx] = profile.model_dump()
        else:
            data.append(profile.model_dump())
        self._write_all(data)

    def delete(self, profile_id: str) -> bool:
        data = self._read_all()
        idx = self._find_index(profile_id)
        if idx is None:
            return False
        data.pop(idx)
        self._write_all(data)
        return True

    def clear_defaults(self) -> None:
        """Unset is_default on all profiles."""
        data = self._read_all()
        for p in data:
            p["is_default"] = False
        self._write_all(data)
