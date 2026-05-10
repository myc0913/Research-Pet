"""Health check endpoints.

GET /api/health/live  — process liveness.
GET /api/health/ready — data directory and log readiness.
"""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(prefix="/api/health", tags=["health"])


@router.get("/live")
async def health_live() -> dict[str, str]:
    """Return process liveness. Always returns ok if the server is running."""
    return {"status": "ok"}


@router.get("/ready")
async def health_ready() -> dict[str, object]:
    """Check whether the application is ready to serve requests.

    Verifies that the user data directory and log directory exist and are writable.
    """
    from research_pet.core.paths import get_paths

    paths = get_paths()
    paths.ensure_directories()
    readiness = paths.check_readiness()
    all_ready = all(readiness.values())

    return {
        "status": "ready" if all_ready else "not_ready",
        "checks": readiness,
    }
