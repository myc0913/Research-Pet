# ARCHITECTURE.md

> This file defines architecture boundaries. Claude Code must use this file to avoid large-file accumulation, mixed responsibilities, duplicated config, and uncontrolled cross-module coupling.

## 1. Architecture Principle

Research Pet should remain a maintainable desktop product, not an experimental monolith.

Architecture priorities:

```text
clear module ownership
central configuration
observable pipeline
schema-validated data flow
small files with single responsibility
hidden developer diagnostics
user-friendly pet UI
```

## 2. High-Level Architecture

```text
Tauri Shell (two-window model)
├── Mini Pet Floating Window ("pet")
│   └── React Frontend (?window=pet)
│       └── MiniPetView
│           ├── mascot-only persona visual
│           ├── drag body after movement threshold → start_drag_pet_window Rust command
│           └── two quiet clicks → focus_main_window Rust command
│
├── Main Research Window ("main")
│   └── React Frontend
│       ├── pages
│       ├── components
│       ├── features
│       │   └── pet (persona state, copywriting, visual display)
│       ├── api client
│       ├── stores
│       └── config
│           └── persona config (TypeScript types, default copywriting)
│
├── Tauri Commands
│   ├── sidecar lifecycle
│   ├── secure key access
│   ├── file dialogs
│   ├── focus_main_window / show_pet_window / hide_pet_window / start_drag_pet_window / exit_app
│   └── OS integration
│
├── System Tray
│   └── Open Research Pet / Show Pet / Hide Pet / Exit
│
└── Python FastAPI Sidecar
    ├── api routers
    │   └── persona API (config, copywriting)
    ├── services
    │   └── persona service (CRUD, copywriting resolution, state mapping)
    ├── repositories
    │   └── persona repo (JSON persistence)
    ├── schemas
    │   └── persona schemas (PetPersona, PetCopywritingPack, PetSkin)
    ├── providers
    ├── core config/paths/logging/errors
    └── local stores: JSON files
```

### 2.1 Two-Window Model

Research Pet uses two Tauri windows with distinct roles:

| Window | Label | Size | Style | Role |
|---|---|---|---|---|
| Mini Pet Floating | `pet` | 160×180 | Transparent, frameless, always-on-top, skipTaskbar, no shadow | Desktop companion floating directly on desktop; mascot body only; draggable; double-click opens main |
| Main Research | `main` | 1024×720 | Normal, resizable | Full research workspace; document library, reading, ask, archive, settings |

**Pet window visual design (Phase 5-A3.4):**
- Transparent window background (`transparent: true` in Tauri config; html/body/#root all transparent via CSS)
- Mascot-only persona idle visual with soft radial glow backdrop; no card, panel, or rectangular background
- No persistent text labels, no large checkmark, no hover Open / Hide / Exit buttons
- Dedicated pet-body interaction surface only. It is not a `data-tauri-drag-region`, because native drag-region semantics consume double-click routing on Windows.
- Pet body pointer handling records pointer down, starts native `start_drag_pet_window` only after movement exceeds a small threshold, and treats two quiet click candidates as double-click open.
- No developer diagnostics, no document/report UI, no settings
- `skipTaskbar: true` — pet does not appear in Windows taskbar as a separate app

**Window lifecycle:**
- App launch: both windows created from `tauri.conf.json`
- Main window close: `api.prevent_close()` → window hidden (pet window remains)
- Pet window close: stops backend sidecar → exits entire app
- Double-click pet without dragging: frontend click/drag arbitration invokes `focus_main_window` Rust command → `window.show()` + `window.set_focus()`

**Tray lifecycle (Phase 5-A3.3):**
- Rust-side tray menu is created in `apps/desktop/src-tauri/src/lib.rs` using the existing app icon.
- Open Research Pet / 打开主窗口: `focus_main_window`
- Show Pet / 显示宠物: `show_pet_window`
- Hide Pet / 隐藏宠物: `hide_pet_window`
- Exit / 退出: `exit_app` → stops backend sidecar and exits the whole app.
- Hidden pet recovery path is the tray Show Pet action.
- Pet window OS close still triggers the existing `CloseRequested` cleanup path.
- Future: drag PDF onto mini pet -> import into document library; not implemented in 5-A3.3 and WebView drag/drop is not intentionally disabled.

**Frontend window detection:**
- Both windows load the same React build
- `App.tsx` checks `window.location.search` for `?window=pet`
- Pet window renders `MiniPetView`; main window renders `MainApp` with full routing
- In dev mode (browser), only the main window path exists; `?window=pet` is never set

## 3. Backend Layer Rules

### 3.1 `api/`

Purpose:

- Request parsing.
- Response formatting.
- HTTP status handling.
- Calling service methods.

Must not:

- Contain business workflows.
- Read/write files directly.
- Call LLM providers directly.
- Construct user data paths directly.
- Contain large prompt strings.

### 3.2 `services/`

Purpose:

- Business workflows.
- Orchestrating repositories, providers, schemas, and validators.
- Implementing pipeline steps.

Must not:

- Contain raw SQL if a repository exists.
- Read environment variables directly.
- Format frontend-specific UI text except stable error codes/messages.
- Hide provider/evidence failures.

### 3.3 `repositories/`

Purpose:

- SQLite persistence.
- File-store persistence metadata.
- Query/update primitives.

Must not:

- Call LLM providers.
- Contain user-facing product decisions.
- Own business workflows.

### 3.4 `providers/`

Purpose:

- LLM provider adapters.
- Metadata provider adapters.
- Provider-specific error normalization.

Must not:

- Decide what is user-visible.
- Persist business data.
- Bypass schema validation.

### 3.5 `schemas/`

Purpose:

- Pydantic models.
- API DTOs.
- Data contracts.
- LLM structured-output contracts.

Must not:

- Run I/O.
- Read config.
- Call services.

### 3.6 `core/`

Purpose:

- Config loading.
- Path resolution.
- Logging setup.
- Error codes.
- Dependency injection / app bootstrap.

Must not:

- Contain feature-specific workflows.
- Call LLM providers.

## 4. Frontend Layer Rules

### 4.1 `pages/`

Purpose:

- Route-level composition.
- Page state orchestration.
- Layout-level decisions.

Must not:

- Implement reusable UI primitives.
- Duplicate API calls directly with `fetch` if `api/client.ts` exists.
- Contain complex data transformation that belongs in services/hooks.

### 4.2 `components/`

Purpose:

- Reusable UI components.
- Presentational logic.

Must not:

- Know backend internals.
- Own global data fetching unless designed as a smart component.

### 4.3 `features/`

Purpose:

- Domain-specific frontend modules such as pet, documents, reading, projects.
- Feature-level hooks and components.
- Pet persona state display, copywriting resolution, and visual state rendering.
- Mini pet floating window view (MiniPetView) — only rendered in the Tauri `pet` window.
- Must not: contain provider logic, bypass persona copywriting for hardcoded strings, or expose developer diagnostics in normal UI.

#### 4.3a Mini Pet Window Rules

The `MiniPetView` component rendered in the mini pet floating window:
- Must show only the mascot body / persona visual.
- Must render with transparent background — html/body/#root all set to `background: transparent` via useEffect.
- Pet-body drag should use explicit pointer arbitration: pointerdown records start position, pointermove beyond threshold invokes Rust-backed `start_drag_pet_window`, and pointerup below threshold participates in double-click detection.
- Must not render persistent text labels, status messages, large checkmarks, or hover controls.
- Open/show/hide/exit controls belong to the system tray, not the pet window.
- Must not show developer diagnostics, document/report UI, or settings.
- Must not contain backend business logic or backend polling.
- Must not be visible in browser dev mode (guarded by `?window=pet` URL detection).
- Double-click must invoke `focus_main_window` Tauri command to show/focus the main window, and drag movement must not open main accidentally.
- **PDF drop-to-pet import (Phase 5-C2)**: `MiniPetView` uses Tauri `getCurrentWindow().onDragDropEvent()` to detect file drops. It validates `.pdf` extension, calls `stage_dropped_pdf` Rust command to stage file bytes, sets a transient localStorage pending-drop flag, invokes `focus_main_window`, and publishes `importing` pet task state. The main window `DocumentLibraryPage` detects the flag, calls `consume_staged_pdf` Rust command, creates a browser File, and calls the existing `apiClient.importAndParse(file)` flow. File data lives only in Rust managed state — never in localStorage. Drop-to-pet does NOT bypass import, preflight, or duplicate handling. Drag-to-move and double-click are preserved because Tauri drag-drop events are separate from pointer events.
- State visuals: `MiniPetView` consumes resolved `MiniPetVisualState` via `resolveMiniPetVisualState()`. It may render small fallback accent badges and CSS-only effects around the pet body per state. All state visual logic lives in the resolver, not in `MiniPetView`.

#### 4.3b Drop-to-Pet PDF Import Boundary (Phase 5-C2)

The drop-to-pet import flow is a cross-surface handoff that must preserve the existing import/duplicate/preflight path:

```text
Mini Pet Window (Tauri "pet" window)
  ├── Tauri onDragDropEvent → file paths
  ├── Validate .pdf extension
  ├── stage_dropped_pdf Rust command → reads file bytes → Rust StagedPdfState
  ├── Set localStorage transient pending-drop flag (fileName, timestamp only)
  ├── invoke focus_main_window
  └── publish pet task state "importing"

Main Research Window (Tauri "main" window)
  └── DocumentLibraryPage
      ├── Detect pending-drop via localStorage + storage event
      ├── consume_staged_pdf Rust command → base64 bytes + metadata
      ├── Construct browser File from bytes
      ├── Call existing apiClient.importAndParse(file)  ← SAME IMPORT PATH
      │   └── Backend /api/documents/import-and-parse (unchanged)
      │       └── Backend duplicate_strategy logic (unchanged)
      ├── Publish pet task state "done" / "error"
      └── Clear pending-drop flag
```

Key rules:
- `MiniPetView` is a desktop-pet surface and can receive file-drop events.
- `DocumentLibraryPage` remains the owner of the import UI/state.
- The import API/client (`apiClient.importAndParse`) remains the single import path.
- Duplicate/preflight remains the source of truth for duplicate handling.
- Pet task-state transport only mirrors progress; it does not define import state.
- File byte data lives only in Rust `StagedPdfState` (in-memory, cleared on consume).
- The localStorage pending-drop flag carries only `fileName` and `timestamp` — no file path, no file data.
- Tauri `onDragDropEvent` (window-level) is separate from pointer events (DOM-level); drag-to-move and double-click are not affected.
- No backend import rewrite; no auto-reading after import; no non-PDF import; no batch import.
- File size guard: > 100MB PDFs rejected by Rust command.

File ownership:
- `apps/desktop/src-tauri/src/commands.rs`: StagedPdfState, stage_dropped_pdf, consume_staged_pdf, check_staged_pdf
- `apps/desktop/src-tauri/src/lib.rs`: Command registration + state management
- `apps/desktop/src/features/pet/MiniPetView.tsx`: Drop detection, validation, staging, focus, state publishing
- `apps/desktop/src/features/pet/petTaskState.ts`: PendingDropSnapshot type + localStorage transport
- `apps/desktop/src/pages/DocumentLibraryPage.tsx`: Consume staged PDF, construct File, import via existing flow

### 4.4 `api/`

Purpose:

- Typed API clients.
- Request/response schemas or adapters.
- Error classification.

Must not:

- Own UI state.
- Display toast messages directly.

### 4.5 `stores/`

Purpose:

- Shared UI state.
- Session state.
- User preferences when appropriate.

Must not:

- Replace backend persistence.
- Hide API failures.

## 5. Dependency Direction

Backend:

```text
api → services → repositories
api → schemas
services → schemas
services → providers
services → repositories
repositories → core/db
providers → core/config/logging
```

Forbidden:

```text
repositories → providers
repositories → services
schemas → services
api → repositories directly, except rare health/debug primitives
services → frontend assumptions
```

Frontend:

```text
pages → features/components/stores/api
features → components/api/stores
components → smaller components
api → config/types only
stores → api/types only
```

Forbidden:

```text
components → backend URL literals
pages → raw fetch duplication
stores → file-system logic
```

## 6. Large File Guard

Claude Code must check file size before adding new feature logic.

| File Size | Rule |
|---|---|
| > 300 lines | Consider extraction. Explain why adding here is still acceptable. |
| > 500 lines | Propose a split before adding new feature logic. |
| > 800 lines | Do not add feature logic. Create a refactor task first. |

Common extraction targets:

```text
large page → page + feature components + hooks
large service → service + helper modules + validators
large API client → endpoint-specific clients
large schema file → domain schema files
large prompt file → prompt templates under providers/prompts or services/prompts
```

## 7. Configuration Boundary

All config keys must be declared in `CONFIG_REGISTRY.md` before use.

Allowed config owners:

```text
Backend: apps/backend/research_pet/core/config.py
Paths:   apps/backend/research_pet/core/paths.py
Frontend: apps/desktop/src/config/
Tauri: apps/desktop/src-tauri/ config and commands
```

Forbidden:

```text
os.environ.get(...) outside backend config module
hardcoded ~/ResearchPet outside path resolver
hardcoded http://127.0.0.1:18080 in random frontend files
API key stored in localStorage
model name repeated across files
```

## 8. Error Handling Boundary

Backend errors should expose:

```text
error_code
message
user_action_hint
technical_detail_id or trace id
```

Frontend should translate into:

```text
pet-friendly explanation
next-step action buttons
hidden technical details
```

Do not expose raw stack traces, full provider responses, or API keys in normal UI.

## 9. LLM / Evidence Boundary

LLM provider output must flow through:

```text
provider adapter
→ raw response normalization
→ JSON parse / schema validation
→ evidence validator
→ report assembler
→ user-visible DTO
```

Forbidden:

```text
raw LLM text directly rendered as verified report
LLM-generated DOI/authors/venue treated as metadata truth
external search results displayed as PDF evidence
```

## 9-A. Pet Persona System Boundary (Phase 5)

The Pet Persona System controls how the product presents itself to the user. It is a presentation-layer concern and must never cross into research logic.

### Persona Components

```text
PetPersona          — identity, display name, tone, enabled states
PetCopywritingPack  — all user-facing strings (labels, messages, error hints)
PetSkin             — visual assets, state-to-asset mapping
PetState            — task state machine with user-visible expression
```

### PetSkin / Visual Asset Boundary

Default gugu penguin visual baseline (see PROJECT_MAP.md for full description):
- Original round baby-penguin research companion silhouette.
- Black-and-white body, warm yellow beak/feet, teal/warm cream accents.
- Expressive eyes, low-aggression, friendly, lightly academic.
- State variants for all task states (idle through resting).
- Academic accessories (glasses, scarf, notebook) optional and selective.

Built-in default visual assets must be:
- Original, placeholder, or permissively licensed.
- NOT copied from any existing game/anime/IP mascot (including Endfield-related designs).
- NOT downloaded fan art, screenshots, or third-party character assets.

Implementation order: simple SVG/CSS placeholder → state asset mapping → persona contract stable → (future) advanced animation. Do not introduce Live2D/Rive/Lottie before the persona contract and state mapping are stable. Do not block Phase 5-A on final polished art.

### Dependency Direction

```text
Frontend pages/components → PetCopywritingPack (resolve strings)
                          → PetStateDisplay (show task progress)
                          → PetSkin (render visual state)

Backend persona API → PersonaService → PersonaRepository → JSON config
                   → PetCopywritingPack → string resolution for API messages
```

### Critical Boundary: Persona Must Not Cross Into Research

```text
ALLOWED:
  Persona → user-facing labels, action names, status messages
  Persona → visual state expression, idle/working/error animations
  Persona → error explanation tone, evidence trust explanation tone
  Persona → onboarding flow text and guidance

FORBIDDEN:
  Persona → scientific claims, evidence rules, confidence labels
  Persona → provider behavior, model selection, API parameters
  Persona → retrieval strategy, chunk selection, context packing
  Persona → reading report structure, claim type determination
  Persona → evidence validation rules, user_visible filtering
```

### Pet State Feedback Rules

```text
Frontend pet state display → reads task state from backend response
                           → maps through PetCopywritingPack for message
                           → maps through PetSkin for visual placeholder
                           → never exposes raw provider diagnostics
                           → failure states always include next-action buttons
```

### Mini Pet State Visual Contract (Phase 5-B1)

The mini desktop pet uses a skin-agnostic state visual protocol to keep state semantics stable across persona/skin changes:

```text
PetTaskState (11 semantic states: idle through resting)
  → resolveMiniPetVisualState(state, skin)
  → MiniPetVisualState { glyph, fallbackBadge, fallbackEffect, ... }
  → rendered by MiniPetView
```

Key rules:
- `PetTaskState` is independent from any specific pet image or mascot.
- `PetSkin.stateAssetMap` may optionally provide per-state glyphs (`Partial<Record<PetTaskState, string>>`).
- If a skin lacks a state-specific asset, the resolver uses fallback badges and effects.
- `PetSkin.fallbackMode` controls accent composition: `"badge-overlay"` (show badge + effect), `"effect-only"` (effect only, no badge), `"base-only"` (base glyph only, no accent).
- `MiniPetView` consumes resolved `MiniPetVisualState` — it must not hardcode gugu-specific state rendering.
- Future custom persona/skin packs are not required to provide all state assets.
- State visuals must not affect reading/evidence/provider/retrieval logic.
- No Live2D/Rive/Lottie animation runtime; CSS-only effects.

### Persona Config Persistence

```text
Persona config → <data_dir>/config/persona.json (active persona id + overrides)
Built-in personas → apps/backend/research_pet/config/personas/ (default definitions)
User overrides → merged on top of built-in, never mutate built-in files
```

### Provider Preset Boundary (Phase 5-C1.1)

Provider presets are frontend convenience defaults only. They exist so users do not need to manually know base URL and model names for common providers.

```text
ProviderPreset (frontend TypeScript only):
  - id, displayName, description
  - apiKeyHelpUrl (link to provider's API key management page)
  - defaultBaseUrl, recommendedModels[], defaultModel
  - isCustom: boolean

Built-in presets: LongCat, DeepSeek, OpenAI, Custom
```

Key rules:
- Presets are UI sugar — they fill form fields, nothing more.
- User can manually edit base_url/model after selecting a preset.
- Selecting a preset must not overwrite existing saved provider config without explicit user save action.
- API keys are never stored in localStorage or preset config.
- No preset implies any guarantee of provider availability or model correctness.
- No backend API change is required for presets.

### Onboarding Live Guidance Boundary (Phase 5-C1.1)

Onboarding steps may read existing frontend-accessible state to show live guidance:

```text
ALLOWED:
  - Check whether at least one provider profile is saved (via existing listProfiles API)
  - Show document count (via existing listDocuments API)
  - Link to existing ProviderSettings / DocumentLibrary pages
  - Friendly fallback messages when API calls fail

FORBIDDEN:
  - Blocking onboarding progress on provider config or document import
  - Requiring backend health/ready before finishing onboarding
  - Exposing raw API errors or diagnostics in onboarding UI
  - Modifying provider/import/reading service internals
```

### Reopen Onboarding (Phase 5-C1.2)

Settings/ProviderSettingsPage exposes a minimal "重新查看新手引导" entry:

- Resets `research_pet.onboarding_completed` in localStorage only.
- Must not delete documents, provider profiles, persona config, projects, or reports.
- The user is redirected to onboarding on next App render after reset.

## 10. Refactor Policy

Refactor is allowed when:

- it is required to satisfy a current task;
- it reduces responsibility mixing;
- it is small and tested;
- `PROJECT_MAP.md` is updated.

Refactor is not allowed when:

- it is unrelated cleanup;
- it changes behavior without tests;
- it delays the Phase gate;
- it introduces new architecture not listed in `ROADMAP.md`.

## 11. Review Checklist

Before claiming completion, Claude Code must check:

```text
- Did any file become too large?
- Did any module take on a second unrelated responsibility?
- Did any config bypass CONFIG_REGISTRY.md?
- Did any frontend file duplicate raw fetch logic?
- Did any backend router contain business workflow logic?
- Did any LLM output bypass schema/evidence validation?
- Did any persona change affect scientific claims, evidence rules, or reading logic?
- Did any user-facing string bypass the PetCopywritingPack?
- Did PROJECT_MAP.md reflect the true current structure?
```
