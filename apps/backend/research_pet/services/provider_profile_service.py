"""Provider profile business logic.

CRUD operations with default-profile uniqueness enforcement.
Never touches api_key.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from research_pet.repositories.provider_profile_repo import ProviderProfileRepository
from research_pet.schemas.provider import (
    ProviderProfile,
    ProviderProfileCreate,
    ProviderProfileUpdate,
)

logger = logging.getLogger("research_pet")


class ProviderProfileService:
    """Manages provider profiles with a single-default invariant."""

    def __init__(self, repo: ProviderProfileRepository) -> None:
        self._repo = repo

    def list_profiles(self) -> list[ProviderProfile]:
        return self._repo.list_all()

    def get_profile(self, profile_id: str) -> ProviderProfile | None:
        return self._repo.get(profile_id)

    def get_default_profile(self) -> ProviderProfile | None:
        return self._repo.get_default()

    def create_profile(self, data: ProviderProfileCreate) -> ProviderProfile:
        if data.is_default:
            self._repo.clear_defaults()

        profile = ProviderProfile(
            name=data.name,
            provider=data.provider,
            base_url=data.base_url,
            model=data.model,
            is_default=data.is_default,
            has_api_key=data.has_api_key,
        )
        self._repo.save(profile)
        logger.info("Created provider profile %s (provider=%s)", profile.profile_id, profile.provider)
        return profile

    def update_profile(self, profile_id: str, data: ProviderProfileUpdate) -> ProviderProfile | None:
        existing = self._repo.get(profile_id)
        if existing is None:
            return None

        update_dict = data.model_dump(exclude_unset=True)

        if update_dict.get("is_default"):
            self._repo.clear_defaults()

        for field, value in update_dict.items():
            setattr(existing, field, value)

        existing.updated_at = datetime.now(timezone.utc).isoformat()
        self._repo.save(existing)
        logger.info("Updated provider profile %s", profile_id)
        return existing

    def delete_profile(self, profile_id: str) -> bool:
        deleted = self._repo.delete(profile_id)
        if deleted:
            logger.info("Deleted provider profile %s", profile_id)
        return deleted

    def set_default(self, profile_id: str) -> ProviderProfile | None:
        existing = self._repo.get(profile_id)
        if existing is None:
            return None

        self._repo.clear_defaults()
        existing.is_default = True
        existing.updated_at = datetime.now(timezone.utc).isoformat()
        self._repo.save(existing)
        logger.info("Set default provider profile %s", profile_id)
        return existing
