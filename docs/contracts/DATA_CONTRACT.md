# DATA_CONTRACT.md

> Data model, local persistence, and file layout contract for Research Pet.

## 1. Principles

- User data lives outside the app installation directory.
- Raw PDFs are preserved by default.
- Generated outputs should be reproducible when possible.
- User edits must not be lost silently.
- File paths should be stored carefully and resolved through the path layer.
- Database rows and file artifacts should stay consistent.

## 2. User Data Directory

Default layout:

```text
<data_dir>/
├── raw/documents/
├── parsed/
├── chunks/
├── reports/
├── citations/
├── projects/
├── chroma/
├── sqlite/research_pet.sqlite3
├── logs/
├── cache/
├── exports/
└── config/
```

## 3. Core Entities

### Document

```python
class Document(BaseModel):
    document_id: str
    title: str | None
    created_at: datetime
    updated_at: datetime
    current_version_id: str
    status: Literal["imported", "parsed", "reading", "ready", "error"]
    user_tags: list[str]
```

### DocumentVersion

```python
class DocumentVersion(BaseModel):
    version_id: str
    document_id: str
    file_name: str
    file_path: str
    file_sha256: str
    file_size: int
    page_count: int | None
    parser_version: str
    created_at: datetime
```

### PaperMetadata

```python
class PaperMetadata(BaseModel):
    document_id: str
    title: str | None
    authors: list[str]
    year: int | None
    venue: str | None
    doi: str | None
    abstract: str | None
    source: Literal["pdf", "crossref", "semantic_scholar", "user", "mixed"]
    confidence: float | None
```

### Chunk

```python
class Chunk(BaseModel):
    chunk_id: str
    document_id: str
    version_id: str
    text: str
    page_start: int
    page_end: int
    token_estimate: int
    section_hint: str | None
    element_type: Literal["text", "table", "figure_caption", "metadata"]
```

### ReadingRun

```python
class ReadingRun(BaseModel):
    run_id: str
    document_id: str
    version_id: str
    status: Literal["queued", "running", "succeeded", "failed", "partial"]
    started_at: datetime
    finished_at: datetime | None
    provider: str
    model: str
    error_code: str | None
    diagnostics_path: str | None
```

### ReadingReport

```python
class ReadingReport(BaseModel):
    report_id: str
    run_id: str
    document_id: str
    version_id: str
    report_json_path: str
    report_markdown_path: str | None
    evidence_coverage_ratio: float
    status: Literal["ready", "partial", "failed"]
```

### Project

```python
class Project(BaseModel):
    project_id: str
    name: str
    description: str | None
    created_at: datetime
    updated_at: datetime
```

### ProjectDocument

```python
class ProjectDocument(BaseModel):
    project_id: str
    document_id: str
    added_at: datetime
    added_by: Literal["user", "pet_suggestion"]
    note: str | None
```

## 4. ID Rules

Recommended prefixes:

```text
doc_      Document
ver_      DocumentVersion
chunk_    Chunk
run_      ReadingRun
report_   ReadingReport
claim_    Claim
ev_       EvidenceRef
proj_     Project
```

Use UUID/ULID-style IDs. Do not derive IDs from user-visible titles.

## 5. File Artifact Rules

Raw PDF:

```text
<data_dir>/raw/documents/<document_id>/<version_id>/<original_file_name>
```

Parsed text / blocks:

```text
<data_dir>/parsed/<document_id>/<version_id>/parsed.json
```

Chunks:

```text
<data_dir>/chunks/<document_id>/<version_id>/chunks.jsonl
```

Reports:

```text
<data_dir>/reports/<document_id>/<run_id>/report.json
<data_dir>/reports/<document_id>/<run_id>/report.md
```

Diagnostics:

```text
<data_dir>/reports/<document_id>/<run_id>/diagnostics.json
```

## 6. Consistency Rules

- Document must have at least one DocumentVersion.
- Document.current_version_id must point to an existing version.
- Chunk must reference an existing document/version.
- ReadingRun must reference an existing document/version.
- ReadingReport must reference a ReadingRun.
- ProjectDocument relation should be unique on `(project_id, document_id)` or later `(project_id, version_id)` depending on product decision.

## 7. Deletion Rules

MVP deletion policy should be conservative:

- Document removal from project must not delete the document.
- Deleting a document should require explicit confirmation in UI.
- Future hard delete should produce a manifest.
- User-edited metadata/notes should not be deleted without confirmation.

## 8. Migration Rules

- Schema changes require migration notes.
- Migration should be idempotent where possible.
- Never silently drop user data.
- Add tests for non-trivial migration.
