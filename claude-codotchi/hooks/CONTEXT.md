# claude-codotchi/hooks/

Claude Code hook registrations for the plugin.

## Files

- `hooks.json` — wires SessionStart → `scripts/hook-session-start.mjs`, PostToolUse (Write/Edit/NotebookEdit) → `hook-post-tool.mjs`, Stop → `hook-stop.mjs` via `${CLAUDE_PLUGIN_ROOT}`.

## Notes for agents

- Hook scripts run as separate `node` processes with 10–15 s timeouts; keep them fast and silent on error.
- The statusline is registered separately in `claude-codotchi/settings.json`, not here.
