# claude-codotchi/tests/unit/

Unit `node:test` suites for the plugin scripts and compiled engine.

## Files

- `asciiArt.test.mjs` — tests `dist/asciiArt.js` tokens-per-message speech and `hourlyRate` cost wording; mirrors OpenCode `asciiArt.test.ts`.
- `emoji.test.mjs` — tests `scripts/emoji.mjs` `pickPetEmoji` mapping and `renderMovingEmojiLine` bounce.
- `saveProtection.test.mjs` — `saveStateFile()` writes IDE state atomically and never rolls back; mirrors vscode/pycharm save-protection tests.
- `state.test.mjs` — `scripts/state.mjs` usage scan `messageCount`, using a fake HOME transcript tree.

## Notes for agents

- Imports from `dist/` (the shipped artifact), so run `npm run build` first.
