# LLM_EVIDENCE_CONTRACT.md

> Contract for LLM prompts, structured outputs, claims, evidence references, and anti-hallucination gates.

## 1. Core Principle

LLM may understand, summarize, classify, compare, and propose claims. Engineering must verify, label, and control what becomes user-visible.

```text
LLM proposes.
Schema validates.
Evidence binds.
Confidence labels communicate trust.
UI hides weak or invalid claims by default.
```

## 2. Claim Types

```python
class ClaimType(str, Enum):
    DIRECT_FACT = "direct_fact"
    GROUNDED_SUMMARY = "grounded_summary"
    MODEL_INFERENCE = "model_inference"
    EXTERNAL_RESULT = "external_result"
    USER_NOTE = "user_note"
```

## 3. Confidence Labels

```python
class ConfidenceLabel(str, Enum):
    VERIFIED = "verified"
    AI_GENERATED = "ai_generated"
    EXTERNAL = "external"
    UNCERTAIN = "uncertain"
    INVALID = "invalid"
```

## 4. EvidenceRef

```python
class EvidenceRef(BaseModel):
    evidence_id: str
    document_id: str
    version_id: str
    chunk_id: str | None = None
    page: int | None = None
    page_start: int | None = None
    page_end: int | None = None
    element_type: Literal["text", "table", "figure", "caption", "metadata", "external_api"]
    excerpt: str
    bbox: list[float] | None = None
    source_api: str | None = None
    source_url: str | None = None
    doi: str | None = None
```

## 5. Claim

```python
class Claim(BaseModel):
    claim_id: str
    document_id: str
    version_id: str
    text: str
    claim_type: ClaimType
    confidence_label: ConfidenceLabel
    evidence_refs: list[EvidenceRef]
    generated_by: str
    created_at: datetime
    validation_status: Literal["valid", "weak", "invalid"]
    user_visible: bool
```

## 6. Display Rules

| Claim Type | Evidence Requirement | Default Display |
|---|---|---|
| `direct_fact` | at least one local PDF EvidenceRef | yes |
| `grounded_summary` | at least two refs or one strong ref | yes, if not weak |
| `model_inference` | may lack direct evidence, must be labeled AI-generated/uncertain | cautious |
| `external_result` | source API/DOI/URL required | yes, labeled external |
| `invalid` | none | no |

## 7. Prompt Contract

Every reading prompt must include these requirements:

```text
- Do not invent authors, year, venue, DOI, dataset names, experiments, or metrics.
- Use only the provided context unless explicitly given external metadata.
- Every factual claim must cite evidence ids from the context.
- If evidence is insufficient, say evidence is insufficient.
- Distinguish paper facts, grounded summaries, and model inferences.
- Return strict JSON only.
- Do not wrap JSON in Markdown.
```

## 8. Structured Output Rules

All structured LLM outputs must go through:

```text
raw provider response
→ JSON extraction
→ schema validation
→ evidence id validation
→ confidence label assignment
→ user-visible DTO generation
```

Invalid outputs must not directly reach the UI.

## 9. Reading Report Contract

```python
class ResearchReadingReport(BaseModel):
    report_id: str
    document_id: str
    version_id: str
    title: str
    paper_type: str
    pet_summary: str
    one_sentence_contribution: str
    research_problem: str
    method_overview: str
    key_contributions: list[ReportClaim]
    experiments_and_results: list[ReportClaim]
    limitations: list[ReportClaim]
    open_questions: list[ReportClaim]
    important_terms: list[TermExplanation]
    recommended_reading_order: list[str]
    evidence_summary: EvidenceCoverageSummary
    confidence_overview: str
```

## 10. Failure Classification

| Failure | Error Code | User Meaning | Developer Diagnostics |
|---|---|---|---|
| provider auth failed | `provider_auth_failed` | AI connection failed | provider, status, redacted config |
| timeout | `provider_timeout` | reading took too long | duration, timeout setting |
| JSON parse failed | `json_parse_failed` | report format incomplete | raw excerpt, parse exception |
| schema validation failed | `validation_error` | report incomplete | validation errors |
| evidence insufficient | `evidence_coverage_low` | not enough paper evidence | missing claim ids, evidence coverage |
| context too long | `context_too_long` | paper too long for current setting | token estimates, selected chunks |

## 11. Ask This Paper Rules

Answer generation must follow:

```text
Question
→ retrieve current document/version chunks only
→ build answer context with evidence IDs
→ generate answer with citations
→ validate cited evidence IDs exist
→ if no evidence, answer unknown/insufficient evidence
```

Forbidden:

```text
- Citing nonexistent pages.
- Citing nonexistent chunks.
- Answering from world knowledge as if it came from the paper.
- Inventing related papers.
- Expanding to web search in MVP.
```

## 12. Evidence Review Checklist

Before completing LLM/evidence work:

```text
- Are all schemas validated?
- Are evidence IDs checked against real chunks/elements?
- Are weak claims labeled weak/uncertain?
- Are invalid claims hidden by default?
- Are external results labeled external?
- Are provider failures distinguishable from parse/validation failures?
```
