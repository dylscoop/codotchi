# pycharm/src/test/kotlin/com/codotchi/

JUnit 5 unit tests for the PyCharm plugin; most mirror a `vscode/tests/unit/*.test.ts` file so both IDEs stay in step.

## Files

- `GameEngineTest.kt` — broad engine tests (snack cap BUGFIX-113, pause/resume and more) against `src/main/kotlin/com/codotchi/engine/GameEngine.kt`.
- `ProgressionTest.kt` — XP, levels, achievements and dailies; mirrors progression.test.ts.
- `SocialTest.kt` — friend visits, friendship, gifts, marriage, heir egg; passes a fixed `rand` instead of stubbing Math.random.
- `CompanionTest.kt` — Stu's cat companion rules in `src/main/kotlin/com/codotchi/engine/Companion.kt`.
- `FoodBalanceTest.kt` — meal and snack caps per character (normal vs Stu).
- `DailyAgeBumpTest.kt` — first tick on a new local day bumps `dayTimer`.
- `DeathlessTest.kt` — deathless mode and its leaderboard ineligibility.
- `LiveProgressTest.kt` — "push live progress" payloads for eligible pets.
- `IntegrityTest.kt` — seal and HMAC signatures checked against shared vector `packages/core/fixtures/integrity-vector.json`.
- `PersistenceIntegrityTest.kt` — `CodotchiPersistence` seals and verifies the codotchi.xml copy (state.json path skipped without an IDE).
- `SaveProtectionTest.kt` — atomic state.json writes, stale-overwrite refusal, backup recovery.
- `BrowserPanelHtmlTest.kt` — loads `/webview/*.js` from the classpath to check the JCEF HTML inlines every script (blank-sprite regressions).
- `PluginStateBroadcastTest.kt` — guards against broadcasting state before the JCEF page has loaded.
- `GitHubAuthTest.kt` — `isGithubAuthFailure` plus source guards over CodotchiPlugin.kt (BUG-S08).
- `PhoneLinkTest.kt` — sync-gist publishing (own file only, find/create, failures) and the 2-minute throttle; mirrors phoneLink.test.ts.
- `PhoneSyncTest.kt` — Sync: `decideSync` (all outcomes, playedAt fallback), `parseSyncEntry` playedAt, `playedAt` in PyCharm's entry, `syncResultText` wording, auto-sync wording and `autoSyncDue`, `readPhoneEntry`, `syncLabelFor`.
- `CopilotQuotaTest.kt` — quota parsing, cache and device-flow state machine via fake `RawHttp`; no network.
- `ClaudeUsageScannerTest.kt` — transcript scanning: day boundary, dedupe, subagents, hourly cost.
- `CriticalStatNotifierTest.kt` — when critical-stat OS notifications fire and repeat.
- `AttentionNotificationTest.kt` — attention-call event mapping and dismissal.
- `StatusBarTextTest.kt` — status widget text and tooltip formatting.
- `StageHeightTest.kt` — stage-height preset to pixel mapping.
- `TokenCostBubbleTest.kt` — token-cost `showBubble` payload.

## Notes for agents

- Run from `pycharm/`: `JAVA_HOME=C:\Users\DylanSiow-Lee\.jdks\jdk-21.0.13+9 ./gradlew unitTest --no-configuration-cache`. Do not use `./gradlew test` (IntelliJ sandbox path, fails on Windows JBR locks).
- `unitTest` copies `CodotchiPlugin.kt` into test resources at `source/` for source-guard tests, and puts the copied `webview/` resources on the classpath.
- No IntelliJ application runs here: test only pure Kotlin, or code whose IDE calls are best-effort.
- When adding a test, add the matching `vscode/tests/unit` test too (ide-parity skill).
