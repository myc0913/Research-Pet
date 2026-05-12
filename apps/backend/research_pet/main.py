"""FastAPI application entry point.

Creates the app, includes routers, and configures logging.
"""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from research_pet.core.config import get_settings
from research_pet.core.logging import setup_logging
from research_pet.core.paths import get_paths


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown lifecycle."""
    settings = get_settings()
    paths = get_paths()
    paths.ensure_directories()
    setup_logging(str(paths.log_dir), settings.log_level)
    import logging
    logger = logging.getLogger("research_pet")
    logger.info("Research Pet backend starting (env=%s)", settings.app_env)
    yield
    logger.info("Research Pet backend shutting down")


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()

    app = FastAPI(
        title="Research Pet",
        version="0.1.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:1420",
            "http://tauri.localhost",
            "https://tauri.localhost",
            "tauri://localhost",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    from research_pet.api.health import router as health_router
    from research_pet.api.config import router as config_router
    from research_pet.api.documents import router as documents_router
    from research_pet.api.providers import router as providers_router
    from research_pet.api.summaries import router as summaries_router
    from research_pet.api.evidence import router as evidence_router
    from research_pet.api.reports import router as reports_router
    from research_pet.api.ask import router as ask_router
    from research_pet.api.projects import router as projects_router
    from research_pet.api.archive_suggestions import router as archive_suggestions_router

    app.include_router(health_router)
    app.include_router(config_router)
    app.include_router(documents_router)
    app.include_router(providers_router)
    app.include_router(summaries_router)
    app.include_router(evidence_router)
    app.include_router(reports_router)
    app.include_router(ask_router)
    app.include_router(projects_router)
    app.include_router(archive_suggestions_router)

    return app


app = create_app()

if __name__ == "__main__":
    import uvicorn

    settings = get_settings()
    uvicorn.run(
        "research_pet.main:app",
        host=settings.backend_host,
        port=settings.backend_port,
        reload=settings.is_dev,
    )
