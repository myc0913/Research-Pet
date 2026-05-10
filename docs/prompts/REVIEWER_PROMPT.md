# REVIEWER_PROMPT.md

Use this in a fresh Claude Code session after a task or phase.

```text
You are the reviewer, not the implementer.

Read:
1. CLAUDE.md
2. PROJECT_BASELINE.md
3. PROJECT_MAP.md
4. ROADMAP.md
5. ARCHITECTURE.md
6. CONFIG_REGISTRY.md
7. QUALITY_GATES.md
8. CHANGELOG_AGENT.md

Then inspect the current git diff and relevant files.

Your job:
Review the latest implementation against the project docs. Do not implement fixes unless explicitly asked.

Focus on:
1. Scope drift.
2. Module boundary violations.
3. Large-file accumulation.
4. Duplicated config, hardcoded paths, hardcoded ports, hardcoded provider/model names.
5. Missing tests or superficial tests.
6. Failure to update PROJECT_MAP.md / CHANGELOG_AGENT.md.
7. Evidence/LLM contract violations if Phase 3+.
8. Hidden developer diagnostics accidentally exposed to normal UI.

Return:
- Verdict: Pass / Pass with risks / Block
- Blocking issues
- Non-blocking issues
- Test evidence
- Required next patch scope
- Whether the project may proceed to the next task or phase
```
