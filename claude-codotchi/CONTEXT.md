# claude-codotchi/

Claude Code plugin: the pet is drawn in a row above the prompt by a hooks module and in the statusline, reacts to hooks (session start, edits, stop) and is driven by the `/codotchi` slash command. A thin adapter over `packages/core`.

## Files

- `package.json` — version + scripts: `prebuild` (sync-core), `build` (tsc), `test` (node --test over listed files).
- `settings.json` — registers `scripts/statusline.mjs` as the statusline (1 s refresh).
- `tsconfig.json` — compiles `src/` to `dist/` with declarations and source maps.
- `install.ps1` / `install.sh` — print the `/plugin marketplace add` and `/plugin install` commands; they install nothing.
- `INSTALL.md` — end-user installation guide (Node 18+, `/plugin` commands).
- `USER_GUIDE.md` — end-user guide referenced by `plugin.json` `docs`.
- `ASCII_ART_CREDITS.md` — GENERATED copy of `packages/core/ASCII_ART_CREDITS.md` by sync-core; edit the core file.
- `.gitignore` — ignores `node_modules/`.
- `package-lock.json` — npm lockfile.

## Subdirectories

- `.claude-plugin/` — plugin manifest (see .claude-plugin/CONTEXT.md)
- `commands/` — `/codotchi` slash command (see commands/CONTEXT.md)
- `hooks/` — hook registrations and the hooks module (see hooks/CONTEXT.md)
- `types/` — `index.d.ts`, the hooks module's `$.state` contract (`PetView`, `View`), named by `plugin.json` `types`.
- `scripts/` — runtime `.mjs` entry points and build helpers (see scripts/CONTEXT.md)
- `src/` — generated core copies (see src/CONTEXT.md)
- `tests/` — unit and integration tests (see tests/CONTEXT.md)
- `dist/` — tracked tsc output of `src/` produced by `npm run build`; runtime scripts import it. Never edit; rebuild and commit it with core changes.

## Notes for agents

- Build: `npm run build`; test: `npm test`; package zip: `node scripts/package.js`; reinstall: `.claude/skills/install-claude-codotchi/SKILL.md`.
- Shared logic belongs in `packages/core` (`.claude/skills/shared-base/SKILL.md`); mirror host behaviour with OpenCode and Desktop (`.claude/skills/opencode-claude-parity/SKILL.md`).
- Version tracks vscode/pycharm X.Y.Z: bump `package.json` and `.claude-plugin/plugin.json` together.
- No `leaderboardKey.ts` here: sync-core writes it only for plugins that get `integrity.ts`.
- `archive/` and `*.zip` here are untracked release artifacts.
