# CONFIG_REGISTRY.md

> This file is the single registry for runtime configuration. Claude Code must update this file before adding any new env var, yaml key, port, path, provider option, feature flag, or secret.

## 1. Principle

Configuration must be explicit, centralized, typed, and redacted.

Forbidden:

```text
random os.environ reads outside config module
hardcoded user data paths
hardcoded backend ports in UI files
provider API keys in frontend localStorage
logging full secrets
duplicated config defaults
```

## 2. Configuration Sources

Use this precedence unless implementation later defines a stricter policy:

```text
CLI / test override
→ local env vars
→ user config file under data dir
→ app defaults
```

For Claude Code settings, use:

```text
.claude/settings.json          shared project settings, safe to commit
.claude/settings.local.json    local personal permissions, should be gitignored
```

## 3. Backend Config Registry

| Key | Source | Default | Owner | Used By | Secret | Status | Notes |
|---|---|---|---|---|---|---|---|
| `RP_APP_ENV` | env/yaml | `dev` | `core/config.py` | app bootstrap | no | planned | `dev`, `test`, `prod` |
| `RP_APP_DATA_DIR` | env/yaml | platform user data dir / `~/ResearchPet` | `core/config.py` + `core/paths.py` | file store, logs, sqlite | no | planned | never construct manually elsewhere |
| `RP_BACKEND_HOST` | env/yaml | `127.0.0.1` | `core/config.py` | uvicorn/sidecar | no | planned | local only by default |
| `RP_BACKEND_PORT` | env/yaml | `18080` | `core/config.py` | uvicorn/sidecar/frontend | no | planned | frontend must read from runtime config/proxy |
| `RP_LOG_LEVEL` | env/yaml | `INFO` | `core/config.py` | logging | no | planned | do not log secrets |
| `RP_LOG_DIR` | derived | `<data_dir>/logs` | `core/paths.py` | logging | no | planned | derived path only |
| `RP_SQLITE_PATH` | derived | `<data_dir>/sqlite/research_pet.sqlite3` | `core/paths.py` | repositories | no | future | Phase 1+ |
| `RP_RAW_DOCUMENT_DIR` | derived | `<data_dir>/raw/documents` | `core/paths.py` | document import | no | future | Phase 1+ |
| `RP_PARSED_DIR` | derived | `<data_dir>/parsed` | `core/paths.py` | parser | no | future | Phase 1+ |
| `RP_CHUNKS_DIR` | derived | `<data_dir>/chunks` | `core/paths.py` | chunk store | no | future | Phase 1+ |
| `RP_REPORTS_DIR` | derived | `<data_dir>/reports` | `core/paths.py` | reading reports | no | future | Phase 3+ |
| `RP_CACHE_DIR` | derived | `<data_dir>/cache` | `core/paths.py` | provider/cache | no | future | optional |
| `RP_PROVIDER_DEFAULT` | env/yaml/UI | `longcat` | provider config service | provider service | no | future | Phase 2 |
| `RP_PROVIDER_BASE_URL` | env/yaml/UI | provider-specific | provider config service | provider adapters | no | future | OpenAI-compatible |
| `RP_PROVIDER_MODEL` | env/yaml/UI | provider-specific | provider config service | provider adapters | no | future | no repeated literals |
| `LONGCAT_API_KEY` | secure store/env | none | provider config service | LongCat adapter | yes | future | never log |
| `OPENAI_API_KEY` | secure store/env | none | provider config service | OpenAI adapter | yes | future | never log |
| `DEEPSEEK_API_KEY` | secure store/env | none | provider config service | DeepSeek adapter | yes | future | never log |

## 4. Frontend Config Registry

| Key | Source | Default | Owner | Used By | Secret | Status | Notes |
|---|---|---|---|---|---|---|---|
| `VITE_API_BASE_URL` | env/dev proxy/runtime | `/api` | `src/config/api.ts` | API client | no | planned | no random hardcoded URLs |
| `APP_DISPLAY_NAME` | constant/config | `Research Pet` | `src/config/app.ts` | UI | no | planned | stable constant |
| `DEV_SHOW_TRACE_PANEL` | env/user setting | `false` | settings store | Developer panel | no | future | hidden by default |

## 5. Tauri Config Registry

| Key | Source | Default | Owner | Used By | Secret | Status | Notes |
|---|---|---|---|---|---|---|---|
| `tauri.bundle.identifier` | tauri config | TBD | `src-tauri/tauri.conf.json` | app bundle | no | planned | stable before release |
| `sidecar.backend_path` | tauri config/build | dev python command or bundled exe | sidecar manager | backend lifecycle | no | planned | dev/prod split |
| `secure_key_store` | OS keyring/Tauri plugin | OS default | Tauri command | provider secrets | yes | future | Phase 2 |

## 6. Derived Directory Layout

All paths should be derived from `RP_APP_DATA_DIR`:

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

Path rules:

- The app installation directory must not be used for user data.
- Generated artifacts can be rebuilt unless user-edited.
- User-edited metadata/notes must be preserved unless explicitly deleted.
- Logs must redact secrets.
- Delete/reset operations require clear confirmation.

## 7. Adding New Config

Before implementing new config, Claude Code must:

1. Add the key to this registry.
2. Define source, default, owner, and whether it is secret.
3. Add typed loading/validation in the central config module.
4. Add tests if the config changes behavior.
5. Update `PROJECT_MAP.md`.

## 8. Secret Handling

Secrets include:

```text
API keys
provider bearer tokens
OAuth tokens
any user-provided private credential
```

Rules:

- Never print secrets in logs.
- Never include secrets in diagnostics payloads.
- Never store secrets in committed project settings.
- Prefer OS secure store / Tauri secure store for user-facing app secrets.
- In tests, use fake keys like `test-key-redacted`.

## 9. Config Review Checklist

Before completing any config-related task:

```text
- Is the key listed here?
- Is there exactly one owner module?
- Is the default documented?
- Is the secret status documented?
- Is it redacted from logs?
- Is it tested or smoke-tested?
- Is PROJECT_MAP.md updated?
```
