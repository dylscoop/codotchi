# claude-codotchi/hooks/

Claude Code hook registrations for the plugin.

## Files

- `hooks.json` — wires SessionStart → `scripts/hook-session-start.mjs`, PostToolUse (Write/Edit/NotebookEdit) → `hook-post-tool.mjs`, Stop → `hook-stop.mjs` via `${CLAUDE_PLUGIN_ROOT}`; `modules` names `register.tsx`.
- `register.tsx` — hooks module (no Node: everything through `$`). Every 3 s runs `scripts/statusline.mjs --json` with `$.process.hookEnv()` (gives `CLAUDE_PLUGIN_DATA`), stores the view in a `$.state` atom, and draws it: `BesidePrompt` (terminal fullscreen + desktop Code tab, floating `anchor="above"`) and `AbovePrompt` (terminal classic layout only).

## Notes for agents

- Hook scripts run as separate `node` processes with 10–15 s timeouts; keep them fast and silent on error.
- Check the module: `claude plugin validate claude-codotchi` (the reserved-name error is expected; the module still loads) and `claude plugin test claude-codotchi` (`tests/mod/`). Bump the atom's `shape` tag when `View` changes.
- The statusline is registered separately in `claude-codotchi/settings.json`, not here.
