"""Central configuration module.

All runtime config keys must be registered in CONFIG_REGISTRY.md.
No other module may read os.environ directly.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from env/yaml with defaults."""

    model_config = {"env_prefix": "RP_", "extra": "ignore"}

    # Environment
    app_env: Literal["dev", "test", "prod"] = "dev"

    # Backend server
    backend_host: str = "127.0.0.1"
    backend_port: int = 18080

    # User data directory (defaults to ~/com.researchpet.app)
    app_data_dir: str = ""

    # Logging
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"

    @property
    def is_dev(self) -> bool:
        return self.app_env == "dev"

    @property
    def is_test(self) -> bool:
        return self.app_env == "test"


def _get_default_data_dir() -> str:
    """Return the default user data directory path without constructing derived paths.

    Must not be called outside this config module and the path resolver.
    """
    if sys.platform == "win32":
        base = Path(os.environ.get("APPDATA", Path.home() / "AppData" / "Roaming"))
    elif sys.platform == "darwin":
        base = Path.home() / "Library" / "Application Support"
    else:
        base = Path(os.environ.get("XDG_DATA_HOME", Path.home() / ".local" / "share"))
    # Must match the Tauri BUNDLEID (tauri.conf.json identifier) so the
    # NSIS uninstaller "delete app data" checkbox removes the correct directory.
    # On Windows this resolves to %APPDATA%/com.researchpet.app.
    return str(base / "com.researchpet.app")


_settings: Settings | None = None


def get_settings() -> Settings:
    """Return the cached Settings instance, creating it on first call."""
    global _settings
    if _settings is None:
        _settings = Settings()
        if not _settings.app_data_dir:
            _settings.app_data_dir = _get_default_data_dir()
    return _settings


def override_settings_for_test(**kwargs: object) -> None:
    """Override settings for test runs. Only valid in test mode."""
    global _settings
    s = get_settings()
    for k, v in kwargs.items():
        setattr(s, k, v)
    _settings = s
