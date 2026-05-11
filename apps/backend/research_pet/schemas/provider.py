"""Provider configuration and test schemas.

ProviderTestRequest/Response: transient API key per request (unchanged).
ProviderProfile*: persisted non-secret profile data. Never includes api_key.
"""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from pydantic import BaseModel, Field


class ProviderTestRequest(BaseModel):
    provider_name: str = Field(default="openai", description="openai / longcat / deepseek / custom")
    model: str = Field(default="gpt-4.1-mini")
    base_url: str = Field(default="")
    api_key: str = Field(default="")


class ProviderTestResponse(BaseModel):
    success: bool
    message: str
    model: str = ""
    latency_ms: float = 0.0
    error_code: str | None = None


# ── Provider profile (persisted, no api_key) ────────────────────


class ProviderProfile(BaseModel):
    profile_id: str = Field(default_factory=lambda: uuid4().hex)
    name: str = "Default"
    provider: str = "openai"
    base_url: str = ""
    model: str = "gpt-4.1-mini"
    is_default: bool = False
    has_api_key: bool = False
    last_test_status: str | None = None
    last_tested_at: str | None = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class ProviderProfileCreate(BaseModel):
    name: str = "Default"
    provider: str = "openai"
    base_url: str = ""
    model: str = "gpt-4.1-mini"
    is_default: bool = False
    has_api_key: bool = False


class ProviderProfileUpdate(BaseModel):
    name: str | None = None
    provider: str | None = None
    base_url: str | None = None
    model: str | None = None
    is_default: bool | None = None
    has_api_key: bool | None = None
    last_test_status: str | None = None
    last_tested_at: str | None = None
