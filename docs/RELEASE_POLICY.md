# Research Pet Release Policy

This policy applies to the open-source demo and internal MVP release candidate for Phase 5-D1.

## Release Artifact Policy

- Preferred demo artifact: a portable Windows package.
- Optional artifact: an installer, only when the existing Tauri build path produces one cleanly.
- Do not block Phase 5-D1 on advanced installer UX.
- Do not commit generated installers, portable archives, or release executables unless the project explicitly changes its tracking policy.

## User Data Location

Research Pet user data must live in the OS user data directory, not beside the app executable and not inside the install directory.

Default locations:

- Windows: `%APPDATA%\com.researchpet.app`
- macOS: `~/Library/Application Support/com.researchpet.app`
- Linux: `${XDG_DATA_HOME:-~/.local/share}/com.researchpet.app`

The data directory name matches the Tauri app identifier (`com.researchpet.app`, configured in `tauri.conf.json` as `identifier`) so that the NSIS installer's "delete app data" checkbox removes the correct directory. The backend owns the authoritative data path through `apps/backend/research_pet/core/config.py` and `apps/backend/research_pet/core/paths.py`. The Tauri helper command `get_data_dir` mirrors the same default for display/status use.

## What Counts As User Data

User data includes:

- Imported PDFs and raw document files
- Parsed text and chunk artifacts
- Quick summaries
- Deep reading reports
- Ask This Paper outputs
- Project/archive metadata
- Provider profile config
- Local SQLite or Chroma runtime stores when enabled
- Logs
- Cache/export/runtime data

The app/install directory must remain application-only.

## Uninstall And Delete-App Behavior

**Default uninstall preserves all user data.** Uninstalling the installer or deleting the portable app directory must not automatically delete user data.

**Delete-app-data checkbox (NSIS installer only):** When the user checks "delete app data" during uninstall, the NSIS uninstaller removes the user data directory (`%APPDATA%\com.researchpet.app` on Windows) and the OS registry keys. This covers all backend file-based data (PDFs, parsed text, chunks, summaries, reports, projects, provider profiles, SQLite, logs).

**Known limitation — API keys in OS credential store:** The NSIS uninstaller cannot delete entries from the Windows Credential Manager. Provider API keys stored via the Tauri keyring plugin (service name `research-pet-provider-api-key`) survive uninstall even when "delete app data" is checked. This is a limitation of the OS-level credential isolation model.

User data deletion or reset must be explicit and user-triggered. Research Pet currently has selected-document deletion and provider/key deletion flows, but it does not provide a one-click all-data reset in this phase.

To manually remove **all** local Research Pet data:

1. Exit Research Pet from the tray/app.
2. Back up anything the user wants to keep.
3. Delete the OS user data directory listed above.
4. Remove saved provider API keys from the OS credential manager:
   - **Windows:** Open "Credential Manager" → "Windows Credentials" → find entries for `research-pet-provider-api-key` → remove them.
   - **macOS:** Open "Keychain Access" → find entries for `research-pet-provider-api-key` → delete them.
   - **Linux:** Use the relevant secret-service frontend (e.g., `secret-tool`) to clear entries for `research-pet-provider-api-key`.

## Provider And Privacy Policy

- API keys are user-provided.
- API keys must live only in the OS secure store or user-local config paths, never in release artifacts.
- Provider profiles under `<data_dir>/config/profiles.json` must never contain `api_key`.
- Logs and diagnostics must never include full API keys.
- PDFs, excerpts, chunks, and questions stay local unless the user configures a provider and explicitly asks Research Pet to run reading, summarization, or Q&A. Those actions send the required paper context to the configured provider.
- External metadata must not be presented as local PDF evidence.

## Release Package Exclusions

Open-source demo packages must not include:

- `.env`, `.env.local`, `app.local.yaml`, or `config.local.*`
- Private API keys or provider tokens
- Local test PDFs outside approved test fixtures
- Local SQLite, Chroma, or database files
- Parsed/chunk/report artifacts
- Runtime logs
- Personal provider config
- Personal user data directories

Run the release preflight before creating a demo package:

```powershell
py -3.11 scripts\release_preflight.py
```

The preflight is read-only. It reports exact offending paths and never deletes files.
