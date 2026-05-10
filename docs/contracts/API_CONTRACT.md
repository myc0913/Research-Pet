# API_CONTRACT.md

> Backend API contract for Research Pet. Keep this synchronized with implementation and frontend API client.

## 1. General API Rules

- All endpoints use `/api` prefix.
- Responses should be typed and documented.
- Errors should include stable `error_code` and user-safe message.
- Developer diagnostics should be accessible only through debug endpoints or hidden panels.
- API responses must never expose secrets.

## 2. Standard Error Shape

```python
class ApiErrorResponse(BaseModel):
    error_code: str
    message: str
    user_action_hint: str | None = None
    trace_id: str | None = None
    details: dict[str, Any] | None = None  # redacted, developer-facing only
```

## 3. Phase 0 API

### `GET /api/health/live`

Purpose: process liveness.

Response:

```json
{
  "status": "ok",
  "service": "research-pet-backend",
  "version": "0.1.0"
}
```

### `GET /api/health/ready`

Purpose: readiness for local app use.

Response:

```json
{
  "status": "ready",
  "checks": {
    "data_dir": "ok",
    "log_dir": "ok"
  }
}
```

If not ready:

```json
{
  "status": "not_ready",
  "checks": {
    "data_dir": "failed",
    "log_dir": "unknown"
  },
  "message": "User data directory is not writable."
}
```

### `GET /api/config/status`

Purpose: safe, redacted configuration status.

Response:

```json
{
  "app_env": "dev",
  "data_dir_ready": true,
  "backend_host": "127.0.0.1",
  "backend_port": 18080,
  "provider_configured": false,
  "secrets_redacted": true
}
```

## 4. Phase 1 Document API

### `POST /api/documents/import`

Request: multipart PDF file.

Response:

```json
{
  "document_id": "doc_xxx",
  "version_id": "ver_xxx",
  "file_name": "paper.pdf",
  "file_sha256": "...",
  "status": "imported"
}
```

### `GET /api/documents`

Response:

```json
{
  "items": [
    {
      "document_id": "doc_xxx",
      "title": "...",
      "file_name": "paper.pdf",
      "status": "parsed",
      "created_at": "..."
    }
  ]
}
```

### `GET /api/documents/{document_id}`

Returns document metadata, current version, parse status, and available reports.

### `PATCH /api/documents/{document_id}/metadata`

Allows user metadata edits.

### `DELETE /api/documents/{document_id}`

Deletes or archives the document according to product policy. Must not silently delete user data without clear confirmation in later phases.

### `POST /api/documents/{document_id}/parse`

Runs or reruns parsing for current version.

## 5. Phase 2 Provider / Summary API

### `POST /api/providers/test`

Tests provider connectivity.

Request:

```json
{
  "provider": "longcat",
  "base_url": "...",
  "model": "...",
  "api_key_ref": "secure-store-ref-or-env"
}
```

Response:

```json
{
  "ok": true,
  "provider": "longcat",
  "model": "...",
  "latency_ms": 1234
}
```

### `POST /api/documents/{document_id}/summarize`

Generates quick summary with schema validation.

## 6. Phase 3 Reading / Evidence API

### `POST /api/documents/{document_id}/read`

Starts deep reading pipeline.

Response:

```json
{
  "run_id": "run_xxx",
  "status": "queued"
}
```

### `GET /api/documents/{document_id}/report`

Returns latest reading report if available.

### `GET /api/evidence/{claim_id}`

Returns evidence refs for a claim.

### `GET /api/documents/{document_id}/evidence`

Returns evidence summary for a document/report.

## 7. Phase 4 Ask / Project API

### `POST /api/documents/{document_id}/ask`

Request:

```json
{
  "question": "What is the main limitation?"
}
```

Response:

```json
{
  "answer": "...",
  "evidence_refs": [],
  "confidence_label": "verified_or_uncertain",
  "unknown": false
}
```

If evidence is insufficient:

```json
{
  "answer": "The paper does not provide enough evidence to answer this question.",
  "evidence_refs": [],
  "confidence_label": "uncertain",
  "unknown": true
}
```

### `POST /api/projects`

Create project.

### `GET /api/projects`

List projects.

### `POST /api/projects/{project_id}/documents`

Add document to project. Must be idempotent.

### `DELETE /api/projects/{project_id}/documents/{document_id}`

Remove relation only; do not delete the document.

## 8. Debug API

### `GET /api/debug/runs/{run_id}`

Returns hidden developer diagnostics. Must be gated by dev/debug mode in production builds.
