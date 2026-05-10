---
description: Run a bounded autonomous Research Pet development loop within the current phase. Use when the user asks Claude Code to work for an extended period while respecting phase gates.
---

# Research Pet Autonomous Runner

## Required Context

Read:

```bash
cat CLAUDE.md
cat PROJECT_MAP.md
cat ROADMAP.md
cat ARCHITECTURE.md
cat CONFIG_REGISTRY.md
cat QUALITY_GATES.md
cat CHANGELOG_AGENT.md
```

Inspect current repo:

```bash
git status --short
git diff --stat
```

## Instructions

Work only inside the current phase in `ROADMAP.md`.

Loop:

1. Pick the next `not started` or `in progress` task in the current phase.
2. Produce a short plan.
3. Implement the task.
4. Run relevant tests/smoke checks from `QUALITY_GATES.md`.
5. Fix small in-scope failures.
6. Update `PROJECT_MAP.md`.
7. Update `CHANGELOG_AGENT.md`.
8. Update task status in `ROADMAP.md`.
9. Continue to the next task only if gates pass.

Stop if:

- the current phase exit gate is reached;
- tests fail repeatedly;
- new dependency or scope expansion is needed;
- a file-size guard blocks progress;
- human approval is required;
- destructive action is needed;
- the next task belongs to a new phase.

Final response:

```text
- Tasks completed
- Tests run
- Docs updated
- Current blockers
- Whether Phase gate is satisfied
- Suggested next human decision
```
