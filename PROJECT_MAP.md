# PROJECT_MAP.md

> This is the living code map for Research Pet. It must describe the current repository truth, not future plans.
> Update this file after every Claude Code task.

## 0. Current Status

| Field | Value |
|---|---|
| Current Phase | Phase 0 — Desktop shell and local runtime loop |
| Current Milestone | Initialize minimal Tauri + React + FastAPI sidecar skeleton |
| Last Updated | YYYY-MM-DD |
| Last Task | Not started |
| Current Risk Level | Medium: clean environment not yet implemented |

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
│   ├── desktop/              # Tauri + React app
│   └── backend/              # Python FastAPI sidecar
├── packages/                 # optional shared packages, avoid until needed
├── tests/                    # backend tests or integration smoke tests
├── scripts/                  # dev / smoke / packaging helper scripts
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
| app entry | `apps/backend/research_pet/main.py` | create FastAPI app, include routers | business logic | planned |
| config | `apps/backend/research_pet/core/config.py` | load env/yaml/default settings | workflow logic | planned |
| paths | `apps/backend/research_pet/core/paths.py` | resolve user data dirs and subdirs | provider calls | planned |
| logging | `apps/backend/research_pet/core/logging.py` | configure logs, redact secrets | user UI formatting | planned |
| health API | `apps/backend/research_pet/api/health.py` | `/api/health/live`, `/api/health/ready` | side effects beyond readiness check | planned |
| config API | `apps/backend/research_pet/api/config.py` | safe config status | expose secrets | planned |
| documents API | `apps/backend/research_pet/api/documents.py` | document endpoints | parsing implementation | future |
| document service | `apps/backend/research_pet/services/document_service.py` | document workflows | raw SQL outside repositories | future |
| repositories | `apps/backend/research_pet/repositories/` | SQLite/file persistence | LLM calls | future |
| providers | `apps/backend/research_pet/providers/` | LLM/external provider adapters | UI decisions | future |
| schemas | `apps/backend/research_pet/schemas/` | Pydantic contracts | runtime side effects | future |

## 4. Frontend Module Map

| Module | Path | Responsibility | Must Not Do | Status |
|---|---|---|---|---|
| app entry | `apps/desktop/src/main.tsx` | React bootstrap | business workflows | planned |
| router | `apps/desktop/src/App.tsx` | route composition | direct backend fetch duplication | planned |
| API client | `apps/desktop/src/api/client.ts` | typed backend calls | UI state | planned |
| config | `apps/desktop/src/config/` | frontend runtime config | secrets | planned |
| pages | `apps/desktop/src/pages/` | route-level UI orchestration | backend assumptions | planned |
| components | `apps/desktop/src/components/` | reusable UI | data persistence | planned |
| pet UI | `apps/desktop/src/features/pet/` | pet state/visual behavior | provider logic | planned |
| stores | `apps/desktop/src/stores/` | shared UI state | direct file operations | future |

## 5. Tauri Module Map

| Module | Path | Responsibility | Must Not Do | Status |
|---|---|---|---|---|
| Tauri config | `apps/desktop/src-tauri/tauri.conf.json` | app identity, bundle config | app secrets | planned |
| commands | `apps/desktop/src-tauri/src/commands.rs` | start/stop backend, path helper, secure key | reading pipeline | planned |
| sidecar manager | `apps/desktop/src-tauri/src/sidecar.rs` | backend process lifecycle | PDF parsing | planned |

## 6. API Surface

Current API contract should match `docs/contracts/API_CONTRACT.md`.

| Method | Path | Owner | Status | Notes |
|---|---|---|---|---|
| GET | `/api/health/live` | health API | planned | returns process liveness |
| GET | `/api/health/ready` | health API | planned | checks data dir/log readiness |
| GET | `/api/config/status` | config API | planned | redacted config status |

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

Update after scaffolding.

```bash
# Backend targeted tests
cd apps/backend
python -m pytest tests -q

# Frontend targeted tests
cd apps/desktop
npm test -- --run

# Backend health smoke
python -m research_pet.main
curl http://127.0.0.1:18080/api/health/live
curl http://127.0.0.1:18080/api/health/ready

# Tauri dev smoke
cd apps/desktop
npm run tauri dev
```

## 10. Known Limitations

- Repository skeleton may not exist yet.
- Packaging has not been validated yet.
- No provider configuration yet.
- No PDF import yet.
- No LLM calls yet.
- No database schema yet.
- No Evidence Layer implementation yet.

## 11. Update Log

| Date | Task | Summary | Tests | Remaining Risk |
|---|---|---|---|---|
| YYYY-MM-DD | initial docs | created engineering control docs | not run | implementation not started |
