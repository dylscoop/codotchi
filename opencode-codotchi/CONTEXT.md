# opencode-codotchi/

OpenCode plugin: the pet runs as a server plugin (tool, events, tick loop) plus an OpenCode 2 TUI panel, sharing state with the VS Code/PyCharm pet and reacting to daily AI spend.

## Files

- `package.json` — npm package (`main` = `dist-plugin/codotchi.js`, `bin` = installer); scripts `build`, `bundle`, `test:node`, `test:plugin`, `test`.
- `tsconfig.json` — compiles `src/` to `dist/` (type output only; shipping uses the bundle).
- `tsconfig.test.json` — CommonJS build of selected `src/` + tests into `out-test/`.
- `README.md` — features, install options (npm, zip, source), usage, build instructions.
- `ASCII_ART_CREDITS.md` — GENERATED copy of `packages/core/ASCII_ART_CREDITS.md` by sync-core; edit the core file.
- `.gitignore` — ignores `node_modules/`, `dist/`, `dist-plugin/`, `out-test/`.
- `package-lock.json` — npm lockfile.

## Subdirectories

- `bin/` — user installer (see bin/CONTEXT.md)
- `commands/` — `/codotchi` command file (see commands/CONTEXT.md)
- `config/` — sample `opencode.json` (see config/CONTEXT.md)
- `scripts/` — bundle, codegen, zip (see scripts/CONTEXT.md)
- `src/` — plugin sources and generated core copies (see src/CONTEXT.md)
- `tests/unit/` — unit and plugin-contract tests (see tests/unit/CONTEXT.md)
- `tui/` — OpenCode 2 TUI plugin (see tui/CONTEXT.md)

## Notes for agents

- Commands (from this folder): `npm install`, `npm run build`, `npm run test:node`, `node scripts/package.js`, `node bin/install.js --install`.
- bun isn't installed here: bundle with `npx --yes -p bun -c "node scripts/bundle-plugin.js"`.
- `dist/`, `dist-plugin/`, `out-test/`, `archive/` and `*.zip` are generated/untracked.
- Shared logic goes in `packages/core` (`.claude/skills/shared-base/SKILL.md`); mirror host changes in Claude Code and Desktop (`.claude/skills/opencode-claude-parity/SKILL.md`).
