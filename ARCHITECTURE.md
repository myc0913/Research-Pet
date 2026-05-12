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
Tauri Shell
├── React Frontend
│   ├── pages
│   ├── components
│   ├── features
│   │   └── pet (persona state, copywriting, visual display)
│   ├── api client
│   ├── stores
│   └── config
│       └── persona config (TypeScript types, default copywriting)
│
├── Tauri Commands
│   ├── sidecar lifecycle
│   ├── secure key access
│   ├── file dialogs
│   └── OS integration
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
- Must not: contain provider logic, bypass persona copywriting for hardcoded strings, or expose developer diagnostics in normal UI.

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

### Persona Config Persistence

```text
Persona config → <data_dir>/config/persona.json (active persona id + overrides)
Built-in personas → apps/backend/research_pet/config/personas/ (default definitions)
User overrides → merged on top of built-in, never mutate built-in files
```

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
