# QUALITY_GATES.md

> This file defines completion gates. Claude Code must not claim completion without running the relevant tests or explicitly documenting why they could not be run.

## 1. General Completion Gate

Every task must satisfy:

```text
- Scope stayed within the current task.
- Relevant tests or smoke checks were run.
- Failures are fixed or clearly documented.
- PROJECT_MAP.md was updated.
- CHANGELOG_AGENT.md was updated.
- ROADMAP.md was updated if task/phase status changed.
- CONFIG_REGISTRY.md was updated before config changes.
- No broad unrelated refactor was included.
- No hidden product scope expansion occurred.
```

## 2. Test Reporting Format

Claude Code must report tests like this:

```text
Tests Run
- Command: <exact command>
  Result: passed / failed / not run
  Notes: <short explanation>
```

If tests are not run:

```text
Not Run
- <command>
  Reason: <specific reason>
  Risk: <what remains unverified>
```

## 3. Backend Gates

### 3.1 Health / Config

Required when touching backend app bootstrap, config, paths, logging, or health endpoints:

```bash
python -m pytest tests/backend/test_health.py -q
python -m pytest tests/backend/test_config.py -q
```

Smoke:

```bash
curl http://127.0.0.1:18080/api/health/live
curl http://127.0.0.1:18080/api/health/ready
curl http://127.0.0.1:18080/api/config/status
```

Assertions:

```text
- live endpoint returns ok.
- ready endpoint checks data dir/log readiness.
- config status redacts secrets.
- user data dir is created through path resolver.
```

### 3.2 Document Import / Parse

Required when touching document import, raw file storage, parsing, chunking, or document list:

```bash
python -m pytest tests/backend/test_document_import.py tests/backend/test_pdf_parse.py -q
```

Assertions:

```text
- Imported file is not lost.
- checksum is stable.
- duplicate strategy does not corrupt data.
- parser failure is recoverable.
- chunks have page references.
```

### 3.3 Provider / LLM

Required when touching providers, prompt contracts, structured output, summary/report generation:

```bash
python -m pytest tests/backend/test_provider_config.py tests/backend/test_quick_summary.py -q
```

Assertions:

```text
- invalid key fails clearly.
- provider failure is classified.
- JSON output is schema-validated.
- raw invalid JSON does not reach user-visible layer.
```

### 3.4 Evidence / Reading Report

Required when touching claims, evidence, report schemas, report rendering data:

```bash
python -m pytest tests/backend/test_evidence_layer.py tests/backend/test_reading_report.py -q
```

Assertions:

```text
- direct_fact claims have evidence_refs.
- invalid claims are not user-visible.
- external evidence is marked external.
- report includes confidence overview.
```

### 3.5 Ask This Paper

Required when touching question answering, retrieval, answer generation, citations:

```bash
python -m pytest tests/backend/test_ask_this_paper.py -q
```

Assertions:

```text
- answer cites evidence when making factual claims.
- empty retrieval produces unknown / insufficient evidence.
- nonexistent page references are not produced.
```

### 3.6 Project Library

Required when touching projects or document-project relation:

```bash
python -m pytest tests/backend/test_project_library.py -q
```

Assertions:

```text
- project-document relation is idempotent.
- removing a document from a project does not delete the document.
- archive suggestions do not execute high-risk writes automatically.
```

## 4. Frontend Gates

Required when touching frontend API client, pages, components, stores, or UI error states:

```bash
npm test -- --run
```

Targeted examples:

```bash
npm test -- --run src/api/client.test.ts
npm test -- --run src/pages/HomePetPage.test.tsx
npm test -- --run src/pages/DocumentLibraryPage.test.tsx
npm test -- --run src/pages/PaperReadingResultPage.test.tsx
```

Assertions:

```text
- UI handles loading/success/error states.
- API failures are user-friendly.
- developer diagnostics stay hidden by default.
- evidence panels do not display invalid claims.
```

## 5. Tauri / Packaging Gates

Required for Phase 0 and Phase 5 changes touching sidecar, Tauri config, bundle, process lifecycle:

```bash
npm run tauri dev
npm run tauri build
```

If full build is too slow or environment-specific, run/document a smoke alternative:

```text
- frontend launches.
- backend sidecar launches or documented dev fallback works.
- health endpoints are reachable.
- app exits without orphaning obvious backend processes.
- user data directory persists after restart.
```

## 6. Manual Acceptance Samples

Maintain at least 5 PDFs for repeated manual checks:

```text
1. ordinary English ML paper
2. survey paper
3. table-heavy experimental paper
4. scanned or difficult PDF
5. incomplete metadata PDF
```

Each phase should reuse the same sample set when relevant.

## 7. Evidence Gate

From Phase 3 onward, no task is complete if it violates:

```text
- direct_fact must have local EvidenceRef.
- grounded_summary must have enough evidence or be marked weak/uncertain.
- model_inference must not appear as verified fact.
- external_result must include source metadata.
- invalid must not be user-visible by default.
```

## 8. Architecture Gate

Before completion, check:

```text
- Did any file exceed 300/500/800 line thresholds?
- Did a router gain business logic?
- Did a page component gain backend workflow logic?
- Did config bypass CONFIG_REGISTRY.md?
- Did API client logic get duplicated?
- Did tests cover the changed behavior?
```

## 9. Phase Completion Gate

A Phase may be marked complete only when:

```text
- all required deliverables are implemented or explicitly deferred with approval;
- exit gate evidence is recorded in ROADMAP.md;
- PROJECT_MAP.md reflects current code;
- CHANGELOG_AGENT.md summarizes the phase;
- a reviewer pass is recorded in docs/reviews/ARCHITECTURE_REVIEW.md or equivalent;
- no blocking tests are failing without documented human acceptance.
```
