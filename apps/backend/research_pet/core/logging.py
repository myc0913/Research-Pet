"""Logging configuration.

Logs are written to the configured log directory.
Secrets must never be logged — the redact function strips known secret patterns.
"""

from __future__ import annotations

import logging
import re
from pathlib import Path

SECRET_PATTERNS = [
    re.compile(r"(api_key|apikey|api-key|secret|token|password)\s*[:=]\s*[^\s,;]+", re.IGNORECASE),
    re.compile(r"sk-[a-zA-Z0-9_\-]{20,}"),
    re.compile(r"Bearer\s+[a-zA-Z0-9_\-\.]{20,}"),
]


def redact_secrets(message: str) -> str:
    """Replace known secret patterns with [REDACTED]."""
    for pattern in SECRET_PATTERNS:
        message = pattern.sub("[REDACTED]", message)
    return message


class SecretRedactingFilter(logging.Filter):
    """Logging filter that redacts secrets from log records."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.msg = redact_secrets(str(record.msg))
        if record.args:
            record.args = tuple(redact_secrets(str(a)) for a in record.args)
        return True


def setup_logging(log_dir: str, level: str = "INFO") -> logging.Logger:
    """Configure root logger with file and console handlers.

    Returns the 'research_pet' logger.
    """
    log_path = Path(log_dir)
    log_path.mkdir(parents=True, exist_ok=True)

    logger = logging.getLogger("research_pet")
    logger.setLevel(getattr(logging, level.upper(), logging.INFO))

    if not logger.handlers:
        file_handler = logging.FileHandler(log_path / "research_pet.log", encoding="utf-8")
        file_handler.setLevel(logging.DEBUG)
        file_handler.addFilter(SecretRedactingFilter())
        file_formatter = logging.Formatter(
            "%(asctime)s [%(levelname)s] %(name)s:%(filename)s:%(lineno)d %(message)s"
        )
        file_handler.setFormatter(file_formatter)
        logger.addHandler(file_handler)

        console_handler = logging.StreamHandler()
        console_handler.setLevel(logging.WARNING)
        console_handler.addFilter(SecretRedactingFilter())
        console_formatter = logging.Formatter("[%(levelname)s] %(message)s")
        console_handler.setFormatter(console_formatter)
        logger.addHandler(console_handler)

    return logger
