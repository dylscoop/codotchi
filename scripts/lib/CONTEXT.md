# scripts/lib/

Shared helpers for the sprite import scripts.

## Files

- `spriteImport.js` — zero-dependency image → sprite-grid helpers: PNG/.pixil decode, JPEG/WebP transcode via external tools, background removal, resample to the 192×128 cap, colour mapping, `DEFS` entry output → used by `import_sprite.js` and `import_sprites_bulk.js`.

## Notes for agents

- CommonJS; tested by `vscode/tests/unit/spriteImportBulk.test.ts`.
