# packages/core/tests/

Cross-host tests for core code that run against each plugin's compiled output.

## Files

- `rotationArt.test.mjs` — checks the sourced rotation-pet ASCII art from `src/asciiArt.ts` is returned verbatim by the built claude-codotchi and opencode-codotchi `getArt`.

## Notes for agents

- Run from the repo root: `npm run test:rotation` (builds claude-codotchi, runs opencode's node tests, then `node --test` this file).
- Imports `claude-codotchi/dist/` and `opencode-codotchi/out-test/`, so those must be built first.
