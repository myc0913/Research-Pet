# ROADMAP.md

> This file controls phase progression. Claude Code must not advance to the next phase until the current phase exit gate is satisfied and recorded here.

## 0. Current Phase

**Phase 5 — Pet Persona System + User Connection + Internal MVP (NEXT)**

Goal:

```text
Transform Research Pet from a usable research tool into a research companion users are willing to return to.
Focused on user connection, pet identity, task feedback, onboarding, and internal MVP packaging.
```

## 1. Phase Progression Rules

Claude Code may continue inside the current phase if:

- the next task is listed in this file;
- the task does not violate `PROJECT_BASELINE.md` MVP boundaries;
- the task has a clear acceptance gate;
- the task can update `PROJECT_MAP.md` afterward.

Claude Code must stop and request human review if:

- it wants to enter the next Phase;
- phase gates are incomplete;
- tests fail repeatedly;
- the task requires a broad architectural change;
- new dependencies significantly expand scope;
- the implementation would cross product boundaries.

## 2. Phase 0 — Desktop Shell and Local Runtime Loop

### Objective

Create a minimal app skeleton proving that the frontend, Tauri shell, Python sidecar, user data directory, logs, and health checks can work together.

### Required Deliverables

- Tauri app launches a React home page.
- Home page shows a placeholder penguin pet and backend status.
- Python FastAPI sidecar exposes:
  - `GET /api/health/live`
  - `GET /api/health/ready`
  - `GET /api/config/status`
- Tauri can start/stop the backend sidecar in dev mode or has a documented fallback for Phase 0.
- User data directory is initialized through the backend path resolver.
- Logs are written under the configured user data directory.
- Frontend displays ready/unready/error states with user-friendly text.
- Basic test/smoke commands are documented and runnable.
- `PROJECT_MAP.md`, `CONFIG_REGISTRY.md`, and `QUALITY_GATES.md` are updated.

### Phase 0 Task Queue

| ID | Task | Scope | Acceptance | Status |
|---|---|---|---|---|
| P0-T1 | Initialize repository skeleton | frontend/backend/tauri dirs, package config | app directories exist, commands documented | completed |
| P0-T2 | Implement backend health/config skeleton | FastAPI, config, paths, logging | health endpoints return expected JSON | completed |
| P0-T3 | Implement React home pet shell | frontend page, API client | UI shows backend status | completed |
| P0-T4 | Implement Tauri sidecar dev loop | Tauri commands/process manager | sidecar can be started, documented workaround exists | completed |
| P0-T5 | Add tests and smoke scripts | backend tests, frontend tests, smoke docs | targeted tests pass (12/12) | completed |
| P0-T6 | Phase 0 review and map update | docs/reviews | review passes or blockers listed | completed |

### Phase 0 Exit Gate

Phase 0 is complete only if all are true:

```text
✅ Dev mode can start frontend.                          (npm run dev, vite dev server on :1420)
✅ Backend can start and respond to /api/health/live.    (returns {"status":"ok"})
✅ /api/health/ready verifies user data dir and log path readiness. (returns checks)
✅ Frontend displays backend ready/unready/error state.  (HomePetPage polls + PetState maps)
✅ User data dir is not hardcoded outside the path resolver. (only config.py + paths.py)
✅ Logs do not expose secrets.                           (SecretRedactingFilter in place)
✅ Relevant backend/frontend smoke tests pass.           (7 backend + 5 frontend = 12/12)
✅ PROJECT_MAP.md reflects the actual implemented structure.
✅ CONFIG_REGISTRY.md lists all runtime config keys used.
✅ CHANGELOG_AGENT.md records the completed work.
```

Gate passed on: 2026-05-10

Verification evidence:
- Backend smoke: health/live (200), health/ready (200, dirs created), config/status (200, no secrets)
- Frontend: TypeScript clean, Vite build succeeds
- Tauri: cargo check passes
- Tests: 7/7 backend (pytest) + 5/5 frontend (vitest)

### Phase 0 Forbidden Work

```text
No PDF import.
No LLM calls.
No provider key storage beyond placeholder UI if explicitly planned.
No database schema unless needed for health/config smoke.
No ChromaDB.
No MCP.
No Skill system.
No complex Agent engine.
No advanced pet animation.
```

## 3. Phase 1 — PDF Import, Parse, and Document Library

### Objective

Allow the user to import PDFs, store raw files, parse text with page references, create chunks, and view documents.

### Required Deliverables

- PDF drag/drop and file picker import.
- Raw PDF saved to user data directory.
- Document and DocumentVersion persisted.
- File checksum computed.
- PyMuPDF text extraction.
- Chunks generated with page ranges and token estimates.
- Document list and detail page.
- Basic search by title/file name/text metadata.
- Friendly parse failure UI.

### Exit Gate

```text
- Import 5 sample PDFs.
- At least 4 produce non-empty extracted text.
- Document list displays title or filename.
- Document detail shows metadata and parse summary.
- Delete document does not corrupt other documents.
- Tests cover import, checksum, parse failure, and list/detail API.
```

Gate passed on: 2026-05-11

Phase 1 manual acceptance summary:

```text
1. PDF import and parse work.
2. Document save/delete work.
3. Backend persistence survives restart.
4. Text preview displays extracted content.
```

Acceptance verdict: PASS.

Known non-blocking parser/chunking risks:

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

### Forbidden Work

```text
No complex OCR.
No self-developed visual parser.
No deep reading report.
No global RAG.
```

## 4. Phase 2 — Provider Configuration and Quick Summary

### Objective

Allow the user to configure an AI provider and generate a schema-validated quick summary.

### Phase 2-A Status: Implemented (2026-05-11)

Implemented deliverables:
- Provider settings UI (ProviderSettingsPage with provider selector, model, base_url, api_key, test button).
- Provider test connection (POST /api/providers/test with classified error responses).
- OpenAI SDK backend adapter (providers/llm_client.py with ProviderError classification).
- QuickSummary Pydantic schema.
- Summarize endpoint (POST /api/documents/{id}/summarize with context pack → LLM → JSON parse → validate → persist pipeline).
- Friendly provider failure messages.
- Token/latency diagnostics hidden in collapsible details element.

### Phase 2-B Status: Implemented (2026-05-11)

Implemented deliverables:
- Provider profile CRUD (GET/POST/PATCH/DELETE /api/providers/profiles, POST set-default).
- Profiles persisted as JSON under <data_dir>/config/profiles.json (never contain api_key).
- Secure API key storage via Tauri keyring crate → OS credential manager.
- Tauri commands: set_secure_key, get_secure_key, get_secure_key_value, delete_secure_key.
- ProviderSettingsPage rewritten with full profile management, secure key save/delete, test with stored key.
- DocumentDetailPage auto-loads default profile, checks secure key, loads existing summary.
- GET /api/documents/{id}/summary for retrieving persisted summaries.
- Friendly prompts when no profile configured or API key missing.
- Transient in-memory fallback for dev mode (browser without Tauri).

### Required Deliverables

- [x] Provider settings UI.
- [x] API key storage strategy (Tauri keyring → OS credential store).
- [x] Provider test connection.
- [x] LLM backend adapter (openai SDK, not LiteLLM).
- [x] QuickSummary schema.
- [x] Friendly provider failure messages.
- [x] Minimal token/latency diagnostics hidden from normal UI.
- [x] Provider profile persistence (JSON config).
- [x] Default profile auto-load for summarize.
- [x] Summary retrieval on document re-open.

### Exit Gate

```text
- [x] Invalid API key shows clear failure. (tested: provider_auth_failed)
- [x] Valid API key completes test call. (tested: mocked success; manual Windows Tauri smoke with saved key passed)
- [ ] A parsed PDF can generate quick summary. (manual smoke pending)
- [x] Quick summary JSON passes schema validation. (tested: 9 summary tests)
- [x] Failure does not freeze UI. (async calls with loading states)
- [x] Provider profile persists across navigation. (tested: profile CRUD tests)
- [x] API key not stored in normal config/logs. (verified: schema never includes api_key)
- [x] Provider profile / saved key persists across app restart. (manual Windows Tauri smoke passed)
- [ ] Generate quick summary without re-entering config. (manual smoke pending)
```

### Forbidden Work

```text
No multi-step autonomous Agent.
No automatic external search.
No global QA.
```

## 5. Phase 3 — Evidence Layer and Deep Reading Report

### Objective

Generate trustworthy, evidence-grounded reading reports.

### Phase 3-A Status: Implemented (2026-05-11)

Implemented deliverables:
- [x] Evidence schemas: ClaimType, ConfidenceLabel, EvidenceRef, Claim, ContextPack, ContextPackEntry, ResearchReadingReport skeleton.
- [x] Context pack builder service: stable evidence_id from sha256(doc_id:ver_id:chunk_id)[:12], excerpts, token estimates.
- [x] Evidence validator: per-claim-type validation rules, filter_user_visible().
- [x] API endpoints: GET /api/documents/{id}/context-pack, GET /api/documents/{id}/evidence.
- [x] Backend tests: 21 new tests covering context pack, evidence refs, claim validation.
- [x] Evidence IDs are deterministic and stable across rebuilds.

### Phase 3-B Status: Implemented (2026-05-11)

Implemented deliverables:
- [x] Claim extraction LLM pipeline (context pack → LLM → JSON parse → schema validate → evidence bind → evidence validate).
- [x] ResearchReadingReport generation with validated ReportClaims organized by section.
- [x] Pet narration (pet_summary field generated by LLM).
- [x] Evidence binding: evidence_id resolution against context pack, unknown ID downgrading.
- [x] Confidence overview with per-label counts.
- [x] Report persistence via DocumentRepository.
- [x] POST /api/documents/{id}/read and GET /api/documents/{id}/report endpoints.
- [x] Backend tests: 18 new tests covering success, malformed JSON, schema-invalid JSON, evidence binding, unknown IDs, direct_fact hiding, model_inference behavior, persistence, provider failures.

### Phase 3-C Status: Implemented (2026-05-12)

Implemented deliverables:
- [x] ReadingReport component with PetNarrationCard, QuickInsightCards, FullReportAccordion (key_contributions, experiments_and_results, limitations, open_questions, important_terms, recommended_reading_order).
- [x] ConfidenceBadge component for verified/ai_generated/external/uncertain/invalid labels.
- [x] EvidenceDrawer for inspecting evidence_id, page, chunk_id, excerpt per claim.
- [x] DeveloperTracePanel collapsed by default (HTML `<details>` element).
- [x] TypeScript types + API client methods (readDocument, getDocumentReport).
- [x] Backend validation for empty provider fields (returns 400 provider_config_missing).
- [x] Frontend guards: checks for profile + API key before POST /read.
- [x] All report states handled: no-report, generating, ready, partial, failed, error, provider-missing.
- [x] user_visible=false claims filtered from default view.
- [x] API client test expanded (11 tests).

### Phase 3-D (Acceptance and Hardening): **Completed (2026-05-12)**

Implemented deliverables:
- [x] Manual deep reading smoke with real LLM provider on 3+ papers.
- [x] Frontend acceptance: verified report display, evidence interaction, confidence badges.
- [x] Developer trace hardening (diagnostics panel hidden by default).
- [x] Existing quick summary flow regression check.
- [x] Phase 3 total acceptance achieved.

### Phase 3 Exit Gate — PASSED (2026-05-12)

```text
- [x] direct_fact claims all have evidence_refs. (Phase 3-A validators enforce this)
- [x] Strong factual claims without evidence are not shown as verified. (Phase 3-A validators enforce this)
- [x] Report distinguishes Verified / AI Generated / External / Uncertain. (schemas in place)
- [x] User can inspect claim source excerpt/page. (EvidenceDrawer in ReadingReport component)
- [x] 3+ sample papers produce human-acceptable reports. (manual acceptance passed)
- [x] Backend tests pass (92/92).
- [x] Frontend tests pass (14/14).
- [x] TypeScript clean.
- [x] Provider-empty 500 risk fixed: backend validation returns 400 provider_config_missing.
- [x] Frontend provider guards prevent /read calls without profile + API key.
```

Known risks recorded in PROJECT_MAP.md:
- Empty provider fields: fixed in Phase 3-C (backend returns 400, frontend guards exist).
- ReadingReport.tsx ~530 lines — sub-component extraction candidate.
- reading_report_service.py 518 lines — prompt/evidence extraction candidate.
- LLM prompt not tuned against broad paper types.
- No component-level React rendering tests.

### Forbidden Work

```text
No complex Skill loop.
No knowledge graph.
No Related Work generator.
```

## 6. Phase 4 — Ask This Paper and Basic Project Archive

### Objective

Enable grounded single-paper questions and basic project organization.

### Required Deliverables

- Ask This Paper chat.
- Current-document chunk retrieval.
- Evidence-cited answers.
- Unknown answer when evidence is insufficient.
- Project create/list/detail.
- Add/remove document to/from project.
- Lightweight archive suggestion.

### Exit Gate

```text
- Ask answers do not cite nonexistent pages.
- Empty retrieval does not produce fabricated facts.
- User can create project and archive document.
- Project page shows associated documents.
```

### Forbidden Work

```text
No cross-project global QA.
No autonomous high-risk writes.
```

## 7. Phase 5 — Pet Persona System + User Connection + Internal MVP

### Objective

Transform Research Pet from a usable research tool into a research companion users are willing to return to. This phase is NOT about complex pet simulation, skin marketplace, or visual gimmicks. It is about user connection, pet identity, task feedback, onboarding, and internal MVP packaging.

### Product Positioning Upgrade (2026-05-12)

Phase 5 is not merely "add pet animations". Phase 5 is "Pet Persona System + user connection layer + onboarding/internal MVP polish".

The goal is to make Research Pet feel like a coherent research companion:
- The pet has a configurable identity/persona.
- Task feedback is expressed through the pet.
- Onboarding builds user connection.
- Copywriting aligns with the selected persona.
- The app remains academically serious, evidence-grounded, and useful.

### IP and Inspiration Boundary

- The project may be inspired by the broad appeal of cute internet penguin-like mascots.
- The project must NOT copy or closely imitate any existing game/anime/IP character, asset, name, pose, or distinctive design.
- Do NOT download or commit third-party character assets unless license is explicit and compatible.
- Built-in default assets should be original, placeholder, or permissively licensed.
- Future user-imported persona packs should be treated as user-provided local assets, not distributed project assets.

### Default Gugu Penguin Visual Baseline

The default cute gugu penguin persona follows this visual direction:

- **Silhouette**: Original round baby-penguin research companion. Compact rounded body, oversized head, tiny flippers, small feet. Strong simple silhouette readable at small desktop-pet sizes.
- **Colors**: Black-and-white penguin body, warm yellow beak and feet. Default accent palette: teal / warm cream / soft neutral. Colors should remain replaceable by persona/skin.
- **Expression**: Expressive eyes and simple face, low-aggression and friendly. Curious, diligent, supportive, and lightly academic tone.
- **Academic accessories** (optional): Round glasses, teal scarf, small notebook, note pouch, or reading book. Used selectively to reinforce the research-reading companion identity.
- **State variants**: idle, importing, parsing, reading, thinking, recommending, done, warning, error, resting.
- **Feel**: A research-reading companion, not a generic pet game character.

**Asset rules**: Built-in default visual assets must be original, placeholder, or permissively licensed. Do not copy or closely imitate any existing IP mascot, including Endfield-related designs. Do not commit downloaded fan art or third-party character assets.

**Implementation guidance**: Phase 5-A should first implement simple placeholder SVG/CSS/state asset mapping. Do not introduce Live2D/Rive/Lottie before the persona contract is stable. Do not block Phase 5-A on final polished art. Use this baseline as direction for original assets, not exact illustration quality.

### Phase 5-A: Pet Persona Contract & Layout Stabilization

**Goal:** Create a stable product/persona contract before implementing visual polish.

**Scope:**
- Define PetPersona / PetSkin / PetCopywritingPack concepts in documentation and schemas.
- Make clear that future code should remove hardcoded "咕咕阅读" style strings where appropriate and route them through persona-driven copy.
- Stabilize where the pet appears in the layout: Home, Document Detail, Reading Result, Ask This Paper, Project Archive.
- Keep the default gugu penguin persona.
- Add at least one professional/minimal persona as a validation target in later coding.
- Define and implement the two-window desktop pet shell: mini floating pet window + main research workspace window.
- Phase 5-A3.3 product decision: the mini floating pet is mascot-only; application controls belong to the system tray.
- Future: drag PDF onto mini pet -> import into document library; not implemented in Phase 5-A3.3.

**Do not:**
- Build a marketplace.
- Implement uploaded custom skins.
- Add complex animation runtime.
- Clone any existing IP character.

**Acceptance:**
- Future implementation can switch pet name/copy/state feedback without breaking research functions.
- Documentation clearly separates visual skin, motion set, copywriting pack, and task state.
- Mini floating pet window displays pet identity only, remains draggable, and can open/focus the main window by double-click.
- System tray can open/focus main, show pet, hide pet, and exit the app; hidden pet is recoverable from the tray.
- Main research workspace remains fully functional when opened.

### Phase 5-A Acceptance Gate — PASSED (2026-05-13)

Phase 5-A is functionally complete with all 10 manual acceptance checks passed.

**Manual acceptance (Windows Tauri dev):**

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

**Two-surface product model delivered:**

| Surface | Role |
|---|---|
| Mini Floating Desktop Pet | Desktop companion (160×180, transparent, frameless, always-on-top, skipTaskbar); mascot body only; draggable; double-click→focus main |
| Main Research Workspace Window | Full research workspace (1024×720, resizable) |
| System Tray Control Center | Open/Show/Hide/Exit; hidden pet recovery |
| In-app PetPanel | Contextual pet companion within main window |

**Mini pet is mascot-only:** No persistent text, no large checkmark, no hover control buttons. Controls live exclusively in the system tray.

**Reserved future feature:** Drag PDF onto desktop pet to import into document library (not implemented).

**Remaining risks:**
- Visual assets still placeholder-level (emoji/CSS only).
- Task-state visual feedback minimal.
- Onboarding not yet implemented (Phase 5-C).
- Packaged installer smoke not yet completed (Phase 5-D).

**Code-level sub-phases implemented:** 5-A0, 5-A1, 5-A2, 5-A3, 5-A3.1, 5-A3.2, 5-A3.3, 5-A3.4, 5-B0.

**Tests:** Backend 150/150, Frontend 92/92 (prior full-suite runs); TypeScript clean; Cargo check passes; git diff --check clean.

**Next recommended step:** Phase 5-B2 — Wire Backend Task State to Mini Pet Window, or Phase 5-C1 — First-run Onboarding Flow.

### Phase 5-B1 Status: Implemented (2026-05-13)

Phase 5-B1 delivered a skin-agnostic state visual contract for the mini desktop pet:

- `PetTaskState` type (11 semantic states) in personaTypes.ts.
- `MiniPetVisualState` contract (glyph, fallbackBadge, fallbackEffect, priority, durationPolicy, ariaLabel).
- `PetSkin.fallbackMode` and optional `stateAssetMap` with PetTaskState keys.
- `petStateVisual.ts` resolver with DEFAULT_STATE_VISUALS, three-tier glyph fallback, badge/effect resolution.
- `MiniPetView` consumes resolved visual state; renders small fallback badges and CSS effect classes.
- Both gugu-default (badge-overlay) and professional-minimal (effect-only) resolve correctly.
- Docs corrected: B1 redefined as skin-agnostic contract before any code was written.

Tests: Frontend 144/144 (32 petStateVisual + 27 MiniPetView + 85 existing). TypeScript clean. Vite build ok.

### Phase 5-B: Pet State & Task Feedback Polish

**Goal:** Make task progress understandable without opening developer diagnostics.

**Phase 5-B1 — Mini Pet State Visual Contract & Fallback Accents:**

Define a skin-agnostic state visual protocol for the mini desktop pet.

Scope:
- Define `PetTaskState` type (11 semantic states).
- Define `MiniPetVisualState` contract (glyph, fallbackBadge, fallbackEffect).
- Extend `PetSkin` with optional stateAssetMap (PetTaskState keys) and `fallbackMode`.
- Implement `petStateVisual.ts` resolver that maps PetTaskState → visual state.
- Update `MiniPetView` to consume resolved visual state without hardcoding gugu-specific rendering.
- Ensure both gugu-default and professional-minimal personas resolve state visuals correctly.

State semantics are stable across pet skins/personas. Skins may optionally provide state-specific assets; if a skin lacks a state asset, the system uses fallback badges/effects. Future custom persona/skin packs are not required to provide all state assets.

**Phase 5-B2 (future):** Wire real backend task state into the mini pet window and PetPanel so users see live task progress through the visual contract.

**Do not:**
- Bind state visuals only to gugu-default.
- Add Live2D/Rive/Lottie runtime.
- Add new image/binary assets.
- Expose raw provider diagnostics in normal UI.
- Hide real failures behind cute messages.
- Turn task feedback into a toy system.

**Acceptance:**
- PetTaskState type exists and is independent from any specific pet image.
- MiniPetVisualState contract exists with fallbackBadge/fallbackEffect.
- PetSkin supports optional stateAssetMap and fallbackMode.
- Visual resolver handles missing skin assets safely.
- MiniPetView consumes resolved visual state; no hardcoded gugu-specific state logic.
- State visuals work for both gugu-default and professional-minimal.
- Mini pet remains clean mascot-only (no text, no buttons, no checkmark, no card UI).
- Drag/double-click/tray behavior unchanged.
- No Tauri/backend/research logic changes.

### Phase 5-C: Onboarding / First-run MVP Flow

**Goal:** Build the first emotional connection and guide the user to the first successful paper reading.

**Scope:**
- First-run welcome.
- Persona style selection.
- Provider configuration guidance.
- First PDF import guidance.
- Explanation of evidence-grounded reading.
- First successful quick/deep reading path.

**Recommended flow:** Welcome → choose persona style → configure provider → import first PDF → gugu explains reading process → show first result.

**Do not:**
- Force users into advanced settings.
- Expose internal trace during onboarding.
- Require command line, Docker, Python, or config-file editing.

**Acceptance:**
- New user can understand what to do next.
- Onboarding supports both cute companion style and more professional style.
- The flow reinforces trust: evidence refs, local data, and uncertainty handling.

### Phase 5-C1.0 Status: Implemented (2026-05-13)

Phase 5-C1.0 delivered the first-run onboarding shell MVP:

- `onboardingState.ts`: localStorage-backed first-run detection (`research_pet.onboarding_completed`), safe corruption fallback, markComplete/reset.
- `OnboardingPage.tsx`: 6-step onboarding (Welcome, Persona with PersonaSelector reuse, Provider guidance, First PDF guidance, Trust explanation, Finish with persona-aware completion), skippable, persistent.
- `App.tsx` integration: onboarding gate before MainApp; mini pet window and tray behavior unchanged.
- No backend changes; no provider/import/reading/evidence logic changes.

### Phase 5-C1.1.1 Status: Implemented (2026-05-13)

Phase 5-C1.1.1 repaired preset accuracy and external link permissions:

- DeepSeek base URL corrected: `https://api.deepseek.com` (removed incorrect /v1 suffix)
- LongCat base URL corrected: `https://api.longcat.chat/openai` (matches project-known working config)
- LongCat model corrected: `LongCat-Flash-Lite` (replaced guessed `longcat-chat`)
- PROVIDERS map in ProviderSettingsPage corrected to match presets
- Tauri capabilities/default.json created with `shell:allow-open` permission
- `openExternalUrl.ts` utility using @tauri-apps/plugin-shell open() with browser dev fallback
- ProviderSettingsPage API key help links now use button + openExternalUrl (replaces broken `<a>` tags)
- Model discovery deferred with explanatory UI note

### Phase 5-C1.1 Status: Implemented (2026-05-13)

Phase 5-C1.1 delivered provider presets, live onboarding guidance, and reopen onboarding:

- `providerPresets.ts`: ProviderPreset type + 4 presets (LongCat, DeepSeek, OpenAI, Custom) with displayName, description, apiKeyHelpUrl, defaultBaseUrl, recommendedModels, defaultModel.
- `ProviderSettingsPage.tsx`: preset selector (fills base_url/model on selection), API key help links per preset, reopen onboarding button (resets onboarding_completed, reloads page).
- `OnboardingPage.tsx` ProviderStep: live profile check via apiClient.listProfiles — shows configured/not-configured/error states with friendly guidance.
- `OnboardingPage.tsx` FirstPdfStep: document count via apiClient.listDocuments — shows count/empty/error states with friendly guidance.
- `onboardingState.ts`: resetOnboarding() removes only the onboarding key — preserves all other data (persona, provider config, documents, projects, reports).
- No backend/provider/import/reading logic changes.

**Phase 5-C2 Status: IMPLEMENTED (2026-05-13)**

**Phase 5-C2.1 Status: IMPLEMENTED (2026-05-13)** — Duplicate preflight repair:
- Manual testing revealed that neither drop-to-pet nor manual import performed duplicate detection. Backend `import_pdf()` never checks SHA256 against existing documents.
- C2.1 added client-side SHA256 duplicate preflight (`computeFileSha256` via FileReader + Web Crypto API) shared by both manual and drop-to-pet paths.
- `startImportFlow(file, source)` computes SHA256, filters existing documents by `file_size`, fetches details for candidates, compares `file_sha256`.
- Duplicate decision UI: `open_existing` (navigate to existing), `force_import` (import anyway), `取消` (cancel).
- No backend changes. No new backend endpoints. Preflight is frontend-only.

Phase 5-C2 delivered drop-to-pet PDF import using Tauri onDragDropEvent + Rust staged PDF state + localStorage cross-window notification:

- **Strategy**: Strategy B variant — minimal Rust command for file byte reading, localStorage flag for cross-window notification, existing apiClient.importAndParse for import.
- **MiniPetView**: Tauri `getCurrentWindow().onDragDropEvent()` listener detects file drops; validates .pdf extension; calls `stage_dropped_pdf` Rust command to read file bytes into managed state; sets transient localStorage pending-drop flag; invokes `focus_main_window`; publishes `importing` pet task state; reports non-PDF drops as `warning`; handles multiple files by accepting first PDF only; drag-to-move and double-click preserved (different event types).
- **DocumentLibraryPage**: On mount checks for pending-drop flag; calls `consume_staged_pdf` Rust command to retrieve staged file bytes; creates browser File from bytes; calls existing `apiClient.importAndParse(file)`; publishes `done`/`error` pet task state; clears pending-drop flag.
- **Duplicate/preflight**: Fully preserved — import goes through `apiClient.importAndParse` → backend `/documents/import-and-parse` which includes the existing duplicate_strategy logic.
- **Cross-window transport**: `petTaskState.ts` extended with `PendingDropSnapshot` type and `research_pet.pending_drop` localStorage key; `storage` event used for cross-window notification.
- **No backend import rewrite**. No auto-reading. No non-PDF import. No batch import.
- **File size guard**: PDF files > 100MB rejected with clear warning (MVP safety limit; Rust command returns error).

Architecture decisions:
- Staged PDF lives in Rust `StagedPdfState(Mutex<Option<StagedPdf>>)` — no file data in localStorage, no file paths persisted.
- Cross-window notification via small localStorage flag (filename + timestamp only, no path, no data); cleared after import success/failure.
- Pet window uses Tauri-level `onDragDropEvent` (not HTML5 DOM drag/drop) to avoid conflict with pointer event arbitration.

### Phase 5-C1.1 Scope — IMPLEMENTED (2026-05-13)

Goal: Improve first-run usability by adding provider presets, live onboarding guidance, and reopen-onboarding entry.

Scope:
1. **Provider presets**: Define frontend provider presets (LongCat, DeepSeek, OpenAI, Custom) with displayName, description, apiKeyHelpUrl, defaultBaseUrl, recommendedModels, defaultModel. Presets are convenience defaults; user can still manually edit base_url/model after selection.
2. **Provider presets in ProviderSettingsPage**: Add preset selector that fills base_url/model fields on selection; API key help links using apiKeyHelpUrl; preserve existing save/test/delete flow; do not break custom provider setup.
3. **Onboarding live provider guidance**: Provider step shows whether at least one provider profile is saved; links to provider settings; friendly fallback when no config detected.
4. **Onboarding live document guidance**: First PDF step shows document count from existing API; guides to document library if empty; safe fallback on API failure.
5. **Reopen onboarding**: Settings/ProviderSettingsPage exposes "重新查看新手引导" button that resets onboarding_completed; does not delete documents, provider config, persona, projects, reports, or data.

Do not:
- Store API keys in localStorage
- Overwrite existing provider configuration silently
- Implement drag PDF onto pet import (C2, next phase)
- Change backend/provider execution logic
- Change reading/evidence correctness rules
- Add new backend API endpoints

### Phase 5-D: Internal MVP Packaging Smoke

**Goal:** Confirm the product behaves like an installable internal MVP, not a dev-only demo.

**Scope:**
- Windows package smoke.
- First-run persistence.
- Provider config persistence.
- Persona config persistence.
- Import/read/ask/archive persistence across restart.
- Friendly error coverage.
- Internal feedback entry.

**Acceptance:**
- Install/start/import/read/ask/archive/restart flow works.
- User data persists after restart.
- No developer panel is required for normal use.
- Failures have understandable next steps.

### Phase 5 Anti-Drift Rules

Stop or ask for clarification if a task tries to:

```text
- Build a pet marketplace.
- Build a full skin editor.
- Add Live2D/Rive/Lottie runtime before the persona contract is stable.
- Introduce cloud sync/community sharing.
- Implement pet leveling, coins, affection points, or gamified progression beyond minimal milestone text.
- Clone "Endfield penguin", "administrator penguin", or any existing IP look.
- Rewrite reading/evidence/backend logic while doing pet UI work.
- Expose developer diagnostics in the main user flow.
- Add LangGraph/Celery/MCP/agent scheduler under the name of Phase 5 polish.
```

### Phase 5 Coding Task Prompt Templates

#### Phase 5-A Coding Prompt

```
Current phase: Phase 5-A — Pet Persona Contract & Layout Stabilization
Task goal: Implement PetPersona schema, PetCopywritingPack schema, PetSkin schema, persona config persistence, and default persona; wire layout so pet appears consistently across all pages.
Allowed scope: apps/backend/research_pet/schemas/persona.py, repositories/persona_repo.py, services/persona_service.py, api/persona.py; apps/desktop/src/config/persona.ts, features/pet/copywriting.ts; existing page layout adjustments.
Forbidden scope: No animation runtime, no marketplace, no skin editor, no IP-copying assets, no reading/evidence/backend logic changes.
Implementation requirements: Schemas for PetPersona/PetCopywritingPack/PetSkin; JSON persistence; API endpoints; TypeScript types; persona-driven copy for at least top 3 user-facing strings.
Required tests: Backend tests for persona CRUD, copywriting resolution; frontend tests for persona-driven string resolution.
Acceptance gates: Switching persona changes labels/messages but not research output; two personas exist; pet layout position consistent.
```

#### Phase 5-B Coding Prompt

```
Current phase: Phase 5-B — Pet State & Task Feedback Polish
Task goal: Implement complete pet state machine (idle/importing/parsing/reading/thinking/recommending/done/warning/error/resting); map each state to visual + message + trigger; wire into all pipelines.
Allowed scope: apps/desktop/src/features/pet/PetStateDisplay.tsx, petStateMachine.ts; persona_service.py state-to-message mapping; existing page components.
Forbidden scope: No raw diagnostics in normal UI; no hiding real failures; no gamification; no complex animation runtime.
Required tests: Frontend tests for state mapping/transitions; backend tests for task state → feedback mapping.
Acceptance gates: User understands all operation states; failure states provide next actions; developer diagnostics hidden.
```

#### Phase 5-C Coding Prompt

```
Current phase: Phase 5-C — Onboarding / First-run MVP Flow
Task goal: Build first-run onboarding: welcome → persona selection → provider setup → first import → reading explanation → first success.
Allowed scope: OnboardingPage.tsx; onboarding backend API/service; App.tsx routing; onboarding-related components.
Forbidden scope: No advanced settings exposure; no internal trace; no CLI/Docker/Python/config-file requirements; no reading/evidence logic changes.
Required tests: Frontend tests for onboarding states; backend tests for first-run detection and completion.
Acceptance gates: New user understands what to do next; supports cute and professional styles; reinforces trust.
```

#### Phase 5-D Coding Prompt

```
Current phase: Phase 5-D — Internal MVP Packaging Smoke
Task goal: Verify packaged Windows app: installer, persistence, error coverage, feedback entry.
Allowed scope: Tauri config; sidecar hardening; error boundaries; persistence verification; smoke documentation.
Forbidden scope: No new features; no logic changes; no complex animation; no cloud sync.
Required tests: Manual smoke checklist (install/start/import/read/ask/archive/restart); automated persistence tests.
Acceptance gates: Full flow works; data persists after restart; no dev panel needed; errors have next steps.
```

### Phase 5 Overall Exit Gate

```text
- New user completes first reading within 5 minutes.
- Normal UI is understandable without developer panel.
- Failures provide next-step buttons.
- Packaged app can install, start, import, read, exit, restart, and retain data.
- Persona switching changes presentation but not research output.
- Onboarding supports at least two persona styles (cute + professional).
```

### Phase 5 Forbidden Work

```text
No pet marketplace.
No full skin editor.
No Live2D/Rive/Lottie runtime before persona contract is stable.
No cloud sync/community sharing.
No pet leveling, coins, affection points, or gamified progression.
No IP-infringing character assets.
No rewriting reading/evidence/backend logic during pet UI work.
No exposing developer diagnostics in main user flow.
No LangGraph/Celery/MCP/agent scheduler under Phase 5 polish.
```

## 8. Phase 6+ Backlog

Only after MVP gates are stable:

1. Global library RAG.
2. Skill Delta pending / accept / reject.
3. Project-level synthesis.
4. MCP external retrieval.
5. Citation network / knowledge graph.
6. Related Work writing assistant.
7. Agent Scheduler.
8. Plugin market.
9. Advanced pet animation system (Live2D/Rive/Lottie — only after persona contract stable).
10. Custom persona/skin import by users.
11. Pet milestone cosmetics (minimal, non-gamified).
12. Multi-turn Ask conversation history.
