"""Read-only release safety preflight for Research Pet.

Run from the repository root:

    py -3.11 scripts\release_preflight.py

The script reports release hazards and never deletes or modifies files.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable


ROOT = Path(__file__).resolve().parents[1]

TEXT_SUFFIXES = {
    ".css",
    ".html",
    ".js",
    ".json",
    ".md",
    ".ps1",
    ".py",
    ".rs",
    ".sh",
    ".toml",
    ".ts",
    ".tsx",
    ".txt",
    ".yaml",
    ".yml",
}

SKIP_DIRS = {
    ".git",
    ".idea",
    ".venv",
    "__pycache__",
    ".pytest_cache",
    ".pytest-tmp",
    ".ruff_cache",
    ".mypy_cache",
    "node_modules",
    "target",
    "dist",
    "tmp",
    "codex-target-check",
}

GENERATED_ROOTS = [
    Path("build"),
    Path("apps/backend/tmp"),
    Path("apps/desktop/dist"),
    Path("apps/desktop/src-tauri/target"),
    Path("apps/desktop/src-tauri/tmp"),
]

PACKAGE_RESOURCE_ROOTS = [
    Path("apps/desktop/src-tauri/resources"),
    Path("apps/desktop/src-tauri/binaries"),
    Path("apps/desktop/src-tauri/icons"),
    Path("apps/desktop/src-tauri/target/release"),
    Path("apps/desktop/src-tauri/target/release/bundle"),
    Path("dist"),
    Path("release"),
    Path("package"),
]

SECRET_CONFIG_NAMES = {
    ".env",
    ".env.local",
    "app.local.yaml",
}

LOCAL_CONFIG_PATTERNS = [
    re.compile(r"^config\.local\..+", re.IGNORECASE),
    re.compile(r"^\.env\..+", re.IGNORECASE),
]

API_KEY_ASSIGNMENT = re.compile(
    r"\b(OPENAI_API_KEY|DEEPSEEK_API_KEY|LONGCAT_API_KEY|CUSTOM_API_KEY)\b\s*[:=]\s*[\"']?([^\"'\s#]+)",
    re.IGNORECASE,
)
GENERIC_KEY_PATTERNS = [
    re.compile(r"sk-[A-Za-z0-9_-]{20,}"),
    re.compile(r"Bearer\s+[A-Za-z0-9_.-]{20,}", re.IGNORECASE),
]
LOCAL_PATH_PATTERNS = [
    re.compile(r"\b[A-Za-z]:\\Users\\[^\\\s\"'<>|]+", re.IGNORECASE),
    re.compile(r"\b[A-Za-z]:\\gugu(?:\\[^\s\"'<>|]+)?", re.IGNORECASE),
]

DATA_DIR_PARTS = {
    ("data", "raw"),
    ("data", "parsed"),
    ("data", "chunks"),
    ("data", "reports"),
    ("data", "sqlite"),
    ("data", "logs"),
    ("data", "reading_skills"),
    ("data", "chroma"),
    ("raw", "documents"),
    ("parsed",),
    ("chunks",),
    ("reports",),
    ("sqlite",),
    ("logs",),
    ("reading_skills",),
    ("chroma",),
}

RUNTIME_SUFFIXES = {".sqlite", ".sqlite3", ".db", ".log"}
LARGE_ARTIFACT_BYTES = 25 * 1024 * 1024
ALLOWED_PDF_PREFIX = Path("apps/backend/tests/fixtures")
ALLOWED_SIDECAR_RE = re.compile(r"^research-pet-backend-[A-Za-z0-9_.-]+\.exe$")


@dataclass
class Finding:
    severity: str
    path: Path
    message: str

    def format(self) -> str:
        return f"{self.severity}: {rel(self.path)} - {self.message}"


def rel(path: Path) -> str:
    try:
        return str(path.resolve().relative_to(ROOT)).replace("\\", "/")
    except Exception:
        return str(path).replace("\\", "/")


def is_placeholder(value: str) -> bool:
    cleaned = value.strip().strip("\"'").strip()
    if not cleaned:
        return True
    lowered = cleaned.lower()
    placeholder_tokens = [
        "placeholder",
        "example",
        "test",
        "dummy",
        "redacted",
        "changeme",
        "secret",
        "your",
        "none",
        "null",
        "todo",
        "xxx",
    ]
    if lowered in {"-", "...", "sk-...", "<key>", "<api_key>", "${api_key}"}:
        return True
    if any(token in lowered for token in placeholder_tokens):
        return True
    if re.fullmatch(r"<[^>]+>|\$\{[^}]+\}", cleaned):
        return True
    if set(cleaned) <= {"x", "X", "*", ".", "-", "_"}:
        return True
    return False


def iter_files(root: Path, include_generated: bool = False) -> Iterable[Path]:
    for current, dirnames, filenames in os.walk(root):
        current_path = Path(current)
        rel_parts = current_path.relative_to(root).parts if current_path != root else ()
        filtered = []
        for dirname in dirnames:
            if dirname in SKIP_DIRS:
                continue
            if not include_generated and rel_parts + (dirname,) in {tuple(p.parts) for p in GENERATED_ROOTS}:
                continue
            filtered.append(dirname)
        dirnames[:] = filtered
        for filename in filenames:
            yield current_path / filename


def safe_read_text(path: Path) -> str | None:
    if path.suffix.lower() not in TEXT_SUFFIXES and path.name not in SECRET_CONFIG_NAMES:
        return None
    try:
        if path.stat().st_size > 5 * 1024 * 1024:
            return None
        return path.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return None


def path_has_data_parts(path: Path) -> bool:
    parts = tuple(part.lower() for part in path.parts)
    for pattern in DATA_DIR_PARTS:
        if len(pattern) == 1 and pattern[0] in parts:
            return True
        for index in range(0, len(parts) - len(pattern) + 1):
            if parts[index : index + len(pattern)] == pattern:
                return True
    return False


def is_allowed_test_pdf(path: Path) -> bool:
    try:
        path.relative_to(ROOT / ALLOWED_PDF_PREFIX)
        return True
    except ValueError:
        return False


def check_secret_file_names(findings: list[Finding]) -> None:
    for path in iter_files(ROOT):
        name = path.name
        if name in {".env.example", ".env.template"}:
            continue
        if name in SECRET_CONFIG_NAMES or any(pattern.match(name) for pattern in LOCAL_CONFIG_PATTERNS):
            findings.append(Finding("FAIL", path, "local secret/config file must not be packaged"))


def check_text_content(findings: list[Finding]) -> None:
    repo_literal = str(ROOT)
    for path in iter_files(ROOT):
        text = safe_read_text(path)
        if text is None:
            continue

        for match in API_KEY_ASSIGNMENT.finditer(text):
            key_name, value = match.group(1), match.group(2)
            if not is_placeholder(value):
                findings.append(Finding("FAIL", path, f"{key_name} appears to have a non-placeholder value"))

        for pattern in GENERIC_KEY_PATTERNS:
            for match in pattern.finditer(text):
                if not is_placeholder(match.group(0)):
                    findings.append(Finding("FAIL", path, "key-like token found in text/log content"))
                    break

        if repo_literal and repo_literal in text:
            findings.append(Finding("FAIL", path, "contains this machine's absolute repo path"))

        for pattern in LOCAL_PATH_PATTERNS:
            if pattern.search(text):
                findings.append(Finding("FAIL", path, "contains a local machine absolute path"))


def check_runtime_artifacts(findings: list[Finding], warnings: list[Finding]) -> None:
    for path in iter_files(ROOT):
        lower_suffix = path.suffix.lower()
        if lower_suffix == ".pdf" and not is_allowed_test_pdf(path):
            findings.append(Finding("FAIL", path, "PDF outside approved test fixtures"))
        if lower_suffix in RUNTIME_SUFFIXES:
            findings.append(Finding("FAIL", path, "runtime DB/log artifact must not be packaged"))
        try:
            size = path.stat().st_size
        except OSError:
            continue
        if size >= LARGE_ARTIFACT_BYTES:
            warnings.append(Finding("WARN", path, f"large artifact ({size // (1024 * 1024)} MB); verify it is intentional and ignored"))

    for root in GENERATED_ROOTS:
        abs_root = ROOT / root
        if abs_root.exists():
            warnings.append(Finding("WARN", abs_root, "generated build/runtime directory exists locally; do not include in source release"))


def check_known_data_dirs(findings: list[Finding]) -> None:
    candidates = [
        Path("data/raw"),
        Path("data/parsed"),
        Path("data/chunks"),
        Path("data/reports"),
        Path("data/sqlite"),
        Path("data/logs"),
        Path("data/reading_skills"),
        Path("data/chroma"),
        Path("ResearchPet"),
    ]
    for candidate in candidates:
        path = ROOT / candidate
        if path.exists():
            findings.append(Finding("FAIL", path, "local user/runtime data directory under repository root"))


def check_package_roots(findings: list[Finding], warnings: list[Finding]) -> None:
    for root in PACKAGE_RESOURCE_ROOTS:
        abs_root = ROOT / root
        if not abs_root.exists():
            continue
        for path in iter_files(abs_root, include_generated=True):
            lower_suffix = path.suffix.lower()
            if lower_suffix == ".pdf":
                findings.append(Finding("FAIL", path, "PDF found in package/resource path"))
            if lower_suffix in RUNTIME_SUFFIXES:
                findings.append(Finding("FAIL", path, "DB/log artifact found in package/resource path"))
            if path.name in SECRET_CONFIG_NAMES or any(pattern.match(path.name) for pattern in LOCAL_CONFIG_PATTERNS):
                if path.name in {".env.example", ".env.template"}:
                    continue
                findings.append(Finding("FAIL", path, "secret/config file found in package/resource path"))
            if path_has_data_parts(path.relative_to(abs_root)):
                findings.append(Finding("FAIL", path, "data/runtime directory found in package/resource path"))
            if lower_suffix == ".exe":
                if path.parent == ROOT / "apps/desktop/src-tauri/binaries" and ALLOWED_SIDECAR_RE.match(path.name):
                    warnings.append(Finding("WARN", path, "generated backend sidecar is present for local packaging; verify it remains ignored"))
                else:
                    warnings.append(Finding("WARN", path, "executable artifact present; verify it is not committed or redistributed unintentionally"))


def check_tauri_config(findings: list[Finding], warnings: list[Finding]) -> None:
    config_path = ROOT / "apps/desktop/src-tauri/tauri.conf.json"
    if not config_path.exists():
        findings.append(Finding("FAIL", config_path, "Tauri config missing"))
        return
    try:
        config = json.loads(config_path.read_text(encoding="utf-8"))
    except Exception as exc:
        findings.append(Finding("FAIL", config_path, f"Tauri config is not valid JSON: {exc}"))
        return

    bundle = config.get("bundle", {})
    resources = bundle.get("resources", [])
    external_bin = bundle.get("externalBin", [])

    if resources:
        for resource in resources:
            resource_path = Path(str(resource))
            if resource_path.is_absolute():
                findings.append(Finding("FAIL", config_path, f"bundle resource uses absolute path: {resource}"))
            if path_has_data_parts(resource_path):
                findings.append(Finding("FAIL", config_path, f"bundle resource points at data/runtime path: {resource}"))
            if resource_path.suffix.lower() == ".pdf":
                findings.append(Finding("FAIL", config_path, f"bundle resource includes PDF: {resource}"))
    else:
        warnings.append(Finding("WARN", config_path, "bundle.resources is empty; no local runtime data resources configured"))

    if "binaries/research-pet-backend" not in external_bin:
        findings.append(Finding("FAIL", config_path, "expected backend sidecar externalBin is missing"))


def check_git_tracked(findings: list[Finding]) -> None:
    try:
        result = subprocess.run(
            ["git", "ls-files"],
            cwd=ROOT,
            text=True,
            capture_output=True,
            check=True,
        )
    except Exception:
        return

    for line in result.stdout.splitlines():
        path = ROOT / line
        lower_suffix = path.suffix.lower()
        if path.name in {".env.example", ".env.template"}:
            continue
        if path.name in SECRET_CONFIG_NAMES or any(pattern.match(path.name) for pattern in LOCAL_CONFIG_PATTERNS):
            findings.append(Finding("FAIL", path, "secret/config file is tracked by git"))
        if lower_suffix == ".pdf" and not is_allowed_test_pdf(path):
            findings.append(Finding("FAIL", path, "tracked PDF outside approved test fixtures"))
        if lower_suffix in RUNTIME_SUFFIXES:
            findings.append(Finding("FAIL", path, "tracked runtime DB/log artifact"))


def main() -> int:
    findings: list[Finding] = []
    warnings: list[Finding] = []

    print("Research Pet release preflight")
    print(f"Repo: {ROOT}")

    check_secret_file_names(findings)
    check_text_content(findings)
    check_runtime_artifacts(findings, warnings)
    check_known_data_dirs(findings)
    check_package_roots(findings, warnings)
    check_tauri_config(findings, warnings)
    check_git_tracked(findings)

    for warning in warnings:
        print(warning.format())
    for finding in findings:
        print(finding.format())

    if findings:
        print(f"RESULT: FAIL ({len(findings)} failure(s), {len(warnings)} warning(s))")
        return 1

    print(f"RESULT: PASS (0 failures, {len(warnings)} warning(s))")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
