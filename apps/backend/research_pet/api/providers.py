"""Provider API endpoints.

POST /api/providers/test
GET /api/providers/profiles
POST /api/providers/profiles
PATCH /api/providers/profiles/{profile_id}
DELETE /api/providers/profiles/{profile_id}
POST /api/providers/profiles/{profile_id}/set-default
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException

from research_pet.core.paths import get_paths
from research_pet.repositories.provider_profile_repo import ProviderProfileRepository
from research_pet.schemas.provider import (
    ProviderProfileCreate,
    ProviderProfileUpdate,
    ProviderTestRequest,
)
from research_pet.services.provider_profile_service import ProviderProfileService
from research_pet.services.provider_service import test_provider

logger = logging.getLogger("research_pet")
router = APIRouter(prefix="/api/providers", tags=["providers"])


def _get_profile_service() -> ProviderProfileService:
    repo = ProviderProfileRepository(str(get_paths().data_dir))
    return ProviderProfileService(repo)


# ── Provider test (unchanged) ───────────────────────────────────


@router.post("/test")
async def provider_test(request: ProviderTestRequest):
    """Test an LLM provider connection."""
    result = await test_provider(request)
    return result.model_dump()


# ── Profile CRUD ────────────────────────────────────────────────


@router.get("/profiles")
async def list_profiles():
    """List all saved provider profiles. Never returns api_key."""
    svc = _get_profile_service()
    return [p.model_dump() for p in svc.list_profiles()]


@router.post("/profiles", status_code=201)
async def create_profile(data: ProviderProfileCreate):
    """Create a new provider profile."""
    svc = _get_profile_service()
    profile = svc.create_profile(data)
    return profile.model_dump()


@router.patch("/profiles/{profile_id}")
async def update_profile(profile_id: str, data: ProviderProfileUpdate):
    """Update a provider profile."""
    svc = _get_profile_service()
    profile = svc.update_profile(profile_id, data)
    if profile is None:
        raise HTTPException(status_code=404, detail="配置档案不存在。")
    return profile.model_dump()


@router.delete("/profiles/{profile_id}")
async def delete_profile(profile_id: str):
    """Delete a provider profile."""
    svc = _get_profile_service()
    deleted = svc.delete_profile(profile_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="配置档案不存在。")
    return {"profile_id": profile_id, "deleted": True}


@router.post("/profiles/{profile_id}/set-default")
async def set_default_profile(profile_id: str):
    """Set a profile as the default."""
    svc = _get_profile_service()
    profile = svc.set_default(profile_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="配置档案不存在。")
    return profile.model_dump()
