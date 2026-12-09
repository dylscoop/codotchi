# developer_notes/sprites/

Per-species sprite design sheets (colour legend, iconic cues, per-stage ASCII sketches). Overall sprite reference is `../SPRITES.md`.

## Files

- `cat.md` — hand-drawn 48 × 32 cat design. Stale: the cat is now imported from `sprites/cat/`.
- `dog.md` — Shiba dog sheet; source art and stage files in the bulk pipeline (`sprites/dog/`), v2.6.0.
- `dragon.md` — hand-drawn 32 × 48 floating serpentine dragon. Stale: the dragon is now imported from `sprites/dragon/`.
- `horse.md` — 48 × 32 horse redesign (v1.11.0). Horse currently has no grid and draws as classic; reference only.
- `kangaroo.md` — 48 × 32 hand-drawn kangaroo plus notes on the imported `sprites/kangaroo/` art.
- `monkey.md` — approved monkey sketches per stage and required renderer changes. Monkey currently draws as classic; reference only.
- `rat.md` — 48 × 32 rat design (v1.10.0). Rat has no live grid; reference only.
- `rooster.md` — 32 × 48 side-facing rooster design. Rooster has no live grid; reference only.
- `tiger.md` — 48 × 32 tiger design. Tiger has no live grid; reference only.

## Notes for agents

- Zodiac animals without art (rat, ox, tiger, rabbit, horse, monkey, rooster, pig) render as the classic pet; their old grids sit in `vscode/media/archived_sprites/`.
- Designing a sprite: follow the `sprite-sketching` then `sprite-drawing` skills. Importing images: `sprite-import` skill and `../SPRITE_IMPORT.md`.
