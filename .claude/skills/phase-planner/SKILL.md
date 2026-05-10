---
description: Plan the next Research Pet phase or task before implementation. Use when starting a phase, decomposing work, or checking whether a task is ready for coding.
---

# Research Pet Phase Planner

## Dynamic Context

Current docs:

```bash
cat CLAUDE.md
cat PROJECT_MAP.md
cat ROADMAP.md
cat ARCHITECTURE.md
cat CONFIG_REGISTRY.md
cat QUALITY_GATES.md
```

## Instructions

Create a focused implementation plan. Do not edit files.

Return:

```text
- Current Phase
- Current Repository Facts
- Task Readiness
- Proposed Task Breakdown
- Files Likely to Change
- Module Boundaries
- Config Registry Changes Needed
- Tests / Smoke Checks
- Stop Conditions
- Recommended First Implementation Prompt
```

Rules:

- Do not propose post-MVP features unless `ROADMAP.md` allows them.
- Keep each task small enough to test.
- Prefer existing modules over new abstractions.
- If the task would create a large file, propose extraction boundaries first.
