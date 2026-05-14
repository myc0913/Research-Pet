# Research Pet / 咕咕科研助手

A desktop research reading companion. Import PDFs, read papers with evidence-grounded AI reports, and ask questions with cited answers — all running locally with your own LLM provider.

## For Users

### Installation

Download the latest Windows portable package or installer from the release page. Run `Research Pet.exe` to start.

The app opens two windows:
- **Main research workspace** (1024x720) — document library, reading, Q&A, settings
- **Mini floating pet** (desktop companion) — mascot only; double-click to open main, right-click tray to show/hide/exit

No separate backend command or Python installation is required. The sidecar starts automatically.

### Provider Configuration

Research Pet needs an LLM provider to generate summaries, reports, and answers. Your API key stays on your machine.

1. Open **Settings** from the sidebar.
2. Select a provider preset (LongCat, DeepSeek, OpenAI) or Custom.
3. Fill in your API key and save. The key is stored in your OS credential manager, never in plaintext config.
4. Click **Test Connection** to verify.
5. Return to Documents to start reading.

Supported providers: any OpenAI-compatible API (OpenAI, DeepSeek, LongCat, custom endpoints).

### Data Storage

All user data lives under your OS user data directory, **not** inside the app install folder:

| Platform | Location |
|---|---|
| Windows | `%APPDATA%\com.researchpet.app` |
| macOS | `~/Library/Application Support/com.researchpet.app` |
| Linux | `~/.local/share/com.researchpet.app` |

This includes imported PDFs, parsed text, summaries, reports, projects, provider profiles, and logs.

### Uninstall Behavior

**Default uninstall preserves all user data.** Reinstalling after a normal uninstall restores your provider profiles, documents, reports, and projects.

**"Delete app data" uninstall** (NSIS installer checkbox) removes the user data directory listed above. Next install starts fresh.

**API keys in OS credential manager survive both uninstall paths.** This is an OS-level limitation — the installer cannot delete Windows Credential Manager entries. To fully remove keys:

1. Open **Credential Manager** → **Windows Credentials**
2. Find entries for `research-pet-provider-api-key`
3. Remove them manually

## For Developers

### Quick Start (Windows PowerShell)

Python 3.11+ and Node.js 18+ required.

```powershell
# Backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt -r requirements-dev.txt
cd apps\backend
..\..\.venv\Scripts\python.exe -m uvicorn research_pet.main:app --host 127.0.0.1 --port 18080
```

```powershell
# Frontend (separate terminal)
cd apps\desktop
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:1420` and proxies `/api` to `http://127.0.0.1:18080`.

### Quick Start (Unix Shells)

```bash
python -m venv .venv
./.venv/bin/python -m pip install -r requirements.txt -r requirements-dev.txt
cd apps/backend
../../.venv/bin/python -m uvicorn research_pet.main:app --host 127.0.0.1 --port 18080
```

```bash
# Frontend (separate terminal)
cd apps/desktop
npm install
npm run dev
```

### Running Tests

```powershell
# Backend
cd apps\backend
..\..\.venv\Scripts\python.exe -m pytest tests -q

# Frontend
cd apps\desktop
npm run test -- --run
```

### Building a Release Package

```powershell
py -3.11 -m pip install -r requirements-dev.txt
cd apps\desktop
npm run build:backend
npm run tauri build
```

Before sharing a release, run the safety preflight:

```powershell
py -3.11 scripts\release_preflight.py
```

## Documentation

| File | Purpose |
|---|---|
| [ROADMAP.md](ROADMAP.md) | Current phase, task queue, exit gates |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Module boundaries, dependency direction, file-size rules |
| [CONFIG_REGISTRY.md](CONFIG_REGISTRY.md) | Configuration keys, sources, secrets |
| [PROJECT_MAP.md](PROJECT_MAP.md) | Current code structure and known limitations |
| [QUALITY_GATES.md](QUALITY_GATES.md) | Test gates and acceptance criteria |
| [docs/RELEASE_POLICY.md](docs/RELEASE_POLICY.md) | Release artifact policy, data directory, uninstall behavior |
| [docs/PRIVACY.md](docs/PRIVACY.md) | Privacy policy and data handling |
| [docs/PACKAGED_SMOKE_CHECKLIST.md](docs/PACKAGED_SMOKE_CHECKLIST.md) | Packaged app validation checklist |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Common issues and solutions |
| [LICENSE](LICENSE) | Apache 2.0 |
| [SECURITY.md](SECURITY.md) | Security policy and vulnerability reporting |

## Known Limitations

- **Single-paper reading only.** No cross-paper synthesis or global library RAG in this release.
- **Windows-first.** macOS and Linux packaging is not yet validated.
- **zh-CN output only.** English language selection is not yet exposed.
- **API keys survive delete-data uninstall** due to OS credential store isolation. Manual cleanup documented above.
- **Keyring requires Tauri runtime.** In browser dev mode, API keys use transient in-memory fallback.
- **Parser handles text-based PDFs.** Scanned/image PDFs without OCR text layer will produce empty or minimal extraction.
- **No custom data-directory migration** is implemented. The data directory is fixed to the OS default.
- **Table/figure/layout-aware extraction** is not yet implemented. Chunking is page-aware.

## License

Research Pet is open source under the [Apache 2.0 License](LICENSE).

Built-in pet visual assets (under `apps/desktop/src/assets/pet/`) are original or placeholder works distributed under the same license. Do not copy or closely imitate existing IP mascots when contributing assets.
