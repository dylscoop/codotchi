# claude-desktop-codotchi/

Claude Desktop integration: a stdio MCP server, packaged as a one-click `.mcpb` bundle, whose tools show and care for the pet shared with the VS Code/PyCharm state file.

## Files

- `manifest.json` — `.mcpb` manifest: entry `dist/server.mjs`, tool list, `user_config` (pet name/type), env incl. `CODOTCHI_DEV_MODE`.
- `package.json` — scripts: `build` (`scripts/build.mjs`), `test`, `bundle` (`.mcpb`), `start` (run server); `prebuild`/`pretest` run sync-core.
- `tsconfig.json` — strict NodeNext config for `src/` (build only typechecks; esbuild emits).
- `tsconfig.test.json` — compiles `src/` into `out-test/` for tests.
- `README.md` — install, behaviour (food allowance, rewards, state) and develop commands.
- `icon.png` — bundle icon referenced by `manifest.json`.
- `ASCII_ART_CREDITS.md` — GENERATED copy of `packages/core/ASCII_ART_CREDITS.md` by sync-core; edit the core file.
- `.gitignore` — ignores `node_modules/`, `dist/`, `*.mcpb`.
- `package-lock.json` — npm lockfile.

## Subdirectories

- `scripts/` — build and `.mcpb` bundling (see scripts/CONTEXT.md)
- `src/` — MCP server and generated core copies (see src/CONTEXT.md)
- `tests/` — tool-handler smoke tests (see tests/CONTEXT.md)

## Notes for agents

- Commands (from this folder): `npm install`, `npm run build`, `npm test`, `npm run bundle`, `npm start`; inspect with `npx @modelcontextprotocol/inspector node dist/server.mjs`.
- `dist/`, `out-test/`, `codotchi-desktop.mcpb` and `archive/` are generated/untracked.
- Shared logic goes in `packages/core` (`.claude/skills/shared-base/SKILL.md`); keep parity with OpenCode and Claude Code (`.claude/skills/opencode-claude-parity/SKILL.md`).
- README's "Engine parity" says engine files are copied from `claude-codotchi/`; they actually come from `packages/core` via sync-core.
- Keep `version` in `package.json` and `manifest.json` in step.
