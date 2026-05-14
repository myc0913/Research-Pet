# Security Policy

## Supported Versions

Research Pet is currently in MVP phase. Security fixes are applied to the `main` branch and included in the next release.

| Version | Supported |
|---|---|
| Latest release | Yes |
| Older releases | No |
| Development (`main`) | Best-effort |

## Reporting a Vulnerability

If you discover a security vulnerability, please **do not** open a public issue.

Instead, report it privately via GitHub Security Advisories:

1. Go to the repository's **Security** tab.
2. Click **Report a vulnerability**.
3. Provide a clear description of the issue and steps to reproduce.

We aim to acknowledge reports within 72 hours and provide an initial assessment within one week.

## Scope

Security issues in scope include:

- Sensitive data exposure (API keys, user documents, local paths)
- Unsafe handling of user-provided PDFs
- Injection vulnerabilities in provider configuration or API handling
- Insecure IPC or sidecar communication in packaged builds
- Dependency vulnerabilities with known exploits

## Out of Scope

- Issues that require physical access to the user's machine
- Issues in user-configured LLM providers
- Theoretical attacks without a practical reproduction
- Denial of service through resource exhaustion (MVP phase)

## Secure by Design

Research Pet follows these security principles:

- **API keys never in plaintext.** Keys are stored in the OS credential manager via Tauri's keyring plugin.
- **No secrets in logs.** A secret redaction filter strips API keys and provider tokens from all log output.
- **Local-first architecture.** User documents, parsed text, and reports stay on the local filesystem.
- **No telemetry.** The app makes no requests to Research Pet servers.
- **Release preflight.** Every release runs `scripts/release_preflight.py` to catch leaked secrets, paths, or binaries before publication.

## Dependencies

Dependency updates are handled through routine maintenance. To report a vulnerable dependency, include the dependency name, affected version, and CVE identifier in your report.
