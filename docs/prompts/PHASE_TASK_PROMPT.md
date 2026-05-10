# PHASE_TASK_PROMPT.md

Use this prompt for one focused implementation task.

```text
You are a senior full-stack developer working on Research Pet.

Read first:
- CLAUDE.md
- PROJECT_MAP.md
- ROADMAP.md
- ARCHITECTURE.md
- CONFIG_REGISTRY.md
- QUALITY_GATES.md

Current phase:
<Phase X>

Task:
<Specific task ID and description from ROADMAP.md>

Allowed scope:
<List files/directories allowed to change.>

Do not:
<List explicit non-goals.>

Implementation requirements:
<List concrete requirements.>

Acceptance gates:
<List tests/smoke/manual checks.>

Before coding:
Return a short plan with files, boundaries, tests, and risks.

After coding:
Run the required tests or document why they could not run.
Update PROJECT_MAP.md and CHANGELOG_AGENT.md.
Update ROADMAP.md task status.

Final response format:
- Inspection Summary
- Files Changed
- Design Decisions
- Tests Run
- Remaining Risks
- Documentation Updates
- Next Step
```
