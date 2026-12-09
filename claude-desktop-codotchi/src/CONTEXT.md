# claude-desktop-codotchi/src/

MCP server sources for the Desktop pet. Host files are hand-written; engine, art and integrity files are generated copies of `packages/core`.

## Files

- `server.ts` — entry point: stdio `McpServer`, registers `codotchi*` tools (social tools only with `CODOTCHI_DEV_SOCIAL=1`) → calls `tools.ts`.
- `tools.ts` — per-tool handlers (load pet, apply engine action, save) → exports `show`, `feed`, `snack`, `petAction`, `sleepToggle`, `medicine`, `ToolPayload`, etc.
- `state.ts` — shares the newest VS Code/PyCharm `state.json`, applies offline decay, seals saves, keeps Desktop `session.json` → exports `loadPet`, `savePet`, `readConfig`, `resolveIDEStatePath`.
- `gameEngine.ts` — GENERATED from `packages/core/src/gameEngine.ts` by `scripts/sync-core.mjs`. Do not edit here.
- `asciiArt.ts` — GENERATED from `packages/core/src/asciiArt.ts`. Do not edit here.
- `integrity.ts` — GENERATED from `packages/core/src/integrity.ts`; HMAC seal/verify of the state file. Do not edit here.
- `integrityFlags.ts` — GENERATED from `packages/core/src/integrityFlags.ts`; crypto-free leaderboard-block rules. Do not edit here.

## Notes for agents

- `leaderboardKey.ts` (untracked, gitignored) is written by sync-core from `CODOTCHI_LEADERBOARD_KEY` or `.leaderboard-key`; never commit it.
- Edit generated files in `packages/core/src/`, then `node scripts/sync-core.mjs` (runs automatically as `prebuild`/`pretest`).
- New tool: register in `server.ts`, handle in `tools.ts`, list it in `../manifest.json` `tools`.
