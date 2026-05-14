# Privacy Policy

Research Pet is a local-first desktop application. Your data stays on your machine by default.

## Data That Stays Local

The following data is stored only on your local filesystem and is never sent to Research Pet developers or any third-party service unless you explicitly configure a provider and initiate a reading operation:

- Imported PDFs and raw document files
- Parsed text and chunk artifacts
- Quick summaries, deep reading reports, and Ask This Paper outputs
- Project and archive metadata
- Provider profile configuration (without API keys)
- Application logs

All local data lives under your OS user data directory:

| Platform | Location |
|---|---|
| Windows | `%APPDATA%\com.researchpet.app` |
| macOS | `~/Library/Application Support/com.researchpet.app` |
| Linux | `~/.local/share/com.researchpet.app` |

## Data Sent to Your LLM Provider

When you use reading, summarization, or Q&A features, Research Pet sends the required paper context (text excerpts, chunks, and your questions) to the LLM provider you configured. Research Pet itself does not collect or transmit this data — it goes directly from your machine to the provider's API.

You are responsible for reviewing your chosen provider's privacy policy and data handling practices.

## API Keys

- API keys are stored in your OS credential manager (Windows Credential Manager, macOS Keychain, or Linux secret service).
- API keys are never stored in plaintext configuration files.
- API keys are never included in logs or diagnostics.
- Deleting the app data directory does not automatically remove API keys from the OS credential store. See the [Troubleshooting guide](docs/TROUBLESHOOTING.md) for manual removal steps.

## Analytics and Telemetry

Research Pet does not include any analytics, telemetry, crash reporting, or usage tracking. No data is sent to Research Pet developers.

## Network Requests

Research Pet makes network requests only to:
- The LLM provider API you configure (for reading features)
- No other external services

No requests are made to Research Pet servers.

## Open Source

Research Pet is open source. You can inspect the source code to verify these claims. See the [README](README.md) for build instructions.

## Changes

This privacy policy may be updated as the project evolves. Material changes will be noted in the repository changelog.
