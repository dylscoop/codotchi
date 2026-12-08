# pycharm/src/main/kotlin/com/codotchi/

IntelliJ-facing side of the plugin: the app service that owns pet state, the JCEF webview host, IDE listeners, settings, notifications and leaderboard/quota integrations. Game rules live in `engine/`.

## Files

- `CodotchiPlugin.kt` — app service and hub (~1900 lines): tick scheduler, `handleCommand` (mirrors VS Code sidebarProvider switch), `broadcastState`, file/VFS and git-commit watchers, leaderboard sign-in. Guard state with `stateLock`.
- `CodotchiBrowserPanel.kt` — JCEF host for the shared webview → `buildHtml` inlines `/webview/sidebar.html`, CSS, scripts and an `acquireVsCodeApi` shim → `postState`/`postMessage`. Forgetting to inline a new script blanks sprites.
- `CodotchiPersistence.kt` — app-level `PersistentStateComponent` (`codotchi.xml`) plus per-IDE `state.json` with seal, atomic writes and backup; `HighScore` data class.
- `CodotchiSettings.kt` — display/behaviour preferences persisted in `codotchi_settings.xml` (font, colour, notifications, AI mode, dev mode).
- `CodotchiConfigurable.kt` — Settings > Tools > Codotchi page editing `CodotchiSettings`; applies via `CodotchiPlugin.reloadWebview`.
- `CodotchiToolWindow.kt` — `ToolWindowFactory` creating the browser panel, registering it with the plugin, adding a settings gear.
- `CodotchiStartupActivity.kt` — `ProjectActivity` that initialises `CodotchiPlugin` once on first project open.
- `CodotchiEventsManager.kt` — document-save listener → code-activity happiness boost; external saves are caught by the VFS listener in CodotchiPlugin.
- `CodotchiTabSwitchListener.kt` — editor tab changes reset the idle timer, honouring settings.
- `CodotchiStatusWidget.kt` / `CodotchiStatusWidgetFactory.kt` — status-bar pet summary widget and its factory; updated from `broadcastState`.
- `StatusBarText.kt` — pure status widget text/tooltip formatting (`formatStatusWidget`); mirrors vscode/src/statusBarText.ts.
- `CodotchiRefreshAction.kt` — tool-window title action reloading state from disk when the file watcher misses a write.
- `OpenSpritePreviewAction.kt` / `SpritePreviewBrowserPanel.kt` — dev-mode-only action and JCEF dialog showing `sprite_preview.html`.
- `Integrity.kt` — leaderboard seal and HMAC signatures; mirrors packages/core/src/integrity.ts; key comes from `generated/LeaderboardKey.kt`.
- `LeaderboardSubmitter.kt` — builds leaderboard score/withdrawal issue bodies and live-entry JSON; `ViewLeaderboardAction`.
- `GitHubAuth.kt` — classifies 401/403 GitHub responses as dead token vs rate limit; mirrors vscode/src/githubAuth.ts.
- `CopilotQuota.kt` — Copilot premium-quota fetch via GitHub device flow; `RawHttp` network seam, cache, token store.
- `CopilotQuotaSignIn.kt` — Tools menu sign-in/sign-out actions running the Copilot device flow.
- `PhoneLink.kt` — pure sync-gist publish (`publishSyncEntry`, `buildSyncEntryJson` with optional `playedAt`) and `PhoneLinkThrottle`; mirrors packages/core/src/phoneLink.ts.
- `PhoneSync.kt` — pure Sync logic: `readPhoneEntry` (reads `codotchi-phone.json`), `parseSyncEntry`, `decideSync` (the copy played with last wins; a leaderboard pet's take asks first and withdraws it from the leaderboard) and `syncResultText` (wording copied from phoneLink.ts); auto-sync's `autoSyncDue`, `syncAutoText`, `syncAutoAskText` and the `SYNC_PULL_*` constants.
- `PhoneLinkService.kt` — the phone link setting at work: device-flow sign-in (gist scope, token in PasswordSafe), publishes after each save and on focus loss; stores `playedAt` (set by `CodotchiPlugin.handleCommand` on any command that changes the pet); `sync()` runs the webview's `sync_link` ("Sync with phone", shown via `syncLabel` in postState): take the phone's copy (confirmed once, backup `<state file>.before-phone-sync`, offline decay from the phone's savedAt, kept deathless) or send PyCharm's, then a notification. **Auto-sync** (`CodotchiSettings.phoneLinkAutoSync`, default on): `startAutoSync` (end of `CodotchiPlugin.initialize`) runs once and then every 2 min while the app is active, and `autoSync` runs on `applicationActivated`; it's quiet, acts only on take, and the first take asks with a notification action.
- `ClaudeUsageScanner.kt` — sums today's Claude Code token cost from `~/.claude/projects`; keep in sync with vscode/src/claudeUsage.ts and claude-codotchi state.mjs.
- `TokenCostBubble.kt` — builds the `showBubble` usage payload for the token-cost report.
- `CriticalStatNotifier.kt` — OS desktop notifications when stats hit critical, via PowerShell/osascript/notify-send.
- `AttentionNotification.kt` — decides when an attention-call balloon should close itself.
- `Afterlife.kt` — local list of cremated pets in PropertiesComponent; mirrors vscode/src/afterlife.ts.
- `CustomCharacters.kt` — registry of unlockable custom characters (`CUSTOM_CHARACTERS`, passcode lookup, pools).
- `CravingItem.kt` / `GiftItem.kt` — memoised random craving snack / gift for custom characters so all surfaces name the same item.
- `StageHeight.kt` — stage-height preset to canvas pixels; mirrors vscode/src/stageHeight.ts.

## Subdirectories

- `engine/` — Kotlin port of the core game engine (see engine/CONTEXT.md)
- `generated/` — gitignored; `LeaderboardKey.kt` written by the `generateLeaderboardKey` Gradle task before `compileKotlin`. Never edit or commit.

## Notes for agents

- Most files here mirror a `vscode/src/*.ts` file; change both (ide-parity). Logic that can be shared belongs in packages/core or vscode/media (shared-base).
- Register new actions, services and listeners in `src/main/resources/META-INF/plugin.xml`.
- `CustomCharacters.kt` header step 5 names `vscode/src/gameEngine.ts`, which is generated: edit `packages/core/src/gameEngine.ts` instead.
