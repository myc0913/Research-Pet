# ROADMAP.md

> This file controls phase progression. Claude Code must not advance to the next phase until the current phase exit gate is satisfied and recorded here.

## 0. Current Phase

**Phase 4 — Ask This Paper and Basic Project Archive**

Goal:

```text
Enable grounded single-paper questions and basic project organization.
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

## 7. Phase 5 — Pet Experience and Internal MVP

### Objective

Make the product pleasant and usable for internal testing.

### Required Deliverables

- Basic pet animations/states.
- Complete onboarding flow.
- Reading progress state expression.
- Friendly error system.
- Feedback entry.
- Windows installer smoke.

### Exit Gate

```text
- New user completes first reading within 5 minutes.
- Normal UI is understandable without developer panel.
- Failures provide next-step buttons.
- Packaged app can install, start, import, read, exit, restart, and retain data.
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
