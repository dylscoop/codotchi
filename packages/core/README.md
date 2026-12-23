# packages/core

The only place to edit the TypeScript code shared by the codotchi plugins.

The `TARGETS` table in `scripts/sync-core.mjs` says which plugin gets which
file. The main ones:

| File | Copied into |
|------|-------------|
| `src/gameEngine.ts` | `vscode/src/`, `opencode-codotchi/src/`, `claude-codotchi/src/`, `claude-desktop-codotchi/src/`, `mobile/src/` |
| `src/asciiArt.ts` | `opencode-codotchi/src/`, `claude-codotchi/src/`, `claude-desktop-codotchi/src/` |
| `src/integrity.ts`, `src/hmac.ts` | `vscode/src/`, `opencode-codotchi/src/`, `claude-codotchi/src/`, `claude-desktop-codotchi/src/`, `mobile/src/` |
| `src/leaderboardClient.ts` | `vscode/src/`, `mobile/src/` |
| `src/integrityFlags.ts` | `vscode/src/`, `opencode-codotchi/src/`, `claude-desktop-codotchi/src/`, `mobile/src/` |
| `src/commandRouter.ts`, `src/stateView.ts`, `src/stageHeight.ts` | `vscode/src/`, `mobile/src/` |
| `src/afterlife.ts`, `cravingItem.ts`, `giftItem.ts`, `customCharacters.ts` | `vscode/src/`, `mobile/src/` |
| `src/attentionNotification.ts` | `vscode/src/` |
| `src/safeStateFile.ts` | `vscode/src/`, `opencode-codotchi/src/` (Node-only) |

Browser-safe: everything except `integrity.ts` (Node `crypto`) and
`safeStateFile.ts` (`fs`). See the `shared-base` skill.

`node scripts/sync-core.mjs` (from the repo root) writes the copies. Each
plugin's `build` / `compile` / `test` script runs it first, so a normal build
always picks up core changes. The copies are committed, and each starts with a
"GENERATED — do not edit" header.

`node scripts/sync-core.mjs --check` fails if any copy differs from core. CI
runs it on every push.

Plugin-specific behaviour lives behind config or options, not in forks:

- `GameConfig.immortal` / `LOCAL_PET_GAME_CONFIG`: the Claude Code pet can't die.
- `MOBILE_GAME_CONFIG`: the mobile app's preset. `buildGameConfig(settings)` turns
  host settings into a `GameConfig`, and `catchUp(state, savedAtMs)` applies the
  offline decay every host runs on load. `isDevModeActive(enabled, passcode)`
  is the one developer-mode check.
- `projectOffline(state, seconds)` / `catchUpOffline(state, savedAtMs, now)`:
  the phone's offline rule (half the idle rate, floor 20, no ageing: a closed
  app is deep idle). `addPhoneSleepDay(state)` adds the day the phone gives
  for going to sleep, at most once per `phoneSleepDayCooldownMs(state)`.
  `offlineTimesToReach(state, level)` says when each stat will reach a level
  under that rule, for the phone's notifications, and `wantNotification` /
  `lowStatNotification` / `checkInNotification` give their text.
- `phoneLink.ts` (VS Code and mobile): linking IDE pets with the phone through
  one secret gist. `buildSyncEntry` / `parseSyncEntry`, `publishSyncEntry`
  (an IDE writes only its own file), `readSyncEntries` (the phone, GET only)
  and the GitHub device flow (`requestDeviceCode` / `pollDeviceToken`).
  Sync: entries carry `playedAt`, and `decideSync` keeps the copy played with
  last (`isSameSyncPet`, `syncResultText`). Auto-sync
  runs Sync quietly on each host (`SYNC_PULL_INTERVAL_MS`, `SYNC_PULL_MIN_GAP_MS`,
  `autoSyncDue`, `syncAutoText`, `syncAutoAskText`).
  PyCharm's ports are `PhoneLink.kt` and `PhoneSync.kt`.
- `buildContextualSpeech(..., { costStyle: "hourlyRate" })`: Claude Code's
  cost wording (🟢/🟡/🔴 lights and a `$X/hr` suffix). OpenCode uses the default
  `"lastHour"` wording.

The PyCharm engine is Kotlin (`pycharm/src/main/kotlin/com/codotchi/engine/`)
and is kept in parity by hand. See the `ide-parity` skill.
