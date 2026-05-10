# Claude Code Hooks Notes

This directory documents recommended hooks for Research Pet. Keep actual machine-specific hooks in `.claude/settings.local.json` unless they are safe for everyone.

## Recommended Uses

- Notify when Claude needs input.
- Run formatters after file edits.
- Block dangerous commands.
- Audit config changes.
- Remind Claude to update `PROJECT_MAP.md` after edits.

## Safe Shared Settings

Use `.claude/settings.example.json` as a starting point. Copy it to `.claude/settings.local.json` for local experimentation.

Do not commit personal API keys or machine-specific paths.

## Suggested Hook Ideas

1. Block destructive commands:
   - `rm -rf`
   - `git reset --hard`
   - `git clean -fd`

2. Post-edit reminder:
   - if source files changed, check whether `PROJECT_MAP.md` or `CHANGELOG_AGENT.md` also changed.

3. Config audit:
   - if files contain `os.environ`, `127.0.0.1`, `~/ResearchPet`, or provider URLs, remind Claude to check `CONFIG_REGISTRY.md`.

4. Notification:
   - notify when Claude is waiting for permission or input.
