# CHANGELOG_AGENT.md

> This file is a compressed memory log for Claude Code work. Update it after every task. Keep entries concise and factual.

## Entry Template

```md
## YYYY-MM-DD — Phase X / Task ID: Task name

### Goal
<What the task was supposed to accomplish.>

### Files Changed
- `path`: reason

### Design Decisions
- Decision: rationale

### Tests Run
- Command: result

### Not Run / Failed
- Command: reason and risk

### Known Risks
- Risk and mitigation

### PROJECT_MAP.md Update
- What changed in the map

### Next Suggested Task
- One concrete next step

### Do Not Repeat
- Any mistake, drift, or anti-pattern found
```

---

## 2026-05-10 — Documentation Bootstrap

### Goal
Create the initial Claude Code engineering-control document pack for Research Pet.

### Files Changed
- `PROJECT_BASELINE.md`: copied from the product and engineering baseline.
- `CLAUDE.md`: added Claude Code entry rules.
- `PROJECT_MAP.md`: added living code map template.
- `ROADMAP.md`: added phase queue and gate rules.
- `ARCHITECTURE.md`: added module boundaries and large-file guard.
- `CONFIG_REGISTRY.md`: added centralized config registry.
- `QUALITY_GATES.md`: added test and acceptance gates.
- `docs/contracts/*`: added API/data/LLM evidence contracts.
- `docs/prompts/*`: added long-run and review prompts.
- `.claude/skills/*`: added reusable Claude Code skill templates.

### Design Decisions
- Keep `PROJECT_BASELINE.md` as the product contract.
- Use `PROJECT_MAP.md` as the current implementation truth.
- Use `CONFIG_REGISTRY.md` to prevent scattered config.
- Use `ARCHITECTURE.md` to prevent large-file and mixed-responsibility drift.
- Use `QUALITY_GATES.md` to prevent unverified completion claims.

### Tests Run
- Not applicable: documentation bootstrap only.

### Known Risks
- The implementation repository may not match the planned paths yet.
- Initial commands in `QUALITY_GATES.md` may need adjustment after scaffolding.

### Next Suggested Task
Start Phase 0 Task P0-T1: initialize minimal repository skeleton.

### Do Not Repeat
Do not let Claude Code begin implementation without reading `PROJECT_MAP.md`, `ROADMAP.md`, `ARCHITECTURE.md`, `CONFIG_REGISTRY.md`, and `QUALITY_GATES.md`.

---

## 2026-05-10 — Phase 0 / P0-T1: Initialize repository skeleton

### Goal
Create the minimal Tauri + React + FastAPI skeleton with working dev loop.

### Files Changed
- `apps/backend/pyproject.toml`: Python project with FastAPI, pydantic-settings, pytest deps.
- `apps/backend/research_pet/main.py`: FastAPI app entry with CORS, lifespan, routers.
- `apps/backend/research_pet/core/config.py`: Settings via pydantic-settings (RP_ prefix).
- `apps/backend/research_pet/core/paths.py`: AppPaths resolver with readiness checks.
- `apps/backend/research_pet/core/logging.py`: Secret redaction filter + file/console handlers.
- `apps/backend/research_pet/api/health.py`: GET /api/health/live and /ready endpoints.
- `apps/backend/research_pet/api/config.py`: GET /api/config/status (redacted) endpoint.
- `apps/desktop/package.json`: Vite + React + Tauri deps, scripts.
- `apps/desktop/tsconfig.json`: Strict TypeScript config.
- `apps/desktop/vite.config.ts`: Vite with React plugin, /api proxy to backend.
- `apps/desktop/index.html`: Minimal HTML entry.
- `apps/desktop/src/main.tsx`: React bootstrap.
- `apps/desktop/src/App.tsx`: Route composition (HomePetPage).
- `apps/desktop/src/App.css`: Global dark theme styles.
- `apps/desktop/src/api/client.ts`: Typed API client (HealthLive, HealthReady, ConfigStatus).
- `apps/desktop/src/config/api.ts`, `app.ts`: Frontend config constants.
- `apps/desktop/src/pages/HomePetPage.tsx`: Home page with backend status polling.
- `apps/desktop/src/components/PetPlaceholder.tsx`: Penguin emoji placeholder component.
- `apps/desktop/src/features/pet/PetState.ts`: Pet mood/state derivation from backend status.
- `apps/desktop/src-tauri/Cargo.toml`: Tauri 2 Rust deps.
- `apps/desktop/src-tauri/tauri.conf.json`: Tauri app config (dev URL, window, CSP).
- `apps/desktop/src-tauri/src/main.rs`, `lib.rs`: Tauri 2 entry with shell plugin.
- `apps/desktop/src-tauri/src/commands.rs`: get_backend_status, get_data_dir commands.
- `apps/desktop/src-tauri/src/sidecar.rs`: Reserved for future sidecar manager.

### Design Decisions
- Python backend uses pydantic-settings with `RP_` env prefix per CONFIG_REGISTRY.md.
- Path resolver centralizes all data directory construction; no hardcoded paths elsewhere.
- Logging includes secret redaction filter with regex patterns for API keys and tokens.
- Frontend uses single ApiClient class rather than scattered fetch calls.
- Vite dev server proxies `/api` to `http://127.0.0.1:18080` — no hardcoded backend URLs in frontend.
- Tauri sidecar manager deferred to later Phase 0 subtask; dev mode uses manual backend start.
- Pet state logic in separate `features/pet/` module per ARCHITECTURE.md frontend layer rules.

### Tests Run
- Backend health/config smoke: all 3 endpoints return expected JSON (live=ok, ready=ready, config=redacted).
- TypeScript: `npx tsc --noEmit` — clean, zero errors.
- Vite build: `npx vite build` — successful production build.
- Backend config load: `RP_APP_ENV=test` — correct defaults and override behavior.

### Known Risks
- No automated pytest or vitest test files written yet (P0-T5 will add tests).
- Tauri `npm run tauri dev` not yet tested (Rust compilation may have issues on first run).
- PyInstaller packaging not validated.

### Next Suggested Task
P0-T3: Implement React home pet shell (enhance frontend UI with proper pet display).

---

## 2026-05-10 — Phase 0 / P0-T2: Implement backend health/config skeleton

### Goal
Implement FastAPI health and config endpoints with config, paths, and logging infrastructure.

### Notes
This task was completed together with P0-T1 since the skeleton naturally includes the health/config endpoints. All P0-T2 deliverables verified via smoke test.

### Tests Run
- GET /api/health/live → `{"status":"ok"}` ✓
- GET /api/health/ready → `{"status":"ready","checks":{"data_dir":true,"log_dir":true}}` ✓
- GET /api/config/status → redacted config with no secrets ✓
- Data directory auto-created on first access ✓

### Known Risks
- Same as P0-T1; automated tests will be added in P0-T5.

---

## 2026-05-10 — Phase 0 / P0-T3: Implement React home pet shell

### Goal
Create the React home page with penguin placeholder pet and backend status display.

### Notes
This task was largely implemented during P0-T1 since the skeleton includes the home page structure. End-to-end verification confirmed frontend-backend API flow works.

### Files Changed
- `apps/desktop/src/pages/HomePetPage.tsx`: polls /api/health/live and /ready, displays pet-friendly status.
- `apps/desktop/src/components/PetPlaceholder.tsx`: penguin emoji with state-based styling (idle/loading/happy/error).
- `apps/desktop/src/features/pet/PetState.ts`: maps backend status to pet mood/message.
- `apps/desktop/src/api/client.ts`: typed API client with HealthLive/HealthReady/ConfigStatus methods.

### Tests Run
- End-to-end: backend + frontend API flow verified via curl.
- `npx tsc --noEmit`: clean.
- `npx vite build`: successful.

### Known Risks
- Frontend UI not tested with actual Vite dev server + backend proxy (only direct API calls verified).
- Pet uses emoji placeholder; real animations deferred to Phase 5.

---

## 2026-05-10 — Phase 0 / P0-T4: Implement Tauri sidecar dev loop

### Goal
Verify Tauri shell compiles, commands work, and dev mode workaround is documented.

### Files Changed
- `apps/desktop/src-tauri/src/commands.rs`: get_backend_status, get_data_dir commands.
- `apps/desktop/src-tauri/src/sidecar.rs`: dev mode documentation, reserved for future sidecar manager.
- `apps/desktop/src-tauri/icons/*.png,*.ico`: placeholder icon files generated.

### Design Decisions
- Sidecar auto-start deferred; Phase 0 uses manual backend start + Vite proxy.
- Tauri commands check backend liveness via TCP port connect.
- Windows, macOS, Linux data directory resolution consistent with Python backend.

### Tests Run
- `cargo check`: Tauri compilation successful.
- Tauri commands compiled and linked correctly.

### Known Risks
- `npm run tauri dev` not yet end-to-end tested (requires full Rust compilation + window launch).
- PyInstaller bundling not validated.

---

## 2026-05-10 — Phase 0 / P0-T5: Add tests and smoke scripts

### Goal
Add backend pytest tests, frontend vitest tests, and smoke scripts.

### Files Changed
- `apps/backend/tests/test_health.py`: 3 tests (live ok, ready with dir creation, idempotent).
- `apps/backend/tests/test_config.py`: 4 tests (redacted config, no secrets, defaults, override).
- `apps/desktop/src/api/client.test.ts`: 2 tests (instantiation, method existence).
- `apps/desktop/src/features/pet/PetState.test.ts`: 3 tests (error, not-ready, happy states).
- `apps/desktop/vitest.config.ts`: vitest configuration with jsdom.
- `scripts/smoke_backend.sh`: automated backend smoke script.
- `scripts/smoke_frontend.sh`: automated frontend smoke script.

### Tests Run
- Backend: `python -m pytest tests/test_health.py tests/test_config.py -v` — 7 passed.
- Frontend: `npx vitest --run` — 5 passed (2 files, 5 tests).
- Total: 12/12 tests passing.

### Known Risks
- No component-level React tests (only pure logic and API client tests).
- Smoke scripts not tested on macOS/Linux.

---

## 2026-05-10 — Phase 0 / Codex Review: Dependency and Reproducibility Pass

### Goal
Review Claude Code's Phase 0 implementation for structure, dependency reproducibility, smoke-testability, packaging risk, local artifact leaks, and documentation accuracy.

### Files Changed
- `requirements.txt`: added minimal backend runtime install set.
- `requirements-dev.txt`: added backend test/dev install set.
- `apps/backend/pyproject.toml`: aligned dependencies with actual Phase 0 imports and tests.
- `apps/backend/research_pet.egg-info/*`: kept tracked generated metadata consistent with pyproject, pending removal in a later cleanup.
- `.gitignore`: ignored local caches, temp files, egg-info, logs, databases, PDFs, env files, build output, and user data.
- `README.md`: added Windows PowerShell and Unix quickstart/smoke commands.
- `PROJECT_MAP.md`: recorded review findings, commands, results, blockers, and limitations.
- `apps/desktop/src/pages/HomePetPage.tsx`: removed raw error detail from the default user-facing UI.

### Design Decisions
- Keep runtime dependencies conservative: no PDF, LLM, OCR, vector DB, LangChain, ChromaDB, or provider packages in Phase 0.
- Use plain `uvicorn` instead of `uvicorn[standard]` because the app does not need optional native extras for the current sidecar smoke path.
- Remove unused `PyYAML` and `pytest-asyncio` until code or tests require them.
- Do not delete tracked `research_pet.egg-info/` in this pass; document it as generated metadata that should be removed with explicit review.
- Keep backend-unavailable UI friendly by default; raw diagnostics need a separate hidden/debug surface.

### Tests Run
- Command: `py -3.11 -m pip install --dry-run -r requirements.txt` — passed.
- Command: `py -3.11 -m pip install --dry-run -r requirements-dev.txt` — passed.
- Command: `py -3.11 -m pytest tests -q -p no:cacheprovider` from `apps/backend` — passed, 7/7.
- Command: backend TestClient smoke with `RP_APP_DATA_DIR=apps/backend/tmp/health-smoke` — passed.
- Command: `npm ls --depth=0` from `apps/desktop` — passed.
- Command: `npx tsc --noEmit` from `apps/desktop` — passed.

### Not Run / Failed
- Command: `.\.venv\Scripts\python.exe -m pip install -r requirements.txt` — failed because package-index access is blocked; escalation review timed out twice.
- Command: `npm run test -- --run` — failed because Node child_process cannot spawn esbuild in this sandbox (`EPERM`); escalation review timed out twice.
- Command: `npm run build --if-present` — failed at Vite config loading for the same esbuild `EPERM`; TypeScript had already passed.
- Command: `cargo check` — failed because sandbox denied writing Rust build metadata under `src-tauri/target`; escalation review timed out twice.

### Known Risks
- Frontend Vitest/Vite and Tauri compile smoke need rerun outside the current sandbox.
- Root `.venv` is not a verified clean install because package-index access was unavailable.
- `apps/backend/research_pet.egg-info/` remains tracked generated metadata.
- Tauri commands still hardcode backend port/path logic as already documented in the Phase 0 review.

### PROJECT_MAP.md Update
- Added dependency files, review command results, known blockers, and next cleanup risks.

### Next Suggested Task
Remove tracked `apps/backend/research_pet.egg-info/` with explicit approval, then rerun backend install, frontend Vitest/Vite build, and `cargo check` in an unrestricted local environment.

### Do Not Repeat
Do not add optional native dependency extras or future-phase libraries until code imports or tests require them.

---

## 2026-05-10 — Phase 0 / Release Sidecar Startup Patch

### Goal
Fix the release smoke blocker where `target/release/research-pet.exe` opened the frontend but did not start the FastAPI backend automatically.

### Files Changed
- `apps/desktop/src-tauri/tauri.conf.json`: added `bundle.externalBin` and wired release build to run the backend sidecar build script.
- `apps/desktop/src-tauri/src/sidecar.rs`: implemented minimal backend sidecar lifecycle with start, port check, close stop, and drop cleanup.
- `apps/desktop/src-tauri/src/lib.rs`: starts backend during Tauri setup and stops it on close.
- `apps/backend/research_pet/sidecar.py`: added PyInstaller-safe backend entrypoint with reload disabled.
- `scripts/build_backend_sidecar.ps1`: added Windows build script for the PyInstaller sidecar and Tauri/direct-release copies.
- `apps/desktop/package.json`: added `build:backend` script.
- `requirements-dev.txt` and backend metadata: added `pyinstaller>=6` as packaging/dev dependency.
- `README.md` and `PROJECT_MAP.md`: recorded actual Tauri/release paths and smoke commands/results.

### Design Decisions
- Use Tauri `externalBin` with source path `binaries/research-pet-backend`, matching Tauri's target-triple suffix convention.
- Generate `research-pet-backend-x86_64-pc-windows-msvc.exe` for Tauri bundling and `target/release/binaries/research-pet-backend.exe` for direct release exe smoke.
- Set packaged backend env to `RP_APP_ENV=prod`, `RP_BACKEND_HOST=127.0.0.1`, and `RP_BACKEND_PORT=18080`.
- Skip sidecar spawn if port 18080 is already listening to avoid dev/backend conflicts.

### Tests Run
- Command: recursive discovery for `src-tauri`, Tauri config, and `target/release/*.exe` — passed; actual paths recorded.
- Command: `Get-NetTCPConnection` for ports `1420` and `18080` — passed; no listeners returned.
- Command: `py -3.11 -c "from research_pet.sidecar import main; print(main.__name__)"` — passed.
- Command: `py -3.11 -m pytest tests -q -p no:cacheprovider` from `apps/backend` — passed, 7/7.
- Command: `npx tsc --noEmit` from `apps/desktop` — passed.

### Not Run / Failed
- Command: `py -3.11 -m PyInstaller --version` — failed; PyInstaller is not installed.
- Command: `py -3.11 -m pip install pyinstaller>=6` — failed because package index is unavailable; escalation review timed out twice.
- Command: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\build_backend_sidecar.ps1` — failed because PyInstaller is missing.
- Command: `cargo check` — failed because Tauri now correctly requires the generated externalBin source before compiling.
- Release exe direct smoke — not run after patch because no backend sidecar executable could be generated.

### Known Risks
- Rust lifecycle code could not be fully compiled in this environment after `externalBin` wiring because the sidecar binary is missing.
- The final acceptance gate remains open until PyInstaller is installed, sidecar is generated, Tauri release is rebuilt, and direct exe health/close/port-release smoke passes.
- Existing frontend health check still runs once on mount; a slow PyInstaller onefile startup may require a later polling/retry UI improvement.

### PROJECT_MAP.md Update
- Recorded actual Tauri path, config path, release exe path, target triple, externalBin details, commands, results, and remaining release-smoke blocker.

### Next Suggested Task
Install packaging dependencies with `py -3.11 -m pip install -r requirements-dev.txt`, run `npm run build:backend`, then `npm run tauri build`, launch `apps/desktop/src-tauri/target/release/research-pet.exe`, verify health endpoints, close the app, and confirm port 18080 is released.

### Do Not Repeat
Do not run root-level `src-tauri` commands; this repo's actual Tauri directory is `apps/desktop/src-tauri`.

---

## 2026-05-11 — Phase 1 / PDF Import, Parse, and Document Library

### Goal
Implement the smallest reliable Phase 1 loop: PDF import → PyMuPDF parse → page-aware chunks → document library UI.

### Files Changed
- `requirements.txt`: added PyMuPDF>=1.25, python-multipart>=0.0.20.
- `apps/backend/pyproject.toml`: added PyMuPDF>=1.25, python-multipart>=0.0.20.
- `apps/backend/research_pet/core/paths.py`: added raw_documents_dir, parsed_dir, chunks_dir derived paths; updated ensure_directories and check_readiness.
- `apps/backend/research_pet/schemas/__init__.py`: new module.
- `apps/backend/research_pet/schemas/document.py`: Document, DocumentVersion, Chunk, DocumentDetail Pydantic schemas.
- `apps/backend/research_pet/repositories/__init__.py`: new module.
- `apps/backend/research_pet/repositories/document_repo.py`: JSON file persistence for documents/versions/chunks under `<data_dir>/documents/`.
- `apps/backend/research_pet/services/__init__.py`: new module.
- `apps/backend/research_pet/services/document_service.py`: import_pdf (validate, checksum, copy file, create records), parse_document (PyMuPDF text extraction, chunk generation), list/detail/delete operations.
- `apps/backend/research_pet/api/documents.py`: 6 endpoints (import, import-and-parse, list, detail, parse, delete).
- `apps/backend/research_pet/main.py`: registered documents router.
- `apps/backend/tests/test_documents.py`: 17 tests covering import, parse, checksum, chunks, errors, list, detail, delete.
- `apps/backend/tests/fixtures/sample.pdf`: 2-page test PDF fixture generated with PyMuPDF.
- `apps/backend/tests/fixtures/corrupt.pdf`: invalid PDF test fixture.
- `apps/desktop/src/api/client.ts`: added DocumentListItem, DocumentImportResponse, DocumentDetailResponse, ParseResponse, DeleteResponse types and 5 new methods (listDocuments, getDocument, importAndParse, parseDocument, deleteDocument).
- `apps/desktop/src/api/client.test.ts`: added 2 tests for document API methods and URL construction.
- `apps/desktop/src/pages/DocumentLibraryPage.tsx`: document list with file picker import, status badges, delete, empty/error/loading states.
- `apps/desktop/src/pages/DocumentDetailPage.tsx`: document detail with metadata, checksum (collapsed), text preview.
- `apps/desktop/src/pages/HomePetPage.tsx`: added "进入文档库" button (visible when backend is ready), onEnterLibrary prop.
- `apps/desktop/src/App.tsx`: added simple state-based routing between home, library, and detail pages.

### Design Decisions
- JSON file persistence under `<data_dir>/documents/<doc_id>/` instead of SQLite — simple, inspectable, easy to migrate later.
- Raw PDFs stored at `<data_dir>/raw/documents/<doc_id>/<version_id>/<filename>.pdf` — outside repo, inside user data dir.
- One chunk per non-empty page (page_start=page_end=page_number) — simple strategy, keeps page references for Phase 3 Evidence Layer.
- Token estimate: `len(text) // 4` — rough but adequate for Phase 1.
- Combined `/import-and-parse` endpoint for convenience; separate `/import` and `/{id}/parse` also available.
- Frontend uses simple state-based page routing (no react-router) to minimize dependencies.
- Error messages are user-friendly Chinese text; technical error codes in response for developer inspection.
- PyMuPDF attribute `needs_pass` (not `is_needs_pass`) in v1.27.x.

### Tests Run
- Command: `cd apps/backend && pytest tests -q -p no:cacheprovider` — 24/24 passed.
- Command: `cd apps/desktop && npx tsc --noEmit` — clean, zero errors.
- Command: `cd apps/desktop && npm run test -- --run` — 10/10 passed.

### Not Run / Failed
- Manual smoke (import PDF via UI, verify list/detail, close/reopen) — not run; requires GUI and backend startup.
- Release build smoke (Tauri + sidecar) — not run; requires PyInstaller.
- Vite build (`npm run build`) — not run in this environment; historically blocked by esbuild EPERM.

### Known Risks
- JSON persistence will need migration to SQLite when document count grows beyond ~100.
- Chunk strategy (one per page) may be too coarse for long papers; refine in Phase 3 when Evidence Layer needs finer granularity.
- No duplicate detection (same PDF imported twice creates two documents).
- No search/filter implementation beyond the list endpoint.
- Scrollable text-preview area may be large; server-side pagination not yet needed.

### PROJECT_MAP.md Update
- Updated current phase to Phase 1, status, risk level, module maps, API surface, data flow, known limitations, and update log.

### Next Suggested Task
Run manual Phase 1 smoke: start backend, start frontend dev server, import a real PDF, verify list/detail pages, confirm raw file storage location, close app, verify no residual processes.

### Do Not Repeat
Do not use `is_needs_pass` (PyMuPDF v1.25+ attribute is `needs_pass`).

---

## 2026-05-11 — Phase 1 / Closeout Review and Risk Documentation

### Goal
Mark Phase 1 as accepted after manual smoke validation and document known non-blocking parser/chunking risks.

### Files Changed
- `PROJECT_MAP.md`: recorded Phase 1 manual acceptance PASS, known parser/chunking risks, and Phase 2 recommendation.
- `ROADMAP.md`: recorded the Phase 1 exit gate result and updated the current phase context to Phase 2 Provider + Quick Summary.
- `CHANGELOG_AGENT.md`: added this closeout entry.

### Design Decisions
- Kept the change documentation-only; no `document_service`, chunking, OCR, table extraction, image extraction, embedding, LLM, or reading pipeline changes.
- Treated page-level chunking and missing table/figure/layout extraction as non-blocking because Phase 1 baseline requires PyMuPDF text extraction and chunk generation only.
- Deferred adaptive chunking diagnostics and token/section-aware chunking consideration until Phase 2/3 planning, before the Evidence Layer depends on chunk quality.

### Tests Run
- Command: manual Phase 1 smoke validation
  Result: PASS
  Notes: PDF import/parse, document save/delete, backend restart persistence, and extracted text preview were accepted.

### Not Run / Failed
- Command: automated backend/frontend tests
  Result: not run
  Notes: Documentation-only closeout; prior Phase 1 implementation entry records backend 24/24, frontend 10/10, and TypeScript clean.

### Known Risks
- Current chunking is page-aware/page-level and may need adaptive refinement for Phase 2/3.
- Table/figure/layout-aware extraction is not implemented.
- These are non-blocking for Phase 1 because complex OCR and a self-developed element parser are explicitly out of scope.

### PROJECT_MAP.md Update
- Updated current status to Phase 1 accepted / Phase 2 not started.
- Added manual acceptance summary, PASS verdict, non-blocking parser/chunking risks, and the Phase 2 recommendation.

### Next Suggested Task
Start Phase 2 Provider + Quick Summary with provider configuration, secure key strategy, provider connection test, LiteLLM adapter, and schema-validated QuickSummary.

### Do Not Repeat
Do not expand Phase 2 into OCR, layout parsing, embeddings, Evidence Layer, Ask This Paper, or autonomous-agent workflow work.
