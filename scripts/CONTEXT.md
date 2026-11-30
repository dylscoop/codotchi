# scripts/

Repo-level Node tooling: syncing the shared core into hosts and the sprite import pipeline.

## Files

- `sync-core.mjs` — copies `packages/core/src` files into host `src/` per `TARGETS`, mirrors `.claude/skills` → `.opencode/skills`, writes gitignored `leaderboardKey.ts`; `--check` for CI.
- `import_sprites_bulk.js` — builds GENERATED `vscode/media/sprites.generated.js` from `sprites/<species>/` images + `sprite.json`; `--check` runs in CI.
- `import_sprites_bulk.ps1` / `.bat` — interactive Windows launcher: pick images, name the pet, copy into `sprites/`, run the bulk import.
- `import_sprite.js` — older single-image importer: one PNG/JPEG/WebP/.pixil → printed `DEFS` entry for `sprites.js`.
- `import_sprite.ps1` / `.bat` — interactive Windows launcher for `import_sprite.js`.
- `export_sprite_pngs.js` — reverse of the importer: writes existing grids out as `sprites/<species>/` PNGs + `sprite.json` to move hand-made sprites into the bulk pipeline.
- `validate_sprites.js` — checks sprite grids, sizes, colour indices, stages and palettes in `vscode/media`; exits 1 on problems; runs in CI.
- `check_walk_browser.py` — Python + Playwright real-Chromium walking regression for the webview; needs `uv`/Python, which this machine may not have.

## Subdirectories

- `lib/` — shared image → grid helpers (see lib/CONTEXT.md)

## Notes for agents

- `node scripts/sync-core.mjs --check` is safe; without `--check` it rewrites generated files across plugins.
- Prefer the bulk pipeline (`sprite-import` skill); `sprites.generated.js` must never be hand-edited.
