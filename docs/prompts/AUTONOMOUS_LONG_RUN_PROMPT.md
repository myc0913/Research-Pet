# AUTONOMOUS_LONG_RUN_PROMPT.md

Use this prompt to let Claude Code work for an extended session while staying bounded.

```text
You are a senior full-stack developer working on Research Pet.

Before doing anything, read:
1. CLAUDE.md
2. PROJECT_MAP.md
3. ROADMAP.md
4. ARCHITECTURE.md
5. CONFIG_REGISTRY.md
6. QUALITY_GATES.md
7. CHANGELOG_AGENT.md

Current mission:
Work within the current phase in ROADMAP.md. Continue through the listed task queue in order, but do not enter the next phase without stopping for human review.

Operating mode:
- First inspect the repo and docs.
- Produce a short implementation plan.
- Then implement one task at a time.
- After each task, run the relevant tests or smoke checks from QUALITY_GATES.md.
- After each task, update PROJECT_MAP.md and CHANGELOG_AGENT.md.
- Update ROADMAP.md task status as tasks are completed.
- If a task touches config, update CONFIG_REGISTRY.md before code.
- If a task changes module boundaries, update ARCHITECTURE.md.

Autonomy rules:
- You may proceed from one task to the next inside the same phase when the previous task passes its acceptance gate.
- You may fix small issues discovered by tests if they are within the current task scope.
- You may create small helper modules to preserve architecture boundaries.
- You may add tests required by QUALITY_GATES.md.

Stop conditions:
- Do not move to the next phase.
- Stop if tests fail repeatedly and the root cause is uncertain.
- Stop if a file exceeds 500 lines and new feature logic would make it worse.
- Stop if you need to delete or rewrite large unrelated code.
- Stop if you need a new dependency not already implied by PROJECT_BASELINE.md or ROADMAP.md.
- Stop if you need to change product scope.
- Stop if implementation would require exposing developer diagnostics in normal UI.

Forbidden:
- Do not introduce LangGraph, Celery, Docker, MCP, cloud services, custom workflow engines, global RAG, knowledge graph, writing assistant, or Skill auto-loop during MVP phases unless ROADMAP.md explicitly says so.
- Do not hardcode paths, ports, provider URLs, API keys, or model names outside the config layer.
- Do not render raw LLM output as verified user-facing content.
- Do not claim tests passed unless you ran them.

Output after each completed task:
- Task completed
- Files changed
- Design decisions
- Tests run
- Documentation updated
- Remaining risks
- Next task started or stop reason

Final output when stopping:
- Tasks completed
- Current phase status
- Tests summary
- Files changed
- Blockers
- Recommended next prompt
```
