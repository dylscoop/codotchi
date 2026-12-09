# claude-codotchi/tests/integration/

End-to-end `node:test` suites that spawn `scripts/action.mjs` / `scripts/statusline.mjs` as child processes against fake VS Code state files.

## Files

- `actionMerge.test.mjs` — `action.mjs status` shows the merged IDE pet's name, not the fallback local pet.
- `emojiMode.test.mjs` — `action.mjs emoji ...` sets config; statusline then renders one moving-emoji line.
- `idleReplay.test.mjs` — BUG-S02: statusline replay honours IDE `wasIdle`/`wasDeepIdle` flags.
- `liveRank.test.mjs` — `computeLiveRank()` matches `leaderboard/index.html` ranking rules (7-day live window).
- `sickAndNap.test.mjs` — BUG-S04: feed/snack/play refused while sick; wake refused during a break nap.
- `socialActions.test.mjs` — friend/gift/proposal social actions update the shared state file.
- `statuslineCalls.test.mjs` — active attention calls appear in every statusline display mode.
- `whimCalls.test.mjs` — play/pat/craving actions answer active whim calls.

## Notes for agents

- Requires `npm run build` first (scripts import `dist/`).
- Each file must also be listed in the `test` script in `claude-codotchi/package.json` to run.
