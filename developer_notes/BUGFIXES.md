# Bug Tracker

All known bugs and their resolution status for the Codotchi project.

---

Older fixes (BUGFIX-001 – BUGFIX-200, up to about v2.30): [history/BUGFIXES-001-200.md](history/BUGFIXES-001-200.md)

---

## BUGFIX-201 - OpenCode 2 TUI pet wrapped in the sidebar and kept refreshing

**Status:** Fixed (branch `feat/opencode-v2-plugin`)
**Files:** `opencode-codotchi/tui/tui.tsx`, `opencode-codotchi/src/index.ts`

**Problem:** The V2 TUI drew every pet's ASCII art and speech bubble in `sidebar.content`. The sidebar is about 40 columns wide and a bubble is about 60, so lines wrapped and the art fell apart. Every server update replaced the whole snapshot, so the bubbles re-rendered (flickered). Queued notifications were shown as toasts and also replayed at the top of the next `codotchi` tool result.

**Fix:** The TUI now draws one living pet in `session.composer.top` (full width, just above the prompt), with the shared cost line underneath. The ASCII art and colours are unchanged. The shown pet swaps (to a different pet when there is one) each time a message is sent or every 5 minutes. Its speech refreshes when a reply finishes, and leaves out cost and token figures because the cost line shows them; the bubble border keeps the cost tier colour. The tier emoji moved off the art onto the cost line, and blank padding rows are dropped. The TUI only re-renders when the pet's lines or the costs change. In V2, queued notifications go only to toasts. The Claude Code plugin is unaffected because it has no TUI.

**Tests:** `opencode-codotchi/tests/unit/pluginContract.test.ts`.

## BUGFIX-202 - OpenCode pet swapped too often; status printed raw decimals and each pet twice

**Status:** Fixed (branch `feat/opencode-v2-plugin`)
**Files:** `packages/core/src/asciiArt.ts` (synced to all plugins), `opencode-codotchi/src/index.ts`

**Problem:** The pet above the prompt swapped several times per message, because OpenCode fires `message.updated` more than once for each user message and every event counted as a new message. It also swapped whenever the shown IDE pet briefly missed the 60-second "live" window between state saves. The `status` action printed stats such as `67.84166666666665`, showed the raw sprite ID (`stu` instead of `Stugotchi`), and printed each IDE pet twice (stat block plus a summary line).

**Fix:** User messages are counted once per message ID, and the shown pet stays while it is alive, so it only swaps when a message is sent or after 5 minutes. Stat bars and the summary line round values to whole numbers. A new `spriteLabel()` shows the character name (`Stugotchi`) or a capitalised sprite ID. `status` prints each pet once: the stat block, or the summary line when ASCII art is off.

**Tests:** `opencode-codotchi/tests/unit/asciiArt.test.ts`, `opencode-codotchi/tests/unit/pluginContract.test.ts`.

## BUGFIX-203 - OpenCode daily cost far below the real total (e.g. $2.18 shown vs $9.51 spent)

**Status:** Fixed (branch `fix/opencode-daily-cost`)
**Files:** `opencode-codotchi/src/index.ts`, `opencode-codotchi/src/usageBackfill.ts`

**Problem:** Track A fetched today's cross-project total by running `opencode db path` and `opencode db --format json <sql>`. OpenCode 2 removed the `db` subcommand, so Track A always failed silently. The plugin fell back to Track B, which only covers the current project's sessions plus replies seen live in this window. Because VS Code and PyCharm read the same `codotchi-daily.json`, all three showed the undercount. Two smaller issues made it worse: the total was only read from the database at startup, and the cross-window sync adopted any differing value from the file, so a window that had seen fewer replies could overwrite a higher total.

**Fix:** `queryDailyUsageFromDb()` opens `opencode.db` read-only with `bun:sqlite` (OpenCode's runtime), falling back to `node:sqlite`. It resolves the path from `XDG_DATA_HOME` or `~/.local/share/opencode/opencode.db`, and keeps the old CLI as a last resort. The queries prefilter on the indexed `time_created` column (from a day before midnight), so the read takes about 36 ms on a 7 GB database, and a v2-only query handles databases without the old `message` table. The total is re-synced from the database on `session.idle` (at most every 30 s). Database writes to the file are tagged `"source": "db"`, and other windows only accept a lower total when it carries that tag; live writes can only raise it.

**Tests:** `opencode-codotchi/tests/unit/usageBackfill.test.ts` (query shape, real SQLite totals for v2-only and v1+v2 schemas, missing file, DB path).

## BUGFIX-204 - IDEs show $0 OpenCode spend when XDG_CONFIG_HOME is set

**Files:** `opencode-codotchi/src/statePathResolver.ts`, `opencode-codotchi/src/index.ts`, `vscode/src/sidebarProvider.ts`, `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt`

**Problem:** The OpenCode plugin always wrote `codotchi-daily.json`, `codotchi-config.json` and `codotchi-local.json` under `~/.config/opencode/`, ignoring `XDG_CONFIG_HOME`. The VS Code and PyCharm readers (and `bin/install.js`) honour `XDG_CONFIG_HOME`, so with it set the IDEs looked in a different folder and showed no OpenCode spend.

**Fix:** Added `getOpenCodeConfigDir()` (honours `XDG_CONFIG_HOME`, treats empty as unset) and used it for all three files. VS Code and PyCharm now also treat an empty `XDG_CONFIG_HOME` as unset. Unit tests added in `tests/unit/statePath.test.ts`.

## BUGFIX-205 - /codotchi care actions changed VS Code / PyCharm pets from OpenCode

**Files:** `opencode-codotchi/src/index.ts`, `opencode-codotchi/commands/codotchi.md`, `opencode-codotchi/src/commandTemplate.ts`, `README.md`, `opencode-codotchi/README.md`

**Problem:** `feed`, `snack`, `pat`, `play`, `sleep`, `clean` and `medicine` acted on whichever IDE pets were live and wrote their state files, so OpenCode could feed or put to sleep a pet owned by VS Code or PyCharm.

**Fix:** Care actions now target only the OpenCode-local pet. Each live IDE pet gets a "has no effect" line instead, and its state is never written. `/codotchi help`, the tool description and both READMEs say these actions (plus `rename` and `new_game`) are OpenCode-pet only. Test: `tests/unit/pluginContract.test.ts` ("care actions never act on VS Code / PyCharm pets").

## BUGFIX-206 - Every OpenCode window showed the same pet speech

**Files:** `opencode-codotchi/src/index.ts`, `opencode-codotchi/tui/tui.tsx`, `opencode-codotchi/tests/unit/pluginContract.test.ts`

**Problem:** In OpenCode V2 every window talks to one shared server process. The per-window `WINDOW_SALT` lived on `globalThis`, so it was the same for all windows, and the server cached one bubble and broadcast that snapshot in the `updated` event. Every window across every repo showed the same pet and phrase.

**Fix:** Each TUI makes a random window key and sends it as the `snapshot` RPC input (`{ window }`). The server keeps one bubble per key (`windowViews`, capped at 32, oldest evicted) and seeds the pet rotation and phrase from a hash of the key. The `updated` event now carries no snapshot (`{ refresh: true }`), so each window pulls its own. Cost totals are still shared. Test: `pluginContract.test.ts` checks that different window keys get different pets or phrases and that each key stays stable.

## BUGFIX-207 - OpenCode daily cost under-reported for GitHub Copilot Claude models

**Files:** `opencode-codotchi/src/pricing.ts` (new), `opencode-codotchi/src/usageBackfill.ts`, `opencode-codotchi/src/index.ts`, `opencode-codotchi/src/v2Events.ts`

**Problem:** The plugin summed OpenCode's stored per-message `cost`. OpenCode's models.dev price table gives `github-copilot/claude-opus-5.5` a cache-write rate of $0, but GitHub bills Anthropic cache writes ($5/M for Opus 5.5). On 2026-10-14 the plugin showed $33.52 while the true Copilot cost was ~$80 (8.98M cache-write tokens unpriced).

**Fix:** New `pricing.ts` holds GitHub's published Copilot rates for Claude models and `computeCost()`. The DB query now groups token sums by provider/model and `totalsFromModelRows()` prices them; live `message.updated` events and the API backfill use `messageCost()`. Unpriced models fall back to OpenCode's stored cost. Users can override or add rates with `"pricing"` in `codotchi-config.json`; `savePluginConfig()` now keeps existing keys instead of overwriting the file. Tests: `tests/unit/pricing.test.ts`, `usageBackfill.test.ts` ("recomputes priced models from tokens"), `pluginContract.test.ts` (V2 step model passthrough).

## BUGFIX-208 - OpenCode daily cost stuck with several windows open

**Files:** `opencode-codotchi/src/index.ts`, `opencode-codotchi/src/v2Events.ts`, `opencode-codotchi/tests/unit/pluginContract.test.ts`

**Problem:** With more than one OpenCode V2 window open, the daily total froze (e.g. at $0.07). Only the leader window subscribes to events, so replies in other windows never reached the counter, and the database re-sync only ran on `session.idle`, which V2 sends as `session.status` idle and the translator dropped. Live steps without a numeric `cost` were also skipped before their tokens could be priced.

**Fix:** The V2 pulse timer now calls `refreshDailyFromDb()` (throttled to once per 30s), so the total converges on the database whatever events arrive. `session.status` idle is translated to `session.idle`. The assistant `message.updated` handler no longer requires `info.cost` to be a number; `messageCost()` prices tokens. Tests: `pluginContract.test.ts` ("counts a step with no cost field by pricing its tokens", idle status → `session.idle`).

## BUGFIX-209 - Leaderboard updates email the user every time

**Status:** Fixed (branch `fix/notifications-v2.32.2`)
**Files:** `.github/workflows/process-leaderboard-live.yml`, `.github/workflows/process-leaderboard.yml`, `.github/workflows/process-leaderboard-delete.yml`

**Problem:** Leaderboard updates are GitHub issues opened with the user's token. The workflows close every issue (live pushes every 15 min), and GitHub emails the author each time.

**Fix:** The workflows delete the issue instead of closing it (GraphQL `deleteIssue`), which sends no notification and works for every client version. Deleting needs repo admin, which `GITHUB_TOKEN` never has, so it uses the `LEADERBOARD_ADMIN_TOKEN` repo secret (the owner's classic PAT with `public_repo`); without it the workflows fall back to closing. The bot no longer comments on issues; results are in the run log.

**Why not mute from the client:** unsubscribing the author right after creation (GraphQL `updateSubscription`, which also needs the `notifications` OAuth scope) did not help. The user's notification list showed the close still arriving with reason `author` on issues the client had already unsubscribed from, so that approach and its forced re-sign-in were removed. Clients also stopped sending labels; the workflows match on the title.

## BUGFIX-210 - Attention-call notification stays after the call is answered

**Status:** Fixed (branch `fix/notifications-v2.32.2`)
**Files:** `vscode/src/extension.ts`, `vscode/src/attentionNotification.ts`, `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt`

**Problem:** The notification for an attention call stayed on screen after the call was answered or expired.

**Fix:** The shown notification remembers its call type and closes once `activeAttentionCall` is cleared or changes. VS Code can't close a `showWarningMessage` toast, so it uses a cancellable `withProgress` notification; PyCharm calls `Notification.expire()`.

**Follow-up (v2.32.3, branch `fix/pycharm-attention-sidebar`):** on PyCharm 2026.2 the balloon closed but the entry stayed in the Notifications tool window: newer platforms only grey out an expired notification unless `setRemoveWhenExpired(true)` was set. Attention-call notifications now set it, reflectively, since the setter is missing from the 2024.1 API the plugin compiles against (where `expire()` already removes the entry).

## BUGFIX-211 - Owner gets "No jobs were run" emails for leaderboard issues

**Status:** Fixed (branch `bugfix/no-jobs-run-emails`)
**Files:** `.github/workflows/process-leaderboard.yml`, `.github/workflows/process-leaderboard-live.yml`, `.github/workflows/process-leaderboard-delete.yml`

**Problem:** All three workflows trigger on every `issues: opened` event and pick their issues by title in a job-level `if:`. Each issue skipped the only job in the two non-matching workflows, and GitHub emailed the repo owner "No jobs were run" for those runs.

**Fix:** Each workflow has an always-running `route` job (no permissions, one echo step) and the real job `needs: route`. Non-matching runs now finish as a success, which sends no email when Actions notifications are set to failed workflows only. See `developer_notes/adr/2026-10-29-no-jobs-run-emails.md`.

## BUGFIX-212 - Dog rocks instead of walking

**Status:** Fixed (branch `feat/cat-actions`)
**Files:** `vscode/media/sidebar.js`, `sprites/dog/sprite.json`, `vscode/media/sprites.generated.js`

**Problem:** A happy dog (for example after a pat) rocked back and forth while walking instead of stepping. The happy tail wag rotates the whole sprite around its feet at 3 Hz, and it ran while walking too. Separately, the teen dog's legs moved front against back: leg auto-detection (`detectLegs`) only found two legs, the near front paw and the near back leg, so the walk raised the whole front and then the whole back. Each of those spans also covered only part of a leg, so lifting cut the legs mid-way.

**Fix:** `isWagging(state, walking)` is false while walking, so the dog only wags standing still. For the teen dog, `sprite.json` sets a `legs` override for the teen grid with all four legs, in diagonal pairs: far front + near back in one walk group, near front + far back in the other.

## BUGFIX-213 - A sick pet could be sent on a break nap

**Status:** Fixed (branch `fix/rarer-autumn-weather`)
**Files:** `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt`, `vscode/media/sidebar.js`

**Problem:** Praise answers a "take a break" call, which starts a 5-minute break nap. Feed, Snack and Play were blocked while sick (BUGFIX-186), but Praise wasn't, so a sick pet could go off on a nap instead of getting medicine. It couldn't die during the nap (every stat but energy is frozen), but the sickness was just put off.

**Fix:** `praise()` returns `praise_refused_sick` while sick, leaving the call, discipline and stats unchanged. The webview greys out Praise while sick alongside Feed, Snack and Play.

## BUGFIX-214 - Tim, Stu, the cat and the dog are too big; cat/dog box doesn't match the drawing

**Status:** Fixed (branch `fix/pet-size-cat-farewell`)
**Files:** `vscode/media/spriteConstants.js`, `vscode/media/sprites.js`, `vscode/media/sidebar.js`

**Problem:** Tim, Stu, the cat and the dog filled too much of the stage at every pet size. On top of that, `sidebar.js` laid the cat and dog out at 0.85× (medium) while `sprites.js` drew them at 1.0×, so their layout box was about 15% smaller than the pet on screen.

**Fix:** One pet-size table in `spriteConstants.js` (`spritePetSizeMult`) is read by both the renderer and the sidebar. Tim, Stu, cat and dog move one step down: large = old medium, medium = old small, small = old small ÷ 1.5.

## BUGFIX-215 - Senior cat snaps between poses and floats when lying

**Status:** Fixed (branch `fix/pet-size-cat-farewell`)
**Files:** `vscode/media/sidebar.js`, `vscode/media/minigameArt.js`, `vscode/media/sprites.js`, `scripts/import_sprites_bulk.js`, `sprites/cat/sprite.json`

**Problem:** The senior cat lay down whenever it stood still for a single frame, so a snack chomp, a reaction or landing from its 4-second hop flipped it to the lying art and back. Since it otherwise wandered nonstop, it was rarely lying. The lying art's legs and tail reach the bottom row, well below the body, and the bottom row was put on the floor, so the cat's body floated above the ground (and above the perch).

**Fix:** `catPoseStep` only lies it down after 1.5 s still and never during a reaction, gets it up at once when it has to move, and eases between poses over 450 ms (crossfade plus squash). It lounges 20–40 s between 4–8 s strolls and doesn't hop. A new `restRow` sprite key (`senior_lying`: 78) puts the belly row on the floor / perch line; the legs and tail below it draw down through the stage or hang over the perch, uncut.

## BUGFIX-216 - Deep-idle message says "10 min" although the threshold is a setting; idle default too short

**Status:** Fixed (branch `feat/v2.36.0-social-offline`)
**Files:** `vscode/media/sidebar.js`, `vscode/package.json`, `vscode/src/extension.ts`, `packages/core/src/gameEngine.ts` (+ synced copies), `pycharm/.../CodotchiSettings.kt`, `CodotchiConfigurable.kt`, `engine/Constants.kt`

**Problem:** The `went_deep_idle` bubble read "IDE idle 10 min — stats protected, aging stopped." even though deep idle starts after `idleDeepThresholdSeconds`, which the user can change, so the text was wrong for any other value. The idle default of 60 s also tipped the pet into idle during short pauses while reading code.

**Fix:** The bubble now reads "IDE deep idle — stats protected, aging stopped." with no duration. The defaults are reset to 120 s for idle (`codotchi.idleThresholdSeconds` / PyCharm **Idle threshold**, `IDLE_THRESHOLD_SECONDS`) and 600 s for deep idle (unchanged). Users who set their own values keep them.

## BUGFIX-217 - A second IDE instance or a crash mid-save could roll the pet back

**Status:** Fixed (branch `feature/stu-companion-cat`)
**Files:** `packages/core/src/safeStateFile.ts` (+ synced copies), `vscode/src/persistence.ts`, `vscode/src/extension.ts`, `pycharm/.../CodotchiPersistence.kt`, `CodotchiPlugin.kt`, `opencode-codotchi/src/index.ts`, `claude-codotchi/scripts/state.mjs`

**Problem:** After a forced Windows restart, a PyCharm pet lost about 20 days. Two PyCharm installs were open and both wrote the same `state.json`; nothing stopped one holding an older copy of the pet from overwriting the newer save. `state.json` was also overwritten in place, so a crash mid-write could leave it truncated, and the plugin would then fall back to the IDE's own (possibly older) copy.

**Fix:** Saves go to `state.json.tmp` and are renamed over `state.json`. A save is refused when the file on disk is the same pet (same `spawnedAt`) more than `STALE_AGE_MARGIN_DAYS` (1) further along; the IDE then reloads the newer pet from disk. The last 3 good saves are kept as `state.json.bak1`-`bak3` (refreshed at most every 10 minutes) and loaded if `state.json` is missing or unreadable. OpenCode and Claude Code write-backs are atomic and skip stale writes too.

## BUGFIX-218 — Married partners stand still and guest handoffs can overlap

**Status:** Fixed (branch `fix/partner-guest-movement`)
**File:** `vscode/media/sidebar.js` (shared with PyCharm)

**Problem:** Only active visitors entered the wandering branch; married partners fell through to a fixed position forever. When a friend's visit ended, the partner could reappear while the friend was still waving goodbye, showing two social guests at once.

**Fix:** Partners now share the visitor's wander, meetings and game-follow behaviour. A webview-only schedule alternates 30–90 s stays with 20–60 s absences; friends take priority, with a short absence after a visit ends. Track the last drawn guest regardless of role and finish its exit before drawing another. Wedding hearts require the actual partner and marriage resets the stay. Sleep, stage games, disabled social, eggs and death clear pending guests; reduced motion keeps a static partner without scheduled absences. Executable webview integration tests cover the full lifecycle and exclusive handoffs.

## BUGFIX-219 — Attention response time could be changed

**Status:** Fixed (branch `fix/old-age-care-score-and-call-timers`)
**File:** `packages/core/src/gameEngine.ts`, `vscode/src/extension.ts`, `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt`

**Problem:** Attention-based calls allowed configurable 4-, 10- or 20-minute response windows rather than a fixed 10 minutes.

**Fix:** Use `ATTENTION_CALL_EXPIRY_TICKS = 200` for all attention-based calls and remove the expiry setting and runtime config field. Need-based calls retain 20 ticks (1 minute). Idle time remains excluded; existing saved expiry settings are ignored.

## BUGFIX-220 — Old-age death did not show the care score

**Status:** Fixed (branch `fix/old-age-care-score-and-call-timers`)
**File:** `packages/core/src/gameEngine.ts`, `vscode/media/sidebar.js`, `pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt`, terminal/Desktop death renderers

**Problem:** A pet dying of old age had no plain post-mortem care score, and the transient death event was unavailable after reloading the save.

**Fix:** Detect the cause using the persisted event log and show only `Care score: N`, where N is the existing current-stage care score rounded to 0–100. No tier, explanation or risk information accompanies the score. Other deaths and living pets do not show it. Deathless senior probabilities are unchanged and covered by deterministic parity tests.

## BUGFIX-221 — Adult Stu is too small beside his cat and the cat turns too quickly

**Status:** Fixed (branch `fix/stu-size-and-cat-turning`)
**File:** `vscode/media/spriteConstants.js`, `vscode/media/sidebar.js` (shared with PyCharm)

**Problem:** Stu's reduced size multipliers made the adult companion appear too large beside him. The companion inherited a visitor's short random-turn intervals, and independent interaction branches could change its facing every frame as targets jittered.

**Fix:** Enlarge only Stu by one-third at all pet-size settings; preserve both sprite proportions and the cat's existing size. Companion-only idle turns are scheduled 4–8 seconds apart, including after meetings and edge bounces. Final rendered facing requires a 350 ms settled direction and at least 1 second between turns, survives guest handoffs and stays fixed during sleep. Executable render integration tests cover sizing and direction stability without changing visitor timing.

## BUGFIX-222 — Adult Stu is too large after the size rework

**Status:** Fixed (branch `fix/stu-size-and-cat-turning`)
**File:** `vscode/media/spriteConstants.js`, `vscode/media/sprites.js`, `vscode/media/sidebar.js` (shared with PyCharm)

**Problem:** The previous all-stage enlargement made adult Stu too large. Changing the global stage scale or the whole species size table would also change other characters or Stu's younger and senior stages.

**Fix:** Add an adult-only 0.6 stage multiplier for Stu and use it in both drawing and every layout calculation. Adult Stu is now 60% of his previous dimensions at each pet-size preset, with integer-pixel rounding. Other stages, species and companion size are unchanged. Regression tests cover all stages/presets and the actual adult raster width.

## BUGFIX-223 — Adult and senior companion cats are still too large

**Status:** Fixed (branch `fix/stu-size-and-cat-turning`)
**File:** `vscode/media/sidebar.js` (shared with PyCharm)

**Problem:** Stu's companion remained too large in both adult and senior form after the Stu size correction.

**Fix:** Multiply only the adult/senior companion scale by 0.75, changing 0.66 to 0.495. Drawing, layout and cat-tree sizing use the same smaller dimensions. Stu, younger companions, standalone cats and movement timing remain unchanged. Executable render tests cover every preset, proportions and floor alignment.

## BUGFIX-224 — Stu shrinks from teen to adult and mature sizes are inconsistent

**Status:** Fixed (branch `fix/stu-size-and-cat-turning`)
**File:** `vscode/media/spriteConstants.js`, `vscode/media/sprites.js` (shared with PyCharm)

**Problem:** Adult Stu's 0.6 tuning made him smaller than teen. Adult and senior used different tuning, and whole-cell raster rounding could hide growth or produce large jumps. The same mature growth and adult/senior equality were requested for Tim.

**Fix:** Both Stu and Tim use 0.9 stage tuning for adult and senior, above teen's 0.85 scale. Mature stages use exact-size nearest-neighbour raster scaling with matching layout dimensions, without modifying sprite art. Regression tests cover actual teen/adult/senior drawing at all presets. Smaller companion sizing and other characters are unchanged.

## BUGFIX-225 — Walking paws appear static or use the wrong visible-leg regions

**Status:** Fixed (branch `feat/pet-ascii-and-natural-gaits`)
**File:** `vscode/media/sprites.js`, `vscode/media/sidebar.js`, `vscode/media/sprite_preview.html` (shared with PyCharm)

**Problem:** The initial 2.39.0 gait used small source-grid offsets and could infer leg columns from the last two rows. Raised paws ended above those rows; the child cat had an unrelated pixel below its feet, and the senior cat used an adult fallback without matching stage metadata. Sprite Preview still supplied legacy numeric frames, so it did not display the new gait at all. Source-rectangle tests did not establish visible motion after display scaling.

**Fix:** Explicit per-stage visible-leg maps define roots, foot rows and anatomical phases, preserving 2/3/4 visible limbs without drawing hidden legs. Increase reach/lift within each leg's length, correct the left-facing stance direction and bridge adjacent leg pixels through shear. Require real displacement, and make Preview use the same gait with correct stage sizing. Regression coverage includes the real sidebar loop and final Chromium canvas pixels at all presets in both directions and walk/trot modes. Base sprite files are unchanged; live IDE acceptance remains pending.

## BUGFIX-226 — Uncoordinated and exaggerated front/hind walking

**Status:** Fixed (branch `feat/pet-ascii-and-natural-gaits`)
**File:** `vscode/media/sprites.js` (shared with PyCharm)

**Problem:** The four-beat walk lifted front and hind paws at different times. The visibility correction's large travel/lift made the movement look exaggerated, despite automated pixel-change checks passing.

**Fix:** Use the user-approved alternating diagonal pairs at both speeds: front-far with hind-near, then the opposite pair. Two visible legs move together; three retain their anatomical pair assignments without adding a hidden limb. Reduce reach to `max(1, min(round(rows * 0.025), round(legLength * 0.18)))` and lift to `max(1, min(round(rows * 0.015), round(legLength * 0.12)))`, with 50% swing, anchored roots and unchanged source pixels. Test rounded foot timing and travel across every species/stage and both speeds, alongside final-pixel/browser-loop checks and a continuous normal-size motion gallery. Smallest sprites can quantise to two displayed positions; tests no longer demand artificially large movement. Kept in the requested 2.39.0; live IDE visual acceptance remains pending.

## BUGFIX-227 — Rigid body glides through the walking cycle

**Status:** Fixed (branch `feat/pet-ascii-and-natural-gaits`)
**File:** `vscode/media/sprites.js`, `vscode/media/sidebar.js` (shared with PyCharm)

**Problem:** Coordinated small steps still moved beneath a rigid torso, and ordinary wandering started/reversed instantly. Simply bobbing the whole sprite would also lift its supporting paws off the floor.

**Fix:** Add two subtle contact dips per cycle, capped at one displayed pixel and suppressed when legs are too short. Translate the torso rigidly and taper that offset from each leg root to zero at its paw; keep unmapped lower-edge pixels above their source floor. Both draw paths and size-sensitive raster cache entries include the compensation. Ordinary floor wandering integrates a nominal 0.18 s acceleration / 0.12 s braking ramp; actual distance drives the gait and facing follows actual eased velocity. Safety, sleep/lying, bounds and scripted/target-driven movement keep immediate handling. No independent head/tail animation, source-art edits or horizontal foot-lock solver. Tests cover start/stop integration, grounded paws, tiny body translation, all display sizes and the real browser loop. Kept at 2.39.0; live IDE acceptance remains pending.

## BUGFIX-228 — Food allowances refill without a full sleep

**Status:** Fixed (branch `fix/food-sleep-balance`)
**File:** `packages/core/src/gameEngine.ts`, `vscode/src/sidebarProvider.ts`, `vscode/src/extension.ts`, `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt`, `CodotchiPersistence.kt`, `CodotchiPlugin.kt`, CLI/Desktop adapters and shared webview

**Problem:** Host-local meal counters refilled on reload or entering sleep;
Claude Code and Desktop could bypass the cap entirely. Break naps also reset
snacks. Meals added less weight than snacks, normal game costs differed, and a
larger Stu quota required enforcing the separate three-snack floor limit.

**Fix:** Save meal usage inside the shared pet alongside snacks. Reset both
only when normal sleep reaches 100 energy, including elapsed normal sleep for
tool-driven hosts; starting sleep, early waking, naps and restarting alone never
refill food. Normal meals/snacks add 5/3 weight, with 3/7 allowances; Stu adds
4/2 with 10/15 allowances. Games cost 25 energy and 5 weight normally, with
Stu's 5/8 standard/vigorous losses preserved. Guard floor placement in the
engine, both hosts and shared UI at three snacks. Integration tests cover saved
usage, actual CLI/Desktop calls, sleep boundaries, floor cap and weight totals.

## BUGFIX-229 — Healthy pets lose stats below the floor during deep idle

**Status:** Fixed (branch `fix/food-sleep-balance`)
**File:** `packages/core/src/gameEngine.ts`, generated shared-core mirrors, `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt`

**Problem:** The idle stat floor only activated for sickness or a damage state,
so healthy pets could decay below 20 during deep idle. Scout's morning backup
held hunger, happiness and energy at 1 despite deep idle being active.

**Fix:** Apply the hunger/happiness/energy floor on every deep-idle tick,
independent of sickness or damage. Each floor is `min(previousStat, 20)`,
preventing further decay of an already-low stat without healing it. Regular
idle, offline decay and existing health protection are unchanged. Both engines
have regression coverage for healthy overnight decay, save/reload, individual
below-floor values, existing zeros and active re-entry.

## BUGFIX-230 — Ordinary Praise does not reset the snack streak

**Status:** Fixed (branch `fix/food-sleep-balance`, consolidated in 2.39.2)
**File:** `packages/core/src/gameEngine.ts`, generated TypeScript mirrors, `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt`

**Problem:** Praise reset consecutive snacks only when it started a break nap.
Ordinary Praise could not interrupt snack overfeeding, unlike a meal, game,
pat or sleep. Stu's old quarter hunger multiplier also restored only 4/1 hunger
per meal/snack despite his limited per-sleep allowances.

**Fix:** Every successful Praise sets the streak to zero without refilling food
or curing existing sickness. Sick refusal remains unchanged. Stu now receives
exact base hunger gains of 10 per meal and 2 per snack; remove the old quarter
multiplier from IDE/webview character overrides. Normal hunger and all weight
values, food limits, sickness thresholds and deep-idle protection stay unchanged.
Integration tests cover snack/Praise sequences without medicine, allowance
preservation, call/no-call/nap behavior, sick refusal and actual CLI/Desktop gains.

## BUGFIX-231 — Sidebar leaderboard count drops pets that share an installation ID

**Status:** Fixed (branch `chore/mobile-prep`)
**File:** `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt`, `vscode/src/sidebarProvider.ts`

**Problem:** The sidebar excluded every live entry with the local installation
ID. Two different live pets reported ID `0`, so the sidebar showed 14 entries
while the leaderboard showed 15.

**Fix:** Exclude the current live entry by its hatch timestamp before adding
the current pet back to the rank calculation. Other pets that share an
installation ID still count.

## BUGFIX-232 — Claude Desktop dev-mode revive kept leaderboard eligibility

**Status:** Fixed (branch `chore/mobile-prep`)
**File:** `claude-desktop-codotchi/src/tools.ts`, `claude-desktop-codotchi/tests/tools.test.mjs`

**Problem:** The Desktop bundle ships with `CODOTCHI_DEV_MODE=true`, and
`applyDevMode` revived a dead pet on any tool call without setting
`devModeEverUsed`. Desktop shares the IDE state file, so a Leaderboard-mode IDE
pet could be brought back through Desktop and still be submitted.

**Fix:** A revive now sets `devModeEverUsed`, so the pet is barred from the
leaderboard for life. A Desktop test covers the revive, dev-mode-off and
healthy-pet cases.

## BUGFIX-233 — Winter cat trees hid the Christmas tree and the snowman

**Status:** Fixed (branch `fix/winter-cat-tree-centre`)
**File:** `vscode/media/backgroundArt.js`, `vscode/media/sidebar.js`

**Problem:** In winter a cat pet's cat tree replaced the Christmas tree, and
Stugotchi's companion cat tree stood just left of the Christmas tree, on top of
the snowman.

**Fix:** In winter the Christmas tree stays and both cat trees stand in the
middle of the stage. Other seasons are unchanged.

## BUGFIX-234 - OpenCode spend left out replies through Claude Agent

**Status:** Fixed (branch `feat/2.43.0-animations`)
**File:** `opencode-codotchi/src/pricing.ts`

**Problem:** OpenCode records $0 for every reply through the Claude Agent
provider (`claude-agent/opus`), so the codotchi cost line, hourly rate and
cost alerts left out all Claude usage.

**Fix:** Claude Agent replies, and Anthropic replies recorded at $0, are now
priced from their tokens at API-equivalent rates per model family
(`claude-agent/opus`, `sonnet`, `haiku`, `fable`). These can be overridden in
`codotchi-config.json`.


## BUGFIX-235 - PyCharm settings page froze on the sign-in check

**Status:** Fixed (branch `feat/2.45.0-cleanup`)
**File:** `pycharm/src/main/kotlin/com/codotchi/CodotchiConfigurable.kt`

**Problem:** Opening Settings → Codotchi read the leaderboard token from
PasswordSafe on the UI thread, so the page could hang and PyCharm logged a
SlowOperations error blaming Codotchi. Sign out and turning on the phone link
did the same.

**Fix:** All three now touch PasswordSafe on a pooled thread and update the
label and buttons back on the UI thread.

## BUGFIX-236 - PyCharm needed a restart to update Codotchi

**Status:** Not fixed: still asks for a restart in v2.45.1; listed as a known issue (branch `feat/2.45.0-cleanup`)
**Files:** `pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt`, `PhoneLinkService.kt`

**Problem:** Installing a new zip asked for a restart; `idea.log` said the
plugin's class loader could not be unloaded. The phone link's scheduled tasks
(on a static object) were never cancelled, and the watcher threads left their
WatchService open.

**Fix:** `CodotchiPlugin.dispose` calls the new `PhoneLinkService.shutdown()`,
and the watcher threads close their WatchService and are joined when stopped.
