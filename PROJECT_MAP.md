# PROJECT_MAP.md

> This is the living code map for Research Pet. It must describe the current repository truth, not future plans.
> Update this file after every Claude Code task.

## 0. Current Status

| Field | Value |
|---|---|
| Current Phase | Phase 0 — Desktop shell and local runtime loop |
| Current Milestone | Phase 0 exit gate review |
| Last Updated | 2026-05-10 |
| Last Task | P0-T6 — Phase 0 review and map update |
| Current Risk Level | Low: all tasks complete, 12/12 tests pass, Tauri compiles |

## 1. Product Boundary Snapshot

Research Pet is a desktop paper-reading assistant with a pet-style UI. MVP focus:

```text
PDF import
→ parsing
→ reading report
→ evidence tracking
→ ask-this-paper
→ project archive
```

Not in MVP:

```text
MCP plugin market
knowledge graph
global multi-paper RAG
related-work writing assistant
complex Agent scheduler
skill auto-loop
cloud collaboration
```

## 2. Repository Layout

Update this section after scaffolding.

```text
<repo-root>/
├── apps/
│   ├── desktop/                     # Tauri + React app
│   │   ├── src/
│   │   │   ├── main.tsx             # React entry
│   │   │   ├── App.tsx              # route composition
│   │   │   ├── App.css              # global styles
│   │   │   ├── api/client.ts        # typed backend API client
│   │   │   ├── config/api.ts        # frontend API base URL config
│   │   │   ├── config/app.ts        # app display constants
│   │   │   ├── pages/HomePetPage.tsx # home page with pet + backend status
│   │   │   ├── components/PetPlaceholder.tsx # penguin placeholder
│   │   │   └── features/pet/PetState.ts # pet mood/state logic
│   │   ├── src-tauri/
│   │   │   ├── Cargo.toml           # Tauri Rust deps
│   │   │   ├── tauri.conf.json      # Tauri app/bundle config
│   │   │   ├── build.rs
│   │   │   └── src/
│   │   │       ├── main.rs          # Rust entry
│   │   │       ├── lib.rs           # Tauri builder + plugins
│   │   │       ├── commands.rs      # get_backend_status, get_data_dir
│   │   │       └── sidecar.rs       # reserved for future sidecar manager
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── vite.config.ts
│   │   └── index.html
│   └── backend/                     # Python FastAPI sidecar
│       ├── pyproject.toml
│       ├── research_pet/
│       │   ├── __init__.py
│       │   ├── main.py              # FastAPI app + lifespan + uvicorn entry
│       │   ├── core/
│       │   │   ├── __init__.py
│       │   │   ├── config.py        # Settings (pydantic-settings, RP_ prefix)
│       │   │   ├── paths.py         # AppPaths resolver + readiness check
│       │   │   └── logging.py       # secret redaction filter + file/console
│       │   └── api/
│       │       ├── __init__.py
│       │       ├── health.py        # GET /api/health/live, /ready
│       │       └── config.py        # GET /api/config/status
│       └── tests/
│           └── __init__.py
├── docs/
├── .claude/
├── CLAUDE.md
├── PROJECT_BASELINE.md
├── PROJECT_MAP.md
├── ROADMAP.md
├── ARCHITECTURE.md
├── CONFIG_REGISTRY.md
├── QUALITY_GATES.md
└── CHANGELOG_AGENT.md
```

## 3. Backend Module Map

| Module | Path | Responsibility | Must Not Do | Status |
|---|---|---|---|---|
| app entry | `apps/backend/research_pet/main.py` | create FastAPI app, include routers | business logic | done |
| config | `apps/backend/research_pet/core/config.py` | load env/yaml/default settings | workflow logic | done |
| paths | `apps/backend/research_pet/core/paths.py` | resolve user data dirs and subdirs | provider calls | done |
| logging | `apps/backend/research_pet/core/logging.py` | configure logs, redact secrets | user UI formatting | done |
| health API | `apps/backend/research_pet/api/health.py` | `/api/health/live`, `/api/health/ready` | side effects beyond readiness check | done |
| config API | `apps/backend/research_pet/api/config.py` | safe config status | expose secrets | done |
| documents API | `apps/backend/research_pet/api/documents.py` | document endpoints | parsing implementation | future |
| document service | `apps/backend/research_pet/services/document_service.py` | document workflows | raw SQL outside repositories | future |
| repositories | `apps/backend/research_pet/repositories/` | SQLite/file persistence | LLM calls | future |
| providers | `apps/backend/research_pet/providers/` | LLM/external provider adapters | UI decisions | future |
| schemas | `apps/backend/research_pet/schemas/` | Pydantic contracts | runtime side effects | future |

## 4. Frontend Module Map

| Module | Path | Responsibility | Must Not Do | Status |
|---|---|---|---|---|
| app entry | `apps/desktop/src/main.tsx` | React bootstrap | business workflows | done |
| router | `apps/desktop/src/App.tsx` | route composition | direct backend fetch duplication | done |
| API client | `apps/desktop/src/api/client.ts` | typed backend calls | UI state | done |
| config | `apps/desktop/src/config/` | frontend runtime config | secrets | done |
| pages | `apps/desktop/src/pages/` | route-level UI orchestration | backend assumptions | done |
| components | `apps/desktop/src/components/` | reusable UI | data persistence | done |
| pet UI | `apps/desktop/src/features/pet/` | pet state/visual behavior | provider logic | done |
| stores | `apps/desktop/src/stores/` | shared UI state | direct file operations | future |

## 5. Tauri Module Map

| Module | Path | Responsibility | Must Not Do | Status |
|---|---|---|---|---|
| Tauri config | `apps/desktop/src-tauri/tauri.conf.json` | app identity, bundle config | app secrets | done |
| commands | `apps/desktop/src-tauri/src/commands.rs` | backend status, path helper | reading pipeline | done |
| sidecar manager | `apps/desktop/src-tauri/src/sidecar.rs` | backend process lifecycle (reserved) | PDF parsing | done |

## 6. API Surface

Current API contract should match `docs/contracts/API_CONTRACT.md`.

| Method | Path | Owner | Status | Notes |
|---|---|---|---|---|
| GET | `/api/health/live` | health API | done | returns process liveness |
| GET | `/api/health/ready` | health API | done | checks data dir/log readiness |
| GET | `/api/config/status` | config API | done | redacted config status |

## 7. Data Flow Map

### Phase 0 Health Flow

```text
React HomePage
→ api/client.getHealth()
→ FastAPI /api/health/live and /api/health/ready
→ backend config + path readiness checks
→ frontend shows ready / not ready with pet-friendly message
```

### Future PDF Import Flow

```text
User drag/drop PDF
→ frontend import action
→ POST /api/documents/import
→ DocumentService
→ FileStore copies raw file
→ checksum computed
→ Document / Version persisted
→ parse task or parse call
→ chunks generated with page refs
```

### Future Reading Flow

```text
DocumentVersion
→ chunks
→ context pack
→ quick summary schema
→ claim candidates
→ evidence binding
→ reading report schema
→ pet narration
→ user-visible report
```

## 8. Configuration Map

Single source of truth: `CONFIG_REGISTRY.md`.

Planned config owners:

```text
Backend config: apps/backend/research_pet/core/config.py
Backend paths:  apps/backend/research_pet/core/paths.py
Frontend config: apps/desktop/src/config/
Tauri config: apps/desktop/src-tauri/tauri.conf.json and sidecar commands
Secrets: Tauri secure store or user env only, never logged
```

No module may manually construct `~/ResearchPet` except the path resolver.

## 9. Test Commands

```bash
# Backend targeted tests
cd apps/backend
python -m pytest tests -q

# Frontend targeted tests
cd apps/desktop
npx vitest --run

# Backend health smoke (start backend first)
cd apps/backend
RP_APP_ENV=test RP_APP_DATA_DIR=/tmp/rp_test python -m uvicorn research_pet.main:app --host 127.0.0.1 --port 18080 &
curl http://127.0.0.1:18080/api/health/live
curl http://127.0.0.1:18080/api/health/ready
curl http://127.0.0.1:18080/api/config/status

# Frontend dev
cd apps/desktop
npm run dev

# Tauri dev smoke (requires Rust + Tauri CLI)
cd apps/desktop
npm run tauri dev
```

Note: In Phase 0 dev mode, the Python backend is started manually before the frontend. The Vite dev server proxies `/api` requests to `http://127.0.0.1:18080`.

## 10. Known Limitations

- Packaging has not been validated yet (PyInstaller / Tauri bundle).
- Tauri sidecar auto-start not implemented; backend started manually in dev.
- Frontend tests cover API client and pet state logic; no component-level React tests yet.
- Backend tests cover health and config endpoints (7 tests); service-level tests pending.
- No provider configuration yet.
- No PDF import yet.
- No LLM calls yet.
- No database schema yet.
- No Evidence Layer implementation yet.

## 11. Update Log

| Date | Task | Summary | Tests | Remaining Risk |
|---|---|---|---|---|
| 2026-05-10 | initial docs | created engineering control docs | not run | implementation not started |
| 2026-05-10 | P0-T1/P0-T2 | repo skeleton + backend health/config | health/config smoke passed, tsc clean, vite built | no frontend/backend tests yet |
| 2026-05-10 | P0-T3 | React home pet shell | e2e API flow verified, tsc clean, vite build ok | real pet animations deferred |
| 2026-05-10 | P0-T4 | Tauri sidecar dev loop | cargo check passed, commands compiled | tauri dev not e2e tested |
| 2026-05-10 | P0-T5 | tests and smoke scripts | 7 backend + 5 frontend tests pass | no component-level React tests |
| 2026-05-10 | P0-T6 | Phase 0 review and map update | all docs updated, exit gate verified | see Phase 0 exit gate below |
