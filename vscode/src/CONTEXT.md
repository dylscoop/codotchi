# vscode/src/

TypeScript source of the VS Code extension: a thin host adapter around the shared core. Files marked GENERATED are copies written by `scripts/sync-core.mjs`; edit them in `packages/core/src/`.

## Files

- `extension.ts` — activation entry point (`activate`/`deactivate`): loads state, offline decay, registers sidebar, status bar, events, commands, tick timer.
- `sidebarProvider.ts` — `SidebarProvider` webview host: fills `media/sidebar.html`, routes messages via `routeCommand`, broadcasts `buildStateUpdate`, leaderboard calls.
- `persistence.ts` — save/load `PetState` in globalState plus per-IDE `state.json` (shared or per-workspace), high score, trainer, writer stamp.
- `events.ts` — `EventsManager`: file saves and git commits (watches `.git/COMMIT_EDITMSG`) become code-activity rewards.
- `statusBar.ts` — `StatusBarManager`: VS Code status bar item; text comes from `statusBarText.ts`.
- `statusBarText.ts` — pure `formatStatusBar` (mood emoji, name, stage, ⚠ attention tooltip); no vscode import, unit-tested.
- `petHosts.ts` — `PetHostSet`: every webview showing the pet (sidebar and editor tab); broadcasts to all.
- `tickLease.ts` — `anotherWindowOwnsTick`: stops two windows ticking the same pet in AI mode.
- `criticalStatNotifier.ts` — OS desktop notifications for critical stats; pure `evaluateCriticalStats` / `osNotificationCommand`.
- `claudeUsage.ts` — scans `~/.claude/projects` transcripts for today's token cost; keep in sync with claude-codotchi `state.mjs` and PyCharm scanner.
- `copilotQuota.ts` — Copilot Chat quota via GitHub sign-in and an undocumented endpoint; cached, never throws.
- `githubAuth.ts` — `resolveGithubUser` for the leaderboard; treats 401/403 as expired session and re-prompts interactively.
- `phoneLinkPublisher.ts` — `PhoneLinkPublisher`: when `codotchi.phoneLink.enabled` is on, writes the pet to the secret sync gist for the phone app (throttled to every 2 min plus a trailing write, and a flush on focus loss). Each entry carries `playedAt` (globalState `phoneLinkPlayedAt`, set by webview actions). A failure never touches the save.
- `phoneSync.ts` — the **Sync with phone** button: `checkPhoneSync` reads only the phone's gist file and runs core `decideSync` (leaderboard pets never take the phone's copy); `extension.ts syncWithPhone` takes the phone's copy (confirm once, `.before-phone-sync` backup, offline decay) or publishes its own. `syncWithPhone(true)` is **auto-sync** (`codotchi.phoneLink.autoSync`, default on): at start-up, on window focus (core `SYNC_PULL_MIN_GAP_MS`) and every `SYNC_PULL_INTERVAL_MS` while focused; quiet, acts only on `take`, and the first take asks with a non-modal prompt (once per phone copy).
- `phoneLink.ts` — GENERATED from core: sync gist client and GitHub device flow; edit `packages/core/src/`.
- `tokenCostBubble.ts` — `tokenCostBubbleMessage`: the "Today's Token Cost" `showBubble` webview message.
- `stageHeight.ts` — GENERATED from `packages/core/src/stageHeight.ts`: `STAGE_HEIGHT_PX` / `stageHeightPx`, stage-height setting → canvas pixels.
- `spritePreviewPanel.ts` — dev-mode `SpritePreviewPanel` showing `media/sprite_preview.html`.
- `gameEngine.ts` — GENERATED from core: all pet rules (`createPet`, `tick`, actions, `PetState`); edit `packages/core/src/`.
- `commandRouter.ts` — GENERATED from core: `routeCommand`, webview command → engine call; edit `packages/core/src/`.
- `stateView.ts` — GENERATED from core: `buildStateUpdate` / `buildNoGameUpdate`, `HostFeatures`; edit `packages/core/src/`.
- `integrity.ts` — GENERATED from core: state seal and HMAC-signed leaderboard submissions; edit `packages/core/src/`.
- `integrityFlags.ts` — GENERATED from core: crypto-free `leaderboardBlockedReasonFor`; edit `packages/core/src/`.
- `safeStateFile.ts` — GENERATED from core: atomic `state.json` writes and backups; edit `packages/core/src/`.
- `afterlife.ts` — GENERATED from core: cremated-pet Afterlife list helpers; edit `packages/core/src/`.
- `cravingItem.ts` — GENERATED from core: memoised custom-character snack craving; edit `packages/core/src/`.
- `giftItem.ts` — GENERATED from core: memoised custom-character gift pick; edit `packages/core/src/`.
- `customCharacters.ts` — GENERATED from core: custom-character registry and lookups; edit `packages/core/src/`.
- `attentionNotification.ts` — GENERATED from core: when attention toasts dismiss; edit `packages/core/src/`.
- `leaderboardKey.ts` — GENERATED and gitignored: `LEADERBOARD_KEY` from env or `.leaderboard-key`; never commit or edit.

## Notes for agents

- Rule of thumb: a file whose first line is `// GENERATED from packages/core` is overwritten by every compile/test; your edits there are lost.
- Keep host files thin; game rules, message shapes and routing go in `packages/core/src/` (see `.claude/skills/shared-base/SKILL.md`), then mirror Kotlin changes per the `ide-parity` skill.
- Compiled to `../out/` by `npm run compile` from `vscode/`.
