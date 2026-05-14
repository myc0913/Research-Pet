# Troubleshooting Guide

## Backend Connection Issues

### Symptom: Frontend shows "Backend not ready" or connection error

**Check 1 — Is the sidecar running?**

The backend runs as a sidecar process managed by Tauri. In a packaged app it starts automatically. Verify:

```powershell
curl http://127.0.0.1:18080/api/health/live
```

Expected response: `{"status":"ok"}`

**Check 2 — Is port 18080 already in use?**

```powershell
netstat -ano | findstr :18080
```

If another process is using port 18080, stop that process or restart your machine. Research Pet always uses port 18080 and does not currently support custom ports at runtime.

**Check 3 — Sidecar startup log**

The sidecar writes startup diagnostics to:

```
%APPDATA%\com.researchpet.app\logs\sidecar-startup.log
```

Open this file to see spawn attempts, health-check polling results, and error details. Each line is timestamped.

**Check 4 — Dev mode (browser)**

If you are running in dev mode (`npm run dev`), the backend must be started manually:

```powershell
cd apps\backend
..\..\.venv\Scripts\python.exe -m uvicorn research_pet.main:app --host 127.0.0.1 --port 18080
```

The packaged app starts the backend automatically; dev mode does not.

### Symptom: `/api/health/ready` returns `not_ready`

Check the response body for which check failed:

- `data_dir` or `log_dir` — the user data directory could not be created. Check disk space and permissions on `%APPDATA%`.
- `parser` — PyMuPDF is not available (see Parser Readiness below).

## Parser Readiness

### Symptom: "Parser not available" when importing a PDF

The PDF parser requires PyMuPDF (fitz). Run the parser diagnostic:

```powershell
curl http://127.0.0.1:18080/api/health/parser-check
```

**In a packaged app**: If the parser check fails, the sidecar may be missing PyMuPDF. This should not happen with official builds. Rebuild the sidecar:

```powershell
cd apps\desktop
npm run build:backend
```

**In dev mode**: Install PyMuPDF in your venv:

```powershell
.\.venv\Scripts\python.exe -m pip install pymupdf
```

### Symptom: PDF imports but produces empty or minimal text

The parser extracts text from PDF text layers. Scanned/image PDFs without an embedded text layer will produce empty or near-empty extraction.

- The parser does not perform OCR on images.
- Try a text-based PDF (e.g., a paper downloaded from arXiv) to verify the parser works.
- Table-heavy or multi-column PDFs may produce garbled extraction order.

## Provider Configuration

### Symptom: "Authentication failed" or `provider_auth_failed`

- Verify your API key is correct and has not expired.
- For DeepSeek: check your balance at https://platform.deepseek.com
- For LongCat: verify your key at the provider's console.
- Re-enter and re-save the key in Settings.
- Use the **Test Connection** button to verify without running a reading.

### Symptom: "Connection failed" or `provider_connection_failed`

- Verify the base URL in Settings matches your provider. Common values:

| Provider | Base URL |
|---|---|
| OpenAI | `https://api.openai.com/v1` |
| DeepSeek | `https://api.deepseek.com` |
| LongCat | `https://api.longcat.chat/openai` |

- Check that your network allows outbound HTTPS connections.
- If behind a proxy, configure your system proxy settings.

### Symptom: "Request timed out" or `provider_timeout`

- The LLM request exceeded the default timeout. Large papers with long contexts may take longer.
- Try a shorter paper or reduce the context size.
- Check whether the provider is experiencing high latency.

### Symptom: Reading produces garbled or empty output

- DeepSeek has known JSON output instability. The app includes JSON repair fallback logic. If you see consistent failures, try switching to a different provider.
- Verify the provider supports chat completions with JSON output.
- Custom providers must be OpenAI-API-compatible.

## API Key / Credential Manager

### Symptom: "No API key found" in packaged app after previously saving one

- API keys are stored in the OS credential manager (Windows Credential Manager, macOS Keychain, Linux Secret Service).
- **In packaged app**: The Tauri keyring plugin reads from the credential store. If the key is missing, re-enter and re-save it in Settings.
- **In browser dev mode**: The keyring plugin is not available. Keys are stored in a transient in-memory fallback and are lost on page refresh.

### Symptom: API keys survive uninstall

This is expected. The NSIS uninstaller cannot delete Windows Credential Manager entries. See the [Uninstall Behavior](README.md#uninstall-behavior) section in the README for manual cleanup steps.

## Port Conflicts

### Symptom: Port 18080 already in use

Research Pet's backend always binds to `127.0.0.1:18080`.

1. Find what's using the port:
   ```powershell
   netstat -ano | findstr :18080
   ```
2. Note the PID and check Task Manager.
3. If it is a leftover Research Pet process, kill it from Task Manager.
4. If it is another application, stop that application or restart.

## Logs

All logs are written under the user data directory:

```
%APPDATA%\com.researchpet.app\logs\
```

| Log file | Contents |
|---|---|
| `sidecar-startup.log` | Sidecar spawn, health poll, lifecycle events |
| `research_pet.log` | Backend application logs |

Logs do not contain API keys. If you see suspicious content, check that you have the latest build.

## Still Stuck?

1. Run the release preflight to check for packaging issues:
   ```powershell
   py -3.11 scripts\release_preflight.py
   ```
2. Check the [PACKAGED_SMOKE_CHECKLIST.md](PACKAGED_SMOKE_CHECKLIST.md) to see if your symptom matches a known condition.
3. For dev-mode issues, verify `npm install` and `pip install -r requirements.txt -r requirements-dev.txt` completed without errors.
4. Check that Python 3.11+ and Node.js 18+ are installed (`python --version`, `node --version`).
