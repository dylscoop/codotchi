# vscode/tests/unit/

Node `node:test` unit tests for the VS Code extension, the shared core copies in `vscode/src/` and the webview JS in `vscode/media/`. Media tests load the JS in a `vm` sandbox or grep source, since PyCharm ships the same files.

## Files

- `gameEngine.test.ts` — core engine: stats, ticks, stages, actions.
- `progression.test.ts` — XP curve, levels, caps, dailies.
- `dailyAgeBump.test.ts` — first tick of a new day bumps age.
- `deathless.test.ts` — deathless mode and Afterlife (bury/cremate).
- `social.test.ts` — friend visits, gifts, marriage, heir egg.
- `companion.test.ts` — Stu's companion cat.
- `customCharacterText.test.ts` — custom-character cravings, gifts, status text.
- `commandRouter.test.ts` — core `routeCommand` and `buildStateUpdate`.
- `attentionNotification.test.ts` — when attention toasts dismiss.
- `integrity.test.ts` — state seal, submission signature, shared fixture vector.
- `liveProgress.test.ts` — "Push live progress" eligibility in both IDEs.
- `safeStateFile.test.ts` — atomic writes, backups, stale-overwrite refusal.
- `tickLease.test.ts` — multi-window tick lease.
- `petHosts.test.ts` — sidebar/editor-tab host set and its contributions.
- `statusBarText.test.ts` — status bar text, incl. PyCharm widget guards.
- `stageHeight.test.ts` — `stageHeightPx` presets.
- `criticalStatNotifier.test.ts` — OS notifications for critical stats.
- `tokenCostBubble.test.ts` — token-cost bubble message.
- `claudeUsage.test.ts` — Claude Code transcript usage scanner.
- `copilotQuota.test.ts` — Copilot quota response parsing.
- `githubAuth.test.ts` — leaderboard GitHub user lookup / re-auth.
- `whimSpeech.test.ts` — source guards for whim speech across four hosts.
- `spriteData.test.ts` — sprite grid data in `vscode/media`.
- `spriteImportBulk.test.ts` — `scripts/import_sprites_bulk.js` + `scripts/lib/spriteImport.js`.
- `webviewAnimations.test.ts` — `sidebar.js` reactions, hatching egg.
- `minigameArt.test.ts` — `media/minigameArt.js`.
- `bossArt.test.ts` — `media/bossArt.js` rules and art.
- `backgroundArt.test.ts` — `media/backgroundArt.js`.
- `touchUi.test.ts` — `media/touchUi.js` (the phone's touch layer): rub, swipe, tap and poke maths, the need bubble, and the `sidebar.js` hooks it calls.

## Notes for agents

- Run from `vscode/`: `npm test` (runs `sync-core.mjs` first, compiles with `tsconfig.test.json` to `out-test/`, then `node --test` on an explicit list).
- A new test file is not run until its `out-test/tests/unit/<name>.test.js` path is added to the `test` script in `vscode/package.json`.
- Tests import `../../src/*`; for generated core files that is the synced copy, so fix logic in `packages/core/src/`.
