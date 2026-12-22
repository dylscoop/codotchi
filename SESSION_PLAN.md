# Session plan: old-age death only after a sick day (2.41.0)

Worktree: `C:\personal_repos\codotchi-spare`, branch `codotchi-spare` (off `main`)
PR: https://github.com/dylscoop/codotchi/pull/8210 (opened from dylscoop)
This file is a local handoff note. Do not commit it.

## Goal
1. A senior can die of old age **only** if it was sick at some point on the previous game day. Any cause counts (the old-age roll, poop, snacks), even if medicine cured it.
2. With perfect care, a pet survives from year 1 to year 2 (day 365 to day 730) **50%** of the time.

## Design (implemented)
- Old-age sickness is **unchanged**: `3 × computeOldAgeDeathChance` per day boundary.
- The death roll happens only when `wasSickToday` is true. Its chance is `min(1, OLD_AGE_SICK_DAY_DEATH_MULTIPLIER × base)`, with the multiplier **K = 10** (50.2%; 10.07 would give exactly 50%).
- New saved field `wasSickToday: boolean`:
  - **Set by:** a tick while sick, snack sickness, and the medicine cure.
  - **At a day boundary**, after the death roll and then the sickness roll, the flag restarts from the pet's current `sick` value.
  - **Idle day boundaries** skip the rolls but still restart the flag.
  - **Old saves** default it to `sick`.
- `immortal` skips the rolls. Deathless pets still roll.

## Numbers (old-age sickness only)

**Survival from day 365 to day 730**

| riskScore | 0 | 0.25 | 0.5 | 0.75 | 1 |
|---|---|---|---|---|---|
| Survives day 365 → 730 | 50.2% | 23.7% | 8.4% | 2.2% | 0.44% |
| Median death day | 730 | 634 | 568 | 520 | 485 |

Survival to day 1095 with perfect care is 0.71%.

**Old-age sickness chance per day (best / mid / worst)**

| Day | Sickness chance |
|---|---|
| 365 | 0.3% / 1.65% / 3% |
| 730 | 3.98% / 6.86% / 9.75% |
| 1825 | 15% / 22.5% / 30% |

**Death chance after a sick day (best / mid / worst)**

| Day | Death chance |
|---|---|
| 365 | 1% / 5.5% / 10% |
| 730 | 13.3% / 22.9% / 32.5% |
| 1825 | 50% / 75% / 100% |

## Files changed
- `packages/core/src/gameEngine.ts`:
  - the constant and the `PetState` field
  - `createPet`, tick `afterDecay`, the day-boundary block, `consumeSnack`, `giveMedicine`
  - `rollOldAgeDeath` (gate and ×K); `computeOldAgeDeathChance` is now exported
  - save and load

  Synced to every host with `node scripts/sync-core.mjs`.
- PyCharm:
  - `engine/Constants.kt`, `engine/PetState.kt`, `engine/GameEngine.kt`
  - `CodotchiPersistence.kt`
- Tests:
  - `vscode/tests/unit/gameEngine.test.ts` (rewritten `rollOldAgeDeath` block, new `wasSickToday` block)
  - `deathless.test.ts`, `webviewAnimations.test.ts`
  - `claude-desktop-codotchi/tests/tools.test.mjs`
  - `DeathlessTest.kt`, new `OldAgeSickGateTest.kt`
- Docs: `developer_notes/DEV_NOTES.md` (old-age section), `developer_notes/vscode/FEATURES.md`.
- `claude-codotchi/dist` was rebuilt.
- All platforms were bumped to **2.41.0**.

## Commits
- `3fada181` feat(core): sick-day gate, K=10
- `78cef65f` docs
- `900fd943` build(claude-codotchi): dist
- `a721092c` chore: bump to 2.41.0

## Test status (all green)
- vscode: 1115
- PyCharm: 353 (checked before the version bump, not rerun after)
- claude-codotchi: 141
- claude-desktop: 16

## Remaining
- [x] Built the 2.41.0 vsix and PyCharm zip (OpenCode zip not built yet).
  - PyCharm (from `pycharm/`):

    ```
    JAVA_HOME='C:\Users\DylanSiow-Lee\.jdks\jdk-21.0.13+9' ./gradlew buildPlugin --no-configuration-cache
    ```

    → `pycharm/build/distributions/pycharm-codotchi-2.41.0.zip`
  - VS Code `.vsix` → `vscode/codotchi-2.41.0.vsix`
  - OpenCode zip: bundle with `npx -p bun`.
- [ ] Smoke test in **VSCodium**, never VS Code. Use dev aging to check:
  - a healthy senior survives day boundaries
  - make it sick with snacks, cure it, and confirm the next boundary can roll death
- [x] PyCharm tests rerun after the version bump: green.
- [ ] At publish only, write the release notes. Public text is one line: "Old-age death has been adjusted for a lower chance to die." Numbers stay in DEV_NOTES and VERSIONS only:
  - the 2.41.0 section in `VERSIONS.md`
  - `plugin.xml` change-notes
  - the README "development version" notices
  - the CHANGELOG
- [ ] Merge order with `feat/mobile-spike`: whichever branch merges second reruns `node scripts/sync-core.mjs` and checks that `projectOffline` and the mobile code handle `wasSickToday`.
- [ ] Reinstall the claude-codotchi plugin globally (install-claude-codotchi skill) only after this merges.

## Toolchain notes
- Python: `py -3`.
- claude-codotchi tests: `CODOTCHI_NO_RANK=1 npm test`.
- Open PRs from the `dylscoop` account. Never push to `main`.
