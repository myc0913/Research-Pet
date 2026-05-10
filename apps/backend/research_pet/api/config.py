"""Config status endpoint.

GET /api/config/status — returns redacted configuration status.
Never exposes secrets.
"""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(prefix="/api/config", tags=["config"])


@router.get("/status")
async def config_status() -> dict[str, object]:
    """Return safe (non-secret) configuration status."""
    from research_pet.core.config import get_settings
    from research_pet.core.paths import get_paths

    settings = get_settings()
    paths = get_paths()

    return {
        "app_env": settings.app_env,
        "backend_host": settings.backend_host,
        "backend_port": settings.backend_port,
        "data_dir": str(paths.data_dir),
        "log_dir": str(paths.log_dir),
        "log_level": settings.log_level,
    }
