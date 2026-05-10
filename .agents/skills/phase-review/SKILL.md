---
description: Review a Research Pet task or phase against architecture, config, quality gates, and product scope. Use in a fresh session after implementation.
---

# Research Pet Phase Review

## Dynamic Context

```bash
cat AGENTS.md
cat PROJECT_BASELINE.md
cat PROJECT_MAP.md
cat ROADMAP.md
cat ARCHITECTURE.md
cat CONFIG_REGISTRY.md
cat QUALITY_GATES.md
cat CHANGELOG_AGENT.md
git status --short
git diff --stat
git diff
```

## Instructions

Act as reviewer, not implementer. Do not change files.

Check:

- Scope drift.
- Architecture boundary violations.
- Large-file accumulation.
- Config centralization.
- Secret redaction.
- Test evidence.
- Documentation updates.
- Phase gate status.
- Evidence/LLM contract if Phase 3+.

Return:

```text
Verdict: Pass / Pass with risks / Block

Blocking issues:
1. ...

Non-blocking issues:
1. ...

Tests reviewed:
- ...

Required next patch:
1. ...

Can proceed?
Yes / No
```
