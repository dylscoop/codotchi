# pycharm/src/main/kotlin/com/codotchi/engine/

Kotlin port of the shared game engine (`packages/core/src/gameEngine.ts`), the one tolerated duplicate of core logic, because the JVM plugin cannot run the TypeScript engine. Pure Kotlin: no IntelliJ types.

## Files

- `GameEngine.kt` — all state transitions → `createPet`, `tick`, `feedMeal`, `startSnack`/`consumeSnack`, `play`, `pat`, `sleep`/`wake`, `clean`, `giveMedicine`, `scold`/`praise`, `applyOfflineDecay`, social (`playWithFriend`, `acceptProposal`, `hatchHeir`) → called by `CodotchiPlugin`.
- `Constants.kt` — tick timing, stage durations, stat thresholds and other tuning constants, ported 1:1 from the TS engine; the `GameConfig` defaults live here too.
- `PetState.kt` — `PetState` data class (camelCase fields = webview JSON protocol) plus `CompanionPet`, `FriendPet`, `FriendVisit`, `HeirEgg`, `Proposal`, `DailyChallenges`, `TrainerProgress`.
- `Progression.kt` — XP amounts and caps, levels (`xpToNextLevel`, `levelProgress`), achievements, boss unlock rules, `SCHEMA_VERSION` for save migrations.
- `Items.kt` — item inventory: `ITEM_CATALOG`, limits, `itemById`, minigame/achievement item rewards. Item ids are saved: never rename one.
- `Companion.kt` — companion animals (Stu's cat): decay, linked mood, `tickCompanion`, `petCompanion`.

## Notes for agents

- Edit `packages/core/src/gameEngine.ts` first, then mirror the change here (ide-parity and shared-base skills). Never change game rules only in Kotlin.
- `vscode/src/gameEngine.ts` is generated from packages/core by `scripts/sync-core.mjs`; comments here that say "ported from vscode/src/gameEngine.ts" mean the core source.
- Several `vscode/tests/unit/*.test.ts` files read these `.kt` files as text and regex-match constants and tables (e.g. `Achievement(...)` rows); keep names, values and call shapes aligned or they fail.
- Kotlin tests for this package live in `pycharm/src/test/kotlin/com/codotchi/` (e.g. `GameEngineTest`, `ProgressionTest`, `SocialTest`).
