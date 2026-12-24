# claude-codotchi/hooks/

Claude Code hook registrations for the plugin.

## Files

- `hooks.json` — wires SessionStart → `scripts/hook-session-start.mjs`, PostToolUse (Write/Edit/NotebookEdit) → `hook-post-tool.mjs`, Stop → `hook-stop.mjs` via `${CLAUDE_PLUGIN_ROOT}`; `modules` names `register.tsx`.
- `register.tsx` — hooks module (no Node: everything through `$`). Every 3 s runs `scripts/statusline.mjs --json` with `$.process.hookEnv()` (gives `CLAUDE_PLUGIN_DATA`), stores the view in a `$.state` atom, and draws it as an `AbovePrompt` row on every surface (art left, speech bubble right, `mono`), so it never covers the transcript.

## Notes for agents

- Hook scripts run as separate `node` processes with 10–15 s timeouts; keep them fast and silent on error.
- Check the module: `claude plugin validate claude-codotchi` (the reserved-name error is expected; the module still loads) and `claude plugin test claude-codotchi` (`tests/mod/`). Bump the atom's `shape` tag when `View` changes.
- The statusline is registered separately in `claude-codotchi/settings.json`, not here.
