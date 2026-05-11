# Research Pet / 咕咕科研助手

Research Pet is currently in Phase 0: a Tauri + React desktop shell with a Python FastAPI sidecar, local user-data directory initialization, logging, and health/config checks.

## Quickstart: Windows PowerShell

Use Python 3.11 or newer. If multiple Python versions are installed, replace `python` with `py -3.11` or another explicit launcher.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt

cd apps\backend
..\..\.venv\Scripts\python.exe -m pytest tests -q
..\..\.venv\Scripts\python.exe -m uvicorn research_pet.main:app --host 127.0.0.1 --port 18080
```

In another PowerShell window:

```powershell
cd apps\desktop
npm install
npm run test -- --run
npm run build --if-present
npm run dev
```

The Vite dev server runs on `http://localhost:1420` and proxies `/api` to the backend on `http://127.0.0.1:18080`.

## Quickstart: Unix Shells

```bash
python -m venv .venv
./.venv/bin/python -m pip install --upgrade pip
./.venv/bin/python -m pip install -r requirements.txt
./.venv/bin/python -m pip install -r requirements-dev.txt

cd apps/backend
../../.venv/bin/python -m pytest tests -q
../../.venv/bin/python -m uvicorn research_pet.main:app --host 127.0.0.1 --port 18080
```

In another shell:

```bash
cd apps/desktop
npm install
npm run test -- --run
npm run build --if-present
npm run dev
```

## Current Smoke Commands

Backend:

```powershell
cd apps\backend
..\..\.venv\Scripts\python.exe -m pytest tests -q
```

Frontend:

```powershell
cd apps\desktop
npm run test -- --run
npm run build --if-present
```

## Release Sidecar Build

Windows release builds must package the backend as a PyInstaller sidecar before Tauri bundles the app.

```powershell
py -3.11 -m pip install -r requirements-dev.txt
cd apps\desktop
npm run build:backend
npm run tauri build
```

Actual Phase 0 Tauri paths:

```text
Tauri directory: apps/desktop/src-tauri
Tauri config: apps/desktop/src-tauri/tauri.conf.json
Release exe: apps/desktop/src-tauri/target/release/research-pet.exe
Sidecar externalBin source: apps/desktop/src-tauri/binaries/research-pet-backend-x86_64-pc-windows-msvc.exe
Direct release smoke sidecar copy: apps/desktop/src-tauri/target/release/binaries/research-pet-backend.exe
```

Release smoke:

```powershell
Get-NetTCPConnection -LocalPort 1420 -State Listen -ErrorAction SilentlyContinue
Get-NetTCPConnection -LocalPort 18080 -State Listen -ErrorAction SilentlyContinue
.\apps\desktop\src-tauri\target\release\research-pet.exe
Invoke-RestMethod http://127.0.0.1:18080/api/health/live
Invoke-RestMethod http://127.0.0.1:18080/api/health/ready
Invoke-RestMethod http://127.0.0.1:18080/api/config/status
```

## Current Limitations

- Tauri release sidecar auto-start is wired in Rust, but full release smoke requires a PyInstaller-built sidecar executable.
- Packaging smoke is limited to Rust/Tauri compilation checks already documented in `PROJECT_MAP.md`; full installer validation remains pending.
- PDF import, provider configuration, LLM calls, Evidence Layer, and project archive features are future phases.
- `apps/backend/research_pet.egg-info/` is currently tracked generated metadata and should be removed in a cleanup pass with explicit review.
