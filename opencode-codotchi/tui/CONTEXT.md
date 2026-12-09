# opencode-codotchi/tui/

OpenCode 2 CLI (TUI) plugin, shipped as source and compiled by OpenCode itself.

## Files

- `tui.tsx` — Solid/opentui component: pet speech bubble + cost line above the composer, alert toasts; reads data from the server plugin's `codotchi` RPC.

## Notes for agents

- Installed as `~/.config/opencode/plugins/codotchi/tui.tsx`; exported as `./tui` in `package.json`.
- Keep its `CODOTCHI_RPC` definition in sync with `src/index.ts`.
