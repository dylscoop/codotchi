# sprites/

Source images for the bulk sprite import. `scripts/import_sprites_bulk.js` turns each species folder into grids in `vscode/media/sprites.generated.js`, which every host loads.

## Subdirectories

- `cat/` — black cat: `baby`, `child`, `teen`, `adult`, `senior_lying` PNGs plus `sprite.json` (passcode `blackcat`, in rotation, lying senior pose).
- `dog/` — Shiba dog: five stage PNGs (`baby` to `senior`) plus `sprite.json`.
- `dragon/` — dragon: five stage PNGs plus `sprite.json`.
- `kangaroo/` — kangaroo: five stage PNGs plus `sprite.json`.

## Notes for agents

- Each `sprite.json` sets palette, background removal, crop, flips, per-stage scale/legs/rest row, rotation and passcode; field reference in `developer_notes/SPRITE_IMPORT.md`.
- After changing an image or `sprite.json`, rerun `node scripts/import_sprites_bulk.js`; CI fails on `--check` drift and `scripts/validate_sprites.js`.
- Never hand-edit `vscode/media/sprites.generated.js`. Follow the `sprite-import` skill; check results in Sprite Preview (dev mode).
- Root images such as `dog_adult_1x.png` are store listing art, not import sources.
