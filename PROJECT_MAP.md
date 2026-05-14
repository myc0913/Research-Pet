# PROJECT_MAP.md

> This is the living code map for Research Pet. It must describe the current repository truth, not future plans.
> Update this file after every Claude Code task.

## 0. Current Status

Latest status override (2026-05-14): Phase 5-D2 release hardening **ACCEPTED**. Open-source preparation complete — LICENSE (Apache 2.0), docs/PRIVACY.md, SECURITY.md, GitHub issue templates added. release_preflight passes (0 failures). No product behavior changes.

| Field | Value |
|---|---|
| Current Phase | Phase 5 — Pet Persona System + User Connection + Internal MVP |
| Current Milestone | Phase 5-D2: Internal MVP Release Hardening — **COMPLETE** |
| Last Updated | 2026-05-14 |
| Last Task | Phase 5-D2: Open-source release preparation — added LICENSE (Apache 2.0), docs/PRIVACY.md, SECURITY.md, .github/ISSUE_TEMPLATE/ (bug report, feature request, config). Fixed local path leak in CHANGELOG_AGENT.md. Verified .gitignore coverage. release_preflight PASS (0 failures, 92 expected warnings). No product behavior changes. |
| Current Risk Level | Low: All release hardening tasks complete. Preflight clean. Ready for GitHub publication. |

### 0.1 Documentation Governance Status

**Transition active (2026-05-14):** The project documentation system is undergoing governance reform per the audit at `docs/retrospectives/DOCS_AUDIT_2026-05.md`.

**Current state:**
- This file (`PROJECT_MAP.md`) is ~2000 lines and transitioning from combined "code map + implementation journal" to "current-state index only." Historical implementation detail will be extracted to `docs/retrospectives/` in Phase 5-E1-2.
- `CHANGELOG_AGENT.md` is ~3500 lines and will be compacted in Phase 5-E1-1.
- `ARCHITECTURE.md` is ~870 lines; domain playbooks will be extracted in Phase 5-E1-3 through E1-6.
- `AGENTS.md` now serves as the cross-agent bootstrap with reading routes.
- `CLAUDE.md` is now Claude Code-specific and references `AGENTS.md`.
- `docs/DOCS_INDEX.md` provides a full file ownership, load policy, and safety index.

**For agents reading this file:** Focus on §0-§2 (status, product boundary, repository layout) for orientation. Later sections (§3+) contain detailed implementation records that will be archived. Skim by section header unless you need specific implementation history.

**Next migration steps:**
1. E1-1: Compact `CHANGELOG_AGENT.md` (target <200 lines, archive Phase 0-4 to retrospectives)
2. E1-2: Split `PROJECT_MAP.md` (extract implementation journal, target <500 lines)
3. E1-3: Extract pet persona playbook from `ARCHITECTURE.md` §9A
4. E1-4: Extract structured output playbook from `ARCHITECTURE.md` §12-§13
5. E1-5: Create release playbook
6. E1-6: Slim `ARCHITECTURE.md` to <500 lines
7. E2: Deduplicate contracts and archive stale content
8. E3: Update agent skills, prompts, preflight, .gitignore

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

Not in MVP (Phase 0–5):

```text
MCP plugin market
knowledge graph
global multi-paper RAG
related-work writing assistant
complex Agent scheduler
skill auto-loop
cloud collaboration
pet marketplace / skin editor
Live2D / Rive / Lottie animation runtime (until persona contract stable)
pet leveling / coins / affection points / gamified progression
community sharing / cloud sync
IP-copied character assets
project-level Q&A / project-level RAG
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
│   │   │   ├── components/PetPlaceholder.tsx # pet visual placeholder (uses shared PNG/glyph renderer)
│   │   │   └── features/pet/PetState.ts # pet mood/state logic
│   │   ├── src-tauri/
│   │   │   ├── binaries/            # generated sidecar exe source for Tauri externalBin (ignored)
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
├── scripts/
│   └── build_backend_sidecar.ps1    # builds PyInstaller backend sidecar for Windows/Tauri
├── CLAUDE.md
├── README.md                      # user-facing overview + install + known limitations
├── LICENSE                        # Apache 2.0
├── SECURITY.md                    # security policy + vulnerability reporting
├── requirements.txt               # backend runtime install set
├── requirements-dev.txt           # backend test/dev install set
├── PROJECT_BASELINE.md
├── PROJECT_MAP.md
├── ROADMAP.md
├── ARCHITECTURE.md
├── CONFIG_REGISTRY.md
├── QUALITY_GATES.md
├── CHANGELOG_AGENT.md
└── .github/
    └── ISSUE_TEMPLATE/
        ├── config.yml             # issue template chooser config
        ├── bug_report.md          # bug report template
        └── feature_request.md     # feature request template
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
| documents API | `apps/backend/research_pet/api/documents.py` | document endpoints (import, list, detail, parse, delete) | parsing implementation | done |
| document service | `apps/backend/research_pet/services/document_service.py` | document import/parse/workflows | raw SQL outside repositories | done |
| repositories | `apps/backend/research_pet/repositories/document_repo.py` | JSON file persistence for documents/versions/chunks | LLM calls | done |
| providers | `apps/backend/research_pet/providers/` | LLM client adapter with error classification | UI decisions | done |
| schemas/document | `apps/backend/research_pet/schemas/document.py` | Document, DocumentVersion, Chunk Pydantic contracts | runtime side effects | done |
| schemas/provider | `apps/backend/research_pet/schemas/provider.py` | ProviderTestRequest, ProviderTestResponse | runtime side effects | done |
| schemas/summary | `apps/backend/research_pet/schemas/summary.py` | QuickSummary, SummarizeRequest, SummarizeResponse | runtime side effects | done |
| provider service | `apps/backend/research_pet/services/provider_service.py` | test_provider via LLM client | persistence | done |
| summary service | `apps/backend/research_pet/services/summarize_service.py` | context pack → LLM → parse → validate → persist | LLM calls directly (uses providers) | done |
| providers API | `apps/backend/research_pet/api/providers.py` | POST /api/providers/test | business logic | done |
| summaries API | `apps/backend/research_pet/api/summaries.py` | POST /api/documents/{id}/summarize, GET /api/documents/{id}/summary | business logic | done |
| provider profile schema | `apps/backend/research_pet/schemas/provider.py` | ProviderProfile, ProviderProfileCreate, ProviderProfileUpdate | runtime side effects | done |
| provider profile repo | `apps/backend/research_pet/repositories/provider_profile_repo.py` | JSON persistence for provider profiles | LLM calls | done |
| provider profile service | `apps/backend/research_pet/services/provider_profile_service.py` | profile CRUD, default-profile uniqueness | direct persistence outside repo | done |
| evidence schemas | `apps/backend/research_pet/schemas/evidence.py` | ClaimType, ConfidenceLabel, EvidenceRef, Claim, ContextPack, ResearchReadingReport contracts | runtime side effects | done |
| context pack service | `apps/backend/research_pet/services/context_pack_service.py` | build ContextPack from chunks with stable evidence_id | LLM calls, embeddings, ChromaDB | done |
| evidence validator | `apps/backend/research_pet/services/evidence_validator.py` | validate claims against evidence rules, filter user-visible | persistence, provider calls | done |
| evidence API | `apps/backend/research_pet/api/evidence.py` | GET /api/documents/{id}/context-pack, /evidence | business logic | done |
| reading report schemas | `apps/backend/research_pet/schemas/reading_report.py` | ReportClaim, ImportantTerm, ResearchReadingReport contracts | runtime side effects | done |
| reading report service | `apps/backend/research_pet/services/reading_report_service.py` | context pack → LLM → JSON parse → evidence binding → validation → report artifact | UI decisions | done |
| reports API | `apps/backend/research_pet/api/reports.py` | POST /api/documents/{id}/read, GET /api/documents/{id}/report | business logic | done |
| ask API | `apps/backend/research_pet/api/ask.py` | POST /api/documents/{id}/ask | business logic | done |
| ask this paper schema | `apps/backend/research_pet/schemas/ask_this_paper.py` | AskRequest, AskResponse, LLMAnswerDraft, CitedChunk | runtime side effects | done |
| ask this paper service | `apps/backend/research_pet/services/ask_this_paper_service.py` | retrieval → context → LLM → evidence validate → answer | cross-document Q&A | done |
| reading report component | `apps/desktop/src/components/ReadingReport.tsx` | report display with all states, claim sections, evidence drawer, confidence badges, diagnostic panel | backend assumptions | done |
| ask this paper component | `apps/desktop/src/components/AskThisPaperChat.tsx` | question input, answer/evidence/insufficient/error display | backend assumptions | done |
| project schema | `apps/backend/research_pet/schemas/project.py` | Project, ProjectCreate, ProjectDetail, ProjectAddDocument contracts | runtime side effects | done |
| project repository | `apps/backend/research_pet/repositories/project_repo.py` | JSON persistence for projects and document-project relations | LLM calls | done |
| project service | `apps/backend/research_pet/services/project_service.py` | project CRUD, idempotent add, no-delete-on-remove, document validation | direct persistence outside repo | done |
| projects API | `apps/backend/research_pet/api/projects.py` | POST/GET projects, POST/DELETE document-project relations | business logic | done |
| project list page | `apps/desktop/src/pages/ProjectListPage.tsx` | project list + create form | backend assumptions | done |
| project detail page | `apps/desktop/src/pages/ProjectDetailPage.tsx` | project info + document list + remove | backend assumptions | done |
| archive suggestion schema | `apps/backend/research_pet/schemas/archive_suggestion.py` | ArchiveSuggestionItem, ArchiveSuggestionResponse Pydantic contracts | runtime side effects | done |
| archive suggestion service | `apps/backend/research_pet/services/archive_suggestion_service.py` | deterministic project suggestion scoring from local text signals | LLM calls, vector DB, external APIs | done |
| archive suggestions API | `apps/backend/research_pet/api/archive_suggestions.py` | GET /api/documents/{id}/archive-suggestions | business logic, write operations | done |
| persona schemas | `apps/backend/research_pet/schemas/persona.py` | PetPersona, PetCopywritingPack, PetSkin Pydantic contracts | runtime side effects | planned (Phase 5-A) |
| persona config repo | `apps/backend/research_pet/repositories/persona_repo.py` | JSON persistence for persona config | LLM calls | planned (Phase 5-A) |
| persona service | `apps/backend/research_pet/services/persona_service.py` | persona CRUD, copywriting resolution, state-to-message mapping | provider calls, research logic | planned (Phase 5-B) |
| persona API | `apps/backend/research_pet/api/persona.py` | GET/PATCH persona config, GET copywriting strings | business logic | planned (Phase 5-B) |
| onboarding API | `apps/backend/research_pet/api/onboarding.py` | first-run state tracking, persona selection, provider guidance | business logic | planned (Phase 5-C) |
| llm json utility | `apps/backend/research_pet/core/llm_json.py` | shared JSON extraction, fence stripping, truncation detection, wrapper unwrapping, ParseDiagnostics, repair prompt builder | user-visible decisions, evidence fabrication | done (Phase 5-C Hotfix) |
| response language | `apps/backend/research_pet/core/response_language.py` | central response language preference contract, zh-CN default, language instruction builder | translating evidence excerpts, translating JSON keys | done (Phase 5-C Hotfix) |
| llm client (updated) | `apps/backend/research_pet/providers/llm_client.py` | ChatResult dataclass, response_format json_object support, chat_completion_with_repair fallback, provider capability detection | user-visible decisions | done (Phase 5-C Hotfix) |

## 4. Frontend Module Map

| Module | Path | Responsibility | Must Not Do | Status |
|---|---|---|---|---|
| app entry | `apps/desktop/src/main.tsx` | React bootstrap | business workflows | done |
| router | `apps/desktop/src/App.tsx` | route composition + mini pet window detection | direct backend fetch duplication | done (Phase 5-A3) |
| mini pet view | `apps/desktop/src/features/pet/MiniPetView.tsx` | transparent desktop-pet floating companion; mascot body only; renders shared `PetVisualRenderer` output (gugu/default PNG image assets or glyph fallback for minimal/unknown skins); explicit pointer arbitration starts native drag after movement threshold and opens/focuses main after two quiet clicks; Tauri onDragDropEvent listener for PDF drop-to-pet import (stages file, focuses main, publishes importing state); no persistent controls/text/status | research/backend logic | done (Phase 5-C2, D0.2) |
| API client | `apps/desktop/src/api/client.ts` | typed backend calls through centralized apiUrl helper | UI state | done |
| config | `apps/desktop/src/config/` | frontend runtime config; dev uses Vite proxy, release uses sidecar origin | secrets | done |
| pages | `apps/desktop/src/pages/` | route-level UI orchestration (home, library, detail) | backend assumptions | done |
| components | `apps/desktop/src/components/` | reusable UI | data persistence | done |
| pet UI | `apps/desktop/src/features/pet/` | pet state/visual behavior | provider logic | done |
| archive suggestion component | `apps/desktop/src/components/ArchiveSuggestion.tsx` | suggestion display with all states, accept/dismiss actions | backend writes before user confirm | done |
| pages/provider | `apps/desktop/src/pages/ProviderSettingsPage.tsx` | provider config UI with test connection | backend assumptions | done |
| pages/detail | `apps/desktop/src/pages/DocumentDetailPage.tsx` | + summarize button, inline config, result display | backend assumptions | done |
| secure key store | `apps/desktop/src/api/secureKeyStore.ts` | Tauri keyring invoke wrapper with dev fallback | secret storage in localStorage | done |
| stores | `apps/desktop/src/stores/` | shared UI state | direct file operations | future |
| reading report | `apps/desktop/src/components/ReadingReport.tsx` | deep reading report display, claim/evidence UI, confidence badges, dev trace panel | backend data manipulation | done |
| pet persona types | `apps/desktop/src/features/pet/personaTypes.ts` | PetPersona, PetCopywritingPack, PetSkin TypeScript interfaces | research logic | done (Phase 5-A0) |
| pet copywriting | `apps/desktop/src/features/pet/copywriting.ts` | two built-in personas, copywriting resolver, localStorage persistence; gugu-default skin now uses assetStyle "svg" | backend assumptions | done (Phase 5-A0/A1, D0) |
| pet persona context | `apps/desktop/src/features/pet/PersonaContext.tsx` | React context + usePersona hook for reactive persona state, syncs with localStorage | research logic | done (Phase 5-A1) |
| pet persona selector | `apps/desktop/src/features/pet/PersonaSelector.tsx` | minimal persona switching UI (display name, tone, description, active indicator) | provider logic | done (Phase 5-A1) |
| pet panel | `apps/desktop/src/features/pet/PetPanel.tsx` | reusable pet layout container (persona header + PetStateDisplay + shared PetVisualRenderer + children); full and compact modes | provider logic | done (Phase 5-A2, D0.2) |
| pet visual renderer | `apps/desktop/src/features/pet/PetVisualRenderer.tsx` | shared image/glyph pet renderer for MiniPetView, PetPanel, and PetPlaceholder; renders transparent PNG assets with object-fit contain and subtle drop-shadow, or glyph fallback for non-image skins | business logic, backend calls, window/tray behavior | done (Phase 5-D0.2) |
| pet visual assets | `apps/desktop/src/features/pet/petVisualAssets.ts` + `apps/desktop/src/assets/pet/gugu/` | imports approved gugu PNG assets and maps visual states: idle→idle, reading→reading, thinking/asking→thinking, done/success→success, warning/error→error, importing/parsing/recommending/archiving/resting/loading→idle + fallback badge/effect | remote assets, runtime downloads, global skin forcing | done (Phase 5-D0.2) |
| pet persona config | `apps/desktop/src/config/persona.ts` | persona type definitions, default copywriting, tone presets | research logic | superseded by features/pet/personaTypes.ts + copywriting.ts |
| pet state display | `apps/desktop/src/features/pet/PetStateDisplay.tsx` | maps semantic task states (idle/loading/reading/thinking/done/warning/error etc.) to persona-driven messages via usePersona() hook | provider logic | done (Phase 5-B0) |
| pet task state transport | `apps/desktop/src/features/pet/petTaskState.ts` | cross-window pet task state via localStorage + storage event; PendingDropSnapshot type for drop-to-pet import notification; TTL expiry; monotonic sequence | backend/reading logic | done (Phase 5-C2) |
| onboarding state | `apps/desktop/src/features/onboarding/onboardingState.ts` | localStorage-backed first-run detection (`research_pet.onboarding_completed`), safe corruption fallback, markComplete/reset | backend logic | done (Phase 5-C1.0) |
| onboarding flow | `apps/desktop/src/pages/OnboardingPage.tsx` | 6-step onboarding shell: welcome, persona (reuses PersonaSelector), provider guidance, first PDF guidance, trust explanation, finish; skippable, persistent | backend assumptions, provider/import internals | done (Phase 5-C1.0) |
| file utils | `apps/desktop/src/api/fileUtils.ts` | client-side SHA256 computation for duplicate detection (FileReader + Web Crypto API) | backend assumptions | done (Phase 5-C2.1) |
| document library page | `apps/desktop/src/pages/DocumentLibraryPage.tsx` | document list, import, delete, duplicate preflight (SHA256 + existing doc comparison), duplicate decision UI (open_existing/force_import/cancel); pending drop detection + consume staged PDF for drop-to-pet flow | backend assumptions, import bypass | done (Phase 5-C2.1) |

## 5. Tauri Module Map

| Module | Path | Responsibility | Must Not Do | Status |
|---|---|---|---|---|
| Tauri config | `apps/desktop/src-tauri/tauri.conf.json` | app identity, bundle config, window definitions (main + smaller mascot-only pet window, transparent, skipTaskbar) | app secrets | done (Phase 5-A3.3) |
| Tauri tray | `apps/desktop/src-tauri/src/lib.rs` | system tray menu for Open Research Pet, Show Pet, Hide Pet, and Exit; recovery path when pet is hidden | reading pipeline | done (Phase 5-A3.3) |
| commands | `apps/desktop/src-tauri/src/commands.rs` | backend status, path helper, secure key store, focus_main_window, show_pet_window, start_drag_pet_window, hide_pet_window, exit_app, stage_dropped_pdf, consume_staged_pdf, check_staged_pdf (Phase 5-C2 drop-to-pet) | reading pipeline | done (Phase 5-C2) |
| sidecar manager | `apps/desktop/src-tauri/src/sidecar.rs` | release backend sidecar lifecycle | PDF parsing | implemented; Phase 0 release close smoke passed by final manual acceptance |

## 6. API Surface

Current API contract should match `docs/contracts/API_CONTRACT.md`.

| Method | Path | Owner | Status | Notes |
|---|---|---|---|---|
| GET | `/api/health/live` | health API | done | returns process liveness |
| GET | `/api/health/ready` | health API | done | checks data dir/log readiness |
| GET | `/api/config/status` | config API | done | redacted config status |
| POST | `/api/documents/import` | documents API | done | multipart PDF upload, returns metadata |
| POST | `/api/documents/import-and-parse` | documents API | done | import + parse in one call |
| GET | `/api/documents` | documents API | done | list all documents |
| GET | `/api/documents/{document_id}` | documents API | done | document detail + text preview |
| POST | `/api/documents/{document_id}/parse` | documents API | done | parse an imported document |
| DELETE | `/api/documents/{document_id}` | documents API | done | delete document and raw files |
| POST | `/api/providers/test` | providers API | done | test LLM provider connection |
| GET | `/api/providers/profiles` | providers API | done | list saved provider profiles (no api_key) |
| POST | `/api/providers/profiles` | providers API | done | create provider profile |
| PATCH | `/api/providers/profiles/{profile_id}` | providers API | done | update provider profile |
| DELETE | `/api/providers/profiles/{profile_id}` | providers API | done | delete provider profile |
| POST | `/api/providers/profiles/{profile_id}/set-default` | providers API | done | set profile as default |
| POST | `/api/documents/{document_id}/summarize` | summaries API | done | generate quick summary from parsed PDF |
| GET | `/api/documents/{document_id}/summary` | summaries API | done | retrieve existing quick summary |
| GET | `/api/documents/{document_id}/context-pack` | evidence API | done | build context pack from chunks with stable evidence IDs |
| GET | `/api/documents/{document_id}/evidence` | evidence API | done | lightweight evidence refs (no full text) |
| POST | `/api/documents/{document_id}/read` | reports API | done | generate deep reading report from parsed PDF |
| GET | `/api/documents/{document_id}/report` | reports API | done | retrieve latest reading report |
| POST | `/api/documents/{document_id}/ask` | ask API | done | ask question about current paper, evidence-grounded answer |
| POST | `/api/projects` | projects API | done | create a new project |
| GET | `/api/projects` | projects API | done | list all projects |
| GET | `/api/projects/{project_id}` | projects API | done | project detail with resolved document metadata |
| POST | `/api/projects/{project_id}/documents` | projects API | done | add document to project (idempotent) |
| DELETE | `/api/projects/{project_id}/documents/{document_id}` | projects API | done | remove document from project (does not delete document) |
| GET | `/api/documents/{document_id}/archive-suggestions` | archive suggestions API | done | get 0–3 project suggestions based on local text signals (no writes) |

## 7. Data Flow Map

### Phase 0 Health Flow

```text
React HomePage
→ api/client.getHealth()
→ FastAPI /api/health/live and /api/health/ready
→ backend config + path readiness checks
→ frontend shows ready / not ready with pet-friendly message
```

### PDF Import Flow (Phase 1)

```text
User clicks upload / file picker
→ frontend POST /api/documents/import-and-parse (multipart)
→ DocumentService.import_pdf:
  → validate extension + PDF magic bytes
  → compute SHA256 + file size
  → create Document + DocumentVersion records
  → copy raw PDF to <data_dir>/raw/documents/<doc_id>/<ver_id>/<filename>.pdf
→ DocumentService.parse_document:
  → PyMuPDF opens file, checks encryption
  → extracts text per page
  → generates page-aware chunks (1 chunk per non-empty page)
  → token_estimate = len(text) // 4
  → saves chunks to JSON persistence
  → updates document status to "parsed"
→ frontend refreshes document list
```

### Quick Summary Flow (Phase 2-B)

```text
User opens document detail
→ frontend loads default provider profile from GET /api/providers/profiles
→ frontend checks secure key exists via Tauri get_secure_key command
→ frontend loads existing summary via GET /api/documents/{id}/summary
  → if summary exists, displays it immediately

User clicks "让咕咕快速读一下"
→ frontend retrieves API key from OS secure store via Tauri get_secure_key_value
→ frontend POST /api/documents/{id}/summarize with provider config + api_key
→ SummarizeService:
  → loads document + chunks from DocumentRepository
  → builds context pack from chunks (page markers, token budget)
  → calls llm_client.chat_completion (openai.AsyncOpenAI)
  → parses JSON, validates with QuickSummary Pydantic schema
  → persists summary.json via DocumentRepository
→ frontend renders structured summary card
→ diagnostics hidden in <details> element

If no default profile → friendly prompt to configure provider
If default profile but no key → friendly prompt to add API key
```

### Provider Profile Persistence Flow (Phase 2-B)

```text
User opens Provider Settings
→ frontend GET /api/providers/profiles loads all saved profiles
→ user selects/creates a profile (provider, model, base_url, name)
→ frontend POST/PATCH /api/providers/profiles persists non-secret data to backend
→ user enters API key and clicks "保存密钥"
→ frontend invokes Tauri set_secure_key command
→ Rust keyring crate stores secret in OS Credential Manager
→ frontend PATCH /api/providers/profiles/{id} to set has_api_key=true

User clicks "测试连接"
→ frontend retrieves key from Tauri get_secure_key_value
→ frontend POST /api/providers/test with profile + retrieved key
→ result displayed, last_test_status updated on profile
```

### Phase 2-B Secure Key Manual Acceptance (2026-05-11)

Verdict: PASS for Windows Tauri dev secure API key storage.

Manual acceptance summary:

```text
1. Provider profile can be saved.
2. API key can be saved through Tauri / Windows Credential Manager.
3. set_secure_key logs password write ok and read-back ok.
4. After app restart, the saved key still exists and can be reused.
5. Provider test works with the saved key.
```

### Context Pack Flow (Phase 3-A)

```text
Document (parsed)
→ DocumentRepository.get_chunks_for_document()
→ ContextPackBuilder.build_context_pack(document_id, repo)
→ for each chunk: derive stable evidence_id = sha256(doc_id:ver_id:chunk_id)[:12]
→ ContextPackEntry(evidence_id, chunk_id, page range, excerpt, full_text, token_estimate)
→ ContextPack(entries, total_tokens)
→ return as JSON response or use in services
```

### Evidence Validation Flow (Phase 3-A)

```text
Claim (LLM-generated or constructed)
→ validate_claim(claim)
  → direct_fact: check local evidence refs → valid/invalid + user_visible
  → grounded_summary: check evidence count → valid/weak + confidence
  → model_inference: infer confidence → always weak, labeled ai_generated
  → external_result: check source metadata → valid/weak
  → user_note: always weak, labeled uncertain
→ invalid claims: user_visible = False
→ filter_user_visible(claims) for user-facing display
```

### Deep Reading Report Flow (Phase 3-B)

```text
User clicks "深度阅读" on document detail
→ frontend POST /api/documents/{id}/read with provider config + api_key
→ ReadingReportService.generate_reading_report:
  → loads document + version from DocumentRepository
  → builds context pack via ContextPackBuilder
  → builds LLM prompt with context pack entries + evidence_ids
  → calls llm_client.chat_completion (openai.AsyncOpenAI)
  → parses JSON, validates with LLMReportDraft Pydantic schema
  → evidence binding: resolves evidence_ids against context pack
  → for each claim draft: builds EvidenceRef, runs evidence_validator.validate_claim()
  → unknown evidence_ids → downgrade claim to model_inference/uncertain
  → direct_fact without local evidence → invalid, user_visible=False
  → assembles ResearchReadingReport with validated ReportClaims
  → computes confidence_overview counts
  → persists report.json via DocumentRepository
→ frontend renders report sections with confidence labels
→ diagnostics hidden in <details> element
```

### Ask This Paper Flow (Phase 4-A)

```text
User asks question on document detail page
→ frontend checks defaultProfile + hasKey
→ frontend POST /api/documents/{id}/ask with question + provider config + api_key
→ AskThisPaperService:
  → loads document + version from DocumentRepository
  → builds context pack via ContextPackBuilder
  → lexical retrieval (keyword overlap scoring against chunks)
  → builds LLM prompt with retrieved chunks + evidence_ids
  → calls llm_client.chat_completion
  → parses JSON, validates with LLMAnswerDraft Pydantic schema
  → evidence validation: resolves cited evidence_ids against context pack
  → unknown/bogus evidence_ids removed; if no valid refs → downgrade to insufficient_evidence
  → answerable=false or insufficient_context → insufficient_evidence
  → returns AskResponse with answer, evidence_refs, cited_chunks, pet/user messages
→ frontend renders answer with cited chunk excerpts (expandable)
→ insufficient evidence: amber display with friendly pet message
→ error: red display with retry/settings links
```

### Project Library Flow (Phase 4-B)

```text
User creates project from home page or project list page
→ frontend POST /api/projects {name, description}
→ ProjectService creates Project, persists via ProjectRepository (JSON)
→ frontend refreshes project list

User adds document to project from document detail page
→ frontend loads project list (GET /api/projects)
→ user selects project, clicks "添加"
→ frontend POST /api/projects/{project_id}/documents {document_id}
→ ProjectService validates project exists + document exists
→ ProjectRepository.add_document_to_project (idempotent: skips if already present)
→ returns {added: true/false, status: "added"|"already_present"}
→ frontend shows success/duplicate message

User views project detail
→ frontend GET /api/projects/{project_id}
→ ProjectService resolves document metadata for each document_id
→ returns project info + list of document entries (title, status, file_name)
→ frontend renders document list with remove buttons
→ document that was deleted from library shows as "文档已删除"

User removes document from project
→ frontend DELETE /api/projects/{project_id}/documents/{document_id}
→ ProjectRepository removes document_id from project.document_ids list
→ document itself NOT deleted from library
→ frontend updates UI to reflect removal
```

### Deep Reading Report UI Flow (Phase 3-C)

```text
DocumentDetailPage (parsed doc)
→ useEffect: load default profile + check secure key
→ ReadingReport component mounts
  → GET /api/documents/{id}/report
    → 200: display report with sections
    → 404: show "generate" prompt
  → User clicks "让咕咕深度阅读"
    → getSecureKeyValue from Tauri keyring
    → POST /api/documents/{id}/read {provider_name, model, base_url, api_key}
    → Loading spinner with pet message
    → Response:
      → report.status=ready → PetNarrationCard + QuickInsightCards + FullReportAccordion
      → report.status=partial → Same with warning badge + confidence note
      → report.status=failed → Error with retry button + diagnostics panel
      → Error/400 → Friendly error with Settings link
→ Claims with user_visible=false filtered from default view
→ Each visible claim shows ConfidenceBadge
→ Click "查看证据" → EvidenceDrawer with evidence_id, page, chunk_id, excerpt
→ DeveloperTracePanel collapsed by default (<details>)
```

### Archive Suggestion Flow (Phase 4-C)

```text
User opens document detail page
→ ArchiveSuggestion component mounts
→ GET /api/documents/{id}/archive-suggestions
→ ArchiveSuggestionService:
  → validates document exists
  → lists all projects
  → gathers document signals (title, filename, summary, report)
  → for each project: scores keyword overlap + substring match
  → marks already_added if document_id in project.document_ids
  → caps results to top 3 by score
  → returns ArchiveSuggestionResponse with status + suggestions
→ Frontend renders suggestions with project name, reason, confidence badge
→ User explicitly clicks "加入这个项目":
  → calls existing POST /api/projects/{pid}/documents {document_id}
  → success → green "已加入" state
  → duplicate → handled by existing idempotent logic
→ User clicks "忽略" → suggestion hidden locally (no backend write)
→ No projects → friendly "还没有项目" message
→ No signal → "咕咕暂时没有足够线索" message
→ Already archived → "已在相关项目中" message
```

### Persona System Flow (Phase 5-A0/A1 implemented)

```text
App startup
→ PersonaProvider wraps App in React tree
→ On mount: initPersonaFromStorage() loads saved persona id from localStorage
→ Fallback to gugu-default if localStorage is empty or invalid
→ All UI labels (action names, loading/reading/thinking/error messages) routed through
  getPersonaCopywritingPack() or usePersona() hook
→ PersonaSelector on settings page lists both personas, shows active state, allows switching
→ setPersona() updates React state + localStorage + module-level state simultaneously
→ Changing persona updates presentation only — scientific claims, evidence rules, provider behavior unchanged

Phase 5-A0 scope (implemented):
  - personaTypes.ts: PetPersona, PetCopywritingPack, PetSkin TypeScript interfaces
  - copywriting.ts: two built-in personas + resolver functions + localStorage persistence
  - UI strings converted across 10 frontend files

Phase 5-A1 scope (implemented):
  - PersonaContext.tsx: React context + Provider + usePersona() hook, syncs with localStorage
  - PersonaSelector.tsx: minimal two-card persona switch UI with display name, tone badge, description
  - App.tsx: wrapped in <PersonaProvider>
  - ProviderSettingsPage.tsx: PersonaSelector integrated
  - localStorage persistence: research_pet.active_persona_id key, safe fallback for invalid/corrupt data
  - Tests: 8 PersonaSelector tests + 7 persistence tests (55 total)

Phase 5-B0 scope (implemented):
  - PetState.ts: getBackendStatusMood() now accepts optional PetCopywritingPack parameter;
    all 3 messages (error, warning, done) resolved from persona copywriting pack instead of hardcoded
  - PetStateDisplay.tsx: React component mapping 11 task state keys to persona-driven messages;
    uses usePersona() for reactivity; optional showName prefix (e.g. "咕咕: done message")
  - ReadingReport.tsx: remaining hardcoded "让咕咕帮你仔细阅读" replaced with persona-driven deepReadActionName
  - HomePetPage: passes copywriting pack to getBackendStatusMood()
  - Tests: 8 updated PetState tests (persona-driven messages) + 11 new PetStateDisplay tests = 71 total

Phase 5-A0/A1/5-B0 intentionally NOT done:
  - No backend persona API or persistence
  - No PetSkin visual rendering beyond existing emoji/CSS placeholders
  - No reading/evidence/provider/retrieval/archive logic changes
  - No marketplace, skin editor, Live2D/Rive/Lottie, cloud sync, pet leveling/coins/affection
  - No broad UI rewrite
```

### Pet State & Task Feedback Flow (Phase 5-B)

```text
Backend task state (importing/parsing/reading/thinking/recommending/done/warning/error)
→ PetStateDisplay maps task state to:
  → visual/motion placeholder (idle/importing/parsing/reading/thinking/done/warning/error/resting)
  → user-facing message (from PetCopywritingPack)
  → fallback/error behavior
→ All reading/ask/archive pipelines use consistent task feedback
→ Failures show next-action buttons, not raw diagnostics
→ Developer diagnostics remain hidden by default
```

### Dual-Window Desktop Pet Shell Flow (Phase 5-A3 / 5-A3.4)

```text
App launch
→ Tauri creates two windows from tauri.conf.json:
  - "main" window: 1024×720, resizable, full research workspace
  - "pet" window: 160×180, frameless, transparent, always-on-top, skipTaskbar, loads /?window=pet
→ Tauri creates a system tray menu using the existing app icon

Pet window visual (Phase 5-A3.4):
  - Transparent window background (html/body/#root all transparent)
  - Persona skin idle glyph with soft radial glow backdrop — floats directly on desktop
  - Mascot body only: no persistent text, no large checkmark, no hover control buttons
  - Dedicated pet body is the only interaction surface
  - No data-tauri-drag-region on the pet body; native drag-region semantics conflicted with double-click routing
  - Pointerdown records start position; pointermove past threshold invokes Rust-backed start_drag_pet_window
  - Two pointerup click candidates within the double-click window invoke focus_main_window
  - No rectangular card, no title bar, no window chrome
  - No developer diagnostics, no document/report UI

Main window lifecycle:
  - CloseRequested → api.prevent_close() + window.hide() (main window hides, pet remains)
  - User double-clicks pet without dragging → focus_main_window Rust command → main window.show() + .set_focus()

Pet window lifecycle:
  - CloseRequested → stop_backend() + app_handle.exit(0) (exits entire app)
  - Dragging pet body beyond threshold → start_drag_pet_window Rust command
  - Renders MiniPetView: mascot glyph + glow only

Tray lifecycle:
  - Open Research Pet / 打开主窗口 → focus_main_window
  - Show Pet / 显示宠物 → show_pet_window
  - Hide Pet / 隐藏宠物 → hide_pet_window
  - Exit / 退出 → exit_app → stop_backend() + app exit
  - Hidden pet recovery path is the tray Show Pet menu item

Both windows share:
  - Same frontend build output (React app detects mode via ?window=pet query param)
  - Same PersonaProvider / persona config (reads from same localStorage in Tauri WebView)
  - Same backend sidecar process

Dev mode:
  - Only main window exists when running npm run dev in browser
  - Mini pet window only appears in Tauri (npm run tauri dev or release build)
  - MiniPetView never renders in browser dev mode because ?window=pet is not set

Future reserved path:
  - Drag PDF onto mini pet → import into document library is reserved for a later task.
  - Phase 5-A3.3 does not implement import-on-drop and does not intentionally disable WebView drag/drop.
```

### Onboarding / First-run Flow (Phase 5-C)

Phase 5-C1.0 implemented — onboarding shell MVP:

```text
App launch → isOnboardingCompleted() check
  ├─ false → OnboardingPage (6 steps, skippable)
  │          1. Welcome: Research Pet introduction, local data promise
  │          2. Persona: reuse existing PersonaSelector
  │          3. Provider: explain AI provider need, link to settings
  │          4. First PDF: explain import, point to document library
  │          5. Trust: evidence-grounded reading, local storage, uncertainty
  │          6. Finish: persona-aware completion, enter main app
  │          Skip at any step → markOnboardingComplete() → enter app
  └─ true → MainApp (normal routing, existing behavior)
```

Onboarding completion persisted to `research_pet.onboarding_completed` in localStorage. Corrupt/invalid values fall back safely (treated as not completed). Mini pet floating window and tray behavior unaffected.

Phase 5-C1.1 (future): wire live provider status check into Provider step; wire live document library into First PDF step; add first-reading-path completion.
Phase 5-C2 (future): Drag PDF onto desktop pet to import.

### Internal MVP Packaging Smoke Flow (Phase 5-D)

```text
Build installer → Install on clean Windows machine
→ App starts, sidecar auto-launches
→ First-run onboarding completes
→ Provider config persists across restart
→ Persona config persists across restart
→ Import/read/ask/archive data persists across restart
→ Friendly errors cover: provider down, PDF corrupt, network lost
→ No developer panel required for normal use
→ Internal feedback entry available
```

### JSON Parse/Repair Flow (Phase 5-C Hotfix)

```text
LLM Provider
→ chat_completion() → ChatResult (content, finish_reason, structured_mode, diagnostics)
→ parse_llm_json(raw_response, finish_reason, structured_mode)
  → strip_markdown_fences() → remove ```json / ``` wrappers
  → extract_json_object() → find balanced {...} regions, try parse
    → single valid JSON → success
    → multiple valid JSONs → reject (ambiguous_multiple_json)
    → no valid JSON → check truncation → reject
  → unwrap_common_wrappers() → {result, data, answer} sole-key unwrap
→ return (parsed_dict, ParseDiagnostics)

On parse/validation failure:
→ _repair_retry_*():
  → build_repair_prompt(schema, error, original_response)
  → chat_completion with repair message + json_object mode
  → parse_llm_json on repair result
  → if repair succeeds → return repaired dict
  → if repair fails → return None (controlled failure)
→ max 1 repair retry; does NOT ask model to invent evidence
```

### Response Language Injection Flow (Phase 5-C Hotfix)

```text
Request arrives (summarize / read / ask)
→ Service calls _build_*_system_prompt()
→ prompt builder calls build_response_language_instruction()
→ returns zh-CN instruction string
→ injected into system prompt as rule
→ LLM receives: "...All explanations MUST be in Simplified Chinese...
   Preserve paper titles, authors, DOI. Evidence excerpts keep original language.
   JSON keys remain in English..."
→ LLM generates user-facing text in Chinese
→ Schema validation: JSON keys checked (must be English, matching Pydantic fields)
→ Evidence excerpts: passed through from context pack (not translated)
→ User sees Chinese explanations + original English evidence refs
```

### Future Reading Flow

### Conceptual Contract

Phase 5 introduces the Pet Persona System to make Research Pet feel like a coherent research companion. The persona system controls presentation only — scientific claims, evidence rules, provider behavior, retrieval, and reading logic are never affected by persona changes.

### PetPersona

```python
class PetPersona(BaseModel):
    id: str                          # unique persona identifier
    display_name: str                # user-facing name, e.g. "咕咕小企鹅", "Research Companion"
    species_or_style_family: str     # e.g. "penguin", "minimal-dot", "abstract-geo"
    visual_theme_id: str             # references a PetSkin/visual theme
    motion_set_id: str               # references a motion/animation set
    copywriting_pack_id: str         # references a PetCopywritingPack
    tone: Literal["cute", "academic", "minimal", "energetic"]
    enabled_task_states: list[str]   # which task states this persona supports
    is_default: bool                 # at least one persona must be default
```

### PetCopywritingPack

```python
class PetCopywritingPack(BaseModel):
    id: str
    app_assistant_name: str          # e.g. "咕咕", "Research Pet"
    quick_read_action: str           # e.g. "让咕咕快速读一下", "Quick Read"
    deep_read_action: str            # e.g. "让咕咕深度阅读", "Deep Read"
    ask_paper_action: str            # e.g. "问问咕咕这篇论文", "Ask This Paper"
    archive_suggestion_action: str   # e.g. "咕咕建议归档", "Archive Suggestion"
    # State-specific messages
    idle_message: str
    importing_message: str
    parsing_message: str
    reading_message: str
    thinking_message: str
    recommending_message: str
    done_message: str
    warning_message: str
    error_message: str
    resting_message: str
    # Tone-specific
    error_explanation_tone: str      # e.g. "friendly-but-direct", "technical-calm"
    evidence_trust_explanation: str  # e.g. "playful-excited", "measured-professional"
```

### PetSkin / Visual Theme

```python
class PetSkin(BaseModel):
    id: str
    display_name: str
    description: str
    # State-to-asset mapping (paths relative to persona assets dir)
    state_assets: dict[str, str]     # e.g. {"idle": "idle.png", "reading": "reading.gif"}
    # Constraints
    asset_license: str               # must be original, placeholder, or permissively licensed
    ip_safe: bool                    # must be true for built-in skins
```

### Default Gugu Penguin Visual Baseline

The default cute gugu penguin persona follows this visual direction:

- **Silhouette**: Original round baby-penguin research companion. Compact rounded body, oversized head, tiny flippers, small feet. Strong simple silhouette readable at small desktop-pet sizes.
- **Colors**: Black-and-white penguin body, warm yellow beak and feet. Default accent palette: teal / warm cream / soft neutral. Colors should remain replaceable by persona/skin.
- **Expression**: Expressive eyes and simple face, low-aggression and friendly. Curious, diligent, supportive, and lightly academic tone.
- **Academic accessories** (optional, for composition): Round glasses, teal scarf, small notebook, note pouch, or reading book. Not required for every state — use selectively to reinforce the research-reading companion identity.
- **State variants**: idle, importing, parsing, reading, thinking, recommending, done, warning, error, resting. Each state should have a recognizable visual variation.
- **Feel**: A research-reading companion, not a generic pet game character.

**Asset rules for the default visual baseline:**

- Built-in default visual assets must be original, placeholder, or permissively licensed.
- Do not copy or closely imitate any existing game/anime/IP mascot, including Endfield-related penguin/admin designs.
- Do not commit downloaded fan art, screenshots, or third-party character assets.
- Future user-local persona packs may use local user-provided assets, but the project must not distribute third-party IP assets.

**Implementation guidance:**

- Phase 5-A coding should first implement simple placeholder SVG/CSS/state asset mapping.
- Do not introduce Live2D/Rive/Lottie runtime before the persona contract and state mapping are stable.
- Do not block Phase 5-A on final polished art.
- Use this visual baseline as a direction for original assets, not as a requirement for exact illustration quality.

### Critical Rules

1. **Persona must not change research logic.** Changing persona must not change scientific claims, evidence rules, provider behavior, retrieval, or reading logic. Persona only affects: presentation, task narration, labels, visual state expression, and copywriting tone.

2. **No hardcoded strings in UI.** Future code should route user-facing strings through the active PetCopywritingPack. Existing hardcoded strings like "咕咕阅读" should be migrated to persona-driven copy.

3. **At least two personas.** The default gugu penguin persona (cute tone) must remain. At least one professional/minimal persona must exist as a validation target.

4. **No IP infringement.** Built-in default assets must be original, placeholder, or permissively licensed. The project may be inspired by the broad appeal of cute internet penguin-like mascots, but must not copy or closely imitate any existing game/anime/IP character, asset, name, pose, or distinctive design. See the Default Gugu Penguin Visual Baseline section above for asset/IP rules.

5. **No marketplace.** Phase 5 does not build a skin marketplace, custom skin upload, or skin editor. Future custom import should be possible but is not part of Phase 5 MVP.

6. **No complex animation runtime.** Do not add Live2D, Rive, Lottie, or similar complex animation runtimes before the persona contract is stable and the basic visual/motion placeholders work. Phase 5 uses static or minimal animated assets with simple CSS/React transitions.

### Phase 5-A: Pet Persona Contract & Layout Stabilization

Goal: Create a stable product/persona contract before implementing visual polish.

Scope:
- Define PetPersona / PetSkin / PetCopywritingPack concepts in documentation and schemas
- Stabilize where the pet appears in the layout: Home, Document Detail, Reading Result, Ask This Paper, Project Archive
- Keep the default gugu penguin persona
- Add at least one professional/minimal persona as a validation target

Do not:
- Build a marketplace; implement uploaded custom skins; add complex animation runtime; clone any existing IP character

Acceptance:
- Future implementation can switch pet name/copy/state feedback without breaking research functions
- Documentation clearly separates visual skin, motion set, copywriting pack, and task state

### Phase 5-B: Pet State & Task Feedback Polish

Goal: Make task progress understandable without opening developer diagnostics.

Scope:
- Define pet states: idle, importing, parsing, reading, thinking, recommending, done, warning, error, resting
- Map each state to: visual/motion placeholder, user-facing message, task trigger, fallback/error behavior
- Ensure reading, ask-this-paper, and archive recommendation all use consistent task feedback

Do not:
- Expose raw provider diagnostics in normal UI
- Hide real failures behind cute messages
- Turn task feedback into a toy system

Acceptance:
- User can understand what is happening during import/read/ask/archive
- Failure states provide next actions
- Developer diagnostics remain hidden by default

### Phase 5-C: Onboarding / First-run MVP Flow

Goal: Build the first emotional connection and guide the user to the first successful paper reading.

Scope:
- First-run welcome; persona style selection; provider configuration guidance
- First PDF import guidance; explanation of evidence-grounded reading
- First successful quick/deep reading path

Recommended flow: Welcome → choose persona style → configure provider → import first PDF → gugu explains reading process → show first result

Do not:
- Force users into advanced settings; expose internal trace during onboarding
- Require command line, Docker, Python, or config-file editing

Acceptance:
- New user can understand what to do next
- Onboarding supports both cute companion style and more professional style
- The flow reinforces trust: evidence refs, local data, and uncertainty handling

### Phase 5-D: Internal MVP Packaging Smoke

Goal: Confirm the product behaves like an installable internal MVP, not a dev-only demo.

Scope:
- Windows package smoke; first-run persistence; provider config persistence
- Persona config persistence; import/read/ask/archive persistence across restart
- Friendly error coverage; internal feedback entry

Acceptance:
- Install/start/import/read/ask/archive/restart flow works
- User data persists after restart
- No developer panel is required for normal use
- Failures have understandable next steps

### Phase 5-D2: Internal MVP Release Hardening (2026-05-14)

Goal: Prepare the accepted D1 MVP for safe internal distribution and open-source-adjacent cleanup. No product feature changes.

Scope:
- Strengthen .gitignore (added `apps/backend/tmp/` and `open_source_release/`)
- Fixed `release_preflight.py` scoping bug in `check_package_roots` (stale `path` variable outside loop)
- Rewrote `README.md` from Phase 0 content to current MVP state (installation, provider config, data storage, uninstall, known limitations, troubleshooting)
- Created `docs/TROUBLESHOOTING.md` (backend connection, parser readiness, provider config, sidecar startup, keyring, port conflicts, logs)
- Reviewed and aligned `docs/PACKAGED_SMOKE_CHECKLIST.md` with D1 acceptance results
- Sanitized local machine path from `CHANGELOG_AGENT.md`
- Release preflight passes with 0 failures (92 expected build-artifact warnings)

Files changed:
- `.gitignore` — added `apps/backend/tmp/` and `open_source_release/`
- `scripts/release_preflight.py` — fixed check_package_roots scoping bug
- `README.md` — complete rewrite for current MVP
- `docs/TROUBLESHOOTING.md` — new troubleshooting guide
- `docs/PACKAGED_SMOKE_CHECKLIST.md` — D2 review note added
- `CHANGELOG_AGENT.md` — sanitized local path

Do not:
- Modify reading pipeline, PDF parser, provider logic, Ask This Paper
- Modify pet persona or mini pet behavior
- Add new product features
- Bundle user data, API keys, local PDFs, SQLite databases, logs, or build artifacts

### Phase 5 Anti-Drift Rules

Stop or ask for clarification if a task tries to:
- Build a pet marketplace
- Build a full skin editor
- Add Live2D/Rive/Lottie runtime before the persona contract is stable
- Introduce cloud sync/community sharing
- Implement pet leveling, coins, affection points, or gamified progression beyond minimal milestone text
- Clone "Endfield penguin", "administrator penguin", or any existing IP look
- Rewrite reading/evidence/backend logic while doing pet UI work
- Expose developer diagnostics in the main user flow
- Add LangGraph/Celery/MCP/agent scheduler under the name of Phase 5 polish

### Recommended Claude Code Task Prompts for Phase 5

#### Phase 5-A Coding Prompt Template

```
Current phase: Phase 5-A — Pet Persona Contract & Layout Stabilization
Task goal: Implement PetPersona schema, PetCopywritingPack schema, PetSkin schema, persona config persistence, and default persona; wire layout so pet appears consistently across Home/DocumentDetail/ReadingResult/AskThisPaper/ProjectArchive.
Allowed scope: apps/backend/research_pet/schemas/persona.py, repositories/persona_repo.py, services/persona_service.py, api/persona.py; apps/desktop/src/config/persona.ts, features/pet/copywriting.ts; existing page layout adjustments.
Forbidden scope: No animation runtime (Live2D/Rive/Lottie), no marketplace, no skin editor, no IP-copying assets, no reading/evidence/backend logic changes.
Implementation requirements: PetPersona/PetCopywritingPack/PetSkin Pydantic schemas, JSON persistence, API endpoints, TypeScript types, persona-driven copy for at least top 3 user-facing strings.
Required tests: Backend tests for persona CRUD, copywriting resolution; frontend tests for persona-driven string resolution.
Acceptance gates: Switching persona changes labels/messages but not research output; two personas exist (default cute + professional minimal); layout positions pet consistently.
Expected output: Inspection Summary, Files Changed, Design Decisions, Tests Run, Remaining Risks, PROJECT_MAP.md update.
```

#### Phase 5-B Coding Prompt Template

```
Current phase: Phase 5-B — Pet State & Task Feedback Polish
Task goal: Implement complete pet state machine: idle/importing/parsing/reading/thinking/recommending/done/warning/error/resting; map each state to visual placeholder + copywriting message + task trigger; wire into all import/read/ask/archive pipelines.
Allowed scope: apps/desktop/src/features/pet/PetStateDisplay.tsx, petStateMachine.ts; apps/backend/research_pet/services/persona_service.py (state-to-message mapping); existing page components (state display integration).
Forbidden scope: No raw diagnostics in normal UI; no hiding real failures behind cute messages; no gamification (leveling/coins/affection); no complex animation runtime.
Implementation requirements: Consistent task feedback across import/read/ask/archive; failure states show next-action buttons; all user-facing messages route through PetCopywritingPack.
Required tests: Frontend tests for state-to-message mapping, state transitions; backend tests for task state → feedback mapping.
Acceptance gates: User can understand what is happening during all operations; failure states provide actionable next steps; developer diagnostics hidden by default.
Expected output: Inspection Summary, Files Changed, Design Decisions, Tests Run, Remaining Risks, PROJECT_MAP.md update.
```

#### Phase 5-C Coding Prompt Template

```
Current phase: Phase 5-C — Onboarding / First-run MVP Flow
Task goal: Build first-run onboarding: welcome screen → persona selection → provider setup guide → first PDF import guide → gugu explains reading process → first reading success.
Allowed scope: apps/desktop/src/pages/OnboardingPage.tsx; apps/backend/research_pet/api/onboarding.py, services/onboarding_service.py; onboarding-related frontend components; App.tsx routing for onboarding.
Forbidden scope: No advanced settings exposure during onboarding; no internal trace display; no command-line/Docker/Python/config-file requirements; no reading/evidence logic changes.
Implementation requirements: Flow detection (first-run check); persona style selection (cute/academic/minimal); provider config guidance with test connection; first PDF import with drag-drop explanation; evidence-grounded reading explanation; onboarding completion state persisted.
Required tests: Frontend tests for onboarding flow states; backend tests for first-run detection and completion persistence.
Acceptance gates: New user understands what to do next; onboarding supports both cute and professional styles; flow reinforces trust in evidence refs, local data, and uncertainty handling.
Expected output: Inspection Summary, Files Changed, Design Decisions, Tests Run, Remaining Risks, PROJECT_MAP.md update.
```

#### Phase 5-D Coding Prompt Template

```
Current phase: Phase 5-D — Internal MVP Packaging Smoke
Task goal: Verify and harden packaged Windows app: installer smoke, first-run persistence, provider config persistence, persona config persistence, import/read/ask/archive persistence across restart, friendly error coverage, internal feedback entry.
Allowed scope: Tauri config verification; sidecar lifecycle hardening; error boundary components; persistence verification scripts; packaging smoke documentation.
Forbidden scope: No new features; no reading/evidence logic changes; no complex animation; no cloud sync.
Implementation requirements: Windows installer verified; all config/artifacts persist after restart; friendly errors for provider down/PDF corrupt/network lost; feedback entry mechanism (e.g., simple form or file write).
Required tests: Manual smoke checklist (install/start/import/read/ask/archive/restart); automated persistence tests if feasible.
Acceptance gates: Install → start → import → read → ask → archive → restart → all data persists; no developer panel required for normal use; failures have understandable next steps.
Expected output: Smoke test report, Files Changed, Known Issues, PROJECT_MAP.md update.
```

### Phase 1 Manual Acceptance (2026-05-11)

Verdict: PASS.

Manual acceptance summary:

```text
1. PDF import and parse work.
2. Document save/delete work.
3. Backend persistence survives restart.
4. Text preview displays extracted content.
```

Known non-blocking risks:

```text
- Current chunking is page-aware/page-level and may need adaptive refinement for Phase 2/3.
- Table/figure/layout-aware extraction is not implemented.
- These are non-blocking because baseline Phase 1 only requires PyMuPDF text extraction
  and chunk generation, while complex OCR and self-developed element parser are explicitly
  out of scope.
```

Next recommendation:

```text
- Move to Phase 2 Provider + Quick Summary.
- Before Phase 3 Evidence Layer, add adaptive chunking diagnostics and consider
  token/section-aware chunking.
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
# Backend clean install from repo root
python -m venv .venv
./.venv/bin/python -m pip install --upgrade pip
./.venv/bin/python -m pip install -r requirements.txt
./.venv/bin/python -m pip install -r requirements-dev.txt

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

# Windows release sidecar build and Tauri package
cd apps/desktop
npm run build:backend
npm run tauri build
```

Note: In Phase 0 dev mode, the Python backend is started manually before the frontend. The Vite dev server proxies `/api` requests to `http://127.0.0.1:18080`.

Windows PowerShell equivalents are documented in `README.md`.

## 10. Dependency and Review Status

2026-05-10 Codex review findings:

- Added root `requirements.txt` and `requirements-dev.txt` for quick backend setup.
- Kept backend runtime dependencies minimal for the implemented Phase 0 code: FastAPI, Uvicorn, Pydantic v2, and pydantic-settings.
- Removed unused optional dependency drift from `apps/backend/pyproject.toml`: no `uvicorn[standard]`, no `PyYAML`, and no `pytest-asyncio` until code/tests actually require them.
- Removed raw fetch error text from the normal `HomePetPage` UI so developer diagnostics stay hidden by default.
- Verified `py -3.11 -m pip install --dry-run -r requirements.txt` and `requirements-dev.txt` resolve against the local Python 3.11 environment.
- `.gitignore` now excludes pytest/cache/tool output, egg-info, local temp directories, logs, SQLite/DB files, PDFs, local env files, build output, and user-data directories.
- `apps/backend/research_pet.egg-info/` is tracked generated metadata. It was updated for dependency consistency in this pass, but should be removed from version control in a follow-up cleanup with explicit approval.
- `npm ls --depth=0` succeeds and `package.json` matches the checked-in `package-lock.json` top-level dependency set.
- No committed logs, SQLite/DB files, PDF samples, `.env` files, or obvious secrets were found. Secret-like strings found by `git grep` are config/docs placeholders only.

Review commands run:

```text
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
  failed: sandbox/package index unavailable; escalation review timed out twice.

py -3.11 -m pip install --dry-run -r requirements.txt
  passed: all runtime requirements satisfied locally.

py -3.11 -m pip install --dry-run -r requirements-dev.txt
  passed: all dev/test requirements satisfied locally.

py -3.11 -m pytest tests -q -p no:cacheprovider
  passed: 7 passed.

py -3.11 -c "from research_pet.main import app; ..."
  passed: app imports and exposes /api/health/live, /api/health/ready, /api/config/status.

TestClient health/config smoke with RP_APP_DATA_DIR=apps/backend/tmp/health-smoke
  passed: live ok, ready true, config status redacted.

npm ls --depth=0
  passed: installed frontend dependency tree is coherent.

npx tsc --noEmit
  passed: TypeScript clean.

npm run test -- --run
  failed: Vite/Vitest cannot spawn esbuild from Node child_process in this sandbox (EPERM); escalation review timed out twice.

npm run build --if-present
  failed: same esbuild spawn EPERM after TypeScript phase.

cargo check
  failed: sandbox denied writing Rust build metadata under src-tauri/target; escalation review timed out twice.
```

## 11. Release Sidecar Packaging

Actual Tauri/release paths discovered on 2026-05-10:

```text
Tauri directory: <repo-root>/apps/desktop/src-tauri
Tauri config: <repo-root>/apps/desktop/src-tauri/tauri.conf.json
Package.json: <repo-root>/apps/desktop/package.json
Release exe: <repo-root>/apps/desktop/src-tauri/target/release/research-pet.exe
Release deps exe: <repo-root>/apps/desktop/src-tauri/target/release/deps/research_pet.exe
Rust target triple: x86_64-pc-windows-msvc
```

Current Tauri config state:

```text
productName: Research Pet
build.beforeDevCommand: npm run dev
build.beforeBuildCommand: npm run build && npm run build:backend
build.frontendDist: ../dist
bundle.externalBin: binaries/research-pet-backend
bundle.icon: icons/32x32.png, icons/128x128.png, icons/128x128@2x.png, icons/icon.ico, icons/icon.icns
bundle.resources: []
app.security.csp: null
```

Sidecar implementation state:

```text
Backend PyInstaller entrypoint: apps/backend/research_pet/sidecar.py
Sidecar build script: scripts/build_backend_sidecar.ps1
Tauri externalBin source expected by build: apps/desktop/src-tauri/binaries/research-pet-backend-x86_64-pc-windows-msvc.exe
Direct release smoke sidecar copy expected by runtime: apps/desktop/src-tauri/target/release/binaries/research-pet-backend.exe
Rust startup: apps/desktop/src-tauri/src/lib.rs calls sidecar::start_backend during setup.
Rust shutdown: close-requested window event calls sidecar::stop_backend and exits the app; RunEvent::ExitRequested and RunEvent::Exit also call stop_backend; BackendSidecarState also kills any remaining owned child on drop.
```

Sidecar import fix on 2026-05-10:

```text
Root cause: apps/backend/research_pet/sidecar.py previously used a string ASGI target such as research_pet.main:app, so PyInstaller could miss research_pet.main during static analysis.
Exact fix: sidecar.py now directly imports from research_pet.main import app and passes the app object to uvicorn.run(app, ...).
Build script fix: scripts/build_backend_sidecar.ps1 passes --paths <repo-root>/apps/backend and --collect-submodules research_pet to PyInstaller.
Public API behavior: unchanged.
Tauri lifecycle behavior: unchanged in this pass.
```

Parser packaging fix on 2026-05-14 (Phase 5-D1):

```
Root cause: fitz (PyMuPDF) is imported lazily inside a try/except block at
document_service.py:135 and :243. PyInstaller static analysis cannot detect
lazy imports, so the packaged backend EXE was missing the fitz C extension
module. On a clean machine without PyMuPDF installed, import fitz fails →
PARSER_NOT_AVAILABLE error → parse/chunks/quick/deep/ask all unavailable.

Exact fix (scripts/build_backend_sidecar.ps1):
  - Added --hidden-import=fitz --hidden-import=fitz._fitz
  - Added --collect-binaries pymupdf
  These trigger PyInstaller's built-in pymupdf hook and ensure the _fitz.pyd
  C extension and dependent DLLs are included in the packaged EXE.

Parser availability diagnostics (apps/backend/research_pet/api/health.py):
  - /api/health/ready now includes a "parser" check (import fitz + version).
  - New /api/health/parser-check endpoint for packaged smoke testing.
  - _check_parser() helper returns {parser_available, parser_version, parser_binding}.

Error diagnostics (apps/backend/research_pet/services/document_service.py):
  - PARSER_NOT_AVAILABLE error now includes the module name (fitz/PyMuPDF).
  - ImportError is logged with full exception details for troubleshooting.

Backend tests: 227/227 pass.

Public API behavior: /api/health/ready gains a new "parser" check key.
  /api/health/parser-check is a new endpoint. Existing endpoints unchanged.
```

Uninstall data-deletion policy fix on 2026-05-14 (Phase 5-D1):

```
Root cause: The NSIS uninstaller "delete app data" checkbox deleted
  %APPDATA%\com.researchpet.app (BUNDLEID-derived), but the backend stored
  data at %APPDATA%\ResearchPet (hardcoded in config.py). The directory
  the uninstaller tried to delete never existed, so saved data survived
  "delete data" uninstall — misleading the user.

Naming chain (now consistent):
  Tauri identifier (tauri.conf.json) = "com.researchpet.app"
  NSIS BUNDLEID = "com.researchpet.app"
  NSIS delete-data target = $APPDATA\com.researchpet.app
  Backend data dir (config.py) = %APPDATA%\com.researchpet.app  ← aligned

Exact fix (apps/backend/research_pet/core/config.py):
  - _get_default_data_dir() subfolder changed from "ResearchPet" to
    "com.researchpet.app" with a comment explaining the BUNDLEID alignment
    requirement.
  - macOS and Linux paths updated similarly.

Known limitation (documented in RELEASE_POLICY.md):
  - API keys in Windows Credential Manager (keyring service name
    "research-pet-provider-api-key") survive "delete app data" uninstall.
    This is an OS-level credential isolation limitation. Manual removal
    instructions provided for Windows/macOS/Linux.

Docs updated:
  - docs/RELEASE_POLICY.md: data dir paths, keyring limitation, manual
    cleanup instructions per OS.
  - docs/PACKAGED_SMOKE_CHECKLIST.md: 7 new uninstall/reinstall checks.

Backend tests: 227/227 pass.
```

Release frontend connectivity fix on 2026-05-10:

```text
Manual pre-fix state: release exe started the sidecar and PowerShell health checks passed, but the release frontend still showed backend connection failed.
Root cause: apps/desktop/src/config/api.ts hardcoded the API base URL to /api. Dev mode worked only because Vite proxies /api to http://127.0.0.1:18080; packaged Tauri release has no Vite proxy.
Exact frontend fix: apps/desktop/src/config/api.ts now centralizes URL construction. Dev mode keeps /api; production/Tauri release defaults to http://127.0.0.1:18080/api. apps/desktop/src/api/client.ts now uses apiUrl(...) for all health/config calls.
Exact backend compatibility fix: apps/backend/research_pet/main.py CORS allow_origins now includes http://tauri.localhost in addition to existing localhost/Tauri origins.
Tauri CSP result: apps/desktop/src-tauri/tauri.conf.json has app.security.csp set to null, so no connect-src change was needed for http://127.0.0.1:18080.
Public API behavior: unchanged.
```

Tauri icon packaging fix on 2026-05-10:

```text
Root cause: apps/desktop/src-tauri/tauri.conf.json did not declare bundle.icon, and the standard Tauri icon set under apps/desktop/src-tauri/icons was incomplete.
Icon files added or regenerated: icons/32x32.png, icons/128x128.png, icons/128x128@2x.png, icons/icon.ico, icons/icon.icns, icons/icon.png.
Exact config fix: bundle.icon now explicitly references the existing PNG, ICO, and ICNS files.
Scope: packaging assets/config only; no frontend, backend, API, or sidecar lifecycle behavior changed.
```

Release sidecar lifecycle cleanup fix on 2026-05-10:

```text
Manual pre-fix state: release exe started the backend sidecar, PowerShell health checks passed, and the release frontend connected, but port 18080 remained LISTENING after closing the app.
Root cause: sidecar shutdown depended on the window close hook and Drop guard only. App-level Tauri exit events were not hooked, stop_backend did not wait for port release, and there was no Windows process-tree fallback for the owned sidecar PID. If startup finds an already-listening backend, no owned child handle is stored and cleanup intentionally cannot stop that unrelated process.
Exact Rust fix: apps/desktop/src-tauri/src/sidecar.rs keeps the owned CommandChild in BackendSidecarState, makes stop_backend idempotent, clears the stored handle, kills the owned child, invokes taskkill /T /F for the owned PID on Windows when the port is still listening, and waits up to 3 seconds for port 18080 to release.
Lifecycle hooks fixed: apps/desktop/src-tauri/src/lib.rs calls stop_backend on main window CloseRequested, then app_handle.exit(0); the app run loop also calls stop_backend on RunEvent::ExitRequested and RunEvent::Exit.
Tray behavior: no tray or hide-to-tray path was found in apps/desktop/src-tauri/src.
Scope: Tauri lifecycle only; frontend API behavior and backend API behavior unchanged.
```

Backend orphan process cleanup hardening on 2026-05-10:

```text
Manual pre-fix state: after the previous Tauri-only cleanup, closing the release app still left backend.exe / research-pet-backend in Task Manager and port 18080 remained LISTENING.
Root cause: the previous fix still depended on Rust cleanup reliably reaching the actual listener process. It did not include a backend self-watchdog, did not always run taskkill for the stored PID after child.kill(), and did not safely identify and kill a verified Research Pet backend listener if the stored PID was not the process still holding port 18080.
Exact Tauri fix: apps/desktop/src-tauri/src/sidecar.rs now passes --parent-pid <tauri_pid> to the sidecar, logs spawned PID and parent PID, logs stop_backend calls and owned PID at stop time, always runs taskkill /PID <stored_pid> /T /F on Windows after child.kill(), polls port 18080 for up to 3 seconds, and only falls back to killing the listener PID when netstat plus process metadata identify it as research-pet-backend or a backend executable under the packaged binaries directory.
Exact backend fix: apps/backend/research_pet/sidecar.py now starts a sidecar-only parent-process watchdog when --parent-pid is provided. If the Tauri parent disappears before cleanup runs, the backend exits itself via os._exit(0). Direct sidecar smoke without --parent-pid remains supported.
Lifecycle hooks covered: main window CloseRequested, RunEvent::ExitRequested, RunEvent::Exit, and BackendSidecarState::drop.
PID match status: not verified in this sandbox because no backend listener was present and Get-CimInstance Win32_Process is denied here. Manual smoke must record whether the post-close listener PID matched the stored sidecar PID or a child/grandchild.
Scope: process lifecycle only; frontend API behavior and backend API behavior unchanged.
```

Final Phase 0 acceptance result recorded on 2026-05-10:

```text
Final Phase 0 status: PASS with minor documented risks.

Dev frontend startup result:
  PASS. apps/desktop npm run dev starts the Vite frontend on port 1420.

Dev backend startup result:
  PASS. apps/backend backend starts on 127.0.0.1:18080 and serves the Phase 0 health/config API.

Release exe path:
  <repo-root>/apps/desktop/src-tauri/target/release/research-pet.exe

Backend sidecar auto-start result:
  PASS. Launching the release exe starts the packaged backend sidecar automatically; no manual Python backend startup is required.

Frontend backend-ready visual result:
  PASS. The packaged frontend displays the backend-ready state instead of backend connection failed.

/api/health/live result:
  PASS. http://127.0.0.1:18080/api/health/live returns ok.

/api/health/ready result:
  PASS. http://127.0.0.1:18080/api/health/ready returns ready with user-data/log readiness checks passing.

/api/config/status result:
  PASS. http://127.0.0.1:18080/api/config/status returns HTTP 200 with safe/redacted config status.

User data directory path:
  %APPDATA%\ResearchPet
  Default formula: %APPDATA%\ResearchPet on Windows unless RP_APP_DATA_DIR overrides it.

Log directory path:
  %APPDATA%\ResearchPet\logs
  Default formula: %APPDATA%\ResearchPet\logs on Windows unless RP_APP_DATA_DIR overrides the data root.

Multi-round close test result:
  PASS. Repeated release launch-close cycles completed without leaving the backend sidecar running.

backend.exe residual process result:
  PASS. After normal app close, backend.exe / research-pet-backend was absent from Task Manager/process inspection.

Port 18080 release result:
  PASS. After normal app close, netstat -ano | findstr :18080 showed no LISTENING entry.

Remaining follow-up:
  Installer bundle smoke remains if NSIS/MSI was not fully verified end to end. This is a packaging distribution follow-up, not a blocker for the Phase 0 local release exe acceptance.
```

Release-sidecar verification results:

```text
Recursive src-tauri discovery
  passed: only <repo-root>/apps/desktop/src-tauri found.

Recursive Tauri config discovery
  passed: only <repo-root>/apps/desktop/src-tauri/tauri.conf.json found.

Recursive target/release exe discovery
  passed: primary release exe is <repo-root>/apps/desktop/src-tauri/target/release/research-pet.exe.

Get-NetTCPConnection for ports 1420 and 18080
  passed: no listening processes returned.

py -3.11 -m PyInstaller --version
  passed: PyInstaller 6.20.0 is installed in the local Python 3.11 environment.

py -3.11 -m pip install pyinstaller>=6
  no longer needed for this local environment.

py -3.11 -c "from research_pet.sidecar import app, main; ..."
  passed: imported Research Pet app, found /api/health/live, and no longer relies on the string ASGI import.

FastAPI TestClient smoke through research_pet.sidecar.app
  passed: /api/health/live returned {"status":"ok"}; /api/health/ready and /api/config/status returned HTTP 200.

cd apps/desktop; npm run build:backend
  failed in this sandbox: the npm-launched PyInstaller process cannot write apps/backend/tmp/pyinstaller/sidecar-build/spec/research-pet-backend.spec.

powershell -NoProfile -ExecutionPolicy Bypass -File scripts\build_backend_sidecar.ps1
  failed in this sandbox after PyInstaller analyzed research_pet: Windows EndUpdateResourceW returned access denied while finalizing the exe.

Escalated build attempts
  failed to run: automatic permission approval review timed out for npm run build:backend and for the direct build script.

cargo check
  failed after externalBin wiring because Tauri build requires apps/desktop/src-tauri/binaries/research-pet-backend-x86_64-pc-windows-msvc.exe to exist.

py -3.11 -m pytest tests -q -p no:cacheprovider
  passed: 7 backend tests.

npx tsc --noEmit
  passed: frontend TypeScript clean.

Release frontend connectivity verification on 2026-05-10:

netstat -ano | findstr :1420
  returned a false positive on 127.0.0.1:14201 owned by QQLiveService; exact Get-NetTCPConnection -LocalPort 1420 returned no listener.

netstat -ano | findstr :18080
  found an old research-pet-backend.exe on port 18080; stopped PID 26588 for a clean smoke setup.

Get-NetTCPConnection -LocalPort 1420 and 18080
  passed after cleanup: no exact listeners.

py -3.11 -c "from fastapi.testclient import TestClient; ..."
  passed: /api/health/live with Origin http://tauri.localhost returned HTTP 200 and access-control-allow-origin: http://tauri.localhost.

npx tsc --noEmit
  passed: frontend TypeScript clean after adding Vite import.meta.env types.

npm run test -- --run src/api/client.test.ts
  failed in this sandbox: Vite/Vitest could not spawn esbuild (EPERM); escalated approval review timed out twice.

cd apps/desktop; npm run build:backend
  failed in this sandbox: PyInstaller could not write apps/backend/tmp/pyinstaller/sidecar-build/spec/research-pet-backend.spec; escalated approval review timed out twice.

cd apps/desktop; npm run build
  failed after TypeScript: Vite could not spawn esbuild (EPERM); escalated approval review timed out.

cd apps/desktop; npm run tauri build
  failed because beforeBuildCommand runs npm run build, which failed at Vite/esbuild spawn EPERM.

Tauri icon packaging verification on 2026-05-10:

apps/desktop/src-tauri/icons/icon.ico
  passed: file exists and has an ICO header with three embedded image entries.

tauri.conf.json bundle.icon path check
  passed: all configured paths exist under apps/desktop/src-tauri.

cd apps/desktop; npm run tauri build
  failed before bundling in this sandbox: beforeBuildCommand runs npm run build, and Vite could not spawn esbuild (EPERM). The previous error "Couldn't find a .ico icon" did not appear in this run.

cd apps/desktop; npm run tauri build with escalation
  failed to run: automatic permission approval review timed out twice.

Tauri sidecar lifecycle cleanup verification on 2026-05-10:

Get-NetTCPConnection -LocalPort 18080 -ErrorAction SilentlyContinue
  passed: no exact listener returned before local verification.

cargo fmt --check
  passed.

git diff --check -- apps/desktop/src-tauri/src/sidecar.rs apps/desktop/src-tauri/src/lib.rs
  passed.

cargo check
  failed before Rust type-checking: tauri-build hit Windows access denied while writing build metadata under apps/desktop/src-tauri/target/debug/build. Escalated retry did not run because automatic permission approval review timed out.

Release close smoke
  not run in this sandbox. Required outside-sandbox verification remains: rebuild backend sidecar, rebuild Tauri release, launch apps/desktop/src-tauri/target/release/research-pet.exe, verify /api/health/live, close the app with the same manual close method, then confirm netstat -ano | findstr :18080 has no LISTENING entry.

Backend orphan process cleanup verification on 2026-05-10:

Get-NetTCPConnection -LocalPort 18080 -ErrorAction SilentlyContinue
  passed: no exact listener returned before local verification.

netstat -ano | findstr :18080
  passed: no matching listener returned before local verification.

py -3.11 -B -c "import ast, pathlib; ast.parse(pathlib.Path('apps/backend/research_pet/sidecar.py').read_text(encoding='utf-8'))"
  passed: sidecar.py parses without writing bytecode.

py -3.11 -B -c "import os, sys; sys.path.insert(0, 'apps/backend'); from research_pet.sidecar import parse_args, is_process_alive; ..."
  passed: sidecar imports, parse_args default parent_pid is None, and is_process_alive(os.getpid()) returns True.

py -3.11 -B -c "import sys, time; sys.path.insert(0, 'apps/backend'); from research_pet.sidecar import start_parent_watchdog; start_parent_watchdog(999999); time.sleep(2); print('still alive')"
  passed: watchdog detected the missing parent pid and exited before printing "still alive".

py -3.11 -B -c "import os, sys, time; sys.path.insert(0, 'apps/backend'); from research_pet.sidecar import start_parent_watchdog; start_parent_watchdog(os.getpid()); time.sleep(0.2); print('self-ok')"
  passed: watchdog ignored self parent pid and the process remained alive.

py -3.11 -m pytest tests -q -p no:cacheprovider
  passed: 7 backend tests.

cargo fmt --check
  passed.

git diff --check -- apps/desktop/src-tauri/src/sidecar.rs apps/desktop/src-tauri/src/lib.rs apps/backend/research_pet/sidecar.py PROJECT_MAP.md
  passed.

cargo check
  failed before Rust type-checking: tauri-build hit Windows access denied while writing build metadata under apps/desktop/src-tauri/target/debug/build. Escalated retry did not run because automatic permission approval review timed out.

npm run build:backend
  failed in this sandbox: PyInstaller could not write apps/backend/tmp/pyinstaller/sidecar-build/spec/research-pet-backend.spec. Escalated retry did not run because automatic permission approval review timed out.

Get-CimInstance Win32_Process backend PID inspection
  failed in this sandbox with access denied, so PID parent/child matching must be recorded during manual release smoke outside the sandbox.

Release close smoke
  not run in this sandbox because the sidecar rebuild is blocked by PyInstaller write permissions and cargo check/build is blocked by Tauri target permissions. Required outside-sandbox verification remains: rebuild backend sidecar, rebuild Tauri release, launch apps/desktop/src-tauri/target/release/research-pet.exe, record backend PID/ParentProcessId/CommandLine, close the app normally, confirm backend.exe is gone, confirm netstat -ano | findstr :18080 has no LISTENING entry, and repeat launch-close three times.
```

Historical sandbox limitations before final manual acceptance:

```text
The direct sidecar exe smoke was not run because PyInstaller did not produce apps/desktop/src-tauri/binaries/research-pet-backend-x86_64-pc-windows-msvc.exe in this sandbox.
The release exe was not relaunched for final verification after the frontend connectivity fix because the frontend bundle and Tauri release exe could not be rebuilt in this sandbox.
The release exe was not relaunched for final verification after the sidecar lifecycle cleanup because cargo/build/GUI verification is blocked in this sandbox.
The release exe was not relaunched for final verification after the backend orphan cleanup hardening because PyInstaller, cargo, and GUI release verification are blocked in this sandbox.
Superseded by the final manual Phase 0 acceptance result recorded above: release exe launch, sidecar auto-start, frontend ready state, health/config checks, repeated close cycles, residual backend process check, and port 18080 release passed outside the sandbox.
```

## 11-A. Phase 5-D1 Installer Runtime Sidecar Auto-Spawn Fix

Status: implemented (2026-05-14); regression fixed same day; manual installed-runtime smoke pending.

**Regression (2026-05-14):** First patch added invalid `plugins.shell.scope` field to `tauri.conf.json`. This Tauri 2 version's shell plugin schema only accepts `open` at the config level — `scope` is unknown and causes a panic: `PluginInitialization("shell", "Error deserializing 'plugins.shell' within your Tauri configuration: unknown field 'scope', expected 'open'")`.

**Regression fix:**
1. Removed `plugins.shell.scope` from `tauri.conf.json`. Kept `"open": true`.
2. Changed `capabilities/default.json` `shell:allow-spawn` from bare string to scoped permission object with `identifier` + `allow: [{"name": "binaries/research-pet-backend", "sidecar": true}]`.
3. Changed `sidecar.rs` `BACKEND_SIDECAR` from `"binaries/research-pet-backend"` to `"research-pet-backend"` — Tauri 2 Rust sidecar API expects the sidecar filename, not the full externalBin path.

**Root cause (original):** Installed runtime Tauri sidecar auto-spawn was silently failing. The backend binary itself is valid (manual launch works). The blocker is Tauri 2 shell plugin configuration, not bundling.

**Primary:** Missing shell plugin sidecar scope in `tauri.conf.json`. The shell plugin only had `"open": true` (URL opening). Tauri 2's shell plugin requires the sidecar to be explicitly scoped for spawn. In dev mode, Tauri resolves sidecars directly from `src-tauri/binaries/` and may bypass scope checks; in production (installed app), the scope check is enforced and spawn is denied.

**Secondary:** Missing `shell:allow-spawn` in `capabilities/default.json`. Only `shell:allow-open` was present.

**Contributing:** Spawn errors went to `eprintln!()` (stderr), invisible in a Windows GUI app. No file-based log existed.

NSIS installer verification (from generated `target/release/nsis/x64/installer.nsi` line 640):
```
File /a "/oname=research-pet-backend.exe" "...\src-tauri\binaries\research-pet-backend-x86_64-pc-windows-msvc.exe"
```
The NSIS bundler places `research-pet-backend.exe` directly in `$INSTDIR` next to `research-pet.exe`. Wix/MSI bundler (from `main.wxs`) names it `research_pet_backend.exe`. Both are correct Tauri 2 bundler behavior — the runtime sidecar resolver handles these names transparently when scope/permissions are correct.

### Naming chain (all consistent)

| Component | Value |
|---|---|
| PyInstaller `--name` | `research-pet-backend` |
| Build script triple copy | `binaries/research-pet-backend-x86_64-pc-windows-msvc.exe` |
| `tauri.conf.json` `externalBin` | `binaries/research-pet-backend` |
| `sidecar.rs` `BACKEND_SIDECAR` | `research-pet-backend` (filename only; Tauri API expects sidecar name, not externalBin path) |
| Rust host triple | `x86_64-pc-windows-msvc` |
| NSIS installed name | `research-pet-backend.exe` |
| MSI installed name | `research_pet_backend.exe` |

### Files changed

- `apps/desktop/src-tauri/tauri.conf.json`: Added `plugins.shell.scope` with `{"name": "binaries/research-pet-backend", "sidecar": true}`.
- `apps/desktop/src-tauri/capabilities/default.json`: Added `"shell:allow-spawn"`.
- `apps/desktop/src-tauri/src/sidecar.rs`: Added `log_sidecar_event()` (writes timestamped diagnostics to `%APPDATA%\ResearchPet\logs\sidecar-startup.log` with `eprintln!` fallback), `sidecar_log_dir()`, `chrono_local_now()`, `is_leap()` helpers. Converted all spawn/lifecycle/error messages in `start_backend`, `stop_backend`, and event handlers to use `log_sidecar_event`. Made `log_sidecar_event` `pub`.
- `apps/desktop/src-tauri/src/lib.rs`: Setup sidecar result uses `log_sidecar_event()` with explicit success/failure messages.

### Commands run

- `rustc -Vv` → host: `x86_64-pc-windows-msvc` (matches build script)
- `cargo check --manifest-path apps/desktop/src-tauri/Cargo.toml` → PASS (8.08s)
- TypeScript `npx tsc --noEmit`: PASS (confirmed at prior baseline)
- Backend full test, Vite/Vitest, Tauri build, PyInstaller sidecar build: all blocked in sandbox

### Manual verification (required after rebuild outside sandbox)

```powershell
# 1. Build backend sidecar and Tauri release
npm run build:backend
npm run tauri build

# 2. Install the app (NSIS or MSI)

# 3. Launch installed research-pet.exe (do NOT manually start backend)

# 4. Verify port listening
netstat -ano | findstr :18080
# Expected: 18080 LISTENING

# 5. Verify processes
Get-CimInstance Win32_Process | Where-Object { $_.Name -match "research-pet" } | Select-Object ProcessId, Name, CommandLine
# Expected: research-pet.exe + research-pet-backend.exe (or research_pet_backend.exe)

# 6. Verify health endpoints
curl http://127.0.0.1:18080/api/health/live
curl http://127.0.0.1:18080/api/health/ready
# Expected: live ok; ready returns ready or actionable not-ready reason

# 7. Exit app from tray → Exit

# 8. Verify backend process cleaned up
Get-CimInstance Win32_Process | Where-Object { $_.Name -match "research-pet-backend" }
# Expected: no results

# 9. Check startup log
type "$env:APPDATA\ResearchPet\logs\sidecar-startup.log"
# Expected: spawn, lifecycle, and shutdown messages with timestamps

# 10. Verify no user data/logs in install directory
dir "$env:LOCALAPPDATA\Research Pet\logs\"  # should not exist or be empty
```

### Acceptance gates

1. Installed app auto-starts `research-pet-backend.exe` — verified by netstat + process check.
2. No manual backend launch required.
3. `live` and `ready` endpoints work after installed app startup.
4. Sidecar spawn failure would be logged to `%APPDATA%\ResearchPet\logs\sidecar-startup.log`.
5. No user data/logs written to install directory.
6. Exiting app cleans up sidecar process.
7. Dev mode and portable mode preserved (no config changes that affect non-installer paths).
8. sidecar.rs line count: 597 (over 500-line threshold; logging helpers and Windows process identification in same file; split deferred to future cleanup).

No backend data directory policy changes. No install-directory user data. No provider/reading/evidence/import/onboarding/pet UI changes. No new frameworks.

## 11-B. Phase 5-D1 Release Data Policy and Preflight

Status: policy/preflight implemented; packaged runtime manual smoke pending.

Files added/updated:
- `docs/RELEASE_POLICY.md`: portable Windows package preference, optional installer stance, OS user-data directory policy, uninstall/delete-app retention behavior, explicit reset/delete requirement, provider/API key privacy policy, and release package exclusions.
- `docs/PACKAGED_SMOKE_CHECKLIST.md`: manual packaged runtime smoke checklist covering sidecar auto-start, health endpoints, main/pet/tray behavior, provider persistence, import/quick/deep/ask regressions, zh-CN output, DeepSeek fallback, user-data isolation, and orphan-process cleanup.
- `scripts/release_preflight.py`: read-only preflight runnable from repo root. It checks secret config filenames, non-placeholder provider key assignments, key-like strings, local machine paths, data/runtime directories, PDFs outside approved fixtures, DB/log artifacts, Tauri bundle resources, package/resource paths, and tracked release hazards.
- `.gitignore`: extended with `app.local.yaml`, `config.local.*`, and root `/data/`.
- `requirements-dev.txt` and `apps/backend/pyproject.toml`: added `pytest-mock>=3` because the backend test suite uses the `mocker` fixture.

Release policy decisions recorded:
- Preferred demo artifact is a portable Windows package.
- Installer remains optional and must not block this phase.
- Default user data location is the OS user data directory: `%APPDATA%\ResearchPet` on Windows, `~/Library/Application Support/ResearchPet` on macOS, and `${XDG_DATA_HOME:-~/.local/share}/ResearchPet` on Linux.
- App/install directory is application-only; user data includes PDFs, parsed text, chunks, summaries, reports, project data, provider profiles, SQLite/Chroma runtime stores, logs, cache/export data, and reading outputs.
- Uninstalling or deleting the app keeps user data by default.
- Clear/reset/delete of user data must be explicit and user-triggered. No custom data-directory migration or complex uninstaller was added.
- API keys live in OS secure store or user-local config only; release packages must not include private keys.
- Logs and diagnostics must not contain full API keys.

Packaging/data safety inspection:
- Tauri `bundle.externalBin` intentionally references `binaries/research-pet-backend`.
- Tauri `bundle.resources` is empty, so no local runtime data resources are configured.
- The existing generated sidecar exe under `apps/desktop/src-tauri/binaries/` is ignored and required only for local packaging.
- Existing generated build folders are local-only and must not be included in source/open-source demo packages.
- Old machine-specific path examples in this file were sanitized to `<repo-root>` and `%APPDATA%` placeholders so release preflight can enforce the local-path rule.

Commands and results from this pass:
- `git status --short`: showed only expected modified docs/config plus new release docs/script.
- `git ls-files --others --exclude-standard`: showed only the new release docs/script as untracked.
- `git diff --check`: PASS; warnings only about LF-to-CRLF normalization for `.gitignore` and `requirements-dev.txt`.
- `py -3.11 scripts\release_preflight.py`: PASS with 0 failures and 7 warnings for local generated outputs (`build`, backend/desktop build dirs, generated sidecar exe) plus empty Tauri resources.
- `py -3.11 -m pytest tests -q` from `apps/backend` using system Python: failed due environment mismatch (`mocker` fixture missing and PDF parser not installed on that interpreter).
- `<repo-root>\.venv\Scripts\python.exe -m pytest tests -q` from `apps/backend`: 167 passed, 60 errors; all errors are `fixture 'mocker' not found`. This revealed the missing `pytest-mock` dev dependency.
- `<repo-root>\.venv\Scripts\python.exe -m pip install pytest-mock>=3`: failed in sandbox package index; escalated retry timed out.
- `npm test -- --run` from `apps/desktop`: blocked by Vite/esbuild `spawn EPERM`; escalated retry timed out.
- `npx tsc --noEmit` from `apps/desktop`: PASS.
- `npm run build` from `apps/desktop`: TypeScript phase passed, Vite build blocked by esbuild `spawn EPERM`; escalated retry timed out.
- `npm run tauri build` from `apps/desktop`: failed in `beforeBuildCommand` because Vite/esbuild spawn was blocked; escalated retry timed out.
- `npm run build:backend` from `apps/desktop`: PyInstaller installed but failed writing the generated spec file under backend tmp with access denied; escalated retry timed out.
- `cargo check` from `apps/desktop/src-tauri`: failed writing target metadata with access denied; escalated retry timed out.
- `cargo check` with a fresh target dir under repo tmp: failed creating the tmp directory with access denied.

Manual verification still required:
- Run `py -3.11 -m pip install -r requirements-dev.txt`, then run backend full tests.
- Run frontend Vitest and production build outside the sandbox.
- Run `npm run build:backend` and `npm run tauri build` outside the sandbox.
- Execute `docs/PACKAGED_SMOKE_CHECKLIST.md` against the generated portable/direct runtime artifact.
- Record artifact path, health endpoint results, data/log directory, provider persistence, package data isolation, and orphan-process check results.

## 12. Known Limitations

- Phase 5-D2 release hardening **IN PROGRESS** (2026-05-14). Docs/scripts/ignore hardening pass. No product behavior changes. Release preflight passes (0 failures). README, TROUBLESHOOTING, PACKAGED_SMOKE_CHECKLIST all updated for current MVP.
- Phase 5-D1 packaged smoke **ACCEPTED** (2026-05-14). Manual acceptance: installer EXE launch, frontend-backend connectivity, quick/deep reading, Ask This Paper, uninstall-with-delete-data (clean slate), uninstall-without-delete-data (preserves config + documents). Four root causes fixed: backend data dir mismatch with NSIS delete target, packaged sidecar missing PyMuPDF, PowerShell preflight quoting, PyInstaller argv scalar splatting.
- **Known limitation — OS keyring credentials survive app-data deletion**: NSIS uninstaller cannot delete Windows Credential Manager entries. Provider API keys stored via Tauri keyring plugin survive uninstall even when "delete app data" is checked. Manual cleanup instructions documented in `docs/RELEASE_POLICY.md`.
- Backend full tests need a local unrestricted rerun after installing the newly recorded `pytest-mock>=3` dev dependency.
- Frontend Vitest/Vite, Tauri build, PyInstaller sidecar build, and Cargo check are blocked in this sandbox by subprocess/write permission issues; manual Windows verification is required.
- Final Phase 0 local release exe acceptance passed by manual verification outside this sandbox.
- Installer bundle smoke remains as a follow-up if NSIS/MSI was not fully verified end to end.
- Codex could not rebuild/relaunch the release exe inside this sandbox after the parent-watchdog and listener-fallback changes.
- PyInstaller cannot finalize the Windows exe in this sandbox (`EndUpdateResourceW` access denied).
- `npm run build:backend` is additionally blocked in this sandbox by denied writes to the generated PyInstaller spec file under `apps/backend/tmp/pyinstaller/sidecar-build/spec`.
- Release frontend connectivity passed in final manual acceptance; Codex could not reproduce that release smoke inside this sandbox because Vite cannot spawn esbuild here.
- Tauri icon configuration is fixed in source, but the bundling step could not be reached here because Vite/esbuild failed during `beforeBuildCommand`.
- `cargo check` now requires the generated externalBin sidecar source to exist; run `npm run build:backend` first when PyInstaller is available.
- Frontend tests cover API client and pet state logic; no component-level React tests yet.
- Backend tests cover health and config endpoints (7 tests); service-level tests pending.
- Frontend Vite/Vitest verification is blocked in the current sandbox by Node child_process `spawn EPERM` for esbuild.
- Tauri `cargo check` is blocked in the current sandbox by target/build-script write permissions.
- apps/desktop/src-tauri/src/sidecar.rs is now 597 lines (over the 500-line review threshold) because logging helpers, Windows listener identification, and safe process cleanup share the same file. A split of Windows process helpers into a separate module is deferred to future cleanup if broader scope is allowed.
- Default Windows data-dir smoke cannot write outside the workspace in this sandbox; tests pass when `RP_APP_DATA_DIR` is pointed at a workspace path.
- Root `.venv` currently lacks backend packages; installing into it could not be verified because package-index access was blocked.
- `apps/backend/research_pet.egg-info/` remains tracked generated metadata and should be removed in a focused cleanup.
- PDF import implemented; uses JSON file persistence (no SQLite yet).
- Phase 1 chunking is currently page-aware/page-level and may need adaptive diagnostics plus token/section-aware refinement before the Phase 3 Evidence Layer.
- Table/figure/layout-aware extraction is not implemented; complex OCR and self-developed element parsing remain out of scope for Phase 1.
- API keys are stored via Tauri keyring crate. Windows explicitly enables keyring's `windows-native` backend and stores UTF-8 API keys with `set_password` / `get_password`; `set_secure_key` still verifies a fresh-Entry read-back before returning success. Windows Tauri dev manual smoke passed for save, read-back, restart persistence, and provider test with saved key. macOS/Linux feature behavior was not changed in this narrow Windows fix.
- Provider profiles are persisted as JSON under <data_dir>/config/profiles.json. Backend API manages profiles; frontend uses secure key store for API keys.
- `cargo fmt --check` passed after the Windows keyring password-backend fix. `cargo check` was attempted again during closeout but blocked in this sandbox by Windows access-denied errors in `src-tauri/target`; escalated retries timed out. Vitest is also blocked here by esbuild `spawn EPERM`; TypeScript is clean.
- Temporary `apps/desktop/src-tauri/codex-target-check/` was verified as a Codex-created Cargo target directory, but removal was blocked by approval review timeouts.
- Phase 3-B Deep Reading Report LLM Pipeline implemented: reading report generation, evidence binding, validation, persistence, and API retrieval.
- No database schema yet (JSON file persistence used throughout).
- Context packs are built on-the-fly from chunks (not persisted to a separate directory).
- `services/reading_report_service.py` is 518 lines — slightly over the 500-line threshold; the prompt text and evidence binding logic are candidates for extraction in a future cleanup.
- Frontend report UI (ReadingReport component) integrated into DocumentDetailPage; uses inline styles matching existing patterns.
- **Known risk — empty provider fields**: During manual smoke, POST /api/documents/{id}/read with empty provider/model/api_key caused 500 Internal Server Error. **Fixed in Phase 3-C:** backend validation returns 400 `provider_config_missing` before the LLM call, and frontend guards check for profile + API key before calling /read. Manual smoke with correct provider config confirmed the pipeline works end-to-end. No dedicated unit test for this guard clause (recorded as minor test gap, non-blocking).
- No frontend evidence excerpt/page interaction beyond expand/collapse (Phase 3-D).
- **Phase 4-A Ask This Paper (2026-05-12): Implemented.**
- **Ask This Paper is single-document only** — retrieval and evidence validation never cross document boundaries.
- **Lexical retrieval** (keyword overlap) used for chunk selection — no vector DB or embedding-based search.
- **Evidence validation**: LLM-cited evidence_ids validated against context pack; bogus/unknown IDs removed; answers without valid evidence downgraded to insufficient_evidence.
- **Provider config per-request** — consistent with existing summarize/read patterns; API key passed from frontend secure store.
- **No chat history** — each question is independent; no multi-turn conversation.
- **No streaming** — answer returned as complete response.

### Phase 4-A Manual Review / Follow-up Boundary

Manual testing confirmed that Phase 4-A Ask This Paper is acceptable as an MVP-level single-document evidence-grounded Q&A loop. The UI feedback is normal, answers are grounded in paper content, and insufficient-evidence cases do not intentionally hallucinate unsupported facts.

**Current scope (unchanged):**
- Current-document only — retrieval and evidence validation never cross document boundaries.
- Evidence-grounded RAG (retrieve + cite + validate), not deep academic reasoning.
- Lexical retrieval (keyword overlap); no vector DB or embedding-based search.
- No multi-turn chat history; no streaming; no project/global RAG.

**Token / context cost observation:**

The current Ask implementation may consume a relatively large and stable amount of prompt context per question. This is acceptable for MVP validation. Do **not** fix this now by adding hard `max_chunk` or `max_token` gates — threshold-based budget tuning caused overflow-prone behavior and frequent manual test adjustment in earlier iterations.

Preferred future direction:
1. Add observability before control: track estimated input context size, selected chunk count, provider usage if available, and context-length-exceeded errors.
2. Optimize later through retrieval diagnostics, query-focused chunk/excerpt compression, dynamic budgeting, and provider usage tracking.
3. Do not treat provider prompt caching as a guaranteed cost-control mechanism.

**Reasoning depth observation:**

Ask currently behaves as evidence-grounded single-document RAG, not deep academic reasoning. It may retrieve and summarize relevant paper content but may not reliably perform subtle methodological discrimination.

Example: For a question like "Does the paper show that there are fully wind-input-free control methods?", the current RAG may retrieve and list related methods (e.g., table-based methods, heading-control methods). That is acceptable as evidence retrieval, but deeper analysis may require distinguishing between methods that do not feed wind directly into the low-level controller and methods that still rely on wind direction or wind information in planning, desired-heading computation, or decision logic.

This deeper analytical judgment should **not** be forced into the current MVP Ask loop. It should be recorded as a future Ask v2 / Research Reasoning Mode requirement.

Preferred future direction:
1. Add question type classification: `factual_lookup`, `summary`, `comparison`, `analytical_inference`.
2. Clearly separate direct paper facts from AI-generated analytical judgments.
3. Use Evidence Layer concepts (`direct_fact`, `grounded_summary`, `model_inference`) for labeling.
4. Label analytical answers as "based on paper evidence and AI synthesis," not as directly verified paper facts.
5. Do not expand to field-level claims unless project-level or external retrieval is explicitly implemented later.

**Decision:** Do not block Phase 4-B on these limitations. Do not implement hard context gates or Ask v2 in the MVP. Continue to Phase 4-B: Project creation and document archive loop.

- **Phase 4-B Project Library (2026-05-12): Implemented.**
- **Projects persisted as JSON** under `<data_dir>/projects/<project_id>/project.json` — same pattern as document persistence.
- **Document-project relation idempotent** — adding the same document twice returns `{added: false, status: "already_present"}` with no duplicate.
- **Document removal from project does NOT delete the document** — only removes the document_id from project.document_ids list.
- **Deleted documents** shown as "文档已删除" in project detail to handle dangling references gracefully.
- **No archive suggestion** implemented in this task — explicitly excluded per Phase 4-B guardrails.
- **No project-level Q&A or project-level RAG** — Ask This Paper remains single-document only.
- **No automatic write actions** — only explicit user-triggered add/remove.

- **Phase 4-B.1 UX Polish (2026-05-12): Implemented.**
- **Add-to-Project**: Replaced `<select>` dropdown with clickable project card list; state messages include icons (✓/⚠/✗/⏳) and project name; no longer relies on color alone.
- **Document detail layout**: Action area at top combines Add-to-Project + Quick Read button; Ask This Paper below reading report.
- **Navigation context**: `DetailBackTo` type tracks library vs project origin; back button label context-aware ("← 文档库" vs "← 返回项目"); green project badge when entering from project.
- **Project doc rows**: Explicit green "查看" button per document; deleted docs hide "查看".
- **No backend changes**: Pure frontend UX polish.

- **Phase 4-C Lightweight Archive Suggestion (2026-05-12): Implemented; hotfixed 2026-05-12 (Phase 4-C.1).**
- **Archive suggestion API**: GET /api/documents/{id}/archive-suggestions returns 0–3 project suggestions based on deterministic local text scoring (keyword overlap + substring matching). No LLM, no vector DB, no external APIs.
- **Signal sources (Phase 4-C.1)**: Document title, filename, quick summary (all fields including key_contributions, limitations), reading report (pet_summary, one_sentence_contribution, research_problem, method_overview, claim text from key_contributions/experiments/limitations), chunk text fallback (first 5 chunks, 800 chars each).
- **Diagnostics (Phase 4-C.1)**: Response includes `diagnostics.signal_sources` (per-source token counts), `diagnostics.sources_used`, `diagnostics.total_tokens`, `diagnostics.project_count`, `diagnostics.projects_with_score`. Response also includes `no_signal_reason` ("document_has_no_signals" / "no_overlap").
- **Confidence**: high (score ≥ 0.5), medium (≥ 0.2), low (> 0). Reasons are modest and explainable.
- **Already-added detection**: Documents already in a project are marked `already_added: true`.
- **Suggestion endpoint does NOT write**: Only GET. User must explicitly click "加入这个项目".
- **Frontend (Phase 4-C.1)**: ArchiveSuggestion accepts `refreshKey` prop; DocumentDetailPage bumps refresh key after quick read success + deep read report loaded. No stale suggestions after read.
- **no_signal UI**: Differentiates "document has no signals" (suggests generating summary) vs "no overlap despite rich signals" (suggests manual archive).
- **Dismiss**: Client-side only — sets local hidden state, no backend write.
- **No automatic archive**: Every project-document relation requires explicit user accept.

### Phase 4-B Guardrails

Phase 4-B scope is strictly:
- Project create, list, detail.
- Add/remove document to/from project (idempotent relation).
- Lightweight archive suggestion (suggest only, no automatic write actions).
- UI loop for the above.
- Tests for the above.

Phase 4-B must **not**:
- Implement project-level Q&A, project-level RAG, or global library search.
- Touch Ask This Paper except tiny compatibility fixes if unavoidable.
- Implement Ask v2, Research Reasoning Mode, or question classification.
- Add token optimization, max_chunk/max_token controls, context budgeting, or provider usage diagnostics.
- Add MCP, Skill, Agent scheduler, workflow engine, or knowledge graph.
- Implement automatic write actions or high-risk archive operations.

- **Phase 3 Manual Acceptance (2026-05-12): PASS.**
  - Multiple papers tested with real LLM provider under correct config.
  - Report content complete with pet narration, key contributions, experiments, limitations, open questions.
  - Evidence excerpt interaction worked (expand/collapse per claim).
  - Confidence labels (verified/ai_generated/external/uncertain) visible on claims.
  - Developer diagnostics hidden by default (HTML `<details>` collapsed).
  - Quick summary flow still functional (no regression).
  - Provider-empty guard verified: empty config returns clear error, not 500.
  - ReadingReport.tsx ~530 lines: sub-component extraction candidate for future cleanup.
  - reading_report_service.py 518 lines: prompt/evidence extraction candidate for future cleanup.
  - LLM prompt not broadly tuned across paper types — may need iteration in Phase 4+.

### Phase 5-A3.4 Mini Pet Click/Drag Arbitration Manual Checklist

Run from `apps/desktop` with `npm run tauri dev`, then verify:

```text
1. Confirm the desktop pet appears as a clean pet body only.
2. Confirm there is no persistent text, no large checkmark, and no hover Open / Hide / Exit button group.
3. Drag the pet body and confirm the window moves.
4. Drag the pet body and confirm the main window does not open accidentally.
5. Double-click the pet body without dragging and confirm the main window opens/focuses.
6. Confirm the tray icon and Open Research Pet / Show Pet / Hide Pet / Exit entries still work.
7. Close the main window and confirm the app does not exit unexpectedly.
8. Confirm the pet does not show an extra taskbar icon.
```

Automated checks for Phase 5-A3.4 are recorded in the update log below. Native drag/double-click behavior requires manual Windows Tauri dev verification.

### Phase 5-A Functional Acceptance Record (2026-05-13)

Phase 5-A (Pet Persona Contract & Layout Stabilization) is **functionally complete**.

#### Two-Surface Product Model

Research Pet now uses a two-surface product model with three interaction layers:

| Surface | Implementation | Role |
|---|---|---|
| Mini Floating Desktop Pet | Tauri `pet` window (160×180, transparent, frameless, always-on-top, skipTaskbar) | Desktop companion floating directly on desktop; mascot body only; draggable; double-click opens/focuses main |
| Main Research Workspace Window | Tauri `main` window (1024×720, resizable) | Full research workspace: document library, reading, ask, archive, settings |
| System Tray Control Center | Rust-side tray menu (Open Research Pet / Show Pet / Hide Pet / Exit) | Application lifecycle control; hidden pet recovery; app exit |
| In-app PetPanel | React PetPanel component (full/compact modes, persona-driven) | Contextual pet companion within main window pages |

#### MiniPet Mascot-Only Design

The mini floating desktop pet is deliberately mascot-only:
- No persistent text labels
- No large checkmark
- No hover control buttons (Open/Hide/Exit)
- Pet-body is the only interaction surface
- Pointer arbitration: drag starts after movement threshold; two quiet clicks = double-click open
- All application controls live in the system tray

#### Phase 5-A Functional Scope Implemented

| Sub-phase | Scope | Status |
|---|---|---|
| Phase 5-A0 | Frontend Persona Contract & Copywriting Resolver | Implemented (2026-05-12) |
| Phase 5-A1 | Persona Selection UI & LocalStorage Persistence | Implemented (2026-05-12) |
| Phase 5-A2 | PetPanel Layout Stabilization | Implemented (2026-05-12) |
| Phase 5-A3 | Desktop Pet Shell — Two-Window Model | Implemented (2026-05-13) |
| Phase 5-A3.1 | Floating Pet UX Hardening (transparent, draggable, hover controls) | Implemented (2026-05-13) |
| Phase 5-A3.2 | Floating Pet Interaction Repair Audit (Rust-backed commands) | Implemented (2026-05-13) |
| Phase 5-A3.3 | Tray-Controlled Minimal Desktop Pet (mascot-only, tray controls) | Implemented (2026-05-13) |
| Phase 5-A3.4 | Double-click / Drag Arbitration for Mini Pet | Implemented (2026-05-13) |
| Phase 5-B0 | PetState Message Migration & Display Wrapper | Implemented (2026-05-12) |
| Phase 5-D0.2 | Approved Pet PNG Asset Pack Integration | Implemented (2026-05-13) |
| Phase 5-D0.3 | Pet PNG Visual QA & Behavior Stabilization | Implemented (2026-05-13) |

#### Manual Acceptance — 10 Checks Passed

The following 10 manual acceptance checks were verified in Windows Tauri dev:

```text
 1. Desktop shows only a clean pet body.                                — PASS
 2. Pet can be dragged.                                                  — PASS
 3. Double-click pet opens the main window.                              — PASS
 4. Tray icon exists.                                                    — PASS
 5. Tray right-click can open the main window.                           — PASS
 6. Tray right-click can hide the pet.                                   — PASS
 7. Hidden pet can be shown again from tray.                             — PASS
 8. Tray right-click can exit and clean up process.                      — PASS
 9. Closing main window leaves pet alive.                                — PASS
10. Pet does not create an extra taskbar icon.                           — PASS
```

#### Reserved Future Feature (Not Implemented)

- **Drag PDF onto desktop pet to import into document library.** The mini pet WebView drag/drop is not intentionally disabled, but PDF-on-pet import is reserved for a future task. Current import remains through the main window's file picker and drag/drop area.

#### Remaining Phase 5 Risks

| Risk | Severity | Notes |
|---|---|---|
| Default pet visual uses PNG assets with opaque white background | Medium | D0.3 confirmed all 5 PNGs have Alpha=255 at every edge/corner — asset-level opaque white matte, not CSS; transparent PNG replacement required; code path remains transparent-safe |
| No sprite animation/multi-pose art | Low | PNG state set is static by design; full animation pack deferred to post-Phase-5 |
| Task-state visual feedback remains accent-level | Medium | Fallback badges/effects and subtle expression cues exist; no full state-specific poses or animation frames |
| ProviderSettingsPage has no dedicated test file | Low | Preset selector, reopen onboarding, and external link button only tested via openExternalUrl unit tests + manual Tauri dev smoke; no automated rendering tests for ProviderSettingsPage |
| Packaged installer smoke not yet completed | Medium | Phase 5-D deferred; Windows installer end-to-end not verified |
| Drop-to-pet import manual smoke | Low | C2 flow is implemented; full real-desktop regression remains part of Tauri/manual smoke |
| Native drag/double-click only manually verified | Low | Works in Windows Tauri dev; no automated GUI test |
| Tray icon visibility depends on Windows notification area | Low | Verified on Windows 11; may behave differently on other versions |
| Professional persona copywriting not user-tested | Low | Tone may be too terse or too academic for target users |
| ReadingReport.tsx ~530 lines, reading_report_service.py ~518 lines | Low | Over 500-line threshold; extraction candidates for future cleanup |

#### Next Recommended Step

Phase 5-D1 policy/preflight is now implemented. The next highest-risk work is an unrestricted Windows packaged/portable runtime smoke using `docs/PACKAGED_SMOKE_CHECKLIST.md`, after installing dev dependencies from `requirements-dev.txt` and rebuilding the sidecar/Tauri artifact.

**Phase 5-D1 — Packaging / Portable EXE / Installer Data Policy Smoke.** The next highest-risk work is verifying the internal MVP as an installable desktop app. Transparent PNG asset replacement should also be prioritized.

### Phase 5-D0.3 Pet PNG Visual QA & Behavior Stabilization (2026-05-13)

Status: **IMPLEMENTED**.

**Why D0.3 was needed after D0.2:** Manual testing uncovered five visual/behavior issues after the D0.2 PNG asset pack integration: (A) PNG assets have opaque white backgrounds instead of transparency, (B) idle/default state was showing the success image, (C) state changes lacked transitions, (D) PNG size/baseline inconsistency across states, (E) lower-right badge was visually distracting when a dedicated PNG state image already provides the visual cue.

**Observed issues and resolutions:**

| Issue | Root Cause | Resolution |
|---|---|---|
| A — white background on pet images | All 5 PNG assets have Alpha=255 at all edge/corner pixels (verified via .NET System.Drawing pixel inspection) — asset-level opaque white matte | Reported as asset blocking issue; code path kept transparent-safe (`background: transparent` on img, no blend-mode/CSS hacks); transparent PNG replacement required |
| B — idle/default shows success | TTL expiry was only evaluated on read, with no setTimeout-based auto-expiry; stale done/error states without expiresAt persisted indefinitely | Added `scheduleTtlExpiry()` in `petTaskState.ts` with setTimeout callback; auto-expires temporary states and fires listeners on TTL elapsed; called from `getPetTaskState()`, `setPetTaskState()`, and initial mount |
| C — no state transitions | No CSS transition properties; state changes were instant | Added CSS `transition: opacity 0.35s ease, transform 0.35s ease` on PetVisualRenderer wrapper+img; added state-specific @keyframes: `pet-transition-done` (pop 0.5s), `pet-transition-error`/`pet-transition-warning` (shake 0.5s), `pet-transition-thinking` (breathe 3s infinite), `pet-transition-reading` (bob 3.5s infinite); idle/importing/parsing/recommending use animation:none (opacity-only via transition) |
| D — inconsistent PNG size/baseline | No transform-origin; layout shift possible across state image changes | Added `transform-origin: center bottom` on wrapper; created centralized `PET_IMAGE_CALIBRATION` table in `petVisualAssets.ts` with per-state scale/translateY (all neutral defaults, tune if drift observed); `getPetImageCalibration()` applied in PetVisualRenderer |
| E — distracting lower-right badge for gugu PNG | Badge was always shown when fallbackBadge was not "none", even when a dedicated PNG image already communicates the state | Added `imageIsDedicated` field to `MiniPetVisualState`; `hasDedicatedGuguAsset()` in `petVisualAssets.ts` returns true for states with dedicated PNG (idle/reading/thinking/asking/done/success/warning/error); MiniPetView hides badge when `visualMode === "image" && imageIsDedicated`; fallback states (importing/parsing/recommending/loading/resting) keep existing badge |

**State mapping (unchanged from D0.2, verified in tests):**

| Visual state | PNG asset | Dedicated | Badge |
|---|---|---|---|
| idle | `gugu_idle.png` | yes | hidden |
| reading | `gugu_reading.png` | yes | hidden |
| thinking / asking | `gugu_thinking.png` | yes | hidden |
| done / success | `gugu_success.png` | yes | hidden |
| warning / error | `gugu_error.png` | yes | hidden |
| importing / parsing / recommending / archiving / loading / resting | `gugu_idle.png` (fallback) | no | shown (existing effect+glyph) |
| unknown | safe idle fallback via resolver | — | — |

**TTL behavior (fixed):**
- Success/done: auto-revert to idle after 3s (existing TTL_DONE=3000), now with active setTimeout expiry
- Error: auto-revert after 5s (existing TTL_ERROR=5000), now with active setTimeout expiry
- Warning: auto-revert after 5s (existing TTL_WARNING=5000), now with active setTimeout expiry
- Persistent states (reading, thinking, importing, etc.) unchanged — only revert on explicit state update

**Files changed:**
- `apps/desktop/src/features/pet/petTaskState.ts` — added `scheduleTtlExpiry()` with setTimeout-based auto-expiry
- `apps/desktop/src/features/pet/personaTypes.ts` — added `imageIsDedicated?: boolean` to `MiniPetVisualState`
- `apps/desktop/src/features/pet/petVisualAssets.ts` — added `hasDedicatedGuguAsset()`, `PET_IMAGE_CALIBRATION`, `getPetImageCalibration()`
- `apps/desktop/src/features/pet/petStateVisual.ts` — resolver sets `imageIsDedicated` from `hasDedicatedGuguAsset()`
- `apps/desktop/src/features/pet/PetVisualRenderer.tsx` — added CSS transitions, `transform-origin: center bottom`, calibration application, `data-pet-image-dedicated` attr
- `apps/desktop/src/features/pet/MiniPetView.tsx` — badge policy (hide for dedicated PNG), state-transition CSS keyframes (done pop, error shake, thinking breathe, reading bob), reduced-motion coverage
- `apps/desktop/src/features/pet/MiniPetView.test.tsx` — updated old B1 badge assertions (dedicated PNG states now hide badge); added D0.3 tests (idle/not-success, TTL expiry, badge policy, transition classes, professional-minimal compat, unknown-state fallback)
- `apps/desktop/src/features/pet/petStateVisual.test.ts` — updated imageIsDedicated assertions in PNG mapping tests
- `apps/desktop/src/features/pet/petVisualAssets.test.ts` — added `hasDedicatedGuguAsset` and `getPetImageCalibration` tests

**Tests run and results:**
- `npx tsc --noEmit`: PASS (clean)
- `npm run test -- src/features/pet/MiniPetView.test.tsx src/features/pet/petStateVisual.test.ts src/features/pet/petVisualAssets.test.ts src/features/pet/copywriting.test.ts`: 187 passed, 4 test files, 0 failures
- `npm run build`: PASS (1.22s, 72 modules)
- `git diff --check`: PASS (clean)

**Explicit non-goals:**
- No backend/Tauri/window/tray/import/provider/reading/evidence/retrieval/packaging changes
- No new animation library or runtime
- No third-party assets
- No asset generation or fetching
- No skin marketplace/editor
- No professional-minimal visual changes
- No drag/double-click/drop/tray behavior changes

**Known limitations:**
- All 5 PNG assets confirmed opaque (Alpha=255 at all sampled edges/corners) via .NET System.Drawing pixel inspection — transparent PNG replacement required for visual acceptance
- Desktop visual verification not performed in this sandbox (can't run Tauri app)
- Per-state calibration values are neutral defaults; may need manual tuning if visual drift is observed on actual desktop
- CSS transitions are deliberately subtle; users who want complex animations should wait for post-Phase-5 animation system

### Phase 5-D0.2 Approved Pet PNG Asset Pack Integration (2026-05-13)

Status: **IMPLEMENTED**.

Asset path:

```text
apps/desktop/src/assets/pet/gugu/gugu_idle.png
apps/desktop/src/assets/pet/gugu/gugu_reading.png
apps/desktop/src/assets/pet/gugu/gugu_thinking.png
apps/desktop/src/assets/pet/gugu/gugu_success.png
apps/desktop/src/assets/pet/gugu/gugu_error.png
```

State mapping:

| Visual state | PNG asset |
|---|---|
| idle | `gugu_idle.png` |
| reading | `gugu_reading.png` |
| thinking / asking | `gugu_thinking.png` |
| done / success | `gugu_success.png` |
| warning / error | `gugu_error.png` |
| importing / parsing / recommending / archiving / loading / resting | `gugu_idle.png` + existing fallback badge/effect |
| unknown future state | safe glyph/idle fallback through `resolveMiniPetVisualState()` |

Renderer / fallback behavior:
- `petVisualAssets.ts` owns the approved PNG imports and gugu-only asset resolution.
- `PetVisualRenderer.tsx` renders transparent PNG assets with `object-fit: contain`, no card/frame/text, and a subtle drop-shadow for light/dark desktop readability.
- `MiniPetView`, `PetPanel`, and `PetPlaceholder` reuse the shared renderer.
- `PetTaskState`, `MiniPetVisualState`, `PetSkin.stateAssetMap`, `fallbackBadge`, `fallbackEffect`, and done/error TTL transport remain intact.
- Professional-minimal remains `css_placeholder` / glyph-based and does not receive gugu PNG assets.
- Unknown non-gugu skins fall back safely to glyph rendering.

Files changed:
- Assets: `apps/desktop/src/assets/pet/gugu/*.png`
- Renderer/assets: `apps/desktop/src/features/pet/petVisualAssets.ts`, `apps/desktop/src/features/pet/PetVisualRenderer.tsx`, `apps/desktop/src/features/pet/petStateVisual.ts`, `apps/desktop/src/features/pet/personaTypes.ts`, `apps/desktop/src/features/pet/copywriting.ts`
- Consumers: `apps/desktop/src/features/pet/MiniPetView.tsx`, `apps/desktop/src/features/pet/PetPanel.tsx`, `apps/desktop/src/components/PetPlaceholder.tsx`
- Tests: `MiniPetView.test.tsx`, `petStateVisual.test.ts`, `petVisualAssets.test.ts`, `copywriting.test.ts`
- Removed obsolete inline SVG path: `GuguPenguinVisual.tsx`, `GuguPenguinVisual.test.tsx`

Tests run:
- `npm --workspace apps/desktop run test -- ...`: failed because repo root has no `package.json`; app-local command used instead.
- `npm run test -- src/features/pet/MiniPetView.test.tsx src/features/pet/petStateVisual.test.ts src/features/pet/petVisualAssets.test.ts src/features/pet/copywriting.test.ts src/features/pet/PetPanel.test.tsx`: blocked by Vite/esbuild `spawn EPERM`; escalated retries timed out.
- `npx tsc --noEmit`: passed.

Manual acceptance checklist:
- Drag: unchanged by scope; pointer arbitration code not modified except visual renderer replacement.
- Double-click: unchanged by scope; `focus_main_window` path preserved.
- Tray open/show/hide/exit: unchanged by scope; no Tauri/Rust edits.
- Drop PDF import and duplicate/preflight: unchanged by scope; no import/Tauri staging/backend edits.
- Professional-minimal: remains minimal glyph rendering; tests updated to assert no gugu PNG asset.

Known limitations:
- Automated Vitest/Vite build verification is blocked in this sandbox by `spawn EPERM`; requires unrestricted local rerun.
- Manual visual acceptance on actual transparent Windows desktop is still required.
- No sprite animation/runtime was added; PNG state set is static by design.

Explicit non-goals:
- No backend, provider, reading, evidence, retrieval, document import, duplicate/preflight, Tauri window/tray, packaging, skin marketplace, skin editor, custom skin import, Live2D/Rive/Lottie/Canvas/Pixi runtime, or scientific semantics changes.

## 13. Update Log

| Date | Task | Summary | Tests | Remaining Risk |
|---|---|---|---|---|
| 2026-05-13 | Phase 5-D0.2 Approved Pet PNG Asset Pack Integration | Integrated approved transparent PNG asset pack under `apps/desktop/src/assets/pet/gugu/`; added `petVisualAssets.ts` gugu-only state mapping and shared `PetVisualRenderer.tsx`; changed gugu/default skin to `assetStyle: "png"` and `visualMode: "image"`; MiniPetView, PetPanel, and PetPlaceholder now render PNG assets instead of inline SVG/emoji for gugu. Mapping: idle→idle, reading→reading, thinking/asking→thinking, done/success→success, warning/error→error, importing/parsing/recommending/archiving→idle + existing badge/effect. Removed obsolete `GuguPenguinVisual` inline SVG path. No backend/Tauri/window/tray/import/provider/reading/evidence/retrieval/packaging changes. | `npx tsc --noEmit` passed. Root `npm --workspace ...` failed because repo root has no `package.json`; app-local targeted Vitest blocked by Vite/esbuild `spawn EPERM`, escalated retries timed out. | Manual transparent desktop visual smoke still required; Vitest/Vite build need unrestricted local rerun; Phase 5-D1 packaging smoke remains next. |
| 2026-05-13 | Phase 5-D0.3 Pet PNG Visual QA & Behavior Stabilization | Fixed 5 issues found after D0.2: (A) PNG assets confirmed opaque (Alpha=255 at all edges — asset-side, not CSS), reported as blocking, code kept transparent-safe; (B) idle showing success fixed via `scheduleTtlExpiry()` setTimeout auto-expiry in petTaskState.ts; (C) added CSS-only opacity/transform transitions + state-specific @keyframes (done pop, error shake, thinking breathe, reading bob); (D) added `transform-origin: center bottom` + centralized `PET_IMAGE_CALIBRATION` table; (E) hidden lower-right badge for dedicated PNG states via `imageIsDedicated` field, kept badge for idle-fallback states. No backend/Tauri/import/provider/reading/evidence/packaging changes. | 187 tests pass (4 files), npx tsc --noEmit clean, npm run build ok (72 modules, 1.22s), git diff --check clean. | All 5 PNG assets need transparent replacement; manual desktop visual smoke still required; per-state calibration values are neutral defaults. Next: Phase 5-D1 packaging smoke. |
| 2026-05-13 | Phase 5-D0.1 Mini Pet Visual Quality Repair | Repaired the existing `GuguPenguinVisual` inline SVG after the first D0 visual was technically clean but failed manual aesthetic/dark-background acceptance. Strengthened round baby-penguin silhouette with oversized head, larger cream face, bigger expressive eyes, round teal glasses, teal scarf, warm beak/feet, larger notebook accent, cream rim strokes, teal/cream non-rectangular halo, and controlled shadow. Updated tests to assert semantic SVG parts and no external/image/base64 refs. No MiniPetView behavior, no Tauri/backend/import/read/ask/archive/provider/retrieval changes. | npx tsc --noEmit clean; git diff --check clean. Vitest/Vite build blocked in sandbox by esbuild `spawn EPERM`; escalated retries timed out. | Still a single inline SVG, not a full animation pack; final public-release art may need designer pass; packaging smoke pending; manual dark desktop/Tauri visual smoke pending. |
| 2026-05-13 | Phase 5-C1.1.2 LongCat API Key Help URL Fix | Fixed LongCat apiKeyHelpUrl: `https://app.longcat.chat/keys` → `https://longcat.chat/platform/api_keys`. DeepSeek/OpenAI/Custom unchanged. | Frontend 8/8 presets, tsc clean, vite build ok, git diff --check clean | None. Next step: Phase 5-C2 drag PDF onto desktop pet. |
| 2026-05-13 | Phase 5-C1.1.1 Provider Preset Accuracy + External Link Permission Fix | Fixed DeepSeek preset base URL: `https://api.deepseek.com` (removed incorrect /v1 suffix). Fixed LongCat preset: base URL `https://api.longcat.chat/openai`, model `LongCat-Flash-Lite` (replaced guessed values with project-known working config). Updated PROVIDERS map in ProviderSettingsPage to match. Created `src-tauri/capabilities/default.json` with shell:allow-open for main+pet windows. Created `src/api/openExternalUrl.ts` utility wrapping @tauri-apps/plugin-shell open() with browser dev fallback and graceful error handling. Replaced `<a>` tags with button + openExternalUrl call in ProviderSettingsPage API key help links. Added model discovery deferral UI note. No backend/provider execution changes. | Frontend 212/212 (all existing pass, no regressions), npx tsc --noEmit clean, npx vite build ok (60 modules), cargo check 0 errors 0 warnings, git diff --check clean | Model auto-discovery deferred; C2 drag PDF onto desktop pet deferred; ProviderSettingsPage rendering tests deferred. Next step: Phase 5-C2 drag PDF onto desktop pet. |
| 2026-05-13 | Phase 5-C1.1 Provider Presets + Live Onboarding Guidance + Reopen Onboarding | Added providerPresets.ts (ProviderPreset type + LongCat, DeepSeek, OpenAI, Custom presets with displayName, description, apiKeyHelpUrl, defaultBaseUrl, recommendedModels, defaultModel). Updated ProviderSettingsPage with preset selector (fills base_url/model fields), API key help links per preset, reopen onboarding button (resets onboarding_completed, reloads page). Updated OnboardingPage ProviderStep with live profile check (configured/not-configured/error states via apiClient.listProfiles). Updated FirstPdfStep with document count (checking/count/empty/error states via apiClient.listDocuments). Added resetOnboarding() to onboardingState (clears only onboarding key, preserves all other data). 19 new tests (8 presets + 4 onboardingState + 7 OnboardingPage live guidance). No backend/provider/import/reading logic changes. | Frontend 212/212 (19 new + 192 existing + 1), npx tsc --noEmit clean, npx vite build ok (58 modules), git diff --check clean | ProviderSettingsPage has no dedicated test file (preset selector and reopen button tested manually); manual Tauri dev smoke recommended; C2 drag PDF onto desktop pet deferred. Next step: Phase 5-C2 drag PDF onto desktop pet. |
| 2026-05-13 | Phase 5-C1.0 First-run Onboarding Shell MVP | Added onboardingState.ts (localStorage key `research_pet.onboarding_completed`, safe corruption fallback, markComplete/reset). Created OnboardingPage.tsx (6-step onboarding: Welcome, Persona (reuses PersonaSelector), Provider guidance, First PDF guidance, Trust explanation, Finish with persona-aware completion). Integrated into App.tsx (onboarding gate before MainApp, mini pet unaffected, skip persists). 25 new tests (11 onboardingState + 14 OnboardingPage). No backend changes; no provider/import/reading/evidence logic changes. | Frontend 192/192 (25 new + 167 existing), npx tsc --noEmit clean, npx vite build ok (57 modules), git diff --check clean | Onboarding steps are explanations only; provider/first-pdf steps don't show live data (deferred to Phase 5-C1.1); manual Tauri dev smoke pending for full dual-window experience. Next step: Phase 5-C1.1 provider/import guidance refinement, or Phase 5-C2 drag PDF onto pet. |
| 2026-05-13 | Phase 5-A Closeout (Documentation & Git Hygiene) | Phase 5-A functionally complete. Two-surface product model recorded: Mini Floating Desktop Pet (mascot-only, draggable, double-click→focus main), Main Research Workspace Window, System Tray Control Center, In-app PetPanel. 10 manual acceptance checks passed (clean pet body, drag, double-click, tray icon, tray open/hide/show/exit, main close leaves pet alive, no extra taskbar icon). Reserved future feature: drag PDF onto pet to import. Remaining risks: visual assets placeholder-level, task-state visual feedback minimal, onboarding not yet implemented, packaged installer smoke pending. Next step: Phase 5-B1 Desktop Pet State Visual Feedback. | git status clean, git diff --check clean, npx tsc --noEmit passed, cargo fmt passed | No new code changes; documentation-only closeout. Manual acceptance verified outside sandbox with Windows Tauri dev. |
| 2026-05-13 | Phase 5-B1 Mini Pet State Visual Contract & Fallback Accents | Added PetTaskState type (11 semantic states) to personaTypes.ts; defined MiniPetVisualState contract (glyph, fallbackBadge, fallbackEffect, priority, durationPolicy, ariaLabel, testId); extended PetSkin with optional stateAssetMap (PetTaskState keys) and fallbackMode (badge-overlay/effect-only/base-only); created petStateVisual.ts resolver with DEFAULT_STATE_VISUALS, three-tier glyph fallback, badge/effect resolution respecting fallbackMode; updated both built-in skins with PetTaskState keys; updated MiniPetView to accept optional state prop, consume resolved visual state, render tiny fallback badge/effect around pet body; updated PetPanel and PetPlaceholder to use resolver; petStateVisual.test.ts (32 new tests), MiniPetView.test.tsx updated (27 tests incl. state visual + both personas + interaction preservation), copywriting.test.ts updated with skin contract assertions. Docs corrected: Phase 5-B1 redefined as skin-agnostic state visual protocol before implementation. | Frontend 144/144 (32 new petStateVisual + 27 MiniPetView = 59 total pet), npx tsc --noEmit clean, npx vite build ok (53 modules), git diff --check clean | CSS effect classes (pet-effect-pulse etc.) defined but no keyframe CSS registered yet; real backend task state not wired to mini pet window; visual assets still placeholder-level; manual Tauri dev smoke required for badge/effect visual verification. Next step: Phase 5-B2 wire backend task state to mini pet, or Phase 5-C1 first-run onboarding. |
| 2026-05-13 | Phase 5-B1.1 CSS-only Mini Pet Effect Polish | Added PET_EFFECT_CSS constant with @keyframes for all 6 effect classes: pet-effect-pulse (2s scale+opacity), pet-effect-float (3s translateY), pet-effect-blink (2.5s opacity), pet-effect-shake-soft (0.5s horizontal shake), pet-effect-glow (1.5s drop-shadow pulse), pet-effect-dim (static opacity 0.65 + desaturate). Injected via self-cleaning <style data-pet-effects> tag in MiniPetView useEffect. Supports prefers-reduced-motion: disables animations, applies static reduced alternatives. Effects are subtle (< 3px movement, < 0.35 opacity delta), no layout shift, no pointer-event interference. | Frontend 144/144, npx tsc --noEmit clean, npx vite build ok (53 modules), git diff --check clean | Real backend task state not yet wired to mini pet window; visual assets still placeholder-level; manual Tauri dev smoke required to verify effects appear on transparent window. Next step: Phase 5-B2 wire backend task state or Phase 5-C1 onboarding. |
| 2026-05-13 | Phase 5-B2 Mini Pet Task State Transport MVP | Created petTaskState.ts store (localStorage transport; TTL: done 3s, error/warning 5s, persistent states until replaced; subscribe/unsubscribe; same-window CustomEvent + cross-window storage event listener). Created usePetTaskState.ts React hook (state/snapshot/publishState/resetState). MiniPetView consumes live state via usePetTaskState() — live transport takes precedence over prop. Wired publishers into 4 task sources: DocumentLibraryPage.handleFileSelect (importing→done/error), DocumentDetailPage.handleSummarize (reading→done/error), ReadingReport.handleGenerate (reading→done/error), AskThisPaperChat.handleAsk (thinking→done/warning/error), ArchiveSuggestion.load (recommending→done/error). All done/error states are temporary (auto-revert to idle after TTL). No Tauri/Rust changes; no backend/API/research/evidence/provider/retrieval changes. | Frontend 167/167 (17 new petTaskState + 6 new MiniPetView live-state), npx tsc --noEmit clean, npx vite build ok (55 modules), git diff --check clean | Cross-window storage event verified via unit test; manual Tauri dev smoke required for real dual-window transport; done/error states revert quickly (3-5s), may need duration tuning; visual assets still placeholder-level. Next step: Phase 5-C1 First-run Onboarding, or Phase 5-B3 task-state QA. |
| 2026-05-13 | Phase 5-A3.4 Double-click / Drag Arbitration for Mini Pet | MiniPetView no longer marks the pet body as `data-tauri-drag-region` or calls `start_drag_pet_window` on pointerdown. Pointerdown now records the start position; pointermove beyond a 6px threshold starts native drag; pointerup below threshold becomes a click candidate; two quiet click candidates within 450ms invoke `focus_main_window`. Clean mascot-only UI and tray controls are unchanged. | `npx tsc --noEmit`, `cargo fmt`, and `git diff --check` passed. Targeted Vitest and Vite build blocked by sandbox esbuild `spawn EPERM`; cargo check blocked before compilation by sandbox access denied on `src-tauri/.pytest_cache`; escalated retries timed out. | Manual Windows Tauri dev verification still required to confirm threshold-triggered native drag starts reliably and double-click opens/focuses main without accidental open after drag. |
| 2026-05-13 | Phase 5-A3.3 Tray-Controlled Minimal Desktop Pet | MiniPetView is now mascot-only: transparent root, persona idle glyph, subtle glow, pet-body drag/double-click surface, no persistent text/status/checkmark/buttons. Rust tray menu added in lib.rs with Open Research Pet, Show Pet, Hide Pet, and Exit actions wired to existing commands; tauri tray-icon feature enabled; pet window reduced to 160×180. Future PDF drop-to-pet import is reserved but not implemented. | `npx tsc --noEmit`, `cargo fmt`, and `git diff --check` passed. Targeted Vitest and Vite build blocked by sandbox esbuild `spawn EPERM`; cargo check blocked before compilation by sandbox access denied on `src-tauri/.pytest_cache`; escalated retries timed out. Root `npm --workspace ...` commands fail because the repo root has no `package.json`. | Manual Windows Tauri dev verification still required for tray icon visibility, tray menu events, hidden-pet recovery, native drag, exit cleanup, and no extra taskbar icon. |
| 2026-05-13 | Phase 5-A3.2 Floating Pet Interaction Repair Audit | MiniPetView now separates the pet-body drag handle from hover controls; buttons stop pointer/click/double-click propagation; open/hide/exit/drag use Rust-backed commands (`focus_main_window`, `hide_pet_window`, `exit_app`, `start_drag_pet_window`) instead of frontend window APIs. ARCHITECTURE.md corrected to document this contract. | `npx tsc --noEmit` and `git diff --check` passed. Targeted Vitest and Vite build blocked by sandbox esbuild `spawn EPERM`; cargo check blocked by Windows access denied in Tauri build output; escalation timed out. | Manual Windows Tauri dev verification still required for actual drag behavior, hide visibility, exit cleanup, and no orphan backend process. Hide restore is restart/manual `show_pet_window` until a main-window restore affordance is wired. |
| 2026-05-10 | initial docs | created engineering control docs | not run | implementation not started |
| 2026-05-10 | P0-T1/P0-T2 | repo skeleton + backend health/config | health/config smoke passed, tsc clean, vite built | no frontend/backend tests yet |
| 2026-05-10 | P0-T3 | React home pet shell | e2e API flow verified, tsc clean, vite build ok | real pet animations deferred |
| 2026-05-10 | P0-T4 | Tauri sidecar dev loop | cargo check passed, commands compiled | tauri dev not e2e tested |
| 2026-05-10 | P0-T5 | tests and smoke scripts | 7 backend + 5 frontend tests pass | no component-level React tests |
| 2026-05-10 | P0-T6 | Phase 0 review and map update | all docs updated, exit gate verified | see Phase 0 exit gate below |
| 2026-05-10 | Codex review | dependency files, README, ignore rules, minimal dependency repair, hidden raw frontend error detail | backend 7/7 pass; TypeScript clean; frontend build/test and cargo blocked by sandbox | remove tracked egg-info; rerun Vite/Vitest/Cargo outside sandbox |
| 2026-05-10 | Release sidecar patch | discovered actual Tauri path, added externalBin, PyInstaller entrypoint/script, Rust setup start and close stop | backend 7/7 pass; TypeScript clean; sidecar build blocked by missing PyInstaller | install PyInstaller, build sidecar, rebuild Tauri, run release exe health/exit smoke |
| 2026-05-10 | Sidecar import fix | changed PyInstaller entrypoint to directly import research_pet.main.app; build script keeps --paths and --collect-submodules research_pet | Python import smoke passed; TestClient health/config smoke passed; PyInstaller build blocked by sandbox spec/resource permissions | rerun npm run build:backend outside sandbox/elevated, then direct sidecar exe health smoke and release exe smoke |
| 2026-05-10 | Release frontend connectivity fix | frontend API helper now uses /api in Vite dev and http://127.0.0.1:18080/api in release; backend CORS allows http://tauri.localhost | TypeScript clean; CORS smoke passed; Vitest/Vite/Tauri build blocked by sandbox esbuild/PyInstaller permissions | rebuild outside sandbox and verify release frontend shows backend ready |
| 2026-05-10 | Tauri icon packaging fix | added explicit bundle.icon config and generated Phase 0 placeholder icon set including icon.ico | icon files/path checks passed; npm run tauri build blocked before bundling by Vite/esbuild EPERM, not by missing .ico | rerun npm run tauri build outside sandbox to confirm full bundling |
| 2026-05-10 | Sidecar lifecycle cleanup | made stop_backend idempotent; window close and app RunEvent exit paths now stop the owned backend sidecar with a bounded wait and Windows process-tree fallback | cargo fmt --check passed; diff whitespace check passed; cargo check blocked by tauri-build access denied | rebuild/relaunch outside sandbox and verify closing the app releases port 18080 |
| 2026-05-10 | Backend orphan process cleanup | added parent PID watchdog to packaged backend sidecar; Tauri now logs lifecycle paths, always taskkills the stored PID tree, and safely kills a verified Research Pet listener on 18080 if needed | cargo fmt --check passed; sidecar.py parse/import/watchdog checks passed; backend 7/7 pass; cargo/PyInstaller build blocked by sandbox access denied | rebuild/relaunch outside sandbox and verify three launch-close cycles leave no backend.exe and no 18080 listener |
| 2026-05-10 | Final Phase 0 acceptance | recorded final manual acceptance: dev frontend/backend pass, release exe starts sidecar, frontend shows backend ready, health/config endpoints pass, user/log dirs resolved, repeated close cycles release backend process and port 18080 | manual release exe smoke passed outside sandbox | installer bundle smoke remains if NSIS/MSI was not fully verified |
| 2026-05-11 | Phase 1 initial implementation | document schemas, JSON repo, import/parse service, 6 document API endpoints, frontend library/detail pages | backend 24/24 pass, frontend 10/10 pass, tsc clean | manual smoke pending; JSON→SQLite migration deferred |
| 2026-05-11 | Phase 1 closeout review | recorded manual acceptance PASS for import/parse, save/delete, restart persistence, and text preview; documented parser/chunking risks | manual smoke accepted; prior backend 24/24, frontend 10/10, tsc clean | page-aware chunking and layout-aware extraction refinements deferred to Phase 2/3 planning |
| 2026-05-11 | Phase 2-A implementation | provider schemas, LLM client (openai SDK), provider test endpoint, quick summary schema+service+endpoint, provider settings page, summarize UI on detail page | backend 38/38, frontend 10/10, tsc clean | API keys transient (no secure store); no persisted provider config |
| 2026-05-11 | Phase 2-B implementation | provider profile persistence (JSON), secure API key storage (Tauri keyring → OS credential store), profile CRUD API, summary retrieval endpoint, auto-load default profile in DocumentDetailPage, ProviderSettingsPage with full profile management | backend 53/53, frontend 10/10, tsc clean | keyring v3.6.3 API mismatch caused Rust compile failure; fixed in follow-up |
| 2026-05-11 | Phase 2-B keyring fix | fixed keyring v3.6.3 API: set_secret takes &[u8] (use .as_bytes()), get_secret returns Vec<u8> (use String::from_utf8). Removed unused SecureKeyArgs struct. | cargo check 0 warnings, tsc clean, backend 53/53, frontend 10/10 | npm run tauri dev manual smoke pending outside sandbox |
| 2026-05-11 | Phase 2-B read-back verification | added read-back verification in set_secure_key (fresh Entry roundtrip); canonical identity helper getKeyIdentity() in frontend; handleSaveKey verifies read-back before marking keySaved; all Rust commands log both service and account; service constant changed to "research-pet-provider-api-key" | cargo check 0 warnings, tsc clean, backend 53/53, frontend 10/10 | actual keyring storage on Windows may still fail; read-back will now surface clear error instead of false saved state |
| 2026-05-11 | Phase 2-B Windows keyring password backend | replaced binary `set_secret`/`get_secret` calls with string `set_password`/`get_password`; enabled keyring `windows-native` feature so Windows uses Credential Manager instead of the mock backend | cargo fmt --check passed; cargo check attempted but blocked by sandbox access denied; npm run tauri dev escalation timed out | manual Windows Tauri smoke still required to confirm Credential Manager persistence |
| 2026-05-11 | Phase 2-B closeout verification | recorded manual Windows Tauri smoke PASS for provider profile save, key save/read-back, restart persistence, and provider test with saved key; verified keyring feature/API usage; attempted temp cleanup | npx tsc --noEmit passed; cargo check blocked by access denied; npx vitest --run blocked by esbuild spawn EPERM | quick summary manual smoke remains pending; temp codex-target-check cleanup blocked by approval timeout |
| 2026-05-11 | Phase 3-A evidence layer | evidence schemas (ClaimType, ConfidenceLabel, EvidenceRef, Claim, ContextPack, ResearchReadingReport), context pack builder service, evidence validator service, evidence API endpoints (GET context-pack, GET evidence), claim validation rules (direct_fact→local evidence required, grounded_summary→≥1 local ref, model_inference→always weak/ai_generated, external_result→source metadata, invalid→hidden) | backend 74/74 (21 new + 53 existing), tsc clean (no frontend changes) | Phase 3-B Deep Reading Report LLM Pipeline next; no frontend UI for evidence layer yet |
| 2026-05-11 | Phase 3-B deep reading report | reading report schemas (ReportClaim, ImportantTerm, ResearchReadingReport), reading report service with full pipeline (context pack → LLM → JSON parse → schema validate → evidence binding → evidence validate → report artifact), report API (POST /read, GET /report), report persistence in DocumentRepository | backend 92/92 (18 new + 74 existing), tsc clean (no frontend changes) | Phase 3-C PaperReadingResultPage frontend display next; reading_report_service.py at 518 lines may need prompt/evidence extraction |
| 2026-05-12 | Phase 3-C frontend report display | ReadingReport component (PetNarrationCard, QuickInsightCards, FullReportAccordion, ConfidenceBadge, EvidenceDrawer, DeveloperTracePanel), TypeScript types + API client methods (readDocument, getDocumentReport), integrated into DocumentDetailPage, backend validation for empty provider fields (provider_config_missing), API client test expanded | backend 92/92, frontend 14/14 (11 client + 3 pet state), tsc clean | Phase 3-D frontend/manual acceptance and developer trace hardening; Phase 4 Ask This Paper only after Phase 3 total acceptance |
| 2026-05-12 | Phase 3 closeout review | Manual acceptance PASS on multiple papers; provider-empty 500 risk confirmed fixed; docs updated (ROADMAP.md Phase 3 exit gate passed, PROJECT_MAP.md acceptance recorded); git hygiene clean; all tests pass (backend 92/92, frontend 14/14, tsc clean) | Phase 3 accepted; Phase 4 branch ready | ReadingReport.tsx (~530 lines) and reading_report_service.py (~518 lines) are over threshold — extract sub-components/modules in future cleanup; no dedicated test for empty-provider guard; LLM prompt tuning deferred |
| 2026-05-12 | Phase 4-A Ask This Paper | Backend: schema (ask_this_paper.py), service (ask_this_paper_service.py), API router (api/ask.py), registered in main.py. Frontend: TypeScript types + askDocument method in client.ts, AskThisPaperChat component with question input, answer/evidence/insufficient/error states, integrated into DocumentDetailPage. Tests: 18 new backend tests, 2 new frontend test cases. All tests pass (backend 110/110, frontend 16/16, tsc clean). | Lexical retrieval only (keyword overlap); no vector DB; single-document boundary enforced; evidence validation removes bogus IDs; insufficient_evidence downgrade for unanswerable questions. | Lexical retrieval may miss semantically relevant chunks; LLM prompt not broadly tuned; no streaming for answer generation; no chat history/multi-turn conversation. |
| 2026-05-12 | Phase 4-B Project Library | Backend: schema (project.py), repository (project_repo.py), service (project_service.py), API router (api/projects.py with 5 endpoints), registered in main.py. Frontend: TypeScript types + 5 project API methods in client.ts, ProjectListPage (list + create), ProjectDetailPage (info + documents + remove), "Add to Project" section in DocumentDetailPage, HomePetPage project button, App.tsx routing. Tests: 18 new backend tests, 2 new frontend test cases. All tests pass (backend 128/128, frontend 18/18, tsc clean). | JSON persistence for projects (same pattern as documents); idempotent document-project add; document removal from project does NOT delete document; deleted documents shown as "文档已删除" in project view. | No archive suggestion; no project-level Q&A; no project descriptions beyond plain text. |
| 2026-05-12 | Phase 4-B.1 UX Polish | Frontend-only UX polish: replaced select with project card list in Add-to-Project (clearer selection, icon-based state messages); restructured DocumentDetailPage layout (action area near top, Ask This Paper near report); added navigation context (back label changes based on library vs project origin, project badge); project doc rows now have explicit "查看" button. No backend changes. Tests: backend 128/128 pass (untouched), frontend 18/18 pass, tsc clean. | Navigation context lost on page refresh (falls back to library). DocumentDetailPage ~425 lines within threshold. | Project card list may be less convenient with 20+ projects. |
| 2026-05-12 | Phase 4-C Lightweight Archive Suggestion | Backend: schema (archive_suggestion.py), service (archive_suggestion_service.py) with deterministic keyword overlap + substring matching scoring, API endpoint (GET /api/documents/{id}/archive-suggestions), registered in main.py. Frontend: types + getArchiveSuggestions in client.ts, ArchiveSuggestion component with all states (loading/no_projects/no_signal/already_archived/suggested/error/failed), accept/dismiss actions, integrated into DocumentDetailPage. Tests: 14 new backend tests, 2 new frontend test cases. All tests pass (backend 142/142, frontend 20/20, tsc clean). | Scoring is heuristic keyword overlap — may be weak for vague projects/documents; suggestions not persisted; dismiss is client-side only. | No automatic archive; no project-level Q&A/RAG; no Ask v2; no token optimization; no Skill/MCP/scheduler/knowledge graph. |
| 2026-05-12 | Phase 4-C.1 Hotfix | Backend: added chunk text fallback (first 5 chunks) as signal source, expanded summary/report signal extraction (key_contributions, limitations, claim text), diagnostics field (signal_sources, token counts, sources_used, project_count), no_signal_reason differentiation (document_has_no_signals vs no_overlap), fixed misleading messages. Frontend: ArchiveSuggestion accepts refreshKey prop, DocumentDetailPage bumps refresh key after quick read success + deep report loaded via new ReadingReport onReportLoaded callback. Tests: 8 new test cases (summary/report signal extraction, chunk fallback, no_signal differentiation, diagnostics). All tests pass (backend 150/150, frontend 20/20, tsc clean). | Heuristic matching remains non-semantic; DeepSeek provider JSON/quick-read runtime crash recorded as separate risk not fixed here. |
| 2026-05-12 | Phase 5 Documentation Alignment | Documentation-only update: upgraded Phase 5 from "pet animations" to "Pet Persona System + Task Feedback + Onboarding + Internal MVP Packaging". Added Pet Persona design contract (PetPersona/PetCopywritingPack/PetSkin schemas), Phase 5-A/B/C/D breakdown, persona layout stabilization rules, task feedback state mapping, onboarding flow, IP/inspiration boundary, anti-drift rules, and coding task prompt templates. Updated PROJECT_MAP.md, ROADMAP.md, PROJECT_BASELINE.md, ARCHITECTURE.md, CHANGELOG_AGENT.md. No code changes. | Not run (documentation only). | Phase 5 coding not started. |
| 2026-05-12 | Phase 5-A0 Frontend Persona Contract | Frontend: personaTypes.ts (PetPersona, PetCopywritingPack, PetSkin TypeScript interfaces), copywriting.ts (two built-in personas — gugu-default cute penguin + professional-minimal, resolver functions), copywriting.test.ts (20 tests). UI labels/messages replaced in PetPlaceholder, HomePetPage, DocumentDetailPage, ReadingReport, AskThisPaperChat, ArchiveSuggestion, DocumentLibraryPage, ProjectDetailPage, ProjectListPage. No backend changes. No persona persistence (deferred to 5-A1). | Frontend 40/40 (20 new + 17 client + 3 pet state), tsc clean, vite build ok, git diff --check clean. | Persona selecting only programmatic (setActivePersona); no UI selector yet; no PetState.ts message migration; no PetSkin visual rendering beyond existing placeholders; Phase 5-A1 persona persistence + selector next. |
| 2026-05-12 | Phase 5-A1 Persona Selection & Persistence | Frontend: PersonaContext.tsx (React context + Provider + usePersona hook, synced with localStorage), PersonaSelector.tsx (two-card persona switch UI on settings page), copywriting.ts (localStorage persistence with STORAGE_KEY, initPersonaFromStorage, safe fallback), App.tsx (wrapped in PersonaProvider), ProviderSettingsPage.tsx (PersonaSelector integrated). Tests: 8 PersonaSelector + 7 persistence (55 total). No backend changes. | Frontend 55/55 (8 new PersonaSelector + 7 new persistence + 40 existing), tsc clean, vite build ok, git diff --check clean. | Persona switching is immediate on settings page but requires re-render on other pages; PetState.ts messages still hardcoded; no PetStateDisplay component yet. Phase 5-A2 or 5-B next depending on UI stability. |
| 2026-05-12 | Phase 5-B0 PetState Message Migration | PetState.ts: getBackendStatusMood() accepts optional PetCopywritingPack parameter, all 3 hardcoded "咕咕" messages migrated to copywriting pack values. PetStateDisplay.tsx: new React component mapping 11 task state keys (idle through resting) to persona-driven messages via usePersona() hook. ReadingReport.tsx: remaining hardcoded "让咕咕帮你仔细阅读" replaced with persona-driven deepReadActionName. HomePetPage: passes copy to getBackendStatusMood(). Tests: 8 updated PetState + 11 new PetStateDisplay = 71 total. No backend changes. | Frontend 71/71 (8 updated PetState + 11 new PetStateDisplay + 52 existing), tsc clean, vite build ok, git diff --check clean. | PetSkin visual rendering still emoji/CSS placeholders only; no task-state visual animation. Phase 5-A2 layout stabilization or Phase 5-B1 task-state visual next. |
| 2026-05-12 | Phase 5-A2 PetPanel Layout Stabilization | PetPanel.tsx: new reusable layout component (persona display name + tagline + state-driven placeholder + PetStateDisplay + children; full/compact modes). HomePetPage: replaced header+PetPlaceholder+status blocks with PetPanel (full mode, children=action buttons). DocumentDetailPage: loading state uses PetPanel compact. DocumentLibraryPage: loading/error states use PetPanel compact. ProjectDetailPage: loading state uses PetPanel compact. Removed unused getPersonaCopywritingPack imports from DocumentLibraryPage and ProjectDetailPage. Tests: 12 new PetPanel tests (83 total). No backend changes. | Frontend 83/83 (12 new PetPanel + 71 existing), tsc clean, vite build ok, git diff --check clean. | No visual differentiation between task states in placeholder; professional persona layout untested by real user. Phase 5-B1 task-state visual polish next. |
| 2026-05-13 | Phase 5-A3 Desktop Pet Shell Contract & Minimal Floating Mode | Dual-window model: Tauri config adds "pet" window (280×370, frameless, always-on-top, /?window=pet). Rust commands: focus_main_window command added; lib.rs window lifecycle updated (main close→hide via api.prevent_close(); pet close→stop_backend+exit). Frontend: MiniPetView component (compact floating pet with emoji, persona name, state message, double-click→focus main); App.tsx detects ?window=pet and routes to MiniPetView or MainApp. Documentation: dual-window product model defined. Tests: 4 new MiniPetView tests (87 total). | Frontend 87/87, tsc clean, vite build ok. Rust cargo check blocked by sandbox (same as prior runs). | Pet window close-to-exit is the only exit path in release build; main window close hides instead of exiting. Windows taskbar may show two icons. No tray icon support. Phase 5-B1 task-state visual polish next. |
| 2026-05-13 | Phase 5-A3.1 Floating Pet UX Hardening | Mini pet redesigned from small app window to transparent desktop-pet floating companion. Tauri config: pet window now 240×300, transparent:true, skipTaskbar:true, shadow:false. Rust: added show_pet_window command (restore hidden pet from main window), registered in lib.rs. MiniPetView: html/body/#root transparent background, pet emoji (82px) with radial glow backdrop, data-tauri-drag-region on root container for drag-anywhere, hover controls (📖open/👁️hide/✕exit) with fade-in, text-shadow on labels for readability over transparent background, tooltip "拖动移动 · 双击打开 Research Pet". Uses getCurrentWindow().hide() for hide, getCurrentWindow().close() for exit, invoke("focus_main_window") for open main. Tests: 9 MiniPetView tests (drag region, hover controls, no diagnostics, persona name, emoji, PetStateDisplay, hint) (92 total). | Frontend 92/92, tsc clean, vite build ok (56 modules), cargo check 0 errors 0 warnings, git diff --check clean. | Transparent window appearance not verified in actual Tauri build (sandbox limits); drag behavior depends on OS compositor support; hidden pet can be restored via show_pet_window Rust command from main window but no UI button wired yet. Phase 5-B1 task-state visual polish next. |
| 2026-05-13 | Phase 5-D0.4-A Pet Surface Audit + Runtime Persona Sync | **Why needed:** Manual QA after D0.3 found product-level issues: old 🐧 emoji placeholders in main-window surfaces (ReadingReport, AskThisPaperChat, OnboardingPage, DocumentDetailPage, ProjectListPage — 11 instances), home page showing success PNG as default, home pet alignment off, opaque PNG white matte, and runtime persona switch not updating the already-running mini pet window (required restart). **What was done:** (A) Transparent PNG verification: all 5 PNGs confirmed Format32bppArgb with Alpha=0 at all corners and edges via .NET pixel inspection. (B) Unified pet surface: created PetAvatar shared component wrapping PetVisualRenderer; replaced all 11 🐧 emoji instances across main-window pages/components; PersonaSelector tone icon kept as-is (selector indicator, not pet surface). (C) Home page: getBackendStatusMood ready case returns idle (was happy); HomePetPage layout stabilized with flexbox centering + max-width 360px wrapper. (D) Runtime cross-window sync: fixed PersonaContext storage event handler to update copywritingPack and skin (was only updating persona); created personaSync.ts with notifyPetPersonaChanged/subscribePetPersonaChanged; PersonaContext.setPersona emits sync on every change; MiniPetView subscribes and re-renders with new visual immediately. (E) Professional-minimal policy: MiniPetView calls getCurrentWindow().hide() when professional-minimal active, getCurrentWindow().show() when gugu/default restored; tray behavior unchanged; edge case: tray Show Pet may briefly show professional-minimal pet (non-blocking, documented). **Files created:** PetAvatar.tsx, PetAvatar.test.tsx (11 tests), personaSync.ts, personaSync.test.ts (10 tests). **Files modified:** PersonaContext.tsx (storage handler + setPersona sync), MiniPetView.tsx (prof-minimal visibility effect + subscribe), PetState.ts (idle default), PetState.test.ts (idle assertion), HomePetPage.tsx (alignment wrapper), ReadingReport.tsx (3 🐧→PetAvatar), AskThisPaperChat.tsx (3 🐧→PetAvatar), OnboardingPage.tsx (2 🐧→PetAvatar), DocumentDetailPage.tsx (1 🐧→PetAvatar), ProjectListPage.tsx (1 🐧→PetAvatar), MiniPetView.test.tsx (6 new D0.4-A tests). **Tests:** 284/284 pass (11 test files). TypeScript clean. Vite build ok. git diff --check clean. **Non-goals:** No backend/provider/reading/evidence/retrieval/import/packaging changes. No DeepSeek provider fixes. No animation/Live2D/Rive/Lottie. No new config. No Rust/Tauri changes. No skin marketplace/editor. |
| 2026-05-13 | Phase 5-D0.4-A1/A2/A3 Pet Layout Microfixes | **A1 (reverted):** Added global `margin:auto` to PetVisualRenderer to center home page pet. Manual QA found this broke document/reading/ask narration layouts (icon separated from text, right-aligned labels). **A2:** Reverted global centering; added `display:flex; justifyContent:center` to PetPanel's internal pet visual wrapper (local fix). **A3:** Defined stable `PetAvatarLayout` contract with three variants — `inline-tight` (default, `inline-flex; flexShrink:0` for flex-row narration), `row-centered` (`inline-flex` for centered status blocks with `textAlign:center` parents), `home-centered` (parent PetPanel handles centering). Updated all 10 PetAvatar call sites with explicit layout props. Added layout contract to ARCHITECTURE.md with surface-to-variant mapping table and forbidden patterns. **Files changed:** PetAvatar.tsx (layout prop + type), PetAvatar.test.tsx (9 new layout tests), ReadingReport.tsx (3 layout props), AskThisPaperChat.tsx (3 layout props), OnboardingPage.tsx (2), DocumentDetailPage.tsx (1), ProjectListPage.tsx (1), ARCHITECTURE.md (layout contract section). **Tests:** 114/114 pass (3 files). No backend/provider/Tauri changes. |
| 2026-05-13 | Phase 5-D0.4-A4 Provider Pet Migration + Pet Asset Usage Contract | **Provider migration:** Added `personaId` prop to PetAvatar for per-persona visual resolution; replaced PersonaSelector's raw `{p.tone === "cute" ? "🐧" : "●"}` with `<PetAvatar personaId={p.id} state="idle" size={28} layout="inline-tight" />`. **Pet Asset Usage Contract:** Added to ARCHITECTURE.md — asset directory contract (`assets/pet/<id>/`), naming contract (`<persona>_<state>.png`), quality contract (transparent PNG, same canvas size, centered subject, no baked text/UI), rendering chain (Page→PetAvatar→petVisualAssets→PetVisualRenderer), import rule (only petVisualAssets.ts imports PNGs), placeholder prohibition (no raw 🐧, no inline SVG, no direct img imports in pages), migration rule for new surfaces. **Files changed:** PetAvatar.tsx (+personaId prop), PersonaSelector.tsx (🐧→PetAvatar), PetAvatar.test.tsx (+3 personaId tests), ARCHITECTURE.md (+Pet Asset Usage Contract), PROJECT_MAP.md, CHANGELOG_AGENT.md. **Tests:** 30/30 pass (PetAvatar + PersonaSelector). Zero raw 🐧 in user-facing surfaces. |
| 2026-05-14 | Phase 5-D1 Closeout — Packaging Smoke ACCEPTED | Recorded final manual acceptance PASS: installer creates + launches packaged EXE, frontend-backend connectivity, quick reading, deep reading, Ask This Paper, uninstall-with-delete-data cleans app data + forces reconfiguration + requires document re-import, uninstall-without-delete-data preserves config/documents + skips onboarding. Four root causes fixed: (a) backend data dir mismatch with NSIS delete target, (b) packaged sidecar missing PyMuPDF due wrong Python / wrong collect target, (c) PowerShell preflight quoting bug, (d) PyInstaller argv scalar splatting bug. Known limitation: OS keyring credentials survive app-data deletion (documented in RELEASE_POLICY.md). No code changes — documentation closeout only. | Not run (documentation closeout). | OS keyring credential survival across uninstall. Next: Phase 6 backlog planning or Phase 5 exit gate review. |
| 2026-05-14 | Phase 5-C Hotfix: DeepSeek Structured Output Stability + Response Language Contract | **(A) Shared JSON extraction/repair utility** (`core/llm_json.py`): `strip_markdown_fences()`, `extract_json_object()` with prose-tolerant parsing (finds balanced `{...}` regions, rejects ambiguous multi-JSON), `unwrap_common_wrappers()` for `{result, data, answer}`, `detect_truncation()`, `parse_llm_json()` main entry point returning `(parsed_dict, ParseDiagnostics)`, `build_repair_prompt()`. **(B) Response language contract** (`core/response_language.py`): `DEFAULT_RESPONSE_LANGUAGE = "zh-CN"`, `ALLOWED_LANGUAGES = {"zh-CN"}`, `build_response_language_instruction()` for prompt injection. English NOT exposed. **(C) LLM client update** (`providers/llm_client.py`): `ChatResult` dataclass (content + finish_reason + diagnostics), `response_format` json_object support for known-compatible providers (OpenAI, DeepSeek, LongCat), `_supports_json_object()` capability detection, `chat_completion_with_repair()` for json_object→prompt_only fallback. **(D) Service updates**: All three pipelines (summarize_service.py, reading_report_service.py, ask_this_paper_service.py) use shared `parse_llm_json()`, inject zh-CN language instruction via prompt builder functions, run at most one repair retry on parse/validation failure, record enhanced diagnostics (parse_error_type, validation_error_type, retry_count, structured_mode, provider_name). **(E) Tests**: 122 new/modified tests covering: fenced JSON, prose+JSON, truncation detection, wrapper unwrapping, ambiguous multi-JSON rejection, repair retry success/failure, DeepSeek provider paths in all three services, zh-CN language instruction injection, JSON keys in English, diagnostics with parse status, raw excerpt not user-visible. Full suite: 227/227 pass. **(F) Architecture docs**: Added Section 12 "Provider Structured Output Contract" and Section 13 "Response Language Preference Contract" to ARCHITECTURE.md. **No pet UI, Tauri, frontend, or packaging changes.** |
