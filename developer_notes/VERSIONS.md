# Version History

## v3.0.0 — unreleased

Public launch. Includes everything from 2.45.0–2.45.4 below. Friends (2.46) and sound / secret-character art (2.47) are delayed until after 3.0.0.

| Files | What changed |
|-------|--------------|
| `pycharm/README.md`, `plugin.xml` description | Images get an explicit width and height so the JetBrains Marketplace page no longer stretches them. |
| Root `README.md` | OpenCode pin example points at 3.0.0. |
| All manifests and lockfiles | Version 3.0.0. |

## v2.45.4 — unreleased (folded into 3.0.0)

| Files | What changed |
|-------|--------------|
| `claude-codotchi/hooks/register.tsx`, `hooks/hooks.json` (`modules`), `types/index.d.ts`, `.claude-plugin/plugin.json` (`types`) | Claude Code hooks module: the pet's ASCII art, with its speech bubble to the right when there is room, is drawn as a row above the prompt (`AbovePrompt`) in the terminal (both layouts) and the desktop app's Code tab, so it never covers the transcript. It refreshes every 3 s by running `statusline.mjs --json` with `$.process.hookEnv()`, so it reads the same data folder as the hooks and `/codotchi`. Hidden by `/codotchi off` and for a dead pet. |
| `packages/core/src/asciiArt.ts` (`PET_SWAP_MS`, `petSwapIndex`), `opencode-codotchi/src/index.ts`, `claude-codotchi/scripts/statusline.mjs` | The 2-minute pet switch moves from OpenCode into the shared core. Claude Code's row above the prompt and `--segment` now take turns between live IDE pets on the same 2-minute switch, including a Claude Code pet linked to an IDE pet (before, the first IDE pet was always shown and a linked one was hidden). |
| `packages/core/src/asciiArt.ts` (`ATTENTION_CALL_TEXT`) | Attention calls no longer tell the user to Praise / Scold in the IDE: a gift is just "I brought you a gift!", a break and misbehaviour likewise. `label` is now a whole phrase read after the pet's name ("wants a pat", "has a gift", "says take a break", "is acting up"). |
| `opencode-codotchi/src/index.ts` | OpenCode's own pet now announces attention calls (it ignored them before); shared with IDE pets through `notifyAttentionCall()`. |
| `claude-codotchi/scripts/statusline.mjs` (`--segment`) | One short line for a user's own status line: moving emoji, name, active call and leaderboard rank, padded to a steady width. |
| `claude-codotchi/scripts/hook-session-start.mjs`, `hook-stop.mjs`, `hook-post-tool.mjs`, `action.mjs`, `state.mjs` | The hooks no longer print the pet's greeting, farewell or periodic speech into the transcript (`systemMessage`); the row above the prompt replaces them. `/codotchi speechinterval` and the `petSpeechIntervalMs` default are removed. |
| `claude-codotchi/scripts/statusline.mjs` | New `--json` mode: `{ enabled, pets: [{ name, stage, alive, label, color, art, message, bubble, bubbleColor, call }], rank }`, plain text, colours as names. Plain output unchanged. |
| `packages/core/src/asciiArt.ts` (+ synced copies) | New `STAGE_COLOUR_NAMES` and `ansiColourName()`. |
| `claude-codotchi/tests/integration/statuslineJson.test.mjs`, `tests/mod/register.test.tsx` | Tests for the JSON view and the mod's drawing (`claude plugin test .`). |
| `claude-codotchi/scripts/package.js` | The zip includes `types/`. |
| All manifests and lockfiles | Version 2.45.4 (never published; shipped as 3.0.0). |

## v2.45.3 — unreleased

| Files | What changed |
|-------|--------------|
| `vscode/package.json`; `criticalStatNotifier.test.ts` | Settings split into three categories: **General** (common), **Advanced** (AI mode, levels, status bar, per-workspace pet, character passcode, attention call rate, idle thresholds and resets, live push and its interval) and **Developer**. AI mode stays on by default. |
| `vscode/package.json`, `sidebarProvider.ts`, shared `sidebar.html`, `sidebar.js`; PyCharm `CodotchiSettings.kt`, `CodotchiConfigurable.kt`, `CodotchiBrowserPanel.kt`; mobile `settings.ts`, `settingsPanel.ts`, `widgetArt.ts`, `scripts/build.mjs`; `backgroundArt.test.ts` | Removed `backgroundStyle` (always scenic) and `backgroundAnimations` (`BG_ANIMATE = !REDUCED_MOTION`). `drawLegacyBackground` stays for Sprite Preview. |
| PyCharm `CodotchiSettings.kt`, `CodotchiConfigurable.kt`, `CodotchiBrowserPanel.kt` | Removed `textColor` and its CSS override. Settings page: common settings on top, and a collapsed **Advanced** section. |
| `vscode/package.json`, `vscode/src/extension.ts` | Removed `codotchi.leaderboard.autoRefresh`; the first-death leaderboard notice still shows once (no Disable button). |
| Mobile `settingsPanel.ts`, shared `sidebar.css` | Sections can be `collapsed` (`<details>`); new collapsed **Advanced** (levels, call rate, character passcode) and collapsed **Developer**. Opened sections stay open across re-renders. |
| `vscode/README.md`, `pycharm/README.md`, `plugin.xml` description | New "Customise your pet" section; VS Code gets a Leaderboard section; phone link described as a private beta; PyCharm Known issues removed; "raise a GitHub issue" line in Support. |
| `pycharm/build.gradle.kts` | `unitTest` runs on the Java 21 toolchain (with a Java 17 `JAVA_HOME` it found 0 tests). JaCoCo added: `unitTest` records coverage, new `unitTestCoverage` task writes `build/reports/jacoco/unitTestCoverage/` (HTML, XML, CSV). |
| `.github/workflows/tests.yml` | The PyCharm job runs `unitTestCoverage`, writes line / branch % to the job summary and uploads the report as `pycharm-coverage`. |
| All manifests and lockfiles | Version 2.45.3. |

## v2.45.2 — unreleased

| Files | What changed |
|-------|--------------|
| Shared `vscode/media/sidebar.js` | `renderState` closes the open Play dropdown when the pet is sick or energy drops below `PAT_ENERGY_COST`. Pat and Today's Token Cost in the dropdown disable themselves for 2 s after a tap. |
| All manifests and lockfiles | Version 2.45.2. |

## v2.45.1 — unreleased

| Files | What changed |
|-------|--------------|
| Shared `vscode/media/sidebar.js`; `webviewAnimations.test.ts` | New `playMenuAfterGame`: a game picked from the Play dropdown reopens it when you tap OK on the result (not while sick or too tired). |
| Shared `vscode/media/sidebar.js`, `sidebar.html` | Pat and Today's Token Cost post straight from the Play dropdown and leave it open; the Shop & Items ▸/▾ arrow is gone. |
| `packages/core/src/gameEngine.ts`, `customCharacters.ts` (+ synced copies); PyCharm `GameEngine.kt`, `CustomCharacters.kt`; tests | Reverted the v2.45.0 change: snake and sheep are back in `ROTATION_ANIMALS` (7 animals); `LOCKED_ANIMALS` removed. |
| `pycharm/README.md`, `plugin.xml` description, `RELEASE_PLAN.md` | New Known issues section: updating PyCharm still needs a restart (the v2.45.0 cleanup didn't avoid it). |
| All manifests and lockfiles | Version 2.45.1. |

## v2.45.0 — unreleased

| Files | What changed |
|-------|--------------|
| `packages/core/src/gameEngine.ts`, `customCharacters.ts` (+ synced copies); PyCharm `GameEngine.kt`, `CustomCharacters.kt` | `ROTATION_ANIMALS` drops snake and sheep (5 animals, 20% each); new `LOCKED_ANIMALS` keeps them in the `dylscoop` passcode pool. Reverted in v2.45.1. |
| `packages/core/src/gameEngine.ts` (+ synced copies), PyCharm `Items.kt`, `GameEngine.kt` | Gift calls roll once when they fire: `GIFT_DECOR_CHANCE` 0.01 gives a random catalogue decoration, the next `GIFT_TOY_CHANCE` 0.05 a random toy (`rollGiftItem`), into the bag with `item_found_<id>`; nothing when the bag is full. Tests in `social.test.ts` / `SocialTest.kt`. |
| Shared `vscode/media/sidebar.html`, `sidebar.js`; `vscode/src/extension.ts`; `deathless.test.ts` | Hatch confirmation: with a living pet, **Hatch!** shows an inline "This replaces <name>…" confirm (`hatch-confirm`, Yes / Cancel) before posting `new_game`; reset when the setup screen opens. `codotchi.newGame` asks with a modal warning first. |
| `vscode/tests/unit/gameEngine.test.ts`, `customCharacterText.test.ts` | Random pool never returns snake or sheep; the `dylscoop` pool still has all nine (reverted in v2.45.1). |
| `packages/core/ASCII_ART_CREDITS.md` (+ synced copies), `asciiArt.ts`, root / OpenCode / Claude Desktop READMEs | The release blocker becomes a plain credits section; "do not publish" notices removed. |
| `.claude/skills/release-ai-usage-codotchi/SKILL.md` (+ `.opencode` mirror) | The `ai_usage_codotchi` README template and release body credit the ASCII artists; checklist confirms the credits file ships in both zips. |
| PyCharm `CodotchiConfigurable.kt` | Sign-in status, Sign out and phone-link turn-on touch `PasswordSafe` on a pooled thread (fixes the settings-page SlowOperations freeze). |
| PyCharm `CodotchiPlugin.kt`, `PhoneLinkService.kt` | Unload-safe cleanup for updates without a restart: new `PhoneLinkService.shutdown()` cancels the auto-sync and trailing-write tasks from `dispose`; watcher threads close their `WatchService` (`use`) and are joined (1 s) on stop. |

## v2.44.0 — current (unreleased)

| Files | What changed |
|-------|--------------|
| `packages/core/src/gameEngine.ts` and generated host copies | Adds the trainer's Scoop Coin wallet, independent per-source daily caps and save schema 3. Existing trainers keep XP and start with zero coins. |
| PyCharm `GameEngine.kt`, `Progression.kt`, `PetState.kt`, `CodotchiPersistence.kt` | Kotlin mirrors the wallet, earning rules, persistence and migration. |
| VS Code `gameEngine.test.ts`, `social.test.ts`; PyCharm `ProgressionTest.kt`, `SocialTest.kt` | Covers wallet defaults, daily caps, carryover and save migration. |
| Shared `commandRouter.ts`, `stateView.ts`; PyCharm `CodotchiPlugin.kt`, `CodotchiBrowserPanel.kt`, `Items.kt` | Adds the purchase command and catalog. Consumables go into the bag; purchased toys and decorations belong to the trainer. |
| Shared `vscode/media/sidebar.html`, `sidebar.js`, `sidebar.css`; `webviewAnimations.test.ts` | Adds the shop panel, coin balance and buy confirmation; inventory works independently of Friends. |
| Shared `asciiArt.ts`; OpenCode, Claude Code and Claude Desktop adapters | Shows Scoop Coins in status and adds shop and buy actions. |
| Shared `sprites.js`, sidebar and game state; PyCharm command and persistence mirror | Five permanent hats with purchase, equip and removal. Accessories follow the sprite's facing, walk, mood and care reactions. |

## v2.43.1 — public IDE release

| Files | What changed |
|-------|--------------|
| `vscode/package.json`, `vscode/src/extension.ts` | New `codotchi.leaderboard.livePushIntervalMinutes` (10 / 30 / 60, default 30); the live push timer checks every minute and pushes once the chosen interval has passed (was a fixed 15 min). Later General settings' `order` shifted by one. |
| PyCharm `CodotchiSettings.kt`, `CodotchiConfigurable.kt`, `CodotchiPlugin.kt` | Matching `livePushIntervalMinutes` (normalised to 10 / 30 / 60) and a **Live leaderboard updates** dropdown; replaces `LIVE_PUSH_INTERVAL_MS`. |
| `vscode/tests/unit/livePushInterval.test.ts`, PyCharm `LivePushIntervalTest.kt` | Allowed values, default and fallback. |
| All manifests and lockfiles | Version 2.43.1. |

## v2.43.0 — unreleased

| Files | What changed |
|-------|--------------|
| `developer_notes/RELEASE_PLAN.md`, `developer_notes/FUTURE_IDEAS.md`, `developer_notes/history/` | New release plan to 3.0.0 and future-ideas doc; `FEATURES_SEPTEMBER_2026.md` and `vscode/FEATURES_2.md` archived to `history/`. |
| `vscode/media/sprites.js` (`window.spriteCare`), `vscode/media/sidebar.js` | Clean, Scold and Classic's Play kick animations: broom / hand-vac sweep with poop sparkles then a per-pet reaction (`CLEAN_MOTION`); wagging finger then a per-pet sulk (`SCOLD_MOTION`) with sweat drop and "hmph"; Classic kicks a ball after games, every other pet keeps the jump and spin. New particle kinds `drop`, `sweat`, `word`, `ring`. `REACTION_DURATIONS`: `scolded` 1200, new `cleaned` 1400; Classic kick 1100. |
| `packages/core/src/gameEngine.ts` (+ synced copies, `claude-codotchi/dist`), PyCharm `GameEngine.kt` | Egg rules: `createPet` starts hunger / happiness / energy at 100 (was 50 / 50 / 100); new `keepEggFull` holds them at 100 after `tick`, `applyOfflineDecay` and `projectOffline` until it hatches; `feedMeal` / `startSnack` / food `useItem` refuse with `meal_refused_egg` / `snack_refused_egg`; no attention calls while an egg. |
| `vscode/media/sidebar.js`, `opencode-codotchi/src/index.ts`, `claude-codotchi/scripts/action.mjs`, `claude-desktop-codotchi/src/tools.ts` | Feed and Snack greyed out while an egg; "still an egg — eggs don't eat yet" messages. |
| `packages/core/src/gameEngine.ts` / `commandRouter.ts` (+ synced copies), PyCharm `PetState.kt`, `GameEngine.kt`, `CodotchiPersistence.kt`, `CodotchiPlugin.kt` | Name after hatching: new saved `nameChosen` (false for a new egg, true for old saves), `renamePet` + `PET_NAME_MAX_LENGTH` (16), `rename` command. |
| `vscode/media/sidebar.html`, `sidebar.js`, `sidebar.css` | Setup screen name box removed; naming prompt (`#naming-overlay`) after the hatch animation while `nameChosen` is false; `renamed` log line. |
| `opencode-codotchi/src/index.ts`, `claude-codotchi/scripts/action.mjs` | `/codotchi rename` goes through `renamePet`. |
| `vscode/README.md`, `pycharm/README.md`, `plugin.xml` | Quick start: name the pet once it hatches. |
| Engine test fixtures (vscode, PyCharm, Claude Code, mobile) | Test pets that are fed or ticked are hatched first (`stage: "baby"`, hunger 50); new egg-rule tests in `gameEngine.test.ts`, `GameEngineTest.kt` and `sickAndNap.test.mjs`. |
| `vscode/tests/unit/webviewAnimations.test.ts` | spriteCare motions rest at both ends, per-pet coverage, broom path and one sparkle burst per poop, sulk turn-aways, scold particles, kick ball path, sidebar wiring. |
| `packages/core/src/gameEngine.ts` (+ synced copies, `claude-codotchi/dist`), PyCharm `Constants.kt`, `vscode/media/spriteConstants.js`, `sprites.js` | Egg hatches in under a minute: `EVOLUTION_DAY_THRESHOLDS.egg` / `EGG_HATCH_DAYS` 0.267 → 0.04 (~36 s awake for a codeling, 27–54 s across types; was ~4–5.4 min). Egg-rule and egg-crack tests shortened to match. |
| `opencode-codotchi/src/pricing.ts`, `tests/unit/pricing.test.ts`, `tests/unit/usageBackfill.test.ts`, `README.md` | Claude Agent spend: `claude-agent/opus` / `sonnet` / `haiku` / `fable` rates; `claudeFamilyRates` prices `claude-agent` and $0 `anthropic` messages by model family, so the daily / hourly / session cost no longer leaves them at $0 (BUGFIX-234). |

## v2.42.1 - unreleased

| Files | What changed |
|-------|--------------|
| `vscode/media/backgroundArt.js` | Winter: a cat keeps the Christmas tree (pine); `catTreeBox` stands the cat tree mid-stage instead of replacing the edge tree (BUGFIX-233). |
| `vscode/media/sidebar.js` | Winter: `companionTreeBox` stands Stugotchi's companion cat tree mid-stage, clear of the snowman (BUGFIX-233). |
| `vscode/tests/unit/backgroundArt.test.ts` | Winter cat tree centred and clear of the pine and snowman; pine kept; companion tree centring. |
| `vscode/src/criticalStatNotifier.ts`, `CriticalStatNotifier.kt`, settings text, `plugin.xml` | Desktop (OS) notification also fires when the pet is sick (`SICK_ALERT`) and while the `critical_health` call (health ≤ 50) is open; same 15-minute repeat. |
| `vscode/src/statusBarText.ts`, PyCharm `StatusBarText.kt`, `package.json` setting text | Status bar shows the pet's animal emoji (`ANIMAL_EMOJI`, `statusEmoji`): 🥚 egg, 🤢 sick, 😴 asleep. Was a mood face in VS Code and a stage bird in PyCharm. |
| `vscode/media/sprites.js` (`WALK_RIGS.dog.senior`) | Senior dog legs rooted where they leave the body (rows 80 front / 86 hind) so each leg swings whole from shoulder and hip; the renderer now articulates rig legs above `legRowStart` in both draw paths. |
| `sprites/dog/senior.png`, `sprites/dog/sprite.json`, `vscode/media/sprites.generated.js` | Senior dog art: the three raised legs (front-left, both hind) stretched down from rows 300/330/280 of the source so every paw stands on the floor (grid row 127); senior `legs` columns and walk rig foot rows updated to match. |
| `packages/core/src/gameEngine.ts`, `Constants.kt`, `GameEngine.kt`, `vscode/media/sidebar.js` | Stu can have 5 snacks on the floor at once (`STU_MAX_FLOOR_SNACKS`, `maxFloorSnacks(spriteType)`; webview `floorSnackCap`); everyone else stays at `MAX_FLOOR_SNACKS` 3. |

## v2.42.0 — unreleased

| Files | What changed |
|-------|--------------|
| `packages/core/src/gameEngine.ts`, PyCharm `GameEngine.kt`, `PetState.kt`, `CodotchiPersistence.kt` | A pet that reaches its evolution threshold while sick or with hunger, happiness, energy or health at 0 waits for the next game day (new saved field `evolutionHeldUntilDay`, event `evolution_held`). The egg always hatches on time. |
| `vscode/media/sidebar.js`, `sidebar.html`, `sidebar.css` | Click to evolve: every evolution after hatching keeps the old form glowing and blocks every control until the user clicks, then plays the evolution. |
| `vscode/media/sidebar.js`, `vscode/src/statusBarText.ts` | The egg keeps its animal and pet type secret (`???` in the info line, no sprite in the status bar tooltip). |

## v2.40.2 — unreleased

| Files | What changed |
|-------|--------------|
| `CodotchiPlugin.kt`, `vscode/src/sidebarProvider.ts` | Count distinct live pets that share an installation ID in the sidebar leaderboard rank (BUGFIX-231). |
| `claude-desktop-codotchi/src/tools.ts` | A pet revived by Desktop dev mode is marked `devModeEverUsed`, so it can't reach the leaderboard (BUGFIX-232). |
| `vscode/README.md`, `pycharm/README.md`, `plugin.xml` | Simpler listing: Pet Types and Mini-games moved up, fewer Features, plain Actions descriptions, Levels & Achievements as a short beta note under More. |

## v2.40.1 — dev preview

| Files | What changed |
|-------|--------------|
| `packages/core/src/` | Command router, state view, integrity flags and the afterlife, craving, gift, custom-character and attention helpers moved into the shared core for the planned mobile app. No gameplay change. |
| `vscode/media/` | Webview hides leaderboard, token-cost and coding-achievement controls when a host turns them off (`hostFeatures`). IDEs keep everything on. |
| READMEs, `plugin.xml` | Scout is the mascot; the old header sprites and preview image are removed. |
| Repo | `CONTEXT.md` in every folder, `shared-base` skill, `developer_notes/MOBILE_PLAN.md`, older history split into `developer_notes/history/`. |

## v2.40.0 — launch cleanup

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

```text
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

Older versions (v0.1.0 – v2.29.0): [history/VERSIONS-pre-2.30.md](history/VERSIONS-pre-2.30.md)
