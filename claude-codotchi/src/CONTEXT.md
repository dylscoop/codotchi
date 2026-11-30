# claude-codotchi/src/

TypeScript sources compiled by `tsc` into `../dist/`. Every file here is a generated copy of `packages/core`.

## Files

- `gameEngine.ts` — GENERATED from `packages/core/src/gameEngine.ts` by `scripts/sync-core.mjs`; pet state, ticks and actions. Do not edit here.
- `asciiArt.ts` — GENERATED from `packages/core/src/asciiArt.ts`; ASCII sprites, speech bubbles, `buildContextualSpeech`. Do not edit here.

## Notes for agents

- Edit `packages/core/src/<file>`, then run `node scripts/sync-core.mjs` from the repo root (`npm run build` runs it as `prebuild`).
- `node scripts/sync-core.mjs --check` fails CI if a copy was hand-edited.
- Claude-Code-only behaviour goes in `../scripts/` or behind core options (e.g. `costStyle: "hourlyRate"`), never in these copies.
