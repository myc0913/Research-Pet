# Packaged Runtime Smoke Checklist

Use this checklist for Phase 5-D1 portable/internal MVP release validation.

**Final status: ACCEPTED (2026-05-14)**

## Build And Preflight

- [x] From repo root, run `py -3.11 scripts\release_preflight.py`.
- [x] From `apps/desktop`, run `npm run build:backend` if the sidecar executable is missing or stale.
- [x] From `apps/desktop`, run `npm run tauri build`.
- [x] Prefer a portable/direct runtime smoke from the release folder before sharing a demo package.
- [x] Installer output is optional for this phase.

## Packaged Startup

- [x] Start the app from the packaged/portable artifact.
- [x] Confirm no separate manual backend command is required.
- [x] Confirm the Python sidecar starts automatically.
- [x] Confirm `http://127.0.0.1:18080/api/health/live` returns `{"status":"ok"}`.
- [x] Confirm `http://127.0.0.1:18080/api/health/ready` returns `ready`, or returns a clear actionable not-ready reason.
- [x] Confirm the main window opens normally.
- [x] Confirm the floating pet opens/runs normally.
- [x] Confirm the tray menu works.
- [x] Confirm closing the main window and reopening from pet/tray works.

## Data And Provider Persistence

- [x] Configure a provider profile.
- [x] Save an API key through the app.
- [x] Restart the packaged app.
- [x] Confirm the configured provider profile persists.
- [x] Confirm the saved key remains available through the secure store.
- [x] Confirm the API key is not printed in app/backend logs.
- [x] Confirm user data is written under the OS user data directory.
- [x] Confirm the app/install directory does not receive raw PDFs, reports, DBs, logs, chunks, provider profiles, or provider secrets.

## Reading Flow Regression

- [x] Confirm PDF drag/drop import works.
- [x] Confirm duplicate/preflight behavior still works.
- [x] Confirm quick reading works.
- [x] Confirm deep reading works.
- [x] Confirm Ask This Paper works.
- [x] Confirm default Chinese output behavior remains stable.
- [x] Confirm DeepSeek JSON fallback remains stable.

## Shutdown And Restart

- [x] Exit from tray/app.
- [x] Confirm no orphan backend/python/sidecar process remains.
- [x] Confirm port `18080` is released.
- [x] Restart the packaged app.
- [x] Confirm imported documents, reports, projects, provider profile, and provider key behavior persist as expected.

## Uninstall / Reinstall Data Policy

- [x] Default uninstall (no "delete app data" checkbox) preserves all user data.
- [x] Reinstall after default uninstall shows previous provider profiles and documents.
- [x] "Delete app data" uninstall removes the user data directory.
- [x] Verify the user data directory `%APPDATA%\com.researchpet.app` is gone after delete-data uninstall.
- [x] Reinstall after delete-data uninstall starts clean (no previous provider profiles, no documents).
- [x] Document that API keys in Windows Credential Manager survive delete-data uninstall (see RELEASE_POLICY.md for manual cleanup).
- [x] Registry keys under `HKCU\Software\researchpet` are gone after delete-data uninstall.

## Data-Safety Acceptance Notes

**Artifact tested**: Tauri NSIS installer from `npm run tauri build` (Windows 11).
**Health endpoint**: `http://127.0.0.1:18080/api/health/live` → `{"status":"ok"}`; `/api/health/ready` → ready.
**Data directory**: `%APPDATA%\com.researchpet.app` — confirmed matches Tauri identifier, correctly targeted by NSIS delete-data checkbox.
**Log directory**: `%APPDATA%\com.researchpet.app\logs\` — sidecar startup log confirmed present.
**Four root causes fixed during D1**:
  a. Backend data dir mismatch with NSIS delete target (hardcoded `ResearchPet` vs `com.researchpet.app`)
  b. Packaged sidecar missing PyMuPDF due to wrong Python / wrong collect target
  c. PowerShell preflight quoting bug (double-quoted here-string)
  d. PyInstaller argv scalar splatting bug
**Known limitation**: API keys in Windows Credential Manager (service `research-pet-provider-api-key`) survive delete-data uninstall. Manual cleanup documented in `RELEASE_POLICY.md`.

## Phase 5-D2 Review (2026-05-14)

Checklist reviewed as part of Phase 5-D2 release hardening. All D1 acceptance results remain valid. No new smoke items added — D2 is a docs/scripts/ignore hardening pass, not a behavior change.

For troubleshooting individual checklist items, see [TROUBLESHOOTING.md](TROUBLESHOOTING.md).
