# vscode/

The Codotchi VS Code extension (`codotchi`, works in VSCodium and Cursor too). It also owns the shared webview UI in `media/`, which PyCharm copies at build time.

## Files

- `package.json` — extension manifest: version, `main: ./out/extension.js`, contributed views/commands/settings, and the `compile` / `test` scripts.
- `package-lock.json` — npm lockfile.
- `tsconfig.json` — extension build: `src/` → `out/`.
- `tsconfig.test.json` — test build: selected `src/` files plus `tests/unit/` → `out-test/`.
- `.vscodeignore` — keeps sources, tests, `archived_sprites/`, `archive/` and old `.vsix` files out of the package.
- `README.md` — Marketplace listing text.
- `CHANGELOG.md` — release notes; only add entries at publish time.
- `LICENSE.md` — licence.

## Subdirectories

- `src/` — extension host TypeScript; many files are GENERATED core copies (see src/CONTEXT.md)
- `media/` — single source of the webview UI and sprites for all IDEs (see media/CONTEXT.md)
- `tests/unit/` — `node:test` unit tests (see tests/unit/CONTEXT.md)
- `out/`, `out-test/`, `node_modules/` — build output and dependencies; ignore.
- `archive/` — gitignored local store of old `.vsix` builds; `codotchi-*.vsix` in this folder are gitignored build artifacts too.

## Notes for agents

- Build: `npm run compile`; test: `npm test` (both run `node ../scripts/sync-core.mjs` first, which rewrites generated files).
- Package with `npx @vscode/vsce package` (see `release-management` skill); try the vsix in VSCodium, not VS Code.
- Edit shared logic in `packages/core/src/`, not the generated copies in `src/`; see `.claude/skills/shared-base/SKILL.md`.
- Functional changes usually need the PyCharm mirror too (`ide-parity` skill).
