# packages/core/

Shared TypeScript core for all Codotchi hosts: game engine, terminal ASCII art, leaderboard integrity, webview command routing and state messages. Not a published package; `scripts/sync-core.mjs` copies it into each plugin.

## Files

- `README.md` — explains the copy mechanism and plugin-specific config options; its file table lists only `gameEngine.ts` and `asciiArt.ts` (out of date — `TARGETS` in `scripts/sync-core.mjs` is authoritative).
- `ASCII_ART_CREDITS.md` — attribution and permission status for the rotation-pet ASCII art; copied beside every `asciiArt.ts` consumer; flags a release blocker.

## Subdirectories

- `src/` — the source files that get synced into hosts (see src/CONTEXT.md)
- `tests/` — cross-host ASCII art test against built plugins (see tests/CONTEXT.md)
- `fixtures/` — integrity known-answer vector shared with PyCharm and CI (see fixtures/CONTEXT.md)

## Notes for agents

- Edit here, then `node scripts/sync-core.mjs`; never edit the GENERATED copies in host `src/` folders.
- Hosts are thin adapters over this core; see `.claude/skills/shared-base/SKILL.md`.
