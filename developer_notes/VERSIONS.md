# Version History

## v2.40.0 — current (unreleased)

- Began the 3.0 launch cleanup: IDE quick starts, shorter public docs, a
  dedicated Deathless mode section, removal of Boss Battle preview mentions,
  and refreshed adult sprite headers.
- Bumped all five platforms to 2.40.0. The launch screenshot, demos, and ASCII
  redistribution permission are still pending.

| Files | Launch behaviour |
|------|------------------|
| `vscode/media/sidebar.html`, `sidebar.js`, `vscode/src/sidebarProvider.ts`, `CodotchiBrowserPanel.kt`, `CodotchiPlugin.kt` | Default new hatches to Deathless; require an explicit Leaderboard mode choice; keep conversion of the current pet separate. |
| `vscode/package.json`, `CodotchiSettings.kt`, `CodotchiConfigurable.kt` | Add a user setting at the top of each IDE's configuration to preselect Leaderboard mode for future hatches. |
| `claude-desktop-codotchi/src/state.ts` | Mark pets created outside the IDE on first run Deathless; preserve the mode of imported IDE pets. |
| Shared webview, VS Code `sidebarProvider.ts`, JetBrains `CodotchiPlugin.kt` and `LeaderboardSubmitter.kt` | Remove the Deathless banner; switch the current pet immediately and offer retry if the leaderboard withdrawal request cannot be sent. |
| `.github/workflows/process-leaderboard*.yml`, `.github/scripts/leaderboard-withdrawn.mjs` | Remove the authenticated user's run from both lists and reject delayed submissions for withdrawn runs. |

## v2.39.2 — unreleased

### Stu hunger and Praise follow-up (BUGFIX-230)

The user explicitly requested keeping the existing branch and **2.39.2**.
This follow-up includes the deep-idle fix below; it does not replace or revert it.

| File | What changed |
|------|--------------|
| `packages/core/src/gameEngine.ts`, `pycharm/src/main/kotlin/com/codotchi/engine/Constants.kt`, `GameEngine.kt` | Stu base hunger +10 per meal / +2 per snack; every successful Praise resets consecutive snacks without refilling food. Normal hunger and all weight gains/limits unchanged. |
| Four generated `src/gameEngine.ts` copies and tracked `claude-codotchi/dist/gameEngine.*` | Shared-core parity and rebuilt runtime. |
| `vscode/src/customCharacters.ts`, `vscode/media/customCharacters.js`, `pycharm/src/main/kotlin/com/codotchi/CustomCharacters.kt` | Remove Stu's obsolete quarter hunger multiplier so exact engine gains apply in both IDEs. Other overrides untouched. |
| `vscode/tests/unit/gameEngine.test.ts`, `customCharacterText.test.ts`, `pycharm/src/test/kotlin/com/codotchi/FoodBalanceTest.kt`, CLI/Desktop integration tests | Exact hunger/clamps, successful Praise with no call/gift/unhappiness/break, snack sequences without medicine, no allowance refill, and unchanged sick refusal. |
| `README.md`, IDE/Desktop READMEs, both Claude guides, `vscode/CHANGELOG.md`, PyCharm `plugin.xml` change notes, `developer_notes/DEV_NOTES.md`, `developer_notes/vscode/FEATURES.md`, `developer_notes/BUGFIXES.md`, this file | Current tuning and reset behavior; BUGFIX-230. Keep version 2.39.2. |

```text
STU_MEAL_HUNGER_BOOST = 10
STU_SNACK_HUNGER_BOOST = 2
FEED_MEAL_HUNGER_BOOST = 15  // unchanged normal default
FEED_SNACK_HUNGER_BOOST = 5  // unchanged normal default
```

Stu's full allowance restores **130 hunger** before clamping (10 meals +15
snacks). Sickness prevention requires interrupting the streak before the next
snack reaches the threshold. Praise never cures sickness, refills food or
adds a new care XP reward when no call is answered. Sleep starvation behavior
is unchanged; no hunger-zero safety change was requested.

### Deep-idle protection (BUGFIX-229)

| File | What changed |
|------|--------------|
| `packages/core/src/gameEngine.ts`, `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | Unconditional deep-idle hunger/happiness/energy floor at min(previous stat, 20), including healthy pets. Regular idle, offline decay and health protection unchanged. |
| All four generated `src/gameEngine.ts` mirrors; `claude-codotchi/dist/gameEngine.*` | Synchronize canonical core and rebuild the tracked Claude runtime. |
| `vscode/tests/unit/gameEngine.test.ts`, `pycharm/src/test/kotlin/com/codotchi/GameEngineTest.kt` | Healthy overnight save/reload, independent low values, sickness, existing zero, regular-idle and active re-entry regressions. |
| All five package manifests, four lockfiles, Claude/Desktop manifests, Desktop `src/server.ts`, PyCharm `build.gradle.kts` and `plugin.xml` | Patch bump to 2.39.2, without dependency changes. |
| `developer_notes/DEV_NOTES.md`, `developer_notes/vscode/FEATURES.md`, `developer_notes/BUGFIXES.md`, `vscode/CHANGELOG.md`, this file | Document deep-idle-only unconditional protection and BUGFIX-229. |
| `README.md`, `opencode-codotchi/README.md`, `claude-desktop-codotchi/README.md`, `pycharm/README.md` | Update current build references and describe idle safety without changing food balance. |

`IDLE_STAT_FLOOR = 20` is unchanged. A value below 20 remains at its own value
in deep idle; no automatic stat restoration. No saved pet state is modified.
The existing ASCII redistribution-permission blocker still applies.

Validation including the Stu/Praise follow-up: **1,797 tests passed** (VS Code
1084, Kotlin 342, Claude Code 141, OpenCode Node 149 + plugin 60, Desktop 15,
cross-CLI 6). VS Code type-check
and shared-core sync passed. Regression tests failed on the previous shared
engine and pass with unconditional deep-idle protection. Full Markdown lint
retains historical errors; the 11 changed Markdown files have **145 baseline / 145
current, zero new**. No live IDE install, saved-state repair or publication.

All five local packages rebuilt with deep-idle protection and the Stu/Praise
follow-up; embedded versions, runtime bytes and shared IDE media verified:

- `vscode/codotchi-2.39.2.vsix`
- `pycharm/build/distributions/pycharm-codotchi-2.39.2.zip`
- `opencode-codotchi/opencode-codotchi-2.39.2.zip`
- `claude-codotchi/claude-codotchi-2.39.2.zip`
- `claude-desktop-codotchi/codotchi-desktop.mcpb` (manifest 2.39.2)
- `codotchi-2.39.2-all-platforms.zip` (3,239,533 bytes; 8 verified entries)

Combined bundle SHA-256:
`522000f766709c27fb360ca010e1be32b7ed4769d80d75c6d29da37aa7faf16d`.
Previous packages archived without overwriting existing archives. Installer
files remain gitignored/local only. No reinstall, push, merge, tag or release.
The user kept version 2.39.2: explicitly reinstall these packages to replace an
earlier 2.39.2 build; a version check alone cannot distinguish the follow-up.

## v2.39.1 — unreleased

### Food allowance and weight balance

| File | What changed |
|------|--------------|
| `packages/core/src/gameEngine.ts` | Persist meal usage beside snack usage; enforce meal caps even for legacy callers. Refill both only on full normal sleep at 100 energy, never break naps or early waking. Elapsed normal sleep can finish in tool-driven hosts. Normal games cost 5 weight; Stu alone retains the vigorous bonus. Respect exhausted food allowances when selecting cravings. |
| `vscode/src/gameEngine.ts`, `opencode-codotchi/src/gameEngine.ts`, `claude-codotchi/src/gameEngine.ts`, `claude-desktop-codotchi/src/gameEngine.ts` | Generated shared-core mirrors via `scripts/sync-core.mjs`. |
| `vscode/src/sidebarProvider.ts`, `vscode/src/extension.ts` | Use saved meal counts rather than refreshable host-local counters; reconcile floor counts conservatively. |
| `vscode/src/customCharacters.ts`, `vscode/media/customCharacters.js` | Stu meal weight 4 and snack cap 15; keep 10 meals, 2 snack weight and 5 base game loss. |
| `vscode/media/sidebar.js` | Seven-snack default badge; disable placement at three floor snacks and guard the click handler. |
| `pycharm/src/main/kotlin/com/codotchi/engine/Constants.kt`, `GameEngine.kt`, `PetState.kt` | Kotlin parity for tuning, persisted meal usage, full-sleep-only reset, normal elapsed-sleep recovery and Stu-only vigorous loss. |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPersistence.kt`, `CodotchiPlugin.kt`, `CustomCharacters.kt` | Serialize meal usage with the shared pet, stop resetting on refresh/sleep entry, enforce floor count and update Stu overrides. |
| `opencode-codotchi/src/index.ts` | Remove plugin-local meal counters and nap/reload resets without re-enabling IDE care actions. |
| `claude-codotchi/scripts/action.mjs` | Use persisted meal count instead of hard-coded zero; explain full-sleep refill on refusal. |
| `claude-desktop-codotchi/src/state.ts`, `src/tools.ts` | Read saved allowance on each tool call; meal/snack refusal messages; legacy counter is only a compatibility view. |
| `vscode/tests/unit/gameEngine.test.ts`, `customCharacterText.test.ts`, `tickLease.test.ts` | Integration coverage for limits, persistence, full/partial/nap/offline sleep, all games and food-versus-energy totals; update affected wiring assertions. |
| `pycharm/src/test/kotlin/com/codotchi/FoodBalanceTest.kt`, `GameEngineTest.kt` | Equivalent Kotlin integration and normal-game cost coverage. |
| `claude-codotchi/tests/integration/sickAndNap.test.mjs`, `claude-desktop-codotchi/tests/tools.test.mjs` | Exercise actual separate CLI invocations and repeated Desktop loads; verify no early-wake refill and elapsed normal-sleep completion. |
| All five package manifests and four plugin lockfiles, Claude plugin/ Desktop manifests, Desktop `src/server.ts`, PyCharm `build.gradle.kts` and `plugin.xml` | Patch bump to 2.39.1; align package-lock root metadata without dependency changes. |
| `claude-codotchi/dist/gameEngine.*` | Rebuilt tracked runtime/declarations/maps from canonical core. |
| `README.md`, `vscode/README.md`, `pycharm/README.md`, `opencode-codotchi/README.md`, `claude-desktop-codotchi/README.md`, `claude_user_guide.md` | Document new allowance, weight totals and full-sleep semantics; current local package references. |
| `vscode/CHANGELOG.md`, PyCharm `plugin.xml` change notes, `developer_notes/vscode/FEATURES.md`, `developer_notes/BUGFIXES.md`, this file | Public 2.39.1 notes and BUGFIX-228; no developer-only preview features added to public notes. |

Updated constants (TypeScript and Kotlin):

```text
FEED_MEAL_WEIGHT_GAIN = 5       // default; Stu 4
FEED_MEAL_MAX_PER_CYCLE = 3     // unchanged; Stu 10
FEED_SNACK_WEIGHT_GAIN = 3      // default; Stu 2 unchanged
SNACK_MAX_PER_CYCLE = 7         // Stu 15
MAX_FLOOR_SNACKS = 3           // unchanged, enforced independently of quota
PLAY_WEIGHT_LOSS = 5           // every normal game, win or lose
PLAY_WEIGHT_LOSS_BONUS = 3     // unchanged value, applies only to Stu's vigorous games
PLAY_ENERGY_COST = 25          // unchanged
```

Full food adds **36 weight** normally and **70 for Stu**; 100 energy burns
**20 / 32** through games (before passive loss, pooping and weight clamping).
Food allowances are not a sickness-rule exemption; consecutive snacks can still
make a pet sick. Existing ASCII redistribution permission blocker is unchanged.
No `architecture.html` exists in this repository; no unrelated HTML created.

Validation: **1,773 tests passed** (VS Code 1069, Kotlin 335, Claude Code 140,
OpenCode Node 149 + plugin 60, Desktop 14, cross-CLI 6). VS Code type-check and
shared-core sync checks passed. Full Markdown lint retains pre-existing errors;
the 10 changed Markdown files have **126 baseline / 126 current, zero new**.
No live IDE visual testing or publication claimed.

Local packages rebuilt and embedded versions/runtime bytes verified:

- `vscode/codotchi-2.39.1.vsix`
- `pycharm/build/distributions/pycharm-codotchi-2.39.1.zip`
- `opencode-codotchi/opencode-codotchi-2.39.1.zip`
- `claude-codotchi/claude-codotchi-2.39.1.zip`
- `claude-desktop-codotchi/codotchi-desktop.mcpb` (manifest 2.39.1)
- `codotchi-2.39.1-all-platforms.zip` (3,238,753 bytes; 8 verified entries)

Combined bundle SHA-256:
`526b82bc2195e2391f7efb4d14678381ebd47ba1c0f8360fa8ae484830b7a734`.
Previous installers archived without overwriting existing archives. Installer
files remain gitignored/local only. No plugin reinstall, push, tag or release.

## v2.39.0 — previous (unreleased, consolidated)

### Walking visibility correction (included in the single 2.39.0 build)

The user explicitly requested consolidating the initial implementation and all
walking corrections into **2.39.0**, not a separate patch release. Current
manifests, IDE change notes and all five rebuilt packages use 2.39.0.

| File | What changed |
|------|--------------|
| `vscode/media/sprites.js` | Explicit visible-leg rigs and small alternating diagonal steps; rigid torso contact dip capped at one displayed pixel, root-to-paw compensation in both draw paths and size-sensitive raster cache. Exact short velocity-ramp integration helper. No source artwork edits. |
| `vscode/media/sidebar.js` | Ordinary natural-walker floor wandering eases starts/braking/turns; distance and facing follow actual eased motion. Clear residual velocity outside free wandering; sleep/lying, scripted/target motion and bounds keep immediate handling. No gait when blocked. |
| `vscode/media/sprite_preview.html` | Drive the real distance-based gait instead of legacy numeric frames; honour stage-specific sizing and allocate space for full sprites. |
| `vscode/tests/unit/webviewAnimations.test.ts` | Explicit 2/3/4-limb maps, rounded pair timing, bounded body translation and planted-paw compensation; start/stop/reversal ramp integration, rendered torso preservation and source-floor guard. |
| `scripts/check_walk_browser.py` | Chromium integration: real sidebar loop, every preset/direction/speed, final-display body-dip/floor bounds, rounded pairs and Preview. Continuous normal-size start/walk/stop/restart gallery; synthetic state only. |
| `pycharm/src/main/resources/META-INF/plugin.xml` | 2.39.0 change notes describe restrained paired steps and tiny body weight shift. |
| `vscode/CHANGELOG.md`, PyCharm `<change-notes>` | Public changelogs omit unreleased friends/partner and boss previews, Sprite Preview/import tooling, and developer-mode settings/references. Released user-facing fixes remain; internal docs and feature gating are unchanged. |
| All plugin version manifests and Desktop `src/server.ts` | Single user-requested 2.39.0 across all five plugins; walking corrections included. CLI artwork/functionality unchanged. |
| `README.md`, IDE/CLI/Desktop READMEs, `vscode/CHANGELOG.md`, `developer_notes/vscode/FEATURES.md`, `developer_notes/BUGFIXES.md` | Current development filenames, body/paw compensation, easing scope, browser/Pillow instructions and BUGFIX-225/226/227. |

Rig visible-leg counts (baby/child/teen/adult/senior): dog **4/2/4/3/4**,
cat **3/4/2/3/3**, sheep **3/3/4/4/4**. Two-limb profiles move front/hind together;
three-/four-limb profiles alternate anatomical diagonal pairs at both speeds.
Missing limbs are never drawn. Each leg has its own root
and foot row, so already-raised feet are not treated as full-height legs.

Reach: `max(1, min(round(rows * 0.025), round(legLength * 0.18)))` source cells;
lift: `max(1, min(round(rows * 0.015), round(legLength * 0.12)))`.
Walk/trot swing is 50% of a cycle; stride distances, eight poses and speed
threshold are unchanged. Imported dog/cat travel is at most 3 cells, lift 2;
sheep use one cell. This replaces the rejected exaggerated four-beat walk.
This is not perfect world-space foot locking or a skeletal reconstruction.

Body contact dip: two dips/cycle, `round(min(1, shortestLeg * pixelsPerRow * 0.2) * contact * 0.8)` display pixels, where `contact = (1 + cos(4π * phase)) / 2`.
Short legs suppress it; raster shifts use whole source cells without exceeding
one displayed pixel. Leg roots follow the body; dip compensation tapers to zero
at the feet. This keeps vertical support height, not world-space horizontal
foot locking. Torso shape/colours and source images remain unchanged.

Ordinary floor wandering accelerates at `max(1, speed, abs(target)) / 0.18`
px/s², or brakes at the same numerator divided by `0.12`. Integration handles
the within-frame arrival at target velocity; phase uses the resulting distance.
Bounds and safety/scripted/target-driven states clear residual easing rather
than coasting. No extra head/tail motion or per-stride speed wobble is added.

Browser check (requires the compiled VS Code test engine and Playwright Chromium):

```text
uv run --with playwright --with pillow python scripts/check_walk_browser.py --output <directory>
```

Pass `--chromium <executable>` to use an existing local Chromium installation.
Browser screenshots exercise the shared IDE media, not live IDE application UIs.
Live PyCharm/VSCodium confirmation remains a separate user acceptance step.
The sourced-ASCII redistribution-permission blocker is unchanged; nothing is
published by this correction.

Validation: **1,727 tests passed** (VS Code 1035, Kotlin 327, Claude Code 138,
OpenCode Node 149, OpenCode plugin 60, Desktop 12, cross-CLI art 6). VS Code
type-check and core sync checks passed. Chromium passed **180** displayed-pixel
combinations (15 species/stages × 3 sizes × walk/trot × 2 directions), all eight
poses in each of five real-sidebar movement cases, sleep guards and Sprite
Preview activation, with zero browser errors. Contact sheets were inspected;
this is not a claim of live IDE acceptance. The simple body-weight revision
adds exact start/stop integration, rigid torso dip, compensated foot heights,
final-display body/floor bounds and a no-sleep-drift check. Rounded pair timing
and small travel/lift bounds are covered across all stages at both speeds.
Whole-repo Markdown lint still fails on existing/dependency issues.
The seven changed Markdown files add zero errors against baseline 117.
Follow-up public-changelog cleanup: removed developer-only release entries and
references from VS Code history and PyCharm change notes, leaving runtime
configuration and feature gating unchanged. Static scope/content checks pass;
both IDE installers were refreshed and their enclosed change notes checked.
The two changed Markdown files add zero errors against baseline 57. Gameplay
tests were not rerun for this notes-only follow-up; the 1,727-test result above
is from the unchanged feature code.
Short paired legs may produce just two final displayed poses
at the smallest preset; static motion still fails, but tests do not inflate
offsets to force four unique images. The browser harness saves a normal-size
both-direction continuous gallery at `paired-walk-motion.gif` for human review.
Screenshots were inspected at normal size; this still does not establish live
IDE visual acceptance. The gallery now includes eased start/walk/stop/restart
with the rigid ≤1-display-pixel contact dip and grounded supporting paws.

All five local packages use the consolidated 2.39.0 version:
`vscode/codotchi-2.39.0.vsix`,
`pycharm/build/distributions/pycharm-codotchi-2.39.0.zip`,
`opencode-codotchi/opencode-codotchi-2.39.0.zip`,
`claude-codotchi/claude-codotchi-2.39.0.zip`, and
`claude-desktop-codotchi/codotchi-desktop.mcpb`.
Both IDE archives contain byte-identical current renderer, sidebar and Preview
files. All three ASCII-containing packages retain their identical credit notice.
Earlier local builds were archived; artifacts remain gitignored and local.
No plugin was reinstalled during this correction; no push, PR, merge, tag or
release was performed. (The CLI plugins were previously reinstalled at 2.39.0.)

### Single all-platform bundle

`codotchi-2.39.0-all-platforms.zip` collects the VSIX, PyCharm ZIP, OpenCode ZIP,
Claude Code ZIP and version-named Desktop MCPB, plus `README.md`,
`ASCII_ART_CREDITS.md` and `SHA256SUMS.txt`. It is a local convenience bundle,
not an automatic installer or a published release. Each embedded installer must
be installed separately. Existing 2.39.0 installs require explicit replacement
and application restart; matching version strings do not prove the gait is new.

Verified combined archive: **3,236,738 bytes**, eight entries. All five embedded
versions are 2.39.0; each enclosed installer matches its source artifact byte for
byte, as do the renderer/sidebar/Preview assets in both IDE installers. The
checksums file was checked against every enclosed installer. Bundle SHA-256:
`0faf9437ae2192e178649557acbd8c5d1dcf5d96aa5735621b8eabebb371b287`.
All artifacts remain local and gitignored; none was installed or published.

### Shared ASCII implementation

### Changes from v2.38.4 — Feature 17: pet ASCII and natural gaits

Branch: `feat/pet-ascii-and-natural-gaits`.

| File | What changed |
|------|--------------|
| `packages/core/src/asciiArt.ts` | Approved, sourced full-body rotation artwork; intact signatures and silhouettes, common art across stages/moods, old egg/fallback and Classic/people paths preserved. |
| `packages/core/ASCII_ART_CREDITS.md` | Provenance, artist credits and explicit pending-redistribution-permission release blocker. |
| `scripts/sync-core.mjs`, `opencode-codotchi/src/asciiArt.ts`, `claude-codotchi/src/asciiArt.ts`, `claude-desktop-codotchi/src/asciiArt.ts` | Sync shared art and credits into every consumer; Desktop follows the existing shared-core architecture. |
| `opencode-codotchi/ASCII_ART_CREDITS.md`, `claude-codotchi/ASCII_ART_CREDITS.md`, `claude-desktop-codotchi/ASCII_ART_CREDITS.md` | Generated identical attribution notices for shipped packages. |
| `vscode/media/sprites.js` | Eight-pose visible-leg articulation, alternating diagonal pairs at both speeds, anchored roots, two draw paths and bounded existing raster cache. No base pixels edited. |
| `vscode/media/sidebar.js` | Main-pet phase follows actual displacement; speed selects trot; neutral standing frame on idle/static draws. PyCharm copies shared media. |
| `packages/core/tests/rotationArt.test.mjs`, `opencode-codotchi/tests/unit/asciiArt.test.ts`, `claude-codotchi/tests/unit/asciiArt.test.mjs`, `claude-codotchi/tests/integration/socialActions.test.mjs`, `package.json` | Both compiled CLI renderers tested against approved art and baseline Classic/people hashes; status/speech/companion integration and real Claude action output; deterministic prose fixture; root `test:rotation` command. |
| `vscode/tests/unit/webviewAnimations.test.ts`, `vscode/tests/unit/spriteData.test.ts` | Executable phase, footfall, rendered-cell, stationary/sleep guards and draw-path regression tests. |
| `opencode-codotchi/scripts/package.js`, `claude-codotchi/scripts/package.js`, `claude-desktop-codotchi/scripts/bundle-mcpb.mjs` | Package the artwork attribution/release warning. |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `pycharm/src/main/resources/META-INF/plugin.xml`, `opencode-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json`, `claude-desktop-codotchi/package.json`, `claude-desktop-codotchi/manifest.json`, `claude-desktop-codotchi/src/server.ts` | User-requested version 2.39.0; PyCharm change notes and npm attribution inclusion. |
| `claude-codotchi/dist/asciiArt.js`, `claude-codotchi/dist/asciiArt.js.map`, `claude-codotchi/dist/asciiArt.d.ts.map` | Compiled hook-runtime renderer and maps. |
| `README.md`, `vscode/README.md`, `pycharm/README.md`, `opencode-codotchi/README.md`, `claude-codotchi/USER_GUIDE.md`, `claude-desktop-codotchi/README.md`, `vscode/CHANGELOG.md`, `developer_notes/vscode/FEATURES.md` | Feature 17 scope, limitations, attribution and unreleased status. |

Gait tuning: 8 poses/cycle; stride distance `max(8, width × 0.5)` (walk),
`max(8, width × 0.7)` (trot); trot above 1.25× stage base speed. Walking
swing and trot swing each occupy 50% of a cycle. Reach/lift use the restrained,
leg-length-bounded formulas above, not the earlier exaggerated offsets.
No persisted state or engine/Kotlin gameplay changes. No architecture HTML exists
in this repository; the applicable system documentation is Feature 17 above.

Release status: **not published**. Sourced-art software redistribution permission
is outstanding. Base sprite images and Classic/people art remain unchanged.

## v2.38.4

### Changes from v2.38.3 (Stu/Tim growth and companion sizing - branch fix/stu-size-and-cat-turning)

| File | What changed |
|------|-------------|
| `vscode/media/spriteConstants.js` | Stu and Tim both use 0.9 stage-specific multipliers for adult and senior: mature stages match and exceed teen's 0.85 stage scale. Other stages/species unchanged. |
| `vscode/media/sprites.js` | Exact-size nearest-neighbour raster scaling for adult/senior Stu and Tim, avoiding whole-cell rounding that can mask growth or cause large size jumps. Art and proportions unchanged. Shared media supplies PyCharm. |
| `vscode/media/sidebar.js` | Stage-aware sizing throughout layout, snacks, reactions, visitors, games and static redraws; adult/senior companion scale is 0.495 (75% of the former 0.66), younger companion scales unchanged. |
| `vscode/tests/unit/companion.test.ts`, `vscode/tests/unit/webviewAnimations.test.ts` | Every preset verifies mature size exceeds teen, adult/senior raster dimensions match, drawing agrees with layout, and smaller companion scale is preserved. |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `pycharm/src/main/resources/META-INF/plugin.xml`, `opencode-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json`, `claude-desktop-codotchi/package.json`, `manifest.json`, `src/server.ts` | All branch follow-ups consolidated into patch version 2.38.4, as requested; public change notes remain spoiler-free. |
| `README.md`, `vscode/CHANGELOG.md`, `developer_notes/vscode/FEATURES.md`, `developer_notes/SPRITES.md`, `developer_notes/BUGFIXES.md` | Release references, final mature/companion sizing rules and BUGFIX-222 through BUGFIX-224. |

Updated constant: `PET_STAGE_SIZE_MULTS = { stu: { adult: 0.9, senior: 0.9 }, tim: { adult: 0.9, senior: 0.9 } }`.
Mature layout dimensions are about 6% larger than teen (0.9 / 0.85), with rounding.
Medium Stu: teen 61×46, adult/senior 65×49 canvas pixels.
Medium Tim: teen 46×69, adult/senior 49×74 canvas pixels.
Updated constant: `COMPANION_SCALE.adult = COMPANION_SCALE.senior = 0.495`.
Both mature companions are 75% of their former dimensions, with pixel rounding.
Baby/child remain 0.5 and teen remains 0.58. The tree uses the same dimensions.
Companion turn timing and all existing sleep amendments remain unchanged.

Validation: all 1012 VS Code tests and 327 Kotlin tests passed; VS Code
type-check passed and markdown lint has no new errors against the baseline.
All five local v2.38.4 packages were rebuilt with the consolidated final sizing
and their embedded versions verified. Both IDEs contain byte-identical current
shared renderer files and only the consolidated v2.38.4 change notes.
Release preparation: PR #6868 includes the final v2.38.4 changes and merges
the published v2.38.3 baseline without losing the clickable-Sleep follow-up.
Post-conflict validation passed: VS Code 1012, Kotlin 327, Claude Code 137,
Desktop 12, OpenCode Node 149 and plugin-contract 60 tests.
The user approved merging the PR, creating/pushing the v2.38.4 tag and publishing
all five packages as the new latest release. Existing v2.38.3 assets stay untouched.

## v2.38.3

### Changes from v2.38.2 (bigger Stu and calmer cat - branch fix/stu-size-and-cat-turning)

| File | What changed |
|------|-------------|
| `vscode/media/spriteConstants.js` | Stu size multipliers are 0.5 / 0.75 / 1.0 (one-third larger); cat, Tim and other species unchanged. |
| `vscode/media/sidebar.js` | Companion-only 4–8 s idle turns, reset after edge bounces and meetings; stable facing across interactions and guest handoffs, held while sleeping. Shared renderer also supplies PyCharm. |
| `vscode/tests/unit/companion.test.ts`, `vscode/tests/unit/webviewAnimations.test.ts` | Executable render integration tests for every size/stage, shared renderer/layout size multipliers, floor alignment, turn timing, edge/meeting resets, target jitter, games, sleep and guest handoffs. |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `pycharm/src/main/resources/META-INF/plugin.xml`, `opencode-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json`, `claude-desktop-codotchi/package.json`, `manifest.json`, `src/server.ts` | Patch version 2.38.3 and PyCharm change notes. |
| `README.md`, `vscode/CHANGELOG.md`, `developer_notes/vscode/FEATURES.md`, `developer_notes/SPRITES.md`, `developer_notes/BUGFIXES.md` | Release references, size semantics and companion turn tuning. Public VS Code/PyCharm change notes (2.38.0 and 2.38.3) say only "Stugotchi had a rework" to preserve the surprise. |
| `packages/core/src/gameEngine.ts` (+ four synced engine copies), `pycharm/.../engine/Constants.kt`, `GameEngine.kt` | Same-merge amendment: manual sleep requires energy strictly below 40; refusal preserves snack/call/XP state. Existing sleep regeneration, Wake and automatic break naps unchanged. |
| `vscode/media/sidebar.js`, `opencode-codotchi/src/index.ts`, `claude-codotchi/scripts/action.mjs`, `claude-desktop-codotchi/src/tools.ts` | Manual Sleep stays clickable at 40+ and reports "Name is not tired enough to sleep yet" with the pet's name; shared webview supplies PyCharm. Pause and break-nap disabling unchanged. |
| `vscode/tests/unit/gameEngine.test.ts`, `progression.test.ts`, `webviewAnimations.test.ts`, `pycharm/.../GameEngineTest.kt`, `ProgressionTest.kt`, `claude-codotchi/tests/integration/sickAndNap.test.mjs`, `claude-desktop-codotchi/tests/tools.test.mjs` | Sleep boundary, no-credit refusal, two-pat/play/sleep/tick/Wake integration, UI guards and persisted action-output regression coverage. |
| `README.md`, `vscode/README.md`, `pycharm/README.md`, `opencode-codotchi/README.md`, `claude-codotchi/USER_GUIDE.md`, `commands/codotchi.md`, `claude_user_guide.md`, `claude-desktop-codotchi/README.md`, `developer_notes/DEV_NOTES.md`, `vscode/CHANGELOG.md`, `pycharm/.../META-INF/plugin.xml` | Document the below-40 manual sleep rule in the current v2.38.3 release. |
| `claude-codotchi/dist/gameEngine.{js,d.ts}` (+ maps) | Recompiled shared sleep rule for hook runtime. |

New engine constant: `SLEEP_ENERGY_THRESHOLD = 40` (fixed, not derived from game costs).

Updated webview constants:

```text
PET_SIZE_MULTS.stu = { small: 0.5, medium: 0.75, large: 1.0 }
COMPANION_FLIP_MIN_MS = 4000, COMPANION_FLIP_MAX_MS = 8000
COMPANION_TURN_MS = 1000, COMPANION_FACE_SETTLE_MS = 350
```

The companion retains its stage-dependent 50–66% scale of the standalone cat
sprite, not a percentage of Stu's rendered dimensions. Visitor timing is unchanged.

Follow-up amendment rebuild requested at v2.38.3: retain the published release
unchanged and rebuild local packages only. No replacement assets, tag or push.
Clickable-button validation: 1008 VS Code, 327 Kotlin, 137 Claude Code,
12 Desktop, 149 OpenCode Node and 60 plugin-contract tests passed; VS Code
type-check passed and no new markdown lint errors relative to HEAD.
All five local v2.38.3 packages were then rebuilt again and verified to contain
"Name is not tired enough to sleep yet" with name substitution. VS Code and
PyCharm embed the identical current clickable-Sleep renderer. Published assets
and the copies in `releases/` retain the original published build.

Validation before the clickable-button follow-up: all 1007 VS Code tests, 327 Kotlin tests, 137 Claude Code tests and
12 Desktop tests passed; OpenCode passed 149 Node and 60 plugin-contract tests, along with the
VS Code type-check. Markdown lint has no new errors relative to the baseline.
All five v2.38.3 packages were rebuilt after the sleep amendment; embedded versions
and compiled `sleep_refused_high_energy` gates were verified in each archive;
VS Code and PyCharm contain byte-identical current shared renderer files.
Distributable archives remain local/ignored. No install or release performed.

Rebuilt amendment outputs: `vscode/codotchi-2.38.3.vsix`,
`pycharm/build/distributions/pycharm-codotchi-2.38.3.zip`,
`opencode-codotchi/opencode-codotchi-2.38.3.zip`,
`claude-codotchi/claude-codotchi-2.38.3.zip`,
`claude-desktop-codotchi/codotchi-desktop.mcpb`.

## v2.38.2

### Changes from v2.38.1 (old-age care score and fixed call timers)

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` (+ synced engine copies), `pycharm/.../engine/Constants.kt`, `GameEngine.kt` | Fixed attention response window; removed expiry from runtime config. Need-based window remains 20 ticks. |
| `vscode/package.json`, `vscode/src/extension.ts`, `pycharm/.../CodotchiSettings.kt`, `CodotchiConfigurable.kt`, `CodotchiPlugin.kt` | Removed response-time setting and host mappings; old saved settings are ignored. |
| `vscode/tests/unit/gameEngine.test.ts`, `pycharm/.../GameEngineTest.kt` | Boundary and idle integration coverage for all 12 call types. |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `pycharm/src/main/resources/META-INF/plugin.xml`, `opencode-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json`, `claude-desktop-codotchi/package.json` | Patch version 2.38.2. |
| `README.md`, `vscode/CHANGELOG.md`, `developer_notes/vscode/FEATURES.md`, `developer_notes/BUGFIXES.md` | Updated release references and fixed response-time documentation. |
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/GameEngine.kt` | `oldAgeCareScore` reuses the existing score, rounded 0–100, only for persisted old-age deaths; Kotlin death roll accepts injected randomness for deterministic tests. Deathless probabilities unchanged. |
| `vscode/src/sidebarProvider.ts`, `vscode/media/sidebar.js`, `pycharm/.../CodotchiBrowserPanel.kt` | Send nullable score in the webview snapshot and add only `Care score: N` after an old-age death, including after reload. |
| `opencode-codotchi/src/index.ts`, `claude-codotchi/scripts/action.mjs`, `claude-desktop-codotchi/src/tools.ts` | Same plain score line in terminal/Desktop death messages. |
| `vscode/tests/unit/deathless.test.ts`, `gameEngine.test.ts`, `webviewAnimations.test.ts`, `pycharm/.../DeathlessTest.kt`, `claude-codotchi/tests/integration/socialActions.test.mjs`, `claude-desktop-codotchi/tests/tools.test.mjs` | Normal/deathless probability parity, age and stage guards, score save/load and output regression tests. |
| `developer_notes/DEV_NOTES.md` | New senior old-age reference section: daily probability table, risk formula, sickness, deathless semantics, post-mortem care score and fixed call windows. |

New constant: `ATTENTION_CALL_EXPIRY_TICKS = 200` (10 active minutes).
Removed config field: `GameConfig.attentionCallExpiryTicks`.
Unchanged: `ATTENTION_CALL_RESPONSE_TICKS = 20` (1 active minute).

Build outputs: rebuilt VS Code, PyCharm, OpenCode, Claude Code and Desktop for
v2.38.2. `claude-codotchi/dist/gameEngine.{js,d.ts}` and source maps updated;
`claude-desktop-codotchi/manifest.json` and `src/server.ts` now report 2.38.2.
Distributable archives remain local/ignored, not committed.

## v2.38.1

### Changes from v2.38.0 (partner guest movement - branch fix/partner-guest-movement)

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.js` | BUGFIX-218: partners use `wanderGuest` / `followPet` instead of a fixed home position. `socialGuest` schedules in-memory stays and absences. `drawGuest` tracks any guest and finishes its goodbye before admitting another; no reliance on a visit-ended event. Friends take priority; reset on sleep, death, egg, stage games and disabled social. Marriage resets the stay; hearts require the actual partner. Reduced motion keeps a static partner without absences. Shared webview also supplies PyCharm. |
| `vscode/tests/unit/webviewAnimations.test.ts` | Executable integration tests for partner wandering/meetings, leave/return cycles, exclusive handoffs, cancelled visitors, event-free goodbyes, reduced motion, hidden states, games, wedding hearts and timing ranges. |
| `vscode/package.json` | Version 2.38.1. |
| `pycharm/build.gradle.kts` | Version 2.38.1. |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version 2.38.1 and partner movement change notes. |
| `opencode-codotchi/package.json` | Version 2.38.1; terminal renderers have no animation changes. |
| `claude-desktop-codotchi/package.json` | Version 2.38.1. |
| `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json` | Version 2.38.1. |
| `README.md` | Current version and install/build filenames. |
| `vscode/CHANGELOG.md` | Partner movement and single-guest handoff notes. |
| `developer_notes/vscode/FEATURES.md` | Partner presence, timing, priority and reduced-motion behaviour. |
| `developer_notes/BUGFIXES.md` | BUGFIX-218: static married partners and overlapping guest handoffs. |

New webview timing constants (milliseconds):

```text
PARTNER_STAY_MIN_MS = 30000, PARTNER_STAY_MAX_MS = 90000
PARTNER_AWAY_MIN_MS = 20000, PARTNER_AWAY_MAX_MS = 60000
```

## v2.38.0

### Changes from v2.37.1 (Stugotchi's companion cat - branch feature/stu-companion-cat)

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` (+ synced copies) | Companion animals: `PetState.companion` (`CompanionPet` spriteType / hunger / happiness / petCooldownTicks). `COMPANION_BY_SPRITE` (`stu` → `cat`) decides who has one; `createPet` and `deserialiseCompanion` give Stu a cat (old saves too; no schema bump). `tickCompanion` runs after `tickSocial`: decay every `COMPANION_DECAY_TICK_INTERVAL`, linked moods every `COMPANION_LINK_TICK_INTERVAL`, and on `friend_visit_started` +`COMPANION_VISIT_HAPPINESS` with `companion_hiss` (at `COMPANION_HISSES_AT`) or `companion_curious`. Always on (ignores `socialEnabled`). `feedMeal` / `consumeSnack` / `play` care for the cat; new `petCompanion()` (`companion_petted` / `companion_pet_refused`) and `companionActionMessage()` |
| `pycharm/.../engine/Companion.kt` (new), `PetState.kt`, `GameEngine.kt`, `CodotchiPersistence.kt` | Kotlin port; companion saved via `socialToRaw` / `socialFromRaw` |
| `vscode/media/sidebar.js`, `sidebar.html`, `vscode/src/sidebarProvider.ts`, `pycharm/.../CodotchiPlugin.kt` | `drawCompanion`: the cat at Stu's stage, scaled by `COMPANION_SCALE` (0.5 young → 0.66 adult), wanders with `wanderGuest` (now takes its own anim slot), waits its turn while the visitor meets Stu, meets each new visitor once, sleeps with Stu. Companion panel with stats line; **🐾 Pet cat** is a choice in the Play game menu after Pat (hidden in Play together) (`pet_companion` message, hidden for pets without a companion). On `fed_meal` / `fed_snack` the cat stops and eats its own food (`companionMeal`: tuna for a meal, milk for a snack). `drawCompanionTree`: a small cat tree on the left of the stage (`backgroundArt.drawCatTree`, now exported); `companionClimbStep`: every 25–45s the cat climbs the tree (walk → up → perch 10–18s → down), called down by petting, games, eating or a new visitor; it sleeps in place, on the perch if it was up there. A senior companion lounges (`mgArt.catLoungeStep`) and blends into its `senior_lying` pose (`mgArt.catPoseStep`) when lounging, perched or asleep. Pet cat: `companionPetting` walks the pet to `companionBox`, then hearts; companion bubbles carry `kind:"companion"` and draw over the cat. In pop-up games (`inMinigame()`) the cat stands by the pet (side away from a friend-game visitor, who is held by the pet) and `companionCheer` hops/droops on results. Bubbles for `COMPANION_BUBBLE_EVENTS` |
| `packages/core/src/asciiArt.ts` (+ synced copies) | `sideBySideArt`, `companionMood`; `buildStatusBlock` and `buildSpeechBubble` draw the companion beside the pet, plus "Cat food" / "Cat joy" bars |
| `opencode-codotchi/src/index.ts`, `claude-codotchi/scripts/action.mjs`, `commands/codotchi.md`, `claude-desktop-codotchi/src/server.ts`, `tools.ts` | `/codotchi petcat`; Claude Desktop `codotchi_petcat` (always registered) |
| `vscode/src/statusBarText.ts`, `pycharm/.../StatusBarText.kt` | 🐱 after the name (`!` when the cat is hungry or sad); cat stats and warning in the tooltip |
| `vscode/tests/unit/companion.test.ts` (new), `pycharm/.../CompanionTest.kt` (new), `opencode-codotchi/tests/unit/asciiArt.test.ts`, `claude-codotchi/tests/integration/socialActions.test.mjs` | companion tests |
| CHANGELOG, `plugin.xml` change notes, README, all manifests | version 2.38.0 |
| `packages/core/src/safeStateFile.ts` (new, synced to `vscode`, `opencode-codotchi` via `scripts/sync-core.mjs`), `vscode/src/persistence.ts`, `extension.ts` | BUGFIX-217: `safeWriteStateFile` writes state.json atomically (temp + rename), refuses when `isStaleAgainst` (same `spawnedAt`, disk `dayTimer` > ours + `STALE_AGE_MARGIN_DAYS`), keeps `BACKUP_COUNT` backups (`state.json.bak1..3`, every `BACKUP_INTERVAL_MS`); `readWithBackups` falls back to them. `saveState` returns false on refusal and the caller reloads from disk; `loadState` also prefers a further-along shared file |
| `pycharm/.../CodotchiPersistence.kt`, `CodotchiPlugin.kt` | Kotlin port of the same: `savePetState` returns Boolean, `isStaleAgainstDisk`, `writeAtomically`, `rotateBackups`, backup fallback in `loadFromSharedFile`; `broadcastState` calls `reloadFromDisk()` on refusal; `stateFileOverride` test hook |
| `opencode-codotchi/src/index.ts`, `claude-codotchi/scripts/state.mjs` | IDE write-back is atomic and skips stale writes |
| `vscode/tests/unit/safeStateFile.test.ts`, `pycharm/.../SaveProtectionTest.kt`, `claude-codotchi/tests/unit/saveProtection.test.mjs` (new) | save-protection tests |

```
COMPANION_DECAY_TICK_INTERVAL = 10, COMPANION_LOW_STAT = 25, COMPANION_LINK_TICK_INTERVAL = 20
COMPANION_MEAL_HUNGER = 20, COMPANION_SNACK_HUNGER = 10, COMPANION_SNACK_HAPPINESS = 5, COMPANION_PLAY_HAPPINESS = 15
COMPANION_PET_HAPPINESS = 15, COMPANION_PET_OWNER_HAPPINESS = 5, COMPANION_PET_COOLDOWN_TICKS = 20, COMPANION_VISIT_HAPPINESS = 10
STALE_AGE_MARGIN_DAYS = 1, BACKUP_COUNT = 3, BACKUP_INTERVAL_MS = 600000
```

## v2.37.1

### Changes from v2.37.0 (social follow-ups - branch feat/social-followups)

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/GameEngine.kt` | Say goodbye: `sayGoodbyeToFriend()` ends a visit early (events `friend_waved_goodbye`, `friend_visit_ended`; `friend_goodbye_refused` with no visit); `socialActionMessage` / `socialSummaryLines` mention it |
| `vscode/src/sidebarProvider.ts`, `pycharm/.../CodotchiPlugin.kt`, `vscode/media/sidebar.html`, `sidebar.js` | **👋 Goodbye** button (`friend_goodbye` message); when any visit ends the visitor hops (waves) for 0.7 s and slides back out the edge it came in from |
| `opencode-codotchi/src/index.ts`, `commands/codotchi.md`, `claude-codotchi/scripts/action.mjs`, `commands/codotchi.md`, `claude-desktop-codotchi/src/server.ts`, `tools.ts` | `/codotchi goodbye`; Claude Desktop `codotchi_goodbye` |
| `vscode/tests/unit/social.test.ts`, `pycharm/.../SocialTest.kt`, `claude-codotchi/tests/integration/socialActions.test.mjs` | goodbye tests |
| `vscode/media/sidebar.js` | Visitor wanders on its own: after sliding in, the visiting friend paces at its own speed (10–20 px/s), flips direction every 1.5–4.5 s and sometimes pauses (`wanderGuest`, state in `guestAnim.wander`). Every 12–25 s it walks up beside the pet; both stop and face each other for `GUEST_MEET_MS` (2 s). The guest's side is now fixed when it arrives (it no longer slides in again when the pet crosses the middle) |
| `vscode/tests/unit/webviewAnimations.test.ts` | wander stays on the stage; the meeting faces the pet |
| `packages/core/src/gameEngine.ts` (+ synced copies), `asciiArt.ts`, `pycharm/.../engine/GameEngine.kt`, `PetState.kt`, `Constants.kt`, `CodotchiPersistence.kt` | Different friends visit: `PetState.otherFriends` (up to `MAX_FRIENDS` 3 counting `friend`, which is now the friend visiting or last to visit); `FriendPet.lastVisitDay`. On a visit `pickVisitor` picks someone new (`NEW_FRIEND_CHANCE` 0.25 while a slot is free) or an old friend weighted by friendship + 10; the visitor becomes `friend` and the rest move to `otherFriends`. Every friend not visiting loses 1 friendship per game day; at 0 friendship and `FRIEND_DRIFT_DAYS` (5) game days since its last visit, a friend drifts away (event `friend_drifted_away`; never the partner). Saves without the fields load with no other friends and `lastVisitDay` = today. `socialSummaryLines` lists "Other friends"; the matchmaker avoids every friend's name |
| `vscode/media/sidebar.js`, `opencode-codotchi/src/index.ts` | social line shows the other friends (👥 name ♥♥); `friend_drifted_away` bubble text; OpenCode passes `otherFriends` to the status block |
| `vscode/tests/unit/social.test.ts`, `pycharm/.../SocialTest.kt` | several-friends tests |
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/Items.kt` (new), `GameEngine.kt`, `Progression.kt`, `PetState.kt`, `Constants.kt`, `CodotchiPersistence.kt` | Gifts are actual items: `ITEM_CATALOG` (12 items: food / toy / decor), `PetState.items` (≤ `MAX_ITEMS` 12) and `decor` (≤ `MAX_DECOR` 3), `FriendVisit.broughtItem`. A friend's gift is a random item added to the bag (events `friend_gift_received` + `friend_gift_item_<id>`), no longer +10 happiness. `giveFriendGift(state, itemId?)` hands over an owned item (oldest when none named) for friendship by kind (`FRIENDSHIP_PER_GIFT_KIND` food 12 / toy 15 / decor 20), no longer −5 hunger; `FRIEND_GIFT_HAPPINESS` and `FRIEND_GIFT_HUNGER_COST` removed. `useItem()`: food +15 hunger, toy +10 happiness, decor goes on the floor (+5 happiness; oldest replaced). Items are also found: every `MINIGAME_WINS_PER_ITEM` (4) minigame wins and one per achievement unlocked (`item_found_<id>`). `itemListLines`, `itemActionMessage`, `withArticle` |
| `vscode/media/sidebar.html`, `sidebar.js`, `sidebar.css`, `vscode/src/sidebarProvider.ts`, `pycharm/.../CodotchiPlugin.kt` | items bar in the social panel (click to use; after **🎁 Give gift**, click to give); `use_item` message, `friend_gift` carries `itemId`; decorations drawn on the floor; a friend's gift is held over its head, dropped and fades; item event texts |
| `claude-codotchi/scripts/action.mjs`, `commands/codotchi.md`, `opencode-codotchi/src/index.ts`, `commands/codotchi.md`, `claude-desktop-codotchi/src/server.ts`, `tools.ts`, `package.json` | `/codotchi items`, `/codotchi use <item>`, `/codotchi gift [item]`; Claude Desktop `codotchi_items`, `codotchi_use`, `codotchi_gift_item` (adds `zod` as a direct dependency for the tool input schema) |
| `vscode/tests/unit/social.test.ts`, `webviewAnimations.test.ts`, `pycharm/.../SocialTest.kt`, `claude-codotchi/tests/integration/socialActions.test.mjs` | item tests; the webview / Kotlin catalogues match the core one |
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/GameEngine.kt`, `PetState.kt` | Play together is a real game: `playWithFriend(state, result?)` — friendship by result (`FRIENDSHIP_PER_PLAY_RESULT` win 12 / draw 10 / lose 6; no result = draw, as the terminal `playfriend` does), a loss gives half the happiness, event `friend_game_<win\|draw\|lose>`. `startFriendGame()` sets `FriendVisit.gameTicks` (`FRIEND_GAME_PAUSE_TICKS` 20): the visit timer pauses while it counts down, so the friend doesn't leave mid-game, and an abandoned game can't hold the visit open |
| `vscode/media/sidebar.js`, `sidebar.html`, `sidebar.css`, `vscode/src/sidebarProvider.ts`, `pycharm/.../CodotchiPlugin.kt` | **🤝 Play together** opens the minigame picker in friend mode (hint line; Boss Battle, Pat and Token Cost hidden) and posts `friend_play_start`; the game's result goes to `friend_play { game, result }` instead of `play`. Result texts in the event log |
| `vscode/tests/unit/social.test.ts`, `webviewAnimations.test.ts`, `pycharm/.../SocialTest.kt` | friend-game tests |
| CHANGELOG, `plugin.xml` change notes, README, all manifests | version 2.37.1 |

## v2.37.0

### Changes from v2.36.0 (daily age bump - branch feat/daily-age-bump)

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/GameEngine.kt`, `PetState.kt`, `CodotchiPersistence.kt` | `PetState.lastAgeBumpDate` (local `YYYY-MM-DD`, null in older saves); `localDateKey()`, `applyDailyAgeBump()`; `tick()` runs the bump first (new optional `nowMs` param) and emits `aged_overnight`. Bump = `floor(dayTimer + 1)`, once per calendar day, also while idle / deep idle / asleep; skipped for dead or paused pets; care-mistake forgiveness applies across the bump. New pets start with today; older saves record today without bumping |
| `vscode/media/sidebar.js` | event log text "*Name* aged a day whilst you were gone" |
| `opencode-codotchi/src/index.ts` | notification for the OpenCode-local pet (IDE pets are announced by their IDE) |
| `claude-codotchi/scripts/hook-session-start.mjs`, `dist/` | session start applies the bump to a non-anchored pet and greets with the aged-a-day text |
| `vscode/tests/unit/dailyAgeBump.test.ts`, `vscode/package.json`, `pycharm/.../DailyAgeBumpTest.kt` | tests |
| CHANGELOG, FEATURES, README, all manifests | version 2.37.0 |
| `sprites/dog/` (teen borzoi, adult kelpie `Scout.png`, senior German shepherd), `sprite.json` | new dog art; `flip: ["teen"]` (was `true`, which mirrored every stage); teen/senior cropped to their bodies; senior `stageScale` 2.16; hand-set teen/senior legs; `colors: 24` for teen/adult/senior |
| `scripts/lib/spriteImport.js`, `import_sprites_bulk.js`, `import_sprite.js` (`--colors`), both `.ps1` wizards, `validate_sprites.js`, `export_sprite_pngs.js` | detailed colours: `resampleArea` + `buildMultiColourMapper` (median cut + k-means, up to 33 colours); indices 1-3 then 6+ as base-36 grid chars, extra colours in `byStage.<stage>.extra`; bulk wizard asks which stages to flip |
| `vscode/media/sprites.js`, `spriteConstants.js` | grids parsed as base-36; `palette.extra` mapped to indices 6+; `getPalette` passes `extra` |
| `vscode/tests/unit/spriteImportBulk.test.ts`, `spriteData.test.ts` | detailed-colour tests; index check allows a stage's extra colours |

## v2.36.0

### Changes from v2.35.2 (social features, offline - branch feat/v2.36.0-social-offline)

**Dev-mode preview:** the engine only runs visits with `GameConfig.socialEnabled === true`, which the hosts set from dev mode + `codotchi.devModeSocial` (VS Code) / `devModeSocial` (PyCharm). The webview hides the social panel, guests, egg, Gen line, social bubbles and achievements unless the host sends `socialEnabled: true`. Claude Desktop registers the social tools only with `CODOTCHI_DEV_SOCIAL=1`; the Claude Code / OpenCode actions still run but are left out of the help lists.

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/*.kt`, `CodotchiPersistence.kt` | `SCHEMA_VERSION` 2: `generation`, `friend`, `visit`, `ticksSinceLastVisit`, `partner`, `heirEgg`, `seniorSinceDay`, `proposal`, `proposalCooldownTicks` (defaults on load); `tickSocial` after `tickCore` (visits, friendship decay, friend proposal at Partner 90+, matchmaker after 3 senior game-days); `playWithFriend`, `giveFriendGift`, `acceptProposal`, `declineProposal`, `hatchHeir`, `createPet(..., lineage)`; XP sources befriend / best_friend / friend_play / friend_gift / marriage / heir; achievements first_friend, best_buds, tied_the_knot, dynasty; `GameConfig.socialEnabled`; terminal helpers `socialSummaryLines` / `socialActionMessage` |
| `packages/core/src/asciiArt.ts` | status block lists generation, friend, visit, partner, heir egg and proposal |
| `vscode/src/sidebarProvider.ts`, `extension.ts`, `afterlife.ts`, `package.json` | `friend_play` / `friend_gift` / `accept_proposal` / `decline_proposal` commands; `new_game { heir }` hatches the heir; `codotchi.newGame` keeps a dead pet with an heir egg; `codotchi.devModeSocial` (dev-mode preview); afterlife entries carry `generation` / `partnerName` |
| `pycharm/.../CodotchiPlugin.kt`, `CodotchiConfigurable.kt`, `CodotchiSettings.kt`, `Afterlife.kt`, `CodotchiBrowserPanel.kt` | same commands, heir hatching, `devModeSocial` dev setting, afterlife fields, social fields in the webview state JSON |
| `vscode/media/sidebar.js`, `sidebar.html`, `sidebar.css` | visiting friend / partner drawn beside the pet (slides in), hearts on marriage, heir egg on the floor, social panel with Play together / Give gift and the proposal bar, heir option on the hatch screen, "Gen N" in the info line, social bubbles, new achievement rows and hints |
| `claude-codotchi/scripts/action.mjs`, `commands/codotchi.md`, `opencode-codotchi/src/index.ts`, `commands/codotchi.md`, `claude-desktop-codotchi/src/tools.ts`, `server.ts`, `manifest.json` | social commands / tools |
| tests | `vscode/tests/unit/social.test.ts`, Kotlin `SocialTest.kt`, `claude-codotchi/tests/integration/socialActions.test.mjs`, desktop and OpenCode status-block tests |
| README, FEATURES, CHANGELOG, user guides, all manifests | version 2.36.0 |
| `vscode/package.json`, `extension.ts`, `sidebarProvider.ts`, `media/sidebar.*`, `pycharm/.../CodotchiSettings.kt`, `CodotchiConfigurable.kt`, `CodotchiPlugin.kt`, `CodotchiBrowserPanel.kt` | Deathless is no longer a setting (`codotchi.deathless` / the PyCharm checkbox are gone): it is chosen on the menu. Ticked at hatch → deathless pet; ticked + **Continue** on a living pet → confirm, then `make_deathless` marks it. The `deathless` flag sent to the webview is now `isDeathlessPet(state)` |

## v2.35.2

### Changes from v2.35.1 (deathless for life - branch feat/deathless-mode)

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/GameEngine.kt` | health floor applies when `config.deathless` **or** `isDeathlessPet(state)`, so a marked pet can't die from sickness or neglect with the setting off; old-age roll unchanged |
| `vscode/tests/unit/deathless.test.ts`, `pycharm/.../DeathlessTest.kt` | marked pet survives with the setting off; marked senior still dies of old age |
| `vscode/package.json`, `pycharm/.../CodotchiConfigurable.kt` | setting text: deathless for life |
| `claude-codotchi/dist` | rebuilt |
| CHANGELOG, FEATURES, all manifests, `README.md` | version 2.35.2 |

## v2.35.1

### Changes from v2.35.0 (cremation-only Afterlife, cat belly line - branch feat/deathless-mode)

| File | What changed |
|------|-------------|
| `vscode/media/sprites.js` | belly-sag rows repeat the bottom body row's own pixels in its filled columns only (both draw paths); was a solid primary-colour band from the row's leftmost to rightmost pixel, which bridged the gap between the adult/senior cat's legs as a pale line |
| `vscode/tests/unit/webviewAnimations.test.ts` | sag never fills the adult cat's leg gap |
| `vscode/src/afterlife.ts`, `pycharm/.../Afterlife.kt` | cremation only: `cremated` is now a list of entries (name, age, spawnedAt/diedAt for time alive, cause, stage, ♾); `cremate`, `removeAfterlifeEntry` / `remove`, `clearAfterlife` / `clear` (keeps the cremated marker); 2.35.0 bury data is dropped |
| `vscode/src/sidebarProvider.ts`, `pycharm/.../CodotchiPlugin.kt` | `afterlife_cremate`, `afterlife_remove` (by `spawnedAt`), `afterlife_clear`; `afterlife_choice` removed |
| `vscode/media/sidebar.html`, `sidebar.js`, `sidebar.css` | single ⚱ Cremate button; Afterlife list shows name, age, time lived, date; Edit mode with ✕ per entry and Clear Afterlife with confirm |
| `vscode/tests/unit/deathless.test.ts`, `pycharm/.../DeathlessTest.kt` | cremate / remove / clear tests |
| README, FEATURES, CHANGELOG, all manifests | version 2.35.1 |

## v2.35.0

### Changes from v2.34.4 (deathless mode and the Afterlife - branch feat/deathless-mode)

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/GameEngine.kt`, `Constants.kt` | `GameConfig.deathless`: health floored at 1, old-age roll still applies; any tick with it on calls `markDeathless` (`leaderboardIneligible = "deathless"`, sticky, a `"tampered"` mark wins); `isDeathlessPet`; `"deathless"` accepted on load |
| `packages/core/src/integrity.ts` (+ synced copies), `pycharm/.../Integrity.kt` | `leaderboardBlockedReason` blocks deathless pets. Seal format unchanged (`leaderboardIneligible` was already sealed) |
| `vscode/src/afterlife.ts` (new), `pycharm/.../Afterlife.kt` (new) | Bury / Cremate logic: `decideAfterlife`, `settleBeforeNewPet` (undecided pet cremated), `afterlifeView` with the user's name |
| `vscode/src/persistence.ts` | `loadAfterlife` / `saveAfterlife` (`codotchi.afterlife.v1` in globalState) |
| `vscode/src/extension.ts`, `pycharm/.../CodotchiPlugin.kt` | `deathless` passed to the engine; high score skipped for deathless pets; config change marks the pet; `codotchi.newGame` / `new_game` cremate an undecided pet |
| `vscode/src/sidebarProvider.ts`, `pycharm/.../CodotchiBrowserPanel.kt` | `new_game` takes `deathless` (sets the setting, marks the new pet); `afterlife_choice` command; `deathless` + `afterlife` in every stateUpdate |
| `vscode/package.json`, `pycharm/.../CodotchiSettings.kt`, `CodotchiConfigurable.kt` | `codotchi.deathless` and `codotchi.afterlifeName` first on the settings page |
| `vscode/media/sidebar.html`, `sidebar.js`, `sidebar.css` | ♾ DEATHLESS badge; ♾ Deathless checkbox on the hatch screen; Bury / Cremate on the death screen; View Afterlife toggle + list + urn count on the Menu screen |
| `vscode/tests/unit/deathless.test.ts`, `pycharm/.../DeathlessTest.kt` | new |
| `claude-codotchi/dist` | rebuilt for the synced engine |
| README, FEATURES, CHANGELOG, all manifests | version 2.35.0 |

## v2.34.4

### Changes from v2.34.3 (speech bubble beside the pet - branch fix/bubble-cat-tree)

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.js` | `drawSpeechBubble` takes an optional `petHalfW`; with no room above the head it sits beside the pet (left first, the cat tree being at the right edge; else right) with a sideways tail at head height, instead of flipping below the head over the pet; below-the-head stays the last resort |
| `vscode/tests/unit/webviewAnimations.test.ts` | updated call match; side-placement test |
| CHANGELOG | entry |
| all manifests, `README.md` | version 2.34.4 |

## v2.34.3

### Changes from v2.34.2 (pet in an editor tab - branch feat/cursor-editor-tab)

| File | What changed |
|------|-------------|
| `vscode/src/petHosts.ts` | new `PetHostSet`: the webviews showing the pet; `broadcast`, `anyVisible` |
| `vscode/src/sidebarProvider.ts` | `resolveWebviewView` body moved to `attachHost` (sidebar view or editor tab); every post goes to all hosts; deep idle only when no host is visible; per-host listeners disposed with the host (were kept forever); `openInEditor`, `attachEditorPanel`, `EDITOR_PANEL_TYPE` `codotchi.pet` |
| `vscode/src/extension.ts`, `vscode/package.json` | `codotchi.openInEditor` command ("Codotchi: Open Pet in Editor Tab", view/title ↗); `registerWebviewPanelSerializer` + `onWebviewPanel:codotchi.pet` activation to restore the tab |
| `vscode/tests/unit/petHosts.test.ts`, `webviewAnimations.test.ts` | host set + manifest tests; panelVisibility source match |
| `vscode/README.md`, FEATURES, CHANGELOG | editor tab feature; "Using Cursor?" tip |
| all manifests, `README.md` | version 2.34.3 |

## v2.34.2

### Changes from v2.34.1 (catnap text - branch fix/catnap-cat-tree-text)

| File | What changed |
|------|-------------|
| `vscode/media/customCharacters.js`, `vscode/src/customCharacters.ts`, `pycharm/.../CustomCharacters.kt`, `vscode/tests/unit/customCharacterText.test.ts` | cat `breakNap.started` "curled up on the cat tree for a catnap 🐾" and bubble "Zzz… comfy perch…" (were the sunbeam lines) |
| all manifests, `README.md`, CHANGELOG | version 2.34.2 |

## v2.34.1

### Changes from v2.34.0 (pet sizes, cat farewell - branch fix/pet-size-cat-farewell)

| File | What changed |
|------|-------------|
| `vscode/media/spriteConstants.js` | `PET_SIZE_MULTS` + `petSizeMultiplier` (`window.spritePetSizeMult`): one pet-size table for the renderer and the sidebar; Tim, Stu, cat and dog one step smaller; `window.catFarewell` |
| `vscode/media/sprites.js` | `renderSpriteGrid` reads the shared table (was an inline upright/quadruped ternary) |
| `vscode/media/sidebar.js` | `petSizeMultiplier` reads the shared table (drops the cat/dog 0.85 that didn't match the drawn size); a cat's `died` / `died_of_old_age` text is the farewell line; a cat trots off instead of the halo float-up; dead-screen title "<name> has moved on." for a cat |
| `vscode/src/statusBarText.ts`, `vscode/src/extension.ts` | `catFarewell`; dead-cat status bar 🐾 + farewell tooltip; farewell toast on a cat's death (any cause) |
| `pycharm/.../StatusBarText.kt`, `pycharm/.../CodotchiPlugin.kt` | same as VS Code |
| `vscode/tests/unit/webviewAnimations.test.ts`, `statusBarText.test.ts`, `pycharm/.../StatusBarTextTest.kt` | size table, cat/dog drawn width = sidebar box, farewell text |
| `vscode/media/minigameArt.js` | senior cat pose: `CAT_LOUNGE_S` [20, 40], `CAT_STROLL_S` [4, 8], `CAT_LIE_DELAY_MS` 1500, `CAT_POSE_MS` 450; `catLoungeStep`, `catPoseStep` (gets up at once when it must move; lies down only when still and not reacting; otherwise holds); senior cat tree `CAT_SENIOR_CLIMB_EVERY_S` 40, `CAT_SENIOR_CLIMB_MIN_ENERGY` 30, `CAT_SENIOR_PERCH_MS` 45000, `CAT_PERCH_NAP_MS` 3000, `catClimbTuning(stage)` |
| `vscode/media/sidebar.js` (senior cat) | lounge/stroll spells; no hops for a pet with a lying pose; pinned while lying or getting up; `lieBlend` crossfade + sink/rise squash; Laser Pointer: stands watching the dot, stands for the leap and lies down as it lands (`laserPounce` from `LASER_LAND_LIE_MS` 150 before touchdown, 3× pose speed in the game); senior cat-tree naps (`catClimbTuning`, `perchNap` z's) |
| `vscode/media/sidebar.js` (cat naps) | any cat (not the egg) on its 5-minute break nap (`breakNapTicksRemaining > 0`) naps on its cat tree, heading off at once (the `fell_asleep` hold skips a nap errand): `wantsNapClimb`, a `catErrand` climb with `nap: true` (walks and climbs awake via `napTrip`, sleeps on the perch until it wakes, then hops down); opened asleep (`napStartPerched`) or reduced motion: straight onto the perch; a lying senior stands before it sets off. Falling asleep off the floor no longer teleports: the `fell_asleep` hold, the reaction's end and the sleeping branch settle it down at `SLEEP_SETTLE_PPS` 90, drawn awake (`settling`) |
| `sprites/cat/sprite.json`, `scripts/import_sprites_bulk.js`, `vscode/media/sprites.generated.js`, `vscode/media/sprites.js` | `restRow` per grid (`senior_lying`: 78): the lying cat's belly row goes on the floor / perch line; the legs and tail below it draw down through the stage or hang over the perch (no clipping) |
| all manifests, `README.md`, docs | version 2.34.1; READMEs / plugin.xml sickness prose, FEATURES, CHANGELOG, SPRITE_IMPORT, BUGFIXES (BUGFIX-214, BUGFIX-215) |

**Updated constants (pet size multipliers small / medium / large):** tim, stu 0.5625 / 0.75 / 1.0 → 0.375 / 0.5625 / 0.75 · cat, dog (drawn) 0.75 / 1.0 / 1.5 → 0.5 / 0.75 / 1.0 (sidebar box was 0.64 / 0.85 / 1.28)

## v2.34.0

### Changes from v2.33.7 (cat sprite refresh - branch feat/cat-sprite-refresh)

| File | What changed |
|------|-------------|
| `sprites/cat/*`, `sprites/cat/sprite.json`, `vscode/media/sprites.generated.js` | new cat art; baby / teen / adult mirrored to face left (`flip` list); cropped and centred (`crop` on, no `anchor: left`); `senior.png` → `senior_lying.png` (lying pose, `stageScale.senior_lying` 1.5 so it matches the adult, no legs); the walking senior falls back to the adult art |
| `scripts/import_sprites_bulk.js` | `flip` accepts a list of stages / grid keys; `stageScale` accepts a grid key; a stage with only `<stage>_lying` art isn't reported missing |
| `scripts/validate_sprites.js` | a stage with only a lying grid (walks as the adult) is valid |
| `vscode/media/sprites.js` | `lyingGridKey`: a resting pet with a `<stage>_lying` grid is drawn lying down; `window.spriteHasLyingPose` |
| `vscode/media/sidebar.js` | `lastState.resting` (still on the floor, perched on the cat tree, or asleep); no sleep squash on the lying pose; bounds measured standing; a senior cat climbs the cat tree too |
| `packages/core/src/asciiArt.ts` (+ synced copies), asciiArt tests | terminal ASCII art centred |
| `opencode-codotchi/src/index.ts` | IDE pet evolution is announced from the file watcher, once per IDE-confirmed stage (`vscodeAnnouncedStage` / `pycharmAnnouncedStage`), not from OpenCode's approximate tick, so it no longer repeats on every reload |
| `vscode/tests/unit/*` | flip list, grid-key stageScale, lying pose at rest, senior climbs |
| all manifests, `README.md`, docs | version 2.34.0; SPRITE_IMPORT, FEATURES, DEV_NOTES, CHANGELOG |

## v2.33.7

### Changes from v2.33.6 (rarer autumn weather, no break while sick - branch fix/rarer-autumn-weather)

| File | What changed |
|------|-------------|
| `vscode/media/backgroundArt.js` | autumn thunderstorms, fog and geese are rarer |
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/GameEngine.kt` | `praise()` refuses while sick (`praise_refused_sick`), so a break call can't start a break nap for a sick pet |
| `vscode/media/sidebar.js` | Praise greyed out while sick; `praise_refused_sick` text |
| `vscode/tests/unit/gameEngine.test.ts`, `webviewAnimations.test.ts`, `pycharm/.../GameEngineTest.kt` | praise refused while sick; Praise greyed out |
| all manifests, `README.md`, docs | version 2.33.7; README / plugin.xml sickness prose, FEATURES, CHANGELOG, BUGFIXES (BUGFIX-213) |

**Updated constants (backgroundArt.js):** `STORM_CHANCE` 0.10 → 0.05 · `FOG_CHANCE` 0.25 → 0.075 · `CRITTERS.geese` chance 0.05 → 0.025. **New event:** `praise_refused_sick`

## v2.33.6

### Changes from v2.33.5 (teen dog walk - branch feat/cat-actions)

| File | What changed |
|------|-------------|
| `sprites/dog/sprite.json`, `vscode/media/sprites.generated.js` | teen dog `legs` override `[[22,40,0],[41,57,1],[84,101,1],[102,116,0]]`: all four legs, stepped in diagonal pairs (auto-detection only found the near front paw and near back leg, so the walk rocked front against back) |
| `vscode/media/sidebar.js` | a happy dog only wags (`isWagging(state, walking)`) while standing still: the wag rotated the whole sprite, so a walking dog rocked instead of stepping, e.g. after a pat |
| `vscode/tests/unit/customCharacterText.test.ts` | no wag while walking |
| `vscode/tests/unit/webviewAnimations.test.ts` | leg walk test also covers the teen dog; teen front and back pairs each mix both walk groups |
| all manifests, `README.md`, docs | version 2.33.6; CHANGELOG, BUGFIXES (BUGFIX-212) |

## v2.33.5

### Changes from v2.33.4 (cat actions - branch feat/cat-actions)

| File | What changed |
|------|-------------|
| `vscode/src/customCharacters.ts`, `vscode/media/customCharacters.js`, `pycharm/.../CustomCharacters.kt` | cat: `gifts` (a mouse or a bird, each with a smug and a proud-hunter line and its own praise reply), "demands chin scratches" `patCall`, "Hmph. Fine." `ignoredBubble`, tuna / saucer-of-milk `snackCravings`, catnap `breakNap`; new optional gift `kind` (what the stage draws) |
| `pycharm/.../GiftItem.kt` | `giftJson` sends `kind` |
| `vscode/media/sidebar.js` | cat gift run (`catErrand` "out" → "back" → "drop": trots off the nearer edge, comes back with the gift in its mouth, drops it on the floor; back empty-mouthed if the call ends early); cat-tree climb (`wantsToClimb`, "walk" → "up" → "perch", gets down for anything else); Laser Pointer (`playsLaser`, `startLaserGame`, `handleLaserPounce`, `endLaserGame`, `laserDotNow`; stage-game poses can leave the floor via `dy`); tuna and milk floor snacks |
| `vscode/media/minigameArt.js` | cat errand helpers (`catNextPhase`, `stepToward`, `catMouth`), mouse and bird art (`drawCatGift`), laser helpers (`laserRound`, `laserDotX`, `laserCaught`, `laserPounceArc`, `drawLaserDot`: a 7×7 dot with a dark outline, pulsing glow (`laserGlow`) and an optional beam from the top of the stage) |
| `vscode/media/backgroundArt.js` | `catTreeBox` / `drawCatTree`: with `opts.catTree` the edge tree becomes a cat tree (no falling leaves from it) |
| `vscode/media/sidebar.html` | `#mg-laser` panel |
| every `gameEngine.ts` copy, `pycharm/.../engine/GameEngine.kt` | `minigameStatsKey("laser") = "left_right"` |
| tests | cat text and registry parity, gift kinds, cat tree layout and drawing, errand and laser helpers and wiring, laser engine rewards (TS and Kotlin), `#mg-laser` in PyCharm |
| all manifests, `README.md`, docs | version 2.33.5; FEATURES, DEV_NOTES, CHANGELOG |

**New constants (minigameArt.js):** `CAT_TROT_PPS` 110 · `CAT_DROP_MS` 600 · `CAT_CLIMB_PPS` 45 · `CAT_PERCH_MS` 6000 · `CAT_CLIMB_EVERY_S` 90 · `CAT_CLIMB_MIN_ENERGY` 60 · `CAT_GIFT_PX` 3 · `LASER_ROUNDS` 3 · `LASER_WINS_NEEDED` 2 · `LASER_POUNCE_MS` 500 · `LASER_ROUND_MS` 10 000

## v2.33.4

### Changes from v2.33.3 (PyCharm balloons auto-hide - branch fix/pycharm-notification-timeout)

| File | What changed |
|------|-------------|
| `pycharm/.../CodotchiPlugin.kt` | new `notifyAndAutoHide`: shows the notification app-wide, then `hideBalloon()` after `NOTIFY_HIDE_MS` (10 s) on a one-shot Swing timer; used for attention-call, progression, rescue, critical-stat and the first-death leaderboard notices. The sidebar entry stays until expired (answered / expired call) |
| `pycharm/README.md`, `vscode/README.md`, `plugin.xml` | "Calls tidy up after themselves" mentions the 10 s popup |
| all manifests, `README.md`, docs | version 2.33.4; CHANGELOG |

**New constant (CodotchiPlugin.kt):** `NOTIFY_HIDE_MS` 10 000 ms (mirrors VS Code `ATTENTION_NOTIFY_HIDE_MS`)

## v2.33.3

### Changes from v2.33.2 (autumn weather - branch feature/autumn-weather)

| File | What changed |
|------|-------------|
| `vscode/media/backgroundArt.js` | `weather()` adds autumn `thunderstorm` (also sets `raining`) and `fog` (0…1, dawn / morning only, faded at the window edges, never with a storm); new `lightning(t)` (3–5 flashes per storm window, some double); `drawLightning` (full-scene flash + jagged bolt), `drawFog` (haze + drifting mist bands), heavy slanted storm rain (`drawRain(..., heavy)`), wind-blown leaves (`drawFalling(..., wind)`), storm sky veil, puddles; `geese` critter drawn as a V of five (`GOOSE`, `GOOSE_LEFT`) in autumn daytime, not in a storm |
| `vscode/tests/unit/backgroundArt.test.ts` | storm odds and season, lightning only in storms, fog timing, storm / fog / geese drawing, still mode |
| `vscode/media/sprite_preview.html` | background Event picker: Autumn thunderstorm, Autumn fog, Geese |
| all manifests, `README.md`, docs | version 2.33.3; README seasons prose, FEATURES, CHANGELOG |

**Updated constants (backgroundArt.js):** `STORM_MS` 4 min · `STORM_CHANCE` 0.10 · `FLASH_MS` 150 ms · `FOG_MS` 5 min · `FOG_CHANCE` 0.25 · `CRITTERS.geese` window 180 s, chance 0.05, 16 s

## v2.33.2

### Changes from v2.33.1 (Skippy leaves the stage on smoko - branch fix/kangaroo-smoko)

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.js` | `isOnSmoko`: on its break the kangaroo hops off the nearer edge (`smokoSide`, `SMOKO_HOP_PPS`) instead of napping, and hops back in from the same edge when it ends; drawn awake (no z's), no `fell_asleep` lie-down, bubble lines from `breakNap.bubbles`, mood "On smoko"; the side is saved (`codotchi_smokoSide`) so a reload keeps it off stage; reduced motion shows an empty stage with the bubble |
| `vscode/src/customCharacters.ts`, `vscode/media/customCharacters.js`, `pycharm/.../CustomCharacters.kt` | new optional `breakNap.bubbles`; kangaroo: "Gone for smoko 🚬" / "Off to Bunnings for a snag 🌭" |
| `vscode/tests/unit/customCharacterText.test.ts` | smoko bubbles, registry parity and the hop-off source checks |
| all manifests, `README.md`, docs | version 2.33.2 |

## v2.33.1

### Changes from v2.33.0 (kangaroo actions - branch feat/kangaroo-actions)

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts`, `packages/core/src/gameEngine.ts` (+ claude, opencode, desktop copies), `pycharm/.../engine/GameEngine.kt` | `minigameStatsKey("boxing") = "left_right"`: Boxing has Left / Right's rewards and extra weight loss |
| `vscode/media/sidebar.html` | new `mg-boxing` panel (Jab / Dodge, feedback, score) |
| `vscode/media/sidebar.js` | the kangaroo plays Boxing instead of Left / Right (`playsBoxing`, `startBoxingGame`, `handleBoxingChoice`, `endBoxingGame`), on the pet stage via `stageGamePose` / `drawStageGame` / `drawBoxingStage`; `boxerBounds` measures where the kangaroo is drawn so the boxers stand nose to nose with gloves on their paws; `minigame_boxing_*` log lines; host-picked gift (`currentGift`) for the gift log and the gift's own praise bubble; `breakNap.call` for the break call; the break button tooltip only mentions a bone for the dog |
| `vscode/media/minigameArt.js` | `boxingRoundWon`, `boxingPose`, `boxingOpponentPos`, `boxingPx`, `boxingHomes`, `boxingPaw`, `boxingNose`, `drawBoxingGlove`, `drawPow`; glove colours |
| `vscode/media/sprites.js` | Bounce is three big hops with landing dust (`PAT_BOUNCE`, `bounceHop`); the kangaroo gets no hand or hearts; 1800 ms |
| `vscode/src/customCharacters.ts`, `vscode/media/customCharacters.js`, `pycharm/.../CustomCharacters.kt` | new `gifts` (`{ message, praiseBubble? }`) and `breakNap.call` fields; Skippy's Aussie voice (Bounce toasts and bubbles, beer / Tim Tams gifts, "keen as for a bounce" pat call, ignored bubble, smoko break) |
| `vscode/src/giftItem.ts` (new), `pycharm/.../GiftItem.kt` (new) | `giftFor(state)`: one gift picked per gift call and kept through the update that answers it, like `cravingItemFor` |
| `vscode/src/extension.ts`, `vscode/src/sidebarProvider.ts`, `pycharm/.../CodotchiPlugin.kt`, `pycharm/.../CodotchiBrowserPanel.kt` | gift notifications name the picked gift and send it to the webview (`gift`); the break call uses `breakNap.call` |
| `vscode/tests/unit/*`, `pycharm/src/test/...` | Boxing rules, layout and rewards; Bounce; kangaroo voice parity and `giftFor`; `mg-boxing` panel. Status bar tests pin their pet to `classic` (a random hatch can now be the kangaroo, whose pat call has its own wording) |
| `developer_notes/FEATURES_SEPTEMBER_2026.md` | proposed full `en-AU` language pack (§2.3) |
| all manifests, `README.md`, docs | version 2.33.1; FEATURES, DEV_NOTES, CHANGELOG |

## v2.33.0

### Changes from v2.32.3 (new kangaroo sprites - branch fix/kangaroo-sprites)

| File | What changed |
|------|-------------|
| `sprites/kangaroo/*.png`, `sprites/kangaroo/sprite.json` | new imported kangaroo stages. Teen and adult had a white background and an Alamy watermark bar (corners didn't match, so auto background removal was skipped); backgrounds removed by edge flood fill, watermarks painted out, all stages trimmed. `stageScale` baby 2, child 1.667, adult 1.2, senior 1.2; `flip` false so the kangaroo faces the direction of travel |
| `vscode/media/sprites.generated.js` | regenerated: kangaroo grid 178 × 128 with per-stage palettes |
| `vscode/media/sprite_preview.html` | cells now centre the box `renderSpriteGrid` really draws (medium size: quadruped 1.0, upright 0.75) instead of assuming 1.5, so sprites no longer sit left/high; cells sized to fit with less blank space |
| `developer_notes/sprites/kangaroo.md` | documents the image sources and preprocessing |
| all manifests, `README.md` | version 2.33.0 |

### Roo removed (branch remove-roo-sprite)

| File | What changed |
|------|-------------|
| `sprites/roo/` | deleted; the new kangaroo replaces it. `sprites.generated.js` regenerated (4 imported species) |
| `vscode/src/customCharacters.ts`, `vscode/media/customCharacters.js`, `pycharm/.../CustomCharacters.kt` | Roogotchi (`bounce` passcode) removed; `dylscoop` pool is now the rotation + tim + stu (9) |
| `vscode/media/sprites.js` | `roo` pat/usage-device aliases removed; saved pets with `spriteType: "roo"` render as kangaroo (sprite and palette) |
| `packages/core/src/gameEngine.ts`, `asciiArt.ts` (+ synced copies) | `roo` dropped from `SpriteType` and the ASCII heads |
| `claude-codotchi/scripts/emoji.mjs`, tests, `vscode/media/sprite_preview.html` | `roo` entries removed |
| `developer_notes/SPRITES.md`, `developer_notes/vscode/FEATURES.md` | roo references updated |

## v2.32.3

### Changes from v2.32.2 (PyCharm attention calls leave the Notifications sidebar - branch fix/pycharm-attention-sidebar)

| File | What changed |
|------|-------------|
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | attention-call notifications are flagged with `setRemoveWhenExpired(true)` (reflectively: the setter isn't in the 2024.1 API we compile against). On 2026.2, `expire()` alone only greyed the entry out in the Notifications tool window, so answered calls stayed listed (BUGFIX-210) |
| `pycharm/src/test/kotlin/com/codotchi/LiveProgressTest.kt` | source guard for the flag |
| all manifests, `README.md` | version 2.32.3 |

## v2.32.2

### Changes from v2.32.1 (quieter notifications - branch fix/notifications-v2.32.2)

| File | What changed |
|------|-------------|
| `.github/workflows/process-leaderboard-live.yml`, `process-leaderboard.yml`, `process-leaderboard-delete.yml` | processed issues are **deleted** (GraphQL `deleteIssue` with the `LEADERBOARD_ADMIN_TOKEN` repo secret) instead of closed, because GitHub emails the author when their issue is closed, even after they unsubscribe. Falls back to closing without the secret. Bot comments dropped; results go to the run log (`core.notice`). The delete workflow also matches the `[Leaderboard Delete]` title (BUGFIX-209) |
| `vscode/src/sidebarProvider.ts`, `pycharm/.../CodotchiPlugin.kt`, `developer_notes/leaderboard/ADMIN.md` | issue POSTs no longer send `labels`; every workflow matches on the title |
| `vscode/package.json` | `attentionNotification.test.js` added to `npm test` |
| `vscode/src/attentionNotification.ts` (new), `vscode/src/extension.ts` | attention calls show via `withProgress` (Notification location) and close when `activeAttentionCall` is cleared or changes (`shouldDismissAttention`) (BUGFIX-210) |
| `pycharm/.../AttentionNotification.kt` (new), `CodotchiPlugin.kt` | PyCharm keeps the warning balloon and calls `expire()` on it under the same rule (EDT-only `shownAttention`) |
| `vscode/tests/unit/attentionNotification.test.ts`, `githubAuth.test.ts`, `liveProgress.test.ts`, `pycharm/src/test/.../AttentionNotificationTest.kt`, `GitHubAuthTest.kt`, `LiveProgressTest.kt` | tests for the event mapping and dismiss rule; source guards that issue POSTs send no labels and that each leaderboard workflow deletes its issue with `LEADERBOARD_ADMIN_TOKEN` |
| all manifests, `README.md` | version 2.32.2 |

## v2.32.1

### Changes from v2.32.0 (dog games on the stage - branch feat/dog-actions)

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.js`, `sidebar.html` | Fetch and Tug-of-War now play on the pet's own stage with the real dog sprite (`stageGame`, `stageGamePose`, `drawStageGame`), not the `#mg-canvas` overlay. **Fetch**: throw Left / Right; the ball flies off that edge and the dog runs off a random side - the right side brings the ball straight back, the wrong side comes back empty-handed. The dog keeps its current facing until it runs, so facing gives nothing away. **Tug-of-War**: Pull / Hold - Hold beats a pull, Pull beats a rest (`tugWon`); the dog is dragged along the floor on a rope to your edge. Fetch is a single throw and the dog trots (runs about 1.3 s each). Tug-of-War is 3 rounds scored from the dog's side: the dog winning 2+ rounds sends `win`, so the pet gets the reward. Both 50/50, no hints |
| `vscode/media/minigameArt.js` | removed `drawFetchScene`, `fetchLayout`, `drawTugScene`, `tugLayout`, the bush art and colours; added `fetchPlan`, `planPose`, `fetchBallPose`, `drawBall`, `drawTugRope` |
| `vscode/media/sidebar.js` (`drawEnvironment`) | the dog's floor gift is a tennis ball (`TENNIS_BALL_PIXELS`) instead of the gift box |
| `packages/core/src/gameEngine.ts`, `GameEngine.kt`, `sidebarProvider.ts`, `CodotchiPlugin.kt`, both registries | `praise(state, { breakWeightGain })`: answering a break call adds `breakNap.weightGain` weight (dog: +5) |
| `vscode/media/sidebar.js` | the dog's break no longer logs "fell asleep"; queued attention-call bubbles are dropped when no call is active and when a dog game starts (`clearStageBubbles`), so a stale call no longer shows mid-Fetch |
| `vscode/tests/unit/minigameArt.test.ts` | tests for the run plans, ball arc, rope and the Pull / Hold rule |
| all manifests, `README.md` | version 2.32.1 |

## v2.32.0

### Changes from v2.31.0 (dog actions - branch feat/dog-actions)

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/GameEngine.kt` | new `fetch` and `tug_of_war` mini-game results. `minigameStatsKey()` maps them to `coin_flip` and `left_right`, so they share those games' happiness, weight and XP; events are `minigame_fetch_*` / `minigame_tug_of_war_*` |
| `vscode/media/sidebar.js`, `sidebar.html` | the dog plays **Fetch** (pick Short / Long, 3 throws, win on 2+ catches; on a miss it fetches the ball anyway) instead of Coin Flip, and **Tug-of-War** (Pull / Ease, 3 rounds, win on 2+) instead of Left / Right. Higher or Lower is unchanged |
| `vscode/media/minigameArt.js` | `drawFetchScene` (ball arc, two bushes, the dog's face) and `drawTugScene` (rope, red marker, goal lines, "YOU" / "GRR"); glyphs Y, S, O, N, U |
| `vscode/media/sidebar.js` | dog food: biscuit-bone floor snacks and a meaty bone at its feet for meals (no bowl). Accepting the dog's gift opens Fetch. A happy dog wags (body wiggle); an idle dog with energy ≥ 70 sometimes chases its tail. The break nap becomes a bone chew: the dog stays awake, chomping a big bone that shrinks through 4 sizes over the 5 minutes; the button reads "Chewing Nm" |
| `vscode/media/customCharacters.js`, `vscode/src/customCharacters.ts`, `pycharm/.../CustomCharacters.kt` | dog: gift "brought you a ball and wants to play fetch! 🎾", pat bubbles, `ignoredBubble` ("*sad whimper*… fine.") and `breakNap` text (started / noWake / over / button) |
| `vscode/src/extension.ts`, `pycharm/.../CodotchiPlugin.kt` | the gift notification uses the pet's sprite type (so every dog gets the fetch text); the break-over notification uses `breakNap.over` |
| `opencode-codotchi/src/index.ts` | the dog's break-over line is "Finished the bone. Back to work!" |
| `vscode/tests/unit/*`, `pycharm/src/test/.../GameEngineTest.kt` | engine, art, registry and webview checks for the dog actions |
| all manifests, `README.md` | version 2.32.0 |

## v2.31.0

### Changes from v2.30.1 (per-stage sprite colours, better bulk import, new dog)

| File | What changed |
|------|-------------|
| `scripts/import_sprites_bulk.js` | `sprite.json` gains `perStagePalette` (auto-detect a palette per stage from its own images) and `palettes.<stage>` (exact per-stage colours); written as `byStage` on the species palette. Species without them are byte-identical |
| `vscode/media/spriteConstants.js`, `sprites.js`, `sidebar.js` | `spriteGetPalette(type, stage)` applies `byStage`; every pet palette lookup passes the stage |
| `scripts/lib/spriteImport.js` | Auto background removal peels framed backgrounds layer by layer (frame, then plain background) and only clears edge-connected pixels, keeping interior whites. Auto palette merges near-identical shades and picks three clearly different colours |
| `scripts/export_sprite_pngs.js`, `scripts/validate_sprites.js` | export per-stage colours as `palettes`; validate `byStage` |
| `scripts/import_sprites_bulk.bat`, `scripts/import_sprites_bulk.ps1` (new) | double-click bulk importer: multi-select file picker, pet name, stage matching, colour / flip / upright options |
| `sprites/dog/*`, `vscode/media/sprites.generated.js` | new dog sprites with per-stage colours; baby drawn 3× larger via `stageScale`; baby image cropped (watermark removed) and its white halo cleaned (`baby.webp` → `baby.png`) |
| `scripts/lib/spriteImport.js` (pockets) | auto background removal also clears enclosed background pockets ≥ 0.2% of the image (`POCKET_SHARE`); small ones such as eye whites stay |
| `scripts/import_sprites_bulk.js` (`stageScale`) | `sprite.json` `stageScale.<stage>` enlarges one stage relative to the others |
| `scripts/import_sprites_bulk.js` (`legs`) | quadruped legs auto-detected per grid near the feet (shadows and floor tails ignored), alternated into two diagonal walk groups and written as `SPRITE_GRID_META.<species>.legs`; `sprite.json` `legs.<gridKey>` overrides; per-grid leg summary in the console |
| `vscode/media/sprites.js` | walk animation uses the detected legs: one group per frame is raised by 3% of the grid height (top rows dropped, so feet stay planted and legs stay joined). Grids without legs keep the old half-and-half 1-row step; dragon (`legFrame -1`) unchanged |
| `vscode/media/sprites.generated.js` | rebuilt with `legs` for cat, dog, dragon, roo |
| `vscode/tests/unit/spriteImportBulk.test.ts`, `webviewAnimations.test.ts` | leg detection, `legs` override and validation; dog legs lift by group per frame |
| `developer_notes/SPRITE_IMPORT.md`, `.opencode/skills/sprite-import/SKILL.md` | document leg detection and the `legs` option |
| `vscode/tests/unit/spriteImportBulk.test.ts` | per-stage palettes, framed backgrounds, distinct colours |
| all manifests, `README.md` | version 2.31.0 |

## v2.30.1

### Changes from v2.30.0 (lighter on CPU and disk - branch speedups)

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.js` | Pet animation loop capped at 30 fps (`ANIM_IDLE_FRAME_MS`), 60 fps for 3 s after input, reactions and bubbles (`boostAnim`); the loop stops entirely when the panel is hidden (`document.hidden` or host `panelVisibility` message), off the game screen or the pet is dead, and restarts via `ensureAnimLoop` on state, screen and visibility changes. Previously it requested a frame at the display refresh rate forever |
| `vscode/src/sidebarProvider.ts` | posts `panelVisibility` on `onDidChangeVisibility` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt`, `CodotchiToolWindow.kt` | `setPanelVisible` forwards tool window visibility to the webview (only on change, re-sent after a reload); `panelVisibilityPayload` |
| `opencode-codotchi/src/ioThrottle.ts` (new), `src/index.ts` | OpenCode-local pet tick saves throttled to every 30 s (`shouldPersistTick`; evolutions and shutdown still save at once); the 3 s sidebar pulse only emits when shown values change (`PulseGate`) |
| `vscode/tests/unit/webviewAnimations.test.ts`, `opencode-codotchi/tests/unit/ioThrottle.test.ts` (new), `pycharm/src/test/kotlin/com/codotchi/BrowserPanelHtmlTest.kt` | frame budget, pause / resume wiring, save throttle and pulse gate |
| all manifests, `README.md` | version 2.30.1 |

Updated constants:

```text
ANIM_IDLE_FRAME_MS: number = 1000 / 30      // sidebar.js idle frame cap
ANIM_BOOST_DURATION_MS: number = 3000       // 60 fps window after interaction
LOCAL_TICK_SAVE_INTERVAL_MS: number = 30_000 // opencode local pet tick saves
```

## v2.30.0

### Changes from v2.29.0 (Boss Battle mini-game - branch feat/boss-battle)

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` (+ synced copies, `claude-codotchi/dist`) | `happinessDeltaForMinigame("boss_battle")` (+10 win / −5 lose); `applyMinigameResult` awards `"boss_battle"` XP on a Boss Battle win; `boss_battle` counts `bossBattleWins` and `minigameWins` and is capped (40/h, 80/day); `champion` no longer `comingSoon`. `PetState.pendingBosses` (unbeaten bosses, oldest first, max `BOSS_QUEUE_MAX`); `awardXp` queues a boss per milestone passed (`isBossMilestone`: 3, 5, 10, then every 5; `bossIdForLevel`) and emits `boss_unlocked`; a Boss Battle win pops the queue, and a result with nothing queued is ignored (`boss_battle_no_boss`); `deserialisePendingBosses` gives old saves at level 3+ one boss of their tier |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt`, `Constants.kt`, `Progression.kt`, `PetState.kt`, `CodotchiPersistence.kt` | Kotlin mirror of the above |
| `vscode/media/bossArt.js` | new: Boss Battle rules as a hidden-stance mind-game (`createBattle(pet, rng, bossId)`, `battleTurn`, `resolveClash`, `clashOutcome`, `bossWeights`, `petBattleStats`, `bossForLevel`, seeded `makeRng`): Attack / Guard / Patch triangle, per-boss habit and rage tables (never shown), anti-spam counter-weighting, combo, Patch fatigue, overtime from round 12; placeholder art for the three bosses, HP bars, hit flash, rage tint, heal sparkle, stance reveal and history strip |
| `vscode/media/sidebar.html`, `sidebar.js` | Boss Battle picker button (hidden until a boss is waiting, shows the count) and panel (Attack / Guard / Patch, HP / round / combo / enraged line, boss stance history, clash log); starts the battle with `pendingBosses[0]`; sends `play` with `game: "boss_battle"`; `boss_unlocked` bubble and log lines; Champion hint |
| `vscode/src/sidebarProvider.ts`, `pycharm/build.gradle.kts`, `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | load / copy / inline `bossArt.js` |
| `vscode/tests/unit/bossArt.test.ts` (new), `gameEngine.test.ts`, `progression.test.ts`, `pycharm/src/test/kotlin/com/codotchi/*Test.kt`, `opencode-codotchi/tests/unit/asciiArt.test.ts`, `claude-desktop-codotchi/tests/tools.test.mjs` | battle rules and balance, rewards, caps, Champion unlock, wiring; unlockable achievement count 16 → 17 |
| `vscode/README.md`, `pycharm/README.md`, `vscode/CHANGELOG.md`, `developer_notes/FEATURES_SEPTEMBER_2026.md` | Boss Battle docs |
| all manifests, `README.md` | version 2.30.0 |

Updated constants:

```text
MINIGAME_BOSS_BATTLE_WIN: number = 10    // totals with play(): win +25
MINIGAME_BOSS_BATTLE_LOSE: number = -5   // totals with play(): lose +10
XP_HOURLY_CAPS = { code: 10, commit: 30, minigame: 20, boss_battle: 40 }
XP_DAILY_CAPS  = { code: 40, commit: 90, call: 100, minigame: 50, boss_battle: 80 }
XP_COUNTERS.boss_battle = ["bossBattleWins", "minigameWins"]
BOSS_IDS = ["syntax_wraith", "nullpointer_demon", "stackoverflow_behemoth"]
BOSS_QUEUE_MAX: number = 3
bossAccessFor(devMode, codotchi.devModeBossBattle, codotchi.devModeBossBattleAlways) = "off" | "queue" | "always"
isBossMilestone(level) = level 3, 5, 10, 15, 20, ...
// bossArt.js - a hidden-stance mind-game: Attack beats Patch, Patch beats Guard, Guard beats Attack
Pet: HP 32 + 2/level (× health mod), attack 8–12 + 0.5/level (× energy mod),
     reflect 60% (× discipline mod, max 90%), Patch heals 25% max HP (× happiness mod)
Care mod: 0.8 + 0.4 × stat/100
Clash: winning Attack ×1.8 (cancels a Patch); winning Guard reflects the boss's roll; winning Patch heals
     with no fatigue; ties: Attack/Attack ×0.5 each, Guard/Guard nothing, Patch/Patch ×0.5 heal each
Combo: 2+ wins in a row → next win ×1.25 (both sides). Fatigue: each Patch heals ×0.75 the last
Overtime: from round 12 both take 3 (+1 per round); both at 0 = loss. Rage below 40% boss HP
Spam: +35 weight per repeat on the counter to the pet's most-used stance in its last 4 rounds
Bosses (min level, HP, attack, reflect, boss Patch 12% max HP):
     Syntax Wraith (1, 44, 8–12, 0.8), NullPointer Demon (5, 50, 7–11, 0.7),
     StackOverflow Behemoth (10, 48, 7–11, 0.8); +3 HP and +0.2 attack per pet level above 1
```

---

## v2.29.0

### Changes from v2.28.0 (XP, levels, achievements and daily challenges - branch feat/xp-levels-bosses)

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` (+ synced copies) | `PetState` gains `schemaVersion`, `petXp`, `petLevel`, `trainer` (`TrainerProgress`, with daily and hourly XP buckets) and `dailies` (`DailyChallenges`); `awardXp(state, source, now, answeredCall)`, `levelProgress()`, `xpToNextLevel()`, `ACHIEVEMENTS` (20, each with a `path` and optional `comingSoon`), `achievementProgress()`, `progressionMessage()`, `deserialiseTrainer()`; care actions pay XP only when they answer a call (`"call"` source, `callsAnswered` counter); `DAILY_CHALLENGES`, `pickDailyChallenges()` (FNV-1a seeded from date + pet), `dailiesView()`, `currentStreak()` (weekdays only), `deserialiseDailies()`; `createPet(..., trainer)` carries trainer progress to the next pet and starts fresh dailies; old saves migrate to schema 1 |
| `packages/core/src/asciiArt.ts` (+ synced copies) | `buildStatusBlock()` shows pet / trainer level, trainer XP bar, latest achievements and (with `dailies` + `spawnedAt`) today's challenges and the streak |
| `pycharm/src/main/kotlin/com/codotchi/engine/Progression.kt` | new: Kotlin mirror of the progression and daily-challenge code |
| `pycharm/src/main/kotlin/com/codotchi/engine/PetState.kt`, `GameEngine.kt`, `CodotchiPersistence.kt` | progression and daily-challenge fields, call-only care XP, save/load |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | new game keeps trainer progress; notification on achievement unlock / trainer level-up / daily challenge |
| `vscode/src/extension.ts`, `sidebarProvider.ts`, `persistence.ts` | notification on unlock / level-up; trainer also saved under `codotchi.trainer` so New Game keeps it |
| `vscode/media/sidebar.html`, `sidebar.css`, `sidebar.js` | level line (with streak), trainer XP bar, Today section, Coder / Keeper achievement tabs with progress bars and greyed coming-soon entries, `level_up` reaction, level / achievement / challenge bubbles and log lines |
| `vscode/src/sidebarProvider.ts`, `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | `stateUpdate` carries `dailies` (`dailiesView()`) |
| `claude-desktop-codotchi/src/tools.ts` | level line (with streak), today's challenges and unlock messages under the pet |
| `opencode-codotchi/src/index.ts` | passes progression and dailies to the status block |
| `vscode/tests/unit/progression.test.ts`, `pycharm/src/test/kotlin/com/codotchi/ProgressionTest.kt`, `opencode-codotchi/tests/unit/asciiArt.test.ts`, `claude-desktop-codotchi/tests/tools.test.mjs` | new tests: caps, call-only XP, level curve, challenge picks / resets, weekday streak, old saves, TS / Kotlin / webview parity |
| `vscode/package.json`, `CodotchiSettings.kt`, `CodotchiConfigurable.kt` | beta toggle `codotchi.enableLevels` / "Levels, achievements and daily challenges (beta)", default off; `stateUpdate` carries `levelsEnabled`; IDE progression toasts gated on it. XP keeps being tracked while off |
| `packages/core/src/asciiArt.ts`, `opencode-codotchi/src/index.ts`, `claude-codotchi/scripts/*.mjs`, `claude-desktop-codotchi/src/state.ts`, `tools.ts` | progression output only with `levels: true` (`"levelsEnabled": true` in `codotchi-config.json`, `CODOTCHI_LEVELS=true` for Claude Desktop) |
| `vscode/media/sidebar.js` | `UNLOCK_HINTS` / `DAILY_HINTS` "How:" lines; progression UI, bubbles, log lines and hop hidden unless `levelsEnabled` |
| `deserialiseTrainer()` / `trainerFromRaw()` | drop retired achievement ids (`caretaker`) and XP buckets that are uncapped or over the new caps |
| all manifests, `README.md` | version 2.29.0 |

Updated constants:

```text
SCHEMA_VERSION: number = 1
XP_AMOUNTS = { code: 2, commit: 15, call: 10, care: 0, snack: 0, clean: 0, cure: 0, minigame: 10, evolve: 30, debug: 10, boss_kill: 50, boss_battle: 40 }
XP_ACHIEVEMENT_BONUS: number = 50
XP_HOURLY_CAPS = { code: 10, commit: 30, minigame: 20 }              // per local clock hour
XP_DAILY_CAPS  = { code: 40, commit: 90, call: 100, minigame: 50 }   // per local day
NIGHT_OWL_END_HOUR: number = 5
xpToNextLevel(level) = round(50 × level^1.5)
DAILY_CHALLENGE_XP: number = 25
DAILY_ALL_DONE_BONUS: number = 25
```

---

## v2.28.0

### Changes from v2.27.4 / OpenCode v2.27.5 (remove sponsor section — branch chore/remove-sponsor-section)

| File | What changed |
|------|-------------|
| `vscode/README.md`, `pycharm/README.md`, `opencode-codotchi/README.md` | docs: removed "Sponsor this project" section (Buy Me a Coffee + Liberapay); content remains in `developer_notes/SPONSOR.md` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | removed sponsor block from `<description>`; version → 2.28.0 |
| all manifests (`vscode`, `pycharm`, `claude-codotchi`, `claude-desktop-codotchi`, `opencode-codotchi`) | version → 2.28.0 |

Artifacts (VSIX, PyCharm zip, plugin zips) and root README download links not yet updated — will be done at the next release.

---

## OpenCode plugin v2.27.5 (OpenCode only; other plugins stay at 2.27.4)

### Changes from v2.27.4 (OpenCode daily cost — branch fix/opencode-daily-cost)

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/usageBackfill.ts` | BUGFIX-203: new `queryDailyUsageFromDb()` reads `opencode.db` directly (`bun:sqlite`, then `node:sqlite`); `defaultOpencodeDbPath()`; queries prefilter on indexed `time_created` and add a v2-only fallback |
| `opencode-codotchi/src/index.ts` | BUGFIX-203: Track A uses the direct read (`opencode db` was removed in OpenCode 2); `refreshDailyFromDb()` re-syncs on `session.idle`; DB writes tagged `source: "db"`; cross-window sync only accepts a lower total from a DB write |
| `opencode-codotchi/tests/unit/usageBackfill.test.ts` | query shape, real SQLite totals, missing DB, path tests |
| `opencode-codotchi/package.json`, `README.md` | version 2.27.4 → 2.27.5 (OpenCode only) |

Updated constants:

```
DB_REFRESH_MIN_INTERVAL_MS: number = 30_000   // min gap between idle DB re-syncs
```

---

## v2.27.4

### Changes from v2.27.3 (break timer no longer restarts — branch fix/break-timer-no-reset)

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/GameEngine.kt`, `Constants.kt` | BUGFIX-199: `ticksSinceLastBreakCall` no longer reset by deep idle or by the call firing; only `praise()` answering a break call resets it, so an ignored reminder re-fires after its expiry cooldown |
| `vscode/tests/unit/gameEngine.test.ts`, `pycharm/.../GameEngineTest.kt` | tests |
| `developer_notes/vscode/FEATURES.md`, READMEs, `plugin.xml` | docs |
| all manifests, `README.md`, `vscode/CHANGELOG.md`, `plugin.xml` change-notes | version 2.27.3 → 2.27.4 |
| `opencode-codotchi/src/index.ts`, `opencode-codotchi/src/v2Events.ts` | BUGFIX-200: OpenCode 2.0 support. Default export is now `{ id, setup, server }` (V2 calls `setup`, V1 ≥ 1.18.29 calls `server`); V2 events translated to the V1 handler; `experimental.text.complete` speech bubbles removed (no V2 hook); timers/watchers disposed on unload (branch feat/opencode-v2-plugin) |
| `opencode-codotchi/tests/unit/pluginContract.test.ts` | V2 loader-contract, setup and event-translation tests |
| `packages/core/src/asciiArt.ts` (+ synced copies), `opencode-codotchi/src/index.ts` | BUGFIX-202: pet swaps only per sent message (deduped by message ID) or every 5 min; status rounds stats, shows `Stugotchi` not `stu`, prints each pet once |
| `opencode-codotchi/tests/unit/asciiArt.test.ts` | rounding, sprite label and status tests |
| `opencode-codotchi/opencode-codotchi-2.27.4.zip` | Rebuilt distributable zip for v2.27.4 (local artifact, not committed) |

---

## v2.27.3

**New state field:** `diedAt` (Unix ms of the death tick, 0 while alive; not part of the seal). **Leaderboard:** a re-submitted death only replaces the stored row if it is *earlier*.

### Changes from v2.27.2 (real death times — branch fix/leaderboard-no-legacy-badge)

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/GameEngine.kt`, `PetState.kt` | BUGFIX-198: `diedAt` set on the death tick (health or old age), serialised; a dead save without it gets the load time once |
| `vscode/src/extension.ts`, `vscode/src/sidebarProvider.ts`, `pycharm/.../CodotchiPlugin.kt`, `CodotchiPersistence.kt` | in-memory `lastRunDiedAt` removed; high score and submissions use `state.diedAt`; VS Code auto-submit fires only on the death tick, not on every reload |
| `.github/scripts/leaderboard-validate.mjs` | same run keeps its earliest `diedAt`; later resubmissions rejected |
| `leaderboard/index.html` | *legacy* badge removed |
| `leaderboard/scores.json` (leaderboard branch) | Scrambled Shmegg and Yharooer's Codotchi restored to their real death times |
| `vscode/tests/unit/gameEngine.test.ts`, `integrity.test.ts`, `pycharm/.../GameEngineTest.kt`, `PersistenceIntegrityTest.kt` | tests |
| all manifests, `README.md`, `vscode/CHANGELOG.md`, `plugin.xml` change-notes | version 2.27.2 → 2.27.3 |

---

## v2.27.2

### Changes from v2.27.1 (Timagotchi / Stugotchi names, push live progress — branch feature/stugotchi-name)

| File | What changed |
|------|-------------|
| `vscode/src/customCharacters.ts`, `vscode/media/customCharacters.js`, `pycharm/.../CustomCharacters.kt` | gift message and run/sticker toasts say "Timagotchi" / "Stugotchi" instead of "Tim" / "Stu" |
| `customCharacters.ts`, `customCharacters.js`, `CustomCharacters.kt`, `vscode/media/sidebar.js`, `vscode/src/statusBarText.ts` | new optional `characterLabel`: the info line and status bar tooltip show "Timagotchi" / "Stugotchi" instead of the sprite keys "Tim" / "Stu" |
| `packages/core/src/integrity.ts` (+ synced copies), `pycharm/.../Integrity.kt` | BUGFIX-194: "unverified" (pre-2.27) pets are no longer blocked from live progress or submission |
| `vscode/media/sidebar.js`, `sidebar.css` | a blocked pet's live button reads "Live progress unavailable" with the reason underneath, and looks disabled |
| `vscode/tests/unit/liveProgress.test.ts` (new), `pycharm/.../LiveProgressTest.kt` (new), `integrity.test.ts`, `IntegrityTest.kt` | live progress always works for an eligible pet in both IDEs |
| `vscode/src/extension.ts`, `pycharm/.../CodotchiPlugin.kt` | BUGFIX-195: attention-call toasts fire once per tick, not again on every re-broadcast (live toggle, live push, sign-in) |
| all manifests, `README.md` | version 2.27.1 → 2.27.2 |

### Server-side follow-up (no plugin change — branch fix/leaderboard-accept-legacy)

| File | What changed |
|------|-------------|
| repo secret | BUGFIX-196: `LEADERBOARD_HMAC_KEY` set; every submission had been rejected with "server key not configured" |
| `.github/scripts/leaderboard-validate.mjs` | BUGFIX-197: unsigned v1 bodies from pre-2.27.2 clients accepted as legacy (`verified: false, legacy: true`), still age/timing-checked; signed bodies unchanged |
| `.github/workflows/process-leaderboard-live.yml`, `process-leaderboard.yml` | keep legacy live entries in `live.json`; comments |
| `leaderboard/index.html` | legacy live pets shown on both tables; *legacy* badge and its explainer removed (old scores no longer tagged either) |
| `vscode/tests/unit/integrity.test.ts` | legacy acceptance, key, bad-sig and username tests |
| `developer_notes/adr/2026-10-07-leaderboard-integrity.md`, `developer_notes/leaderboard/ADMIN.md` | amendment; how a missing key shows up |

---

## v2.27.1

**New constants:** `MINIGAME_BLACKJACK_WIN = 10`, `MINIGAME_BLACKJACK_PUSH = 0`, `MINIGAME_BLACKJACK_LOSE = -10`. **New minigame result:** `"push"` (blackjack only). **New webview message fields:** `floorSnacks` on `feed` (snack), `cravingItem` on `stateUpdate`.

### Changes from v2.27.0 (Tim & Stu actions — branch feature/tim-stu-actions)

| File | What changed |
|------|-------------|
| `vscode/src/customCharacters.ts`, `vscode/media/customCharacters.js`, `pycharm/.../CustomCharacters.kt` | `patCall` (call / answered / expired / status text) and `snackCravings`: Tim wants a run and craves a tea; Stu wants stickers and craves a pint or some salmon |
| `vscode/src/cravingItem.ts` (new), `pycharm/.../CravingItem.kt` (new) | random craved item, memoised per craving so toast, status bar and webview agree |
| `vscode/src/extension.ts`, `statusBarText.ts`, `sidebarProvider.ts`, `pycharm/.../CodotchiPlugin.kt`, `StatusBarText.kt`, `CodotchiBrowserPanel.kt` | pat-call / craving text overrides; `cravingItem` sent to the webview; break reminder text no longer tells you to praise the pet |
| `vscode/media/sidebar.js` | run / sticker call text, craving item text and matching floor snack; Tim and Stu answer with their own bubbles; Stu's Coin Flip button plays Blackjack; Tim's run lap; Stu's sticker prop; snack presses report `floorSnacks` |
| `vscode/media/sidebar.html` | `#mg-blackjack` panel (Hit / Stand) |
| `vscode/media/minigameArt.js` | `A J Q K` glyphs, suit pips, `drawPlayingCard`, `drawBlackjackTable`, `blackjackTotal`, `blackjackOutcome` |
| `vscode/media/sprites.js` | tim / stu grids centred (BUGFIX-193); `renderSpriteGrid` centres the rounded grid in the box; `spritePat.runLap / usesHand / durationMs / pickProp / drawProp`, `dust` and `sticker` particles; Tim and Stu get no hand or hearts |
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/GameEngine.kt`, `Constants.kt` | `blackjack` minigame (win / push / lose) |
| `vscode/src/sidebarProvider.ts`, `pycharm/.../CodotchiPlugin.kt` | BUGFIX-192: `startSnack` uses the webview's floor count |
| `vscode/tests/unit/customCharacterText.test.ts` (new), `minigameArt.test.ts`, `webviewAnimations.test.ts`, `spriteData.test.ts`, `gameEngine.test.ts`, `pycharm/.../StatusBarTextTest.kt`, `GameEngineTest.kt` | tests |
| all manifests, `README.md` | version 2.27.0 → 2.27.1 |

---

## v2.27.0

**New state fields:** `devModeEverUsed` (sticky), `leaderboardIneligible` (`""` / `"tampered"` / `"unverified"`). **State file:** top-level `seal` (VS Code / OpenCode / Claude Desktop `state.json`, PyCharm `state.json` + `petStateSeal` in `codotchi.xml`). **Leaderboard issues:** `schemaVersion` 2 with `clientVersion` + `sig`; v1 is rejected. **Physics floor:** 240 s/day → 720 s ÷ agingMultiplier per pet type, 10% slack. **New secret:** `LEADERBOARD_HMAC_KEY` (see `developer_notes/leaderboard/ADMIN.md`). ADR: `developer_notes/adr/2026-10-07-leaderboard-integrity.md`.

### Changes from v2.26.3 (leaderboard integrity — branch feature/leaderboard-integrity)

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` | `devModeEverUsed` set by any dev-mode tick (incl. break naps), never cleared; `leaderboardIneligible`; both serialised |
| `packages/core/src/integrity.ts` (new) | `sealPayload` / `sealState` / `sealSerialisedState` / `verifySeal`, `leaderboardBlockedReason`, `submissionPayload` / `signSubmission` (HMAC-SHA256) |
| `packages/core/fixtures/integrity-vector.json` (new) | shared test vector pinning the seal and signature text across TS, Kotlin and the workflow |
| `scripts/sync-core.mjs`, `.gitignore` | copies `integrity.ts`; writes gitignored `src/leaderboardKey.ts` from `CODOTCHI_LEADERBOARD_KEY` / `.leaderboard-key` |
| `vscode/src/persistence.ts` | seal on save (file + globalState), verify on load |
| `vscode/src/sidebarProvider.ts` | submit / auto-submit / live push refuse ineligible pets; signed v2 payloads; `leaderboardBlockedReason` to the webview |
| `vscode/media/sidebar.js` | Submit and Push live progress greyed out with the reason; dead PyCharm `browser_opened` path removed |
| `opencode-codotchi/src/index.ts`, `claude-desktop-codotchi/src/state.ts` | verify the seal on load, re-seal on save |
| `pycharm/.../Integrity.kt` (new), `PetState.kt`, `GameEngine.kt`, `CodotchiPersistence.kt`, `CodotchiPlugin.kt`, `CodotchiBrowserPanel.kt`, `LeaderboardSubmitter.kt`, `build.gradle.kts` | PyCharm parity; Gradle `generateLeaderboardKey` task; dead `buildLeaderboardIssueUrl` removed |
| `.github/scripts/leaderboard-validate.mjs` (new) | signature check (fails closed without the secret), per-type physics floor, stage bounds, whitelisted entries |
| `.github/workflows/process-leaderboard*.yml` | use the validator; `verified: true`; unverified live entries pruned; issue text no longer inside `${{ }}` in github-script (script-injection fix) |
| `leaderboard/index.html` | *legacy* badge for pre-2.27.0 scores; only verified live entries; fair-play text |
| `vscode/tests/unit/integrity.test.ts` (new), `pycharm/.../IntegrityTest.kt`, `PersistenceIntegrityTest.kt` (new), `GameEngineTest.kt` | vector, tamper / unverified / sticky, dev-mode flag, validator cases |
| `README.md`, `pycharm/README.md`, `plugin.xml`, `vscode/CHANGELOG.md`, `developer_notes/leaderboard/ADMIN.md`, ADR | docs |
| all manifests, `README.md` | version 2.26.3 → 2.27.0 |

---

## v2.26.3

**Updated constants:** live-entry stale window 30 days → 48 h (`LIVE_STALE_MS` in `claude-codotchi/scripts/state.mjs`, `LIVE_STALE_MS_OC` in OpenCode, `staleMs` in PyCharm), matching `leaderboard/index.html`.

### Changes from v2.26.2 (leaderboard rank/total — branch fix/v2.26.3-leaderboard-rank)

| File | What changed |
|------|-------------|
| `claude-codotchi/scripts/state.mjs` | BUGFIX-191: `computeLiveRank(scores, live, me, now)` — 48 h live window, stage-then-ageDays order, own entry excluded by `spawnedAt` |
| `claude-codotchi/scripts/statusline.mjs` | rank line uses `computeLiveRank` |
| `pycharm/.../CodotchiPlugin.kt` | `fetchLiveRankAsync` — 48 h window, no age extrapolation, own entry also excluded by `spawnedAt` |
| `opencode-codotchi/src/index.ts` | `refreshLiveRank(me)` — same rules as Claude, plus stage ordering |
| `vscode/src/sidebarProvider.ts` | `fetchLiveRank` also excludes own entry by `spawnedAt` |
| `claude-codotchi/tests/integration/liveRank.test.mjs` (new), `claude-codotchi/package.json` | rank 3 of 12 on the bug-report snapshot; stale, self and stage cases |
| `vscode/CHANGELOG.md`, `plugin.xml` | 2.26.3 notes |
| `developer_notes/BUGFIXES.md` | BUGFIX-191 |
| all manifests, `README.md` | version 2.26.2 → 2.26.3 |

---

## v2.26.2

**New constants (tickLease.ts):** `TICK_LEASE_MS` 7 500 (2.5 ticks). **State file:** VS Code's `state.json` gains a top-level `writerId` (`<pid>-<8 hex>` per window).

### Changes from v2.26.1 (status bar ⚠ stuck after answering — branch fix/v2.26.2-ai-mode-ticker)

| File | What changed |
|------|-------------|
| `vscode/src/tickLease.ts` (new) | BUGFIX-189: `anotherWindowOwnsTick(stamp, myWriterId, now)` — true while a different window (with a writerId) saved the state file within `TICK_LEASE_MS`; terminal-plugin write-backs and older builds have no writerId and never take the tick |
| `vscode/src/persistence.ts` | `WRITER_ID` per window, written as `writerId` on every save; `readStateFileStamp()` |
| `vscode/src/extension.ts` | `runOneTick` in AI mode follows the file (`reloadAndRefreshUI(false)`) instead of ticking while another window owns the tick; `reloadAndRefreshUI(resetMeals)` keeps the meal count when following |
| `pycharm/.../CodotchiPlugin.kt`, `CodotchiStatusWidget.kt`, `CodotchiStatusWidgetFactory.kt` | BUGFIX-190: `statusWidgets` list (one widget per project window) replaces the single `statusWidget`; `registerStatusWidget` / `unregisterStatusWidget` (on dispose); every broadcast updates all widgets |
| `vscode/tests/unit/tickLease.test.ts` (new), `statusBarText.test.ts`, `vscode/package.json` | lease rules and wiring; PyCharm updates every widget and drops closed ones |
| `vscode/CHANGELOG.md`, `plugin.xml` | 2.26.2 notes |
| `developer_notes/BUGFIXES.md` | BUGFIX-189, BUGFIX-190 |
| all manifests, `README.md` | version 2.26.1 → 2.26.2 |

---

## v2.26.1

**Updated constants (backgroundArt.js):** `SKY_KEYS` dawn: 07:00 first light · 07:30 sunrise · 09:00 sunrise held · 09:30 golden morning · 10:00 pastel (was 07:00 / 08:00 / 09:00 / 10:00) · `DARK_KEYS` [0,1] [6,1] [8.5,0] [16.5,0] [21.5,1] (was [6.5,1] [9,0])

### Changes from v2.26.0 (sunrise lasts until 10:00 — branch fix/v2.26.1-longer-sunrise)

| File | What changed |
|------|-------------|
| `vscode/media/backgroundArt.js` | BUGFIX-188: the scenic sunrise is held from 07:30 to 09:00 and ends at 10:00, the same as the legacy dawn stage; the darkness ramp ends at 08:30 |
| `vscode/tests/unit/backgroundArt.test.ts` | full sunrise at 07:30, 08:00 and 09:00; warm at 09:45; blue from 10:00; fully light by 09:00 |
| `vscode/CHANGELOG.md`, `plugin.xml` | 2.26.1 notes |
| `developer_notes/BUGFIXES.md` | BUGFIX-188 |
| all manifests, `README.md` | version 2.26.0 → 2.26.1 |

---

## v2.26.0

**Changed constants (gameEngine):** `BREAK_NAP_TICKS` 60 → 100 (5 min) · `MEDICINE_DOSES_TO_CURE` (3) now exported. **New events:** `meal_refused_sick`, `snack_refused_sick`, `play_refused_sick`, `break_nap_no_wake`. **New setting:** `codotchi.statusBarEnabled` (default true).

### Changes from v2.25.6 (sickness UX, status bar ⚠, locked 5-minute break nap — branch feat/v2.26.0-sick-statusbar-nap)

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/GameEngine.kt`, `Constants.kt` | BUGFIX-186: `feedMeal` / `startSnack` / `play` refuse while sick; `wake()` refuses during a break nap (`break_nap_no_wake`) instead of ending it; `tickBreakNap` regenerates energy at the sleeping rate (no auto-wake); nap 3 → 5 min |
| `packages/core/src/asciiArt.ts` (+ synced copies), `vscode/src/extension.ts`, `CodotchiPlugin.kt` | break-call text says 5 minutes |
| `vscode/media/sidebar.js`, `sidebar.html` | Feed / Snack / Play greyed out while sick; `#medicine-left` doses badge; Sleep/Wake shows "Napping Nm" and is disabled during a break nap; text for the new events |
| `vscode/src/sidebarProvider.ts`, `CodotchiPlugin.kt` | minigame result skipped on `play_refused_sick` |
| `vscode/src/statusBarText.ts` (new), `statusBar.ts`, `extension.ts`, `package.json` | ⚠ prefix + call line in the tooltip during attention calls; `codotchi.statusBarEnabled` (General, order 5; later General orders shifted by 1) hides the item, re-applied on config change |
| `pycharm/.../StatusBarText.kt` (new), `CodotchiStatusWidget.kt`, `CodotchiSettings.kt`, `CodotchiConfigurable.kt` | same ⚠ / tooltip (plus the "⚠ Sick!" line PyCharm lacked); `statusBarEnabled` checkbox in General |
| `claude-codotchi/scripts/action.mjs` | BUGFIX-187: wake calls `wake()` and reports the nap; too-sick messages; medicine doses left; string event checks |
| `claude-desktop-codotchi/src/tools.ts` | refusal speech for sick feed / snack / play and the nap; meal counter and snack eat keyed off the success events |
| `opencode-codotchi/src/index.ts` | too-sick early-outs for feed / snack / play |
| tests | `vscode/tests/unit/gameEngine.test.ts`, `statusBarText.test.ts` (new), `criticalStatNotifier.test.ts`; `pycharm/.../GameEngineTest.kt`, `StatusBarTextTest.kt` (new); `claude-codotchi/tests/integration/sickAndNap.test.mjs` (new); `claude-desktop-codotchi/tests/tools.test.mjs` |
| `vscode/README.md`, `pycharm/README.md`, `plugin.xml`, `vscode/CHANGELOG.md` | sick actions, 5-minute nap, status bar ⚠; 2.26.0 notes |
| `developer_notes/vscode/FEATURES.md`, `FEATURES_SEPTEMBER_2026.md`, `BUGFIXES.md` | §6.4 / §10 / §12 ticked; BUG-S04 fixed; BUGFIX-186, BUGFIX-187 |
| all manifests, `README.md` | version 2.25.6 → 2.26.0 |

---

## v2.25.6

### Changes from v2.25.5 (PyCharm GitHub sign-in help — branch fix/v2.25.6-pycharm-signin-help)

| File | What changed |
|------|-------------|
| `pycharm/.../CodotchiPlugin.kt` | device-code request failures now include GitHub's `error_description` (e.g. "Device Flow must be explicitly enabled") instead of a bare HTTP code; token polling reads `errorStream` on a 4xx, so GitHub's error is shown instead of being lost to an exception; the sign-in failed notification gains a **Sign-in help** action; `startLeaderboardSignIn()` takes an optional failure callback |
| `pycharm/.../LeaderboardSubmitter.kt` | new `GITHUB_SIGN_IN_HELP_URL` (pycharm/README.md#github-sign-in-help) |
| `pycharm/.../CodotchiConfigurable.kt` | **Sign-in help** link under the Leaderboard sign-in buttons; the status label shows the failure instead of staying on "Opening browser…" |
| `pycharm/README.md`, `plugin.xml` | new "GitHub sign-in help" section: what users do, plus troubleshooting; 2.25.6 change notes |
| `developer_notes/BUGFIXES.md` | BUGFIX-185 |
| all manifests, `README.md` | version 2.25.5 → 2.25.6 |

---

## v2.25.5

**Updated constants (backgroundArt.js):** `SKY_KEYS` gain a mirrored sunrise (07:00 first light · 08:00 sunrise · 09:00 golden morning · 10:00 pastel), dusk now fades to night at 22:00 · `DARK_KEYS` [0,1] [6.5,1] [9,0] [16.5,0] [21.5,1] · `SUNRISE`/`SUNSET` 7 / 19 (was 6 / 18.5) · `getTimeOfDay()` uses the legacy buckets dawn 07–10 · morning 10–13 · afternoon 13–16 · sunset 16–19 · dusk 19–22 · night 22–07. **New constants (sidebar.js):** `SNACK_SCALE` 3 (was 2) · `SNACK_HALF_W` 8 · `POO_SCALE` 3 (was 2)

### Changes from v2.25.4 (snack/poo visibility, one autumn pumpkin, sunrise — branch feat/v2.25.5-snack-visibility)

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.js` | snacks and poos drawn at scale 3; new `drawGridOutline` puts a 1-px outline round snacks, the gift box (dark) and poos (light); the snack chase / eat checks aim at `item.x + SNACK_HALF_W`; snack spawn range keeps 24 px clear of the right edge |
| `vscode/media/backgroundArt.js` | autumn `layout()` places one pumpkin — just inside the right-hand tree when wide, at the left margin when narrow; mirrored sunrise keyframes, new darkness ramp and sun hours; `getTimeOfDay` uses the legacy buckets and `legacyTimeOfDay` delegates to it |
| `vscode/tests/unit/backgroundArt.test.ts` | legacy-aligned buckets, sunrise mirrors sunset, morning checks moved to 10–14, fairy lights off from 13; one side pumpkin; snack/poo scale, outline and centre-aim checks |
| `vscode/package.json`, `vscode/README.md`, `pycharm/README.md`, `plugin.xml`, `vscode/CHANGELOG.md` | sunrise in the time-of-day prose; 2.25.5 notes |
| all manifests, `README.md` | version 2.25.4 → 2.25.5 |

---

## v2.25.4

**New constants (gameEngine):** `BREAK_NAP_TICKS` 60 (3 min) · **Changed:** `FEED_MEAL_HUNGER_BOOST` 20 → 15

### Changes from v2.25.1 (break nap, smaller meals, developer settings group, legacy background style — branch feat/v2.25.4-break-nap)

| File | What changed |
|------|-------------|
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/GameEngine.kt`, `Constants.kt`, `PetState.kt`, `CodotchiPersistence.kt` | new `breakNapTicksRemaining` state field; `praise()` answering a break call starts a 60-tick nap; `tick()` short-circuits to `tickBreakNap` (stats, counters and attention timers frozen, aging continues at the sleeping rate ignoring idle, wakes with `break_nap_over`); `wake()` clears it; `applyOfflineDecay` skips decay for the remaining nap and wakes if it ran out |
| same engine files | `FEED_MEAL_HUNGER_BOOST` 20 → 15; Kotlin feed boosts use `roundToInt()` to match TS `Math.round` |
| `vscode/src/extension.ts`, `pycharm/.../CodotchiPlugin.kt`, `vscode/media/sidebar.js`, `opencode-codotchi/src/index.ts`, `packages/core/src/asciiArt.ts` | `break_nap_over` notification / log text; break-call text mentions the 3-minute nap; sidebar treats `break_nap_over` as waking |
| `vscode/package.json` | main settings category renamed "Codotchi" → "General" so "Developer" is a separate child in the Settings tree; dev descriptions prefixed "(Developer)" |
| `vscode/README.md`, `pycharm/README.md`, `plugin.xml`, `Cat_example.png` (new) | Preview screenshot is now the cat example (`example_skippy.png` stays at the root for older published listings) |
| `vscode/media/backgroundArt.js` | `drawLegacyBackground(ctx, W, H, mode, date, backdrop)` and `legacyTimeOfDay(date)`: the pre-2.25 tint-and-props background ported verbatim from the old `sidebar.js` (base fill included) |
| `vscode/media/sidebar.js`, `sidebar.html`, `vscode/src/sidebarProvider.ts`, `vscode/package.json`, `pycharm/.../CodotchiSettings.kt`, `CodotchiConfigurable.kt`, `CodotchiBrowserPanel.kt` | new `codotchi.backgroundStyle` setting (`scenic` default / `legacy`), "Background style:" combo in PyCharm; main-section setting orders renumbered |
| `vscode/media/sprite_preview.html` | Style picker (Scenic / Legacy) in the background preview |
| `vscode/tests/unit/backgroundArt.test.ts` | legacy buckets, base fill, seasonal colours, plain strip, static frame, wiring |
| all manifests, `README.md` | version 2.25.1 → 2.25.4 |

---

## v2.25.1

**Updated constants (backgroundArt.js):** `RAIN_MS` 3 min · `RAIN_CHANCE` 0.18 · `RAINBOW_MS` 75 s · `SNOW_MS` 4 min · `SNOW_CHANCE` 0.4 · `CRITTERS` bird / butterfly / bee / fireflies (window 90–150 s, chance 0.2–0.35); `VEIL` [day, night] subtle 0.45 / 0.15 · medium 0.10 / 0.05 · vivid 0 / 0; `getTimeOfDay()` buckets now dawn 06–08 · morning 08–12 · afternoon 12–16 · sunset 16–19 · dusk 19–21 · night 21–06 (was 07–10 · 10–13 · 13–16 · 16–19 · 19–22 · 22–07)

### Changes from v2.24.3 (seasonal pixel-art backgrounds and a brighter, blended sky — branch feat/background-art-polish)

| File | What changed |
|------|-------------|
| `vscode/media/backgroundArt.js` (new) | `window.backgroundArt`: `getActiveSeason(mode, date)`, `getTimeOfDay(date)`, `skyColours(date)` (8 opaque bands blended between hourly keyframes; soft pastel morning, gentle daytime gradient, golden hour from 16:00 and sunset at 17:30; sun crosses 06:00–18:30), `darkness`, `lightsOn`, `weather` (spring showers + rainbow, winter snow spells), `critter` (rare bird / butterflies / bee / fireflies), seeded cached `layout`, `drawBackground(ctx, W, H, mode, date)`. fillRect-only grids for sun, moon, clouds, blossom / leafy / autumn / bare trees, snowy pine with fairy lights, snowman, flowers, sunflowers, pumpkins, toadstools, picnic blanket, beach ball, icicles and drifts |
| `vscode/media/sidebar.js` | old `getActiveSeason` / `getTimeOfDay` / `drawBackground` removed (~270 lines); `drawEnvironment` fills the pet colour then calls `backgroundArt.drawBackground`; the `#243444` daytime base override is gone |
| `vscode/media/sidebar.html`, `vscode/src/sidebarProvider.ts`, `pycharm/build.gradle.kts`, `pycharm/.../CodotchiBrowserPanel.kt` | load / inline `backgroundArt.js` after `minigameArt.js` |
| `vscode/media/sprite_preview.html`, `vscode/src/spritePreviewPanel.ts`, `pycharm/.../SpritePreviewBrowserPanel.kt` | background preview canvas with season, hour, size and event pickers |
| `vscode/tests/unit/backgroundArt.test.ts` (new), `vscode/package.json` | season / bucket / sky-continuity / bright-morning / lights / weather / critter / drawing / wiring tests; added to `npm test` |
| `vscode/package.json` | `codotchi.background` enum descriptions describe the new scenes |
| `vscode/package.json`, `sidebarProvider.ts`, `sidebar.html`, `sidebar.js`, `pycharm/.../CodotchiSettings.kt`, `CodotchiConfigurable.kt`, `CodotchiBrowserPanel.kt` | new `codotchi.backgroundOpacity` (subtle / medium / vivid, default medium) and `codotchi.backgroundAnimations` (default on; reduced motion forces off) settings, passed to `drawBackground` as `{ opacity, backdrop, animate }`; VS Code setting orders renumbered 1..n |
| `vscode/media/backgroundArt.js` | `VEIL` / `veilAlpha`: backdrop veil over the scene before the particles; `animate: false` draws one fixed frame with no weather, particles or critters |
| `vscode/README.md`, `pycharm/README.md`, `plugin.xml`, `vscode/CHANGELOG.md` | "Seasons and time of day" feature; 2.25.1 notes |
| `developer_notes/vscode/FEATURES.md`, `FEATURES_2.md`, `FEATURES_SEPTEMBER_2026.md` | background art polish ticked off; day / night cycle notes |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json`, `README.md` | version 2.24.3 → 2.25.1 |

---

## v2.24.3

**Updated constants:** `attentionCallRateDivisor` fast 3.0 · medium 4.5 · slow 6.0 (was 1.5 · 2.25 · 3.0); `REACTION_DURATIONS.fed_meal` 1000 ms (was 500); `DEVICE_GAP` 3 prop-pixels (was 1); `PAT_HAND_SCALE` 0.5

### Changes from v2.24.2 (half-size pat hand; head gap above every pet; usage device further out; meals take twice as long; random attention calls half as often — branch v2.24.3-pat-comb)

| File | What changed |
|------|-------------|
| `vscode/media/sprites.js` | `drawPatHand` draws at `PAT_HAND_SCALE = 0.5` of a prop-pixel per cell, snapped to whole canvas pixels; `drawUsageDevice` keeps `DEVICE_GAP = 3` prop-pixels (was 1) between pet and device, exported as `spritePat.DEVICE_GAP` (BUGFIX-182, BUGFIX-184) |
| `vscode/media/sidebar.js` | new `headGap(state)` (one prop-pixel, min 2 px) lifts the z / + indicator and speech bubble (animated and reduced-motion) above every pet; `emojiClearance` hand band 12 → 6 prop-pixels (BUGFIX-182, BUGFIX-183); `REACTION_DURATIONS.fed_meal` 500 → 1000 ms with two bobs instead of one |
| `vscode/tests/unit/webviewAnimations.test.ts` | pat hand size, device gap, head gap and meal duration tests |
| `developer_notes/vscode/FEATURES.md` | `fed_meal` / `fed_snack` reaction row |
| `packages/core/src/gameEngine.ts` (+ synced copies, `claude-codotchi/dist`), `pycharm/.../engine/Constants.kt` | `DEFAULT_GAME_CONFIG.attentionCallRateDivisor` 1.5 → 3.0 |
| `vscode/src/extension.ts`, `pycharm/.../CodotchiPlugin.kt` | `attentionCallRate` map fast / medium / slow 1.5 / 2.25 / 3.0 → 3.0 / 4.5 / 6.0, which halves every random call's chance |
| `vscode/tests/unit/gameEngine.test.ts`, `pycharm/.../GameEngineTest.kt`, `developer_notes/DEV_NOTES.md` | new divisor values |
| `vscode/CHANGELOG.md`, `plugin.xml`, `developer_notes/BUGFIXES.md` | 2.24.3 notes, BUGFIX-182 / 183 / 184 |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json`, `README.md` | version 2.24.2 → 2.24.3 |

---

## v2.24.2

### Changes from v2.24.1 (classic sprite box; speech bubble clears the z's / hearts; "take a break" call every 30 active minutes — branch v2.24.2-classic-centre)

| File | What changed |
|------|-------------|
| `vscode/media/sprites.js` | `classicBox` (`window.spriteClassicBox`) gives the classic creature's real size, and `drawClassicProcedural` draws at the box's top-left (no grid ground-anchor shift); `drawsAsClassic` (`window.spriteDrawsAsClassic`) shared with the sidebar; `moodPx` prefers `box.pxW` (BUGFIX-180) |
| `vscode/media/sidebar.js` | `effectiveBWidth` / new `petBoxHeight` use classic's own box; no belly sag for pets drawn as classic; `moodBox.pxW` keeps grid-sized props; `emojiClearance` lifts the speech bubble above the z / heart band (pinned to the top edge if needed); break call bubble / log text (BUGFIX-180, BUGFIX-181) |
| `vscode/media/sprite_preview.html` | classic cells sized with `spriteClassicBox` |
| `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../engine/GameEngine.kt`, `Constants.kt`, `PetState.kt`, `CodotchiPersistence.kt` | new `break` attention call: `BREAK_CALL_INTERVAL_TICKS = 600` (30 active, awake min; deep idle restarts it), `ticksSinceLastBreakCall` (persisted), configurable expiry window, no expiry penalty or care mistake; `praise()` answers it with `BREAK_PRAISE_HAPPINESS_BOOST` (= gift's 15) and puts the pet to sleep |
| `packages/core/src/asciiArt.ts` (+ synced copies), `opencode-codotchi/src/index.ts` | break call text ("praise (take a break)") for the terminal plugins |
| `vscode/src/extension.ts`, `pycharm/.../CodotchiPlugin.kt` | break call IDE notification |
| `vscode/tests/unit/webviewAnimations.test.ts`, `vscode/tests/unit/gameEngine.test.ts`, `pycharm/.../GameEngineTest.kt` | classic box / bubble clearance tests; break call tests |
| `vscode/README.md`, `pycharm/README.md`, `plugin.xml`, `vscode/CHANGELOG.md`, `developer_notes/vscode/FEATURES.md`, `BUGFIXES.md`, `SPRITES.md` | break reminders, classic box, BUGFIX-180 / 181 |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json`, `README.md` | version 2.24.1 → 2.24.2 |

---

## v2.24.1

### Changes from v2.24.0 (bulk sprite pipeline: sprites/<species>/ → sprites.generated.js; dog, cat, dragon and roo moved over — branch feat/bulk-sprite-pipeline)

| File | What changed |
|------|-------------|
| `scripts/lib/spriteImport.js` (new) | decode (PNG / .pixil / JPEG / WebP), background removal, crop, `capScale`, `resample`, `buildColourMapper` over several images (one palette per species), `mapGrid`, `flipGrid`, `padGrid` (bottom-aligned, centre or left), `buildDefsEntry`, `encodePng` |
| `scripts/import_sprite.js`, `scripts/import_sprite.ps1` | thin CLI that prints a DEFS entry, meta and palette; `--inject` removed (BUGFIX-179) |
| `scripts/import_sprites_bulk.js` (new) | every `sprites/<species>/` (stage images, `<stage>_<mood>` art, optional `sprite.json`) → `vscode/media/sprites.generated.js`; shared cap scale and grid, missing-stage report, registration warnings, `--check` |
| `scripts/export_sprite_pngs.js` (new) | writes existing grids out as a `sprites/<species>/` folder |
| `sprites/dog`, `sprites/cat`, `sprites/dragon`, `sprites/roo` (new) | source PNGs + `sprite.json`; roo scaled from 644×531 to 155×128 (`legRowStart` 380 → 92) |
| `vscode/media/sprites.generated.js` (new) | generated grids, `SPRITE_GRID_META` and palette entries for the four species |
| `vscode/media/sprites.js`, `vscode/media/spriteConstants.js` | dog / cat / dragon / roo `DEFS`, meta and palettes removed (2.16 MB → 114 KB); `sprites.js` merges `window.GENERATED_SPRITE_DEFS` into `DEFS` |
| `vscode/media/sidebar.html`, `sprite_preview.html`, `vscode/src/sidebarProvider.ts`, `spritePreviewPanel.ts`, `pycharm/build.gradle.kts`, `CodotchiBrowserPanel.kt`, `SpritePreviewBrowserPanel.kt` | load `sprites.generated.js` between `spriteConstants.js` and `sprites.js` |
| `scripts/validate_sprites.js`, `.github/workflows/tests.yml` | validator checks the real webview data; new `sprites` CI job |
| `vscode/tests/unit/spriteImportBulk.test.ts` (new), `spriteData.test.ts`, `webviewAnimations.test.ts`, `vscode/package.json`, `pycharm/.../BrowserPanelHtmlTest.kt` | pipeline tests; exact meta match, cap and `legRowStart` checks; load-order checks |
| `vscode/media/customCharacters.js`, `vscode/src/customCharacters.ts`, `pycharm/.../CustomCharacters.kt` | "add a character" steps point at `sprites/` |
| `developer_notes/SPRITE_IMPORT.md`, `SPRITES.md`, `FEATURES_SEPTEMBER_2026.md`, `BUGFIXES.md`, `vscode/CHANGELOG.md`, `plugin.xml` | bulk pipeline docs, §2.2 ticked off, BUGFIX-179 |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json`, `README.md` | version 2.24.0 → 2.24.1 |

---

## v2.24.0

### Changes from v2.23.0 (per-pet pat animations; the pet holds a device for the AI-usage bubble; "Play or Pat" heading removed — branch feat/pat-anims-usage-device)

| File | What changed |
|------|-------------|
| `vscode/media/sprites.js` | new `window.spritePat`: `PAT_MOTION` per pet (dog, cat, sheep, snake, kangaroo/roo, dragon, tim/stu, classic fallback), `drawPatHand`, `drawPatBlush` (tim / stu), `spawnPatParticles` (hearts, cat "prr", dragon smoke; `PAT_PARTICLE_MAX` 24), `USAGE_DEVICE` + `drawUsageDevice` (phone / tablet / laptop with a ticking bar chart); `drawMoodParticles` draws the `heart`, `prr` and `puff` kinds |
| `vscode/media/sidebar.js` | `patted` reaction (1400 ms) with a `case "patted"` transform; `patParticles`; `BUBBLE_HOLD_MS` / `BUBBLE_FADE_MS` / `DEVICE_SLIDE_MS` and `bubbleAlpha()` shared by the bubble and the device; `showBubble(text, kind)` and the `showBubble` message pass `kind`; the `mgTitle` overlay heading code is removed |
| `vscode/media/sidebar.html` | "Play or Pat" heading removed from `#mg-select` |
| `vscode/media/customCharacters.js`, `vscode/src/customCharacters.ts`, `pycharm/.../CustomCharacters.kt` | `mgTitle` field removed |
| `vscode/src/tokenCostBubble.ts` (new), `vscode/src/sidebarProvider.ts`, `pycharm/.../TokenCostBubble.kt` (new), `CodotchiPlugin.kt` | token-cost bubble sent with `kind: "usage"` |
| `vscode/tests/unit/webviewAnimations.test.ts`, `tokenCostBubble.test.ts` (new), `pycharm/.../TokenCostBubbleTest.kt` (new), `vscode/package.json` | pat motion / hand / particles, device, `bubbleAlpha` timing, banner-removed and `kind: "usage"` tests |
| `developer_notes/vscode/FEATURES.md`, `vscode/README.md`, `pycharm/README.md`, `plugin.xml`, `vscode/CHANGELOG.md` | pat animation, AI-usage device, banner removal |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json`, `README.md` | version 2.23.0 → 2.24.0 |

---

## v2.23.0

### Changes from v2.22.2 (desktop alerts for critical stats; settings regrouped with a Developer section; sleeping blanket removed — branch feat/os-notifications-settings)

| File | What changed |
|------|-------------|
| `vscode/src/criticalStatNotifier.ts` (new) | `evaluateCriticalStats` (hunger / happiness / energy at 0 via `ZERO_ALERT_STATS`, or health < `HEALTH_ALERT_THRESHOLD` 25; re-notify every `CRITICAL_STAT_NOTIFY_REPEAT_MS` 15 min; one message for all critical stats) and `sendOsNotification` (PowerShell WinRT toast / osascript / notify-send via `execFile`, text passed in env vars) |
| `vscode/src/extension.ts` | `handleStateUpdate` sends the desktop notification when `codotchi.osNotifications` is on |
| `vscode/package.json` | new `codotchi.osNotifications` (default true); `contributes.configuration` split into **Codotchi** and **Developer** categories with an `order` on every setting; new test in `npm test` |
| `pycharm/.../CriticalStatNotifier.kt` (new), `CodotchiPlugin.kt`, `plugin.xml` | same rules; OS notification via the same PowerShell toast / osascript / notify-send as VS Code (`ProcessBuilder`), plus a "Codotchi Critical Stats" balloon; every IDE notification action renamed "Open Gotchi" → "Open Codotchi" |
| `pycharm/.../CodotchiSettings.kt`, `CodotchiConfigurable.kt` | `osNotifications` setting and checkbox; layout rebuilt with a running row counter in the new order; developer settings in a collapsed `HideableDecorator` section |
| `vscode/media/sprites.js`, `vscode/media/sidebar.js` | BUGFIX-178: sleeping blanket and pillow removed; snack plate removed, so the meal bowl is the only prop (drawn before the body); the pet stands still during `fed_meal` so the bowl doesn't slide |
| `vscode/tests/unit/criticalStatNotifier.test.ts` (new), `webviewAnimations.test.ts`, `stageHeight.test.ts`, `pycharm/.../CriticalStatNotifierTest.kt` (new) | notifier (hits 0 / health < 25), command, settings-layout, no-sleep-props and meal-lock tests; `stageHeight` test reads the category array |
| `developer_notes/*`, `vscode/README.md`, `pycharm/README.md`, `plugin.xml`, `vscode/CHANGELOG.md` | desktop alerts, settings layout, BUGFIX-178 |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json`, `README.md` | version 2.22.2 → 2.23.0 |

---

## v2.22.2

### Changes from v2.22.1 (pixel-art mini-game visuals; snack text waits for the pet to eat — branch feat/minigame-pixel-art)

| File | What changed |
|------|-------------|
| `vscode/media/minigameArt.js` | new `window.minigameArt`: 3×5 bitmap font (`GLYPHS`, `drawText`, `textWidth`), wooden doors (`drawDoor` / `drawDoors`, closed / ajar / open with the pet's face), `drawCountdown`, `drawNumberCard` (fixed-width scoreboard, green / red flash with arrow and ✓ / ✗), `drawCoin` + `coinFrames` (6-frame spin, crown / "T" faces). Hardcoded hex colours only |
| `vscode/media/sidebar.js` | the three games draw through `minigameArt` on `#mg-canvas` (`mgBegin` sizes it to the sprite canvas, `mgClear` on every game end / close); Left / Right doors open ajar → open (150 ms); Coin Flip spins for ~0.8 s via requestAnimationFrame before the result; reduced motion skips both. BUGFIX-176: no more CSS variables as canvas colours. BUGFIX-175: snack answered-call events are held until the pet eats the snack |
| `vscode/media/sidebar.html`, `vscode/media/sidebar.css` | `#lr-canvas` → `#mg-canvas` (`image-rendering: pixelated`); new `minigameArt.js` script tag; the countdown and H/L number are screen-reader-only text (`.sr-only`); `.mg-countdown` / `.mg-big-num` removed |
| `vscode/src/sidebarProvider.ts` | `{{minigameArtUri}}` substitution |
| `packages/core/src/gameEngine.ts` (+ synced copies, `claude-codotchi/dist/`), `pycharm/.../engine/GameEngine.kt` | BUGFIX-177: the idle stat floor keys off `inDamageState` (starving / miserable / exhausted / sick) instead of damage taken, which is always none while idle |
| `vscode/tests/unit/gameEngine.test.ts`, `pycharm/.../GameEngineTest.kt` | idle-floor tests for a starving and a miserable pet |
| `pycharm/build.gradle.kts`, `pycharm/.../CodotchiBrowserPanel.kt` | copy and inline `minigameArt.js` |
| `vscode/tests/unit/minigameArt.test.ts` (new, added to `npm test`), `vscode/tests/unit/webviewAnimations.test.ts`, `pycharm/.../BrowserPanelHtmlTest.kt` | art, overlay, snack-text and PyCharm inlining tests |
| `developer_notes/*`, `vscode/README.md`, `pycharm/README.md`, `plugin.xml`, `vscode/CHANGELOG.md` | mini-game art docs; FEATURES / September backlog statuses; BUGFIX-175, BUGFIX-176 |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json`, `README.md` | version 2.22.1 → 2.22.2 |

---

## v2.22.1

### Changes from v2.22.0 (mood layer: props, body squash and particles for happy, sad, sleeping and eating — branch feat/mood-frames)

| File | What changed |
|------|-------------|
| `vscode/media/sprites.js` | new `window.spriteMood` (`current`, `frame`, `scaleY`, `drawProps`, `spawn`, `step`, `drawParticles`): food bowl / snack plate while eating, blanket and pillow while sleeping, squash/stretch, sparkles / tears / crumbs / drifting z's. Happy (stretch + sparkles) and sad tears play only in short bursts about every 30 s (`MOOD_BURSTS`); sad keeps a steady droop. Sprite pixels unchanged. `renderSpriteGrid` uses an optional `DEFS[type][stage + "_" + mood]` grid when one exists (none shipped yet) and keys its caches on it |
| `vscode/media/sidebar.js` | draws the mood layer each frame (reactions override the squash; the dragon gets no floor props); a floor-snack chomp lasts 0.6 s (was 0.2 s) and counts as "eating"; sets `lastState.displayMood` for the per-mood grid hook |
| `vscode/tests/unit/webviewAnimations.test.ts` | new mood-layer and per-mood-grid tests |
| `vscode/src/stageHeight.ts`, `pycharm/.../StageHeight.kt`, `CodotchiConfigurable.kt`, `vscode/package.json` (+ both `stageHeight` tests) | stage height presets 180 / 240 / 320 / 400 → 150 / 180 / 210 / 240 px (compact / normal / tall / extraTall); keys unchanged so saved settings carry over |
| `developer_notes/*`, `vscode/README.md`, `pycharm/README.md`, `plugin.xml`, `vscode/CHANGELOG.md` | mood-frame docs; FEATURES / FEATURES_2 / September backlog statuses |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json`, `README.md` | version 2.22.0 → 2.22.1 |

---

## v2.22.0

### Changes from v2.21.3 (died reaction, egg-hatch sequence, attention calls in the Claude Code status line — branch feat/hatch-death-statusline-calls)

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.js` | BUGFIX-173 / BUG-S05: new `died` reaction (1200 ms float-up + fade under a halo); the dead screen waits for it (`pendingDeathTimer`), and reduced motion skips it. New `hatched` reaction (900 ms) on `evolved_to_baby`: shell halves, sparkles, baby grows 0.5→1.0 |
| `vscode/media/sprites.js` | new `drawHatchingEgg` / `eggHatchProgress`, shared by the grid and classic renderers: rocking widens 5°→12° with `dayTimer`, faster wobble from 50%, shake bursts from 80%, cracks at 50% / 80% |
| `vscode/media/spriteConstants.js` | new `SPRITE_EGG_HATCH_DAYS` (0.267, matches `EVOLUTION_DAY_THRESHOLDS.egg`) |
| `packages/core/src/asciiArt.ts` | new `ATTENTION_CALL_TEXT`, `attentionCallKey`, `attentionCallSpeech` (phrases, mood, label, answering command, bubble colour) |
| `packages/core/src/gameEngine.ts` | new exported `ATTENTION_CALL_TYPES` list |
| `opencode-codotchi/src/index.ts` | attention-call notifications use `attentionCallSpeech` (same phrases as before) |
| `claude-codotchi/scripts/statusline.mjs`, `claude-codotchi/dist/` | shows the active attention call: bubble mode swaps in the call phrase with a ⚠ header; emoji mode adds `⚠ wants <label>`; plain mode adds a `⚠ … (<command>)` line. Phrase changes once a minute |
| `vscode/tests/unit/webviewAnimations.test.ts`, `claude-codotchi/tests/integration/statuslineCalls.test.mjs`, `claude-codotchi/tests/unit/asciiArt.test.mjs` | new tests |
| `claude-codotchi/USER_GUIDE.md`, `developer_notes/*` | attention-call docs; FEATURES / FEATURES_2 / September backlog statuses; BUGFIX-173 |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json`, `README.md` | version 2.21.3 → 2.22.0 |

---

## v2.21.3

### Changes from v2.21.2 (repo clean-up: shared core, generated PyCharm webview, binaries out of git, CI — branch chore/repo-cleanup)

| File | What changed |
|------|-------------|
| `.gitignore`, `releases/`, `*/archive/`, `*.vsix` / `*.zip` / `*.mcpb` | release binaries untracked (~564 MB); kept on disk and uploaded to GitHub Releases only |
| `.claude/skills/release-management`, `release-checklist`, `git-workflow` (+ `.opencode/skills/` notes) | artifacts are moved locally and never committed |
| `vscode/.vscodeignore` | archived sprites, `archive/` and old vsix files are no longer packaged |
| `.idea/`, `pycharm/build/test-results/`, `vscode/tests/unit/gameEngine.test.js(.map)` | untracked / deleted stray files |
| `scripts/inject_sprites.js`, `scripts/mirror_roo.js`, `scripts/legacy/gen_sprites.js` | broken injector and one-off mirror script deleted; old generator moved to `scripts/legacy/` |
| `packages/core/src/gameEngine.ts`, `packages/core/src/asciiArt.ts`, `scripts/sync-core.mjs` | new shared core; the 4 engine and 3 asciiArt copies are generated from it (`--check` fails on drift) |
| `vscode`, `opencode-codotchi`, `claude-codotchi`, `claude-desktop-codotchi` `package.json` | build/test scripts run `sync-core.mjs` first; opencode `test:plugin` uses a 30 s bun timeout |
| `packages/core/src/gameEngine.ts` | optional `GameConfig.immortal` + `LOCAL_PET_GAME_CONFIG`; `ROTATION_ANIMALS` exported and the same 7 animals everywhere (no rooster / tiger); `ZODIAC_ANIMALS` inlined into `SpriteType` |
| `packages/core/src/asciiArt.ts` | `buildContextualSpeech` `opts.costStyle` ("lastHour" / "hourlyRate"); `SPRITE_HEAD` goat → sheep, new kangaroo / roo / tim / stu heads; header leading space everywhere |
| `claude-codotchi/scripts/*.mjs`, `claude-codotchi/dist/` | callers pass `{ costStyle: "hourlyRate" }`; dist rebuilt |
| `claude-codotchi/scripts/emoji.mjs` | goat → sheep 🐑; kangaroo / roo 🦘, tim ☕, stu 🐟 |
| `claude-codotchi/scripts/state.mjs` | removed unused `dailyPath` / `loadDaily` / `saveDaily` |
| `claude-codotchi/scripts/statusline.mjs` | `CODOTCHI_NO_RANK=1` skips the live leaderboard rank (used by tests) |
| `vscode/media/sprites.js` | BUGFIX-170: missing stage → adult grid, no grid → procedural classic; reads `UPRIGHT_TYPES` from `spriteConstants.js` |
| `pycharm/build.gradle.kts` | `processResources` copies the webview from `vscode/media`; `unitTest` classpath uses `File.pathSeparator` |
| `pycharm/src/main/resources/webview/` | removed (generated at build time; gitignored) |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | removed unused `ZODIAC_ANIMALS`; rotation comment updated |
| `scripts/import_sprite.js` | `--inject` writes `vscode/media` only |
| `.github/workflows/tests.yml` | new CI: sync-core check, every npm suite, claude-codotchi stale-dist check, pycharm `unitTest` |
| `vscode/tests/unit/spriteData.test.ts`, `claude-desktop-codotchi/tests/tools.test.mjs` | new sprite-data and Claude Desktop smoke tests |
| `vscode/README.md`, `pycharm/README.md`, `plugin.xml` | medicine: three doses cure it, no health restored |
| `developer_notes/*` | doc drift fixes (VERSIONS, FEATURES, SPRITE_IMPORT, SPRITES, DEV_NOTES, BUGFIXES renumbering) |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json`, `README.md` | version 2.21.2 → 2.21.3 |

---

## v2.21.2

### Changes from v2.21.1 (stage height setting, settings text fixes, answered whim-call speech — branch feat/stage-height)

| File | What changed |
|------|-------------|
| `vscode/src/stageHeight.ts`, `pycharm/src/main/kotlin/com/codotchi/StageHeight.kt` | new `stageHeightPx` preset map: compact 180 / normal 240 / tall 320 / extraTall 400 px |
| `vscode/package.json` | new `codotchi.stageHeight` setting; idle threshold description 10% → 5%; pet size descriptions drop stale grid sizes |
| `vscode/src/sidebarProvider.ts` | stage canvas height reads `codotchi.stageHeight` (was hardcoded 240); webview reloads when it changes |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiSettings.kt`, `CodotchiConfigurable.kt`, `CodotchiBrowserPanel.kt` | `petStageHeight: Int` spinner replaced by `stageHeight: String` preset dropdown |
| `vscode/tests/unit/stageHeight.test.ts`, `pycharm/src/test/kotlin/com/codotchi/StageHeightTest.kt` | preset mapping, fallback and package.json parity tests |
| `vscode/README.md`, `pycharm/README.md`, `plugin.xml` | "Configurable" bullet mentions stage height |
| `vscode/media/sidebar.js`, `pycharm/src/main/resources/webview/sidebar.js` | new `WHIM_ANSWER_SPEECH` pools; answering a play / pat / craving call shows a random line (bubble step 1b, ahead of the minigame result) |
| `opencode-codotchi/src/index.ts`, `claude-codotchi/scripts/whimSpeech.mjs`, `claude-codotchi/scripts/action.mjs` | same pools; answered pat and meal-craving now get speech too (before, only play and snack craving had a fixed line) |
| `vscode/tests/unit/whimSpeech.test.ts`, `claude-codotchi/tests/integration/whimCalls.test.mjs` | pools identical across all four hosts; bubble priority; pat / meal-craving speech in the terminal |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `pycharm/src/main/resources/META-INF/plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json` | version bump to 2.21.2 |

**Updated constants:**

- New `STAGE_HEIGHT_PX`: compact 180, normal 240 (unchanged default), tall 320, extraTall 400.
- PyCharm: a custom `petStageHeight` pixel value is no longer read; every user starts on Normal (240 px, the old default).

---

## v2.21.1

### Changes from v2.21.0 (longer attention-call expiry and slower call rates — branch feat/longer-call-timers)

| File | What changed |
|------|-------------|
| `vscode/src/extension.ts`, `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | expiry setting maps to 80 / 200 / 400 ticks (4 / 10 / 20 min); rate setting maps to divisors 1.5 / 2.25 / 3.0 |
| `vscode/src/gameEngine.ts`, `claude-codotchi/src/gameEngine.ts`, `opencode-codotchi/src/gameEngine.ts`, `claude-desktop-codotchi/src/gameEngine.ts`, `pycharm/src/main/kotlin/com/codotchi/engine/Constants.kt` | `DEFAULT_GAME_CONFIG` expiry 100 → 200 ticks and rate divisor 1.0 → 1.5 (used as-is by the OpenCode and Claude plugins) |
| `vscode/package.json`, `pycharm/src/main/kotlin/com/codotchi/CodotchiConfigurable.kt` | expiry labels now say 4 / 10 / 20 minutes; rate descriptions are relative to Fast |
| `vscode/tests/unit/gameEngine.test.ts`, `pycharm/src/test/kotlin/com/codotchi/GameEngineTest.kt` | tests for the new maps and defaults |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `pycharm/src/main/resources/META-INF/plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json` | version bump to 2.21.1 |

**Updated constants:**

- Expiry setting ticks: needy 40 → 80, standard 100 → 200, chilled 200 → 400 (both IDEs).
- Rate setting divisors: fast 1.0 → 1.5, medium 1.5 → 2.25, slow 2.0 → 3.0 (both IDEs).
- `DEFAULT_GAME_CONFIG.attentionCallExpiryTicks`: 100 → 200; `attentionCallRateDivisor`: 1.0 → 1.5.
- Unchanged: 1-minute window for need-based calls, 5-minute answer / expiry cooldowns.

---

## v2.21.0

### Changes from v2.20.18 (silent duplicate snack consume, idle-proof attention calls, expiry matches its labels — branch feat/play-pat-craving-calls, BUGFIX-167 / 168 / 169)

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | fix: `consumeSnack()` ignores a duplicate report with no events (BUGFIX-167); call-chance counters only advance on active ticks, and misbehaviour / gift don't fire while idle (BUGFIX-169); `DEFAULT_GAME_CONFIG.attentionCallExpiryTicks` 50 → 100 and expiry comment corrected (BUGFIX-168) |
| `claude-codotchi/src/gameEngine.ts`, `opencode-codotchi/src/gameEngine.ts`, `claude-desktop-codotchi/src/gameEngine.ts` | mirrored the engine change |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | mirrored the engine change in Kotlin |
| `vscode/src/extension.ts`, `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: expiry setting maps to 40 / 100 / 200 ticks (2 / 5 / 10 min) instead of 20 / 50 / 100 (BUGFIX-168) |
| `vscode/tests/unit/gameEngine.test.ts`, `pycharm/src/test/kotlin/com/codotchi/GameEngineTest.kt` | tests for all of the above, plus a seeded craving-rate simulation |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `pycharm/src/main/resources/META-INF/plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json` | version bump to 2.21.0 |

**Updated constants:**

- Expiry setting ticks: needy 20 → 40, standard 50 → 100, chilled 100 → 200 (both IDEs).
- `DEFAULT_GAME_CONFIG.attentionCallExpiryTicks` (TS): 50 → 100 (Kotlin already 100).

---

## v2.20.18

### Changes from v2.20.17 (play / pat / craving attention calls; BUG-S06 cooldown fix — branch feat/play-pat-craving-calls, BUGFIX-166)

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | feat: new `play`, `pat` and `craving` attention calls:<br>• they fire at random at any stat level, after every need-based call, and never while asleep or idle<br>• they use the rate and expiry settings<br>• unanswered costs health −10 plus a care mistake<br>• `pickCravingFood` chooses meal or snack and `answerCraving` only accepts that food<br>• new fields `ticksSinceLastPlayCall` / `ticksSinceLastPatCall` / `ticksSinceLastCraving` / `cravingFood`<br>fix: cooldowns are 100/100 and only count down on active ticks; `applyMinigameResult` keeps answered events |
| `claude-codotchi/src/gameEngine.ts`, `opencode-codotchi/src/gameEngine.ts`, `claude-desktop-codotchi/src/gameEngine.ts` | mirrored the engine change |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt`, `Constants.kt`, `PetState.kt`, `CodotchiPersistence.kt` | mirrored in Kotlin; new fields persisted with safe fallbacks |
| `vscode/media/sidebar.js`, `pycharm/src/main/resources/webview/sidebar.js` | fired / answered / expired labels (and so speech bubbles) for the new calls |
| `vscode/src/extension.ts`, `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | IDE notifications for the new calls |
| `claude-codotchi/scripts/action.mjs`, `commands/codotchi.md` | new `/codotchi play` and `/codotchi snack` |
| `opencode-codotchi/src/index.ts` | new `play` / `snack` actions; speech for the new calls; gift / misbehaviour hints point at the IDE's praise / scold instead of `/codotchi pat` |
| `claude-desktop-codotchi/src/tools.ts`, `server.ts`, `manifest.json` | new `codotchi_play` / `codotchi_snack` tools |
| `vscode/package.json`, `pycharm/.../CodotchiSettings.kt` | attention call expiry / rate descriptions cover the new calls; fixed window is 1 minute |
| `vscode/tests/unit/gameEngine.test.ts`, `pycharm/src/test/kotlin/com/codotchi/GameEngineTest.kt`, `claude-codotchi/tests/integration/whimCalls.test.mjs` | tests for all of the above |
| `vscode/README.md`, `pycharm/README.md`, `plugin.xml`, `claude-codotchi/USER_GUIDE.md`, `claude-desktop-codotchi/README.md` | "Little whims" feature bullet; new commands / tools |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `pycharm/src/main/resources/META-INF/plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `claude-codotchi/package.json`, `claude-codotchi/.claude-plugin/plugin.json` | version bump to 2.20.18; claude-codotchi plugin 2.18.7 → 2.20.18 so it matches the other hosts |

**Updated constants:**

- `ATTENTION_ANSWER_COOLDOWN_TICKS`: 50 → 100 in TS (Kotlin already 100).
- `ATTENTION_EXPIRY_COOLDOWN_TICKS`: TS 20 → 100, Kotlin 40 → 100.
- New: `PLAY_CALL_BASE_CHANCE` / `MAX` 0.003 / 0.04, `PAT_CALL_BASE_CHANCE` / `MAX` 0.004 / 0.05, `CRAVING_CALL_BASE_CHANCE` / `MAX` 0.003 / 0.04, `CRAVING_MEAL_MAX_HUNGER = 90`.

---

## v2.20.17

### Changes from v2.20.16 (no health loss while idle, forgiving poop sickness — branch feat/forgiving-idle-poop, BUGFIX-165 / BUG-S02)

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | feat: health damage skipped while idle/deep idle; health can't drop on an idle tick; old-age rolls and the poop call skipped while idle; poop limit 3 → 5 with a 20-tick grace period (`poopOverLimitTicks`); an expired poop call only causes sickness at the limit |
| `claude-codotchi/src/gameEngine.ts`, `opencode-codotchi/src/gameEngine.ts`, `claude-desktop-codotchi/src/gameEngine.ts` | mirrored the `vscode/src/gameEngine.ts` change (claude-codotchi keeps its `immortal` guard) |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt`, `Constants.kt`, `PetState.kt`, `CodotchiPersistence.kt` | mirrored in Kotlin; `poopOverLimitTicks` persisted with a 0 fallback |
| `claude-codotchi/scripts/state.mjs`, `statusline.mjs`, `hook-stop.mjs` | fix: tick replays on an IDE-anchored pet pass through the IDE's `wasIdle` / `wasDeepIdle` (`idleFlagsForFile`) |
| `vscode/tests/unit/gameEngine.test.ts`, `pycharm/src/test/kotlin/com/codotchi/GameEngineTest.kt`, `claude-codotchi/tests/integration/idleReplay.test.mjs` | tests for all of the above |
| `vscode/package.json` | idle / deep-idle setting descriptions say the pet can't lose health |
| `vscode/README.md`, `pycharm/README.md`, `plugin.xml` | "Safe while you are away" feature bullet; the Clean row says "for too long" |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `pycharm/src/main/resources/META-INF/plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json` | version bump to 2.20.17 |

**Updated constants:** `MAX_UNCLEANED_POOPS_BEFORE_SICK` 3 → 5; new `POOP_SICK_GRACE_TICKS = 20`; removed `IDLE_SICK_DAMAGE_PER_TICK`.

---

## v2.20.16

### Changes from v2.20.15 (pet stuck walking right after the sidebar is narrowed — branch fix/unreachable-snack, BUGFIX-164)

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.js` | fix: `animationLoop()` clamps floor snacks into the current reachable range each frame so a snack left off-canvas by a narrower sidebar can’t pin the pet against the right wall |
| `pycharm/src/main/resources/webview/sidebar.js` | mirrored the `vscode/media/sidebar.js` change |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `pycharm/src/main/resources/META-INF/plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json` | version bump to 2.20.16 |

---

## v2.20.15

### Changes from v2.20.14 (GitHub leaderboard sign-in re-prompts when the token dies — branch fix/github-reauth, BUGFIX-163 / BUG-S08; PyCharm plugin icon and description encoding)

| File | What changed |
|------|-------------|
| `vscode/src/githubAuth.ts` | new: `resolveGithubUser()` treats 401 / non-rate-limit 403 from `/user` as session invalid; one `forceNewSession` retry for user actions, `auth_expired` for background callers |
| `vscode/src/sidebarProvider.ts` | fix: submit / delete / sign-in / live push / auto-submit use `resolveGithubUser`; 401/403 on issue POST handled; clears cached username, sets `leaderboardAuthExpired`, one-off **Sign in** warning for background expiry; sign-in errors posted instead of swallowed; Copilot bubble reports unauthorized |
| `vscode/media/sidebar.js` | fix: shows sign-in error with **Retry GitHub sign-in**, **Sign in to GitHub again** when `leaderboardAuthExpired`; stateUpdates no longer reset the button mid-sign-in |
| `vscode/tests/unit/githubAuth.test.ts` | new: 14 tests for auth-failure classification and re-auth flow |
| `pycharm/src/main/kotlin/com/codotchi/GitHubAuth.kt` | new: `isGithubAuthFailure()` + `describeDeviceFlowError()` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: dead token clears the `github-pat` credential and username; user actions restart the device flow (submit retries once), background pushes flag + notify once; device flow and username lookup report failures with a **Try again** action; Copilot bubble reports unauthorized |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | `postState` sends `leaderboardAuthExpired` |
| `pycharm/src/main/resources/webview/sidebar.js` | mirrored the `vscode/media/sidebar.js` change |
| `pycharm/src/test/kotlin/com/codotchi/GitHubAuthTest.kt` | new: classification tests + source guards |
| `pycharm/src/main/resources/META-INF/pluginIcon.svg`, `pluginIcon_dark.svg` | new: 40×40 codotchi egg plugin icon (replaces the default icon in Settings → Plugins / Marketplace); removed the unsupported `<icon>` element |
| `pycharm/src/main/resources/META-INF/plugin.xml`, `pycharm/README.md` | fix: repaired mojibake (`—`/`→` shown as `ÃƒÂ¢Ã¢â€šÂ¬`); refreshed feature list; new Leaderboard section |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json`, `opencode-codotchi/src/index.ts` | fix: repaired the same mojibake; version bump to 2.20.15 |
| `.claude/skills/release-checklist/SKILL.md`, `.opencode/skills/release-checklist/SKILL.md` | encoding rule for version bumps |

---

## v2.20.14

### Changes from v2.20.13 (repeated log messages grouped with (×N), including on the death screen — branch fix/collapse-repeated-log-events, BUGFIX-162)

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.js` | fix: live event log groups any consecutive repeated event (not just health-loss ticks) and keeps the first label; death-screen log groups consecutive repeats with `(×N)` |
| `pycharm/src/main/resources/webview/sidebar.js` | mirrored the `vscode/media/sidebar.js` change |
| `vscode/package.json`, `pycharm/build.gradle.kts`, `pycharm/src/main/resources/META-INF/plugin.xml`, `opencode-codotchi/package.json`, `claude-desktop-codotchi/package.json` | version bump to 2.20.14 (desktop was behind at 2.20.11) |

---

## v2.20.13

### Changes from v2.20.12 (today's token cost fixed across midnight, double counting and subagents — branch fix/daily-token-cost, BUGFIX-161)

| File | What changed |
|------|-------------|
| `claude-codotchi/scripts/state.mjs` | fix: `scanClaudeUsage()` counts by local day, dedupes replies by `message.id:requestId` (last line wins), includes `<session>/subagents/*.jsonl`; removed unused `readSessionUsage` |
| `claude-codotchi/scripts/statusline.mjs` | fix: usage cache is keyed by local date so it can't show yesterday's total after midnight |
| `vscode/src/claudeUsage.ts` | new: Claude transcript scanner moved out of `sidebarProvider.ts` with the same local-day, dedupe and subagent rules |
| `vscode/src/sidebarProvider.ts` | uses `claudeUsage.ts`; reads the OpenCode sidecar by local date |
| `pycharm/src/main/kotlin/com/codotchi/ClaudeUsageScanner.kt` | new: Kotlin mirror of `claudeUsage.ts` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | delegates to `ClaudeUsageScanner`; reads the OpenCode sidecar by local date |
| `opencode-codotchi/src/index.ts` | fix: local-midnight day key and backfill window; rollover before message dedupe; live/replayed events bucketed by completion time; fallback only sums today's messages; cross-window reload adopts message count |
| `opencode-codotchi/src/usageBackfill.ts` | `sumCompletedAssistantUsage(messages, sinceMs?)` optional day filter |

---

## v2.20.11

### Changes from v2.20.10 (leaderboard total under-count — branch fix/leaderboard-total-count)

| File | What changed |
|------|-------------|
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: increase live.json staleness threshold from 48h to 30 days; include entries with missing/zero `updatedAt` instead of silently dropping them |
| `claude-codotchi/scripts/statusline.mjs` | fix: same 48h→30d threshold change and permissive `updatedAt` filter |
| `opencode-codotchi/src/index.ts` | fix: same 48h→30d threshold change; permissive filter and safe extrapolation when `updatedAt` is absent |

---

## v2.20.10

### Changes from v2.20.9 (real-time elapsed for live pets on leaderboard — branch fix/leaderboard-live-realtime)

| File | What changed |
|------|-------------|
| `leaderboard/index.html` | fix: both tabs now display wall-clock elapsed time for live pets via `formatElapsed(spawnedAt, Date.now())` instead of "—"; Currently Alive tab gains a Real Time column; All-time tab passes `spawnedAt` through from `live.json` so the column is populated |

---

## v2.20.9

### Changes from v2.20.8 (stale leaderboard rank + concurrent submission cancellations — branch fix/leaderboard-concurrent-submissions)

| File | What changed |
|------|-------------|
| `.github/workflows/process-leaderboard.yml` | fix: concurrency group renamed from `leaderboard-update` to `leaderboard-scores` so simultaneous submissions no longer compete with live-push or delete workflows for the same queue slot; add 3-attempt push retry with `git pull --rebase` to handle simultaneous death submissions |
| `.github/workflows/process-leaderboard-live.yml` | fix: concurrency group renamed to `leaderboard-live`; add 3-attempt push retry with `git pull --rebase` |
| `.github/workflows/process-leaderboard-delete.yml` | fix: concurrency group renamed to `leaderboard-delete-action` |
| `vscode/src/sidebarProvider.ts` | fix: `fetchLiveRank()` — append `?t=<timestamp>` cache-buster to `scores.json` and `live.json` fetch URLs; without this, GitHub CDN served stale data causing rank to show entries that were missing or outdated |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: `fetchLiveRankAsync()` — same cache-busting fix |

---

## v2.20.8

### Changes from v2.20.7 (leaderboard rank pool username over-exclusion — branch fix/pycharm-leaderboard-rank)

| File | What changed |
|------|-------------|
| `vscode/src/sidebarProvider.ts` | fix: `fetchLiveRank()` — exclude own live entry by `petRunId` only; removed username fallback filter that was incorrectly excluding other users' entries when username happened to match |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: `fetchLiveRankAsync()` — same; removed `selfUsername` variable and username-based exclusion condition from live pool filter |

---

## v2.20.7

### Changes from v2.20.6 (petRunId-based leaderboard self-exclusion — branch fix/pycharm-leaderboard-rank)

| File | What changed |
|------|-------------|
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: `fetchLiveRankAsync()` — exclude own live entry by `PermanentInstallationID.get()` (petRunId) first, username second; petRunId is always available so exclusion works from first launch without requiring prior auth |
| `vscode/src/sidebarProvider.ts` | fix: `fetchLiveRank()` — exclude own live entry by `vscode.env.machineId` (petRunId) first, username second; same rationale |

---

## v2.20.6

### Changes from v2.20.5 (PyCharm leaderboard rank self-exclusion fix — branch fix/pycharm-leaderboard-rank)

| File | What changed |
|------|-------------|
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: `fetchLiveRankAsync()` — exclude the current user's own live entry from the comparison pool; stale extrapolation of the user's own entry was inflating their apparent age and pushing them to rank 2 instead of rank 1 |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | feat: extend `postState()` signature to accept `liveRank`, `liveTotalScores`, `liveSubscribed`, `liveLastPushedAt`, `leaderboardGithubUsername` and include them in the JS payload |
| `vscode/src/sidebarProvider.ts` | fix: persist `leaderboardGithubUsername` to `globalState` via `setLeaderboardUsername()` helper and restore on construction; previously the username was in-memory only, so after VS Code restart the self-exclusion rank filter was bypassed and the bug returned |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: same persistence fix for PyCharm — `setLeaderboardUsername()` helper persists to `PropertiesComponent` under `codotchi.leaderboardGithubUsername`; restored in `initialize()` alongside `liveLastPushedAt` |

---

## v2.20.5

### Changes from v2.20.4 (leaderboard fixes — branch fix/pycharm-direct-submit)

| File | What changed |
|------|-------------|
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: `submitLeaderboardAsync()` — posts death submission directly via GitHub Issues API using stored PAT; no longer opens browser URL that users could edit; `startDeviceFlowAsync()` gains optional `onAuthSuccess` callback so Device Flow retries the correct action after auth |
| `vscode/src/sidebarProvider.ts` | fix: `pushLiveScore()` — `petRunId` changed from `state.spawnedAt` to `vscode.env.machineId` (stable per-VS-Code-installation UUID) so repeat pushes correctly upsert instead of accumulating |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: `pushLiveScoreAsync()` — `petRunId` changed from `state.spawnedAt` to `PermanentInstallationID.get()` (stable per-PyCharm-installation UUID) |
| `.github/workflows/process-leaderboard.yml` | fix: on successful death submission, also remove matching live entry from `live.json` (matched by username + spawnedAt) |
| `.github/workflows/process-leaderboard-delete.yml` | fix: on deletion, also remove matching live entry from `live.json`; simplified live match to use `spawnedAt` directly (no fallback to UUID petRunId) |

---

## v2.20.3 -- current

### Changes from v2.20.2 (GitHub device flow sign-in for PyCharm live push)

| File | What changed |
|------|-------------|
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | feat: replace PAT prompt with GitHub OAuth device flow; `startDeviceFlowAsync()` POSTs to /login/device/code, opens browser, shows user code in a notification balloon, polls /login/oauth/access_token in background; stores access_token in PasswordSafe under same key -- existing PAT tokens continue working |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | chore: remove unused `Messages` import; add `BrowserUtil` import |
| `vscode/package.json` | chore: bump version to 2.20.3 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.20.3 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.20.3 |
| `opencode-codotchi/package.json` | chore: bump version to 2.20.3 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.20.3 |

---
## v2.20.2

### Changes from v2.20.1 (PyCharm live push, 48h threshold, all-time includes live pets — branch main)

| File | What changed |
|------|-------------|
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | feat: `pushLiveScoreAsync()` — reads PAT from PasswordSafe, prompts on first use, POSTs a `leaderboard-live` GitHub issue, stores timestamp; hourly push in `broadcastState()`; instant push on subscribe; updated `fetchLiveRankAsync` to combine `scores.json` + `live.json` (48h filter) |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | feat: add `liveLastPushedAt: Long? = null` to `postState()`; include in JS payload |
| `vscode/src/sidebarProvider.ts` | feat: update `fetchLiveRank` to fetch `live.json` in parallel, filter entries <48h stale, combine with scores for rank and total |
| `opencode-codotchi/src/index.ts` | feat: update `refreshLiveRank` to combine `scores.json` + `live.json` (48h filter) for rank computation |
| `claude-codotchi/scripts/statusline.mjs` | feat: update rank fetch to combine `scores.json` + `live.json` (48h filter) |
| `leaderboard/index.html` | feat: `loadScores()` fetches both `scores.json` and `live.json` in parallel; fresh live entries merged into all-time tab with "live" badge and relative "last seen" time; column renamed "Submitted / Last Seen"; stale threshold raised from 2h to 48h |
| `developer_notes/leaderboard/ADMIN.md` | docs: new admin guide — workflow_dispatch delete, how to find spawnedAt, user self-delete, direct live.json editing |
| `vscode/package.json` | chore: bump version to 2.20.2 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.20.2 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.20.2 |
| `opencode-codotchi/package.json` | chore: bump version to 2.20.2 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.20.2 |

---

## v2.20.1 — previous

### Changes from v2.20.0 (fix live push to issue-based approach — branch feat/pet-run-id-and-leaderboard-v2)

| File | What changed |
|------|-------------|
| `vscode/src/sidebarProvider.ts` | fix: replace GitHub Contents API push with issue POST (`leaderboard-live` label) — works for all users, not just repo owner; `pushLiveScore()` now calls `POST /repos/dylscoop/codotchi/issues` |
| `.github/workflows/process-leaderboard-live.yml` | feat: new workflow triggered by `leaderboard-live` label; validates JSON body, upserts entry in `live.json` on leaderboard branch |
| `.github/workflows/process-leaderboard-live.yml` | fix: add `issues: write` permission |
| `vscode/package.json` | chore: bump version to 2.20.1 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.20.1 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.20.1 |
| `opencode-codotchi/package.json` | chore: bump version to 2.20.1 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.20.1 |

---

## v2.20.0 — previous

### Changes from v2.19.5 (live leaderboard array, self-service delete, two-tab page — branch feat/pet-run-id-and-leaderboard-v2)

| File | What changed |
|------|-------------|
| `leaderboard/index.html` | feat: two-tab layout (All-time / Currently Alive); `live.json` array for live entries; auto-refresh every hour; last-updated counter; `LIVE_STALE_MS = 2h` |
| `vscode/src/sidebarProvider.ts` | feat: instant push on subscribe toggle; `liveLastPushedAt` timestamp sent in stateUpdate; `pushLiveScore()` writes to `leaderboard/live.json` via Contents API |
| `vscode/src/extension.ts` | feat: hourly interval triggers `pushLiveScore()` when subscribed |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: BUGFIX-153 — `diedAt` was using previous run's timestamp; now captured at death event time |
| `.github/workflows/process-leaderboard-delete.yml` | feat: new `leaderboard-delete` label workflow for user self-delete |
| `developer_notes/BUGFIXES.md` | docs: BUGFIX-153 |
| `vscode/package.json` | chore: bump version to 2.20.0 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.20.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.20.0 |
| `opencode-codotchi/package.json` | chore: bump version to 2.20.0 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.20.0 |

---

## v2.19.5 — previous

### Changes from v2.19.4 (live rank settings + view leaderboard link — branch feat/live-rank-settings)

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.html` | feat: add `#btn-view-leaderboard-live` anchor link below rank-display on game screen |
| `pycharm/src/main/resources/webview/sidebar.html` | feat: same `#btn-view-leaderboard-live` anchor link as VS Code |
| `vscode/media/sidebar.js` | feat: DOM ref and click handler for `btn-view-leaderboard-live`; gate rank display, view link, and subscribe button on `liveRankEnabled` from stateUpdate |
| `pycharm/src/main/resources/webview/sidebar.js` | feat: same JS additions as VS Code |
| `vscode/package.json` | feat: add `codotchi.leaderboard.showLiveRank` setting (default false); chore: bump version to 2.19.5 |
| `vscode/src/sidebarProvider.ts` | feat: read `showLiveRank` setting and include `liveRankEnabled` in stateUpdate; gate rank fetch on setting |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiSettings.kt` | feat: add `showLiveRank: Boolean = false` to `State` class and delegate property |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | feat: read `showLiveRank` from settings; gate rank fetch and pass `liveRankEnabled` to both `postState()` call sites |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | feat: add `liveRankEnabled: Boolean = false` param to `postState()`; include in JS payload |
| `pycharm/build.gradle.kts` | chore: bump version to 2.19.5 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.19.5 |
| `opencode-codotchi/package.json` | chore: bump version to 2.19.5 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.19.5 |

---

## v2.19.4 — previous

### Changes from v2.19.3 (live rank indicator + subscribe toggle — branch feat/live-rank-indicator)

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.html` | feat: add `#rank-display` div below info-line and `#btn-live-subscribe` button above Menu link |
| `vscode/media/sidebar.css` | feat: add `.rank-display` style (small italic muted text, centred) |
| `vscode/media/sidebar.js` | feat: DOM refs for rank display and subscribe button; update rank text and subscribe label from `stateUpdate` message; click handler posts `toggle_live_subscribe` |
| `vscode/src/sidebarProvider.ts` | feat: `fetchLiveRank()` with 5-min TTL cache; `pushLiveScore()` via GitHub Contents API to `leaderboard/live.json`; include `liveRank`, `liveTotalScores`, `liveSubscribed` in `postState`; handle `toggle_live_subscribe` command |
| `vscode/src/extension.ts` | feat: hourly `setInterval` to call `pushLiveScore()` when user is subscribed and pet is alive |
| `vscode/package.json` | feat: add `codotchi.leaderboard.livePush` setting |
| `pycharm/src/main/resources/webview/sidebar.html` | feat: same HTML additions as VS Code |
| `pycharm/src/main/resources/webview/sidebar.css` | feat: same `.rank-display` style as VS Code |
| `pycharm/src/main/resources/webview/sidebar.js` | feat: same JS additions as VS Code |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | feat: extend `postState()` signature with `liveRank`, `liveTotalScores`, `liveSubscribed`; include in JS payload |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | feat: `fetchLiveRankAsync()` on pooled thread with 5-min cache; pass rank to `postState()`; handle `toggle_live_subscribe` command via `PropertiesComponent` |
| `claude-codotchi/scripts/state.mjs` | feat: `loadRankCache()` / `saveRankCache()` using `codotchi-rank-cache.json` in dataDir |
| `claude-codotchi/scripts/statusline.mjs` | feat: import rank cache fns; fetch scores.json (5-min cache); append rank line to outputs |
| `opencode-codotchi/src/index.ts` | feat: `refreshLiveRank()` async fn with module-level cache; trigger on each `artHeader()` call; append rank line to output |
| `vscode/package.json` | chore: bump version to 2.19.4 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.19.4 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.19.4 |
| `opencode-codotchi/package.json` | chore: bump version to 2.19.4 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.19.4 |

---

## v2.19.3 — previous

### Changes from v2.19.2 (PyCharm pause button — branch fix/pycharm-pause-button)

| File | What changed |
|------|-------------|
| `pycharm/src/main/kotlin/com/codotchi/CodotchiToolWindow.kt` | fix: BUGFIX-152 — add Pause/Resume `AnAction` to `setTitleActions()` between Refresh and Settings; icon toggles between `AllIcons.Actions.Pause` and `AllIcons.Actions.Execute` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: BUGFIX-152 — add `isPaused()` public helper reading `currentState?.paused` under `stateLock` |
| `developer_notes/BUGFIXES.md` | docs: add BUGFIX-152 |
| `vscode/package.json` | chore: bump version to 2.19.3 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.19.3 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.19.3 |
| `opencode-codotchi/package.json` | chore: bump version to 2.19.3 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.19.3 |

---

## v2.19.2 — previous

### Changes from v2.19.1 (live leaderboard auto-refresh + admin delete — branch feat/live-leaderboard-autorefresh)

| File | What changed |
|------|-------------|
| `leaderboard/index.html` | feat: extract `loadScores()`, add hourly `setInterval` auto-refresh, `localStorage` opt-out banner (first-visit only), "Last updated" counter, "Refresh now" button |
| `vscode/package.json` | feat: add `codotchi.leaderboard.autoRefresh` boolean setting (default `true`) |
| `vscode/src/extension.ts` | feat: fire one-time VS Code info notification on first pet death when `leaderboard.autoRefresh` is enabled; tracked via `globalState("leaderboardDeathNotifShown")` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | feat: fire one-time IDEA information notification on first pet death; tracked via `PropertiesComponent("codotchi.leaderboardDeathNotifShown")` |
| `.github/workflows/delete-leaderboard-score.yml` | feat: add `workflow_dispatch` admin workflow to delete leaderboard entries by `github_username` and optional `spawned_at`; only repo owners/collaborators with write access can trigger |
| `vscode/package.json` | chore: bump version to 2.19.2 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.19.2 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.19.2 |
| `opencode-codotchi/package.json` | chore: bump version to 2.19.2 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.19.2 |

---

## v2.18.0 — previous

### Changes from v2.17.5 (docs restructure + PyCharm icon — branch feat/docs-restructure-2.18.0)

| File | What changed |
|------|-------------|
| `vscode/package.json` | chore: bump version to 2.18.0 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.18.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.18.0; add `<icon>META-INF/icon_128.png</icon>`; restructure `<description>`: sponsor block moved under Preview, new Integrations section added, Liberapay shields.io badge removed (plain text link kept), sponsor removed from bottom Support section |
| `pycharm/src/main/resources/META-INF/icon_128.png` | feat: add 128×128 marketplace icon (copied from vscode/media/icon_128.png) |
| `opencode-codotchi/package.json` | chore: bump version to 2.18.0 |
| `vscode/README.md` | docs: move Sponsor section under Preview; add Integrations section; remove Sponsor from bottom Support section |
| `pycharm/README.md` | docs: move Sponsor section under Preview; add Integrations section; remove Sponsor from bottom Support section |
| `opencode-codotchi/README.md` | docs: update zip filename references to 2.18.0 |
| `README.md` | docs: update all version references to 2.18.0 |

---

## v2.17.4 — previous

### Changes from v2.17.3

| File | What changed |
|------|-------------|
| `pycharm/src/main/resources/META-INF/plugin.xml` | fix: BUGFIX-151 — remove `CodotchiToolWindowToolbar` group and its `<add-to-group group-id="ToolWindowToolbar">` (removed in PyCharm 2026.x), which threw `PluginException` on load and caused a blank tool window; bump version to 2.17.4 |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiToolWindow.kt` | fix: BUGFIX-151 — wire Refresh action into `setTitleActions()` via `ActionManager.getInstance().getAction("com.codotchi.Refresh")` (previously relied on the dead XML group); add `JBCefApp.isSupported()` guard with an actionable Swing fallback label for non-JCEF runtimes; import `ActionManager`, `JBCefApp`, `JLabel`, `SwingConstants` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | fix: BUGFIX-151 — add `CefLoadHandler.onLoadError` override to surface load failures as a visible HTML message instead of a silent blank panel; import `CefLoadHandler`, `CefRequest` |
| `pycharm/build.gradle.kts` | chore: bump version to 2.17.4; SDK platform remains `2024.1` (Gradle IntelliJ Plugin 1.x does not support 2024.2+ without a major DSL migration — deferred) |
| `developer_notes/BUGFIXES.md` | docs: add BUGFIX-151 |

---

## v2.17.0 — previous

### Changes from v2.16.9

Initial v2.17.0 rebuild was version-only (no source changes; see below). This
release also folds in BUGFIX-150, a same-version follow-up fix — no additional
version bump per explicit instruction.

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | fix: BUGFIX-150 — after the BUGFIX-149 idle floor block, strip `_damage` events from the tick when the floor left health unchanged, so idle logging/notifications stop claiming the pet is losing health once it's flatlined at the floor |
| `claude-codotchi/src/gameEngine.ts` | fix: BUGFIX-150 — mirror |
| `opencode-codotchi/src/gameEngine.ts` | fix: BUGFIX-150 — mirror |
| `claude-desktop-codotchi/src/gameEngine.ts` | fix: BUGFIX-150 — mirror |
| `pycharm/src/main/kotlin/com/codotchi/engine/Constants.kt` | fix: BUGFIX-150 — add `HEALTH_DAMAGE_EVENTS` set |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | fix: BUGFIX-150 — mirror the event-stripping logic in `tick()`'s idle floor block |
| `vscode/tests/unit/gameEngine.test.ts` | test: add cases asserting the damage event is suppressed when the floor absorbs the loss, and still fires when health actually decreases |
| `pycharm/src/test/kotlin/com/codotchi/GameEngineTest.kt` | test: mirror |
| `developer_notes/BUGFIXES.md` | docs: add BUGFIX-150 |
| `developer_notes/DEV_NOTES.md` | docs: note event suppression in the idle safety floor description |
| `developer_notes/vscode/FEATURES.md` | docs: note event suppression in the idle safety floor description |

Prior version-only rebuild note (still applicable to the base of this release):
all five products were bumped in lockstep and all artifacts rebuilt from the
same BUGFIX-149 source already released in v2.16.9, to rule out a stale-install
explanation for a reported energy-bounce regression that could not be
reproduced by re-running the fixed `tick()` logic directly or by inspecting the
already-installed v2.16.9 plugin's `dist/gameEngine.js` (both confirmed
correct).

---

## v2.16.9 — previous

### Changes from v2.16.8

| File | What changed |
|------|-------------|
| `claude-codotchi/scripts/state.mjs` | fix: BUGFIX-147 — `MODEL_PRICING` rebuilt as an explicitly ordered, most-specific-prefix-first list covering both Claude 3.x (generation-before-family) and 4.x+/5.x (family-before-generation) model-ID formats, instead of silently falling through to the `$3/$15` default rate |
| `vscode/src/sidebarProvider.ts` | fix: BUGFIX-147 — mirror the same `MODEL_PRICING` rewrite; fix: BUGFIX-148 — split `scanDailyUsage()` into independent `scanClaudeCodeDailyUsage()`/`scanOpenCodeDailyUsage()` so the token-cost bubble shows one segment per source instead of a blended average |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: BUGFIX-147 — bring the Kotlin pricing function up to the same generation-aware granularity as the TypeScript/JS versions; fix: BUGFIX-148 — mirror the independent-per-source scan split and bubble segments |
| `pycharm/src/main/kotlin/com/codotchi/CustomCharacters.kt` | fix: pool-passcode custom characters show the plain "Codotchi" default name instead of the picked character's own `defaultName` |
| `vscode/src/customCharacters.ts` | fix: mirror the same pool-passcode default-name fix |
| `claude-codotchi/tests/unit/state.test.mjs` | test: add 15-case pricing regression suite covering every Claude 3.x/4.x/5.x model ID pattern from `MODEL_PRICING` |
| `vscode/src/gameEngine.ts` | fix: BUGFIX-149 — idle safety floor (`tick()` and `applyOfflineDecay()`) now caps decay at `min(previousStat, IDLE_STAT_FLOOR)` instead of unconditionally raising the stat to 20, so an already-low stat is never raised back up |
| `claude-codotchi/src/gameEngine.ts` | fix: BUGFIX-149 — mirror |
| `opencode-codotchi/src/gameEngine.ts` | fix: BUGFIX-149 — mirror |
| `claude-desktop-codotchi/src/gameEngine.ts` | fix: BUGFIX-149 — mirror |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | fix: BUGFIX-149 — mirror (Kotlin `applyOfflineDecay` has no floor logic and was left as-is; pre-existing parity gap unrelated to this fix) |
| `vscode/tests/unit/gameEngine.test.ts` | test: rewrite idle-safety-floor cases to assert the corrected never-raise/still-cap semantics |
| `pycharm/src/test/kotlin/com/codotchi/GameEngineTest.kt` | test: mirror |
| `developer_notes/BUGFIXES.md` | docs: add BUGFIX-147, BUGFIX-148, BUGFIX-149 |
| `developer_notes/vscode/FEATURES.md` | docs: update the "Today's Token Cost" row for the renamed scan functions and the new per-source bubble format |
| `README.md` | chore: bump vscode/pycharm artifact filenames and version references to 2.16.9 (opencode-codotchi artifact unchanged this release — still 2.16.7, no source change) |
| `vscode/package.json` | chore: bump version to 2.16.9 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.16.9 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.16.9 |
| `opencode-codotchi/package.json` | chore: bump version to 2.16.9 (version-only lockstep bump; no OpenCode source changed this release) |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.16.9 (was still 2.16.7 — missed in the v2.16.8 release commit; caught up here) |
| `claude-desktop-codotchi/manifest.json` | chore: bump version to 2.16.9 (same catch-up) |
| `claude-codotchi/package.json` | chore: bump version to 2.16.9 (previously versioned independently of the other four products — see `664f5d3` — but caught back up to lockstep for this release since BUGFIX-149 touches its `gameEngine.ts` too) |
| `claude-codotchi/.claude-plugin/plugin.json` | chore: bump version to 2.16.9 (was still 2.16.1 on `main`; catches up to the working-tree package.json) |

---

## v2.16.8 — previous

### Changes from v2.16.7

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | fix: BUGFIX-146 — sickness now only ever caused by dirty environment (poop) or overfeeding (snacks), not starvation/happiness-critical damage; new idle safety floor applied last in `tick()` so no same-tick damage source can undo it |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | fix: BUGFIX-146 — mirror the same sickness-source restriction and idle floor |
| `claude-codotchi/src/gameEngine.ts` | fix: BUGFIX-146 — mirror |
| `opencode-codotchi/src/gameEngine.ts` | fix: BUGFIX-146 — mirror |
| `claude-desktop-codotchi/src/gameEngine.ts` | fix: BUGFIX-146 — mirror |
| `vscode/src/extension.ts` | feat: BUGFIX-146 — louder, error-level notification that repeats every 5 minutes while the pet is sick/losing health and the user is idle |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | feat: BUGFIX-146 — mirror the repeating sick/idle notification |
| `vscode/tests/unit/gameEngine.test.ts` | test: BUGFIX-146 — coverage for the sickness-source restriction and idle floor, including the same-tick-damage-cannot-undo-the-floor case |
| `pycharm/src/test/kotlin/com/codotchi/GameEngineTest.kt` | test: BUGFIX-146 — mirror |
| `developer_notes/BUGFIXES.md` | docs: add BUGFIX-146 |
| `developer_notes/DEV_NOTES.md` | docs: describe the idle-safety-floor design |
| `developer_notes/vscode/DESIGN.md` | docs: update sickness-trigger design notes |
| `developer_notes/vscode/FEATURES.md` | docs: update sickness/idle-floor/notification rows |
| `vscode/package.json` | chore: bump version to 2.16.8 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.16.8 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.16.8 |
| `opencode-codotchi/package.json` | chore: bump version to 2.16.8 |

---

## v2.16.7 — previous

### Changes from v2.16.6

| File | What changed |
|------|-------------|
| `vscode/README.md` | docs: drop the colour-palette mention from "Pet customization" (feature was removed) and stop implying `/codotchi` lets you care for the pet from the terminal |
| `pycharm/README.md` | docs: mirror — same "Pet customisation" and "OpenCode integration" wording fixes |
| `pycharm/src/main/resources/META-INF/plugin.xml` | docs: mirror the same wording fixes into the plugin description block |
| `README.md` | chore: bump artifact filenames/version references to 2.16.7 |
| `opencode-codotchi/README.md` | chore: bump artifact filenames/version references to 2.16.7 |
| `vscode/package.json` | chore: bump version to 2.16.7 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.16.7 |
| `opencode-codotchi/package.json` | chore: bump version to 2.16.7 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.16.7 |
| `claude-desktop-codotchi/manifest.json` | chore: bump version to 2.16.7 |

---

## v2.16.6 — previous

### Changes from v2.16.5

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | fix: BUGFIX-145 — `applyTokenCostView()` now explicitly clears `events: []`; `resetFloorSnacks()` hardened the same way |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | fix: BUGFIX-145 — mirror — `applyTokenCostView()` now sets `events = emptyList()` |
| `claude-codotchi/src/gameEngine.ts` | fix: BUGFIX-145 — `resetFloorSnacks()` hardened to clear `events: []` (no `applyTokenCostView` in this copy) |
| `opencode-codotchi/src/gameEngine.ts` | fix: BUGFIX-145 — mirror — same `resetFloorSnacks()` hardening |
| `claude-desktop-codotchi/src/gameEngine.ts` | fix: BUGFIX-145 — mirror — same `resetFloorSnacks()` hardening |
| `vscode/tests/unit/gameEngine.test.ts` | test: add stale-events-cleared coverage for `applyTokenCostView` and `resetFloorSnacks` |
| `pycharm/src/test/kotlin/com/codotchi/GameEngineTest.kt` | test: mirror — same `applyTokenCostView` coverage |
| `developer_notes/BUGFIXES.md` | docs: add BUGFIX-145 |
| `vscode/package.json` | chore: bump version to 2.16.6 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.16.6 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.16.6 |
| `opencode-codotchi/package.json` | chore: bump version to 2.16.6 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.16.6 |
| `claude-desktop-codotchi/manifest.json` | chore: bump version to 2.16.6 |

---

## v2.16.5 — previous

### Changes from v2.16.4

> Note: v2.16.4 only bumped `vscode/package.json`, `pycharm/build.gradle.kts`, `pycharm/src/main/resources/META-INF/plugin.xml`, and `opencode-codotchi/package.json` (no source changes); it was not separately documented here.

| File | What changed |
|------|-------------|
| `claude-codotchi/src/gameEngine.ts` | fix: BUGFIX-143 — `giveMedicine()` cure branch now also resets `consecutiveSnacks` to 0; fix: BUGFIX-144 — `consumeSnack()` refuses (no stat effects) when `snacksOnFloor` is already 0 |
| `opencode-codotchi/src/gameEngine.ts` | fix: mirror — same BUGFIX-143 and BUGFIX-144 fixes |
| `claude-desktop-codotchi/src/gameEngine.ts` | fix: mirror — same BUGFIX-143 and BUGFIX-144 fixes |
| `vscode/src/gameEngine.ts` | fix: mirror — same BUGFIX-143 and BUGFIX-144 fixes |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | fix: mirror — same BUGFIX-143 and BUGFIX-144 fixes |
| `vscode/tests/unit/gameEngine.test.ts` | test: add cure-resets-`consecutiveSnacks` coverage; set `snacksOnFloor` explicitly on existing `consumeSnack` tests and add a refusal test for BUGFIX-144 |
| `pycharm/src/test/kotlin/com/codotchi/GameEngineTest.kt` | test: mirror — same `consumeSnack` refusal coverage |
| `developer_notes/BUGFIXES.md` | docs: add BUGFIX-143, BUGFIX-144 |
| `vscode/package.json` | chore: bump version to 2.16.5 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.16.5 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.16.5 |
| `opencode-codotchi/package.json` | chore: bump version to 2.16.5 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.16.5 (was drifted at 2.16.3) |
| `claude-desktop-codotchi/manifest.json` | chore: bump version to 2.16.5 (was drifted at 2.16.3) |

---

## v2.16.3 — previous

### Changes from v2.16.2

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | fix: BUGFIX-142 — add `applyTokenCostView()`, applying the same energy/happiness deltas as Pat with no weight, events, or attention-call side effects |
| `vscode/src/sidebarProvider.ts` | fix: BUGFIX-142 — `"token_cost"` case calls `applyTokenCostView()` and broadcasts state before showing the cost bubble |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | fix: BUGFIX-142 — mirror — add `applyTokenCostView()` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: BUGFIX-142 — mirror — `"token_cost"` branch calls `applyTokenCostView()` |
| `developer_notes/BUGFIXES.md` | docs: add BUGFIX-142 |
| `developer_notes/vscode/FEATURES.md` | docs: update the "Today's Token Cost" rows to describe the restored energy/happiness cost |
| `vscode/README.md` | docs: "Today's Token Cost" section now notes it costs energy and boosts happiness, same as a Pat |
| `pycharm/README.md` | docs: mirror — same "Today's Token Cost" wording |
| `vscode/package.json` | chore: bump version to 2.16.3 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.16.3 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.16.3 |
| `opencode-codotchi/package.json` | chore: bump version to 2.16.3 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.16.3 |
| `claude-desktop-codotchi/manifest.json` | chore: bump version to 2.16.3 |

---

## v2.16.2 — previous

### Changes from v2.16.1

| File | What changed |
|------|-------------|
| `vscode/src/sidebarProvider.ts` | fix: BUGFIX-140 — remove `pat(state)` call from the `"token_cost"` case; viewing token cost no longer mutates energy/happiness/weight or fires the `"patted"` event |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: BUGFIX-140 — mirror — remove `pat(state)` call from the `"token_cost"` branch |
| `vscode/media/sidebar.js` | fix: BUGFIX-141 — remove the `petX = null` reset in `resizeCanvas()`; the existing per-frame clamp keeps the pet in-bounds without recentring it on every Play/Pat click |
| `pycharm/src/main/resources/webview/sidebar.js` | fix: BUGFIX-141 — mirror — same `resizeCanvas()` fix |
| `developer_notes/BUGFIXES.md` | docs: add BUGFIX-140, BUGFIX-141 |
| `vscode/src/gameEngine.ts` | feat: export `ROTATION_ANIMALS` so `customCharacters.ts` can reuse it |
| `vscode/src/customCharacters.ts` | feat: expand the `"dylscoop"` pool from `["tim", "stu"]` to the full rotation + tim + stu + roo (10 total); `getCustomCharacterByPasscode()` now synthesizes a vanilla `CustomCharacter` for pool picks with no dedicated registry entry (plain rotation animals), so the picked spriteType is always forced correctly |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | feat: make `ROTATION_ANIMALS` public (`private val` → `val`) so `CustomCharacters.kt` can reuse it |
| `pycharm/src/main/kotlin/com/codotchi/CustomCharacters.kt` | feat: mirror — same `"dylscoop"` pool expansion and vanilla-character synthesis |
| `developer_notes/vscode/FEATURES.md` | docs: update the `"dylscoop"` pool row to describe the 10-member pool |
| `vscode/package.json` | chore: bump version to 2.16.2 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.16.2 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.16.2 |
| `opencode-codotchi/package.json` | chore: bump version to 2.16.2 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.16.2 |
| `claude-desktop-codotchi/manifest.json` | chore: bump version to 2.16.2 (was drifted at 2.15.3) |

---

## v2.16.1 — previous

### Changes from v2.16.0

| File | What changed |
|------|-------------|
| `vscode/src/sidebarProvider.ts` | fix: correct OpenCode field names in `scanDailyUsage()` Track B — was reading `dailyCostUSD`/`dailyTokens`/`dailyMessages` (undefined) instead of `costUSD`/`tokens`/`messages`; remove non-existent `costEvents` hourly loop |
| `vscode/README.md` | docs: add "Today's Token Cost" section describing the Play → cost feature |
| `pycharm/README.md` | docs: add "Today's Token Cost" section (feature now available in PyCharm too) |
| `pycharm/src/main/resources/webview/sidebar.html` | feat: add "Today's Token Cost" button to Play overlay |
| `pycharm/src/main/resources/webview/sidebar.js` | feat: add click handler for `btn-mg-cost` → sends `token_cost` command; extend message listener to handle `showBubble` type |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | feat: add `postMessage(payload)` method for sending arbitrary JSON events to the webview |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | feat: add `scanDailyUsage()` (reads Claude Code JSONL + OpenCode daily JSON); add `token_cost` command case (calls `pat()`, dispatches `showBubble` payload); add `token_cost` to `sleepBlocked` and `pauseBlocked` |
| `vscode/src/customCharacters.ts` | fix: correct cat custom character label from "Pet"/"Play or Pet" to "Pat"/"Play or Pat" |
| `vscode/media/customCharacters.js` | fix: mirror — same cat label correction |
| `pycharm/src/main/kotlin/com/codotchi/CustomCharacters.kt` | fix: mirror — same cat label correction |
| `pycharm/src/main/resources/webview/customCharacters.js` | fix: mirror — same cat label correction |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | fix: remove `rooster` and `tiger` from `ROTATION_ANIMALS` to match VS Code's 7-animal pool (rooster/tiger sprite data doesn't exist in VS Code — cross-IDE rendering would break) |
| `claude-codotchi/scripts/state.mjs` | feat: claude-codotchi now merges its pet identity with whichever of VS Code/PyCharm is most recently active instead of keeping its own separate pet (see BUGFIX-139) — adds `resolvePyCharmStatePath()`, `resolveCanonicalPetPath()`; `loadStateFile()`/`saveStateFile()` prefer the resolved anchor and write back to it |
| `claude-codotchi/scripts/action.mjs` | fix: "live IDE peek" loop now skips whichever IDE was used as the merge anchor, since it's already the primary bubble |
| `claude-codotchi/scripts/statusline.mjs` | fix: same anchor-skip as `action.mjs` |
| `claude-codotchi/tests/unit/state.test.mjs` | test: cover `resolveCanonicalPetPath`/`resolveVSCodeStatePath`/`resolvePyCharmStatePath`/`loadStateFile`/`saveStateFile` merge logic |
| `claude-codotchi/tests/integration/actionMerge.test.mjs` | test: new — end-to-end check that `action.mjs status` prints the merged IDE pet's name instead of the local "Copilot" fallback |
| `claude-codotchi/package.json` | chore: bump version to 2.16.1; add integration test to `test` script |
| `claude-codotchi/.claude-plugin/plugin.json` | chore: bump version to 2.16.1 |
| `vscode/package.json` | chore: bump version to 2.16.1 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.16.1 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.16.1 |
| `opencode-codotchi/package.json` | chore: bump version to 2.16.1 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.16.1 |
| `developer_notes/BUGFIXES.md` | docs: add BUGFIX-139 |
| `developer_notes/VERSIONS.md` | docs: add this section (merged from `fix/opencode-field-names-v2161` and `feat/claude-codotchi-ide-merge`, both independently landing on v2.16.1) |

---

## v2.16.0 — previous

### Changes from v2.15.3

| File | What changed |
|------|-------------|
| `claude-codotchi/scripts/action.mjs` | feat: import `loadIDEStateFile` from `state.mjs`; after loading local state, scan VS Code and PyCharm state files, apply offline decay, collect "live" IDE pets (saved within 60 s); render each live IDE pet's art + speech bubble below the local pet's bubble |
| `vscode/media/sidebar.html` | feat: add "Today's Token Cost" button (`btn-mg-cost`) to the minigame-select overlay below Pat |
| `vscode/media/sidebar.js` | feat: wire click handler for `btn-mg-cost` → sends `token_cost` command to extension host; extend message listener to handle `type: "showBubble"` and call `showBubble(text)` directly |
| `vscode/src/sidebarProvider.ts` | feat: add `import * as os from "os"`; add `MODEL_PRICING` table + `pricingForModel()` + `scanDailyUsage()` (reads `~/.claude/projects/*.jsonl`, sums cost/tokens/messages/last-1h cost for today); add `token_cost` case to `handleWebviewMessage` — computes formatted cost string and posts `showBubble` message back without consuming energy |
| `vscode/src/customCharacters.ts` | feat: add `CUSTOM_CHARACTER_POOLS` map (`"dylscoop" → ["tim", "stu"]`); update `getCustomCharacterByPasscode` to randomly pick from the pool before falling back to exact-passcode lookup |
| `pycharm/src/main/kotlin/com/codotchi/CustomCharacters.kt` | feat: mirror — add `CUSTOM_CHARACTER_POOLS` map and update `getCustomCharacterByPasscode` with the same pool-pick logic |
| `claude-codotchi/.claude-plugin/plugin.json` | chore: bump version to 2.16.0 |
| `claude-codotchi/package.json` | chore: bump version to 2.16.0 |
| `developer_notes/VERSIONS.md` | docs: add v2.16.0 changes |
| `developer_notes/vscode/FEATURES.md` | docs: document "Today's Token Cost" minigame overlay option and claude-codotchi IDE pet linking |
| `vscode/package.json` | chore: bump version to 2.16.0 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.16.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.16.0 |
| `opencode-codotchi/package.json` | chore: bump version to 2.16.0 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.16.0 (was stale at 2.15.2) |

---

## v2.15.3 — previous

### Changes from v2.15.2

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/usageBackfill.ts` | feat: `sumCompletedAssistantUsage()` now also returns `messages` (count of completed assistant messages included in the totals) |
| `opencode-codotchi/src/index.ts` | feat: track `dailyMessages` (persisted in `codotchi-daily.json`, reset at UTC midnight alongside `dailyCostUSD`/`dailyTokens`); Track A SQL query now also selects `COUNT(*) AS messages`; Track B fallback and pendingLiveEvents replay updated to keep `dailyMessages` in sync; wire `dailyMessages` through all 3 `buildContextualSpeech` call sites |
| `opencode-codotchi/src/asciiArt.ts` | feat: `buildContextualSpeech` gains a `dailyMessages` parameter; the pet's speech bubble now shows average tokens **per message** (`dailyTokens / dailyMessages`) instead of the raw cumulative daily total, keeping the number comparable to the model's context window instead of growing unbounded; falls back to the raw total when `dailyMessages` is 0 |
| `opencode-codotchi/tests/unit/usageBackfill.test.ts` | test: cover the new `messages` count field |
| `opencode-codotchi/tests/unit/asciiArt.test.ts` | test: cover tokens-per-message averaging (all 4 speech tiers, zero-message fallback guard, no NaN/Infinity) |
| `claude-codotchi/scripts/state.mjs` | feat: `scanAllDailyUsage()` (via `accumulateDailyUsage()`) now also returns `messageCount` |
| `claude-codotchi/src/asciiArt.ts` | feat: mirror of the OpenCode `buildContextualSpeech` change — new `dailyMessages` parameter, same tokens-per-message averaging behaviour |
| `claude-codotchi/scripts/hook-session-start.mjs`, `hook-stop.mjs`, `hook-post-tool.mjs`, `statusline.mjs`, `action.mjs` | feat: wire `messageCount` through to `buildContextualSpeech` at all 5 call sites |
| `claude-codotchi/dist/asciiArt.js` (+ `.d.ts`, sourcemaps) | chore: rebuilt from `src/asciiArt.ts` via `npm run build` |
| `claude-codotchi/tests/unit/state.test.mjs` | test: new — first-ever unit test harness for `claude-codotchi`; covers `messageCount` counting, date filtering, and malformed-input robustness using a temporary fixture `~/.claude/projects` tree |
| `claude-codotchi/tests/unit/asciiArt.test.mjs` | test: new — covers tokens-per-message averaging against the compiled `dist/asciiArt.js` |
| `claude-codotchi/package.json` | chore: add `"test": "node --test tests/unit/state.test.mjs tests/unit/asciiArt.test.mjs"` script; bump version to 2.16.2 |
| `opencode_user_guide.md` | docs: reword "Daily Cost & Token Tracking" section to describe the average-tokens-per-message behaviour instead of a cumulative daily total |
| `developer_notes/vscode/FEATURES.md` | docs: update "OpenCode daily cost + token speech" row to describe the `dailyTokens / dailyMessages` average and its fallback behaviour |
| `vscode/package.json` | chore: bump version to 2.15.3 (no functional change — kept in lockstep per `release-checklist`) |
| `pycharm/build.gradle.kts` | chore: bump version to 2.15.3 (no functional change) |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.15.3 (no functional change) |
| `opencode-codotchi/package.json` | chore: bump version to 2.15.3 |

---

## v2.15.2 — previous

### Changes from v2.15.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | fix: enable `codotchi.aiMode` by default (was `false`, now `true`) so AI agent edits don't keep the pet perpetually active |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiSettings.kt` | fix: set `aiMode` default to `true` in State class and update doc comment |
| `developer_notes/vscode/FEATURES.md` | docs: update aiMode default to `true` in settings reference table |
| `vscode/package.json` | chore: bump version to 2.15.2 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.15.2 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.15.2 |
| `opencode-codotchi/package.json` | chore: bump version to 2.15.2 |
| `claude-desktop-codotchi/package.json` | chore: bump version to 2.15.2 |
| `vscode/codotchi-2.15.2.vsix` | Rebuilt VS Code extension artifact for v2.15.2 |
| `pycharm/build/distributions/pycharm-codotchi-2.15.2.zip` | Rebuilt PyCharm plugin artifact for v2.15.2 |
| `opencode-codotchi/opencode-codotchi-2.15.2.zip` | Rebuilt OpenCode plugin zip for v2.15.2 |
| `claude-desktop-codotchi/codotchi-desktop.mcpb` | Rebuilt Claude Desktop mcpb for v2.15.2 |
| `claude-codotchi/src/gameEngine.ts` | feat: add `immortal` flag to `GameConfig` + export `LOCAL_PET_GAME_CONFIG` with `immortal: true`; immortal pet never dies (health floored at 1, death checks skipped) |
| `claude-codotchi/src/asciiArt.ts` | fix: add leading space to `buildSpeechBubble` name/stage header line for alignment under pet art (BUGFIX-137) |
| `claude-codotchi/scripts/action.mjs` | fix: remove `buildStatusBlock` from art-mode output; strip ANSI before stdout; simplify message branching (BUGFIX-136, BUGFIX-137) |
| `claude-codotchi/panel/` | chore: delete pixel-art widget panel — ASCII-art only going forward (BUGFIX-138) |
| `claude-desktop-codotchi/src/state.ts` | feat: share most-recently-modified IDE state file (VS Code / PyCharm) instead of isolated Desktop state; drop `mealsGivenThisCycle` persistence; add `devMode` via `CODOTCHI_DEV_MODE` env var (BUGFIX-138) |
| `claude-desktop-codotchi/src/tools.ts` | feat: remove `tick` tool; switch render to `buildSpeechBubble`; add `applyDevMode` revival logic (BUGFIX-138) |
| `claude-desktop-codotchi/src/server.ts` | chore: remove MCP App resource/widget layer (`registerAppResource`, `registerAppTool`); switch to plain `server.registerTool`; drop `codotchi_tick` registration (BUGFIX-138) |
| `claude-desktop-codotchi/ui/` | chore: delete MCP App pixel-art widget UI — ASCII-art only going forward (BUGFIX-138) |
| `claude-desktop-codotchi/package.json` | fix: revert version drift 2.15.3 → 2.15.2 |

---

## v2.15.1 — previous

### Changes from v2.15.0

| File | What changed |
|------|-------------|
| `vscode/media/spriteConstants.js` | feat: rework dog sprite — new beige/tan palette, grid resized to 136×128 to match cat |
| `pycharm/src/main/resources/webview/spriteConstants.js` | feat: rework dog sprite — new beige/tan palette, grid resized to 136×128 to match cat |
| `vscode/media/sprites.js` | feat: replace dog sprite data with new 136×128 grid frames |
| `pycharm/src/main/resources/webview/sprites.js` | feat: replace dog sprite data with new 136×128 grid frames |
| `vscode/media/sidebar.js` | feat: scale down cat and dog renders to 0.85× at medium pet size (was 1.0×) |
| `pycharm/src/main/resources/webview/sidebar.js` | feat: scale down cat and dog renders to 0.85× at medium pet size (was 1.0×) |
| `vscode/package.json` | chore: bump version to 2.15.1 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.15.1 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.15.1 |
| `opencode-codotchi/package.json` | chore: bump version to 2.15.1 |
| `vscode/codotchi-2.15.1.vsix` | Rebuilt VS Code extension artifact for v2.15.1 |
| `pycharm/build/distributions/pycharm-codotchi-2.15.1.zip` | Rebuilt PyCharm plugin artifact for v2.15.1 |
| `claude-desktop-codotchi/` | feat: new Claude Desktop integration — .mcpb bundle, pet rendered as ASCII art in chat, rewards while talking via `codotchi_activity` tool |
| `claude-desktop-codotchi/package.json` | feat: initial package — deps @modelcontextprotocol/sdk |
| `claude-desktop-codotchi/manifest.json` | feat: MCPB manifest v0.2 — 7 tools, user_config (pet_name, pet_type) |
| `claude-desktop-codotchi/src/server.ts` | feat: MCP server — plain `server.registerTool` tools returning ASCII art text + structuredContent payload |
| `claude-desktop-codotchi/src/tools.ts` | feat: tool handlers — show/activity/feed/pat/sleepToggle/clean/medicine |
| `claude-desktop-codotchi/src/state.ts` | feat: state + session persistence — offline-decay catch-up, daily session sidecar |
| `claude-desktop-codotchi/src/gameEngine.ts` | feat: copy of shared game engine (from claude-codotchi/src/gameEngine.ts) |
| `claude-desktop-codotchi/src/asciiArt.ts` | feat: copy of shared ASCII renderer (from claude-codotchi/src/asciiArt.ts) |
| `claude-desktop-codotchi/scripts/build.mjs` | feat: build script — typecheck + esbuild server (ESM) |
| `claude-desktop-codotchi/scripts/bundle-mcpb.mjs` | feat: .mcpb bundler using adm-zip (forward-slash ZIP entries) |
| `README.md` | docs: add Claude Desktop to platforms table and repo layout |
| `claude-desktop-codotchi/README.md` | docs: new README — install, tools table, rewards/speech bubble, dev commands |

---

## v2.14.1 — previous

### Changes from v2.14.0

| File | What changed |
|------|-------------|
| `vscode/README.md` | chore: replace monkey/dog/snake showcase sprites with dog/dragon/kangaroo (root-level PNG paths) |
| `pycharm/README.md` | chore: replace monkey/dog/snake showcase sprites with dog/dragon/kangaroo (root-level PNG paths) |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: replace monkey/dog/snake showcase sprites with dog/dragon/kangaroo (root-level PNG paths) |
| `vscode/package.json` | chore: bump version to 2.14.1 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.14.1 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.14.1 |
| `opencode-codotchi/package.json` | chore: bump version to 2.14.1 |
| `vscode/codotchi-2.14.1.vsix` | Rebuilt VS Code extension artifact for v2.14.1 |
| `pycharm/build/distributions/pycharm-codotchi-2.14.1.zip` | Rebuilt PyCharm plugin artifact for v2.14.1 |
| `opencode-codotchi/opencode-codotchi-2.14.1.zip` | Rebuilt OpenCode plugin zip for v2.14.1 |
| `vscode/package.json` | chore: add marketplace metadata — keywords, bugs, homepage, pricing, galleryBanner, fix repository URL to codotchi |
| `vscode/CHANGELOG.md` | chore: create CHANGELOG.md with v2.14.1 and v2.14.0 entries for VS Code Marketplace |
| `vscode/README.md` | chore: add Preview section with example_skippy.png screenshot |
| `pycharm/README.md` | chore: add Preview section with example_skippy.png screenshot |
| `vscode/codotchi-2.14.1.vsix` | Rebuilt with marketplace metadata changes |
| `pycharm/build/distributions/pycharm-codotchi-2.14.1.zip` | Rebuilt with README preview section |

---

## v2.11.7 — previous

### Changes from v2.11.6

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/index.ts` | fix: daily cost inflation from streaming chunk double-count, stale sidecar pre-seeding, and Math.max cross-window lock-in (BUGFIX-134) |
| `opencode-codotchi/package.json` | chore: bump version to 2.11.7 |
| `opencode-codotchi/opencode-codotchi-2.11.7.zip` | Rebuilt OpenCode plugin zip for v2.11.7 |
| `claude-codotchi/scripts/state.mjs` | fix: replace checkpoint/delta accumulator with direct scanAllDailyUsage() — eliminates inflated daily cost from multi-day sessions and stale daily JSON (BUGFIX-135) |
| `claude-codotchi/.claude-plugin/plugin.json` | chore: bump version to 2.11.7 |
| `claude-codotchi/package.json` | chore: bump version to 2.11.7 |
| `claude-codotchi/claude-codotchi-2.11.7.zip` | Rebuilt Claude Code plugin zip for v2.11.7 |

---

## v2.11.6 — previous

### Changes from v2.11.3

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/index.ts` | fix: pendingLiveEvents double-count when Track A succeeds — use trackASnapshotTime as dedup boundary instead of latestBackfillTsAll (BUGFIX-133) |
| `opencode-codotchi/package.json` | chore: bump version to 2.11.6 |
| `opencode-codotchi/opencode-codotchi-2.11.6.zip` | Rebuilt OpenCode plugin zip for v2.11.6 |

---

## v2.11.3 — previous

### Changes from v2.11.2

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/index.ts` | fix: daily cost differs across windows and can be inflated — add fs.watch cross-window sync and backfill double-count fix (BUGFIX-132) |
| `claude-codotchi/scripts/state.mjs` | fix: daily cost read-modify-write race across concurrent windows — add verify-and-repair retry pattern (BUGFIX-132) |
| `opencode-codotchi/package.json` | chore: bump version to 2.11.3 |
| `claude-codotchi/package.json` | chore: bump version to 2.11.3 |
| `vscode/package.json` | chore: bump version to 2.11.3 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.11.3 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.11.3 |
| `opencode-codotchi/opencode-codotchi-2.11.3.zip` | Rebuilt OpenCode plugin zip for v2.11.3 |
| `claude-codotchi/claude-codotchi-2.11.3.zip` | Rebuilt Claude Code plugin zip for v2.11.3 |

---

## v2.11.2 — previous

### Changes from v2.11.1

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/index.ts` | fix: add 30 s cooldown to `text.complete` pet art rendering to prevent duplicate pet bubbles within a single agentic turn (BUGFIX-131) |
| `opencode-codotchi/package.json` | chore: bump version to 2.11.2 |
| `vscode/package.json` | chore: bump version to 2.11.2 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.11.2 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.11.2 |
| `claude-codotchi/package.json` | chore: bump version to 2.11.2 |
| `vscode/codotchi-2.11.2.vsix` | Rebuilt VS Code extension artifact for v2.11.2 |
| `pycharm/build/distributions/pycharm-codotchi-2.11.2.zip` | Rebuilt PyCharm plugin artifact for v2.11.2 |
| `opencode-codotchi/opencode-codotchi-2.11.2.zip` | Rebuilt OpenCode plugin zip for v2.11.2 |
| `claude-codotchi/claude-codotchi-2.11.2.zip` | Rebuilt Claude Code plugin zip for v2.11.2 |

---

## v2.11.1 — previous

### Changes from v2.11.0

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/asciiArt.ts` | fix: reduce leading spaces on baby stage head line from 5 to 4 in all 5 moods — head was 1 column too far right relative to torso (BUGFIX-129) |
| `claude-codotchi/src/asciiArt.ts` | fix: same baby stage head alignment fix as opencode-codotchi (BUGFIX-129) |
| `opencode-codotchi/src/asciiArt.ts` | fix: reduce leading spaces on baby stage arms line from 3 to 2 in all 5 moods — arms were 1 column too far right (BUGFIX-130) |
| `claude-codotchi/src/asciiArt.ts` | fix: same baby stage arms alignment fix as opencode-codotchi (BUGFIX-130) |
| `opencode-codotchi/package.json` | chore: bump version to 2.11.1 |
| `vscode/package.json` | chore: bump version to 2.11.1 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.11.1 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.11.1 |
| `claude-codotchi/package.json` | chore: bump version to 2.11.1 |
| `vscode/codotchi-2.11.1.vsix` | Rebuilt VS Code extension artifact for v2.11.1 |
| `pycharm/build/distributions/pycharm-codotchi-2.11.1.zip` | Rebuilt PyCharm plugin artifact for v2.11.1 |
| `opencode-codotchi/opencode-codotchi-2.11.1.zip` | Rebuilt OpenCode plugin zip for v2.11.1 |
| `claude-codotchi/claude-codotchi-2.11.1.zip` | Rebuilt Claude Code plugin zip for v2.11.1 |

---

## v2.11.0 — previous

### Changes from v2.10.2

| File | What changed |
|------|-------------|
| `claude-codotchi/src/asciiArt.ts` | feat: add `FG_ORANGE` ANSI colour constant; replace 🚨 with 🔴 in shout suffix, ⚠️ with 🟡 in warn suffix, prefix normal-tier cost phrases with 🟢; remove usage-light emoji from the no-cost-no-tokens fallback |
| `claude-codotchi/scripts/state.mjs` | feat: rewrite `accumulateDailyUsage()` — reads per-session JSONL transcript from `~/.claude/projects/` and computes real cost+token totals using model-specific pricing table; adds `scanAllDailyUsage()` fallback; deprecates `accumulateDailyCost()` |
| `claude-codotchi/scripts/state.mjs` | feat: add `readSessionUsage(sessionId)` — parses assistant turns in a session JSONL and sums cost+tokens; add `MODEL_PRICING` table for opus-4, sonnet-4, haiku-4, opus-3, sonnet-3, haiku-3 |
| `claude-codotchi/scripts/state.mjs` | feat: add `petSpeechIntervalMs: 300000` to `DEFAULT_CONFIG` |
| `claude-codotchi/scripts/action.mjs` | feat: add `orangethreshold`, `redthreshold`, `levels`, and `speechinterval` actions; show contextual speech bubble above stat block on status/default action |
| `claude-codotchi/scripts/hook-post-tool.mjs` | feat: emit periodic mid-session pet speech as `systemMessage` based on `petSpeechIntervalMs` config |
| `claude-codotchi/scripts/hook-session-start.mjs` | feat: call `accumulateDailyUsage()` to populate real cost/tokens into session-start speech bubble |
| `claude-codotchi/scripts/hook-stop.mjs` | feat: call `accumulateDailyUsage()` to populate real cost/tokens into session-stop speech bubble |
| `claude-codotchi/scripts/statusline.mjs` | feat: switch from `accumulateDailyCost()` to `accumulateDailyUsage()`; fix stdin read to use fd 0 instead of `/dev/stdin`; set bubble colour to `orange` (not `yellow`) at warn tier |
| `claude-codotchi/commands/codotchi.md` | feat: expand slash command — add `orangethreshold`, `redthreshold`, `levels`, `speechinterval` actions; improve blank-argument behaviour to show art + action list |
| `claude-codotchi/.claude-plugin/plugin.json` | chore: updated plugin metadata |
| `claude-codotchi/dist/asciiArt.js` | chore: rebuilt dist from updated asciiArt.ts |
| `claude-codotchi/dist/gameEngine.js` | chore: rebuilt dist |
| `claude-codotchi/package.json` | chore: bump version to 2.11.0 |
| `vscode/package.json` | chore: bump version to 2.11.0 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.11.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.11.0 |
| `opencode-codotchi/package.json` | chore: bump version to 2.11.0 |
| `vscode/codotchi-2.11.0.vsix` | Rebuilt VS Code extension artifact for v2.11.0 |
| `pycharm/build/distributions/pycharm-codotchi-2.11.0.zip` | Rebuilt PyCharm plugin artifact for v2.11.0 |
| `opencode-codotchi/opencode-codotchi-2.11.0.zip` | Rebuilt OpenCode plugin zip for v2.11.0 |
| `claude-codotchi/claude-codotchi-2.11.0.zip` | Rebuilt Claude Code plugin zip for v2.11.0 |

---

## v2.10.2 — previous

### Changes from v2.9.0

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/usageBackfill.ts` | feat: add `TimestampedUsageEntry` interface and `extractTimestampedUsage()` — returns per-message cost+token entries with `completedAt` timestamps for rolling 1h window |
| `opencode-codotchi/src/index.ts` | feat: add `costEvents` rolling buffer and `lastHourUsage()` helper — tracks completed assistant messages by timestamp for last-1h cost/token sum |
| `opencode-codotchi/src/index.ts` | feat: push entry to `costEvents` on every `message.updated` assistant event; seed from historical messages in `backfillDailyUsage()` |
| `opencode-codotchi/src/index.ts` | feat: pass `lastHourCostUSD` and `lastHourTokens` to all three `buildContextualSpeech()` call sites |
| `opencode-codotchi/src/asciiArt.ts` | feat: add `lastHourCostUSD` and `lastHourTokens` params to `buildContextualSpeech()`; append `($X.XX last 1h)` fragment to cost suffix in all three tiers (normal, warn, shout) |
| `vscode/package.json` | chore: bump version to 2.10.2 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.10.2 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.10.2 |
| `opencode-codotchi/package.json` | chore: bump version to 2.10.2 |

---

## v2.8.2 — previous

### Changes from v2.8.1

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/asciiArt.ts` | fix: add `tierEmoji` field to `buildContextualSpeech()` return type; map returns green 🟢, yellow 🟡, red 🔴 based on cost tier (BUGFIX-128) |
| `opencode-codotchi/src/asciiArt.ts` | fix: add optional `tierEmoji` parameter to `buildSpeechBubble()` and prepend to header line so emoji survives ANSI stripping (BUGFIX-128) |
| `opencode-codotchi/src/index.ts` | fix: revert code block from `` ```ansi `` to plain `` ``` ``; destructure `tierEmoji` from `buildContextualSpeech()`; strip ANSI codes from all bubbles with `bubbles.map(stripAnsi)` before inserting into output — fixes text selection misalignment caused by ANSI escape codes (BUGFIX-128) |
| `opencode-codotchi/package.json` | chore: bump version to 2.8.2 |

---

## v2.8.1 — previous

### Changes from v2.8.0

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/index.ts` | feat: change code block fence from `` ``` `` to `` ```ansi `` to preserve ANSI color codes in speech bubbles (reverted in v2.8.2 due to selection misalignment) |

---

## v2.7.4 — previous

### Changes from v2.7.3

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/asciiArt.ts` | fix: replace random cost suffix phrases at shout/warn tiers with single emoji-prefixed format (`🚨 $X TODAY — CHECK YOUR USAGE!` / `⚠️ $X today — getting spendy.`) so the alert appears inside the speech bubble (BUGFIX-125) |
| `opencode-codotchi/src/index.ts` | fix: remove `costPrefix` blockquote above code block — cost alert is now fully contained inside the speech bubble text |
| `opencode-codotchi/src/asciiArt.ts` | fix: replace `String.length`/`.padEnd()` with `visualLength()`/`visualPadEnd()` in `buildBubble` — bubble borders now align correctly when message contains wide emoji like 🚨/⚠️ (BUGFIX-126) |
| `opencode-codotchi/bin/install.js` | fix: always rebuild bundle on install instead of skipping if file exists — prevents stale bundle from prior version being installed (BUGFIX-127) |
| `opencode-codotchi/opencode-codotchi-2.7.4.zip` | Rebuilt distributable zip for v2.7.4 (includes BUGFIX-126 bubble alignment fix and BUGFIX-127 install fix) |
| `vscode/package.json` | chore: bump version to 2.7.4 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.7.4 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.7.4 |
| `opencode-codotchi/package.json` | chore: bump version to 2.7.4 |

---

## v2.7.3 — previous

### Changes from v2.7.2

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/asciiArt.ts` | feat: shout-tier speech now coloured red (`FG_RED`); warn-tier suffix coloured yellow (`FG_YELLOW`) |
| `opencode-codotchi/src/index.ts` | feat: suppress stat notifications (hunger, happiness, energy, sickness, poop, gift, misbehaviour) for OpenCode-local pet — only wakeup, evolution, and old-age death events are shown |
| `opencode-codotchi/src/index.ts` | fix: add markdown cost-tier prefix (`costPrefix`) in `experimental.text.complete` hook — 🚨 bold blockquote at shout tier, ⚠️ italic blockquote at warn tier (BUGFIX-124) |
| `opencode-codotchi/package.json` | chore: bump version to 2.7.3 |
| `opencode-codotchi/opencode-codotchi-2.7.3.zip` | Rebuilt distributable zip for v2.7.3 |

---

## v2.7.2 — previous

### Changes from v2.7.1

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/index.ts` | feat: rename action — rename the OpenCode-local pet via `/codotchi rename <name>`; default pet name changed from random pool to always "Copilot" |
| `opencode-codotchi/package.json` | chore: bump version to 2.7.2 |
| `opencode-codotchi/opencode-codotchi-2.7.2.zip` | Rebuilt distributable zip for v2.7.2 |

---

## v2.7.1 — previous

### Changes from v2.7.0

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/asciiArt.ts` | fix: widen speech bubble cost/token gate — `if (dailyCostUSD > 0 \|\| dailyTokens > 0)`; add token-only compact branch for free/local models (BUGFIX-121) |
| `opencode-codotchi/src/index.ts` | fix: include `tokens.reasoning` in daily token accumulation (BUGFIX-122) |
| `opencode-codotchi/tests/unit/asciiArt.test.ts` | test: add 4 cases covering token-only, normal cost, warn, and shout tiers |
| `opencode-codotchi/package.json` | chore: bump version to 2.7.1 |
| `opencode-codotchi/opencode-codotchi-2.7.1.zip` | Rebuilt distributable zip for v2.7.1 |
| `opencode-codotchi/src/asciiArt.ts` | fix: cost/token suffix now always appended — restructured `buildContextualSpeech` to use single `phrase` variable instead of early returns (BUGFIX-123) |
| `opencode-codotchi/tests/unit/asciiArt.test.ts` | test: 8 new cases covering cost suffix on all contextual override branches |

---

## v2.7.0 — previous

### Changes from v2.6.1

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/asciiArt.ts` | feat: add `formatTokens()` and `formatCost()` helpers; extend `buildContextualSpeech()` with 4 new params (`dailyCostUSD`, `dailyTokens`, `costWarnThreshold`, `costShoutThreshold`) and three-tier cost speech (normal / warning / ALL CAPS shouting) |
| `opencode-codotchi/src/index.ts` | feat: daily cost+token accumulation across sessions (sidecar `codotchi-daily.json`); configurable thresholds (`codotchi-config.json`); `warnthreshold`/`shoutthreshold` slash commands; OpenCode-local unkillable pet (`codotchi-local.json`) that evolves with time and conversations, hidden when IDE pet is live |
| `opencode-codotchi/commands/codotchi.md` | feat: add `warnthreshold`/`shoutthreshold` routing rows and help text |
| `vscode/package.json` | chore: bump version to 2.7.0 |
| `pycharm/build.gradle.kts` | chore: bump version to 2.7.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | chore: bump version to 2.7.0 |
| `opencode-codotchi/package.json` | chore: bump version to 2.7.0 |
| `vscode/media/sprites.js` | fix: horizontally mirror all five roo sprite stages so Roogotchi faces left in raw data and walks correctly (BUGFIX-171) |
| `pycharm/src/main/resources/webview/sprites.js` | fix: mirror roo sprite stages (BUGFIX-171) |
| `scripts/mirror_roo.js` | chore: add helper script used to mirror roo pixel rows |
| `vscode/media/sidebar.js` | fix: spriteLabel now derived from spriteType, not defaultName — shiba passcode shows "Dog" not "Codotchi" (BUGFIX-120) |
| `pycharm/src/main/resources/webview/sidebar.js` | fix: same spriteLabel fix as VS Code (BUGFIX-120) |

---

## v2.6.1 — previous

### Changes from v2.6.0

| File | What changed |
|------|-------------|
| `scripts/import_sprite.ps1` | feat: add interactive PowerShell launcher for import_sprite.js with file picker dialog and prompts for all flags |
| `scripts/import_sprite.bat` | feat: add double-click batch launcher that calls import_sprite.ps1 via PowerShell |

---

## v2.6.0 — previous

### Changes from v2.5.12

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.6.0 |
| `vscode/package-lock.json` | Version metadata aligned to 2.6.0 |
| `pycharm/build.gradle.kts` | Version bumped to 2.6.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.6.0 |
| `opencode-codotchi/package.json` | Version bumped to 2.6.0 |
| `opencode-codotchi/package-lock.json` | Version metadata aligned to 2.6.0 |
| `vscode/media/sprites.js` | feat: replace the built-in `dog` sprite with imported 573×550 Shiba grids for all five stages |
| `pycharm/src/main/resources/webview/sprites.js` | feat: mirror the imported 573×550 Shiba dog grids |
| `vscode/media/spriteConstants.js` | feat: update the dog palette and grid metadata for the imported Shiba image |
| `pycharm/src/main/resources/webview/spriteConstants.js` | feat: mirror the imported Shiba dog palette and grid metadata |
| `vscode/src/customCharacters.ts` | feat: add `shiba` character code mapping to `dog` with Shibagotchi defaults |
| `vscode/media/customCharacters.js` | feat: expose the `shiba` dog passcode in the webview runtime |
| `pycharm/src/main/kotlin/com/codotchi/CustomCharacters.kt` | feat: mirror the `shiba` dog passcode |
| `pycharm/src/main/resources/webview/customCharacters.js` | feat: mirror the `shiba` dog passcode in the webview runtime |
| `scripts/gen_sprites.js` | feat: remove `dog` from procedural sprite generation because dog is now imported from image data |
| `.opencode/skills/sprite-import/SKILL.md` | docs: add a reusable sprite-import workflow skill based on the Shiba import |
| `README.md` | docs: update release artifact filenames and current release to v2.6.0 |
| `opencode-codotchi/README.md` | docs: update OpenCode zip examples to v2.6.0 |
| `developer_notes/SPRITES.md` | docs: document the imported Shiba dog palette, grid, and passcode relationship |
| `developer_notes/sprites/dog.md` | docs: add dedicated imported dog sprite note and sprite-rule checklist |
| `developer_notes/DEV_NOTES.md` | docs: add `shiba` to the custom-character passcode table |

### Updated constants

```js
ANIMAL_PALETTES.dog = { primary: "#f2994a", secondary: "#f2eadf", accent: "#5b2f1f", background: "#1a1a1a" }
SPRITE_GRID_META.dog = { cols: 573, rows: 550, legRowStart: 385 }
```

---

## v2.5.12 — previous

### Changes from v2.5.11

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.5.12 |
| `pycharm/build.gradle.kts` | Version bumped to 2.5.12 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.5.12 |
| `opencode-codotchi/package.json` | Version bumped to 2.5.12 |
| `vscode/src/gameEngine.ts` | fix: replace `STANDARD_SPRITE_TYPES` with `ZODIAC_ANIMALS` + `ROTATION_ANIMALS` enums; rewrite `randomSpriteType()` to equal-probability uniform pick from `ROTATION_ANIMALS`; update `SpriteType` union (BUGFIX-118) |
| `opencode-codotchi/src/gameEngine.ts` | fix: same restructure — add `ROTATION_ANIMALS`, update `randomSpriteType()`, update `SpriteType` union (BUGFIX-118) |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | fix: replace `STANDARD_SPRITE_TYPES` with `ZODIAC_ANIMALS` + `ROTATION_ANIMALS`; rewrite `randomSpriteType()` to uniform pick from `ROTATION_ANIMALS` (BUGFIX-118) |
| `vscode/tests/unit/gameEngine.test.ts` | test: replace `randomSpriteType includes kangaroo` test with two new tests covering the full rotation pool and verifying zodiac-only animals are never returned by random |
| `vscode/src/customCharacters.ts` | fix: rename kangaroo default name from "Kangagotchi" to "Skippy"; update gift/toast messages |
| `vscode/media/customCharacters.js` | fix: mirror Skippy rename |
| `pycharm/src/main/resources/webview/customCharacters.js` | fix: mirror Skippy rename |
| `pycharm/src/main/kotlin/com/codotchi/CustomCharacters.kt` | fix: mirror Skippy rename |
| `developer_notes/SPRITES.md` | docs: update kangaroo default name to Skippy |
| `developer_notes/DEV_NOTES.md` | docs: update kangaroo default name to Skippy |
| `developer_notes/vscode/FEATURES.md` | docs: update kangaroo entry name to Skippy |
| `developer_notes/DEV_NOTES.md` | docs: add Custom Characters passcode table at top; update Character Designs section and spriteType assignment table to reflect new pool structure |
| `scripts/import_sprite.js` | feat: add `--transparent`, `--transparent-distance`, and `--crop-transparent` options so JPEG imports can key out flat backgrounds before colour detection; fix `--inject` metadata/palette detection for unquoted sprite keys and insert new DEFS blocks before `SPRITES` is built |
| `vscode/media/sprites.js` | feat: reimport roo (Roogotchi) from `downloaded_sprites/kangaroo.jpg` with white background removed and transparent border cropped; move roo DEFS before the `SPRITES` parse so it exports to the preview runtime |
| `pycharm/src/main/resources/webview/sprites.js` | feat: mirror cropped transparent roo sprite data and pre-parse DEFS placement |
| `vscode/media/spriteConstants.js` | fix: update roo grid metadata to 644×531 and keep a single kangaroo-colour palette entry |
| `pycharm/src/main/resources/webview/spriteConstants.js` | fix: mirror roo grid metadata/palette cleanup |
| `developer_notes/SPRITE_IMPORT.md` | docs: document JPEG background keying and transparent-border cropping options |
| `vscode/src/customCharacters.ts` | feat: register roo/Roogotchi host-side passcode (`bounce`) so VS Code setup can unlock it |
| `pycharm/src/main/kotlin/com/codotchi/CustomCharacters.kt` | feat: mirror roo/Roogotchi host-side passcode registration for PyCharm |
| `vscode/src/gameEngine.ts` | feat: include `roo` in the `SpriteType` union for custom-character validation parity |
| `opencode-codotchi/src/gameEngine.ts` | feat: mirror `roo` in the OpenCode `SpriteType` union |

### Updated constants

```
ROTATION_ANIMALS: string[] = ["cat","dog","snake","sheep","classic","rooster","tiger","kangaroo"]   // replaces STANDARD_SPRITE_TYPES; equal 12.5% probability each
ZODIAC_ANIMALS:   string[] = ["rat","ox","tiger","rabbit","dragon","snake","horse","sheep","monkey","rooster","dog","pig"]  // character-code access only
```

---

## v2.5.11 — previous

### Changes from v2.5.10

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.5.11 |
| `pycharm/build.gradle.kts` | Version bumped to 2.5.11 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.5.11 |
| `opencode-codotchi/package.json` | Version bumped to 2.5.11 |
| `developer_notes/SPRITE_IMPORT.md` | docs: new guide documenting the sprite image converter (`import_sprite.js`) — pipeline, supported formats, all flags, worked examples, injection behaviour, and gotchas |
| `scripts/import_sprite.js` | feat: add JPEG and WebP import support via magic-byte content-sniffing and shell-out transcoder (ImageMagick / PowerShell System.Drawing / ffmpeg); misnamed files (e.g. JPEG saved as .png) are detected and handled with a warning |
| `developer_notes/SPRITE_IMPORT.md` | docs: update supported-formats section and prerequisites for JPEG/WebP/content-sniffing |
| `vscode/media/sprites.js` | feat: inject roo (Roogotchi) DEFS for all 5 stages from downloaded_sprites/kangaroo.jpg via import_sprite.js |
| `pycharm/src/main/resources/webview/sprites.js` | feat: mirror roo DEFS for all 5 stages |
| `vscode/media/spriteConstants.js` | feat: add roo palette (kangaroo colors) and 550×550 SPRITE_GRID_META entry |
| `pycharm/src/main/resources/webview/spriteConstants.js` | feat: mirror roo palette and grid meta |
| `vscode/media/customCharacters.js` | feat: register roo as Roogotchi custom character (passcode: bounce) |
| `pycharm/src/main/resources/webview/customCharacters.js` | feat: mirror Roogotchi custom character registration |
| `README.md` | docs: update release artifact filenames and current release to v2.5.11 |
| `opencode-codotchi/README.md` | docs: update OpenCode zip examples to v2.5.11 |
| `vscode/codotchi-2.5.11.vsix` | Rebuilt VS Code extension artifact for v2.5.11 |
| `pycharm/build/distributions/pycharm-codotchi-2.5.11.zip` | Rebuilt PyCharm plugin artifact for v2.5.11 |
| `opencode-codotchi/opencode-codotchi-2.5.11.zip` | Rebuilt OpenCode distributable zip for v2.5.11 |
| `vscode/archive/vsix/codotchi-2.5.10.vsix` | Archived previous VS Code artifact before rebuilding v2.5.11 |
| `pycharm/archive/pycharm-codotchi-2.5.10.zip` | Archived previous PyCharm artifact before rebuilding v2.5.11 |
| `opencode-codotchi/archive/opencode-codotchi-2.5.10.zip` | Archived previous OpenCode artifact before rebuilding v2.5.11 |

---

## v2.5.10 — previous

### Changes from v2.5.9

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.5.10 |
| `pycharm/build.gradle.kts` | Version bumped to 2.5.10 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.5.10; sprite count updated for kangaroo |
| `opencode-codotchi/package.json` | Version bumped to 2.5.10 |
| `vscode/media/sprites.js` | feat: add web-image-derived `kangaroo` sprite grids for baby, child, teen, adult, and senior |
| `pycharm/src/main/resources/webview/sprites.js` | feat: mirrored kangaroo sprite grids for PyCharm |
| `vscode/media/spriteConstants.js` | feat: add kangaroo palette and 48×32 grid metadata |
| `pycharm/src/main/resources/webview/spriteConstants.js` | feat: mirrored kangaroo palette and grid metadata |
| `vscode/src/gameEngine.ts` | feat: include kangaroo in standard random sprite rotation |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | feat: mirror kangaroo random sprite rotation |
| `vscode/src/customCharacters.ts` | feat: add `straya` character passcode for Kangagotchi |
| `pycharm/src/main/kotlin/com/codotchi/CustomCharacters.kt` | feat: mirror `straya` character passcode for Kangagotchi |
| `vscode/media/customCharacters.js` | feat: expose Kangagotchi `straya` passcode to the webview runtime and preview gallery |
| `pycharm/src/main/resources/webview/customCharacters.js` | feat: mirror Kangagotchi webview custom-character registry |
| `vscode/media/sprite_preview.html` | feat: include kangaroo in the sprite preview gallery; derive final preview list from loaded sprite data and metadata so new sprites cannot be hidden by stale static lists |
| `pycharm/src/main/resources/webview/sprite_preview.html` | feat: include kangaroo in the PyCharm sprite preview gallery; mirror data-derived preview list logic |
| `pycharm/src/main/kotlin/com/codotchi/SpritePreviewBrowserPanel.kt` | fix: inline `customCharacters.js` in the PyCharm sprite preview panel so passcode/custom sprites are available there too |
| `pycharm/src/test/kotlin/com/codotchi/BrowserPanelHtmlTest.kt` | test: assert custom character resources exist and kangaroo is listed in sprite preview HTML |
| `vscode/tests/unit/gameEngine.test.ts` | test: cover kangaroo in random sprite rotation |
| `developer_notes/vscode/FEATURES.md` | docs: mark kangaroo implemented and document `straya` passcode |
| `developer_notes/DEV_NOTES.md` | docs: update random sprite probability table for kangaroo |
| `developer_notes/SPRITES.md` | docs: add kangaroo to the sprite grid and palette reference |
| `developer_notes/sprites/kangaroo.md` | docs: document kangaroo source, palette, and sprite-rule checklist |
| `vscode/README.md` | docs: update sprite-set count to include kangaroo |
| `pycharm/README.md` | docs: update sprite-set count to include kangaroo |
| `README.md` | docs: update release artifact filenames and current release to v2.5.10 |
| `opencode-codotchi/README.md` | docs: update OpenCode zip examples to v2.5.10 |
| `vscode/codotchi-2.5.10.vsix` | Rebuilt VS Code extension artifact for v2.5.10 |
| `pycharm/build/distributions/pycharm-codotchi-2.5.10.zip` | Rebuilt PyCharm plugin artifact for v2.5.10 |
| `opencode-codotchi/opencode-codotchi-2.5.10.zip` | Rebuilt OpenCode distributable zip for v2.5.10 |
| `vscode/archive/vsix/codotchi-2.5.9.vsix` | Archived previous VS Code artifact before rebuilding v2.5.10 |
| `pycharm/archive/pycharm-codotchi-2.5.9.zip` | Archived previous PyCharm artifact before rebuilding v2.5.10 |
| `opencode-codotchi/archive/opencode-codotchi-2.5.9.zip` | Archived previous OpenCode artifact before rebuilding v2.5.10 |

---

## v2.5.9 — previous

### Changes from v2.5.8

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.5.9 |
| `pycharm/build.gradle.kts` | Version bumped to 2.5.9 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.5.9 |
| `opencode-codotchi/package.json` | Version bumped to 2.5.9 |
| `vscode/media/sprites.js` | fix: classic sprite ground anchor (BUGFIX-118) — shift `bodyY` in `drawClassicProcedural` so feet land on the grid ground line instead of floating ~44–76 px above it |
| `pycharm/src/main/resources/webview/sprites.js` | fix: same ground-anchor fix mirrored for PyCharm (ide-parity) |
| `opencode-codotchi/src/index.ts` | fix: removed `_resetVSCodePathCache` re-export that caused OpenCode to invoke it as a plugin and crash (BUGFIX-119A) |
| `opencode-codotchi/bin/install.js` | fix: copies only single bundled `dist-plugin/codotchi.js`; removes stale helper `.ts` files; aligns `PLUGIN_VER` to `1.2.27` (BUGFIX-119B) |
| `opencode-codotchi/scripts/bundle-plugin.js` | new: Bun bundler script producing `dist-plugin/codotchi.js` — single self-contained ESM plugin (BUGFIX-119B) |
| `opencode-codotchi/scripts/package.js` | fix: builds bundle before zipping; ships `dist-plugin/codotchi.js` instead of loose helper `.ts` files (BUGFIX-119B) |
| `opencode-codotchi/.gitignore` | chore: added `dist-plugin/` and `out-test/` to gitignore |
| `opencode-codotchi/tests/unit/pluginContract.test.ts` | new: 45 Bun-based loader-contract regression tests (BUGFIX-171) |
| `opencode-codotchi/package.json` | test: added `bundle`, `test:node`, `test:plugin` scripts; `npm test` now runs both node:test and bun:test suites |
| `opencode-codotchi/tsconfig.test.json` | chore: exclude `pluginContract.test.ts` from Node/CJS test compile pass |
| `developer_notes/BUGFIXES.md` | docs: added BUGFIX-119 entry |
| `opencode-codotchi/opencode-codotchi-2.5.9.zip` | Rebuilt distributable zip for v2.5.9 |

---

## v2.5.8 — previous

### Changes from v2.5.7

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.5.8 |
| `pycharm/build.gradle.kts` | Version bumped to 2.5.8 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.5.8 |
| `opencode-codotchi/package.json` | Version bumped to 2.5.8 |
| `.opencode/plugins/statePathResolver.ts` | fix: added — copy of `opencode-codotchi/src/statePathResolver.ts`; provides `resolveVSCodeStatePath()` to the in-repo plugin |
| `.opencode/plugins/codotchi.ts` | fix: replace hardcoded `getIDEBase()` / `getVSCodeStatePath()` with thin wrappers that delegate to `statePathResolver.ts`; the in-repo plugin now scans for the most-recently-modified `state.json` (including per-workspace hash subdirs) instead of always reading the flat global path |
| `opencode-codotchi/opencode-codotchi-2.5.8.zip` | Rebuilt distributable zip for v2.5.8 |

---

## v2.5.7 — previous

### Changes from v2.5.6

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.5.7 |
| `pycharm/build.gradle.kts` | Version bumped to 2.5.7 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.5.7 |
| `opencode-codotchi/package.json` | Version bumped to 2.5.7 |
| `opencode-codotchi/bin/install.js` | fix: add `src/statePathResolver.ts` → `~/.config/opencode/plugins/statePathResolver.ts` to the list of plugin files copied during install; absence of this file caused the globally installed plugin to fail to load on any repository other than the codotchi workspace itself |
| `developer_notes/vscode/FEATURES.md` | docs: add Kangaroo character and Language packs rows to §14 Future/Stretch Features |
| `opencode-codotchi/opencode-codotchi-2.5.7.zip` | Rebuilt distributable zip for v2.5.7 |

---

## v2.5.6 — previous

### Changes from v2.5.5

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.5.6 |
| `pycharm/build.gradle.kts` | Version bumped to 2.5.6 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.5.6 |
| `opencode-codotchi/package.json` | Version bumped to 2.5.6 |
| `vscode/src/customCharacters.ts` | fix: add `feedMealWeightGain?`, `feedSnackWeightGain?`, `playWeightLoss?` to `CustomCharacter` interface; set `feedMealWeightGain: 1`, `feedSnackWeightGain: 2`, `playWeightLoss: 5` on Stugotchi |
| `vscode/src/gameEngine.ts` | fix: add `opts.weightGain` override to `feedMeal` and `consumeSnack`; add `opts.weightLoss` override to `play` |
| `vscode/src/sidebarProvider.ts` | fix: pass `feedMealWeightGain`, `feedSnackWeightGain`, `playWeightLoss` from custom character through to engine opts at `feed`, `snack_consumed`, `play` dispatch |
| `vscode/media/customCharacters.js` | fix: mirror Stugotchi `feedMealWeightGain: 1`, `feedSnackWeightGain: 2`, `playWeightLoss: 5` |
| `opencode-codotchi/src/gameEngine.ts` | chore: re-synced from vscode copy (weight override opts) |
| `pycharm/src/main/kotlin/com/codotchi/CustomCharacters.kt` | fix: add `feedMealWeightGain: Int?`, `feedSnackWeightGain: Int?`, `playWeightLoss: Int?` to `CustomCharacter` data class; set 1/2/5 on Stugotchi |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | fix: add `feedMealWeightGain`, `feedSnackWeightGain`, `playWeightLoss` named params to `feedMeal`, `consumeSnack`, `play` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix: pass new weight fields from custom character through to engine at `feed`, `snack_consumed`, `play` dispatch |
| `pycharm/src/main/resources/webview/customCharacters.js` | fix: mirror Stugotchi `feedMealWeightGain: 1`, `feedSnackWeightGain: 2`, `playWeightLoss: 5` |
| `vscode/tests/unit/gameEngine.test.ts` | test: 3 new tests — `opts.weightGain` overrides in `feedMeal` and `consumeSnack`; `opts.weightLoss` override in `play` (254 total) |
| `pycharm/src/test/kotlin/com/codotchi/GameEngineTest.kt` | test: 3 new tests — same scenarios in Kotlin (31 total) |
| `vscode/codotchi-2.5.6.vsix` | Rebuilt distributable for v2.5.6 |
| `pycharm/build/distributions/pycharm-codotchi-2.5.6.zip` | Rebuilt distributable for v2.5.6 |
| `opencode-codotchi/opencode-codotchi-2.5.6.zip` | Rebuilt distributable for v2.5.6 |

### Updated constants

```
Stugotchi (spriteType "stu"):
  feedMealWeightGain:  Int = 1    // half of default FEED_MEAL_WEIGHT_GAIN (2)
  feedSnackWeightGain: Int = 2    // half of default FEED_SNACK_WEIGHT_GAIN (5), rounded
  playWeightLoss:      Int = 5    // 1.5× default PLAY_WEIGHT_LOSS (3), rounded
```

---

## v2.5.5 — previous

### Changes from v2.5.4

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.5.5 |
| `pycharm/build.gradle.kts` | Version bumped to 2.5.5 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.5.5 |
| `opencode-codotchi/package.json` | Version bumped to 2.5.5 |
| `vscode/src/gameEngine.ts` | fix: `tick()` paused branch clears stale `events` to `[]` instead of returning unchanged state; `withDerivedFields` filters `SILENT_EVENTS` (`game_paused`, `game_resumed`, `snack_placed`) before appending to `recentEventLog` |
| `opencode-codotchi/src/gameEngine.ts` | chore: re-synced from vscode copy (picks up Fix A + Fix B) |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | fix: same `tick()` paused events-clear and `silentEvents` filter in `withDerivedFields` |
| `vscode/media/sidebar.js` | fix: dead screen `recentEventLog` now passed through `humaniseEvent` before rendering (safety net for any raw event codes) |
| `pycharm/src/main/resources/webview/sidebar.js` | fix: remove duplicate `var sleepWakeBtn` re-declaration (same strict-mode SyntaxError as VS Code — caused entire sidebar to fail to load on PyCharm); dead screen `humaniseEvent` fix |
| `vscode/src/gameEngine.ts` | fix: add `if (state.paused) return state` early-out to `applyCommitActivity` (was missing unlike `applyCodeActivity`) |
| `opencode-codotchi/src/gameEngine.ts` | chore: re-synced from vscode copy (picks up `applyCommitActivity` paused guard) |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | fix: same `applyCommitActivity` paused guard in Kotlin |
| `vscode/tests/unit/gameEngine.test.ts` | test: 6 new tests — tick clears events while paused (2); pause/resume/snack_placed don't append to recentEventLog (3); fed_meal does append (1) |
| `pycharm/src/test/kotlin/com/codotchi/GameEngineTest.kt` | test: 6 new tests — same scenarios in Kotlin |
| `vscode/codotchi-2.5.5.vsix` | Rebuilt distributable for v2.5.5 |
| `pycharm/build/distributions/pycharm-codotchi-2.5.5.zip` | Rebuilt distributable for v2.5.5 |
| `opencode-codotchi/opencode-codotchi-2.5.5.zip` | Rebuilt distributable for v2.5.5 |

---

## v2.5.4 — previous

### Changes from v2.5.3

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.5.4; add `codotchi.pause` (`$(debug-pause)`) and `codotchi.resume` (`$(debug-start)`) commands; add two `view/title` menu entries with `codotchi:paused` context `when` clauses |
| `pycharm/build.gradle.kts` | Version bumped to 2.5.4 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.5.4 |
| `opencode-codotchi/package.json` | Version bumped to 2.5.4 |
| `vscode/src/extension.ts` | feat: register `codotchi.pause` and `codotchi.resume` commands; call `setContext("codotchi:paused", ...)` in `handleStateUpdate` so toolbar icon switches |
| `vscode/src/sidebarProvider.ts` | feat: add `handleExternalPauseToggle()` public method for toolbar commands |
| `vscode/media/sidebar.html` | fix: remove `btn-pause` from action grid (now in VS Code toolbar) |
| `vscode/media/sidebar.js` | fix: remove `btn-pause` click handler; fix `btn-sleep-wake` incorrectly disabled while sleeping — now only disabled while paused; silence `game_paused`/`game_resumed` in event log |
| `pycharm/src/main/resources/webview/sidebar.js` | fix: same sleep/wake disable fix; silence `game_paused`/`game_resumed` in event log |
| `vscode/codotchi-2.5.4.vsix` | Rebuilt distributable for v2.5.4 |
| `pycharm/build/distributions/pycharm-codotchi-2.5.4.zip` | Rebuilt distributable for v2.5.4 |
| `opencode-codotchi/opencode-codotchi-2.5.4.zip` | Rebuilt distributable for v2.5.4 |

---

## v2.5.3 — previous

### Changes from v2.5.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.5.3 |
| `pycharm/build.gradle.kts` | Version bumped to 2.5.3 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.5.3 |
| `opencode-codotchi/package.json` | Version bumped to 2.5.3 |
| `vscode/src/gameEngine.ts` | feat: add `paused: boolean` to `PetState`; export `pause()` / `resume()` — emit `game_paused` / `game_resumed` events; early-out in `tick()`, `applyOfflineDecay()`, `applyCodeActivity()` when paused; `serialiseState` / `deserialiseState` include `paused` (back-compat default `false`) |
| `opencode-codotchi/src/gameEngine.ts` | feat: re-synced from vscode copy — all pause changes + v2.5.1 `snacksOnFloor` changes applied |
| `pycharm/src/main/kotlin/com/codotchi/engine/PetState.kt` | feat: add `val paused: Boolean = false` |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | feat: add `pause()` / `resume()`; early-out in `tick()`, `applyOfflineDecay()`, `applyCodeActivity()` when paused |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPersistence.kt` | feat: add `paused: Boolean?` to `RawPetState`; sanitise `?: false`; serialise in `toRaw` |
| `vscode/media/sidebar.html` | feat: add `btn-pause` button (⏸) after `btn-scold` |
| `vscode/media/sidebar.js` | feat: add `btn-pause` click handler; extend disable loop to cover `isPaused`; update `renderState()` to toggle ⏸/▶ icon + title; snack quota guard also checks `!isPaused` |
| `vscode/src/sidebarProvider.ts` | feat: import `pause`, `resume`; add pause block guard; add `case "pause"` routing `pause()`/`resume()` |
| `pycharm/src/main/resources/webview/sidebar.html` | feat: add `btn-pause` button (⏸) after `btn-scold` |
| `pycharm/src/main/resources/webview/sidebar.js` | feat: same JS changes as VS Code sidebar.js — pause handler, disable loop, icon toggle, snack guard |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | feat: add pause block guard; add `"pause"` when branch routing `pause()`/`resume()` |
| `vscode/tests/unit/gameEngine.test.ts` | test: 6 new pause tests (pause/resume, tick no-op, offlineDecay no-op, codeActivity no-op, serialise round-trip + back-compat) |
| `pycharm/src/test/kotlin/com/codotchi/GameEngineTest.kt` | test: 5 new pause tests (same scenarios as TS) |
| `vscode/codotchi-2.5.3.vsix` | Rebuilt distributable for v2.5.3 |
| `pycharm/build/distributions/pycharm-codotchi-2.5.3.zip` | Rebuilt distributable for v2.5.3 |
| `opencode-codotchi/opencode-codotchi-2.5.3.zip` | Rebuilt distributable for v2.5.3 |

### New PetState field (v2.5.3)

```
paused: boolean = false   // when true: tick, offlineDecay, codeActivity all no-op; care actions blocked
```

---

## v2.5.2 — previous

### Changes from v2.5.1

| File | What changed |
|------|-------------|
| `opencode-codotchi/package.json` | Version bumped to 2.5.2 |
| `opencode-codotchi/src/statePathResolver.ts` | fix (BUGFIX-114): new module — `getIDEBase()`, `resolveVSCodeStatePath()` (mtime-scan with lazy cache), `_resetVSCodePathCache()` test helper |
| `opencode-codotchi/src/index.ts` | fix (BUGFIX-114): import `getIDEBase`, `resolveVSCodeStatePath`, `_resetVSCodePathCache` from `statePathResolver.js`; `getVSCodeStatePath()` delegates to `resolveVSCodeStatePath()` instead of hardcoding flat path |
| `opencode-codotchi/tests/unit/statePath.test.ts` | test: new file — 6 tests for `resolveVSCodeStatePath`: no-dir fallback, empty-dir fallback, per-workspace newer wins, global newer wins, non-hash dirs ignored, cache hit |
| `opencode-codotchi/tsconfig.test.json` | chore: add `src/statePathResolver.ts` to `include` list |
| `opencode-codotchi/opencode-codotchi-2.5.2.zip` | Rebuilt distributable for v2.5.2 |

---

## v2.5.1 — previous

### Changes from v2.5.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.5.1 |
| `pycharm/build.gradle.kts` | Version bumped to 2.5.1; add `mainClassesDir` to `unitTest` classpath so `GameEngineTest.kt` can import engine classes |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.5.1 |
| `opencode-codotchi/package.json` | Version bumped to 2.5.1 |
| `vscode/src/gameEngine.ts` | fix (BUGFIX-113): add `MAX_FLOOR_SNACKS = 3` constant; add `snacksOnFloor` field to `PetState`; `startSnack` guards on `snacksOnFloor >= MAX_FLOOR_SNACKS` before placing, increments on success; `consumeSnack` decrements `snacksOnFloor` (min 0); add `resetFloorSnacks()` export; `snacksOnFloor` included in `initialState`, `serialiseState`, `deserialiseState` |
| `vscode/src/sidebarProvider.ts` | fix (BUGFIX-113): import `resetFloorSnacks`; call `resetFloorSnacks` after every `buildHtml()` call (panel open + config reload) to sync engine counter with freshly-empty `snackItems[]` |
| `pycharm/src/main/kotlin/com/codotchi/engine/Constants.kt` | fix (BUGFIX-113): add `MAX_FLOOR_SNACKS = 3` |
| `pycharm/src/main/kotlin/com/codotchi/engine/PetState.kt` | fix (BUGFIX-113): add `snacksOnFloor: Int` field |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | fix (BUGFIX-113): `startSnack` guards on `snacksOnFloor >= MAX_FLOOR_SNACKS`; increments on success; `consumeSnack` decrements `snacksOnFloor`; `createPet` initialises `snacksOnFloor = 0` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPersistence.kt` | fix (BUGFIX-113): add `snacksOnFloor: Int?` to `RawPetState`; sanitise with `?: 0`; serialise in `toRaw` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | fix (BUGFIX-113): add `resetFloorSnacks()` method; call it in `reloadWebview()` before broadcasting |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiToolWindow.kt` | fix (BUGFIX-113): `onReady` callback calls `plugin.resetFloorSnacks()` before `plugin.broadcastState()` |
| `vscode/tests/unit/gameEngine.test.ts` | test: add `resetFloorSnacks`, `MAX_FLOOR_SNACKS` imports; add 7 new tests for floor-cap and `resetFloorSnacks` |
| `pycharm/src/test/kotlin/com/codotchi/GameEngineTest.kt` | test: new file — 6 JUnit 5 tests for floor-cap `startSnack`/`consumeSnack` behaviour |
| `vscode/codotchi-2.5.1.vsix` | Rebuilt distributable for v2.5.1 |
| `pycharm/build/distributions/pycharm-codotchi-2.5.1.zip` | Rebuilt distributable for v2.5.1 |
| `opencode-codotchi/opencode-codotchi-2.5.1.zip` | Rebuilt distributable for v2.5.1 |

### New constant (v2.5.1)

```
MAX_FLOOR_SNACKS: number = 3   // max snacks on stage floor simultaneously
```

### New PetState field (v2.5.1)

```
snacksOnFloor: number = 0   // snacks placed on floor but not yet consumed; resets to 0 on webview reload
```

---

## v2.5.0 — previous

### Changes from v2.4.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.5.0; add `codotchi.perWorkspacePet` boolean setting (default `false`, scope `window`) |
| `pycharm/build.gradle.kts` | Version bumped to 2.5.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.5.0 |
| `opencode-codotchi/package.json` | Version bumped to 2.5.0 |
| `vscode/src/persistence.ts` | feat: add `getBaseDir()`, `getWorkspaceHash()`, `getWorkspaceStatePath()`, `getActiveStatePath()`, `copySharedToWorkspace()`; `saveSharedState` and `loadSharedState` now use `getActiveStatePath()` so writes go to the workspace-specific file when setting is enabled; add `import * as crypto` |
| `vscode/src/extension.ts` | feat: replace hardcoded `getSharedStatePath()` with `getActiveStatePath()`; extract `stopWatcher()` and `startWatcherWithPolling()` helpers; add `onDidChangeConfiguration` listener for `codotchi.perWorkspacePet` — on enable calls `copySharedToWorkspace()`, restarts watcher, reloads state |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiSettings.kt` | feat: add `perWorkspacePet: Boolean = false` to `State` class and public accessor |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPersistence.kt` | feat: add `import java.security.MessageDigest`; add `getBaseDir()`, `projectHash()`, `getProjectStatePath()`, `getActiveStatePath()`, `copySharedToProject()`; add `currentProjectBasePath: String?` field; `saveToSharedFile` and `loadFromSharedFile` now use `getActiveStatePath(currentProjectBasePath)`; `getSharedStateDir()` returns the active path's parent |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiConfigurable.kt` | feat: add `perWorkspacePetCheck: JCheckBox?` field; create `perWorkspacePetCheckbox` in `createComponent()`; add Row 22 in panel; include in `isModified()`, `apply()`, and `reset()`; `apply()` calls `onPerWorkspacePetEnabled()` or `onPerWorkspacePetDisabled()` on change |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | feat: set `persistence.currentProjectBasePath` at plugin startup; add `onPerWorkspacePetEnabled()` and `onPerWorkspacePetDisabled()` public methods (called from Configurable.apply()) |

### New setting (v2.5.0)

```
codotchi.perWorkspacePet: Boolean = false
```

When `true`, each workspace/project stores its pet state in a separate file at:
- VS Code:  `%APPDATA%\codotchi\vscode\<hash12>\state.json`
- PyCharm:  `%APPDATA%\codotchi\pycharm\<hash12>\state.json`

`<hash12>` = first 12 hex characters of SHA-256 of the workspace/project root path (lower-cased on Windows).

On first enable, the current shared state is copied to the workspace file so the pet is preserved. Disabling the setting switches back to the shared file immediately; the workspace file is preserved for re-enabling.

---

## v2.4.0 — previous

### Changes from v2.3.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.4.0 |
| `pycharm/build.gradle.kts` | Version bumped to 2.4.0; jvmToolchain 17 → 21 to match installed JBR |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.4.0 |
| `opencode-codotchi/package.json` | Version bumped to 2.4.0 |
| `pycharm/gradle.properties` | `org.gradle.java.installations.paths` updated to PyCharm 2025.2.3 JBR (OpenJDK 21) |
| `vscode/src/customCharacters.ts` | feat: extend `CustomCharacter` interface with `feedMealMaxPerCycle?`, `feedSnackMaxPerCycle?`, `feedHungerMult?`; add Stugotchi entry to `CUSTOM_CHARACTERS` |
| `pycharm/src/main/kotlin/com/codotchi/CustomCharacters.kt` | Mirrored `CustomCharacter` interface extension and Stugotchi entry |
| `vscode/media/customCharacters.js` | Mirrored Stugotchi entry in JS registry |
| `pycharm/src/main/resources/webview/customCharacters.js` | Mirrored Stugotchi entry in JS registry |
| `vscode/src/gameEngine.ts` | feat: add `"stu"` to `SpriteType` union; `feedMeal`, `startSnack`, `consumeSnack` now accept optional `opts` (`maxPerCycle`, `hungerMult`) with defaults 3/3/1.0 |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | Mirrored feed function opts params and defaults |
| `vscode/src/sidebarProvider.ts` | feat: look up custom char by `spriteType`; pass `feedMealMaxPerCycle`, `feedSnackMaxPerCycle`, `feedHungerMult` opts to all three feed functions |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | Mirrored custom char look-up and feed opts pass-through |
| `vscode/media/spriteConstants.js` | feat: add `"stu"` to `UPRIGHT_TYPES`, `SPRITE_GRID_META` (`cols:64, rows:48, legRowStart:37`), and `ANIMAL_PALETTES` |
| `pycharm/src/main/resources/webview/spriteConstants.js` | Mirrored spriteConstants.js changes |
| `vscode/media/sprites.js` | feat: add `DEFS["stu"]` (64×48, all 5 stages, Tim rows doubled horizontally); add `"stu"` to renderer-local `UPRIGHT_TYPES`; fix Tim teen row-39 typo (31 → 32 chars) |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored sprites.js changes |
| `vscode/media/sidebar.js` | feat: add `stu` to all 3 upright type lists; dynamic `MEAL_MAX`/`SNACK_MAX` from custom char; add `guinness`/`salmon` snack types with pixel art renderers |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored sidebar.js changes |
| `vscode/tests/unit/gameEngine.test.ts` | fix: update stale BUGFIX-040 assertion — deep idle now floors health at 20 (`IDLE_STAT_FLOOR`, added v2.2.3), not 5 |

### New constants (v2.4.0)

```ts
// CustomCharacter optional fields
feedMealMaxPerCycle?: number    // absolute meal cap per wake cycle (default 3)
feedSnackMaxPerCycle?: number   // absolute snack cap per wake cycle (default 3)
feedHungerMult?: number         // hunger gain multiplier per feed (default 1.0)
```

### Stugotchi details

- **Passcode:** `rubylovessalmon`
- **Sprite:** 64×48, Tim grid doubled horizontally
- **Palette:** skin `#f0f0e8` · shirt `#0055b3` · kilt `#cc1100`
- **Feed cap:** 10 meals + 10 snacks per wake cycle (`feedMealMaxPerCycle: 10, feedSnackMaxPerCycle: 10`)
- **Hunger per feed:** 5 per meal, 1.25 per snack (`feedHungerMult: 0.25`)
- **Snack:** random Guinness pint or smoked salmon (50/50)
- **Pat action:** "Collect Stickers"

---

## v2.3.0 — previous

### Changes from v2.2.3

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.3.0 |
| `pycharm/build.gradle.kts` | Version bumped to 2.3.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.3.0 |
| `opencode-codotchi/package.json` | Version bumped to 2.3.0 |
| `vscode/src/customCharacters.ts` | feat: rename `forcedName` → `defaultName` on `CustomCharacter` interface; field is now a suggested default rather than a hard override |
| `pycharm/src/main/kotlin/com/codotchi/CustomCharacters.kt` | Mirrored `forcedName` → `defaultName` rename on `CustomCharacter` data class |
| `vscode/media/customCharacters.js` | Mirrored `forcedName` → `defaultName` rename in JS registry |
| `pycharm/src/main/resources/webview/customCharacters.js` | Mirrored `forcedName` → `defaultName` rename in JS registry |
| `vscode/src/sidebarProvider.ts` | feat: Tim-specific name logic — `"Codotchi"` (case-insensitive) falls back to `"Timagotchi"` when Tim passcode active; other custom chars unchanged; `postState()` now accepts and forwards `defaultPetName`; bootstrap sends `defaultPetName` in all branches including no-game case |
| `vscode/src/extension.ts` | feat: add `getDefaultPetName()` helper; thread into all three `postState()` call sites |
| `vscode/media/sidebar.js` | feat: track `setupDefaultName` from `stateUpdate`; pre-fill name input when host sends `defaultPetName`; use `setupDefaultName` as hatch fallback; fix live name-display fallback and info-line sprite label to use `defaultName` |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored all sidebar.js naming changes |
| `vscode/README.md` | docs: update Overview support sentence; restore full `## Support` section (GitHub, Buy Me a Coffee, Liberapay, sprite request) |
| `pycharm/README.md` | docs: same support-section restore as vscode/README.md |
| `pycharm/src/main/resources/META-INF/plugin.xml` | docs: update Overview support sentence; restore HTML `<h2>Support</h2>` block in `<description>` |
| `opencode-codotchi/README.md` | docs: extend bare `## Support` with Buy Me a Coffee, Liberapay, and sprite request links |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | feat: Tim naming logic in `new_game` handler (`defaultName` + `isTimChar` check); `postState` calls now pass `defaultPetName` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | feat: `postState()` accepts and serialises `defaultPetName` into the webview JSON payload |

---

## v2.2.3 — previous

### Changes from v2.2.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.2.3 |
| `pycharm/build.gradle.kts` | Version bumped to 2.2.3 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.2.3 |
| `opencode-codotchi/package.json` | Version bumped to 2.2.3 |
| `vscode/src/gameEngine.ts` | fix: `pat()` and `sleep()` now reset `consecutiveSnacks: 0` — snack streak only triggers sickness on strict 3-in-a-row with no other action in between (BUGFIX-112) |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | Mirrored `consecutiveSnacks = 0` reset in `pat()` and `sleep()` |
| `vscode/src/gameEngine.ts` | feat: 3% per-tick chance to recover from sickness while sleeping; fires `"recovered_while_sleeping"` event |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | Mirrored sleep sickness recovery logic |
| `vscode/src/gameEngine.ts` | feat: sickness drain slowed to `IDLE_SICK_DAMAGE_PER_TICK` (1/tick) during regular idle (was 5/tick); health now also floored at `IDLE_STAT_FLOOR` (20) in deep idle alongside hunger/happiness |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | Mirrored idle sickness drain slowdown and deep idle health floor |
| `pycharm/src/main/kotlin/com/codotchi/engine/Constants.kt` | Added `IDLE_SICK_DAMAGE_PER_TICK = 1`, `SLEEP_SICK_RECOVERY_CHANCE = 0.03` |

### New constants (v2.2.3)

```ts
IDLE_SICK_DAMAGE_PER_TICK: number = 1     // sickness HP drain per tick during regular idle (was CRITICAL_HEALTH_DAMAGE_PER_TICK = 5)
SLEEP_SICK_RECOVERY_CHANCE: number = 0.03 // 3% per-tick probability of natural sickness recovery while sleeping
```

---

## v2.2.2 — previous

### Changes from v2.2.1

---

## v2.2.0 — previous

### Changes from v2.1.3

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.2.0 |
| `pycharm/build.gradle.kts` | Version bumped to 2.2.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.2.0 |
| `opencode-codotchi/package.json` | Version bumped to 2.2.0 |
| `vscode/media/spriteConstants.js` | feat: add `SPRITE_GRID_META` map with per-animal cols/rows/legRowStart; update `spriteHeightRatio()` to read from meta for variable-grid support |
| `pycharm/src/main/resources/webview/spriteConstants.js` | Mirrored SPRITE_GRID_META and spriteHeightRatio() changes |
| `vscode/media/sprites.js` | feat: generalise `renderSpriteGrid()` to read COLS/ROWS/legRowStart from SPRITE_GRID_META; add v2 offscreen canvas rendering path for high-res imported sprites (cellW < 1); all existing sprites unchanged via standard fillRect path |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored sprites.js renderer changes |
| `vscode/media/sidebar.js` | fix: replace hardcoded `/ 32` in `getFloorY` with SPRITE_GRID_META-aware row count; replace `_gsUOS` string list with metadata-based quadruped detection |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored sidebar.js fix |
| `scripts/import_sprite.js` | feat: new PNG/.pixil → DEFS string array import tool — supports any resolution up to 700×550, explicit or auto colour mapping, ASCII preview, and --inject to splice result directly into sprites.js |
| `scripts/validate_sprites.js` | fix: use SPRITE_GRID_META for per-animal expected column width; add missing `tim` to legacy upright type list |

---

## v2.1.3 — previous

### Changes from v2.1.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.1.3 |
| `pycharm/build.gradle.kts` | Version bumped to 2.1.3 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.1.3 |
| `opencode-codotchi/package.json` | Version bumped to 2.1.3 |
| `vscode/media/spriteConstants.js` | fix: export `window.UPRIGHT_TYPES` so `petSizeMultiplier()` in sidebar.js correctly detects upright sprite types and uses the smaller upright size multipliers — fixes grid upright sprites (tim, dragon, monkey, rooster) floating above the ground |
| `pycharm/src/main/resources/webview/spriteConstants.js` | Mirrored UPRIGHT_TYPES export fix |

---

## v2.1.2 — previous

### Changes from v2.1.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.1.2 |
| `pycharm/build.gradle.kts` | Version bumped to 2.1.2 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.1.2 |
| `opencode-codotchi/package.json` | Version bumped to 2.1.2 |
| `vscode/media/sprites.js` | fix: classic procedural renderer now uses upright-specific size multipliers (small=0.5625, medium=0.75, large=1.0) to match sidebar floor calculation — fixes classic appearing off-canvas |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored classic sizeMulC fix |
| `vscode/media/sidebar.js` | fix: added `tim` to `_gsUOS`, `_isUprightOrSnake`, `_dsUOS` upright lists — prevents incorrect belly-sag height being applied to tim |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored tim belly-sag exclusion fix |

---

## v2.1.1 — previous

### Changes from v2.1.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.1.1 |
| `pycharm/build.gradle.kts` | Version bumped to 2.1.1 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.1.1 |
| `opencode-codotchi/package.json` | Version bumped to 2.1.1 |
| `vscode/media/sprites.js` | feat: upright animals (classic, dragon, monkey, rooster, tim) now use smaller petSize multipliers — small=0.5625, medium=0.75, large=1.0 (quadrupeds unchanged) |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored upright-size reduction |
| `vscode/media/sidebar.js` | feat: `petSizeMultiplier(spriteType)` now accepts spriteType and returns upright-specific multipliers; all 8 call sites updated |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored petSizeMultiplier change and call site updates |

### Updated constants

```
petSizeMultiplier (upright only): small=0.5625 / medium=0.75 / large=1.0
petSizeMultiplier (quadruped):    small=0.75   / medium=1.0  / large=1.5  (unchanged)
```

---

## v2.1.0 — previous

### Changes from v2.0.4

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.1.0 |
| `pycharm/build.gradle.kts` | Version bumped to 2.1.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.1.0 |
| `opencode-codotchi/package.json` | Version bumped to 2.1.0 |
| `vscode/media/sprites.js` | feat: classic sprite restored to legacy v0.11.2 procedural renderer — removed DEFS grid data, added `drawClassicProcedural()` with fixed neon green (#39ff14) / magenta (#ff00ff) colours |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored classic procedural renderer change |

---

## v2.0.4 — previous

### Changes from v2.0.3

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.0.4 |
| `pycharm/build.gradle.kts` | Version bumped to 2.0.4 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.0.4 |
| `opencode-codotchi/package.json` | Version bumped to 2.0.4 |
| `vscode/media/sidebar.css` | BUGFIX-109: increased `.stat-name` width from 44px to 52px to prevent "Hunger" overlapping the bar |
| `pycharm/src/main/resources/webview/sidebar.css` | Mirrored `.stat-name` width fix |
| `vscode/media/sidebar.js` | BUGFIX-110: snack items now use candy/bone/cookie for normal pets; tea mug only for Tim (password-unlocked character) |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored snack type and rendering fix |
| `vscode/media/sidebar.js` | BUGFIX-111: all Tim-specific guards now check `state.spriteType === "tim"` instead of `_cc.spriteType === "tim"` |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored spriteType check fix |
| `vscode/src/extension.ts` | BUGFIX-111: gift notification now uses custom character `giftMessage` ("Tim wants a tea break!") instead of hardcoded default |

---

## v2.0.3 — previous

### Changes from v2.0.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.0.3 |
| `pycharm/build.gradle.kts` | Version bumped to 2.0.3 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.0.3 |
| `opencode-codotchi/package.json` | Version bumped to 2.0.3 |
| `vscode/media/sidebar.js` | BUGFIX-108: added missing `var _cc` declaration in `renderState()` that caused ReferenceError crash |
| `pycharm/src/main/resources/webview/sidebar.js` | BUGFIX-108: same `var _cc` fix mirrored |
| `vscode/src/sidebarProvider.ts` | BUGFIX-108: changed `{{stageHeight}}` replacement from `.replace()` to regex `.replace(/…/g, …)` so both canvases get the correct height |

---

## v2.0.2 — previous

### Changes from v2.0.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.0.2 |
| `pycharm/build.gradle.kts` | Version bumped to 2.0.2 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.0.2 |
| `opencode-codotchi/package.json` | Version bumped to 2.0.2 |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | BUGFIX-107: fixed all `buildHtml()` script/CSS replacements to match `{{...Uri}}` placeholders; added `{{idleResetOnMouseMovement}}` substitution; strip VS Code CSP meta tag |
| `vscode/media/sidebar.js` | BUGFIX-107 (defensive): null guard on `customCharBySpriteType` call in `renderState()` |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored null guard from VS Code |

---

## v2.0.1 — previous

### Changes from v2.0.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.0.1 |
| `pycharm/build.gradle.kts` | Version bumped to 2.0.1 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.0.1 |
| `opencode-codotchi/package.json` | Version bumped to 2.0.1 |
| `vscode/media/sidebar.js` | Tim-only `fed_snack` message: "had a snack" → "drank some tea"; Tim-only sick messages: "got sick" → "had too much gluten" (+ related sickness/attention-call variants); Tim-only "Hunger" → "Thirst" stat label swap in render function |
| `vscode/media/sidebar.html` | Added `id="stat-label-hunger"` to hunger `<span>` and `id="bar-track-hunger"` to hunger `<div class="bar-track">` for JS targeting |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored from VS Code (Tim `fed_snack` + gluten sick overrides + Hunger/Thirst label swap) |
| `pycharm/src/main/resources/webview/sidebar.html` | Mirrored from VS Code (hunger span/bar-track IDs added) |

---

## v2.0.0 — previous

### Changes from v1.24.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 2.0.0 |
| `pycharm/build.gradle.kts` | Version bumped to 2.0.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 2.0.0 |
| `opencode-codotchi/package.json` | Version bumped to 2.0.0 |
| `vscode/media/customCharacters.js` | Created — custom character registry (webview); Tim entry with passcode `"teawtim"`, forcedName `"Tim"`, custom pat/minigame labels and toasts |
| `vscode/src/customCharacters.ts` | Created — typed custom character registry with `getCustomCharacterByPasscode` / `getCustomCharacterBySpriteType` |
| `vscode/package.json` | `codotchi.timPasscode` → `codotchi.characterPasscode` setting |
| `vscode/src/sidebarProvider.ts` | Reads `characterPasscode`, resolves `unlockedCharacter`; passes to `createPet`; `postState` includes `unlockedCharacter` |
| `vscode/src/gameEngine.ts` | `createPet` accepts `unlockedCharacter: string \| null`; uses it to override sprite selection |
| `vscode/src/extension.ts` | `getUnlockedCharacter()` helper; all `postState` calls pass resolved unlocked character |
| `vscode/media/sidebar.js` | Refactored all `isTim` checks to use `customCharBySpriteType()` registry; `humaniseEvent` takes `state` arg for per-character toast lookup |
| `vscode/media/sidebar.html` | Added `{{customCharactersUri}}` script tag |
| `vscode/media/sprites.js` | Tim sprite DEFS (5 stages, 32×48 upright, skin/shirt/hair palette) and `UPRIGHT_TYPES` entry added |
| `vscode/media/spriteConstants.js` | Tim palette constants; `"tim"` added to `UPRIGHT_TYPES` (fixes `spriteHeightRatio` returning wrong ratio) |
| `vscode/media/sprite_preview.html` | Canvas height +16 padding; `ALL_ANIMALS` derived from registry + standard animals; no local `UPRIGHT_TYPES` |
| `vscode/media/sprites_adult.js` | Deleted (unused) |
| `pycharm/src/main/kotlin/com/codotchi/CustomCharacters.kt` | Created — `CustomCharacter` data class, `CUSTOM_CHARACTERS` list with Tim, `getCustomCharacterByPasscode` / `getCustomCharacterBySpriteType` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiSettings.kt` | `characterPasscode` field added |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiConfigurable.kt` | "Character passcode" UI row added |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | `createPet` accepts `unlockedCharacter: String?` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | `new_game` resolves `forcedName`/`unlockedCharacter` from registry; `broadcastState` passes `unlockedCharacter` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | `postState` accepts `unlockedCharacter: String?`; `buildHtml` inlines `customCharacters.js` |
| `pycharm/src/main/resources/webview/customCharacters.js` | Mirrored from VS Code |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored from VS Code |
| `pycharm/src/main/resources/webview/sidebar.html` | Mirrored from VS Code |
| `pycharm/src/main/resources/webview/spriteConstants.js` | Mirrored from VS Code |

---

## v1.24.0 — previous

### Changes from v1.23.10

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.24.0 |
| `pycharm/build.gradle.kts` | Version bumped to 1.24.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.24.0 |
| `opencode-codotchi/package.json` | Version bumped to 1.24.0 |
| `vscode/media/sidebar.js` | Removed overweight blur (`spriteCanvas.style.filter` always cleared); Spring: 3 flowers (5×5, enlarged from 3×3) with 3rd flower on right side, purple-pink variant for flower 2; Summer: replaced shimmer strip with 5 tall grass blades + 2 sunflowers with stems; Autumn: 5 falling leaves (was 3), two-colour palette (amber + orange-red), wider 3-row leaf pile; Winter: 2 snowflakes (large 7×7 left, small 5×5 right), snow blanket upgraded to three 8×2/6×2 segments |
| `pycharm/src/main/resources/webview/sidebar.js` | Identical changes to VS Code (IDE parity) |

---

## v1.23.10 — previous

### Changes from v1.23.9

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.23.10 |
| `pycharm/build.gradle.kts` | Version bumped to 1.23.10 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.23.10 |
| `opencode-codotchi/package.json` | Version bumped to 1.23.10 |
| `vscode/media/sidebar.js` | Sun redesigned as circle (`arc()`) for all time-of-day buckets (r=7 high, r=6 low/dusk); moon redesigned as right-facing crescent ☽ using `destination-out` composite to punch a bite from a full circle |
| `pycharm/src/main/resources/webview/sidebar.js` | Identical changes to VS Code (IDE parity) |

---

## v1.23.9 — previous

### Changes from v1.23.8

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.23.9 |
| `pycharm/build.gradle.kts` | Version bumped to 1.23.9 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.23.9 |
| `opencode-codotchi/package.json` | Version bumped to 1.23.9 |
| `vscode/media/sidebar.js` | Sun scaled 2.5× (high sun 6×6→15×15, low/dusk sun 5×5→13×13); moon scaled 2.5× (3×3→8×8); sunset glow band replaced with 16-strip horizontal gradient (`#f07020` orange at top → `#1a4060` blue at bottom) over top 33% of canvas at α=0.55 |
| `pycharm/src/main/resources/webview/sidebar.js` | Identical changes to VS Code (IDE parity) |

---

## v1.23.8 — previous

### Changes from v1.23.7

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.23.8 |
| `pycharm/build.gradle.kts` | Version bumped to 1.23.8 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.23.8 |
| `opencode-codotchi/package.json` | Version bumped to 1.23.8 |
| `vscode/media/sidebar.js` | Sunset sky tint changed from `#e8602a` α=0.28 (brown/orange-red) to `#1a4060` α=0.45 (deep twilight blue); sunset glow band moved from mid-canvas to top quarter (`H*0.25`), colour `#f5a030`→`#f07020`, alpha `0.18`→`0.55` — produces blue lower sky with vivid orange band at top |
| `pycharm/src/main/resources/webview/sidebar.js` | Identical changes to VS Code (IDE parity) |

---

## v1.23.7 — previous

### Changes from v1.23.6

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.23.7 |
| `pycharm/build.gradle.kts` | Version bumped to 1.23.7 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.23.7 |
| `opencode-codotchi/package.json` | Version bumped to 1.23.7 |
| `vscode/media/sidebar.js` | `drawEnvironment()`: substitute lighter daytime base colour `#243444` (instead of pet palette `#1a1a1a`) during `morning` and `afternoon` buckets so sky tints read clearly; `drawBackground()`: raised morning alpha `0.22→0.50`, afternoon alpha `0.20→0.45` |
| `pycharm/src/main/resources/webview/sidebar.js` | Identical changes to VS Code (IDE parity) |

---

## v1.23.6 — previous

### Changes from v1.23.5

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.23.6 |
| `pycharm/build.gradle.kts` | Version bumped to 1.23.6 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.23.6 |
| `opencode-codotchi/package.json` | Version bumped to 1.23.6 |
| `pycharm/src/main/resources/webview/sidebar.js` | Removed 3 orphaned lines after `getTimeOfDay()` (duplicate dusk check + duplicate night return + stray closing brace) that caused the entire IIFE to fail to parse — fixing blank panel, dead buttons, and state-not-loading in PyCharm (BUGFIX-106); also updated morning tint `#a8d8f0` → `#78b8e8`, afternoon tint `#8ecae6` → `#5aaad4`, and halved all season sky tint alphas (spring 0.04→0.02, summer 0.05→0.025, autumn 0.05→0.025, winter 0.06→0.03) |
| `vscode/media/sidebar.js` | Updated morning tint `#a8d8f0` → `#78b8e8`, afternoon tint `#8ecae6` → `#5aaad4`, halved all season sky tint alphas |

---

## v1.23.5 — previous

### Changes from v1.23.4

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.23.5 |
| `pycharm/build.gradle.kts` | Version bumped to 1.23.5 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.23.5 |
| `opencode-codotchi/package.json` | Version bumped to 1.23.5 |
| `vscode/media/sidebar.js` | `getTimeOfDay()`: replaced 4-bucket system (dawn/day/dusk/night) with 6-bucket system (dawn 07–10, morning 10–13, afternoon 13–16, sunset 16–19, dusk 19–22, night 22–07); `drawBackground()`: added sky tints for morning (`#a8d8f0`) and afternoon (`#8ecae6`); sun accent dot now moves right-to-left from dawn through dusk with per-bucket X positions and larger sizes (6×6 high sun, 5×5 low sun); sunset orange glow band added; moon drawn for all seasons at night (not just winter) |
| `pycharm/src/main/resources/webview/sidebar.js` | Identical changes to VS Code (IDE parity) |

---

## v1.23.4 — previous

### Changes from v1.23.3

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.23.4 |
| `pycharm/build.gradle.kts` | Version bumped to 1.23.4; `jvmToolchain` changed from 21 → 17 (BUGFIX-105) |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.23.4 |
| `opencode-codotchi/package.json` | Version bumped to 1.23.4 |
| `vscode/src/gameEngine.ts` | Added `CARE_MISTAKE_DELAY_MAX_DAYS`, `CARE_MISTAKE_FORGIVENESS_DAYS`, `CARE_MISTAKE_ANSWER_CREDIT` constants; applied 9-day cap on evolution delay; added time-based forgiveness tick; added answered-call decrement in all 8 action functions (BUGFIX-105) |
| `pycharm/src/main/kotlin/com/codotchi/engine/Constants.kt` | Added same 3 constants; `CARE_MISTAKE_DAYS_PER_EXCESS` changed from `Int` to `Double` (BUGFIX-105) |
| `pycharm/src/main/kotlin/com/codotchi/engine/PetState.kt` | `careMistakes` changed from `Int` to `Double` (BUGFIX-105) |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | Applied cap + forgiveness + answered-call decrement; all `careMistakes` literals changed to `Double`; `tierFromState` / `characterForStage` signatures updated; `floor` import added (BUGFIX-105) |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPersistence.kt` | `careMistakes` deserialization field changed from `Int?` to `Double?`; back-compat migration updated (BUGFIX-105) |

---

## v1.23.3 — previous

### Changes from v1.23.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.23.3 |
| `pycharm/build.gradle.kts` | Version bumped to 1.23.3 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.23.3 |
| `opencode-codotchi/package.json` | Version bumped to 1.23.3 |
| `pycharm/src/main/resources/META-INF/codotchi_icon.svg` | Redrawn to match sidebar egg: portrait oval (`#3B3B3B`) with two `2×2` white square pixel-dot eyes; mouth rect removed |
| `pycharm/src/main/resources/META-INF/codotchi_icon_dark.svg` | Same but light oval (`#DDDDDD`) with dark (`#2B2B2B`) pixel-dot eyes |
| `vscode/media/sidebar.js` | Removed poop counter (`"X poops"`) from the info line below the stat bars |
| `pycharm/src/main/resources/webview/sidebar.js` | Same (IDE parity) |
| `vscode/codotchi-1.23.3.vsix` | Rebuilt VS Code artifact for v1.23.3 |
| `pycharm/build/distributions/pycharm-codotchi-1.23.3.zip` | Rebuilt PyCharm artifact for v1.23.3 |
| `opencode-codotchi/opencode-codotchi-1.23.3.zip` | Rebuilt OpenCode artifact for v1.23.3 |

---

## v1.23.2 — previous

### Changes from v1.23.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.23.2 |
| `pycharm/build.gradle.kts` | Version bumped to 1.23.2 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.23.2 |
| `opencode-codotchi/package.json` | Version bumped to 1.23.2 |
| `vscode/media/sidebar.js` | `drawBackground()`: plain mode now draws the same 8px two-layer ground strip (`#2a2a3a` base, `#3a3a4e` highlight) instead of returning with nothing drawn; all 7 floor-Y offsets changed from `- 4` to `- 12` so pet/poos/gift/snacks/staticY sit on top of the strip |
| `pycharm/src/main/resources/webview/sidebar.js` | Identical changes to VS Code (IDE parity) |
| `vscode/codotchi-1.23.2.vsix` | Rebuilt VS Code artifact for v1.23.2 |
| `pycharm/build/distributions/pycharm-codotchi-1.23.2.zip` | Rebuilt PyCharm artifact for v1.23.2 |
| `opencode-codotchi/opencode-codotchi-1.23.2.zip` | Rebuilt OpenCode artifact for v1.23.2 |

---

## v1.23.1 — previous

### Changes from v1.23.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.23.1; `codotchi.background` moved to first property; `codotchi.customPrimaryColor`, `codotchi.customSecondaryColor`, `codotchi.customBackgroundColor` removed |
| `pycharm/build.gradle.kts` | Version bumped to 1.23.1 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.23.1 |
| `opencode-codotchi/package.json` | Version bumped to 1.23.1 |
| `vscode/src/sidebarProvider.ts` | Removed 3 `e.affectsConfiguration("codotchi.custom*Color")` lines and associated comment |
| `vscode/media/sidebar.js` | `drawBackground()` rewritten: 8px two-layer ground (A), expanded seasonal accents (B), season sky tint stacked on time-of-day overlay (C), winter night moon added |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiSettings.kt` | Removed `customPrimaryColor`, `customSecondaryColor`, `customBackgroundColor` from `State` class, KDoc, and delegating properties |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiConfigurable.kt` | Removed `customPrimaryPanel`, `customSecondaryPanel`, `customBackgroundPanel` fields + UI rows 2/3/4; moved Background combo to row 0; renumbered all rows; removed custom colour lines from `isModified`, `apply`, `reset` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | Removed `customPrimary`, `customSecondary`, `customBackground` vals and `--codotchi-custom-*` CSS var block |
| `pycharm/src/main/resources/webview/sidebar.js` | `drawBackground()` rewritten to match VS Code (IDE parity) |
| `vscode/codotchi-1.23.1.vsix` | Rebuilt VS Code artifact for v1.23.1 |
| `pycharm/build/distributions/pycharm-codotchi-1.23.1.zip` | Rebuilt PyCharm artifact for v1.23.1 |
| `opencode-codotchi/opencode-codotchi-1.23.1.zip` | Rebuilt OpenCode artifact for v1.23.1 |

---

## v1.23.0 — previous

### Changes from v1.22.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.23.0 |
| `pycharm/build.gradle.kts` | Version bumped to 1.23.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.23.0 |
| `opencode-codotchi/package.json` | Version bumped to 1.23.0 |
| `vscode/package.json` | Added `codotchi.background` setting: `"plain" \| "ordered" \| "spring" \| "summer" \| "autumn" \| "winter"`, default `"ordered"` |
| `vscode/src/sidebarProvider.ts` | Reads `codotchi.background`, injects it via `html.replace("{{background}}", ...)`, and listens for config changes |
| `vscode/media/sidebar.html` | Added `data-background="{{background}}"` to `<body>` |
| `vscode/media/sidebar.js` | Added `BG_MODE`, `getActiveSeason()`, `getTimeOfDay()`, `drawBackground(W, H)`; `drawEnvironment()` calls `drawBackground()` after solid fill, before ground line |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiSettings.kt` | Added `background: String = "ordered"` field to `State` class and delegating property |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiConfigurable.kt` | Added `backgroundCombo` dropdown (row 23); wired `isModified`, `apply`, `reset`, and `bgIndexToKey`/`bgKeyToIndex` helpers |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.23.0 |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | Reads `settings.background`, substitutes `{{background}}` in the webview HTML |
| `pycharm/src/main/resources/webview/sidebar.html` | Added `data-background="{{background}}"` to `<body>` |
| `pycharm/src/main/resources/webview/sidebar.js` | Added `BG_MODE`, `getActiveSeason()`, `getTimeOfDay()`, `drawBackground(W, H)`; `drawEnvironment()` calls `drawBackground()` for IDE parity |
| `vscode/codotchi-1.23.0.vsix` | Rebuilt VS Code artifact for v1.23.0 |
| `pycharm/build/distributions/pycharm-codotchi-1.23.0.zip` | Rebuilt PyCharm artifact for v1.23.0 |
| `opencode-codotchi/opencode-codotchi-1.23.0.zip` | Rebuilt OpenCode artifact for v1.23.0 |
| `pycharm/gradle.properties` | Added `org.gradle.java.installations.paths` pointing to PyCharm JBR |
| `pycharm/build.gradle.kts` | Changed `jvmToolchain(17)` to `jvmToolchain(21)` to match available JBR |
| `README.md` | Updated artifact filenames from 1.21.2 to 1.23.0 |
| `opencode-codotchi/README.md` | Updated artifact filenames from 1.21.2 to 1.23.0 |

---

## v1.22.0 — previous

### Changes from v1.21.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.22.0 |
| `pycharm/build.gradle.kts` | Version bumped to 1.22.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.22.0 |
| `opencode-codotchi/package.json` | Version bumped to 1.22.0 |
| `vscode/media/sidebar.js` | Added `petIsSleeping` flag; sleep bubble now uses `fadeOutMs = Infinity` so it never fades; `drawSpeechBubble` respects `Infinity` and renders at full alpha permanently; all other bubbles suppressed while sleeping; praise/scold bubbles moved into priority IIFE (praise > scold > commit > save); bubble texts updated to Codotchi's perspective |
| `pycharm/src/main/resources/webview/sidebar.js` | Same changes mirrored for IDE parity |

---

## v1.21.2 — previous

### Changes from v1.21.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.21.2 |
| `pycharm/build.gradle.kts` | Version bumped to 1.21.2 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.21.2 |
| `opencode-codotchi/package.json` | Version bumped to 1.21.2 |
| `.opencode/skills/git-workflow/SKILL.md` | (1) Added `node bin/install.js --install` as an explicit user-decision stop-point in the post-build "keep going" rule; (2) Changed "move directly to the next todo item" and "move on" to "immediately execute the next todo item's command" and "do not output a status summary" in both the normal post-build rule and the pasted-BUILD-SUCCESSFUL rule; (3) Removed step 6 ("Wait for the user") from the Workflow section and narrowed step 5 to only fire when ALL todos are complete — added explicit carve-out that the Workflow stop rule does not apply between intermediate artifact rebuild commits |
| `opencode-codotchi/bin/install.js` | Fixed `PLUGIN_VER` from stale `1.2.27` to correct `1.14.19` to match the running OpenCode plugin version |

---

## v1.21.1 — previous

### Changes from v1.21.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.21.1 |
| `pycharm/build.gradle.kts` | Version bumped to 1.21.1 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.21.1 |
| `opencode-codotchi/package.json` | Version bumped to 1.21.1 |
| `vscode/media/sidebar.js` | Sleep bubble: shows random Zzz text on `fell_asleep` with `expiresAt = Infinity`, cleared on `woke_up`/`auto_woke_up`; praise bubble on `praised` + answered gift/unhappiness call; scold bubble on `scolded` + answered misbehaviour call |
| `pycharm/src/main/resources/webview/sidebar.js` | Same sleep/praise/scold bubble logic mirrored for IDE parity |

---

## v1.21.0 — previous

### Changes from v1.20.3

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.21.0 |
| `pycharm/build.gradle.kts` | Version bumped to 1.21.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.21.0 |
| `opencode-codotchi/package.json` | Version bumped to 1.21.0 |
| `vscode/media/sidebar.js` | Added canvas speech bubble system: `showBubble()`, `wrapBubbleText()`, `drawSpeechBubble()` — bubbles follow the pet above its head and trigger on attention calls, minigame results (not pat), commit activity, and save activity; bubbles persist until replaced, then fade out over 0.5 s after 6 s; death bubble fires on the transition tick |
| `pycharm/src/main/resources/webview/sidebar.js` | Identical speech bubble system mirrored for IDE parity |

---

## v1.20.3 — previous

### Changes from v1.20.0

| File | What changed |
|------|-------------|
| `opencode-codotchi/src/index.ts` | Fixed `experimental.text.complete` to pass `ideLabel` to `buildSpeechBubble` so `[VS Code]` / `[PyCharm]` appears in every post-response art block |
| `.opencode/plugins/codotchi.ts` | Same fix mirrored to the `.opencode` plugin copy |
| `opencode-codotchi/opencode-codotchi-1.20.3.zip` | Rebuilt distributable zip for v1.20.3 |

---

## v1.20.0 — previous

### Changes from v1.19.4

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.20.0 |
| `pycharm/build.gradle.kts` | Version bumped to 1.20.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.20.0 |
| `opencode-codotchi/package.json` | Version bumped to 1.20.0 |
| `vscode/src/gameEngine.ts` | `DECAY_TICK_INTERVAL` doubled to `6` (stat decay 2× slower — 1 pt/18 s active); added `AGING_TICK_INTERVAL = 3` to decouple aging gate from stat decay gate; aging gate updated to use `AGING_TICK_INTERVAL`; fixed `WEIGHT_DECAY_TICK_INTERVAL` and `ATTENTION_CALL_RESPONSE_TICKS` comments |
| `pycharm/src/main/kotlin/com/codotchi/engine/Constants.kt` | `TICK_INTERVAL_SECONDS` corrected `6` → `3` (now identical to VS Code); `DECAY_TICK_INTERVAL` `2` → `6` (identical to VS Code); added `AGING_TICK_INTERVAL = 3`; `NEGLECT_DECAY_TICK_INTERVAL` `300` → `600` (preserves 30-min wall-clock at 3 s/tick); `ATTENTION_ANSWER_COOLDOWN_TICKS` `50` → `100`; `ATTENTION_EXPIRY_COOLDOWN_TICKS` `20` → `40`; `attentionCallExpiryTicks` default `50` → `100`; updated all tick-rate-dependent comments |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | Aging gate updated to use `AGING_TICK_INTERVAL` instead of `DECAY_TICK_INTERVAL`; updated comment |
| `developer_notes/DEV_NOTES.md` | Updated constants table, stat decay rate tables, aging rate tables (per-type, per-state), consolidated stage progression table, new care factor / old-age death risk section |
| `.opencode/skills/git-workflow/SKILL.md` | Added PyCharm `unitTest` timeout/stuck-check/retry rules including XML result completion check |

### Updated constants

```
# VS Code (vscode/src/gameEngine.ts)
DECAY_TICK_INTERVAL: number = 6        // was 3 — 2× slower stat decay
AGING_TICK_INTERVAL: number = 3        // new — decoupled aging gate

# PyCharm (pycharm/.../Constants.kt)
TICK_INTERVAL_SECONDS: Int = 3         // was 6 — corrected to match VS Code
DECAY_TICK_INTERVAL: Int = 6           // was 2 — now identical to VS Code
AGING_TICK_INTERVAL: Int = 3           // new — identical to VS Code
NEGLECT_DECAY_TICK_INTERVAL: Int = 600 // was 300 — adjusted for 3 s/tick
ATTENTION_ANSWER_COOLDOWN_TICKS: Int = 100  // was 50 — adjusted for 3 s/tick
ATTENTION_EXPIRY_COOLDOWN_TICKS: Int = 40   // was 20 — adjusted for 3 s/tick
attentionCallExpiryTicks (default): Int = 100  // was 50 — adjusted for 3 s/tick
```

---

## v1.19.4 — previous

### Changes from v1.19.3

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.19.4 |
| `pycharm/build.gradle.kts` | Version bumped to 1.19.4 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.19.4 |
| `opencode-codotchi/package.json` | Version bumped to 1.19.4 |
| `pycharm/src/main/kotlin/com/codotchi/engine/Constants.kt` | Added `DECAY_TICK_INTERVAL = 2` — base tick interval for interval-based stat decay, calibrated for PyCharm's 6s tick to match VS Code's ~9s/pt baseline rate |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | Rewrote awake decay block to use interval-based approach matching VS Code: each stat decays 1 pt every `round(DECAY_TICK_INTERVAL / multiplier)` ticks instead of `ceil(multiplier)` pts every tick. Fixes Bytebug dying too quickly (BUGFIX-102) |
| `vscode/codotchi-1.19.4.vsix` | Rebuilt VS Code extension artifact |
| `pycharm/build/distributions/pycharm-codotchi-1.19.4.zip` | Rebuilt PyCharm plugin artifact |
| `opencode-codotchi/opencode-codotchi-1.19.4.zip` | Rebuilt OpenCode plugin zip |

### Updated constants

```
DECAY_TICK_INTERVAL: Int = 2   // new — base decay interval in ticks (PyCharm, 6s/tick)
```

---

## v1.19.3 — previous

### Changes from v1.19.2

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.js` | Replaced single-string `code_activity_rewarded` and `commit_activity_rewarded` event log messages with pools of 3 messages each, randomly selected at display time. Updated lookup logic to handle array values. |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirror of above. |

---

## v1.19.2 — previous

### Changes from v1.19.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.19.2 |
| `pycharm/build.gradle.kts` | Version bumped to 1.19.2 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.19.2 |
| `opencode-codotchi/package.json` | Version bumped to 1.19.2 |
| `vscode/src/statusBar.ts` | Wrapped hunger and happiness values in `Math.round()` so they display as integers instead of floats in the status bar tooltip |

---

## v1.19.1 — previous

### Changes from v1.19.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.19.1 |
| `pycharm/build.gradle.kts` | Version bumped to 1.19.1 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.19.1 |
| `opencode-codotchi/package.json` | Version bumped to 1.19.1 |
| `vscode/src/events.ts` | Replaced `vscode.git` `onDidCommit` with `FileSystemWatcher` on `.git/COMMIT_EDITMSG` per workspace folder — now detects commits from terminal, external tools, and AI agents. Added second `FileSystemWatcher` on source-file extensions glob to detect saves from terminal (vim/nano), external editors, and AI agents alongside existing `onDidSaveTextDocument`. Both watchers share the same throttled handlers. |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | Added VFS `BulkFileListener` on `VirtualFileManager.VFS_CHANGES` topic — detects source-file saves from terminal and external processes when IntelliJ's VFS refresh fires. Filtered to `SOURCE_FILE_EXTENSIONS` set to avoid noise. Existing `FileDocumentManagerListener` kept for IDE-initiated saves. |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiEventsManager.kt` | Updated doc comment to clarify this covers IDE-initiated saves only; external saves now handled by VFS BulkFileListener in `CodotchiPlugin`. |

---

## v1.19.0 — previous

### Changes from v1.18.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.19.0 |
| `pycharm/build.gradle.kts` | Version bumped to 1.19.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.19.0 |
| `opencode-codotchi/package.json` | Version bumped to 1.19.0 |
| `vscode/src/gameEngine.ts` | Added `COMMIT_HAPPINESS_BOOST`, `COMMIT_DISCIPLINE_BOOST`, `COMMIT_ACTIVITY_THROTTLE_SECONDS` constants; added `applyCommitActivity()` function |
| `vscode/src/events.ts` | Added `lastCommitActivityTimestamp` field; `registerGitCommitListener()` method subscribes to `vscode.git` extension `onDidCommit` events; `handleCommit()` applies throttled commit reward |
| `vscode/tests/unit/gameEngine.test.ts` | Added `applyCommitActivity` test suite (5 tests) covering happiness boost, discipline boost, event emission, clamping, and throttle constant value |
| `pycharm/src/main/kotlin/com/codotchi/engine/Constants.kt` | Added `COMMIT_HAPPINESS_BOOST = 15`, `COMMIT_DISCIPLINE_BOOST = 2`, `COMMIT_ACTIVITY_THROTTLE_SECONDS = 300` |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | Added `applyCommitActivity()` function |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | Added `lastCommitActivityTime` field; `triggerCommitActivity()` method; `startGitCommitWatcher()` / `stopGitCommitWatcher()` that watches `.git/COMMIT_EDITMSG` via JVM WatchService; wired into `initialize()` and `dispose()` |
| `opencode-codotchi/src/gameEngine.ts` | Mirror of `vscode/src/gameEngine.ts` — added commit constants and `applyCommitActivity()` |
| `.opencode/plugins/gameEngine.ts` | Mirror of `vscode/src/gameEngine.ts` — added commit constants and `applyCommitActivity()` |
| `vscode/media/sidebar.js` | Added `"commit_activity_rewarded"` entry to event log display map |
| `pycharm/src/main/resources/webview/sidebar.js` | Added `"commit_activity_rewarded"` entry to event log display map |
| `developer_notes/vscode/FEATURES.md` | Documented idle guard for coding activity rewards: saves and commits are suppressed during idle/deep-idle; documented AI mode interaction |

### New constants

```
COMMIT_HAPPINESS_BOOST: number/Int = 15        // new — happiness granted on git commit
COMMIT_DISCIPLINE_BOOST: number/Int = 2        // new — discipline granted on git commit
COMMIT_ACTIVITY_THROTTLE_SECONDS: number/Int = 300  // new — 5-minute cooldown between commit rewards
```

---

## v1.18.1 — previous

### Changes from v1.17.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.18.1 |
| `pycharm/build.gradle.kts` | Version bumped to 1.18.1 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.18.1 |
| `vscode/media/sidebar.js` | `resizeCanvas()` now resets `petX = null` on every canvas width change so the animation loop re-centres the pet on the next frame (BUGFIX-099); snack spawn X clamped to `[minX, maxX]` (pet-reachable range) so snacks are always reachable (BUGFIX-100); eat-collision updated to compare pet center vs snack center in both dragon and normal-pet movement paths (BUGFIX-100) |
| `developer_notes/BUGFIXES.md` | Added BUGFIX-099, BUGFIX-100 |
| `opencode-codotchi/package.json` | Version bumped to 1.18.1 |
| `opencode-codotchi/opencode-codotchi-1.18.1.zip` | Rebuilt distributable zip for v1.18.1 |
| `.opencode/skills/git-workflow/SKILL.md` | Added PyCharm build timeout/retry rules; post-build auto-continue rule |

---

## v1.17.1 — previous

### Changes from v1.17.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.17.1 |
| `pycharm/build.gradle.kts` | Version bumped to 1.17.1 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.17.1 |
| `pycharm/src/main/kotlin/com/codotchi/engine/Constants.kt` | Added `DEEP_IDLE_REENTRY_GRACE_MS = 60_000L`; changed `IDLE_DECAY_TICK_DIVISOR` from `10` to `20` to match VS Code; added `CARE_MISTAKE_BEST_MAX`, `CARE_MISTAKE_MID_MAX`, `CARE_MISTAKE_DELAY_THRESHOLD`, `CARE_MISTAKE_DAYS_PER_EXCESS`, `CARE_MISTAKE_SECRET_WORST_THRESHOLD`, `CARE_MISTAKE_SECRET_BEST_CARE_SCORE`, `CARE_MISTAKE_OLD_AGE_SATURATE`; removed `NEGLECT_DECAY_TICK_INTERVAL` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | Added `lastDeepIdleTickMs` field; `onTick()` now computes deep-idle with 60-second re-entry grace period (BUGFIX-097); restores `lastDeepIdleTickMs` from persistence on startup; persists it on `applicationDeactivated` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPersistence.kt` | Added `lastDeepIdleTickMs: Long` field; wired into `getState()` / `loadState()` via `codotchi.xml` attribute; replaced `neglectCount` with `careMistakes` + `lifetimeCareMistakes`; back-compat reads old `neglectCount` as fallback |
| `pycharm/src/main/kotlin/com/codotchi/engine/PetState.kt` | Replaced `neglectCount: Int` with `careMistakes: Int` + `lifetimeCareMistakes: Int` |
| `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt` | Added `tierFromState()`; updated `characterForStage()` with optional mistake params; replaced `neglectCount` with `careMistakes`/`lifetimeCareMistakes` in `createPet`, tick, `checkStageProgression` (evolution delay), `evolveTo` (reset on stage), `promoteToSenior`, `computeOldAgeDeathChance` (4-factor risk score); removed neglect decay block |
| `vscode/src/gameEngine.ts` | Added `CARE_MISTAKE_*` constants; replaced `neglectCount` with `careMistakes` + `lifetimeCareMistakes`; added `tierFromState()`; updated `characterForStage`, `checkStageProgression`, `evolveTo`, `promoteToSenior`, `computeOldAgeDeathChance`; back-compat deserialise |
| `opencode-codotchi/src/gameEngine.ts` | Mirror of `vscode/src/gameEngine.ts` |
| `.opencode/plugins/gameEngine.ts` | Mirror of `vscode/src/gameEngine.ts` |
| `vscode/tests/unit/gameEngine.test.ts` | Updated `rollOldAgeDeath` / `rollOldAgeSickness` "worst stats" test cases to set `lifetimeCareMistakes: CARE_MISTAKE_OLD_AGE_SATURATE` so riskScore=1 |
| `developer_notes/vscode/FEATURES.md` | Updated attention-call table rows; marked care mistakes + secret characters `[x]` |
| `developer_notes/vscode/FEATURES_2.md` | Updated §1.2 and §1.3 status rows |
| `developer_notes/BUGFIXES.md` | Added BUGFIX-097 |
| `opencode-codotchi/src/index.ts` | Added `prependNotification()`; `session.idle` handler now prepends diff phrase so it appears before todo messages (BUGFIX-098) |
| `.opencode/plugins/codotchi.ts` | Mirror of above (live plugin) |
| `developer_notes/BUGFIXES.md` | Added BUGFIX-098 |

### Updated constants

```
IDLE_DECAY_TICK_DIVISOR: Int = 20   // was 10 — now matches VS Code (idle decay at 1/20th normal rate)
DEEP_IDLE_REENTRY_GRACE_MS: Long = 60_000L   // new — 60-second grace after exiting deep idle
CARE_MISTAKE_BEST_MAX: number/Int = 3       // new — per-stage mistakes before tier is penalised
CARE_MISTAKE_MID_MAX: number/Int = 6        // new — above this, tier is capped at "low"
CARE_MISTAKE_DELAY_THRESHOLD: number/Int = 3 // new — same as BEST_MAX
CARE_MISTAKE_DAYS_PER_EXCESS: number/Int = 1 // new — game-days of evolution delay per excess mistake
CARE_MISTAKE_SECRET_WORST_THRESHOLD: number/Int = 10  // new — lifetime mistakes for secret_worst tier
CARE_MISTAKE_SECRET_BEST_CARE_SCORE: number/Double = 0.95 // new — careScore threshold for secret_best
CARE_MISTAKE_OLD_AGE_SATURATE: number/Int = 20 // new — lifetime mistakes at which risk factor saturates
// removed: NEGLECT_DECAY_TICK_INTERVAL (was 300)
```

## v1.17.0

### Changes from v1.16.0

| File | What changed |
|------|-------------|
| `vscode/media/sprites.js` | `renderSpriteGrid` now calls `getPalette(state.spriteType)` instead of `getPalette(state.color)`; accent colour reads `palette.accent` instead of darkening primary |
| `pycharm/src/main/resources/webview/sprites.js` | Mirror of above |
| `vscode/media/spriteConstants.js` | Replaced `COLOR_PALETTES` (theme-keyed) with `ANIMAL_PALETTES` (spriteType-keyed); each animal now has a fixed realistic primary/secondary/accent/background colour. Removed `"custom"` CSS-variable logic. `spriteGetPalette()` now accepts `spriteType` |
| `pycharm/src/main/resources/webview/spriteConstants.js` | Mirror of above |
| `vscode/media/sidebar.html` | Removed colour picker button group and `{{customColorsStyle}}` placeholder |
| `pycharm/src/main/resources/webview/sidebar.html` | Mirror of above |
| `vscode/media/sidebar.js` | Removed `selectedColor`, colour picker click handler, `color` from `postMessage`; updated all `getPalette(state.color)` calls to `getPalette(state.spriteType)`; updated `ANIMAL_PALETTES` alias |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirror of above |
| `vscode/media/sprite_preview.html` | Removed color `<select>` dropdown and `globalColor` variable; background now uses each animal's own palette |
| `pycharm/src/main/resources/webview/sprite_preview.html` | Mirror of above |
| `vscode/src/gameEngine.ts` | `color` field on `PetState` marked deprecated/optional; removed from `createPet()` signature and serialisation; removed from `deserialiseState` |
| `vscode/src/sidebarProvider.ts` | Removed `{{customColorsStyle}}` injection; removed `color` extraction from `new_game` message; updated `createPet()` call to drop `color` arg |
| `developer_notes/SPRITES.md` | Updated Colour Legend (accent note), added Animal Colour Palettes table |
| `developer_notes/DEV_NOTES.md` | Updated spriteType assignment note and key constants table to reflect `ANIMAL_PALETTES` |

### Removed constants

- `COLOR_PALETTES` (replaced by `ANIMAL_PALETTES`)
- `window.SPRITE_COLOR_PALETTES` export (replaced by `window.SPRITE_ANIMAL_PALETTES`)

### New constants

- `ANIMAL_PALETTES` — per-spriteType realistic colour map in `spriteConstants.js`
- `window.SPRITE_ANIMAL_PALETTES` — window export of the above

## v1.16.0

### Changes from v1.15.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped to 1.16.0 |
| `pycharm/build.gradle.kts` | Version bumped to 1.16.0 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.16.0 |
| `vscode/media/sidebar.css` | Experimental: replaced `image-rendering: pixelated/crisp-edges` with `image-rendering: auto` on `.sprite-container`, `#sprite-canvas`, and `#lr-canvas` — enables browser bilinear smoothing on sprite canvas upscale |
| `pycharm/src/main/resources/webview/sidebar.css` | Mirror of above CSS change |

## v1.15.2

### Changes from v1.15.1

| File | What changed |
|------|-------------|
| `pycharm/build.gradle.kts` | Version bumped to 1.15.2 |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped to 1.15.2; sponsor/support section removed from `<description>` |
| `vscode/package.json` | Version bumped to 1.15.2 |
| `opencode-codotchi/package.json` | Version bumped to 1.15.2 |
| `pycharm/build.gradle.kts` | `unitTest` task switched from `Exec` to `JavaExec` to suppress IntelliJ plugin deprecation warning |
| `vscode/README.md` | Sponsor/support section removed; moved to `developer_notes/SPONSOR.md` |
| `pycharm/README.md` | Sponsor/support section removed; moved to `developer_notes/SPONSOR.md` |
| `opencode-codotchi/README.md` | Sponsor/support section removed; version references updated to 1.15.2 |
| `README.md` | Version references updated to 1.15.2 |
| `developer_notes/SPONSOR.md` | New file — holds sponsor/support content extracted from READMEs |
| `.opencode/skills/pycharm-docs-parity/SKILL.md` | New skill — enforces pycharm/README.md ↔ plugin.xml description sync |
| `vscode/media/icon_128.png` | New 128×128 egg sprite PNG for VS Code marketplace icon |
| `vscode/codotchi-1.15.2.vsix` | Rebuilt VS Code artifact for v1.15.2 |
| `pycharm/build/distributions/pycharm-codotchi-1.15.2.zip` | Rebuilt PyCharm artifact for v1.15.2 |
| `opencode-codotchi/opencode-codotchi-1.15.2.zip` | Rebuilt OpenCode zip for v1.15.2 |

## v1.15.1

| File | What changed |
|------|-------------|
| `vscode/media/icon_128.png` | New 128×128 egg sprite PNG for the VS Code marketplace/extensions-list icon |
| `vscode/package.json` | Added top-level `"icon": "media/icon_128.png"` so the egg appears on the marketplace instead of the default VS Code icon |

## v1.15.0

### Changes from v1.14.4

| File | What changed |
|------|-------------|
| `vscode/package.json` | `name` → `codotchi`; `displayName` → `Codotchi`; `publisher` → `codotchi`; activity bar title and settings title → `Codotchi`; font size description updated |
| `vscode/src/gameEngine.ts` | Updated file comment: `vscode_codotchi` → `codotchi` |
| `vscode/media/sidebar.js` | Updated file comment: `vscode_codotchi` → `codotchi` |
| `vscode/media/sidebar.html` | `<title>` → `Codotchi` |
| `vscode/README.md` | Removed `icon.svg` img tag (SVG blocked by vsce); vsix filename references updated to `codotchi-X.Y.Z.vsix` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiStatusWidget.kt` | Default tooltip `vscode_codotchi` → `Codotchi` |
| `pycharm/src/main/resources/webview/sidebar.js` | Updated file comment: `vscode_codotchi` → `codotchi` |
| `pycharm/src/main/resources/webview/sidebar.html` | `<title>` → `Codotchi` |
| `.opencode/plugins/gameEngine.ts` | Updated file comment: `vscode_gotchi` → `codotchi` |
| `opencode-codotchi/src/gameEngine.ts` | Updated file comment: `vscode_gotchi` → `codotchi` |
| `README.md` | vsix install filenames updated to `codotchi-1.14.4.vsix` |
| `package.json` | Workspace `name` → `codotchi-workspace` |
| `.github/copilot-instructions.md` | `vscode_gotchi` → `Codotchi` in project overview |
| `.github/AGENTS.md` | PyCharm output filename updated to `pycharm-codotchi-X.Y.Z.zip` |
| `developer_notes/BUGFIXES.md` | Project name in header → `Codotchi` |
| `developer_notes/DEV_NOTES.md` | `vscode_gotchi` → `Codotchi` |
| `.opencode/skills/release-management/SKILL.md` | vsix filename references updated to `codotchi-X.Y.Z.vsix` |
| `.opencode/skills/release-checklist/SKILL.md` | vsix filename references updated to `codotchi-X.Y.Z.vsix` |
| `.opencode/skills/git-workflow/SKILL.md` | vsix filename references updated to `codotchi-X.Y.Z.vsix` |
| `vscode/archive/vsix/vscode-codotchi-1.14.4.vsix` | Archived old vsix (filename rename) |
| `vscode/codotchi-1.14.4.vsix` | Rebuilt VS Code artifact under new name |
| `opencode-codotchi/opencode-codotchi-1.15.0.zip` | Rebuilt opencode zip |
| `vscode/package.json` | Version bumped `1.14.4` → `1.15.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.14.4` → `1.15.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.14.4` → `1.15.0` |
| `vscode/archive/vsix/codotchi-1.14.4.vsix` | Archived old vsix before rebuild |
| `pycharm/archive/pycharm-codotchi-1.14.4.zip` | Archived old pycharm zip before rebuild |
| `vscode/codotchi-1.15.0.vsix` | Rebuilt VS Code artifact for v1.15.0 |
| `pycharm/build/distributions/pycharm-codotchi-1.15.0.zip` | Rebuilt PyCharm artifact for v1.15.0 |
| `opencode-codotchi/opencode-codotchi-1.15.0.zip` | Rebuilt opencode zip for v1.15.0 |

---

### Changes from v1.14.4 (docs + README restructure — branch feat/docs-sponsor-links-reorganize)

| File | What changed |
|------|-------------|
| `opencode-codotchi/package.json` | Version bumped `1.14.1` → `1.15.0` |
| `opencode-codotchi/src/asciiArt.ts` | `buildContextualSpeech`: extended signature with `timeSinceLastEditMs`, `sessionUserMessages`, `isOnProdBranch`; added idle (30m/60m), prompting (5/10/20 msgs), and prod-branch contextual override tiers; randomised first-file phrase (D1) and happy mood phrase (H2); added `TODO_COMPLETE_PHRASES` entries F1/F2; added `SESSION_DIFF_PHRASES` entry G1 |
| `opencode-codotchi/src/index.ts` | Added `lastFileEditMs`, `sessionUserMessages`, `hasOfferedHelp`, `isOnProdBranch` session vars; `file.edited` now tracks `lastFileEditMs`; `session.created` resets all session counters; `message.updated` increments `sessionUserMessages` on user role; `vcs.branch.updated` sets `isOnProdBranch` and fires prod-aware branch message (C2); `session.idle` fires one-time help offer when `sessionUserMessages >= 10`; updated both `buildContextualSpeech` call sites to pass new args; applied message changes B2, B3, C1, E1, E2 |

---

## v1.14.4 — previous

### Changes from v1.14.3

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.14.3` → `1.14.4`; registered `codotchi.refresh` command with `$(refresh)` icon; added `menus.view/title` entry scoped to `codotchiView` |
| `pycharm/build.gradle.kts` | Version bumped `1.14.3` → `1.14.4` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.14.3` → `1.14.4`; registered `CodotchiRefreshAction` and `CodotchiToolWindowToolbar` group |
| `vscode/src/extension.ts` | Registered `codotchi.refresh` command handler (calls `reloadAndRefreshUI()` unconditionally); added 30s health-check interval to restart dead `fs.watch` watcher |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiRefreshAction.kt` | New file — `AnAction` using `AllIcons.Actions.Refresh` that calls `CodotchiPlugin.reloadFromDisk()` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | Added `reloadFromDisk()` — reads shared file, applies offline decay, pushes to UI without saving (mirrors VS Code BUGFIX-050); added JVM `WatchService` file watcher daemon thread with 200ms debounce and ticker guard; added `startFileWatcher()` / `stopFileWatcher()` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPersistence.kt` | Added `loadSharedFileForSync()` (public wrapper for `loadFromSharedFile()`); added `getSharedStateDir()` returning parent directory as `Path` for use by WatchService |

---

## v1.14.3 — previous

### Changes from v1.14.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.14.2` → `1.14.3` |
| `pycharm/build.gradle.kts` | Version bumped `1.14.2` → `1.14.3` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.14.2` → `1.14.3` |
| `vscode/src/gameEngine.ts` | Tick interval halved from 6s to 3s (`TICK_INTERVAL_SECONDS`) |
| `vscode/src/gameEngine.ts` | Added `DECAY_TICK_INTERVAL = 3` — stat decay and aging apply every 3rd tick (every 9 real-world seconds), preserving original decay rate |
| `vscode/src/gameEngine.ts` | `IDLE_DECAY_TICK_DIVISOR` doubled from 10 → 20 to preserve the same 60s real-world idle decay interval at the new 3s tick rate |
| `vscode/src/gameEngine.ts` | Per-stat decay intervals: hunger and happiness now derive their own tick interval from `Math.round(DECAY_TICK_INTERVAL / multiplier)` — faster pet types decay more frequently, slower types less frequently, all still decaying by exactly 1 per event |
| `vscode/src/gameEngine.ts` | Weight happiness debuff now encoded in `happinessInterval` (shorter interval) rather than a larger per-tick subtraction |
| `vscode/src/gameEngine.ts` | Removed `Math.ceil` from all decay/regen calculations — decay amount is always exactly 1; multiplier effect expressed through firing frequency |
| `vscode/src/gameEngine.ts` | `decayThisTick` retained for aging only; hunger/happiness/energy each gate independently |
| `vscode/src/gameEngine.ts` | Offline decay `Math.ceil` removed for consistency |

### Updated constants

```
TICK_INTERVAL_SECONDS: number = 3       // was 6
DECAY_TICK_INTERVAL: number = 3         // new — base decay fires every 3rd tick
IDLE_DECAY_TICK_DIVISOR: number = 20    // was 10
```

---

## v1.14.2 — previous

### Changes from v1.14.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.14.1` → `1.14.2` |
| `pycharm/build.gradle.kts` | Version bumped `1.14.1` → `1.14.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.14.1` → `1.14.2` |
| `vscode/src/extension.ts` | Added `markDeepIdle()` callback; passed to `SidebarProvider` constructor |
| `vscode/src/sidebarProvider.ts` | Added `markDeepIdle` constructor parameter; added `onDidChangeVisibility` listener — hide triggers deep idle, show resets activity |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | Added `markDeepIdle()` method — sets `lastActivityTime` back by the deep-idle threshold |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiToolWindow.kt` | Added `ToolWindowManagerListener` on the project message bus — `toolWindowHidden` calls `markDeepIdle()`, `toolWindowShown` calls `markActivity()` |

---

## v1.14.1 — previous

### Changes from v1.14.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.14.0` → `1.14.1` |
| `pycharm/build.gradle.kts` | Version bumped `1.14.0` → `1.14.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.14.0` → `1.14.1` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | BUGFIX-096: replaced single `browserPanel` field with `browserPanels` list; added `unregisterBrowserPanel()`; updated `broadcastState()` and `reloadWebview()` to iterate all panels |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiToolWindow.kt` | BUGFIX-096: added `Disposer.register` to call `unregisterBrowserPanel()` when the tool window is disposed |
| `BUGFIXES.md` | Added BUGFIX-096 entry |
| `vscode/media/sprites.js` | Tiger sprite fully redesigned: vertical body stripes (colour 3), rounded ears (teen/adult/senior), downward-hanging tail stepping rightward, wider body, 3px legs (teen/adult/senior) with back legs shifted right, whiskers removed from all stages, prowling head posture (head shifted down 2 rows and left 2 cols with nose merging into body) |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored from `vscode/media/sprites.js` (tiger redesign) |
| `sprites/tiger.md` | New tiger sprite design spec: colour legend, iconic cues, per-stage feature matrix, ASCII sketches, tail stepping reference |

---

## v1.14.0 — previous

### Changes from v1.13.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.13.0` → `1.14.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.13.0` → `1.14.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.13.0` → `1.14.0` |
| `opencode-codotchi/package.json` | Version bumped `1.13.0` → `1.14.0` |
| `vscode/media/sprites.js` | Pig sprite fully redesigned: rotund barrel body, upright triangular ears with colour-2 inner, large 4-col flat snout disc with nostril dots, curly tail curling upward from rump, 4 visible legs (2px adult/teen, 1px child/baby), hooves (3), proportional stage scaling |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored from `vscode/media/sprites.js` (pig redesign) |

---

## v1.13.0 — previous

### Changes from v1.12.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.12.0` → `1.13.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.12.0` → `1.13.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.12.0` → `1.13.0` |
| `opencode-codotchi/package.json` | Version bumped `1.12.0` → `1.13.0` |
| `vscode/media/sprites.js` | Sheep sprite fully redesigned as Suffolk sheep: black face protruding left, bumpy wool outline with curl spots, small floppy ear, 4 visible legs, proportional stage scaling |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored from `vscode/media/sprites.js` (sheep redesign) |

---

## v1.12.0 — previous

### Changes from v1.11.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.11.0` → `1.12.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.11.0` → `1.12.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.11.0` → `1.12.0` |
| `vscode/media/sprites.js` | Dog sprite fully redesigned as Shiba Inu (v1.12.0): large bold triangle ears with cream interior, long curled tail sticking right with open-curl negative space, cream urajiro chest+belly markings, rounded chunky body with wedge-shaped muzzle, 4 visible legs (near+far pair), senior age spots on torso, proportional stage scaling |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored from `vscode/media/sprites.js` (dog/Shiba Inu redesign) |

---

## v1.11.0 — previous

### Changes from v1.10.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.10.0` → `1.11.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.10.0` → `1.11.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.10.0` → `1.11.0` |
| `vscode/media/sprites.js` | Horse sprite fully redesigned (v1.11.0): arched neck, diagonal mane cascade (colour 3), long muzzle with eye + nostril, flowing tail draping right (colour 3), tapered body, 4 legs with colour-3 hooves, senior age spots, proportional stage scaling |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored from `vscode/media/sprites.js` (horse redesign) |
| `sprites/horse.md` | New design doc for horse sprite |

---

## v1.10.0 — previous

### Changes from v1.9.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.9.2` → `1.10.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.9.2` → `1.10.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.9.2` → `1.10.0` |
| `opencode-codotchi/package.json` | Version bumped `1.9.2` → `1.10.0` |
| `vscode/media/sprites.js` | Rat sprite fully redesigned (v1.10.0): low-slung elongated body, small round ears (none on baby), pointed snout, whiskers (index 4, teen+), long thin diagonal tail connected to body, proportional stage scaling |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored from `vscode/media/sprites.js` (rat redesign) |
| `sprites/rat.md` | New design doc for rat sprite |

---

## v1.9.2 — previous

### Changes from v1.9.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.9.1` → `1.9.2` |
| `pycharm/build.gradle.kts` | Version bumped `1.9.1` → `1.9.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.9.1` → `1.9.2` |
| `opencode-codotchi/package.json` | Version bumped `1.9.1` → `1.9.2` |
| `vscode/media/sprites.js` | Synced `sizeMultiplier` table to match `sidebar.js` `petSizeMultiplier` values introduced in v1.9.1: small `1.0→0.75`, medium `1.5→1.0`, large `2.0→1.5` (BUGFIX-095) |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored from `vscode/media/sprites.js` (same fix) |

---

## v1.9.1 — previous

### Changes from v1.9.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.9.0` → `1.9.1` |
| `pycharm/build.gradle.kts` | Version bumped `1.9.0` → `1.9.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.9.0` → `1.9.1` |
| `opencode-codotchi/package.json` | Version bumped `1.9.0` → `1.9.1` |
| `vscode/media/sidebar.js` | `petSizeMultiplier` tiers rescaled: small `1.0→0.75`, medium `1.5→1.0`, large `2.0→1.5`; weight width-stretch removed; CSS blur applied to canvas for weight >50 (`0.75px`) and >80 (`1.5px`); belly-sag rows kept for quadrupeds; belly-sag guard updated from `spriteUsesWidthStretch` to inline upright/snake check |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored from `vscode/media/sidebar.js` (same changes) |
| `vscode/media/sprites.js` | Weight width-stretch (`wwm`) removed from `renderSpriteGrid` — `wwm` always `1.0`; belly-sag guard updated to explicit upright/snake check |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored from `vscode/media/sprites.js` (same changes) |
| `pycharm/src/main/resources/webview/sidebar.css` | Removed hard-coded `height: 96px` from `.sprite-container` and `#sprite-canvas`; set `height: auto` on canvas to match VS Code layout so the stage scales proportionally with the panel width |

---

## v1.9.0 — previous

### Changes from v1.8.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.8.2` → `1.9.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.8.2` → `1.9.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.8.2` → `1.9.0` |
| `opencode-codotchi/package.json` | Version bumped `1.8.2` → `1.9.0` |
| `vscode/media/sprites.js` | Cat sprite redesigned: Tamagotchi-style generic house cat — pointy triangle ears, upward-curling tail (tip+arc on teen/adult/senior), whiskers (index 4, teen+), tabby stripes (index 3, teen+), 1px legs on baby, senior age spots (Rule 6) |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored from vscode/media/sprites.js |
| `sprites/cat.md` | New — cat sprite design documentation |
| `vscode/FEATURES.md` | Updated Tamagotchi-style redesign row to include v1.9.0 cat |

---

## v1.8.2 — previous

### Changes from v1.8.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.8.1` → `1.8.2` |
| `pycharm/build.gradle.kts` | Version bumped `1.8.1` → `1.8.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.8.1` → `1.8.2` |
| `pycharm/src/main/resources/webview/sprites.js` | Removed spurious `};` after `colorMap` object in `renderSpriteGrid` that was truncating the function and preventing all sprite pixels from being drawn (BUGFIX-091) |
| `pycharm/src/test/kotlin/com/codotchi/BrowserPanelHtmlTest.kt` | Added `renderSpriteGrid function body is not truncated by a spurious closing brace` regression test (BUGFIX-091) |
| `opencode-codotchi/package.json` | Version bumped `1.8.0` → `1.8.2` |
| `opencode-codotchi/README.md` | Updated zip filename references from `1.7.0` to `1.8.2` |
| `opencode-codotchi/opencode-codotchi-1.8.2.zip` | Rebuilt distributable zip for v1.8.2 |
| `vscode/vscode-codotchi-1.8.2.vsix` | Rebuilt VS Code artifact for v1.8.2 |
| `pycharm/build/distributions/pycharm-codotchi-1.8.2.zip` | Rebuilt PyCharm artifact for v1.8.2 |

---

## v1.8.1 — previous

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.8.0` → `1.8.1` |
| `pycharm/build.gradle.kts` | Version bumped `1.8.0` → `1.8.1`; JUnit 5 test dependency added; `copySourceForTest` and `test { useJUnitPlatform() }` tasks added |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.8.0` → `1.8.1` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt` | Removed premature `broadcastState()` call from `setBrowserPanel()` — it raced against JCEF page load and dropped the initial state dispatch silently (BUGFIX-090) |
| `pycharm/src/main/resources/webview/sidebar.js` | Dragon snack-consumed branch (line 801): changed from `window.__vscodeSendMessage(JSON.stringify(...))` to `vscode.postMessage(...)` for consistency (BUGFIX-090) |
| `pycharm/src/test/kotlin/com/codotchi/BrowserPanelHtmlTest.kt` | New test: asserts `spriteConstants.js` is inlined before `sprites.js` in the built HTML, and that no raw `<script src="...">` placeholders remain |
| `pycharm/src/test/kotlin/com/codotchi/PluginStateBroadcastTest.kt` | New test: static source-guard asserting `setBrowserPanel()` does not call `broadcastState()` directly |

---

## v1.8.0 — previous

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.7.0` → `1.8.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.7.0` → `1.8.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.7.0` → `1.8.0` |
| `vscode/media/sprites.js` | Dragon sprite fully redesigned as Chinese imperial dragon: serpentine coiling body (3–5 coils by stage), head faces right with deer-like snout, curved horns (accent/index 3), flowing mane (accent), subtle whiskers, gold flaming pearl (index 4) held from teen stage onward, flame tip tail; no legs — dragon floats above floor |
| `pycharm/src/main/resources/webview/sprites.js` | Mirror of `vscode/media/sprites.js` |
| `vscode/media/sprites.js` | Added colour index 4 (`#FFD700`) to `colorMap` in `renderSpriteGrid` for dragon's gold pearl |
| `pycharm/src/main/resources/webview/sprites.js` | Mirror of `vscode/media/sprites.js` |
| `vscode/media/sidebar.js` | Added `floatPhase` state variable; dragon movement branch in animation loop: hovers at ~12% of body height above floor with gentle sinusoidal bob (`floatPhase`), no gravity, no hop; leg frame always `-1` for dragon (no leg animation) |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirror of `vscode/media/sidebar.js` |

---

## v1.7.0 — previous

### Changes from v1.6.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.6.0` → `1.7.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.6.0` → `1.7.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.6.0` → `1.7.0` |
| `vscode/media/sprites.js` | Rooster sprite fully redesigned: side-profile capuchin-style bird facing left, serrated comb (colour 3), pointed beak + eye (colour 2), wattle (colour 3), curved tail fan arcing from rump (colour 2), simple stick legs with thin 2px feet; added `rooster` to `SIDE_FACING_UPRIGHT` flip logic |
| `pycharm/src/main/resources/webview/sprites.js` | Mirror of `vscode/media/sprites.js` |
| `sprites/rooster.md` | New file: full design spec, colour legend, approved ASCII sketches for all 5 rooster stages, renderer change notes |
| `SPRITES.md` | Updated rooster section with new side-profile sketches and description |
| `vscode/media/sprites.js` | Fixed monkey tail position: shifted tail root down +2 rows (baby), +3 rows (teen), +4 rows (adult/senior) so tail attaches at rump not mid-back (BUGFIX-089) |
| `pycharm/src/main/resources/webview/sprites.js` | Mirror of `vscode/media/sprites.js` |
| `BUGFIXES.md` | Added BUGFIX-089 — monkey tail position too high |

---

## v1.6.0 — previous

### Changes from v1.5.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.5.2` → `1.6.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.5.2` → `1.6.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.5.2` → `1.6.0` |
| `vscode/media/sprites.js` | Added `legFrame === -1` sentinel to `renderSpriteGrid` — both legs render flush/level (upright neutral stance) when `-1` is passed (BUGFIX-088) |
| `pycharm/src/main/resources/webview/sprites.js` | Mirror of `vscode/media/sprites.js` |
| `vscode/media/sprite_preview.html` | Fixed missing `quadrupedBellySagRows` argument in `renderSpriteGrid` call — quadrupeds now render correctly (BUGFIX-088); pass `legFrame = -1` when animation disabled so preview shows upright neutral stance; default scale changed from 6× to 1× |
| `pycharm/src/main/resources/webview/sprite_preview.html` | Mirror of `vscode/media/sprite_preview.html` |
| `vscode/media/sprites.js` | Monkey sprite fully redesigned: capuchin side profile facing left, colour-3 arms/hands/feet, long prehensile tail curl, colour-2 face patch with nostril, colour-5 fixed-yellow banana held by teen/adult/senior; added `SIDE_FACING_UPRIGHT` flip logic so monkey behaves like a quadruped; added colour index 5 (`#FFD700`) to `colorMap` |
| `pycharm/src/main/resources/webview/sprites.js` | Mirror of `vscode/media/sprites.js` |
| `sprites/monkey.md` | New file: full design spec, colour legend, approved ASCII sketches for all 5 monkey stages, renderer change notes |
| `SPRITES.md` | Updated monkey section with new capuchin sketches and description |
| `.opencode/skills/sprite-sketching/SKILL.md` | New skill: question-driven sprite design workflow — research, ask via question tool, sketch adult, confirm, derive other stages, save to `sprites/<animal>.md` |

---

## v1.5.2 — previous

### Changes from v1.5.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.5.1` → `1.5.2` |
| `pycharm/build.gradle.kts` | Version bumped `1.5.1` → `1.5.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.5.1` → `1.5.2` |
| `opencode-codotchi/package.json` | Version bumped `1.4.0` → `1.5.2` |
| `vscode/media/spriteConstants.js` | Added `quadrupedBellySagRows(weight)` returning 0/1/3 extra sag rows; added `spriteQuadBellySag` window export; updated `weightWidthMultiplier` JSDoc to clarify it applies only to upright/snake types |
| `pycharm/src/main/resources/webview/spriteConstants.js` | Mirror of `vscode/media/spriteConstants.js` |
| `vscode/media/sprites.js` | `renderSpriteGrid`: overweight quadrupeds (non-snake) no longer stretch wider; instead `quadrupedBellySagRows()` extra rows are drawn procedurally between body bottom and legs using a tapered silhouette of the last body row; leg rows shift down by `sagRows × cellH`; new `quadrupedBellySagRows` parameter added to function signature |
| `pycharm/src/main/resources/webview/sprites.js` | Mirror of `vscode/media/sprites.js` |
| `vscode/media/sidebar.js` | Added `quadrupedBellySagRows()` wrapper, `spriteUsesWidthStretch()` helper, and `effectiveBWidth()` helper; updated `resizeCanvas`, `getFloorY`, `animationLoop`, initial-position reset, `drawReaction`, `drawStatusIndicators`, `drawStaticPet` to use `effectiveBWidth` instead of `bSize * wwm` and to account for belly-sag height where needed |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirror of `vscode/media/sidebar.js` |

---

## v1.5.1 — previous

### Changes from v1.5.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.5.0` → `1.5.1` |
| `pycharm/build.gradle.kts` | Version bumped `1.5.0` → `1.5.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.5.0` → `1.5.1` |
| `vscode/media/spriteConstants.js` | Removed `STAGE_BODY_HEIGHT_MULTS` / `SPRITE_BODY_HEIGHT_MULTS`; added `UPRIGHT_TYPES` and `spriteHeightRatio(spriteType)` which returns `48/32` for uprights and `32/48` for quadrupeds/snake |
| `vscode/media/sprites.js` | `renderSpriteGrid`: replaced `bodyHeight = bodySize * heightMult` with `bodyHeight = bodyWidth * spriteHeightRatio(spriteType)` for square pixel cells matching ASCII sketch proportions |
| `vscode/media/sidebar.js` | Replaced all `STAGE_BODY_HEIGHT_MULTS` height lookups with `spriteHeightRatio(spriteType)` in `getFloorY`, animation loop, reaction draw, and static draw; added local `spriteHeightRatio()` wrapper |
| `vscode/media/sprite_preview.html` | Fixed broken references to removed `SPRITE_BODY_HEIGHT_MULTS`: `canvasSize()` now uses constant max ratio 1.5; `drawCell()` uses `spriteHeightRatio(animal)`; `renderSpriteGrid` call updated to new signature (BUGFIX-087) |
| `pycharm/src/main/resources/webview/spriteConstants.js` | Mirror of `vscode/media/spriteConstants.js` |
| `pycharm/src/main/resources/webview/sprite_preview.html` | Mirror of VS Code `sprite_preview.html` (BUGFIX-087 fix applied) |
| `pycharm/src/main/resources/webview/sprites.js` | Mirror of `vscode/media/sprites.js` |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirror of `vscode/media/sidebar.js` |
| `BUGFIXES.md` | Added BUGFIX-086 (sprite height squash) and BUGFIX-087 (sprite_preview broken after 086) |

---

## v1.5.0 — previous

### Changes from v1.4.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.4.0` → `1.5.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.4.0` → `1.5.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.4.0` → `1.5.0` |
| `vscode/media/spriteConstants.js` | New shared file: `SPRITE_COLOR_PALETTES`, `SPRITE_STAGE_SCALES`, `SPRITE_BODY_HEIGHT_MULTS`, `spriteGetPalette()`, `spriteWeightWidthMult()` extracted from `sidebar.js` |
| `pycharm/src/main/resources/webview/spriteConstants.js` | Mirror of `vscode/media/spriteConstants.js` |
| `vscode/media/sidebar.js` | Refactored: `COLOR_PALETTES`, `getPalette`, `STAGE_SCALES`, `STAGE_BODY_HEIGHT_MULTS`, `weightWidthMultiplier` now delegate to `window.SPRITE_*` / `window.spriteGetPalette` / `window.spriteWeightWidthMult` from `spriteConstants.js` |
| `vscode/media/sidebar.html` | Added `{{spriteConstantsUri}}` script tag before `sprites.js` |
| `vscode/src/sidebarProvider.ts` | Added `spriteConstantsUri` webview URI injection |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | Inlines `spriteConstants.js` before `sprites.js` |
| `vscode/media/sprite_preview.html` | Rewritten: now calls real `renderSpriteGrid()` for accurate output; added mood/color/weight/facing/animate controls; uses `{{spriteConstantsUri}}`, `{{spritesUri}}`, `{{spritesAdultUri}}` tokens |
| `pycharm/src/main/resources/webview/sprite_preview.html` | Mirror of VS Code `sprite_preview.html` with inline CSP and `<script src>` markers for PyCharm inlining |
| `vscode/src/spritePreviewPanel.ts` | New: `SpritePreviewPanel` class — opens `sprite_preview.html` in a `WebviewPanel`, dev-mode only; fixed to inject CSP nonce and replace relative src paths with webview URIs |
| `vscode/src/extension.ts` | Registered `codotchi.openSpritePreview` command (dev-mode gated) |
| `vscode/package.json` | Added `codotchi.openSpritePreview` command contribution |
| `pycharm/src/main/kotlin/com/codotchi/SpritePreviewBrowserPanel.kt` | New: JCEF panel for PyCharm sprite preview |
| `pycharm/src/main/kotlin/com/codotchi/OpenSpritePreviewAction.kt` | New: `AnAction` for Tools menu, dev-mode gated |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Registered `OpenSpritePreviewAction` under Tools menu |
| `SPRITES.md` | Updated preview instructions to point to in-IDE command |
| `BUGFIXES.md` | Added BUGFIX-083 (CSP nonce), BUGFIX-084 (pixelScale not applied), BUGFIX-085 (browser relative paths) |

---

## v1.4.0 — previous

### Changes from v1.3.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.3.1` → `1.4.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.3.1` → `1.4.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.3.1` → `1.4.0` |
| `opencode-codotchi/package.json` | Version bumped `1.3.1` → `1.4.0` |
| `vscode/media/sprites.js` | Tamagotchi-style redesign of 6 animals: rat, rabbit, cat, pig, sheep, dog |
| `pycharm/src/main/resources/webview/sprites.js` | Mirror of vscode/media/sprites.js sprite redesigns |
| `vscode/vscode-codotchi-1.4.0.vsix` | Rebuilt VS Code extension artifact |
| `pycharm/build/distributions/pycharm-codotchi-1.4.0.zip` | Rebuilt PyCharm plugin artifact |
| `opencode-codotchi/opencode-codotchi-1.4.0.zip` | Rebuilt OpenCode plugin artifact |
| `vscode/FEATURES.md` | Added Tamagotchi-style sprite redesign row with completed/remaining animals |
| `SPRITES.md` | Added redesign status tags to all 12 animal section headers |

---

## v1.3.1 — previous

### Changes from v1.3.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.3.0` → `1.3.1` |
| `pycharm/build.gradle.kts` | Version bumped `1.3.0` → `1.3.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.3.0` → `1.3.1` |
| `opencode-codotchi/package.json` | Version bumped `1.3.0` → `1.3.1` |
| `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt` | BUGFIX-082: stage height fallback corrected `160` → `240` to match VS Code proportions |

### Bug fixes

- **BUGFIX-082** — PyCharm stage height was shorter than VS Code; fallback default in `buildHtml()` was `160` instead of `240`

---

## v1.3.0 — previous

### Changes from v1.2.2

| File | What changed |
|------|-------------|
| All extension files | Full rename `gotchi` → `codotchi` across VS Code, PyCharm, and OpenCode extensions |
| `vscode/package.json` | Version bumped `1.2.2` → `1.3.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.2.2` → `1.3.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.2.2` → `1.3.0` |
| `opencode-codotchi/package.json` | Version bumped `1.2.2` → `1.3.0` |

---

## v1.2.2 — previous

### Changes from v1.2.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.2.1` → `1.2.2` |
| `pycharm/build.gradle.kts` | Version bumped `1.2.1` → `1.2.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.2.1` → `1.2.2` |
| `opencode-codotchi/package.json` | Version bumped `1.2.1` → `1.2.2` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiBrowserPanel.kt` | BUGFIX-080: `buildHtml()` now loads and inlines `sprites.js` from classpath as a `<script>` block before the sidebar script, matching how `sidebar.js` is already inlined |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | BUGFIX-081: added `ZODIAC_ANIMALS` list and `randomSpriteType()` helper; `createPet()` now calls `randomSpriteType()` instead of hardcoding `"classic"` |
| `vscode/archive/vsix/vscode-gotchi-1.2.1.vsix` | Archived old vsix before rebuild |
| `pycharm/archive/pycharm-gotchi-1.2.1.zip` | Archived old zip before rebuild |
| `vscode/vscode-gotchi-1.2.2.vsix` | Rebuilt distributable vsix for v1.2.2 |
| `pycharm/build/distributions/pycharm-gotchi-1.2.2.zip` | Rebuilt distributable zip for v1.2.2 |
| `opencode-codotchi/opencode-codotchi-1.2.2.zip` | Rebuilt distributable zip for v1.2.2 |

### Bug fixes

- **BUGFIX-080** — PyCharm sprites never rendered; `sprites.js` was not loaded into the JCEF webview
- **BUGFIX-081** — PyCharm new pets always assigned `spriteType = "classic"`; animal name never shown in info line

---

## v1.2.1 — previous

### Changes from v1.2.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.2.0` → `1.2.1` |
| `pycharm/build.gradle.kts` | Version bumped `1.2.0` → `1.2.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.2.0` → `1.2.1` |
| `opencode-codotchi/package.json` | Version bumped `1.2.0` → `1.2.1` |
| `pycharm/src/main/kotlin/com/gotchi/engine/PetState.kt` | BUGFIX-076: added `spriteType` field so PyCharm correctly stores and renders the zodiac animal |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | BUGFIX-076: `createPet()` now initialises `spriteType = "classic"` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPersistence.kt` | BUGFIX-076: `spriteType` included in DTO, `sanitise()`, and `toRaw()`; BUGFIX-077: weight fallback default changed `5` → `40`; state file path changed to `pycharm/state.json` |
| `vscode/src/persistence.ts` | BUGFIX-078: state file path changed to `vscode/state.json`; BUGFIX-077: weight fallback default changed `5` → `40` |
| `vscode/src/gameEngine.ts` | BUGFIX-077: weight fallback default changed `5` → `40` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiConfigurable.kt` | BUGFIX-078: `petStageHeight` spinner initial value corrected to `240` |
| `vscode/package.json` | BUGFIX-079: `petSize` `enumDescriptions` corrected to accurately describe pixel-grid size per option |
| `opencode-codotchi/src/index.ts` | Dual-pet state: reads `vscode/state.json` and `pycharm/state.json` independently; `getActivePets()` returns all live pets; display and actions apply to all active pets |
| `vscode/archive/vsix/vscode-gotchi-1.2.0.vsix` | Archived old vsix before rebuild |
| `pycharm/archive/pycharm-gotchi-1.2.0.zip` | Archived old zip before rebuild |
| `vscode/vscode-gotchi-1.2.1.vsix` | Rebuilt distributable vsix for v1.2.1 |
| `pycharm/build/distributions/pycharm-gotchi-1.2.1.zip` | Rebuilt distributable zip for v1.2.1 |
| `opencode-codotchi/opencode-codotchi-1.2.1.zip` | Rebuilt distributable zip for v1.2.1 |

### Bug fixes

- **BUGFIX-076** — PyCharm `PetState` missing `spriteType`; zodiac animal badge renders incorrectly
- **BUGFIX-077** — Weight fallback default `5` causes underweight pet on first load (correct default is `40`)
- **BUGFIX-078** — PyCharm `petStageHeight` spinner shows `160` instead of stored default `240`
- **BUGFIX-079** — `petSize` `enumDescriptions` describe wrong pixel dimensions for each size option

### Features

- **Separate VS Code / PyCharm state files** — each IDE now writes to its own state file (`vscode/state.json` and `pycharm/state.json`), eliminating cross-IDE state collisions
- **OpenCode dual-pet display** — the OpenCode plugin reads both state files independently and shows both pets when both IDEs are active

---

## v1.2.0 — previous

### Changes from v1.1.4

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.1.4` → `1.2.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.1.4` → `1.2.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.1.4` → `1.2.0` |
| `opencode-codotchi/package.json` | Version bumped `1.1.4` → `1.2.0` |
| `vscode/media/sprites.js` | Classic sprite restored to v1.0.1 retro blob design (12×16 rows padded to 32×48); all 5 stages now have legs (rows 37–47) |
| `pycharm/src/main/resources/webview/sprites.js` | Same classic sprite restoration mirrored from VS Code |

### Features

- **Classic sprite restored** — The classic Codotchi is now the original v1.0.1 retro pixel-blob, with its compact round body, dot eyes, and smile, faithfully re-expressed in the current 32×48 upright grid. All five life stages (baby through senior) have proper legs.

---

## v1.1.4 — previous

### Changes from v1.1.3

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.1.3` → `1.1.4` |
| `pycharm/build.gradle.kts` | Version bumped `1.1.3` → `1.1.4` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.1.3` → `1.1.4` |
| `opencode-codotchi/package.json` | Version bumped `1.1.3` → `1.1.4` |
| `vscode/media/sidebar.js` | BUGFIX-070: `STAGE_BODY_HEIGHT_MULTS.egg` changed from `1.30` → `0.75`; BUGFIX-075: `STAGE_SCALES.egg` changed `0.65`→`0.325`, `STAGE_BODY_HEIGHT_MULTS.egg` changed `0.75`→`1.3` |
| `pycharm/src/main/resources/webview/sidebar.js` | BUGFIX-070, BUGFIX-075: same egg scale fixes mirrored from VS Code |
| `vscode/media/sprite_preview.html` | BUGFIX-071: added procedural egg oval path in `drawSprite()`; BUGFIX-075: egg radii halved (`rx: 0.35→0.175`, `ry: 0.40→0.20`) |
| `vscode/media/sprites.js` | BUGFIX-072: widened quadruped baby/child legs to 3 cols; horse baby/child bespoke fixes; BUGFIX-074: added leg rows 37–47 to monkey/rooster/dragon baby and child; BUGFIX-075: `bodyWidth = bodySize` override in egg draw block to ignore weight |
| `pycharm/src/main/resources/webview/sprites.js` | BUGFIX-072, BUGFIX-074, BUGFIX-075: same fixes mirrored from VS Code |
| `opencode-codotchi/src/asciiArt.ts` | BUGFIX-073: shifted default baby head row right by 1 space to align face center with body center; realigned all sprite-type baby head overrides to face center at col 7 |
| `.opencode/plugins/asciiArt.ts` | BUGFIX-073: same ASCII alignment fixes mirrored from opencode-codotchi |

### Bug fixes

- **BUGFIX-070** - Egg sprite renders too large in the game sidebar
- **BUGFIX-071** - Egg sprite shows `?` in sprite_preview.html instead of the egg shape
- **BUGFIX-072** - All quadruped baby/child stages have visually invisible 2-column-wide legs
- **BUGFIX-073** - OpenCode ASCII art baby head is misaligned left of the body
- **BUGFIX-074** - Biped (monkey, rooster, dragon) baby and child stages have no legs
- **BUGFIX-075** - Egg sprite renders as landscape oval; too large; weight-width applied incorrectly

---

## v1.1.3 — previous

### Changes from v1.1.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.1.2` → `1.1.3` |
| `pycharm/build.gradle.kts` | Version bumped `1.1.2` → `1.1.3` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.1.2` → `1.1.3` |
| `opencode-codotchi/package.json` | Version bumped `1.1.2` → `1.1.3` |
| `vscode/media/sidebar.js` | BUGFIX-066: added stage-change reset block so `petX`/`petY` are cleared on evolution; BUGFIX-067: fixed three reaction `fillRect` heights (`bHeight + legH` → `bHeight`) |
| `vscode/media/sprites.js` | BUGFIX-068: inverted quadruped/snake flip direction (`!facingLeft`); BUGFIX-069: regenerated all five snake stage sprites anchored at row 31 |
| `scripts/gen_sprites.js` | BUGFIX-069: rewrote `snakeGrid()` to anchor bottom segment at row 31 |
| `vscode/src/sidebarProvider.ts` | Bug 4: `petStageHeight` changed from `160` → `240` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiSettings.kt` | Bug 4: `petStageHeight` default changed from `160` → `240` |
| `pycharm/src/main/resources/webview/sidebar.js` | Synced verbatim from VS Code (BUGFIX-066, BUGFIX-067) |
| `pycharm/src/main/resources/webview/sprites.js` | Synced verbatim from VS Code (BUGFIX-068, BUGFIX-069) |
| `BUGFIXES.md` | Added BUGFIX-066, BUGFIX-067, BUGFIX-068, BUGFIX-069 |

### Bug fixes

- **BUGFIX-066** — Evolution causes black screen (petY not reset on stage change)
- **BUGFIX-067** — Evolution black screen caused by undefined `legH` in reaction fillRects
- **BUGFIX-068** — All quadruped and snake pets walk backwards (facing wrong direction)
- **BUGFIX-069** — Snake floats above the floor (body occupies rows 3–19, leaving blank rows 20–31)

### Updated constants

```
petStageHeight: Int = 240   // was 160 — stage canvas is now 1.5× taller
```

---

## v1.1.2 — previous

### Changes from v1.1.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.1.1` → `1.1.2` |
| `pycharm/build.gradle.kts` | Version bumped `1.1.1` → `1.1.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.1.1` → `1.1.2` |
| `opencode-codotchi/package.json` | Version bumped `1.1.1` → `1.1.2` |
| `vscode/media/sidebar.js` | BUGFIX-065: removed `legH` subtraction from `floorY` calculation in `getFloorY`, `animationLoop`, and `feetY` — sprites now sit on the stage floor instead of floating above it |
| `pycharm/src/main/resources/webview/sidebar.js` | Synced verbatim from VS Code (BUGFIX-065) |

### Bug fixes

- **BUGFIX-065** — All sprites float above the stage floor by a `legH`-sized gap

---

## v1.1.1 — previous

### Changes from v1.1.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.1.0` → `1.1.1` |
| `pycharm/build.gradle.kts` | Version bumped `1.1.0` → `1.1.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.1.0` → `1.1.1` |
| `opencode-codotchi/package.json` | Version bumped `1.1.0` → `1.1.1` |
| `vscode/media/sprites.js` | BUGFIX-061: added `gridBottomAlign` offset so sprite art bottom-aligns to bounding box floor; BUGFIX-063: flip pivot changed from right edge to horizontal centre (`x + bodyWidth/2`) |
| `vscode/media/sidebar.js` | BUGFIX-062: `STAGE_SCALES.egg` changed from `0.35` to `0.65` to match baby size; residual `24 *` on line 955 changed to `BASE_SIZE *` |
| `pycharm/src/main/resources/webview/sidebar.js` | BUGFIX-064: synced verbatim from VS Code — adds `BASE_SIZE = 96`, BUGFIX-016 `showScreen` order, and all v1.1.1 fixes |
| `pycharm/src/main/resources/webview/sprites.js` | BUGFIX-064: synced verbatim from VS Code — adds bottom-align and flip-pivot fixes |
| `BUGFIXES.md` | Added BUGFIX-061, BUGFIX-062, BUGFIX-063, BUGFIX-064 |
| `SPRITES.md` | Added note on how to open `sprite_preview.html` in a browser |

### Bug fixes

- **BUGFIX-061** — Sprite floats in the middle of the stage instead of standing on the floor
- **BUGFIX-062** — Egg sprite wrong size relative to baby stage
- **BUGFIX-063** — Pet snaps/jumps horizontally when changing direction
- **BUGFIX-064** — PyCharm webview out of sync with VS Code (stale `24` constant, missing BUGFIX-016 and all v1.1.x fixes)

---

## v1.1.0 — previous

### Changes from v1.0.3

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.0.3` → `1.1.0` |
| `pycharm/build.gradle.kts` | Version bumped `1.0.3` → `1.1.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.0.3` → `1.1.0` |
| `opencode-codotchi/package.json` | Version bumped `1.0.3` → `1.1.0` |
| `vscode/media/sidebar.js` | BUGFIX-058: moved `showScreen("game")` before message listener to prevent bootstrap state being dropped; BUGFIX-059/060: introduced `BASE_SIZE = 96` constant, replaced all six `24 *` occurrences with `BASE_SIZE *` in `resizeCanvas`, `getFloorY`, `animationLoop`, `drawBodyWithReaction`, `drawStatusIndicators`, `drawStaticPet` — fixes sprite sizing, floor position, boundary clamping, reaction pivots, and direction-flip jump |
| `vscode/media/sidebar.css` | Removed hard-coded `height: 96px` from `.sprite-container` and `#sprite-canvas`; replaced with `height: auto` so canvas pixel buffer and CSS display size always match |
| `vscode/src/sidebarProvider.ts` | `petStageHeight` hardcoded to 160 (no longer reads from settings); removed `gotchi.petStageHeight` from config-change listener |
| `vscode/package.json` | Removed `gotchi.petStageHeight` setting block |
| `vscode/media/sprites_adult.js` | New offline working file — adult sprite string arrays for all 14 animals, with grid format documentation; not wired into extension |
| `vscode/media/sprite_preview.html` | New browser-based sprite viewer — renders all animals × stages with live colour pickers, scale slider, stage filter tabs, per-sprite and save-all PNG export; loads both `sprites.js` and `sprites_adult.js` |
| `BUGFIXES.md` | Added BUGFIX-058, BUGFIX-059, BUGFIX-060 |
| `VERSIONS.md` | Added v1.1.0 section |

### Bug fixes

- **BUGFIX-058** — Pet not visible after extension load/restart; bootstrap state dropped in `showScreen` race window
- **BUGFIX-059** — Sprites wrong size / clipped / positioned off-canvas; `BASE_SIZE` mismatch (24 vs 96) between `sidebar.js` and `sprites.js`, plus canvas CSS height hard-coded to 96px
- **BUGFIX-060** — Pet jumps position on direction change; flip axis used wrong `bodyWidth` (resolved by BUGFIX-059)

---

## v1.0.3 — previous

### Changes from v1.0.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.0.2` → `1.0.3` |
| `pycharm/build.gradle.kts` | Version bumped `1.0.2` → `1.0.3` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.0.2` → `1.0.3` |
| `opencode-codotchi/package.json` | Version bumped `1.0.2` → `1.0.3` |
| `vscode/media/sprites.js` | Full rewrite — new grid system (32×48 upright, 48×32 quad/snake); all 14 animals × 5 stages redrawn; BUGFIX-052 through BUGFIX-057 applied; `DEFS_LG`/`SPRITES_LG` removed; single `DEFS` at new larger sizes; `UPRIGHT_TYPES` set used to select cols/rows/legRowStart per animal; `colorMap` simplified to indices 1/2/3 |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored sprites.js rewrite from vscode |
| `vscode/media/sidebar.js` | `STAGE_SCALES` bumped (baby=0.65…adult=1.00); `STAGE_BODY_HEIGHT_MULTS` unified to 0.67 for all stages; `weightWidthMultiplier` thresholds updated (heavy>80=1.50, overweight>50=1.30, underweight<17=0.80) |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored sidebar.js changes from vscode |
| `SPRITES.md` | Rewritten — full visual block-character sprite designs for all 14 animals × 5 stages at new grid dimensions |
| `BUGFIXES.md` | Added BUGFIX-052 through BUGFIX-057 |
| `VERSIONS.md` | Added v1.0.3 section |

### Bug fixes

- **BUGFIX-052** — `legRowStart` wrong for both upright and quadruped types; now derived per type (quad=25, upright=37)
- **BUGFIX-053** — `accent` colour hardcoded to `palette.secondary`; fixed to `darkenHex(primary, 0.70)`
- **BUGFIX-054** — Baby sprites too small; fixed by redesigning all grids at larger 32×48 / 48×32 dimensions
- **BUGFIX-055** — `BASE_SIZE = 24` too small; replaced with local `baseSize = 96` inside renderer
- **BUGFIX-056** — `STAGE_SCALES` too small across all stages; new values: baby=0.65, child=0.75, teen=0.85, adult=1.00, senior=1.00
- **BUGFIX-057** — `STAGE_BODY_HEIGHT_MULTS` wrong for landscape quadrupeds; unified to 0.67 for all stages

---

## v1.0.2 — previous

### Changes from v1.0.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.0.1` → `1.0.2` |
| `pycharm/build.gradle.kts` | Version bumped `1.0.1` → `1.0.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.0.1` → `1.0.2` |
| `opencode-codotchi/package.json` | Version bumped `1.0.1` → `1.0.2` |
| `vscode/media/sprites.js` | Full sprite redesign — all 14 zodiac animals redrawn with correct anatomy (horizontal quadrupeds, 4 legs, tails, large 24×32 grids for all types) |
| `pycharm/src/main/resources/webview/sprites.js` | Mirrored sprites.js redesign |
| `SPRITES.md` | Regenerated — full design guide for all 14 sprite types at both resolutions |
| `vscode/archive/vsix/vscode-gotchi-1.0.1.vsix` | Archived old vsix before rebuild |
| `pycharm/archive/pycharm-gotchi-1.0.1.zip` | Archived old zip before rebuild |
| `vscode/vscode-gotchi-1.0.2.vsix` | Rebuilt distributable vsix for v1.0.2 |
| `pycharm/build/distributions/pycharm-gotchi-1.0.2.zip` | Rebuilt distributable zip for v1.0.2 |
| `opencode-codotchi/opencode-codotchi-1.0.2.zip` | Rebuilt distributable zip for v1.0.2 |

---

## v1.0.1 — previous

### Changes from v1.0.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `1.0.0` → `1.0.1` |
| `pycharm/build.gradle.kts` | Version bumped `1.0.0` → `1.0.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `1.0.0` → `1.0.1` |
| `opencode-codotchi/package.json` | Version bumped `1.0.0` → `1.0.1` |
| `vscode/media/sidebar.js` | Info line now shows zodiac animal name between stage and type |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored sidebar.js info line change |
| `vscode/src/statusBar.ts` | Tooltip now includes `Sprite: <name>` when spriteType is not classic |
| `opencode-codotchi/src/asciiArt.ts` | `buildStatusBlock()` now shows `Sprite` row when spriteType is not classic |
| `.opencode/plugins/asciiArt.ts` | Mirrored asciiArt.ts changes |
| `VERSIONS.md` | Added v1.0.1 section |
| `vscode/archive/vsix/vscode-gotchi-1.0.0.vsix` | Archived old vsix before rebuild |
| `vscode/vscode-gotchi-1.0.1.vsix` | Rebuilt distributable vsix for v1.0.1 |
| `pycharm/build/distributions/pycharm-gotchi-1.0.1.zip` | Rebuilt distributable zip for v1.0.1 |
| `opencode-codotchi/opencode-codotchi-1.0.1.zip` | Rebuilt distributable zip for v1.0.1 |

---

## v1.0.0 — previous

### Changes from v0.11.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.11.2` `1.0.0` |
| `pycharm/build.gradle.kts` | Version bumped `0.11.2` `1.0.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.11.2` `1.0.0` |
| `opencode-codotchi/package.json` | Version bumped `0.11.2` `1.0.0` |
| `vscode/src/gameEngine.ts` | Added `spriteType` field, `ZODIAC_ANIMALS`, `SpriteType` type, `randomSpriteType()` |
| `opencode-codotchi/src/gameEngine.ts` | Mirrored gameEngine.ts changes |
| `.opencode/plugins/gameEngine.ts` | Mirrored gameEngine.ts changes |
| `vscode/media/sprites.js` | New: 14 zodiac pixel-art grids + `renderSpriteGrid()` |
| `pycharm/src/main/resources/webview/sprites.js` | Copied from vscode/media/sprites.js |
| `vscode/media/sidebar.html` | Added sprites.js script tag |
| `pycharm/src/main/resources/webview/sidebar.html` | Added sprites.js script tag |
| `vscode/src/sidebarProvider.ts` | spritesUri points to sprites.js file |
| `vscode/media/sidebar.js` | `drawBody()` delegates to `window.renderSpriteGrid()` |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored sidebar.js changes |
| `opencode-codotchi/src/asciiArt.ts` | Added `SPRITE_HEAD` table; `getArt()`/`buildSpeechBubble()`/`buildStatusBlock()` accept `spriteType` |
| `.opencode/plugins/asciiArt.ts` | Mirrored asciiArt.ts changes |
| `opencode-codotchi/src/index.ts` | All `buildSpeechBubble()` callers pass `petState.spriteType` |
| `.opencode/plugins/gotchi.ts` | Mirrored index.ts changes |
| `vscode/FEATURES.md` | Zodiac sprite rows marked `[x]` |
| `README.md` | Version references updated to `1.0.0` |
| `vscode/README.md` | Version references updated to `1.0.0` |
| `pycharm/README.md` | Version references updated to `1.0.0` |
| `opencode-codotchi/README.md` | Version references updated to `1.0.0` |
| `VERSIONS.md` | Added v1.0.0 section |
| `vscode/archive/vsix/vscode-gotchi-0.11.2.vsix` | Archived old vsix before rebuild |
| `vscode/vscode-gotchi-1.0.0.vsix` | Rebuilt distributable vsix for v1.0.0 |
| `pycharm/build/distributions/pycharm-gotchi-1.0.0.zip` | Rebuilt distributable zip for v1.0.0 |
| `opencode-codotchi/opencode-codotchi-1.0.0.zip` | Rebuilt distributable zip for v1.0.0 |
| `DEV_NOTES.md` | Updated Character Designs and Sprite Rendering Notes sections to reflect renderSpriteGrid / spriteType system |
| `vscode/FEATURES.md` | Removed stale "Sprites not yet drawn" note from Evolution table |

---

## v0.11.2 — previous

### Changes from v0.11.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.11.1` → `0.11.2` |
| `pycharm/build.gradle.kts` | Version bumped `0.11.1` → `0.11.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.11.1` → `0.11.2` |
| `opencode-codotchi/package.json` | Version bumped `0.11.1` → `0.11.2` |
| `.opencode/commands/codotchi.md` | Renamed `/codotchi on` → `/codotchi show` and `/codotchi off` → `/codotchi hide`; blank/`status` maps to `action: on`; fixed double-output bug by instructing LLM not to wrap tool output in code fences |
| `opencode-codotchi/commands/codotchi.md` | Mirrored changes from `.opencode/commands/codotchi.md` |
| `DEV_NOTES.md` | Updated command response table and unknown-action fallback to reflect `show`/`hide` rename |
| `vscode/FEATURES.md` | Updated slash command feature rows to use `show`/`hide` instead of `on`/`off` |
| `README.md` | Version references updated to `0.11.2`; added `/codotchi show` / `hide` to command list |
| `vscode/README.md` | Version references updated to `0.11.2` |
| `pycharm/README.md` | Version references updated to `0.11.2` |
| `opencode-codotchi/README.md` | Version references updated to `0.11.2`; added `/codotchi show` / `hide` to usage block |
| `BUGFIXES.md` | Added BUGFIX-051 (double output bug) |
| `VERSIONS.md` | Added v0.11.2 section |

### Bug fixes

**BUGFIX-051 — `/codotchi show` output appeared twice in chat** — the slash command prompt now explicitly instructs the LLM to output tool results as plain text with no code fences, preventing the ASCII art sprite from being echoed a second time.

---

## v0.11.1 — previous

### Changes from v0.11.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.11.0` → `0.11.1` |
| `pycharm/build.gradle.kts` | Version bumped `0.11.0` → `0.11.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.11.0` → `0.11.1` |
| `opencode-codotchi/package.json` | Version bumped `0.11.0` → `0.11.1` |
| `.opencode/plugins/gotchi.ts` | Added `fs.watch` live-sync watcher on `state.json`; reloads in-memory `petState` when VS Code / PyCharm saves a newer state (BUGFIX-049) |
| `opencode-codotchi/src/index.ts` | Mirrored BUGFIX-049 fix from `.opencode/plugins/gotchi.ts` |
| `vscode/src/extension.ts` | Removed `saveState()` call from `reloadAndRefreshUI()` to prevent `localTimestamp` drift that broke multi-window sync after the first reload cycle (BUGFIX-050) |
| `opencode-codotchi/opencode-codotchi-0.11.1.zip` | Rebuilt distributable zip for v0.11.1 |
| `BUGFIXES.md` | Added BUGFIX-049 and BUGFIX-050 |
| `README.md` | Version references updated to `0.11.1` |
| `vscode/README.md` | Version references updated to `0.11.1` |
| `pycharm/README.md` | Version references updated to `0.11.1` |
| `opencode-codotchi/README.md` | Version references updated to `0.11.1` |
| `VERSIONS.md` | Added v0.11.1 section |
| `.opencode/commands/codotchi.md` | Renamed `/codotchi on` → `/codotchi show` and `/codotchi off` → `/codotchi hide`; blank/`status` now maps to `action: on`; fixed double-output bug by instructing LLM not to wrap tool output in code fences |
| `opencode-codotchi/commands/codotchi.md` | Mirrored changes from `.opencode/commands/codotchi.md` |
| `DEV_NOTES.md` | Updated command response table and unknown-action fallback to reflect `show`/`hide` rename |
| `vscode/FEATURES.md` | Updated slash command feature rows to use `show`/`hide` instead of `on`/`off` |
| `README.md` | Added `/codotchi show` / `hide` to command list |
| `opencode-codotchi/README.md` | Added `/codotchi show` / `hide` to command list |
| `BUGFIXES.md` | Added BUGFIX-051 (double output bug) |

### Bug fixes

**BUGFIX-049 — OpenCode plugin never syncs stats from VS Code while running** — the plugin now registers an `fs.watch` listener on `state.json` at startup. When VS Code saves new state, the plugin reloads it within 150 ms (debounced). A `shared.savedAt <= lastSavedAt` guard prevents the plugin from overwriting state it wrote itself.

**BUGFIX-050 — VS Code multi-window sync breaks after first reload** — `reloadAndRefreshUI()` no longer calls `saveState()`. An unfocused window was resetting its `TIMESTAMP_KEY` to `Date.now()` on every reload, causing `shared.savedAt < localTimestamp` on the next `fs.watch` event and silently falling back to the stale local copy. The active (focused) ticker is now the sole writer.

---

## v0.11.0 — previous

### Changes from v0.10.6

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.10.6` → `0.11.0` |
| `pycharm/build.gradle.kts` | Version bumped `0.10.6` → `0.11.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.10.6` → `0.11.0` |
| `opencode-codotchi/package.json` | Version bumped `0.10.6` → `0.11.0` |
| `.opencode/plugins/asciiArt.ts` | Rewrote all mood phrases and activity suffix phrases to terse, humanised voice; added `pickRandom<T>()` helper; added `TODO_COMPLETE_PHRASES` and `SESSION_DIFF_PHRASES` exported phrase pools |
| `opencode-codotchi/src/asciiArt.ts` | Mirrored from `.opencode/plugins/asciiArt.ts` (same changes) |
| `.opencode/plugins/gotchi.ts` | Rewrote startup greeting and `server.connected` greeting to new voice; added `prevTodos`, `pendingDiffSinceIdle` state vars; imported `pickRandom`, `TODO_COMPLETE_PHRASES`, `SESSION_DIFF_PHRASES`; added `todo.updated`, `session.diff`, `vcs.branch.updated` event handlers; extended `session.idle` to fire deferred diff notification (Option B) |
| `opencode-codotchi/src/index.ts` | Mirrored from `.opencode/plugins/gotchi.ts` (same changes) |
| `opencode-codotchi/opencode-codotchi-0.11.0.zip` | Rebuilt distributable zip for v0.11.0 |
| `README.md` | Version references updated to `0.11.0` |
| `vscode/README.md` | Version references updated to `0.11.0` |
| `pycharm/README.md` | Version references updated to `0.11.0` |
| `opencode-codotchi/README.md` | Version references updated to `0.11.0` |
| `DEV_NOTES.md` | Updated Pet Phrases Reference to reflect new humanised voice and new event hook phrases |
| `VERSIONS.md` | Added v0.11.0 section |

### Features added

**Humanised pet phrases** — all OpenCode plugin speech rewritten with a terse,
confident, first-person voice (no exclamation marks on neutral/positive states;
short declarative sentences). Mood phrases, activity suffixes, startup greeting,
and `server.connected` greeting are all updated.

**`todo.updated` event hook** — the plugin now tracks todo status transitions:
- `pending → completed`: applies `applyCodeActivity()` (+5 happiness, +2 discipline)
  and queues a celebratory phrase from `TODO_COMPLETE_PHRASES`.
- `pending → in_progress`: queues `"On it: {content}."`.
- `* → cancelled`: queues `"Fair enough — {content} dropped."`.

**`session.diff` event hook (Option B deferred)** — when a `session.diff` event
arrives with at least one changed file, a `pendingDiffSinceIdle` flag is set.
On the next `session.idle`, if the flag is set, a phrase from `SESSION_DIFF_PHRASES`
is queued and the flag is cleared. This prevents mid-burst spam.

**`vcs.branch.updated` event hook** — when the active branch changes, the plugin
queues `"Switched to {branch}. New mission?"`.

---

## v0.10.6 — previous

### Changes from v0.10.5

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.10.5` → `0.10.6` |
| `pycharm/build.gradle.kts` | Version bumped `0.10.5` → `0.10.6` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.10.5` → `0.10.6` |
| `opencode-codotchi/package.json` | Version bumped `0.10.5` → `0.10.6` |
| `vscode/src/persistence.ts` | Exported `getSharedStatePath()` so `extension.ts` can locate the shared file for the watcher (BUGFIX-048) |
| `vscode/src/extension.ts` | Added `fs.watch` on `state.json` with 150 ms debounce; unfocused windows now reload immediately when another window or IDE saves; added `sidebar.resetMealCycle()` call in `reloadAndRefreshUI()` (BUGFIX-048) |
| `vscode/src/sidebarProvider.ts` | Added `resetMealCycle()` public method to allow cross-window meal counter sync (BUGFIX-048) |
| `opencode-codotchi/opencode-codotchi-0.10.6.zip` | Rebuilt distributable zip for v0.10.6 |
| `BUGFIXES.md` | Added BUGFIX-048 |
| `VERSIONS.md` | Added v0.10.6 section |

### Bug fixes

**BUGFIX-048 — Multiple VS Code windows show stale / diverged pet state** — an
`fs.watch` listener on `state.json` now wakes unfocused windows immediately
when any window or IDE saves new state. `mealsGivenThisCycle` is also reset on
every cross-window reload so the meal cap cannot be bypassed by switching
windows between feeds.

---

## v0.10.5 — previous

### Changes from v0.10.4

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.10.4` → `0.10.5` |
| `pycharm/build.gradle.kts` | Version bumped `0.10.4` → `0.10.5` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.10.4` → `0.10.5` |
| `opencode-codotchi/package.json` | Version bumped `0.10.4` → `0.10.5` |
| `.opencode/plugins/gotchi.ts` | Strip ANSI codes from `output.output` in `tool.execute.after` hook (BUGFIX-047) |
| `opencode-codotchi/src/index.ts` | Mirrored BUGFIX-047 fix from `.opencode/plugins/gotchi.ts` |
| `opencode-codotchi/opencode-codotchi-0.10.5.zip` | Rebuilt distributable zip for v0.10.5 |
| `BUGFIXES.md` | Added BUGFIX-047 |
| `VERSIONS.md` | Added v0.10.5 section |

### Bug fixes

**BUGFIX-047 — Raw ANSI escape codes in tool details panel** — the
`tool.execute.after` hook now calls `stripAnsi()` on `lastToolOutput` before
assigning to `output.output`, so the panel displays clean plain text instead
of raw bracket sequences like `[33m` and `[0m`.

---

## v0.10.4 — previous

### Changes from v0.10.3

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.10.3` → `0.10.4` |
| `pycharm/build.gradle.kts` | Version bumped `0.10.3` → `0.10.4` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.10.3` → `0.10.4` |
| `opencode-codotchi/package.json` | Version bumped `0.10.3` → `0.10.4` |
| `.opencode/plugins/asciiArt.ts` | Added `stripAnsi()` — strips ANSI escape codes from a string for markdown-safe output |
| `opencode-codotchi/src/asciiArt.ts` | Mirrored from `.opencode/plugins/asciiArt.ts` (same changes) |
| `.opencode/plugins/gotchi.ts` | Added `suppressNextTextArt` flag; re-added `experimental.text.complete` hook (plain-ASCII, appended, suppressed after tool calls); added `stripAnsi` to imports |
| `opencode-codotchi/src/index.ts` | Mirrored from `.opencode/plugins/gotchi.ts` (same changes) |
| `opencode-codotchi/opencode-codotchi-0.10.4.zip` | Rebuilt distributable zip for v0.10.4 |
| `.opencode/plugins/gotchi.ts` | Fixed `bubbleLines.join()` crash — `buildSpeechBubble` returns a string; removed invalid `.join("\n")` call (BUGFIX-046) |
| `opencode-codotchi/src/index.ts` | Mirrored BUGFIX-046 fix from `.opencode/plugins/gotchi.ts` |
| `opencode-codotchi/tests/unit/asciiArt.test.ts` | New: 33 unit tests for `buildSpeechBubble`, `stripAnsi`, `buildStatusBlock`, `buildContextualSpeech` — including return-type regression test for BUGFIX-046 |
| `opencode-codotchi/tsconfig.test.json` | New: test tsconfig for `opencode-codotchi` (commonjs, compiles to `out-test/`) |
| `opencode-codotchi/package.json` | Added `test` script (`tsc -p tsconfig.test.json && node --test ...`) |
| `BUGFIXES.md` | Added BUGFIX-046 |
| `VERSIONS.md` | Updated v0.10.4 section |

### Features added

**Sprite after every LLM text response** — when terminal display is enabled
(`/codotchi on`), a plain-ASCII speech bubble and sprite are appended (in a
fenced code block) to every AI text response. Plain ASCII is used because
`output.text` is rendered as markdown — ANSI colour codes would appear as raw
escape sequences. The `suppressNextTextArt` flag prevents a double-sprite when
the user explicitly calls a `/codotchi` action: the tool output already shows
the full coloured sprite, so the text response immediately following is
suppressed.

---

## v0.10.3 — previous

### Changes from v0.10.2

| File | What changed |
|------|-------------|
| `opencode-codotchi/package.json` | Version bumped `0.10.2` → `0.10.3` |
| `.opencode/plugins/gotchi.ts` | Added `terminalEnabled` persistence across restarts; added session coding activity tracking (`sessionFilesEdited`, `sessionStartMs`); added `artHeader()` showing ASCII art + contextual speech bubble in every tool response; added `buildContextualSpeech` call combining pet mood and coding stats |
| `opencode-codotchi/src/index.ts` | Mirrored from `.opencode/plugins/gotchi.ts` (same changes) |
| `.opencode/plugins/asciiArt.ts` | Added `buildContextualSpeech()` helper combining pet mood + session coding activity; redesigned ASCII sprites for all 6 stages (distinct silhouettes) |
| `opencode-codotchi/src/asciiArt.ts` | Mirrored from `.opencode/plugins/asciiArt.ts` (same changes) |
| `.opencode/commands/codotchi.md` | Added `/codotchi new_game` entry; updated `/codotchi on` description to "every tool response" |
| `opencode-codotchi/commands/codotchi.md` | Mirrored from `.opencode/commands/codotchi.md` (same changes) |
| `vscode/FEATURES.md` | Updated OpenCode integration rows for v0.10.3 features |
| `README.md` | Install filenames updated to `0.10.3` |
| `vscode/README.md` | Install filenames updated to `0.10.3` |
| `pycharm/README.md` | Install filenames updated to `0.10.3` |
| `VERSIONS.md` | Added v0.10.3 section |
| `.opencode/plugins/gotchi.ts` | Removed `experimental.text.complete` hook (BUGFIX-041); removed `artHeader()` from `status` case (BUGFIX-042); added `Weight` to plain-text stats line (BUGFIX-043); replaced "Play with me?" phrases with third-person variants (BUGFIX-044) |
| `opencode-codotchi/src/index.ts` | Mirrored from `.opencode/plugins/gotchi.ts` (same changes) |
| `.opencode/plugins/asciiArt.ts` | Added `RESET` guard to `buildSpeechBubble` and `buildStatusBlock` output (BUGFIX-045); widened `buildBubble` default `maxWidth` 36 → 40; replaced "lonely" phrase (BUGFIX-044) |
| `opencode-codotchi/src/asciiArt.ts` | Mirrored from `.opencode/plugins/asciiArt.ts` (same changes) |
| `.opencode/commands/codotchi.md` | Removed `## Usage` section (was injected on every invocation); added `help` action; fixed `status` output format instructions |
| `opencode-codotchi/commands/codotchi.md` | Mirrored from `.opencode/commands/codotchi.md` (same changes) |
| `BUGFIXES.md` | Added BUGFIX-041 through BUGFIX-045 |
| `.opencode/skills/release-checklist/SKILL.md` | Made local reinstall (`node bin/install.js --install`) mandatory rather than optional |

### Features added

**ASCII art in every OpenCode tool response** — when terminal display is enabled
(`/codotchi on`), the pet's ASCII sprite and a contextual speech bubble appear
as part of every tool response, not just `/codotchi status`. The speech bubble
combines pet mood with session coding activity (files edited + session time) for
a dynamic message on every action. The `terminalEnabled` flag now persists
across OpenCode restarts. Sprites were redesigned with distinct silhouettes for
each of the 6 life stages.

### Bug fixes

- **BUGFIX-041** — Removed `experimental.text.complete` hook that caused double sprite and raw ANSI codes in markdown chat
- **BUGFIX-042** — Removed duplicate `artHeader()` call in `status` case that drew the sprite twice
- **BUGFIX-043** — Added missing `Weight` field to plain-text stats line in `/codotchi status`
- **BUGFIX-044** — Replaced first-person "Play with me?" phrases with third-person "Gotchi wants to play"
- **BUGFIX-045** — Added leading `RESET` to `buildSpeechBubble` and `buildStatusBlock` to prevent ANSI colour bleed

---

## v0.10.2 — previous

### Changes from v0.10.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.10.1` → `0.10.2` |
| `pycharm/build.gradle.kts` | Version bumped `0.10.1` → `0.10.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.10.1` → `0.10.2` |
| `opencode-codotchi/package.json` | Version bumped `0.10.1` → `0.10.2` |
| `opencode-codotchi/bin/install.js` | Fixed Windows config path bug: removed `win32 → %APPDATA%` branch; now always uses `XDG_CONFIG_HOME ?? ~/.config` (same logic OpenCode itself uses on all platforms) |
| `opencode-codotchi/README.md` | Corrected installer "What it does" section: replaced `%APPDATA%` Windows note with XDG note; updated zip filename to `0.10.2` |

### Bug fixes

**BUGFIX: installer wrote files to `%APPDATA%\opencode` on Windows instead of `~\.config\opencode`**
— On Windows, OpenCode stores its config in `~\.config\opencode` (XDG convention),
not `%APPDATA%\opencode`. The installer had a platform branch that resolved to the
wrong directory, so `/codotchi` was never available after install. Fixed by using
`XDG_CONFIG_HOME ?? os.homedir()/.config` unconditionally on all platforms.

---

## v0.10.1

### Changes from v0.10.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.10.0` → `0.10.1` |
| `pycharm/build.gradle.kts` | Version bumped `0.10.0` → `0.10.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.10.0` → `0.10.1` |
| `.opencode/commands/gotchi.md` | Renamed to `codotchi.md`; all `/gotchi` slash command references updated to `/codotchi` |
| `.opencode/plugins/gotchi.ts` | Updated comment block and all runtime strings: `/gotchi` → `/codotchi` |
| `.opencode/plugins/asciiArt.ts` | Updated comment reference `/gotchi status` → `/codotchi status` |
| `opencode-codotchi/` | New directory — npm-distributable OpenCode plugin package (`opencode-codotchi`) |
| `opencode-codotchi/src/index.ts` | Plugin entry point (adapted from `gotchi.ts`) |
| `opencode-codotchi/src/gameEngine.ts` | Copy of `.opencode/plugins/gameEngine.ts` |
| `opencode-codotchi/src/asciiArt.ts` | Copy of `.opencode/plugins/asciiArt.ts` |
| `opencode-codotchi/commands/codotchi.md` | Copy of `.opencode/commands/codotchi.md` |
| `opencode-codotchi/bin/install.js` | CLI script: copies slash command to `~/.config/opencode/commands/` |
| `opencode-codotchi/package.json` | npm package manifest (`name: "opencode-codotchi"`, `version: "0.10.1"`) |
| `opencode-codotchi/tsconfig.json` | TypeScript compiler config for the npm package |
| `opencode-codotchi/README.md` | npm package README with global install instructions |
| `opencode-codotchi/config/opencode.json` | New file — minimal example OpenCode config; copied to `~/.config/opencode/opencode.json` by `--install` if not already present |
| `opencode-codotchi/bin/install.js` | Extended `--install`: now also copies `config/opencode.json` → `~/.config/opencode/opencode.json` (skip if exists); updated usage message |
| `opencode-codotchi/package.json` | Added `"config/"` to `"files"` array so `config/opencode.json` is included in npm publish |
| `opencode-codotchi/README.md` | Updated Global install section: `--install` now handles both slash command and config file in one step |
| `README.md` | Updated Option B install steps: simplified to one `npx opencode-codotchi --install` command |
| `.opencode/skills/release-checklist/SKILL.md` | Added Step 3e: OpenCode npm package sync rule and two new checklist items |
| `README.md` | Install filenames updated to `0.10.1`; OpenCode section updated with npm install instructions; updated platform table |
| `README.md` | Added note that `opencode-codotchi` is not yet published to npm and requires `npm login` / `NPM_TOKEN` before global install works |
| `opencode-codotchi/README.md` | Added same unpublished-package note at top of Global install section |
| `opencode-codotchi/README.md` | Global install section rewritten: split into Option A (from source — `node bin/install.js --install`) and Option B (from npm — `npx opencode-codotchi --install`); local path works without npm publish |
| `README.md` | Option B rewritten: split into from-source (`node bin/install.js --install`) and from-npm (`npx opencode-codotchi --install`) paths with clear gating on the npm path |
| `opencode-codotchi/bin/install.js` | Rewritten: now copies TS plugin source files to `~/.config/opencode/plugins/` and creates/updates `~/.config/opencode/package.json` with `@opencode-ai/plugin` dep; removed `config/opencode.json` copy (local plugin path does not need a `"plugin"` config entry) |
| `opencode-codotchi/src/index.ts` | Updated header comment to document new zip-based install method |
| `opencode-codotchi/scripts/package.js` | New file — Node.js script that creates the distributable zip; run via `node scripts/package.js` from `opencode-codotchi/` |
| `opencode-codotchi/opencode-codotchi-0.10.1.zip` | New distributable zip for v0.10.1; contains `bin/`, `commands/`, `src/`, `package.json`, `README.md`; no clone required |
| `opencode-codotchi/README.md` | Global install rewritten: zip download (Option A) is now the primary path; from source is Option B; from npm (once published) is Option C; updated Building from source section |
| `README.md` | Option B rewritten: zip download is primary with macOS/Linux and Windows commands; from source and from npm kept as secondary paths |
| `.opencode/skills/release-checklist/SKILL.md` | Added Step 3f: always ask before rebuilding the opencode zip at release time; added checklist item 13 for zip artifact |
| `vscode/README.md` | Install filenames updated to `0.10.1` |
| `pycharm/README.md` | Install filenames updated to `0.10.1` |
| `vscode/FEATURES.md` | OpenCode integration row updated to reflect `/codotchi` and npm package |
| `VERSIONS.md` | Added v0.10.1 section |

### Features added

**Renamed `/gotchi` slash command → `/codotchi`** — the OpenCode slash command
is now `/codotchi` to avoid name collisions and align with the package name.
All runtime strings (greetings, toasts, speech bubbles) updated accordingly.

**`opencode-codotchi` npm package** — globally-installable OpenCode plugin
distribution format (the `.vsix` equivalent for OpenCode):
- Add `"plugin": ["opencode-codotchi"]` to `~/.config/opencode/opencode.json`
  to have OpenCode automatically download and install the plugin via Bun
- Run `npx opencode-codotchi --install` once to copy the `/codotchi` slash
  command definition to `~/.config/opencode/commands/`
- Package contains: `src/index.ts` (plugin), `src/gameEngine.ts`,
  `src/asciiArt.ts`, `commands/codotchi.md`, `bin/install.js`
- Three separate copies of `gameEngine.ts` and `asciiArt.ts` are intentional
  (`.opencode/plugins/`, `opencode-codotchi/src/`, and `vscode/src/`) —
  the release-checklist skill now enforces keeping them in sync

---

## v0.10.0 — previous

### Changes from v0.9.4

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.9.4` → `0.10.0` |
| `pycharm/build.gradle.kts` | Version bumped `0.9.4` → `0.10.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.9.4` → `0.10.0` |
| `vscode/src/persistence.ts` | Added `getSharedStatePath()`, `saveSharedState()`, `loadSharedState()`; `saveState()` now also writes to shared JSON file; `loadState()` now prefers shared file when its `savedAt` timestamp is newer |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPersistence.kt` | Added `getSharedStatePath()`, `saveToSharedFile()`, `loadFromSharedFile()`, inner class `SharedStateFile`; `savePetState()` also writes to shared file; `loadPetState()` prefers shared file when its `savedAt` is newer |
| `.opencode/plugins/gameEngine.ts` | New file — verbatim copy of `vscode/src/gameEngine.ts` (zero VS Code API dependencies) for use by the OpenCode plugin |
| `.opencode/plugins/asciiArt.ts` | New file — ASCII art renderer: 6 stages × 5 moods, `renderSpeechBubble()`, `renderStatus()`, `renderToast()` |
| `.opencode/plugins/gotchi.ts` | New file — main OpenCode plugin; tick loop, `file.edited` / `session.idle` / `server.connected` event hooks, `gotchi` tool with 10 actions |
| `.opencode/commands/gotchi.md` | New file — `/gotchi` slash command definition; maps subcommands to `gotchi` tool actions |
| `README.md` | Install filenames updated to `0.10.0`; added OpenCode plugin section |
| `vscode/README.md` | Install filenames updated to `0.10.0` |
| `pycharm/README.md` | Install filenames updated to `0.10.0` |
| `vscode/FEATURES.md` | Added OpenCode integration row to Section 11 (Persistence) |
| `VERSIONS.md` | Added v0.10.0 section |

### Features added

**Cross-IDE shared state bridge** — VS Code, PyCharm, and the new OpenCode
plugin all read from and write to a single shared JSON file on disk:
- Linux/macOS: `~/.config/gotchi/state.json`
- Windows: `%APPDATA%/gotchi/state.json`

Format:
```json
{ "state": { ...serialised PetState fields... }, "savedAt": <epoch ms> }
```
On load, whichever copy has the larger `savedAt` wins and is promoted into the
IDE's own storage. This allows the pet to be seamlessly handed off between
IDEs.

**OpenCode terminal plugin** — a native OpenCode plugin (`gotchi.ts`) that
runs the same game engine inside the OpenCode TUI:
- **Tick loop**: pet ticks every 6 s via `setInterval` inside the plugin
- **Event hooks**: reacts to `file.edited` (coding reward), `session.idle`
  (idle notification), and `server.connected` (greeting on startup/reconnect)
- **`gotchi` tool**: supports 10 actions — `status`, `feed`, `snack`, `play`,
  `pat`, `sleep`, `wake`, `clean`, `medicine`, `new_game`
- **ASCII art renderer** (`asciiArt.ts`): 30 distinct art frames (6 stages × 5
  moods), ANSI-coloured speech bubbles and status lines, toast notifications
- **`/gotchi` slash command**: maps `/gotchi`, `/gotchi feed`, etc. to the tool

---

## v0.9.4 — previous

### Changes from v0.9.3

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | Added `computeOldAgeDeathChance` (age-scaled lerp formula); added `rollOldAgeSickness`; wired both into `tick()` at day boundary; added 4 new constants: `OLD_AGE_DEATH_PEAK_AGE_DAYS`, `OLD_AGE_DEATH_PEAK_BEST_CARE_CHANCE`, `OLD_AGE_DEATH_PEAK_WORST_CARE_CHANCE`, `OLD_AGE_SICK_CHANCE_MULTIPLIER` |
| `vscode/src/extension.ts` | Added IDE popup notification for `died_of_old_age` event in `handleStateUpdate()` |
| `vscode/tests/unit/gameEngine.test.ts` | 13 new tests covering age-scaled death chance, senior sickness rolls, and boundary conditions (224 tests total) |
| `vscode/media/sidebar.js` | Updated `died_of_old_age` event log text; added `became_sick_old_age` entry |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Added 4 new constants matching the TS constants (`OLD_AGE_DEATH_BASE_CHANCE_PER_DAY`, `OLD_AGE_DEATH_RISK_MULTIPLIER`, `OLD_AGE_DEATH_PEAK_AGE_DAYS`, `OLD_AGE_DEATH_PEAK_BEST_CARE_CHANCE`, `OLD_AGE_DEATH_PEAK_WORST_CARE_CHANCE`, `OLD_AGE_SICK_CHANCE_MULTIPLIER`) |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | Replaced dead-code `checkOldAgeDeath` with `computeOldAgeDeathChance`, `rollOldAgeDeath`, and `rollOldAgeSickness`; wired both rolls into `tick()` at day boundary |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | Added IntelliJ balloon notification for `died_of_old_age` event in `broadcastState()` |
| `pycharm/src/main/resources/webview/sidebar.js` | Updated `died_of_old_age` event log text; added `became_sick_old_age` entry |
| `vscode/FEATURES.md` | Updated Section 9 senior natural death row to document age-scaled formula, sickness mechanic, and special death message |
| `VERSIONS.md` | Added v0.9.4 section |

### Features added

**Age-scaled senior death chance** — the per-day probability of natural death ramps
linearly from onset values at day 365 (best care: 0.1%/day, worst care: 1.0%/day) up
to peak values at day 1825 (5 in-game years; best care: 5%/day, worst care: 10%/day),
then stays capped at peak. The riskScore driving the range is the average of three
longevity factors: low happiness, unhealthy weight, and low discipline.

Formula:
```
ageFactor = clamp((ageDays − 365) / (1825 − 365), 0, 1)
minChance = lerp(0.001, 0.05,  ageFactor)   ← best care (riskScore = 0)
maxChance = lerp(0.010, 0.10,  ageFactor)   ← worst care (riskScore = 1)
chance    = lerp(minChance, maxChance, riskScore)
```

**Senior random sickness** — once per day boundary, senior pets also roll for an
age-related illness at 3× the current death-chance rate (`OLD_AGE_SICK_CHANCE_MULTIPLIER = 3`).
Fires the `became_sick_old_age` event and shows "came down with an age-related illness."
in the event log. Skipped if the pet is already sick.

**Special old-age death message** — `died_of_old_age` now renders as
"passed away of unforeseen natural causes due to old age." in the event log
(was "passed away of old age..."). Both VS Code and PyCharm fire an IDE popup
notification on this event (VS Code: `showInformationMessage`; PyCharm: `fireAttentionNotification`).

---

## v0.9.3 — previous

### Changes from v0.9.2

| File | What changed |
|------|-------------|
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | Added `startTicker()` (idempotent) and `stopTicker()` private helpers; `initialize()` now calls `startTicker()` instead of inlining `scheduleWithFixedDelay`; `applicationActivated` callback calls `startTicker()` on focus-gain; new `applicationDeactivated` callback saves state immediately and calls `stopTicker()` on focus-loss (unless AI mode is on); `dispose()` calls `stopTicker()` instead of `tickFuture?.cancel(false)` |
| `vscode/src/extension.ts` | `onDidChangeWindowState` focus-loss now skips `stopTicker()` when `aiMode` is on; focus-gain now skips `reloadAndRefreshUI()` when `aiMode` is on (in-memory state is already current); initial ticker start is unconditional when `aiMode` is on |
| `vscode/FEATURES.md` | Added PyCharm focus-gated ticker row and AI-mode exemption note to Section 11 (Persistence) |
| `VERSIONS.md` | Added v0.9.3 section |

### Bugs fixed

**PyCharm ticker runs while IntelliJ is unfocused** — `GotchiPlugin` is an
application-level singleton, so there was only one `tickFuture` across all
project windows (no multi-window divergence). However, the ticker continued
running while IntelliJ was in the background, causing pet stats to advance
even when the developer was not at their desk. Now the ticker stops when
IntelliJ loses focus (`applicationDeactivated`) and restarts when it regains
focus (`applicationActivated`). The idle clock still advances on wall time, so
the first tick after regaining focus will correctly observe any accumulated idle
period. State is also saved immediately on focus-loss to prevent progress loss.

**Focus-gated ticker paused game in AI mode** — when `aiMode` was enabled and
the IDE window lost focus (e.g. the developer switched to a browser while an AI
agent coded), the ticker stopped and the game froze. The focus-gate exists only
to prevent multi-window state divergence; AI mode avoids that problem by design
(the AI doesn't open extra windows). Fixed in both VS Code (`extension.ts`) and
PyCharm (`GotchiPlugin.kt`): `stopTicker()` is now skipped when `aiMode` is on,
so the game continues advancing in the background. The initial ticker start at
activation is also unconditional in AI mode (VS Code only — PyCharm already
starts unconditionally).

---

## v0.9.2 — previous

### Changes from v0.9.1

| File | What changed |
|------|-------------|
| `vscode/src/extension.ts` | Extracted tick body into `runOneTick()`; added `startTicker()` (idempotent), `stopTicker()`, and `reloadAndRefreshUI()` helpers; initial ticker now conditional on `vscode.window.state.focused`; `onDidChangeWindowState` stops ticker on focus-loss and reloads globalState + restarts ticker on focus-gain |
| `vscode/FEATURES.md` | Added single-window ticker row to Section 11 (Persistence) |
| `VERSIONS.md` | Added v0.9.2 section |

### Bug fixed

**Multi-window ticker divergence** — when multiple VS Code windows were open,
each ran its own independent `setInterval` and wrote to the shared `globalState`,
causing pet state to diverge across windows. Now only the focused window ticks.
On focus-gain a window reloads the latest state from `globalState` (applying any
offline decay), clears stale events (already displayed in the prior window), and
restarts the interval. On focus-loss it saves state and clears the interval.

---

## v0.9.1 — previous

### Changes from v0.9.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.9.0` → `0.9.1` |
| `pycharm/build.gradle.kts` | Version bumped `0.9.0` → `0.9.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.9.0` → `0.9.1` |
| `vscode/src/gameEngine.ts` | Replaced dead `checkOldAgeDeath` stub with `rollOldAgeDeath(state, random)` — probabilistic old-age death roll for seniors; added `computeOldAgeDeathChance(state)` private helper; added `OLD_AGE_DEATH_BASE_CHANCE_PER_DAY` and `OLD_AGE_DEATH_RISK_MULTIPLIER` exported constants; wired `rollOldAgeDeath` into end of `tick()` at day boundaries |
| `vscode/tests/unit/gameEngine.test.ts` | Replaced `checkOldAgeDeath` describe block with `rollOldAgeDeath` (10 tests): non-senior no-op, ageDays < 365 no-op, kill when random < chance, spare when random ≥ chance, happiness factor, weight factor, discipline factor, perfect-stats boundary, worst-stats boundary, `SENIOR_NATURAL_DEATH_AGE_DAYS` constant value |
| `vscode/FEATURES.md` | Updated Section 9 senior natural death row with formula detail |
| `VERSIONS.md` | Added v0.9.1 section |

### New constants

```
OLD_AGE_DEATH_BASE_CHANCE_PER_DAY: number = 0.001   // minimum death chance per day for a perfectly-cared-for senior
OLD_AGE_DEATH_RISK_MULTIPLIER:     number = 9        // multiplier; worst-care chance = BASE × (1 + 9) = 1.0%/day
```

---

## v0.9.0 — previous

### Changes from v0.8.4

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.8.4` → `0.9.0`; added `gotchi.aiMode` boolean setting (default false); added `gotchi.idleResetOnDocumentChange`, `gotchi.idleResetOnCursorMovement`, `gotchi.idleResetOnTabSwitch`, `gotchi.idleResetOnWindowFocus`, `gotchi.idleResetOnMouseMovement` boolean settings (all default true) |
| `pycharm/build.gradle.kts` | Version bumped `0.8.4` → `0.9.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.8.4` → `0.9.0`; registered `GotchiTabSwitchListener` as a project listener for `FileEditorManagerListener` |
| `vscode/src/extension.ts` | Activity listeners now respect `gotchi.aiMode` and individual `gotchi.idleResetOn*` settings; `idleResetOnWindowFocus` gate added to the focus listener |
| `vscode/src/sidebarProvider.ts` | Injects `idleResetOnMouseMovement` as `data-idle-reset-mouse` into the webview HTML; added `gotchi.idleResetOnMouseMovement` to the `onDidChangeConfiguration` reload list |
| `vscode/media/sidebar.html` | Added `data-idle-reset-mouse="{{idleResetOnMouseMovement}}"` attribute to `<body>` |
| `vscode/media/sidebar.js` | `mousemove` idle-reset listener now skipped entirely when `data-idle-reset-mouse` is `"false"` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiSettings.kt` | Added `aiMode`, `idleResetOnDocumentChange`, `idleResetOnCursorMovement`, `idleResetOnTabSwitch`, `idleResetOnWindowFocus`, `idleResetOnMouseMovement` fields to `State` class and as accessor properties |
| `pycharm/src/main/kotlin/com/gotchi/GotchiConfigurable.kt` | Added 6 new `JCheckBox` rows (rows 16–21): AI mode, and five idle-reset trigger toggles; filler moved to row 22; `isModified()`, `apply()`, `reset()` updated |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | AWT callback now checks per-event-type settings and `aiMode`; added `ApplicationActivationListener` subscription via app message bus for window-focus idle reset; added `markActivity()` public method; `dispose()` disconnects message bus |
| `pycharm/src/main/kotlin/com/gotchi/GotchiTabSwitchListener.kt` | New file — project-level `FileEditorManagerListener` that calls `GotchiPlugin.markActivity()` when `aiMode` is off and `idleResetOnTabSwitch` is on |
| `vscode/FEATURES.md` | Added 6 new rows to Settings Reference (section 12) for `aiMode` and five `idleResetOn*` settings |
| `VERSIONS.md` | Added v0.9.0 section |

---

## v0.8.4 — previous

### Changes from v0.8.3

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.8.3` → `0.8.4` |
| `pycharm/build.gradle.kts` | Version bumped `0.8.3` → `0.8.4` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.8.3` → `0.8.4` |
| `vscode/src/gameEngine.ts` | Sickness damage block now guarded by `!isDeepIdle`; pet cannot die from pre-existing sickness during lock screen or OS sleep (BUGFIX-040) |
| `vscode/tests/unit/gameEngine.test.ts` | Added 3 tests for BUGFIX-040: no damage during deep idle, damage still fires during regular idle, pet at 5 hp survives deep idle |
| `BUGFIXES.md` | Added BUGFIX-040 |
| `VERSIONS.md` | Added v0.8.4 section |

---

## v0.8.3 — previous

### Changes from v0.8.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.8.2` → `0.8.3` |
| `pycharm/build.gradle.kts` | Version bumped `0.8.2` → `0.8.3` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.8.2` → `0.8.3` |
| `README.md` | Install filenames updated to `0.8.3` |
| `vscode/README.md` | Install filenames updated to `0.8.3` |
| `pycharm/README.md` | Install filenames updated to `0.8.3` |
| `VERSIONS.md` | Added v0.8.3 section |

---

## v0.8.2 — previous

### Changes from v0.8.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.8.1` → `0.8.2`; added `gotchi.devModeHealthFloor` integer setting (default 1, min 0, max 100) |
| `pycharm/build.gradle.kts` | Version bumped `0.8.1` → `0.8.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.8.1` → `0.8.2` |
| `vscode/src/gameEngine.ts` | `GameConfig` extended with `devModeHealthFloor: number`; `DEFAULT_GAME_CONFIG` updated; `tick()` health floor uses `config.devModeHealthFloor` instead of hardcoded `1` |
| `vscode/src/extension.ts` | Reads `gotchi.devModeHealthFloor` setting and passes it (clamped 0–100) into `GameConfig` |
| `vscode/tests/unit/gameEngine.test.ts` | All existing `GameConfig` objects updated with `devModeHealthFloor: 1`; added 2 new dev mode health floor tests |
| `pycharm/src/main/kotlin/com/gotchi/GotchiSettings.kt` | Added `devModeHealthFloor: Int = 1` field and accessor property |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | `GameConfig` extended with `devModeHealthFloor: Int = 1` |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | `tick()` health floor uses `config.devModeHealthFloor` instead of hardcoded `1` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | Passes `devModeHealthFloor` (clamped 0–100) into `GameConfig` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiConfigurable.kt` | Added `devModeHealthFloorSpinner` (row 15, 0–100, step 1); filler moved to row 16; `isModified()`, `apply()`, `reset()` updated |
| `vscode/FEATURES.md` | Added `gotchi.devModeHealthFloor` row to settings table; updated dev mode behaviour row to reflect configurable floor |
| `VERSIONS.md` | Added v0.8.2 section |
| `README.md` | Install filenames updated to `0.8.2` |
| `vscode/README.md` | Install filenames updated to `0.8.2` |
| `pycharm/README.md` | Install filenames updated to `0.8.2` |
| `vscode/src/extension.ts` | Added `lastDeepIdleTickMs` and `DEEP_IDLE_REENTRY_GRACE_MS` (60 s); `deepIdle` flag now includes a 60-second grace period after returning from deep idle (BUGFIX-036); state saved immediately on window focus loss (BUGFIX-039) |
| `vscode/src/gameEngine.ts` | `applyOfflineDecay` resets `hungerZeroTicks` to 0 (BUGFIX-037); `applyOfflineDecay` floors decayed hunger and happiness at `IDLE_STAT_FLOOR` (20) (BUGFIX-038) |
| `BUGFIXES.md` | Added BUGFIX-036 through BUGFIX-039 |

### New settings

```
gotchi.devModeHealthFloor: integer = 1   // minimum health in dev mode (0–100); set to 0 to allow pet death
```

### New config fields

```
devModeHealthFloor: Int = 1   // mirrors gotchi.devModeHealthFloor; clamped to 0–100
```

### New constants

```
DEEP_IDLE_REENTRY_GRACE_MS: number = 60_000   // ms of deep-idle protection retained after user returns from lock/sleep
```

---

## v0.8.1 — previous

### Changes from v0.8.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.8.0` → `0.8.1` |
| `pycharm/build.gradle.kts` | Version bumped `0.8.0` → `0.8.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.8.0` → `0.8.1` |
| `vscode/src/extension.ts` | Dev mode now requires BOTH `gotchi.devModeEnabled = true` AND the correct passcode |
| `vscode/package.json` | Added `gotchi.devModeEnabled` boolean setting |
| `vscode/media/sidebar.html` | Added `#dev-mode-banner` div in game screen; added reset best run button + confirm UI in setup screen |
| `vscode/media/sidebar.css` | Added `.dev-mode-banner`, `.action-btn.danger-btn`, `.reset-hs-confirm`, `.reset-hs-question`, `.reset-hs-btn` rules |
| `vscode/media/sidebar.js` | Added element refs for banner/reset; added reset button event listeners; updated `renderSetupHighScore()` to show/hide reset controls; updated message handler for `highScore === null` and `devMode` banner toggle |
| `vscode/src/sidebarProvider.ts` | Passes `devMode` flag in `stateUpdate` message payload; handles `reset_high_score` command |
| `vscode/src/gameEngine.ts` | `pat()` loses 3 weight (`PAT_WEIGHT_LOSS`); `applyMinigameResult()` loses 3 bonus weight for `left_right` and `higher_lower` only (BUGFIX-034); `endCoinFlipGame()` result text is clean win/lose only (BUGFIX-035) |
| `vscode/tests/unit/gameEngine.test.ts` | Added tests for `pat` weight loss and `applyMinigameResult` weight loss per minigame type (BUGFIX-034) |
| `pycharm/src/main/kotlin/com/gotchi/GotchiSettings.kt` | Added `devModeEnabled: Boolean = false` field |
| `pycharm/src/main/kotlin/com/gotchi/GotchiConfigurable.kt` | Added dev mode enabled checkbox (row 12); renumbered passcode → 13, aging → 14 |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | Dev mode requires BOTH `devModeEnabled` AND the correct passcode; handles `reset_high_score` command; passes `devMode` to `postState()` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiBrowserPanel.kt` | `postState()` now accepts `devMode: Boolean` and includes it in JSON payload |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPersistence.kt` | Added `clearHighScore()` method |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Added `PAT_WEIGHT_LOSS = 3` and `PLAY_WEIGHT_LOSS_BONUS = 3` (BUGFIX-034) |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | `pat()` loses 3 weight; `applyMinigameResult()` loses 3 bonus weight for `left_right` / `higher_lower` only (BUGFIX-034) |
| `pycharm/src/main/resources/webview/sidebar.html` | Added `#dev-mode-banner` in game screen; reset best run button + confirm UI in setup screen |
| `pycharm/src/main/resources/webview/sidebar.css` | Added dev-mode banner and reset button CSS rules |
| `pycharm/src/main/resources/webview/sidebar.js` | Element refs; reset button listeners; `renderSetupHighScore()` shows/hides reset controls; message handler handles `highScore === null` and `devMode` banner; `endCoinFlipGame()` clean text (BUGFIX-035) |
| `vscode/FEATURES.md` | Added dev mode enabled checkbox row and reset best run row |
| `BUGFIXES.md` | Added BUGFIX-034 and BUGFIX-035 entries |
| `README.md` | Install filenames updated to `0.8.1` |
| `vscode/README.md` | Install filenames updated to `0.8.1` |
| `pycharm/README.md` | Install filenames updated to `0.8.1` |

### New settings

```
gotchi.devModeEnabled: boolean = false   // must be true AND passcode must match to activate dev mode
```

### New constants

```
PAT_WEIGHT_LOSS:        Int = 3   // weight lost on each pat action (BUGFIX-034)
PLAY_WEIGHT_LOSS_BONUS: Int = 3   // extra weight lost after left_right or higher_lower minigame (BUGFIX-034)
```

---

## v0.8.0 — previous

### Changes from v0.7.7

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.7.7` → `0.8.0`; added `gotchi.developerPasscode` and `gotchi.devModeAgingMultiplier` settings |
| `pycharm/build.gradle.kts` | Version bumped `0.7.7` → `0.8.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.7.7` → `0.8.0` |
| `vscode/src/gameEngine.ts` | `GameConfig` extended with `devMode` and `devModeAgingMultiplier`; `tick()` applies aging multiplier and health floor when dev mode is active |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | `GameConfig` extended with `devMode: Boolean` and `devModeAgingMultiplier: Double` |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | `tick()` applies `devModeAgingMultiplier` to aging and floors health at 1 when `devMode` is true |
| `vscode/src/extension.ts` | Reads `developerPasscode` and `devModeAgingMultiplier` settings, passes them into `GameConfig`; high score update guarded with `!devModeActive` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiSettings.kt` | Added `developerPasscode: String` and `devModeAgingMultiplier: Int` fields |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | Wires dev mode settings into `GameConfig`; adds `lastDevMode` field; high score update guarded with `!lastDevMode` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiConfigurable.kt` | Added "Developer passcode" text field (row 12) and "Dev mode aging multiplier" spinner (row 13) |
| `vscode/tests/unit/gameEngine.test.ts` | Added `GameConfig` import; added 5 dev mode unit tests (health floor, aging multiplier) |
| `vscode/FEATURES.md` | Added developer mode feature rows |
| `README.md` | Install filenames updated to `0.8.0` |
| `vscode/README.md` | Install filenames updated to `0.8.0` |
| `pycharm/README.md` | Install filenames updated to `0.8.0` |

### New settings

```
gotchi.developerPasscode:      string  = ""   // set to "1234" to enable dev mode
gotchi.devModeAgingMultiplier: integer = 10   // aging speed multiplier in dev mode
```

### New constants / config fields

```
GameConfig.devMode:                  Boolean/boolean = false
GameConfig.devModeAgingMultiplier:   Double/number   = 10.0
```

---

## v0.7.7 — previous

### Changes from v0.7.6

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.7.6` → `0.7.7` |
| `pycharm/build.gradle.kts` | Version bumped `0.7.6` → `0.7.7` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.7.6` → `0.7.7` |
| `vscode/src/gameEngine.ts` | `PAT_HAPPINESS_BOOST` reduced from 15 to 10 |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Mirrored `PAT_HAPPINESS_BOOST` reduction (15 → 10) |
| `vscode/FEATURES.md` | Updated Pat rows to reflect new happiness boost of +10 |

### Updated constants

```
PAT_HAPPINESS_BOOST: Int = 10   // was 15 (net pat happiness total now 10)
```

---

## v0.7.6 — previous

### Changes from v0.7.5

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.7.5` → `0.7.6` |
| `pycharm/build.gradle.kts` | Version bumped `0.7.5` → `0.7.6` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.7.5` → `0.7.6` |
| `vscode/src/gameEngine.ts` | Rebalanced minigame reward constants as deltas applied on top of the play baseline (+15); renamed `LOSE_CONSOLATION` → `LOSE_DELTA` for LR and HL; updated inline comments in `happinessDeltaForMinigame()` |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Mirrored reward constant rebalance and renames from `gameEngine.ts` |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | Updated `happinessDeltaForMinigame()` inline comments and constant references to match new delta semantics |
| `vscode/tests/unit/gameEngine.test.ts` | Updated all reward assertions to match new constant values and delta semantics |
| `vscode/FEATURES.md` | Updated minigame reward reference table and game descriptions to reflect new delta values |

### Updated constants

```
MINIGAME_LR_WIN_MIN:   Int = 5    // was 20 (now delta on top of +15 play baseline; net win 20–30)
MINIGAME_LR_WIN_MAX:   Int = 15   // was 30
MINIGAME_LR_LOSE_DELTA (renamed from MINIGAME_LR_LOSE_CONSOLATION): Int = -5   // was +10
MINIGAME_HL_WIN_MIN:   Int = 10   // was 25 (net win 25–35)
MINIGAME_HL_WIN_MAX:   Int = 20   // was 35
MINIGAME_HL_LOSE_DELTA (renamed from MINIGAME_HL_LOSE_CONSOLATION): Int = -5   // was +10
MINIGAME_COIN_FLIP_WIN: Int = 0   // was 15 (net win 15 = 0 + play baseline)
MINIGAME_COIN_FLIP_LOSE: Int = -10  // was +5 (net lose 5 = −10 + play baseline)
```

---

## v0.7.5 — previous

### Changes from v0.7.4

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.7.4` → `0.7.5` |
| `pycharm/build.gradle.kts` | Version bumped `0.7.4` → `0.7.5` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.7.4` → `0.7.5` |
| `vscode/media/sidebar.html` | Removed standalone `btn-pat` from `.btn-grid`; added `btn-mg-pat` to `#mg-select`; changed `#mg-select` title from "Play a game!" to "Play or Pat" |
| `pycharm/src/main/resources/webview/sidebar.html` | Mirrored from `vscode/media/sidebar.html` |
| `vscode/media/sidebar.js` | Added `PAT_ENERGY_COST = 20` constant; changed Play button gate from `PLAY_ENERGY_COST` to `PAT_ENERGY_COST`; removed standalone `btn-pat` click listener; added `btn-mg-pat` click listener (calls `hideMgOverlay()` then `pat` command); removed `"btn-pat"` from sleep-disable array |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored from `vscode/media/sidebar.js` |
| `vscode/FEATURES.md` | Updated Pat row Notes: accessed via Play menu; updated Section 4 intro to mention Pat is also in the menu |
| `README.md` | Install filenames and current release updated to `0.7.5` |
| `vscode/README.md` | Install filenames updated to `0.7.5`; updated Pat row in Actions table |
| `pycharm/README.md` | Install filenames updated to `0.7.5` |
| `vscode/src/gameEngine.ts` | BUGFIX-033: passive weight decay now throttled during idle (10× slower, matching hunger/happiness) |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | BUGFIX-033: mirrored weight decay throttle fix |
| `BUGFIXES.md` | Added BUGFIX-033 entry |
| `vscode/src/gameEngine.ts` | Rebalanced minigame and pat reward constants (LR 20–30, HL 25–35, coin +15/+5, pat +15) |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Mirrored reward constant rebalance |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | Coin flip lose now uses `MINIGAME_COIN_FLIP_LOSE` constant instead of hardcoded `0` |
| `vscode/tests/unit/gameEngine.test.ts` | Updated reward assertions to match new constant values |
| `vscode/FEATURES.md` | Updated Pat action row and minigame rewards table to reflect new values |

### New constants

```
PAT_ENERGY_COST: Int = 20         // (already existed in engine) now also declared in sidebar.js UI layer
MINIGAME_COIN_FLIP_LOSE: Int = 5  // coin flip lose consolation (new — was hardcoded 0)
```

### Updated constants

```
PAT_HAPPINESS_BOOST: Int = 15     // was 10
MINIGAME_LR_WIN_MIN: Int = 20     // was 15
MINIGAME_LR_WIN_MAX: Int = 30     // was 25
MINIGAME_HL_WIN_MIN: Int = 25     // was 10
MINIGAME_HL_WIN_MAX: Int = 35     // was 20
MINIGAME_COIN_FLIP_WIN: Int = 15  // was 5
```

---

## v0.7.4 — previous

### Changes from v0.7.3

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | Added `PAT_HAPPINESS_BOOST = 10`, `PAT_ENERGY_COST = 20` constants and `pat()` function — gives +10 happiness, −20 energy, no minigame |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Mirrored `PAT_HAPPINESS_BOOST` and `PAT_ENERGY_COST` constants |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | Mirrored `pat()` function |
| `vscode/src/sidebarProvider.ts` | Added `pat` import, `"pat"` case in message switch, added `"pat"` to `SLEEP_BLOCKED` list |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | Added `"pat"` case in `handleCommand()`, added `"pat"` to `sleepBlocked` set |
| `vscode/media/sidebar.html` | Added `btn-pat` button to `.btn-grid`; added `btn-mg-cf` to `#mg-select`; added `#mg-coin-flip` panel (Panel 3); renumbered Result to Panel 4 |
| `pycharm/src/main/resources/webview/sidebar.html` | Mirrored from `vscode/media/sidebar.html` |
| `vscode/media/sidebar.js` | Added `btn-pat` click listener; added coin flip game functions (`startCoinFlipGame`, `handleCFChoice`, `endCoinFlipGame`); wired `btn-mg-cf`; added `patted`, `pat_refused_no_energy`, `minigame_coin_flip_win/lose` to `humaniseEvent`; added `btn-pat` to sleep-disable list |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored from `vscode/media/sidebar.js` |
| `vscode/package.json` | Version bumped `0.7.3` → `0.7.4` |
| `pycharm/build.gradle.kts` | Version bumped `0.7.3` → `0.7.4` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.7.3` → `0.7.4` |
| `vscode/FEATURES.md` | Added Pat row to Section 3 care actions table; updated minigame intro to "Three"; added Section 4.6 Coin Flip `[x]`; added Minigame Reward Reference table |
| `README.md` | Install filenames and current release updated to `0.7.4` |
| `vscode/README.md` | Install filenames updated to `0.7.4` |
| `pycharm/README.md` | Install filenames updated to `0.7.4` |

### New constants

```
PAT_HAPPINESS_BOOST: Int = 10   // happiness boost from pat action
PAT_ENERGY_COST:     Int = 20   // energy cost of pat action
```

---

## v0.7.3 — previous

### Changes from v0.7.2

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.css` | Changed `#sprite-container.anim-jump` selector to `#sprite-canvas.anim-jump` so the jump animation targets only the pet sprite canvas, not the whole container |
| `vscode/media/sidebar.js` | `handleHLChoice()`: replaced `document.getElementById("sprite-container")` local re-query with the existing top-level `spriteCanvas` const; all four animation references updated accordingly |
| `pycharm/src/main/resources/webview/sidebar.css` | Mirrored from `vscode/media/sidebar.css` |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored from `vscode/media/sidebar.js` |
| `vscode/package.json` | Version bumped `0.7.2` → `0.7.3` |
| `pycharm/build.gradle.kts` | Version bumped `0.7.2` → `0.7.3` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.7.2` → `0.7.3` |
| `vscode/FEATURES.md` | Section 13: added "Redesign game art" row to stretch features table |
| `BUGFIXES.md` | Added BUGFIX-032 (jump animates whole stage instead of pet only) |
| `README.md` | Install filenames and current release updated to `0.7.3` |
| `vscode/README.md` | Install filenames updated to `0.7.3` |
| `pycharm/README.md` | Install filenames updated to `0.7.3` |

---

## v0.7.2 — previous

### Changes from v0.7.1

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.html` | Removed `#mg-overlay`; wrapped action buttons and game panels in `#action-area`; game panels moved to `#game-panels` div alongside `.btn-grid` |
| `vscode/media/sidebar.css` | Removed `.mg-overlay` absolute positioning and `#stats-game-area { position: relative }`; added `#action-area { min-height: 140px }` and `#game-panels` styles; replaced `slide-left`/`slide-right` keyframes with `jump` keyframe; replaced `.anim-slide-*` with `.anim-jump` |
| `vscode/media/sidebar.js` | `showMgOverlay()` now hides `.btn-grid` and shows `#game-panels`; `hideMgOverlay()` reverses this; `showMgPanel()` queries panels from `#game-panels`; `handleHLChoice()` triggers `anim-jump` only on correct guess instead of slide animation on every guess |
| `pycharm/src/main/resources/webview/sidebar.html` | Mirrored from `vscode/media/sidebar.html` |
| `pycharm/src/main/resources/webview/sidebar.css` | Mirrored from `vscode/media/sidebar.css` |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored from `vscode/media/sidebar.js` |
| `vscode/package.json` | Version bumped `0.7.1` → `0.7.2` |
| `pycharm/build.gradle.kts` | Version bumped `0.7.1` → `0.7.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.7.1` → `0.7.2` |
| `BUGFIXES.md` | Added BUGFIX-030 (game panels in overlay instead of action area), BUGFIX-031 (HL slide animation confusing) |
| `README.md` | Install filenames and current release updated to `0.7.2` |
| `vscode/README.md` | Install filenames updated to `0.7.2` |
| `pycharm/README.md` | Install filenames updated to `0.7.2` |

---

## v0.7.1 — previous

### Changes from v0.7.0

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.html` | `#game-screen` section rewritten: `#lr-canvas hidden` added inside `#sprite-container`; `.stats` wrapped in `#stats-game-area`; `#mg-overlay` moved inside `#stats-game-area`; `#lr-canvas` removed from `#mg-left-right`; OK button added to `#mg-result`; `style="position:relative"` removed from `#game-screen` |
| `vscode/media/sidebar.css` | `#game-screen { position: relative }` replaced with `#stats-game-area { position: relative }`; `#lr-canvas` changed from `display:block; margin:0 auto` to `position:absolute; inset:0; z-index:5; pointer-events:none`; added `slide-left`/`slide-right` keyframes and `#sprite-container.anim-slide-left/right` rules; added `.mg-ok-btn`; `margin-top` on `.mg-result-text` reduced from 24px to 8px |
| `vscode/media/sidebar.js` | `sendPlayResult()` no longer auto-hides the overlay; `hideMgOverlay()` now also hides `#lr-canvas`; `btn-mg-ok` click handler added; `startLeftRightGame()` shows `#lr-canvas`; `endLeftRightGame()` clears and hides `#lr-canvas`; `drawLRDoors()` rewritten with relative geometry; `handleHLChoice()` adds slide animation on `#sprite-container` |
| `vscode/src/gameEngine.ts` | Replaced shared `MINIGAME_INTERACTIVE_*` constants with per-game constants; updated `happinessDeltaForMinigame()` with separate `left_right`, `higher_lower`, `coin_flip` branches |
| `vscode/tests/unit/gameEngine.test.ts` | Updated L/R lose consolation (5→10), H/L win range (15–25→10–20), H/L lose consolation (5→10); updated integration test expected values; added `coin_flip` unit tests and integration describe block |
| `pycharm/src/main/resources/webview/sidebar.html` | Mirrored from `vscode/media/sidebar.html` |
| `pycharm/src/main/resources/webview/sidebar.css` | Mirrored from `vscode/media/sidebar.css` |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored from `vscode/media/sidebar.js`: `sendPlayResult()` fix, OK handler, LR canvas show/hide, `drawLRDoors()` rewrite, `handleHLChoice()` slide animation |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Old `MINIGAME_INTERACTIVE_*` constants removed; per-game constants added |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | `happinessDeltaForMinigame()` updated with per-game logic and `coin_flip` case |
| `vscode/package.json` | Version bumped `0.7.0` → `0.7.1` |
| `pycharm/build.gradle.kts` | Version bumped `0.7.0` → `0.7.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.7.0` → `0.7.1` |
| `vscode/FEATURES.md` | Section 4 rewards updated to reflect per-game constants; 4.4 H/L win/lose rewards updated |
| `BUGFIXES.md` | Added BUGFIX-027 (overlay scope), BUGFIX-028 (pet hidden by canvas), BUGFIX-029 (result screen auto-dismissed) |
| `README.md` | Install filenames and current release updated to `0.7.1` |
| `vscode/README.md` | Install filenames updated to `0.7.1` |
| `pycharm/README.md` | Install filenames updated to `0.7.1` |

### Updated constants (v0.7.1, gameEngine.ts / Constants.kt)

```
MINIGAME_LR_WIN_MIN:          Int = 15    // was part of shared INTERACTIVE_WIN_BASE+BONUS range 15–25 (unchanged)
MINIGAME_LR_WIN_MAX:          Int = 25    // was part of shared INTERACTIVE_WIN range (unchanged)
MINIGAME_LR_LOSE_CONSOLATION: Int = 10    // was 5 (shared INTERACTIVE_WIN_BASE − INTERACTIVE_LOSE_PENALTY)
MINIGAME_HL_WIN_MIN:          Int = 10    // was 15 (shared INTERACTIVE_WIN_BASE + BONUS_MIN)
MINIGAME_HL_WIN_MAX:          Int = 20    // was 25 (shared INTERACTIVE_WIN_BASE + BONUS_MAX)
MINIGAME_HL_LOSE_CONSOLATION: Int = 10    // was 5
MINIGAME_COIN_FLIP_WIN:       Int = 5     // new
```

### Removed constants (v0.7.1)

```
MINIGAME_INTERACTIVE_WIN_BASE      // replaced by per-game constants
MINIGAME_INTERACTIVE_WIN_BONUS_MIN // replaced by per-game constants
MINIGAME_INTERACTIVE_WIN_BONUS_MAX // replaced by per-game constants
MINIGAME_INTERACTIVE_LOSE_PENALTY  // replaced by per-game constants
```

---

## v0.7.0 — previous

### Changes from v0.6.3

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | Added `MINIGAME_INTERACTIVE_WIN_BASE`, `MINIGAME_INTERACTIVE_WIN_BONUS_MIN`, `MINIGAME_INTERACTIVE_WIN_BONUS_MAX`, `MINIGAME_INTERACTIVE_LOSE_PENALTY` constants; added `happinessDeltaForMinigame()` and `applyMinigameResult()` support for `left_right` and `higher_lower`; fixed lose path to return `WIN_BASE − LOSE_PENALTY = +5` (consolation) instead of a negative value |
| `vscode/media/sidebar.html` | Added `#mg-overlay` div with game-select, Left/Right, Higher or Lower, and result sub-panels; `#game-screen` given `style="position:relative"` |
| `vscode/media/sidebar.css` | Added overlay/game styles: `.mg-overlay`, `.mg-panel`, `.mg-title`, `.mg-btn-row`, `.mg-dir-btn`, `.mg-score`, `.mg-big-num`, `.mg-feedback`, `.mg-result-text`, `#lr-canvas`, `.mg-countdown`; `#game-screen { position: relative }` |
| `vscode/media/sidebar.js` | Full Left/Right and Higher or Lower minigame implementations: `showMgOverlay`, `hideMgOverlay`, `showMgPanel`, `sendPlayResult`, `startLeftRightGame`, `startLRRound`, `handleLRChoice`, `resolveLRRound`, `drawLRDoors`, `updateLRScore`, `startHigherLowerGame`, `startHLRound`, `handleHLChoice`, `finishHL`; event log entries for win/lose of both games |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Added same four `MINIGAME_INTERACTIVE_*` constants; fixed `MINIGAME_INTERACTIVE_LOSE_PENALTY` to `5` (positive) |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | Updated `happinessDeltaForMinigame()` to handle `left_right` and `higher_lower`; fixed lose path to `WIN_BASE - LOSE_PENALTY` |
| `pycharm/src/main/resources/webview/sidebar.html` | Mirrored from `vscode/media/sidebar.html` |
| `pycharm/src/main/resources/webview/sidebar.css` | Mirrored from `vscode/media/sidebar.css` |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored from `vscode/media/sidebar.js` |
| `vscode/tests/unit/gameEngine.test.ts` | Added unit tests for `left_right` and `higher_lower` win/lose deltas and clamping; added integration test suites `integration — play + left_right minigame` and `integration — play + higher_lower minigame` |
| `vscode/package.json` | Version bumped `0.6.3` → `0.7.0` |
| `pycharm/build.gradle.kts` | Version bumped `0.6.3` → `0.7.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.6.3` → `0.7.0` |
| `vscode/FEATURES.md` | Section 4 intro updated; Left/Right (4.1) and Higher or Lower (4.4) status set to `[x]` |
| `README.md` | Install filenames and current release updated to `0.7.0` |
| `vscode/README.md` | Install filenames updated to `0.7.0` |
| `pycharm/README.md` | Install filenames updated to `0.7.0` |
| `.opencode/skills/integration-testing/SKILL.md` | New skill: always write integration tests when adding new features |

### Updated constants (v0.7.0, gameEngine.ts / Constants.kt)

```
MINIGAME_INTERACTIVE_WIN_BASE:      Int = 10   // base happiness added on interactive minigame win
MINIGAME_INTERACTIVE_WIN_BONUS_MIN: Int = 5    // minimum random bonus on top of base (win total: 15–25)
MINIGAME_INTERACTIVE_WIN_BONUS_MAX: Int = 15   // maximum random bonus on top of base
MINIGAME_INTERACTIVE_LOSE_PENALTY:  Int = 5    // consolation = WIN_BASE − LOSE_PENALTY = 10 − 5 = +5
```

---

## v0.6.3 — previous

### Changes from v0.6.2

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.js` | BUGFIX-026: `GRAVITY` raised `60 → 500` px/s²; `HOP_IMPULSE` scaled `−60 → −175` px/s so hop height (~30 px) is preserved with the new gravity |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored from `vscode/media/sidebar.js` (identical file) |
| `vscode/package.json` | Version bumped `0.6.2` → `0.6.3` |
| `pycharm/build.gradle.kts` | Version bumped `0.6.2` → `0.6.3` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.6.2` → `0.6.3` |
| `BUGFIXES.md` | Added BUGFIX-026 (gravity too slow) |
| `README.md` | Install filenames updated to `0.6.3` |
| `vscode/README.md` | Install filenames updated to `0.6.3` |
| `pycharm/README.md` | Install filenames updated to `0.6.3` |

### Updated constants (v0.6.3, sidebar.js)

```
GRAVITY:      500   // px/s² — was 60; falls full 96 px canvas in ~0.62 s (was 1.79 s)
HOP_IMPULSE: -175   // px/s upward — was -60; preserves ~30 px hop height with new gravity
```

---

## v0.6.2 — previous

### Changes from v0.6.0

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.6.0` → `0.6.2` |
| `pycharm/build.gradle.kts` | Version bumped `0.6.0` → `0.6.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.6.0` → `0.6.2` |
| `vscode/media/sidebar.js` | BUGFIX-024: hop guard tightened to `petVy >= 0` (no hops on upward bounce frames); mood guard `lastState.mood === "happy"` removed so all moods can hop; BUGFIX-025: `fell_asleep` event saves `petX` to `localStorage`; first-load block restores `petX` from `localStorage` when state is sleeping; sleeping movement block explicitly zeros `petVx`, `petVy`, sets `petY = floorY`; `STAGE_BASE_SPEED_PPS` baby raised `12→22`, child raised `20→35`; wander wall-pause block removed; `petVx===0` guard added before wander direction assignment |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored from `vscode/media/sidebar.js` (identical file) |
| `BUGFIXES.md` | Added BUGFIX-024 (hop stacking) and BUGFIX-025 (sleep drift to centre) |
| `README.md` | Install filenames updated to `0.6.2` |
| `vscode/README.md` | Install filenames updated to `0.6.2` |
| `pycharm/README.md` | Install filenames updated to `0.6.2` |

### Updated constants (v0.6.2, sidebar.js)

```
STAGE_BASE_SPEED_PPS.baby:  22   // was 12
STAGE_BASE_SPEED_PPS.child: 35   // was 20
```

---

## v0.6.0 — previous

### Changes from v0.5.2

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.5.2` → `0.6.0`; added `gotchi.petStageHeight` (default 96) and `gotchi.reducedMotion` (default false) settings |
| `pycharm/build.gradle.kts` | Version bumped `0.5.2` → `0.6.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.5.2` → `0.6.0` |
| `vscode/media/sidebar.html` | Canvas `height` attribute changed to `{{stageHeight}}` placeholder; `data-reduced-motion="{{reducedMotion}}"` added to `<body>` |
| `vscode/media/sidebar.js` | Full rewrite: delta-time physics (`petVx`/`petVy` in px/s), 2D gravity and floor bounce, continuous rAF loop, mood-based locomotion, stage-based speed constants, idle wandering with random pauses, happy hops every 4 s, egg rocking (rotation), sleeping breath bob, snack-item targeting, reaction queue (`fed_meal`, `fed_snack`, `played`, `fell_asleep`, `woke_up`, `scolded`, `praised`, `evolved`, `poop_appeared`, `became_sick`, `healed`), reduced-motion static fallback |
| `vscode/src/sidebarProvider.ts` | `buildHtml()` injects `{{stageHeight}}` and `{{reducedMotion}}` from settings; config change listener updated to watch both new settings |
| `pycharm/src/main/resources/webview/sidebar.html` | Same `{{stageHeight}}` and `data-reduced-motion="{{reducedMotion}}"` placeholder changes mirrored |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored from `vscode/media/sidebar.js` (identical file) |
| `pycharm/src/main/kotlin/com/gotchi/GotchiSettings.kt` | Added `petStageHeight: Int = 96` and `reducedMotion: Boolean = false` fields + property accessors |
| `pycharm/src/main/kotlin/com/gotchi/GotchiConfigurable.kt` | Added "Pet stage height (px)" spinner (row 10) and "Reduced motion" checkbox (row 11); filler `JPanel` moved to row 12; `isModified()`, `apply()`, `reset()` updated |
| `pycharm/src/main/kotlin/com/gotchi/GotchiBrowserPanel.kt` | `buildHtml()` reads `petStageHeight` and `reducedMotion` from settings; injects `{{stageHeight}}` and `{{reducedMotion}}` |
| `vscode/FEATURES.md` | Features 5.1–5.8 marked `[x]`; `gotchi.reducedMotion` and `gotchi.petStageHeight` rows in Settings Reference updated to `[x]` |
| `.opencode/skills/git-workflow/SKILL.md` | Added "commit after every todo item" rule to Commit style section |
| `README.md` | Install filenames updated to `0.6.0` |
| `vscode/README.md` | Install filenames updated to `0.6.0` |
| `pycharm/README.md` | Install filenames updated to `0.6.0` |

### New settings (v0.6.0)

```
gotchi.petStageHeight:  number  = 96     // canvas stage height in px (range 60–200)
gotchi.reducedMotion:   boolean = false  // disable rAF animation loop; static draw only
```

### New constants (v0.6.0, sidebar.js)

```
STAGE_BASE_SPEED_PPS = { egg:0, baby:12, child:20, teen:30, adult:28, senior:15 }
MOOD_MULTIPLIER       = { happy:1.5, neutral:1.0, sad:0.4 }
GRAVITY               = 60   // px/s²
HOP_IMPULSE           = -60  // px/s upward
HOP_INTERVAL          = 4.0  // seconds between happy hops
BOUNCE_COEFF          = 0.25 // floor bounce damping
BOUNCE_MIN            = 2    // px/s — zero out vy below this
```

---

## v0.5.2 — previous

### Changes from v0.5.1

| File | What changed |
|------|-------------|
| `vscode/package.json` | Version bumped `0.5.1` → `0.5.2`; added `gotchi.customPrimaryColor`, `gotchi.customSecondaryColor`, `gotchi.customBackgroundColor` settings |
| `pycharm/build.gradle.kts` | Version bumped `0.5.1` → `0.5.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.5.1` → `0.5.2` |
| `vscode/src/sidebarProvider.ts` | `buildHtml()` reads 3 custom colour settings and injects them as CSS vars via `{{customColorsStyle}}` placeholder; config listener expanded to watch the 3 new settings |
| `vscode/media/sidebar.html` | `{{customColorsStyle}}` placeholder added after `<link>` tag; "Custom" button added to colour picker row |
| `vscode/media/sidebar.js` | `getPalette(colorKey)` helper added after `COLOR_PALETTES`; `drawSprite` updated to call `getPalette(state.color)` instead of `COLOR_PALETTES[state.color]` |
| `pycharm/src/main/resources/webview/sidebar.html` | "Custom" button added to colour picker row |
| `pycharm/src/main/resources/webview/sidebar.js` | `getPalette(colorKey)` helper added; `drawSprite` updated to call `getPalette(state.color)` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiSettings.kt` | Added `customPrimaryColor`, `customSecondaryColor`, `customBackgroundColor` fields with defaults `#ff8c00`, `#ffffff`, `#1a1a2e` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiConfigurable.kt` | Added 3 `ColorPanel` fields; new rows 2–4 in settings UI for custom body/details/background colours; `isModified()`, `apply()`, `reset()` updated |
| `pycharm/src/main/kotlin/com/gotchi/GotchiBrowserPanel.kt` | `buildHtml()` reads 3 custom colour settings and appends CSS vars to the inline style block |
| `vscode/FEATURES.md` | Added custom colour scheme rows to Section 12 settings table |
| `README.md` | Install filenames updated to `0.5.2` |
| `vscode/README.md` | Install filenames updated to `0.5.2` |
| `pycharm/README.md` | Install filenames updated to `0.5.2` |

### New settings (v0.5.2)

```
gotchi.customPrimaryColor:    string = "#ff8c00"  // pet body colour for "custom" palette
gotchi.customSecondaryColor:  string = "#ffffff"  // pet eyes/details colour for "custom" palette
gotchi.customBackgroundColor: string = "#1a1a2e"  // canvas background colour for "custom" palette
```

---

## v0.5.1 — previous

### Changes from v0.5.0

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | `BABY_DURATION_TICKS` 10 min → 28 min; `CHILD_DURATION_TICKS` 1 hr → 90 min; `TEEN_DURATION_TICKS` 3 hr → 6 hr; added `ADULT_DURATION_TICKS = 16 hr`; `SENIOR_NATURAL_DEATH_AGE_DAYS` 240 → 365; `EVOLUTION_DAY_THRESHOLDS` updated (baby 2.388→5.988, child 14.388→23.988, teen 50.388→95.988) and `adult: 287.988` added; `NEXT_STAGE_MAP` entry `adult: "senior"` added (auto adult→senior promotion) |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Same threshold, duration, and death-age changes mirrored from TypeScript |
| `vscode/media/sidebar.js` | `GAME_DAYS_PER_YEAR = 365` constant added; `formatAge()` helper added; 4 age display calls updated to use `formatAge()` |
| `pycharm/src/main/resources/webview/sidebar.js` | Same `GAME_DAYS_PER_YEAR`, `formatAge()`, and 4 age display changes mirrored |
| `pycharm/src/main/kotlin/com/gotchi/GotchiToolWindow.kt` | Gear (⚙) button added to tool-window title bar via `setTitleActions`; opens Settings → Tools → Gotchi |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Description updated to mention gear button and settings panel |
| `vscode/tests/unit/gameEngine.test.ts` | Updated `dayTimer` seed values for baby/child/teen/adult progression tests; added adult→senior auto-promotion test; updated `checkOldAgeDeath` age assertions (240→365, 239→364); `SENIOR_NATURAL_DEATH_AGE_DAYS is 365` assertion updated |
| `vscode/package.json` | Version bumped `0.5.0` → `0.5.1` |
| `pycharm/build.gradle.kts` | Version bumped `0.5.0` → `0.5.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.5.0` → `0.5.1` |
| `vscode/FEATURES.md` | Section 2.1 stage table updated: Duration column changed from real-time to game days; Senior row updated; footnote prose updated |
| `DEV_NOTES.md` | Constants table: `TICKS_PER_GAME_DAY_AWAKE` 600→50, `TICKS_PER_GAME_DAY_SLEEPING` 480→40; `EVOLUTION_DAY_THRESHOLDS` block updated with new values and adult entry; per-stage tables rewritten with game-day milestone column; senior death note updated ≥20→≥365 |
| `README.md` | Install filenames updated to `0.5.1` |
| `vscode/README.md` | Install filenames updated to `0.5.1` |
| `pycharm/README.md` | Install filenames updated to `0.5.1` |
| `vscode/src/gameEngine.ts` | BUGFIX-023: moved `consecutiveSnacks` increment from `startSnack` into `consumeSnack`; sickness now fires when the 3rd snack is physically eaten, not when the 3rd snack button is pressed |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | BUGFIX-023: same `consecutiveSnacks` increment move mirrored from TypeScript |
| `vscode/tests/unit/gameEngine.test.ts` | BUGFIX-023: renamed `startSnack` "increments consecutiveSnacks" test; updated `consumeSnack` sickness seeds from 3→2; removed stale `snacksGivenThisCycle: 0` resets from integration test |
| `BUGFIXES.md` | Added BUGFIX-023 |

### Updated constants (v0.5.1)

```
BABY_DURATION_TICKS:            28 * TICKS_PER_MINUTE   // was 10 min
CHILD_DURATION_TICKS:           90 * TICKS_PER_MINUTE   // was 1 hr
TEEN_DURATION_TICKS:            6 * TICKS_PER_HOUR       // was 3 hr
ADULT_DURATION_TICKS:           16 * TICKS_PER_HOUR      // new
SENIOR_NATURAL_DEATH_AGE_DAYS:  365                      // was 240
EVOLUTION_DAY_THRESHOLDS.baby:  5.988                    // was 2.388
EVOLUTION_DAY_THRESHOLDS.child: 23.988                   // was 14.388
EVOLUTION_DAY_THRESHOLDS.teen:  95.988                   // was 50.388
EVOLUTION_DAY_THRESHOLDS.adult: 287.988                  // new
GAME_DAYS_PER_YEAR (sidebar.js display): 365             // new
```

---

## v0.4.3 — previous

### Changes from v0.4.2

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | BUGFIX-020: poop accumulation and sick-from-poop guards both now require `!isIdle`; removed poop while-loop from `applyOfflineDecay` (no poops when IDE is closed); BUGFIX-021: `feedSnack` split into `startSnack` (button-press phase — increments counters, emits `snack_placed`) and `consumeSnack` (eat phase — applies stat effects, emits `fed_snack`) |
| `vscode/src/sidebarProvider.ts` | Import updated from `feedSnack` → `startSnack, consumeSnack`; `"feed"` snack branch calls `startSnack`; new `"snack_consumed"` command case calls `consumeSnack` |
| `vscode/media/sidebar.js` | Snack floor item spawns on `snack_placed` (was `fed_snack`); pet-reaches-snack collision now also sends `snack_consumed` to host; `"snack_placed": ""` label added to `humaniseEvent`; `appendEvents` skips entries with empty labels |
| `vscode/tests/unit/gameEngine.test.ts` | `feedSnack` import replaced with `startSnack` + `consumeSnack`; `describe("feedSnack")` replaced with `describe("startSnack")` + `describe("consumeSnack")`; integration test updated to two-step snack model |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | BUGFIX-020: same two poop/idle guards as TypeScript; BUGFIX-021: `feedSnack` split into `startSnack` + `consumeSnack` (mirroring TS exactly) |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | `"feed"` snack branch calls `startSnack`; new `"snack_consumed"` case calls `consumeSnack` |
| `pycharm/src/main/resources/webview/sidebar.js` | Same four changes as VS Code sidebar.js |
| `vscode/package.json` | Version bumped `0.4.2` → `0.4.3` |
| `pycharm/build.gradle.kts` | Version bumped `0.4.2` → `0.4.3` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bumped `0.4.2` → `0.4.3` |
| `BUGFIXES.md` | Added BUGFIX-020 and BUGFIX-021 |
| `README.md` | Install filenames updated to `0.4.3` |
| `vscode/README.md` | Install filenames updated to `0.4.3` |
| `pycharm/README.md` | Install filenames updated to `0.4.3` |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | BUGFIX-022 (part 1): replaced 9 Elvis-operator occurrences for `activeAttentionCall` with explicit null-checks so `null` (the clear-call intent) is no longer swallowed by `?:` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | BUGFIX-022 (part 2): added `ReentrantLock` (`stateLock`) guarding all reads/writes of `currentState`/`currentHighScore`/`mealsGivenThisCycle`; `onTick`, `handleCommand`, `triggerCodeActivity` hold the lock while updating state; `broadcastState` snapshots under the lock to eliminate tick/command race |
| `BUGFIXES.md` | Added BUGFIX-022 |

---

## v0.4.2 — previous

### Changes from v0.4.0

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | BUGFIX-017: `low_energy` expiry penalty changed from `energy −10` to `happiness −10`; BUGFIX-018: `critical_health` expiry now also penalises `happiness −10`; `ATTENTION_CALL_RESPONSE_TICKS` reduced 50 → 20 (5 min → 2 min); `tick()` 4th param `attentionCallsEnabled` added; two-guard structure: Step 0 counters and Steps 1–3 each wrapped in `if (attentionCallsEnabled)`, stat decay outside both guards |
| `vscode/src/extension.ts` | Removed static `IDLE_THRESHOLD_MS`/`IDLE_DEEP_THRESHOLD_MS` module-level constants and `IDLE_THRESHOLD_SECONDS`/`IDLE_DEEP_THRESHOLD_SECONDS` imports; idle thresholds now read dynamically from `gotchi.idleThresholdSeconds` / `gotchi.idleDeepThresholdSeconds` settings on every tick; `enableAttentionCalls` read from settings and passed to `tick()` |
| `vscode/package.json` | Added `gotchi.enableAttentionCalls` (boolean, default `true`), `gotchi.idleThresholdSeconds` (integer, default 60, min 10), `gotchi.idleDeepThresholdSeconds` (integer, default 600, min 30) settings |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | BUGFIX-017 and BUGFIX-018 penalties mirrored; `ATTENTION_CALL_RESPONSE_TICKS` 50 → 20; `tick()` `attentionCallsEnabled` param added; same two-guard structure as TypeScript |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | `ATTENTION_CALL_RESPONSE_TICKS` reduced 50 → 20; comment updated to "20 × 6 s = 2 min" |
| `pycharm/src/main/kotlin/com/gotchi/GotchiSettings.kt` | Renamed `enableAttentionNotifications` → `enableAttentionCalls`; added `idleThresholdSeconds: Int = 60` and `idleDeepThresholdSeconds: Int = 600` to `State` and as top-level delegated properties |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | `isIdle()` and `isDeepIdle()` now read from `GotchiSettings` instead of hardcoded constants; `onTick()` reads `enableAttentionCalls` and passes to `tick()`; `broadcastState()` attention notification block guarded with `enableAttentionCalls` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiConfigurable.kt` | Added `JCheckBox` for `enableAttentionCalls`; `JSpinner` (min 10, step 10, max 3600) for `idleThresholdSeconds`; `JSpinner` (min 30, step 30, max 7200) for `idleDeepThresholdSeconds`; wired into `isModified()`, `apply()`, `reset()` |
| `vscode/FEATURES.md` | `low_energy` expiry penalty updated; `critical_health` expiry updated; `ATTENTION_CALL_RESPONSE_TICKS` note updated 50 → 20; response window prose updated 5-min → 2-min; settings table updated: `enableAttentionNotifications` replaced by `enableAttentionCalls`; `idleThresholdSeconds` and `idleDeepThresholdSeconds` rows added |
| `BUGFIXES.md` | Added BUGFIX-017 and BUGFIX-018 |
| `README.md` | Install filenames updated to `0.4.1` |
| `vscode/README.md` | Install filenames updated to `0.4.1` |
| `pycharm/README.md` | Install filenames updated to `0.4.1` |

### Updated constants (v0.4.1)

```
ATTENTION_CALL_RESPONSE_TICKS: Int = 20   // was 50 (5 min), now 2 min (20 × 6 s)
```

---

## v0.4.0

### Changes from v0.3.2

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | Added `AttentionCallType`, 16 new constants, 7 new `PetState` fields; full attention-call tick logic (Steps 0–3), `logChance()` helper; all 8 actions updated with response detection |
| `vscode/src/extension.ts` | Fires `showWarningMessage` for each `attention_call_*` event; "Open Gotchi" button focuses the sidebar |
| `vscode/media/sidebar.js` | 24 new `humaniseEvent()` entries (8× fired, 8× answered, 8× expired) |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | 16 new attention-call constants added |
| `pycharm/src/main/kotlin/com/gotchi/engine/PetState.kt` | 7 new attention-call fields added after `snacksGivenThisCycle` |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | Full attention-call logic mirrored from TypeScript; `logChance()` helper, `AnsweredCall` data class, `answerAttentionCall()` helper, all 8 actions updated |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | Fires `Notifications.Bus` balloon for each `attention_call_*` event; "Open Gotchi" action focuses Gotchi tool window |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPersistence.kt` | `RawPetState` extended with 7 new nullable fields; `sanitise()` defaults added; `toRaw()` updated |
| `pycharm/src/main/resources/webview/sidebar.js` | 24 new `humaniseEvent()` entries (mirrored from VS Code) |
| `pycharm/src/main/resources/META-INF/plugin.xml` | `notificationGroup` registered for "Gotchi Attention Calls"; version `0.3.2` → `0.4.0` |
| `vscode/package.json` | Version `0.3.2` → `0.4.0` |
| `pycharm/build.gradle.kts` | Version `0.3.2` → `0.4.0` |
| `vscode/FEATURES.md` | Section 3.1 attention-call rows updated to `[x]`; thresholds and response table added |
| `README.md` | Install filenames updated to `0.4.0` |
| `vscode/README.md` | Install filenames updated to `0.4.0` |
| `pycharm/README.md` | Install filenames updated to `0.4.0` |

### New constants (v0.4.0)

```
ATTENTION_CALL_RESPONSE_TICKS:      number/Int = 50     // 5 active min (50 × 6 s)
ATTENTION_HUNGER_THRESHOLD:         number/Int = 25
ATTENTION_UNHAPPINESS_THRESHOLD:    number/Int = 40
ATTENTION_ENERGY_THRESHOLD:         number/Int = 20
ATTENTION_HEALTH_THRESHOLD:         number/Int = 50
ATTENTION_ANSWER_COOLDOWN_TICKS:    number/Int = 50     // 5 min cooldown after answered
ATTENTION_EXPIRY_COOLDOWN_TICKS:    number/Int = 20     // 2 min cooldown after expired
ATTENTION_EXPIRY_STAT_PENALTY:      number/Int = 10
GIFT_PRAISE_HAPPINESS_BOOST:        number/Int = 15
NEGLECT_DECAY_TICK_INTERVAL:        number/Int = 300    // neglectCount -1 every 30 min
POOP_CALL_BASE_CHANCE:              number/float = 0.03
POOP_CALL_MAX_CHANCE:               number/float = 0.12
MISBEHAVIOUR_BASE_CHANCE:           number/float = 0.005
MISBEHAVIOUR_MAX_CHANCE:            number/float = 0.08
GIFT_BASE_CHANCE:                   number/float = 0.002
GIFT_MAX_CHANCE:                    number/float = 0.05
```

### New PetState fields (v0.4.0)

```
activeAttentionCall:        string | null       // currently firing call type, or null
attentionCallActiveTicks:   number/Int          // active (non-idle) ticks since call fired
attentionCallCooldowns:     Map<string, Int>    // per-type ticks remaining on cooldown
neglectCount:               number/Int          // cumulative unanswered calls
ticksWithUncleanedPoop:     number/Int          // ticks poop has sat uncleaned
ticksSinceLastMisbehaviour: number/Int          // ticks since last misbehaviour call
ticksSinceLastGift:         number/Int          // ticks since last gift call
```

---

## v0.3.2

### Changes from v0.3.1

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.html` | Removed Weight `stat-row` from stats panel |
| `pycharm/src/main/resources/webview/sidebar.html` | Mirrored: removed Weight `stat-row` |
| `vscode/media/sidebar.css` | Removed `.bar-fill.weight` rule |
| `pycharm/src/main/resources/webview/sidebar.css` | Mirrored: removed weight bar colour rule |
| `vscode/media/sidebar.js` | Removed `barWeight` ref and `setBar(barWeight, ...)` call |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored: removed `barWeight` ref and `setBar` call |
| `vscode/src/statusBar.ts` | Added `Weight: N` to status bar tooltip (visible on hover) |
| `pycharm/src/main/kotlin/com/gotchi/GotchiStatusWidget.kt` | Mirrored: added `weight: N` to tooltip string |
| `vscode/package.json` | Version `0.3.1` → `0.3.2` |
| `pycharm/build.gradle.kts` | Version `0.3.1` → `0.3.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version `0.3.1` → `0.3.2` |
| `README.md` | Install filenames updated to `0.3.2` |
| `vscode/README.md` | Install filenames updated to `0.3.2` |
| `pycharm/README.md` | Install filenames updated to `0.3.2` |

---

## v0.3.1

### Changes from v0.3.0

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.js` | Removed `Wt: N` from info line — weight is now a hidden mechanic; `moodText()` now shows `Zzz… (feeling sick)` when both sleeping and sick simultaneously; added Weight stat bar (purple) to stats panel; `barWeight` ref wired up |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored: removed `Wt: N`; combined sleeping+sick mood label; added Weight stat bar |
| `vscode/media/sidebar.html` | Added Weight `stat-row` after Health |
| `pycharm/src/main/resources/webview/sidebar.html` | Mirrored: added Weight `stat-row` |
| `vscode/media/sidebar.css` | Added `.bar-fill.weight { background: #a78bfa }` |
| `pycharm/src/main/resources/webview/sidebar.css` | Mirrored: added weight bar colour |
| `vscode/src/gameEngine.ts` | Initial weight `5` → `40`; `FEED_MEAL_WEIGHT_GAIN` `1` → `2`; `FEED_SNACK_WEIGHT_GAIN` `2` → `5`; added `POOP_WEIGHT_LOSS=5`; poop event now calls `clampWeight(weight - POOP_WEIGHT_LOSS)` and `checkWeightTierEvents` |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | Mirrored: initial weight `5` → `40`; poop weight loss logic |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | `FEED_MEAL_WEIGHT_GAIN` `1` → `2`; `FEED_SNACK_WEIGHT_GAIN` `2` → `5`; added `POOP_WEIGHT_LOSS=5` |
| `vscode/package.json` | Version `0.3.0` → `0.3.1` |
| `pycharm/build.gradle.kts` | Version `0.3.0` → `0.3.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version `0.3.0` → `0.3.1` |
| `README.md` | Install filenames updated to `0.3.1` |
| `vscode/README.md` | Install filenames updated to `0.3.1` |
| `pycharm/README.md` | Install filenames updated to `0.3.1` |

---

## v0.3.0

### Changes from v0.2.2

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | Added weight system: `PLAY_WEIGHT_LOSS=3`, `WEIGHT_DECAY_TICK_INTERVAL`, `WEIGHT_HAPPINESS_HIGH_THRESHOLD=66`, `WEIGHT_HAPPINESS_LOW_THRESHOLD=17`, `WEIGHT_HAPPINESS_DEBUFF_MULTIPLIER=1.5`, `WEIGHT_SLIGHTLY_FAT_THRESHOLD=50`, `WEIGHT_OVERWEIGHT_THRESHOLD=80`; `weightTierOf()` and `checkWeightTierEvents()` helpers; `tick()` applies weight-based happiness multiplier and passive weight decay; `feedMeal()`, `feedSnack()`, `play()` call `checkWeightTierEvents`; play now loses 3 weight (was 1) |
| `vscode/media/sidebar.js` | Info line now shows `Wt: N`; added `STAGE_BODY_HEIGHT_MULTS` lookup table; added `weightWidthMultiplier()` helper; `animationLoop()` and `resizeCanvas()` use weight-scaled `bWidth` for `maxX`; `drawSprite()` rewritten with per-stage shapes (egg=ellipse, baby=oversized eyes, child=normal, teen/adult/senior=head+torso+shoulder bumps); added 5 weight event strings to `humaniseEvent()` |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Mirrored all weight system constants from `gameEngine.ts` |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | Mirrored all weight system logic from `gameEngine.ts` |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored all `sidebar.js` changes: info line weight, `STAGE_BODY_HEIGHT_MULTS`, `weightWidthMultiplier()`, `animationLoop`/`resizeCanvas` `maxX` fix, `drawSprite()` rewrite, 5 weight event strings in `humaniseEvent()` |
| `vscode/package.json` | Version `0.2.2` → `0.3.0` |
| `pycharm/build.gradle.kts` | Version `0.2.2` → `0.3.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version `0.2.2` → `0.3.0` |
| `vscode/FEATURES.md` | Section 6.1 weight rows updated to `[x]`; play weight-loss note updated to −3 |
| `DEV_NOTES.md` | Sprite Rendering Notes updated for weight system and per-stage shapes; weight event strings documented |
| `README.md` | Version reference and install filenames updated to `0.3.0` |
| `vscode/README.md` | Install filenames updated to `0.3.0` |
| `pycharm/README.md` | Install filenames updated to `0.3.0` |

### New constants (v0.3.0)

```
PLAY_WEIGHT_LOSS:                    number/Int = 3      // weight lost per play (was 1)
WEIGHT_DECAY_TICK_INTERVAL:          number/Int = 10     // passive -1 weight every 10 ticks (1/min)
WEIGHT_HAPPINESS_HIGH_THRESHOLD:     number/Int = 66     // >66 weight → happiness decays 1.5× faster
WEIGHT_HAPPINESS_LOW_THRESHOLD:      number/Int = 17     // <17 weight → happiness decays 1.5× faster
WEIGHT_HAPPINESS_DEBUFF_MULTIPLIER:  number/float = 1.5  // multiplier applied to happiness decay rate
WEIGHT_SLIGHTLY_FAT_THRESHOLD:       number/Int = 50     // >50 → sprite 1.25× wider
WEIGHT_OVERWEIGHT_THRESHOLD:         number/Int = 80     // >80 → sprite 1.5× wider; event fires
```

---

## v0.2.2

### Changes from v0.2.1

| File | What changed |
|------|-------------|
| `vscode/src/extension.ts` | BUGFIX-015: moved `markActivity` definition above `SidebarProvider` construction; passed as 6th constructor argument |
| `vscode/src/sidebarProvider.ts` | BUGFIX-015: added `markActivity: () => void` constructor param; called at top of `handleWebviewMessage`; added `"user_activity"` case that resets idle and returns without state change |
| `vscode/media/sidebar.js` | BUGFIX-015: added throttled `mousemove` listener (at most once per 30 s) posting `{ command: "user_activity" }` to host |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | BUGFIX-015: `lastActivityTime` reset at top of `handleCommand`; added `"user_activity"` case that returns without state change |
| `pycharm/src/main/resources/webview/sidebar.js` | BUGFIX-015: same throttled `mousemove` listener as VS Code, using `window.__vscodeSendMessage` |
| `vscode/package.json` | Version `0.2.1` → `0.2.2` |
| `pycharm/build.gradle.kts` | Version `0.2.1` → `0.2.2` |
| `pycharm/gradle.properties` | `pluginVersion` `0.2.1` → `0.2.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version `0.2.1` → `0.2.2` |
| `vscode/FEATURES.md` | Section 8.1 updated: sidebar interactions now listed as idle-reset sources |
| `DEV_NOTES.md` | Message Protocol table: added `user_activity` command row; added "Idle State Transitions" section documenting what resets the idle clock in each IDE and what triggers wake from sleep |
| `BUGFIXES.md` | Added BUGFIX-015 |
| `README.md` | Version reference and install filenames updated to `0.2.2` |
| `vscode/README.md` | Install filenames updated to `0.2.2` |
| `pycharm/README.md` | Install filenames updated to `0.2.2` |

---

## v0.2.1

### Changes from v0.2.0

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | BUGFIX-014: moved `energy` decay inside `decayThisTick` guard so energy is throttled during idle like hunger/happiness; added `EXHAUSTION_HEALTH_DAMAGE_PER_TICK = 2`; added `SLEEP_DECAY_TICK_INTERVAL = 5`; exhaustion damage block: when `energy === 0 && !sleeping` health loses 2/tick and `"exhaustion_damage"` event fires; sleep decay block: on every 5th sleeping tick hunger and happiness each lose 1 |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | Mirrored all three changes from `gameEngine.ts` above |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Added `EXHAUSTION_HEALTH_DAMAGE_PER_TICK = 2` and `SLEEP_DECAY_TICK_INTERVAL = 5` |
| `vscode/media/sidebar.js` | Added `"exhaustion_damage"` label to `humaniseEvent()` |
| `pycharm/src/main/resources/webview/sidebar.js` | Added `"exhaustion_damage"` label to `humaniseEvent()` |
| `vscode/tests/unit/gameEngine.test.ts` | Renamed sleeping decay test to "not a 5th-tick" variant; added "every 5th sleeping tick" test; added "tick — energy exhaustion health damage" suite (3 tests); added 2 idle energy throttle tests |
| `vscode/package.json` | Version `0.2.0` → `0.2.1` |
| `pycharm/build.gradle.kts` | Version `0.2.0` → `0.2.1` |
| `pycharm/gradle.properties` | `pluginVersion` `0.2.0` → `0.2.1` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version `0.2.0` → `0.2.1` |
| `vscode/FEATURES.md` | Section 8.1 updated: energy throttle noted; section 9 updated: exhaustion damage and sleep decay rows added |
| `DEV_NOTES.md` | Stat Decay Rates: idle decay note updated for energy; sleep decay and exhaustion damage subsections added |
| `BUGFIXES.md` | Added BUGFIX-014: energy decay not throttled during idle |
| `README.md` | Version reference and install filenames updated to `0.2.1` |

### New constants (v0.2.1)

```
EXHAUSTION_HEALTH_DAMAGE_PER_TICK: number/Int = 2   // health lost per tick when energy is 0 and awake
SLEEP_DECAY_TICK_INTERVAL: number/Int = 5            // every Nth sleeping tick hunger/happiness decay by 1
```

---

## v0.2.0

### Changes from v0.1.4

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | Added `IDLE_DEEP_THRESHOLD_SECONDS = 600` and `IDLE_STAT_FLOOR = 20`; added `wasDeepIdle` to `PetState`; `tick()` gains `isDeepIdle` param; deep-idle stat floor (hunger/happiness capped at 20); aging stops entirely when deep idle; `went_deep_idle` event fires once on transition; `applyOfflineDecay` no longer advances `dayTimer`/`ageDays` (aging stops when IDE closed) |
| `vscode/src/extension.ts` | Imports `IDLE_DEEP_THRESHOLD_SECONDS`; derives `IDLE_DEEP_THRESHOLD_MS`; computes `deepIdle` flag and passes to `tick()` |
| `vscode/media/sidebar.js` | Added `"went_deep_idle"` label to `humaniseEvent()` |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Added `IDLE_DEEP_THRESHOLD_MS = 600_000L` and `IDLE_STAT_FLOOR = 20` |
| `pycharm/src/main/kotlin/com/gotchi/engine/PetState.kt` | Added `val wasDeepIdle: Boolean` |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | `tick()` gains `isDeepIdle` param; deep-idle stat floor; aging stops when deep idle; `went_deep_idle` event; `applyOfflineDecay` preserves `dayTimer`/`ageDays` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPersistence.kt` | `RawPetState.wasDeepIdle: Boolean?`; `sanitise()` default `false`; `toRaw()` includes field |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | Added `isDeepIdle()` helper; `onTick()` passes `isDeepIdle()` to `tick()` |
| `pycharm/src/main/resources/webview/sidebar.js` | Added `"went_deep_idle"` label to `humaniseEvent()` |
| `vscode/package.json` | Version `0.1.4` → `0.2.0` |
| `pycharm/build.gradle.kts` | Version `0.1.4` → `0.2.0` |
| `pycharm/gradle.properties` | `pluginVersion` `0.1.4` → `0.2.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version `0.1.4` → `0.2.0` |
| `vscode/FEATURES.md` | Section 8.1 updated with deep-idle constants and behaviour |
| `DEV_NOTES.md` | Idle decay section updated: deep idle threshold, stat floor, aging stop, IDE-closed aging stop |
| `README.md` | Version reference and install filenames updated to `0.2.0` |

### New constants (v0.2.0)

```
IDLE_DEEP_THRESHOLD_SECONDS: number = 600   // 10 min (VS Code)
IDLE_DEEP_THRESHOLD_MS: Long = 600_000      // 10 min (PyCharm)
IDLE_STAT_FLOOR: number/Int = 20            // hunger/happiness floor during deep idle
```

### New PetState fields (v0.2.0)

```
wasDeepIdle: boolean   // tracks deep-idle transition; prevents repeated events
```

---

## v0.1.4

### Changes from v0.1.3

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | `IDLE_THRESHOLD_SECONDS` 300 → 60 (5 min → 1 min) |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | `IDLE_THRESHOLD_MS` 300_000 → 60_000 (5 min → 1 min) |
| `vscode/FEATURES.md` | Idle threshold note updated to 60 s (1 min) |
| `vscode/package.json` | Version `0.1.3` → `0.1.4` |
| `pycharm/build.gradle.kts` | Version `0.1.3` → `0.1.4` |
| `pycharm/gradle.properties` | `pluginVersion` `0.1.3` → `0.1.4` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version `0.1.3` → `0.1.4` |

### Updated constants

```
IDLE_THRESHOLD_SECONDS: number = 60   // was 300 (5 min → 1 min)
IDLE_THRESHOLD_MS: Long = 60_000      // was 300_000
```

---

## v0.1.3

### Changes from v0.1.2

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | `TICK_INTERVAL_SECONDS` 5 → 6; added `IDLE_THRESHOLD_SECONDS = 300`, `IDLE_DECAY_TICK_DIVISOR = 10`; `tick()` gains `isIdle` param — skips hunger/happiness decay on 9 out of 10 ticks when idle; JSDoc comment corrected (÷ 6 s/tick = 600 ticks/day); `EVOLUTION_DAY_THRESHOLDS` tick-count comments updated for 6s ticks (24→20, 144→120, 864→720, 3024→2520) |
| `vscode/src/extension.ts` | Added `lastActivityMs`, `markActivity()`, four IDE activity listeners (`onDidChangeTextEditorSelection`, `onDidChangeTextDocument`, `onDidChangeWindowState`, `onDidChangeActiveTextEditor`); `tick()` call passes `isIdle` flag |
| `vscode/media/sidebar.js` | Fixed new-game screen refresh bug: dead-state tick guard prevents screen switching; `hasActiveGame` now true for dead state, false only on `needs_new_game`; Continue button routes to `"dead"` screen when pet is dead |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | `TICK_INTERVAL_SECONDS` 5 → 6; added `IDLE_THRESHOLD_MS = 300_000L`, `IDLE_DECAY_TICK_DIVISOR = 10`; `EVOLUTION_DAY_THRESHOLDS` tick-count comments updated (same corrections as TypeScript) |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | `tick()` gains `isIdle` param — same idle decay logic as TypeScript |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | Added AWT event listener for idle tracking (`lastActivityTime`, `awtActivityListener`); `isIdle()` helper; `onTick()` passes idle flag; listener removed in `dispose()` |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored all sidebar.js fixes |
| `vscode/tests/unit/gameEngine.test.ts` | `TICK_INTERVAL_SECONDS` assertion 5→6; poop boundary `239→199`, interval comment `240→200`; offline decay comment `≈ 20 ticks → ≈ 16 ticks` |
| `vscode/tests/unit/gameEngine.test.js` | Mirrored all test.ts changes |
| `DEV_NOTES.md` | Constants table updated (6s, 10 ticks/min, 600/480 ticks/day); poop prose updated; new **Stat Decay Rates** section added; evolution tick-count comments corrected; "ageDays is manual" simplification bullet replaced with accurate description |
| `BUGFIXES.md` | "5-second tick" → "6-second tick" |
| `vscode/FEATURES.md` | `tickIntervalSeconds` default 5→6; section 2.1 stage durations table updated with per-type `agingMultiplier` note; new section 8.1 **Idle Detection** added |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version bump; meal cap corrected 4→3; snack cap corrected 2→3 |
| `vscode/package.json` | Version `0.1.2` → `0.1.3` |
| `pycharm/build.gradle.kts` | Version `0.1.2` → `0.1.3` |
| `pycharm/gradle.properties` | `pluginVersion` corrected and bumped to `0.1.3` |
| `README.md` | Version reference updated to `v0.1.3`; install filenames updated to `0.1.3` |

---

## v0.1.2

### Changes from v0.1.1

| File | What changed |
|------|-------------|
| `vscode/src/sidebarProvider.ts` | Play bug fix: guard `applyMinigameResult` — only called when `play_refused_no_energy` is NOT in events, preventing happiness gain when play is refused |
| `pycharm/.../GotchiPlugin.kt` | Mirrored play bug fix: same `play_refused_no_energy` guard in `"play"` branch |
| `vscode/media/sidebar.js` | UI refresh fix: added `currentScreen` and `hasActiveGame` tracking; `showScreen()` sets `currentScreen`; message handler suppresses `renderState` while on setup screen with a live pet; initial screen changed from `"setup"` → `"game"`; Continue button wired to return to game screen |
| `vscode/media/sidebar.html` | Navigation redesign: added `<button id="btn-continue">` to setup screen (hidden until active game exists); `btn-new-game` label changed from "Start new game…" to "Menu" |
| `pycharm/.../sidebar.js` | Mirrored all sidebar.js changes |
| `pycharm/.../sidebar.html` | Mirrored all sidebar.html changes |
| `vscode/FEATURES.md` | Updated to reflect v0.1.0 and v0.1.1 actuals: meal cap (3), snack cap (3, resets on auto-wake), play energy feedback via event log; added sections 7.1 (Screen Navigation) and 7.2 (Humanised Event Log); fixed section 8/9 health drain rows; renumbered sections 7–14 |
| `vscode/package.json` | Version `0.1.1` → `0.1.2` |
| `pycharm/build.gradle.kts` | Version `0.1.1` → `0.1.2` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version `0.1.1` → `0.1.2` |
| `README.md` | Version reference `v0.1.1` → `v0.1.2` |
| `vscode/media/sidebar.js` | BUGFIX-011: added `pendingNewGame` flag — Hatch! now always transitions to game screen; BUGFIX-012: `hasActiveGame` cleared to `false` on death so Continue is hidden after pet dies |
| `vscode/media/sidebar.html` | Continue button moved above "New Gotchi" heading |
| `pycharm/.../sidebar.js` | Mirrored BUGFIX-011 and BUGFIX-012 sidebar.js changes |
| `pycharm/.../sidebar.html` | Continue button moved above "New Gotchi" heading |
| `pycharm/.../GotchiBrowserPanel.kt` | BUGFIX-013: added `onReady: () -> Unit = {}` constructor parameter; `onReady()` called from `onLoadEnd` after JS bridge injection so callers can push state once the page is guaranteed ready |
| `pycharm/.../GotchiToolWindow.kt` | BUGFIX-013: passes `onReady = { plugin.broadcastState() }` to `GotchiBrowserPanel` to eliminate JCEF page-load race condition |

---

## v0.1.1

### Changes from v0.1.0

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | `sickness_damage` event pushed each tick the sick health drain fires; snacks reset to 0 on `auto_woke_up` in `tick()` |
| `vscode/media/sidebar.js` | Added `humaniseEvent()` — all event log entries now show human-readable text using the pet's name; removed client-side play-button energy disable (engine `play_refused_no_energy` event handles it instead, showing e.g. "Buddy doesn't have enough energy to play!") |
| `pycharm/.../GameEngine.kt` | Mirrored `sickness_damage` event and snack reset on auto-wake |
| `pycharm/.../sidebar.js` | Mirrored all sidebar.js changes |

---

## v0.1.0

### Changes from v0.1.0

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | Added `agingMultiplier` to `PetTypeModifiers`; replaced `STAGE_DURATION_MAP` with `EVOLUTION_DAY_THRESHOLDS`; `checkStageProgression()` now gates on `dayTimer` instead of `ticksAlive`; `tick()` increments `dayTimer` by `agingMultiplier / TICKS_PER_DAY`; `applyOfflineDecay()` uses `agingMultiplier` for `dayTimer` advance; `SNACK_MAX_PER_CYCLE` raised `2 → 3`; `FEED_SNACK_HAPPINESS_BOOST` halved `10 → 5` |
| `vscode/media/sidebar.js` | Info-line now shows pet type: `Age: Xd \| stage \| Type \| N poops` |
| `vscode/tests/unit/gameEngine.test.ts` | Updated stage-progression tests to seed `dayTimer`; added 2 new dayTimer multiplier tests (bytebug faster, shellscript slower); updated `feedSnack` happiness assertion `50 → 45` |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Mirrored all engine constant changes: `agingMultiplier` per type, `EVOLUTION_DAY_THRESHOLDS`, `SNACK_MAX_PER_CYCLE = 3`, `FEED_SNACK_HAPPINESS_BOOST = 5` |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | Mirrored `checkStageProgression()`, `tick()` dayTimer line, `applyOfflineDecay()` |
| `pycharm/src/main/resources/webview/sidebar.js` | Info-line mirrored from VS Code: shows pet type |
| `vscode/package.json` | Version `1.0.0` → `0.1.0` |
| `pycharm/build.gradle.kts` | Version `1.0.0` → `0.1.0` |
| `pycharm/src/main/resources/META-INF/plugin.xml` | Version `1.0.0` → `0.1.0` |

### `agingMultiplier` values (v0.1.0)

| Type | Multiplier | Effect |
|------|-----------|--------|
| codeling | 1.0 | baseline |
| bytebug | 1.5 | ages 1.5× faster |
| pixelpup | 1.25 | ages 1.25× faster |
| shellscript | 0.75 | ages 0.75× slower |

### `EVOLUTION_DAY_THRESHOLDS` (v0.1.0, replaces `STAGE_DURATION_MAP`)

```ts
const EVOLUTION_DAY_THRESHOLDS: Record<string, number> = {
  egg:   0.033,  // ≈ tick 24 for codeling 1× (~2 min awake)
  baby:  0.199,  // ≈ tick 144 cumulative for codeling 1× (~12 min)
  child: 1.199,  // ≈ tick 864 cumulative for codeling 1× (~72 min)
  teen:  4.199,  // ≈ tick 3024 cumulative for codeling 1× (~252 min)
};
```

### Updated constants (v0.1.0)

```ts
SNACK_MAX_PER_CYCLE:         number = 3   // raised from 2; max snacks per wake cycle
FEED_SNACK_HAPPINESS_BOOST:  number = 5   // halved from 10; happiness gained per snack
FEED_MEAL_MAX_PER_CYCLE:     number = 3   // lowered from 4; max meals per wake cycle
```

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | `FEED_MEAL_MAX_PER_CYCLE` lowered `4 → 3` |
| `vscode/media/sidebar.js` | `var MEAL_MAX` lowered `4 → 3` (UI badge + button-disable) |
| `vscode/tests/unit/gameEngine.test.ts` | Updated meal cap tests to reflect cap of 3 |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | `FEED_MEAL_MAX_PER_CYCLE` lowered `4 → 3` |
| `pycharm/src/main/resources/webview/sidebar.js` | `var MEAL_MAX` lowered `4 → 3` (UI badge + button-disable) |

### High score on setup screen (v0.1.0)

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.html` | Added `<div id="setup-high-score">` + `<p id="setup-hs-stats">` inside `#setup-screen` |
| `vscode/media/sidebar.css` | Added `.setup-high-score` border/padding style |
| `vscode/media/sidebar.js` | Added `setupHighScore`/`setupHsStats` element refs; `latestHighScore` module-level variable; `renderSetupHighScore(hs)` function; `showScreen()` calls it when switching to setup; message handler caches `latestHighScore` and passes it to `renderState` |
| `pycharm/src/main/resources/webview/sidebar.html` | Mirrored VS Code HTML changes |
| `pycharm/src/main/resources/webview/sidebar.css` | Mirrored VS Code CSS changes |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored all VS Code JS changes |

### BUGFIX: high score not shown on setup screen after VS Code restart (v0.1.0)

Root cause: `postState` was called during activation before the webview panel was
visible — `webviewView` was `undefined` so the message was silently dropped.
On reopening the panel, no follow-up message was ever sent (tick skips when
`currentState === null`), so `latestHighScore` in the webview stayed `null`.

| File | What changed |
|------|-------------|
| `vscode/src/sidebarProvider.ts` | Added `getHighScore: () => HighScore \| null` to constructor; `resolveWebviewView` now bootstraps the freshly-loaded webview: if a state exists it calls `postState(state, hs)`; if no state but a high score exists it posts a synthetic `{ needs_new_game: true }` message with `highScore` so `latestHighScore` is cached before the setup screen is shown |
| `vscode/src/extension.ts` | Passes `() => currentHighScore` as 5th argument to `new SidebarProvider(...)` |

---



| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | Added `HighScore` interface (exported); fixed `play()` guard from `energy <= 0` to `energy < PLAY_ENERGY_COST` (BUGFIX-010); added `SNACK_MAX_PER_CYCLE = 2` and `RECENT_EVENT_LOG_MAX = 20` constants; added `recentEventLog`, `spawnedAt`, `snacksGivenThisCycle` to `PetState`; `withDerivedFields()` appends current events to `recentEventLog` (rolling last 20); `createPet()` initialises all new fields; `feedSnack()` enforces snack cap per wake cycle; `wake()` resets `snacksGivenThisCycle`; serialise/deserialise updated with back-compat fallbacks |
| `vscode/src/persistence.ts` | Added `HIGH_SCORE_KEY`, `loadHighScore()`, `saveHighScore()` |
| `vscode/src/extension.ts` | Added `currentHighScore`; loads high score on activation; updates high score in `handleStateUpdate` when pet dies; passes `currentHighScore` to `sidebar?.postState` |
| `vscode/src/sidebarProvider.ts` | Updated `postState(state, highScore)` signature; includes `highScore` in webview message payload |
| `vscode/media/sidebar.html` | Snack button badge; dead screen gains `<p id="dead-time">`, `<ul id="dead-event-log">`, and `<div id="high-score-section">` with `<p id="high-score-stats">` |
| `vscode/media/sidebar.js` | `renderState()` populates `mealsLeftEl` and `snacksLeftEl` badges; disables Snack button when at cap; disables Play button when `energy < 25` (BUGFIX-010); added `highScoreSection`/`highScoreStats` element refs; `renderDeadScreen(state, highScore)` shows high score panel when a record exists; message handler passes `message.highScore` |
| `vscode/media/sidebar.css` | Added `.meals-left` badge style; `.dead-time` and `.dead-event-log` styles; `.high-score-section`, `.high-score-title`, `.high-score-stats` styles |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | Fixed `play()` guard to `energy < PLAY_ENERGY_COST` (BUGFIX-010); mirrored all v0.1.0 logic |
| `pycharm/src/main/kotlin/com/gotchi/engine/PetState.kt` | Added `recentEventLog: List<String>`, `spawnedAt: Long`, `snacksGivenThisCycle: Int` |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Added `SNACK_MAX_PER_CYCLE = 2`, `RECENT_EVENT_LOG_MAX = 20` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPersistence.kt` | Added `highScoreJson` field; `loadHighScore()` and `saveHighScore()` helpers; `HighScore` data class; `RawPetState`/`sanitise()`/`toRaw()` updated for all new fields |
| `pycharm/src/main/kotlin/com/gotchi/GotchiPlugin.kt` | Added `currentHighScore`; loads high score in `initialize()`; updates high score in `broadcastState()` when pet dies; passes `highScore` to `browserPanel?.postState` |
| `pycharm/src/main/kotlin/com/gotchi/GotchiBrowserPanel.kt` | Updated `postState(state, mealsGivenThisCycle, highScore: HighScore?)` signature; serialises `highScore` into JSON payload |
| `pycharm/src/main/resources/webview/sidebar.html` | Mirrored VS Code changes: Snack badge, dead screen elements, high score section |
| `pycharm/src/main/resources/webview/sidebar.js` | Mirrored VS Code JS changes: Play disable (BUGFIX-010), `renderDeadScreen` high score panel, message handler `highScore` pass-through |
| `pycharm/src/main/resources/webview/sidebar.css` | Mirrored VS Code CSS changes including high score styles |
| `pycharm/src/main/resources/META-INF/gotchi_icon.svg` | New: pixel-art gotchi face icon for light theme (tool window tab + plugin manager) |
| `pycharm/src/main/resources/META-INF/gotchi_icon_dark.svg` | New: same icon inverted for dark theme (auto-loaded by IntelliJ when dark theme is active) |
| `pycharm/src/main/kotlin/com/gotchi/GotchiStatusWidget.kt` | Implemented `getClickConsumer()` — clicking the status bar widget now activates the Gotchi tool window via `ToolWindowManager` |

### New types (v0.1.0)

```ts
// VS Code (gameEngine.ts) / PyCharm (GotchiPersistence.kt)
HighScore {
  ageDays:   number   // game-days the record holder lived
  name:      string   // pet name
  stage:     string   // life stage at death
  petType:   string
  color:     string
  spawnedAt: number   // Unix ms
  diedAt:    number   // Unix ms
}
```

### New PetState fields (v0.1.0)

```ts
recentEventLog:       readonly string[]  // rolling last-20 event log (persistent across ticks)
spawnedAt:            number             // Unix ms timestamp of pet creation
snacksGivenThisCycle: number             // snacks given since last wake; resets on wake()
```

### New constants (v0.1.0)

```ts
SNACK_MAX_PER_CYCLE:    number = 2   // max snacks allowed per wake cycle
RECENT_EVENT_LOG_MAX:   number = 20  // max entries kept in recentEventLog
```

---

## v0.1.0 — (branch `bugfix/small_fixes`)

### Changes from v0.1.0

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | `FEED_SNACK_HUNGER_BOOST = 5` added — snacks now also raise hunger by 5; `MEDICINE_HEALTH_BOOST` removed — `giveMedicine()` no longer modifies health (still cures after 3 doses); `PLAY_ENERGY_COST` raised from `10` → `25`; `ENERGY_DECAY_PER_TICK = 1` added — energy drains 1/tick while awake; `HEALTH_REGEN_AWAKE_TICK_INTERVAL = 5` added — health regens 1 HP/tick while sleeping but only 1 HP every 5 ticks while awake |
| `vscode/src/extension.ts` | Status bar click command changed from `workbench.view.extension.gotchi-sidebar` to `gotchiView.focus` so clicking it reliably focuses the panel (BUGFIX-005) |
| `vscode/media/sidebar.js` | Persistent pixel-art poo sprites drawn on canvas floor in `drawSprite()` — up to 3 brown 12×14 px poos spread across the canvas base; disappear when `state.poops` returns to 0 |
| `vscode/tsconfig.json` | Added `"typeRoots": ["./node_modules/@types"]` to prevent root `node_modules/@types/katex` bleed (BUGFIX-006) |
| `vscode/tests/unit/gameEngine.test.ts` | Updated 5 tests to match new engine behaviour: play energy cost (10 → 25), medicine no longer boosts health, sleeping-while-full-energy auto-wake interaction |
| `vscode/src/gameEngine.ts` | Starvation damage now also sets `sick = true` so medicine can cure it (BUGFIX-007) |
| `vscode/package.json` | Version bumped `0.0.3` → `0.0.4` |
| `pycharm/src/main/kotlin/com/gotchi/engine/Constants.kt` | Ported all v0.1.0 constant changes: `FEED_SNACK_HUNGER_BOOST = 5` added; `PLAY_ENERGY_COST` updated `10` → `25`; `MEDICINE_HEALTH_BOOST` removed; `ENERGY_DECAY_PER_TICK = 1` added; `HEALTH_REGEN_AWAKE_TICK_INTERVAL = 5` added |
| `pycharm/src/main/kotlin/com/gotchi/engine/GameEngine.kt` | Ported all v0.1.0 logic changes: energy decay while awake; starvation sets `sick = true` (BUGFIX-007); health regen uses `HEALTH_REGEN_AWAKE_TICK_INTERVAL` interval while awake; `giveMedicine()` no longer adds `MEDICINE_HEALTH_BOOST`; `feedSnack()` now also adds `FEED_SNACK_HUNGER_BOOST` |
| `pycharm/src/main/resources/webview/sidebar.js` | Persistent pixel-art poo sprites ported into `drawSprite()` — mirrors VS Code v0.1.0 change |

### New constants (v0.1.0)

```ts
FEED_SNACK_HUNGER_BOOST: number = 5       // hunger gained per snack
PLAY_ENERGY_COST: number        = 25       // was 10
ENERGY_DECAY_PER_TICK: number   = 1        // passive energy drain while awake
HEALTH_REGEN_AWAKE_TICK_INTERVAL: number = 5  // ticks between awake regen pulses
```

### Removed constants (v0.1.0)

```ts
MEDICINE_HEALTH_BOOST  // medicine no longer changes health directly
```

---

## v0.1.0

### Changes from v0.1.0

| File | What changed |
|------|-------------|
| `vscode/media/sidebar.css` | Health bar uses `width %` instead of `scaleX`; distinct colours `#ff9800` (mid) / `#e53935` (low); `color: var(--vscode-foreground, #cccccc)` fallback for dark mode; `.sprite-container { position: relative }` for poo overlay; `.poo-anim` + `@keyframes poo-float` animation |
| `vscode/media/sidebar.js` | `spawnPooAnim()` — pixel-art turd canvas (6×7 px art, scale ×3, `#6B3A2A` / `#A0522D`); triggered when `"pooped"` in `state.events` |
| `vscode/src/gameEngine.ts` | Fix: advance poop counter during offline decay (`applyOfflineDecay`) |
| `pycharm/` | **New**: full PyCharm/IntelliJ JCEF plugin (Kotlin). Mirrors all VS Code game logic and webview. Includes `GotchiPlugin`, `GotchiBrowserPanel`, `GotchiPersistence`, `GotchiToolWindow`, `GotchiStatusWidget`, `GotchiEventsManager`, `GotchiAppLifecycleListener`, `GameEngine`, `PetState`, `Constants` |
| `pycharm/src/main/kotlin/.../GotchiSettings.kt` | **New**: app service — persists `fontSize` and `textColor` to `gotchi_settings.xml` |
| `pycharm/src/main/kotlin/.../GotchiConfigurable.kt` | **New**: `Settings > Tools > Gotchi` — `JComboBox` (Small/Normal/Large) + `ColorPanel`; calls `reloadWebview()` on Apply |
| `pycharm/src/main/resources/webview/sidebar.css` | Port of all VS Code CSS fixes above + PyCharm-specific dark mode + poo animation |
| `pycharm/src/main/resources/webview/sidebar.js` | Port of all VS Code JS fixes above including `spawnPooAnim()` |

---

## v0.1.0 — (commit `7ee39a6`)

### Changes from v0.1.0

| File | What changed |
|------|-------------|
| `vscode/src/gameEngine.ts` | BUGFIX-003 (auto-wake when energy reaches 100); BUGFIX-004 (passive +1 health regen per tick when not sick); per-pet-type stochastic poop rate (`nextPoopIntervalTicks`, `poopIntervalMultiplier`, `poopIntervalVolatility`, `sampleNextPoopInterval`) |
| `vscode/src/sidebarProvider.ts` | BUGFIX-001 (hot-reload webview HTML on `fontSize` setting change via `onDidChangeConfiguration`); BUGFIX-002 (server-side sleep-blocking guard in `handleWebviewMessage`) |
| `vscode/media/sidebar.js` | BUGFIX-002 (disable care buttons while pet is sleeping); `setHealthBar()` helper for colour-coded health bar |
| `vscode/media/sidebar.css` | BUGFIX-002 (`.action-btn:disabled` style); health bar colour classes (`.health-mid`, `.health-low`) |

### New `PetState` fields (v0.1.0 only)

```ts
nextPoopIntervalTicks: number   // ticks until next dropping (stochastically sampled)
```

### New `PetTypeModifiers` fields (v0.1.0 only)

```ts
poopIntervalMultiplier: number  // scales base poop interval per pet type
poopIntervalVolatility: number  // ± fraction of variance around the mean interval
```

---

## v0.1.0 — baseline (commit `e25ac0e`)

Initial TypeScript rewrite. All game logic ported from the retired Python
subprocess architecture into `gameEngine.ts` as pure functions. VS Code
extension wired up via `extension.ts`, `sidebarProvider.ts`, `statusBar.ts`,
`persistence.ts`, and `events.ts`.

Archive of the four files that changed in v0.1.0 is preserved at:

```text
archive/v0.1.0/vscode/src/gameEngine.ts
archive/v0.1.0/vscode/src/sidebarProvider.ts
archive/v0.1.0/vscode/media/sidebar.js
archive/v0.1.0/vscode/media/sidebar.css
```
