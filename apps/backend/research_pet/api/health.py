"""Health check endpoints.

GET /api/health/live         — process liveness.
GET /api/health/ready        — data directory, log, and parser readiness.
GET /api/health/parser-check — detailed parser component diagnostics.
"""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(prefix="/api/health", tags=["health"])


@router.get("/live")
async def health_live() -> dict[str, str]:
    """Return process liveness. Always returns ok if the server is running."""
    return {"status": "ok"}


def _check_parser() -> dict[str, object]:
    """Probe whether the PDF parser (PyMuPDF/fitz) is importable and functional.

    Never returns blank/empty — always includes ok, name, version, error_code, message.
    """
    try:
        import fitz
    except ImportError as exc:
        return {
            "ok": False,
            "name": "pymupdf",
            "version": None,
            "error_code": "parser_import_failed",
            "message": f"PyMuPDF (fitz) import failed: {exc}",
        }
    except Exception as exc:
        return {
            "ok": False,
            "name": "pymupdf",
            "version": None,
            "error_code": "parser_import_error",
            "message": f"PyMuPDF (fitz) import error: {exc}",
        }

    try:
        version = fitz.version
    except Exception:
        version = ("unknown",)

    return {
        "ok": True,
        "name": "pymupdf",
        "version": version[0] if version else "unknown",
        "error_code": None,
        "message": None,
    }


@router.get("/ready")
async def health_ready() -> dict[str, object]:
    """Check whether the application is ready to serve requests.

    Verifies that the user data directory and log directory exist and are writable,
    and that the PDF parser component is available.
    """
    from research_pet.core.paths import get_paths

    paths = get_paths()
    paths.ensure_directories()
    readiness = paths.check_readiness()
    readiness["parser"] = _check_parser()
    all_ready = all(
        v if isinstance(v, bool) else v.get("ok", True)
        for v in readiness.values()
    )

    return {
        "status": "ready" if all_ready else "not_ready",
        "checks": readiness,
    }


@router.get("/parser-check")
async def parser_check() -> dict[str, object]:
    """Detailed parser component diagnostics for packaged smoke testing."""
    return _check_parser()
