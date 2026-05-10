# CODE_REVIEW_TEMPLATE.md

Use this template after each task or before phase completion.

## 1. Review Metadata

| Field | Value |
|---|---|
| Date | YYYY-MM-DD |
| Phase | Phase X |
| Task | Task ID / Name |
| Reviewer | Claude Code fresh session / human |
| Verdict | Pass / Pass with risks / Block |

## 2. Scope Review

- Was the task scope followed?
- Were unrelated files changed?
- Were post-MVP features introduced accidentally?
- Did implementation remain aligned with `ROADMAP.md`?

Verdict:

```text
Pass / Block
```

## 3. Architecture Review

Check against `ARCHITECTURE.md`:

- Router contains only HTTP orchestration.
- Service contains business workflow.
- Repository contains persistence only.
- Provider adapter contains provider-specific logic only.
- Frontend page does not contain backend workflow logic.
- API client is not duplicated.
- File-size thresholds are respected.

Issues:

```text
- [blocking/non-blocking] issue and suggested patch
```

## 4. Configuration Review

Check against `CONFIG_REGISTRY.md`:

- New config keys are registered.
- No random env reads outside config module.
- No hardcoded user paths.
- No hardcoded provider/model/port outside config owner.
- Secrets are redacted.

Issues:

```text
- [blocking/non-blocking] issue and suggested patch
```

## 5. Evidence / LLM Review

Required from Phase 3 onward:

- Structured outputs validated.
- Evidence IDs exist.
- Direct facts have evidence refs.
- Invalid claims hidden.
- External data labeled external.
- Ask-this-paper cites evidence or says unknown.

Issues:

```text
- [blocking/non-blocking] issue and suggested patch
```

## 6. Test Review

- Were relevant tests run?
- Were failures fixed or explained?
- Are tests meaningful rather than superficial?
- Are smoke/manual checks recorded?

Test evidence:

```text
Command: ...
Result: ...
```

## 7. Documentation Review

- `PROJECT_MAP.md` updated.
- `CHANGELOG_AGENT.md` updated.
- `ROADMAP.md` updated if task status changed.
- `CONFIG_REGISTRY.md` updated if config changed.
- `QUALITY_GATES.md` updated if test strategy changed.

## 8. Final Verdict

```text
Verdict: Pass / Pass with risks / Block

Blocking issues:
1. ...

Non-blocking issues:
1. ...

Required next patch:
1. ...
```
