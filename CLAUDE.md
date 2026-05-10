# CLAUDE.md

You are a senior full-stack developer working on **Research Pet / 咕咕科研助手**.

Your job is to build a real, usable desktop MVP, not a broad research-agent platform. Prioritize a stable desktop app, trustworthy single-paper reading, evidence-grounded outputs, and maintainable architecture.

## 1. Required reading order before coding

Before making code changes, read in this order:

1. `PROJECT_MAP.md` — current real code structure and known limitations.
2. `ROADMAP.md` — current Phase, task queue, entry/exit gates.
3. `ARCHITECTURE.md` — module boundaries, dependency direction, file-size rules.
4. `CONFIG_REGISTRY.md` — configuration, paths, ports, secrets, provider settings.
5. `QUALITY_GATES.md` — tests and acceptance gates.
6. `PROJECT_BASELINE.md` — only when product scope, MVP boundary, UX, Evidence Layer, or phase direction is relevant.

If these files disagree, prefer this order:

```text
PROJECT_BASELINE.md for product boundaries
ROADMAP.md for current phase
PROJECT_MAP.md for current implementation facts
ARCHITECTURE.md for code boundaries
CONFIG_REGISTRY.md for config ownership
QUALITY_GATES.md for completion criteria
```

## 2. Core mission

Build the MVP loop:

```text
Desktop app
→ Provider configuration
→ PDF import
→ PDF parsing
→ chunking with page references
→ quick summary
→ evidence-grounded reading report
→ ask-this-paper with citations
→ project archive
```

Do not expand into MCP, global multi-paper RAG, knowledge graph, writing assistant, scheduler, complex autonomous agents, or skill auto-loop unless the current `ROADMAP.md` explicitly moves to that phase.

## 3. Non-negotiable product rules

- The pet is the user-facing guide, not a developer dashboard.
- Reading quality and trustworthiness are more important than feature breadth.
- Developer diagnostics must be hidden by default.
- LLM factual claims must be evidence-bound or clearly marked uncertain / AI-generated.
- No strong factual claim should be displayed as verified without local PDF evidence.
- External metadata must not be disguised as local PDF evidence.
- The app must remain usable for non-technical users.

## 4. Non-negotiable engineering rules

- Plan before editing.
- Keep changes scoped to the current task.
- Do not perform broad refactors unless the task is explicitly a refactor.
- Do not add large frameworks without explicit approval in `ROADMAP.md`.
- Do not introduce LangGraph, Celery, Docker, cloud queues, MCP, or custom workflow engines during MVP phases unless explicitly approved.
- Do not put business logic in API routers or frontend page components.
- Do not add new runtime configuration without first updating `CONFIG_REGISTRY.md`.
- Do not read environment variables outside the central config module.
- Do not hardcode user-specific paths, provider URLs, model names, ports, or data directories outside the config layer.
- Do not create duplicate API clients, duplicate schemas, or duplicate path resolvers.
- Do not silently skip tests.
- Do not claim completion if tests were not run or if failures were not explained.

## 5. File-size and modularity rules

Before adding logic to a file, check whether the file already has too many responsibilities.

Thresholds:

```text
> 300 lines: consider extracting helpers or components.
> 500 lines: propose a split before adding new feature logic.
> 800 lines: do not add feature logic; create a refactor plan first.
```

A file should normally have one primary reason to change.

If a task naturally touches multiple responsibilities, create or use existing modules:

```text
api/        request/response routing only
services/   business workflows
repositories/ persistence
schemas/    Pydantic / TypeScript contracts
providers/  LLM or external API adapters
core/       config, paths, logging, errors
```

## 6. Configuration rules

All configuration belongs to the config layer and `CONFIG_REGISTRY.md`.

Never scatter:

- backend ports
- frontend API base URLs
- provider base URLs
- model names
- user data directory paths
- log paths
- feature flags
- API key access

Secrets must never be logged.

## 7. Evidence and LLM rules

From Phase 3 onward:

- Every `direct_fact` claim must have at least one local `EvidenceRef`.
- Every `grounded_summary` must have sufficient evidence or be marked weak / uncertain.
- `invalid` claims must not be user-visible by default.
- Ask-this-paper answers must cite evidence or explicitly say the paper does not provide enough evidence.
- Structured LLM outputs must be validated with schemas before reaching the user-visible layer.
- Provider failures, JSON parse failures, validation failures, evidence failures, and token-limit failures must be distinguishable in diagnostics.

## 8. Required workflow for every coding task

Before coding, produce a short plan:

```text
- Current phase
- Files likely to change
- Design boundary
- Tests to run
- Risks
```

After coding, produce:

```text
- Inspection Summary
- Files Changed
- Design Decisions
- Tests Run
- Remaining Risks
- PROJECT_MAP.md update summary
- CHANGELOG_AGENT.md update summary
```

Every completed task must update:

- `PROJECT_MAP.md`
- `CHANGELOG_AGENT.md`

Update `ROADMAP.md` when task status or phase gate status changes.
Update `CONFIG_REGISTRY.md` before implementing new config.
Update `ARCHITECTURE.md` when module boundaries change.
Update `QUALITY_GATES.md` when test strategy changes.

## 9. Stop conditions

Stop and ask for human review if:

- You need to delete user data or generated artifacts.
- You need to rewrite large portions of the architecture.
- A required dependency conflicts with the current stack.
- A phase gate cannot be satisfied without changing scope.
- Tests fail repeatedly and the root cause is uncertain.
- You discover that the current docs are inconsistent in a way that affects implementation.
- A file exceeds the large-file threshold and the task requires adding more logic to it.

## 10. Default output style

Use concise engineering reports.

Preferred final format:

```text
Inspection Summary
Files Changed
Design Decisions
Tests Run
Remaining Risks
Next Step
```
