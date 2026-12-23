# vscode_gotchi — Feature Specification

Status legend:

- `[x]` Implemented
- `[~]` Partially implemented
- `[ ]` Not yet implemented
- `[-]` Won't do (triage 2026-09-30)
- `[S]` Controlled by a VS Code setting (toggle on/off)

---

## 1. Core Stats

| Stat         | Range  | Status | Notes |
|--------------|--------|--------|-------|
| Hunger       | 0–100  | `[x]`  | Decays −1 every 9s (base); interval shortened proportionally for faster pet types (e.g. bytebug: every 6s); 0 triggers health loss |
| Happiness    | 0–100  | `[x]`  | Decays −1 every 9s (base); interval shortened for faster types and when weight is extreme (overweight/underweight: every 6s); 0 triggers health loss |
| Energy       | 0–100  | `[x]`  | Decays −1 every 9s while awake (fixed, no per-type multiplier); depleted by play; restored during sleep; 0 triggers health loss |
| Health       | 0–100  | `[x]`  | Drops from starvation, unhappiness, sickness |
| Discipline   | 0–100  | `[x]`  | Affected by praise/scold; feeds into care score |
| Weight       | 1–99   | `[x]`  | Shown in info line; passive -1/min decay; overweight/skinny thresholds affect happiness rate; upright sprites (classic, monkey, rooster, dragon) and snake stretch wider when overweight; all other quadrupeds show a tapered belly-sag (extra rows below body, legs shift down) instead of width stretch |
| Age (days)   | int    | `[x]`  | Displayed in info line |
| Sprite type  | string | `[x]`  | Zodiac animal name shown in info line between stage and type (hidden for "classic") |
| Care Score   | 0.0–1.0| `[x]`  | Computed continuously (`computeCareScore`, refreshed in `withDerivedFields`); drives evolution tier; not shown in the UI |
| Generation   | int    | `[ ]`  | Increments each time offspring hatches; displayed in info line (original Tamagotchi feature) |

---

## 2. Life Cycle

### 2.1 Stages

| Stage  | Duration (game days) | Status | Notes |
|--------|----------------------|--------|-------|
| Egg    | ~0.04d (under 1 min) | `[x]`  | Auto-hatches after timer |
| Baby   | ~6d                  | `[x]`  | Requires minimal care |
| Child  | ~18d                 | `[x]`  | First stage of active care |
| Teen   | ~72d                 | `[x]`  | 2 possible evolution variants per type |
| Adult  | ~192d                | `[x]`  | Up to 3 variants per type based on care score; auto-evolves to Senior at ~288d |
| Senior | Indefinite           | `[x]`  | Natural death eligible at ≥ 365d (1 in-game year); peaceful death |
| Dead   | Terminal             | `[x]`  | Shows age at death; prompts new game |

Stage durations scale with `agingMultiplier` per pet type: bytebug 1.5× faster,
pixelpup 1.25× faster, shellscript 0.75× (slower). Game-day milestones are the
same for all types; only the real-world clock time differs. For example, a
bytebug reaches adult in ~2.8 hr real time vs ~4.2 hr for codeling and ~5.6 hr
for shellscript.
See `DEV_NOTES.md` for the full per-type breakdown.

| Feature | Status | Notes |
|---------|--------|-------|
| Daily age bump | `[x]` | v2.37.0: the first tick on a new local calendar day adds one day and drops the fraction (8.5 → 9.0), even while idle, deep idle or asleep. One bump however many days were missed; saves from before 2.37.0 start counting from the first day they load. Shows "*Name* aged a day whilst you were gone" (`aged_overnight` event). `applyDailyAgeBump()`, `PetState.lastAgeBumpDate` |

### 2.2 Evolution

| Feature | Status | Notes |
|---------|--------|-------|
| Care-score-based evolution tiers (best / mid / low) | `[x]` | |
| Distinct character names per type × stage × tier | `[x]` | |
| Visual difference between character variants | `[x]` | 14 zodiac pixel-art grids via sprites.js |
| Tamagotchi-style sprite redesign | `[x]` | Redesigned (v1.4.0): rabbit, pig, sheep, dog — Redesigned (v1.6.0): monkey — Redesigned (v1.7.0): rooster — Redesigned (v1.8.0): dragon (Chinese imperial, floating, 5-coil serpentine body, gold pearl) — Redesigned (v1.9.0): cat (Tamagotchi-style generic house cat, pointy ears, whiskers, upward-curling tail, tabby stripes teen+) — Redesigned (v1.10.0): rat (low-slung elongated body, small round ears none on baby, pointed snout, whiskers teen+, long thin diagonal tail) — Redesigned (v1.11.0): horse (arched neck, diagonal mane cascade, long muzzle, flowing tail, tapered body, colour-3 hooves) — Tiger redesigned later; ox never redesigned. Ox, tiger and the other zodiac sprites have since been archived (`media/archived_sprites/`). New art for them is tracked under bulk sprite upload (see `developer_notes/FUTURE_IDEAS.md` §1.4) |
| In-IDE sprite preview gallery | `[x]` | `codotchi.openSpritePreview` (dev mode) — uses real `renderSpriteGrid()` with mood/color/weight/facing/animate controls |
| Evolution notification in event log | `[x]` | `evolved_to_*` event queues the `evolved` reaction (scale 1.0→1.3→1.0 with gold flash, 900 ms); no sound |
| Click to evolve | `[x]` | Every evolution except the egg hatching: the webview keeps drawing the old form with a pulsing gold glow and covers the sidebar with "✨ <Name> is evolving! Click to evolve" (`#evolution-overlay`, game screen `inert`), so no button works until the click. The click plays the `evolved` reaction on the latest state. The engine has already evolved the pet; only the display waits (`holdForEvolutionReveal` in `sidebar.js`). A death, new game or no-game message drops the prompt |
| Evolution held while unwell | `[x]` | A pet that reaches its threshold while sick or with hunger, happiness, energy or health at 0 does not evolve: `evolutionHeldUntilDay` is set to the next whole day and `evolution_held` is logged ("<Name> is ready to grow up, but has to be well first. Try again tomorrow."). It evolves on the first active tick of that day if well, or is held another day. The egg always hatches on time (`evolutionBlocked`, mirrored in the PyCharm engine) |
| Name after hatching | `[x]` | v2.43.0: the setup screen has no name box; the egg starts with the default name (custom character's or "Codotchi") and `nameChosen: false`. Once it hatches (after the hatch animation) a prompt covers the sidebar ("🐣 It's a cat! What will you call it?", `#naming-overlay`) with the name prefilled; submitting posts `rename`, which the router (and PyCharm) send to `renamePet` (trimmed, max `PET_NAME_MAX_LENGTH` 16, blank keeps the name). Saved as `nameChosen`; old saves count as named. The terminal plugins' `/codotchi rename` uses `renamePet` too |
| Egg has no needs | `[x]` | v2.43.0: a new pet starts with hunger, happiness and energy at 100 and `keepEggFull` holds them there after every tick and offline catch-up until it hatches, so the baby starts full. The egg can't be fed: `feedMeal` / `startSnack` / food items refuse with `meal_refused_egg` / `snack_refused_egg` (no allowance used), Feed and Snack are greyed out, and the terminal plugins say it's still an egg. No attention calls fire while it's an egg. Core engine + PyCharm `GameEngine.kt` |
| Egg keeps its animal secret | `[x]` | While the pet is an egg the info line shows `???` instead of the animal and pet type, and the VS Code status bar tooltip leaves out `Sprite:` |
| Egg-hatch animation | `[x]` | v2.22.0: the rocking widens 5°→12° as `dayTimer` nears the hatch threshold, with a faster wobble from 50% and shake bursts from 80%; cracks at 50% and 80%; `hatched` burst reaction on `evolved_to_baby` |

### 2.3 Pet Types

| Type        | Tendency                                | Status |
|-------------|-----------------------------------------|--------|
| Codeling     | Balanced                               | `[x]`  |
| Bytebug      | Faster hunger decay, faster energy regen| `[x]` |
| Pixelpup     | Faster happiness decay                  | `[x]`  |
| Shellscript  | Slower hunger decay, higher base health | `[x]`  |

---

## 3. Care Actions

| Action      | Effect                                           | Constraint                               | Status |
|-------------|--------------------------------------------------|------------------------------------------|--------|
| Feed Meal   | Hunger +15 (Stu +10), Weight +5 (Stu +4) | Max 3 meals, Stu 10; persisted allowance refills only after full normal sleep at 100 energy | `[x]` |
| Feed Snack  | Happiness +5, Hunger +5 (Stu +2), Weight +3 (Stu +2) | Max 7 snacks, Stu 15; same full-sleep-only reset. Max 3 on floor; 4th refused, button disabled while full. Streak resets on meal, play, pat, successful Praise or sleep | `[x]` |
| Play        | Happiness +15, Energy −25, Weight −5 | Flat weight cost for every normal game, win or lose; Stu retains −5 standard / −8 vigorous. Requires Energy ≥ 25; resets snack streak | `[x]` |
| Pat         | Happiness +10, Energy −20                        | Requires Energy ≥ 20; resets snack streak | `[x]`  |
| Sleep       | Energy regenerates; 3% per-tick chance to recover from sickness | Manual sleep requires energy < 40 (fixed threshold, currently 2 × pat cost); Sleep stays clickable and refused clicks show "Name is not tired enough to sleep yet"; refusal preserves snack streak/call/XP; normal Wake and automatic break naps unchanged | `[x]`  |
| Wake        | Manually end sleep                               | —                                        | `[x]`  |
| Clean       | Removes all droppings; prevents sickness         | —                                        | `[x]`  |
| Medicine    | Cures sickness after 3 doses (no health boost)   | —                                        | `[x]`  |
| Praise      | Discipline +10; always resets consecutive snacks | Any successful Praise, with or without a call/nap. Refused while sick; never refills food or cures sickness | `[x]` |
| Scold       | Discipline +10                                   | —                                        | `[x]`  |
| Light off   | Force sleep early (manual bedtime)               | —                                        | `[x]`  |

### 3.1 Attention Calls

The pet fires IDE notifications demanding care, with a **1-minute active
(non-idle) response window** (the random calls use the configurable
fixed 10-minute window instead). Idle time does NOT count toward the timer.

The notification closes itself once the call is answered, expires or is replaced
(`shouldDismissAttention`, since v2.32.2). VS Code shows it with `withProgress`
so it can be closed from code; PyCharm calls `Notification.expire()`. Since v2.33.1
the VS Code popup also hides itself after 10 s (`ATTENTION_NOTIFY_HIDE_MS`) while the
call stays active; PyCharm's `BALLOON` group already auto-hides.

| Trigger                                            | Attention Type    | Correct Response        | Expiry penalty                         | Status |
|----------------------------------------------------|-------------------|-------------------------|----------------------------------------|--------|
| Hunger < 25                                        | `hunger`          | Feed meal or snack      | Hunger −10                             | `[x]`  |
| Happiness < 40                                     | `unhappiness`     | Play or praise          | Happiness −10                          | `[x]`  |
| Poop present (log-chance, rises with uncleaned ticks; not while idle)| `poop`          | Clean                   | Care mistake; sick only if poops ≥ 5   | `[x]`  |
| Sick                                               | `sick`            | Medicine                | Health −10                             | `[x]`  |
| Energy < 20                                        | `low_energy`      | Sleep                   | Happiness −10                          | `[x]`  |
| Health < 50                                        | `critical_health` | Feed meal or snack      | Health −10, Happiness −10              | `[x]`  |
| Random misbehaviour (log-chance, child+)           | `misbehaviour`    | Scold                   | Health −10 + careMistakes/lifetimeCareMistakes +1 | `[x]`  |
| Random gift (log-chance)                           | `gift`            | Praise (+happiness +15) | Happiness −5 + careMistakes/lifetimeCareMistakes +1 | `[x]`  |
| Random craving (log-chance, any hunger; not while idle/asleep/sick/full) | `craving` | The craved food: meal (Feed) or snack (Snack). Characters with `snackCravings` name the snack (Tim: a tea; Stu: a pint or some salmon, picked per craving by `cravingItemFor`) | Health −10 | `[x]`  |
| Random "play with me" (log-chance; energy ≥ 25, not sick) | `play`    | Play (any mini-game)    | Health −10                             | `[x]`  |
| Random "pat me" (log-chance; energy ≥ 20)         | `pat`             | Pat                     | Health −10                             | `[x]`  |
| Every 30 active, awake minutes (`BREAK_CALL_INTERVAL_TICKS = 600`; only praising the call restarts the timer — idle/deep idle pause it, an ignored call re-fires after its 5-min expiry cooldown; after need calls, before whims) | `break` | Praise (+happiness +15, pet takes a 5-minute break nap — `BREAK_NAP_TICKS = 100`; can't be woken early, every stat but energy frozen, still ages) | None — no stat penalty, no care mistake | `[x]`  |

Notes:

- Response window: `ATTENTION_CALL_RESPONSE_TICKS = 20` active ticks (1 min) for need-based calls; poop, misbehaviour, gift, play, pat, craving and break use fixed `ATTENTION_CALL_EXPIRY_TICKS = 200` (10 active min). Neither window is configurable; legacy expiry settings are ignored. The chance counters for random calls only advance on active ticks, and misbehaviour / gift never fire while idle (BUGFIX-169).
- Post-answer cooldown: `ATTENTION_ANSWER_COOLDOWN_TICKS = 100` ticks (5 min)
- Post-expiry cooldown: `ATTENTION_EXPIRY_COOLDOWN_TICKS = 100` ticks (5 min)
- Cooldowns only count down on active (non-idle) ticks. TS and Kotlin share the same values (BUG-S06 / BUGFIX-166)
- Whim calls (craving, play, pat) come after every need-based call in the fire order, so a real need always wins. A craving asks for a meal once the pet has had 2+ snacks in a row or the snack caps are used up, so it never asks for a snack that would make the pet sick
- Only one call active at a time; `poop` call can fire while sleeping
- IDE notifications fire via `showWarningMessage` (VS Code) / `NotificationType.WARNING` (PyCharm)
- "Open Codotchi" button on notification focuses the sidebar/tool window
- Exception: when the pet is sick or losing health *while idle*, a separate "come back and rescue them" notification escalates to `showErrorMessage` (VS Code) / `NotificationType.ERROR` (PyCharm) and re-fires every 5 minutes while the condition persists, instead of firing once at warning level

---

## 4. Minigames

Four interactive minigames are implemented: **Left / Right**, **Higher or
Lower**, **Coin Flip** and **Boss Battle**. All are launched via a game-select overlay that appears when the
player presses the Play button. The **Pat** action is also accessible from this
same overlay. A non-game **Today's Token Cost** option is also available in the overlay —
it closes the overlay and fires a speech bubble above the pet showing today's cost, last-1h
cost, and average tokens per message; applies the same energy/happiness cost as a Pat (−20
energy, +10 happiness), but with no weight change and no `"patted"` event/reaction bubble.
Since v2.24.0 both hosts send the bubble as `{type: "showBubble", text, kind: "usage"}`
(`tokenCostBubbleMessage` in `vscode/src/tokenCostBubble.ts`, `tokenCostBubblePayload` in
`TokenCostBubble.kt`). While that bubble shows, the pet holds a device from
`window.spritePat.DEVICES`: a laptop for tim / stu / classic / dragon, a tablet for dog / sheep /
kangaroo, a phone for cat / snake and anything else. The screen shows three ticking bars. It slides
out over `DEVICE_SLIDE_MS` (300 ms) and uses `bubbleAlpha()`, so it holds for `BUBBLE_HOLD_MS` (6 s)
and fades over `BUBBLE_FADE_MS` (0.5 s) with the bubble. It is hidden while the pet sleeps.
The overlay no longer has a "Play or Pat" title (the custom-character `mgTitle` field is gone).
Which sources feed the bubble is controlled by `codotchi.tokenCostSources`
(VS Code) / three checkboxes in Settings > Tools > Codotchi (PyCharm): any
combination of `claudeCode`, `openCode` (both dollar-cost, from local usage
logs), and `copilot` (a GitHub Copilot premium-quota *percentage*, fetched
via GitHub OAuth sign-in — no PAT or org billing-admin access required; see
`copilotQuota.ts` / `CopilotQuota.kt`).

Each game runs in a temporary **game overlay** rendered inside the
sidebar (a `<div>` that covers the game screen for the duration of the game,
then disappears). Results are sent to the engine as `win` / `lose` with
the `game` identifier.

The `Play` button opens a **game select screen** so the player can choose
which minigame to play (or cancel).

### 4.1 Left / Right (Classic Tamagotchi)

*The closest port of the original Tamagotchi direction game.*

- Two pixel-art wooden doors are drawn on the `#mg-canvas` overlay (`minigameArt.drawDoors`, v2.22.2).
- The pet hides behind one. A "ready" animation plays for 0.5 s.
- A 3-second countdown is shown.
- Player clicks **Left** or **Right** before time runs out.
- The door opens to reveal the pet (correct door) or nothing (wrong door).
  v2.22.2: the pet's door shows ajar for 150 ms, then opens on a pixel face in
  the pet's palette; the other door fades and the chosen label turns green / red.
  The countdown and ✓ / ✗ are bitmap glyphs above the doors.
 - **Win**: Happiness +5–15 (delta; net +20–30 including play baseline).
 - **Lose / timeout**: Happiness −5 (delta; net +10 including play baseline).
- Rounds: 3 per session; best-of-3 determines overall win/lose sent to engine.
- `[S]` Setting `gotchi.leftRightTimeoutMs` (default 3000 ms) — adjustable for
  accessibility.

Status: `[x]`

### 4.2 Pattern Memory (Simon)

*Tests attention and short-term memory.*

- Four coloured buttons (matching the pet's colour palette) are arranged in a 2×2 grid.
- A sequence of 2–6 button flashes plays (length increases with each successful round).
- Player repeats the sequence by clicking the buttons.
- Feedback: correct button flashes green; wrong button flashes red and ends round.
- **Win** (complete full sequence): Happiness +20, Energy −15.
- **Partial** (3+ correct of 6): Happiness +10, Energy −10.
- **Lose** (< 3 correct): Happiness +5.
- Maximum 3 rounds per play session. Overall result (win/partial/lose) sent to
  engine.
- `[S]` Setting `gotchi.simonFlashDurationMs` (default 600 ms).

Status: `[ ]`

### 4.3 Catch the Bug

*An original coding-themed minigame.*

- 8–12 pixel-art "bug" sprites fall from the top of the canvas over 15 seconds.
- Bugs fall at varying speeds; faster bugs are worth more points.
- Player clicks/taps a bug to catch it before it reaches the bottom.
- Missed bugs accumulate; catching one clears it with a small "squish" flash.
- **Win** (≥ 60% caught): Happiness +20, Energy −15.
- **Partial** (40–59% caught): Happiness +10, Energy −10.
- **Lose** (< 40% caught): Happiness +5.
- `[S]` Setting `gotchi.catchTheBugDifficulty` — `easy` (slow, few bugs) /
  `normal` / `hard` (fast, many bugs).

Status: `[ ]`

### 4.4 Higher or Lower

*A simple number-guessing game faithful to classic Tamagotchi.*

- A number between 1 and 100 is displayed.
- Player clicks **Higher** or **Lower** to predict whether the next number is
  greater or smaller.
- 5 rounds per session.
- v2.22.2: the number sits on a pixel-art scoreboard card (bitmap digits, fixed
  width for 1–100). After a guess the border turns green / red, with an arrow
  for the way the number went and a ✓ / ✗.
 - **Win** (≥ 4 correct): Happiness +10–20 (delta; net +25–35 including play baseline).
 - **Lose** (≤ 3 correct): Happiness −5 (delta; net +10 including play baseline).

Status: `[x]`

### 4.5 Type Sprint

*A VS Code–flavoured minigame using the keyboard.*

- A short word or code token (3–8 characters, drawn from a built-in word list)
  appears on screen.
- An input box is auto-focused.
- Player types the word exactly within 5 seconds.
- Case-sensitive; backspace is allowed.
- **Win**: Happiness +15, Energy −10.
- **Lose / timeout**: Happiness +5.
- Word list is themed: `null`, `loop`, `push`, `async`, `yield`, etc.
- `[S]` Setting `gotchi.typeSprintWordLength` — `short` (3–5) / `normal` (3–8).
- `[S]` Setting `gotchi.typeSprintTimeoutMs` (default 5000 ms).

Status: `[ ]`

### 4.6 Coin Flip

*A pure luck game — no skill, just a 50/50 chance.*

- Player picks **Heads** or **Tails**.
- Result is determined by a 50/50 coin flip (`Math.random() < 0.5`).
- **Win**: Happiness +0 (`MINIGAME_COIN_FLIP_WIN = 0`; net +15 including play baseline).
- **Lose**: Happiness −10 (`MINIGAME_COIN_FLIP_LOSE = −10`; net +5 including play baseline).
- Single round per play session.
- **Stu plays Blackjack instead** (v2.27.1): one round against the dealer from a
  shuffled 52-card deck, Hit / Stand, dealer hits to 17, a natural beats a
  three-card 21. Win +10 (`MINIGAME_BLACKJACK_WIN`), push 0, lose −10. Cards are
  drawn by `minigameArt.drawBlackjackTable`; the game id is `blackjack` and the
  result can be `"push"`.
- **The dog plays Fetch instead** (v2.32.0, redesigned v2.32.1): throw Left or
  Right. The ball arcs across the pet's own stage and off that edge while the dog
  picks a side and runs off it. The right side: it comes back with the ball. The
  wrong side: it comes back empty-handed. Its side is random each throw, and it
  keeps its current facing until it runs, so facing gives nothing away. One
  throw: a catch wins, a miss loses (50/50, no hints).
  The dog trots (about 1.3 s per run across the stage). Game id `fetch`,
  with Coin Flip's rewards (`minigameStatsKey`). Moves come from
  `minigameArt.fetchPlan` / `planPose` / `fetchBallPose`, driven by the
  animation loop (`stageGame`, `stageGamePose`, `drawStageGame` in sidebar.js).
  Accepting the dog's gift (Praise) opens Fetch straight away.
- **The dog plays Tug-of-War instead of Left / Right** (v2.32.0, redesigned
  v2.32.1): a rope runs from the dog's mouth to your (left) edge of the stage.
  Each round the dog secretly pulls or rests; **Hold** beats a pull and **Pull**
  beats a rest (`tugWon`). A win drags the dog one step towards you, a loss lets
  it back one step. 3 rounds. Scored from the dog's side: if the dog takes 2+
  rounds the result is win (the pet gets the winner's reward); if you take 2+
  it is lose. Game id `tug_of_war`, with Left /
  Right's rewards and the normal flat 5-weight game cost. Rope drawn by `minigameArt.drawTugRope`.
- **The kangaroo boxes instead of Left / Right** (v2.33.1): a second kangaroo
  hops onto the pet's stage ("Righto, gloves up!") and the two square up nose to
  nose ("You wouldn't, would ya?"). Each round you pick **Jab** or **Dodge** and
  the other roo jabs or dodges at random. A jab lands half the time whatever the
  other roo does; a dodge wins only if the other roo jabs
  (`minigameArt.boxingRoundWon`). Best of 3: first to 2 round wins takes the
  bout, then the opponent hops off. Game id `boxing`, with Left / Right's
  rewards and the normal flat 5-weight game cost. The boxers' positions come from where the
  kangaroo is actually drawn in its sprite box (`boxerBounds`, measured once
  per stage), so gloves sit on the paws and moves scale with the sprite
  (`boxingPx`, `boxingHomes`, `boxingPaw`, `boxingPose`). Reduced motion
  shows the bout without lunges or hops.
- **The cat plays Laser Pointer instead of Left / Right** (v2.33.5): a red dot
  (7×7 art pixels: dark outline, pulsing glow, white-hot centre, with a faint
  beam from the top of the stage, `drawLaserDot`) sweeps back and forth along
  the floor of the pet's stage
  (`minigameArt.laserDotX`) while the cat watches from wherever it was standing
  (`laserHomeX`, no jump to the middle). **Pounce!**
  catches it if the dot is within the try's window of the cat's middle
  (`laserCaught`); a catch pins the dot under the paw with a POW, a miss sends
  it zipping off. Three tries, first to 2 catches; each try is quicker with a
  narrower window (`laserRound`), and an untouched dot wanders off after
  `LASER_ROUND_MS` (10 s). Game id `laser`, with Left / Right's rewards and
  the normal flat 5-weight game cost. Reduced motion keeps the plain Left / Right.
- v2.22.2: a pixel-art coin (crown for heads, "T" for tails) tosses and spins
  for about 0.8 s before landing on the result; reduced motion shows the result
  straight away.

Status: `[x]`

### 4.7 Boss Battle

*A short mind-game against a coding boss (v2.30.0). A dev-mode preview: hidden unless dev mode and `codotchi.devModeBossBattle` are on; `devModeBossBattleAlways` makes it playable with no boss unlocked. Hosts pass `bossAccessFor(devMode, enabled, always)` ("off" | "queue" | "always") to `applyMinigameResult` and the webview.*

- Rules and art live in `vscode/media/bossArt.js` (`window.bossArt`), loaded after
  `minigameArt.js`; PyCharm copies and inlines it like the other webview scripts.
- **Unlocks** (core `PetState.pendingBosses`): `awardXp` queues one boss per pet-level
  milestone passed (`isBossMilestone`: 3, 5, 10, then every 5; tier from
  `bossIdForLevel`; at most `BOSS_QUEUE_MAX` = 3) and emits `boss_unlocked` (bubble +
  log line, shown even with levels off). The picker button is hidden until a boss
  is waiting, then shows the count. A win pops the queue; a loss keeps the boss. The
  host ignores a `boss_battle` result with nothing queued (`boss_battle_no_boss`).
  Old saves at level 3+ start with one boss of their tier.
- The battle uses the queued boss (`createBattle(pet, rng, bossId)`); its HP (+3/level)
  and attack (+0.2/level) scale with the pet's level.
- Pet stats (`petBattleStats`): level sets base HP (32 + 2/level) and attack
  (8–12 + 0.5/level). Health scales HP, energy Attack, discipline Guard's reflect
  (60%) and happiness Patch (25% of max HP), each ×0.8–×1.2 (`careMod`). Care
  never decides who wins a clash.
- **Hidden clashes**: each round the pet and the boss secretly pick **Attack**,
  **Guard** or **Patch**, revealed together. Attack beats Patch (×1.8 hit, cancels
  the heal), Patch beats Guard (a free heal), Guard beats Attack (blocks and
  reflects). Ties: Attack/Attack trade half hits, Guard/Guard nothing, Patch/Patch
  both heal half. 2+ wins in a row make the next win ×1.25 (combo, both sides).
- **Boss habits** (`bossWeights`, never shown): Syntax Wraith Patches after you
  Attack, Guards after two Attacks and repeats a stance that lost; NullPointer
  Demon is Attack-heavy and Patches after you Guard; StackOverflow Behemoth is
  Guard-heavy and Attacks after it Guards. Below 40% HP each switches to a rage
  table (Wraith heals, Demon never Patches, Behemoth alternates Guard/Patch).
  Every boss leans towards countering the stance you used most in the last 4 rounds.
- **Fights always end**: each Patch heals ×0.75 the last (fatigue; a winning Patch
  adds none), and from round 12 both sides take 3 (+1 per round) overtime damage.
  Both at 0 is a loss. Tuned (`bossArt.test.ts`, every milestone) so learning the
  habits wins ~70–90%, random picks ~25–45% and spamming one stance ≤ ~30%.
- Placeholder 16×16 sprites with a 1-pixel bob, a white hit flash, a red rage tint,
  heal sparkles, pixel HP bars, the clash reveal (pet stance left, boss right) and
  the boss's last 5 stances on `#mg-canvas`, plus a text history line; reduced
  motion skips the flashes. Imported art will replace the sprites later.
- Sends `{ command: "play", game: "boss_battle", result: "win"|"lose" }`.
  **Win**: +10 (net +25), `boss_battle` XP (40, capped 40/h and 80/day),
  `bossBattleWins` and `minigameWins` +1, unlocks Champion. **Lose**: −5 (net +10).

Status: `[x]`

### Minigame Architecture Notes

- All game logic (timers, scoring, animations) runs entirely in `sidebar.js`.
- Game results are sent to the extension host as:

  ```js
  vscode.postMessage({ command: "play", game: "<id>", result: "win"|"partial"|"lose" })
  ```

- `gameEngine.ts` `applyMinigameResult()` maps game id + result → stat deltas.
- Add new games by: (1) adding an overlay render function in `sidebar.js`,
  (2) wiring up its result message, (3) adding a case in `applyMinigameResult`.

### Minigame Reward Reference

All minigame deltas are applied **on top of the play baseline (+15 happiness)**
that fires when Play is pressed. Net totals reflect delta + baseline.

| Game | Result | Delta | Net total | Constant(s) |
|------|--------|-------|-----------|-------------|
| Left / Right | Win | +5–+15 (random) | +20–+30 | `MINIGAME_LR_WIN_MIN = 5`, `MINIGAME_LR_WIN_MAX = 15` |
| Left / Right | Lose | −5 | +10 | `MINIGAME_LR_LOSE_DELTA = -5` |
| Higher or Lower | Win | +10–+20 (random) | +25–+35 | `MINIGAME_HL_WIN_MIN = 10`, `MINIGAME_HL_WIN_MAX = 20` |
| Higher or Lower | Lose | −5 | +10 | `MINIGAME_HL_LOSE_DELTA = -5` |
| Coin Flip | Win | 0 | +15 | `MINIGAME_COIN_FLIP_WIN = 0` |
| Coin Flip | Lose | −10 | +5 | `MINIGAME_COIN_FLIP_LOSE = -10` |
| Blackjack (Stu) | Win | +10 | +25 | `MINIGAME_BLACKJACK_WIN = 10` |
| Blackjack (Stu) | Push | 0 | +15 | `MINIGAME_BLACKJACK_PUSH = 0` |
| Blackjack (Stu) | Lose | −10 | +5 | `MINIGAME_BLACKJACK_LOSE = -10` |
| Fetch (dog) | Win / Lose | as Coin Flip | +15 / +5 | `minigameStatsKey("fetch") = "coin_flip"` |
| Tug-of-War (dog) | Win / Lose | as Left / Right | +20–+30 / +10 | `minigameStatsKey("tug_of_war") = "left_right"` |
| Boxing (kangaroo) | Win / Lose | as Left / Right | +20–+30 / +10 | `minigameStatsKey("boxing") = "left_right"` |
| Laser Pointer (cat) | Win / Lose | as Left / Right | +20–+30 / +10 | `minigameStatsKey("laser") = "left_right"` |
| Boss Battle | Win | +10 | +25 | `MINIGAME_BOSS_BATTLE_WIN = 10` |
| Boss Battle | Lose | −5 | +10 | `MINIGAME_BOSS_BATTLE_LOSE = -5` |
| Pat | — | +10 (flat total) | +10 | `PAT_HAPPINESS_BOOST = 10` (no play baseline) |

---

## 5. Pet Movement & Animation

All movement is **purely visual and client-side**. No position or animation
state is ever sent to the extension host or persisted. The last received
`PetState` snapshot is kept in a `sidebar.js` variable so the animation loop
can read mood, stage, sick, sleeping, and the events array.

### 5.1 Stage Area Resize

The current canvas is 64×64 — too small to wander in. The stage needs a larger
footprint to make movement readable.

| Change | Detail | Status |
|--------|--------|--------|
| Expand canvas to full sidebar width | Read `canvas.parentElement.clientWidth` on load and on window resize; set `canvas.width` dynamically | `[x]` |
| Stage height setting | `stageHeight` preset: Compact 150 / Normal 180 / Tall 210 / Extra tall 240 px (v2.22.1; was 180 / 240 / 320 / 400) (`stageHeightPx` in `vscode/src/stageHeight.ts`, `pycharm/.../StageHeight.kt`); canvas CSS height is dynamic (`height: auto`) so pixel buffer and display always match | `[S]` |
| Sprite size unchanged | The drawn body size is still driven by stage scale; the extra space is used for movement | `[x]` |
| Smooth sprite rendering (experimental) | `image-rendering: auto` on `#sprite-canvas` and `.sprite-container` — browser bilinear-interpolates on upscale instead of nearest-neighbour; reduces pixelation at larger sidebar widths | `[x]` |

### 5.2 Animation Loop

Replace the current one-shot `drawSprite(state)` call (triggered only on
`stateUpdate` messages) with a continuous `requestAnimationFrame` loop.

- Loop runs at 30 fps when idle and at the display frame rate (~60 fps) for 3 s
  after user input, reactions and speech bubbles (v2.30.1); it manages its own delta-time.
- The loop stops entirely while the panel is hidden (`document.hidden` or the
  host's `panelVisibility` message), off the game screen or once the pet is dead,
  and restarts on the next state, screen or visibility change (v2.30.1).
- On each frame: update position → update reaction queue → clear canvas → draw sprite at (x, y).
- `stateUpdate` messages from the extension host update the stored state snapshot
  and push new reaction animations onto the queue; they do not themselves draw.
- When `gotchi.reducedMotion` is `true` (or the OS `prefers-reduced-motion`
  media query is set), the rAF loop is not started and `drawSprite` is called
  once per `stateUpdate` at a fixed centre position, preserving the current
  behaviour exactly.

Status: `[x]`

### 5.3 Idle Wandering

The pet drifts around the stage when no reaction animation is playing.

| Property | Behaviour |
|----------|-----------|
| Velocity | Small random (vx, vy) vector; magnitude scales with mood speed (see 5.4) |
|----------|-----------|
| Boundary bounce | When the sprite edge hits the canvas edge, the relevant velocity component is negated |
| Random pause | Every 3–8 seconds (random) the pet stops, holds for 0.5–2 s, then picks a new direction |
| Sprite flip | Sprite is drawn mirrored when `vx < 0` using `ctx.scale(-1, 1)` before drawing |

Status: `[x]`

### 5.4 Mood & State Locomotion

| State | Movement behaviour |
|-------|--------------------|
| Happy | 1.5× base speed; small upward hop every ~4 s (brief vy impulse upward then gravity pull back); hops fire on all moods during idle wandering |
| Neutral | 1× base speed; steady, calm wandering |
| Sad | 0.4× base speed; gravitates toward the bottom of the stage; pauses more often |
| Sleeping | Fully stationary; subtle slow vertical breathing bob (±2 px, ~1 cycle per 3 s) |
| Sick | Slow tremor: rapid small random offset on each frame (±1–2 px); rarely translates |
| Hungry (hunger < 20) | Slightly erratic — direction changes more frequently |

Status: `[x]`

### 5.5 Stage-Based Speed

| Stage | Base speed (px/s) | Notes |
|-------|-------------------|-------|
| Egg | 0 | Rocks left–right in place (rotation ±5°); no translation |
| Baby | 22 | Very small, slow wobble |
| Child | 35 | First real wandering |
| Teen | 30 | Confident movement |
| Adult | 28 | Slightly more settled than teen |
| Senior | 15 | Slower; pauses longer |

Status: `[x]`

### 5.6 Reaction Animations

Short-lived one-shot animations triggered when specific event strings arrive in
`PetState.events`. Each animation overrides wandering for its duration, then
hands control back.

| Event string | Animation | Duration |
|--------------|-----------|----------|
| `fed_meal` / `fed_snack` | Bob at the bowl: one bob for a snack, two for a meal | meal 1000 ms (v2.24.3), snack 500 ms |
| `played` | Jump with 360° spin (canvas rotate transform). v2.43.0: Classic (and every species drawn as classic) kicks a ball instead: a ball rolls in, Classic winds up and kicks it off-stage in an arc (`window.spriteCare.kickMotion` / `kickBallPos`) | 700 ms (Classic kick 1100 ms) |
| `fell_asleep` | Slow drift downward to bottom-centre, then stop | 600 ms |
| `woke_up` | Stretch scale from 0.8→1.0 upward | 400 ms |
| `scolded` | v2.43.0 (`window.spriteCare`): a wagging-finger hand over the head while the pet flinches (first half), then each pet's sulk (`SCOLD_MOTION`): cat, sheep, kangaroo, Tim and Stu turn their backs (sheep stamps first, kangaroo leans back, Tim and Stu blush); dog ducks low; snake shrinks into a coil; dragon sinks with sulky smoke; classic deflates (unknown types use classic). A sweat drop and a grey "hmph" (dog "...", snake "sss") by the head (`careParticles`). Was a 500 ms recoil | 1200 ms |
| `cleaned` | v2.43.0 (`window.spriteCare`): a broom (Stu: a hand-vac), sized to the poops, sweeps three strokes across the floor from the side away from the pet, kicking up dust; each poop that was there turns to sparkles as the broom reaches it. Then each pet's reaction (`CLEAN_MOTION`): cat licks a paw, dog shakes off water, snake stretches up, sheep fluffs out, kangaroo one big hop, dragon blows a smoke ring, Tim stretches, Stu hops, classic squish-bounces. A sleeping pet only gets the broom. Answering a poop call plays it too | 1400 ms |
| `praised` | Jump + brief yellow flash behind sprite | 600 ms |
| `evolved` | Scale up from 1.0→1.3→1.0 with colour flash | 900 ms |
| `hatched` (`evolved_to_baby`) | Baby grows 0.5→1.0 out of the egg; shell halves fly apart; gold sparkles | 900 ms |
| `poop_appeared` | Pet briefly faces the poop position, then looks away | 700 ms |
| `became_sick` | Fast shake: ±4 px random horizontal jitter | 600 ms |
| `healed` | Brief green colour overlay fading out | 500 ms |
| `died` | Floats up 40 px and fades out under a gold halo; the dead screen appears when it ends (skipped with reduced motion) | 1200 ms |
| `patted` | Per-pet motion from `window.spritePat.MOTION` (`sprites.js`), anchored at the feet: dog wag + two hops, cat arch, sheep fleece puff, snake coil + sway, kangaroo two hops, dragon loop, classic double squish (unknown types use classic). A sleeved hand pats the head twice; hearts for every pet, "prr" for the cat, smoke for the dragon (`patParticles`, cap 24). Added v2.24.0. v2.27.1: Tim jogs a lap of the stage (`spritePat.runLap`, dust behind his feet) and Stu opens a sticker binder or pack (`spritePat.drawProp`, sticker particles); neither gets the hand or hearts, both blush. v2.33.1: the kangaroo's Bounce is three big hops (crouch, stretch, squash on landing) with dust puffs on each landing, and no hand or hearts | 1400 ms (Tim 2600, Stu 2200, kangaroo 1800) |

Reactions are stored in a simple queue; if a new one arrives while one is
playing, it is appended and plays immediately after.

Status: `[x]` — `died` added in v2.22.0 (BUG-S05, BUGFIX-173)

**Mood layer (v2.22.1).** Between reactions the pet shows its mood with
props, a squash/stretch and particles drawn around the unchanged sprite
(`window.spriteMood` in `sprites.js`). A reaction overrides the squash.

| Mood | Shown when | Layer |
|------|-----------|-------|
| eating | `fed_meal` / `fed_snack` reaction, or a 0.6 s floor-snack chomp | Bowl for a meal (the pet stands still during `fed_meal`, v2.23.0) that empties over a 3-frame chomp; no plate for a snack; crumbs |
| sleeping | `state.sleeping` | No props (blanket and pillow removed in v2.23.0, BUGFIX-178); squashed to 88 %; drifting z's |
| happy | `state.mood === "happy"` | Nothing most of the time; a ~1 s burst every ~30 s (first after ~20 s): two 4 % stretch pulses and 2–4 sparkles |
| sad | `state.mood === "sad"` | Steady 95 % droop; a ~1.5 s burst of 3 tears from the head side every ~30 s (first after ~10 s) |

Neutral and sick have no layer. The dragon hovers, so it gets no bowl.

### 5.7 Direction Flip (Sprite Mirroring)

The procedural `drawSprite` function currently always draws the pet facing
right. Update it to accept a `facingLeft` boolean and apply a horizontal
canvas mirror when true:

```js
// Before drawing the sprite body:
if (facingLeft) {
  ctx.save();
  ctx.translate(x + bodySize / 2, 0);
  ctx.scale(-1, 1);
  ctx.translate(-(x + bodySize / 2), 0);
}
// ... draw body, eyes, mouth ...
if (facingLeft) { ctx.restore(); }
```

Status: `[x]`

### 5.8 Reduced Motion

- `[S]` `gotchi.reducedMotion` (boolean, default `false`) — when true, skips the
  rAF loop entirely; sprite is drawn statically at canvas centre once per
  `stateUpdate`. Reaction animations are also skipped.
- On load, `sidebar.js` checks `window.matchMedia("(prefers-reduced-motion: reduce)")`;
  if matched, behaviour is the same as `gotchi.reducedMotion: true` regardless
  of the setting value.

Status: `[x]`

### 5.9 Implementation Notes

- Movement state held in `sidebar.js`: `petX`, `petY`, `petVx`, `petVy`,
  `facingLeft`, `reactionQueue`, `idleTimer`, `breathPhase`.
- `drawSprite(state, x, y, facingLeft)` — extend the existing signature.
- The rAF loop must be cancelled (`cancelAnimationFrame`) when the webview
  switches to the setup or dead screen to avoid drawing on the wrong canvas.
- Delta-time capped at 100 ms per frame to prevent large position jumps after
  tab-switch or focus loss.

### 5.10 Floor Item Sprites

Objects placed on the floor layer of the canvas (drawn before the pet so the
pet walks in front of them).

| Item | Trigger | Pixel art | Cleared when | Status |
|------|---------|-----------|-------------|--------|
| Gift box | `activeAttentionCall === "gift"` transitions in | 8×7 px at 2×, red body + gold ribbon/bow | Call dismissed (answered or expired) | `[x]` |
| Snack food (tea mug) | `fed_snack` event | tea mug: 6×7 at 2×, brown body with steam | Pet walks to it and eats it | `[x]` |

Both item types use the same `H - 4 - itemHeight` ground Y as poo sprites.
When snack items are present the pet's normal idle-wandering movement is
overridden to walk toward the nearest item; a brief pause fires on contact
before normal movement resumes.

---

## 6. Interaction Improvements

Features that deepen the existing care actions.

### 6.1 Weight Display and Management

| Feature | Status | Notes |
|---------|--------|-------|
| Show weight in info line (next to age/stage) | `[x]` | Weight removed from info line; now shown in status bar tooltip on hover |
| Weight-related mood modifier (overweight/skinny → happiness debuff) | `[x]` | >66 or <17 weight → happiness decays 1.5× faster; threshold events fire |
| Weight-based sprite width tiers | `[x]` | >80 → 1.5× wider; >50 → 1.25× wider; <17 (skinny) → 0.75× narrower |
| Passive weight decay (-1/min) | `[x]` | -1 weight every `WEIGHT_DECAY_TICK_INTERVAL` (10) ticks |
| Play button disabled when energy < 25 (show tooltip) | `[x]` | Refused via `play_refused_no_energy` event in log |

### 6.2 Sleep / Wake Cycle

| Feature | Status | Notes |
|---------|--------|-------|
| Manual "Lights Off" button to put pet to sleep early | `[x]` | Covered by the Sleep button: `sleep()` has no energy or time gate. A separate Lights Off control with canvas darkening is not built |
| Auto-wake after energy reaches 100 | `[x]` | Both persisted food counters reset only on completed normal sleep, including elapsed normal sleep offline. Starting sleep, early wake, break naps, restart and cross-window refresh never refill them. |
| `[S]` `gotchi.autoWake` (default true) — auto-wake when energy full | `[ ]` | |
| Sleep schedule: pet refuses to sleep if recently slept | `[ ]` | |
| Visual night-mode on canvas when sleeping | `[ ]` | Darken canvas background |

### 6.3 Overfeeding Feedback

| Feature | Status | Notes |
|---------|--------|-------|
| Show remaining meals allowed this cycle in the UI | `[x]` | Badge on Feed button; counts down from 3 |
| Disable Feed Meal button when at max meals | `[x]` | Badge disappears and button becomes unavailable |
| Show snack count remaining in the UI | `[x]` | Badge on Snack button; counts down from 7 (Stu 15); button disabled at 0 or when the floor is full (`maxFloorSnacks`: 3, Stu 5) |

### 6.4 Sickness UX

| Feature | Status | Notes |
|---------|--------|-------|
| Medicine doses remaining shown on button | `[x]` | `#medicine-left` badge on the Medicine button, shown only while sick (3 − `medicineDosesGiven`) — v2.26.0 |
| Disable Feed/Play while sick | `[x]` | v2.26.0 (BUG-S04): `feedMeal` / `startSnack` / `play` return `meal_refused_sick` / `snack_refused_sick` / `play_refused_sick`; Feed, Snack and Play are greyed out in the webview (so Pat and Token Cost in the Play menu wait too); terminal hosts print a "too sick" message; v2.33.7: `praise` returns `praise_refused_sick` and Praise is greyed out too, so a sick pet can't start a break nap |
| Sick animation (canvas shake or flicker) | `[x]` | `became_sick` reaction, constant tremor at 0.05× speed, red "+" indicator |

---

## 7. UI Navigation & Event Log

### 7.1 Screen Navigation

| Feature | Status | Notes |
|---------|--------|-------|
| Default view shows game screen (not setup) | `[x]` | Extension host sends state on open; routes immediately |
| Menu button on game screen → setup/home | `[x]` | `btn-new-game` label changed to "Menu" |
| Continue button on setup/home screen | `[x]` | Visible only when `hasActiveGame === true`; returns to game screen |
| UI refresh fix: setup screen not bounced by tick | `[x]` | `currentScreen` tracking suppresses `renderState` while on setup with live pet |
| Pet in an editor tab (VS Code only) | `[x]` | `codotchi.openInEditor` (palette + view/title ↗) opens a `WebviewPanel` (`codotchi.pet`) beside the editor; for Cursor, whose secondary sidebar is closed to extensions. `PetHostSet` (`vscode/src/petHosts.ts`) broadcasts to the sidebar and the tab; deep idle only when no host is visible; a serializer restores the tab after a reload (v2.34.3) |

### 7.2 Humanised Event Log

All events are displayed using the pet's name and human-readable sentences instead of raw event codes.

When the same event fires several times in a row (health-loss ticks like
`sickness_damage`, and repeated actions like patting, snacks or medicine), the
log shows it once with a `(×N)` counter instead of adding a new line each
time, so the 20-entry log doesn't fill up with identical entries. The line
keeps its first wording, so randomised messages don't change as the count
goes up. The death-screen log groups repeats the same way.

| Event | Log message | Status |
|-------|-------------|--------|
| `play_refused_no_energy` | `<Name> doesn't have enough energy to play!` | `[x]` |
| `sickness_damage` | `<Name> is losing health from being sick!` (Tim: "from too much gluten!") | `[x]` |
| `starvation_damage` | `<Name> is starving and losing health!` | `[x]` |
| `unhappiness_damage` | `<Name> is miserable and losing health!` | `[x]` |
| `exhaustion_damage` | `<Name> is exhausted and losing health!` | `[x]` |
| `evolved_to_<stage>` | `<Name> evolved into <stage>!` | `[x]` |
| `fed_snack` | `<Name> had a snack.` (Tim: "drank some tea.") | `[x]` |
| `became_sick` | `<Name> got sick!` (Tim: "had too much gluten!") | `[x]` |
| All other events | Named equivalents (e.g. fed, slept, woke, cleaned) | `[x]` |

### 7.3 Canvas Speech Bubbles

Selected events cause the pet to speak via a canvas-drawn speech bubble that follows the pet above its head.

| Trigger | Condition | Status | Notes |
|---------|-----------|--------|-------|
| Attention call fired | Any `attention_call_*` event (not answered/expired) | `[x]` | Highest priority per tick |
| Minigame result | Any `minigame_*_win` / `minigame_*_lose` event | `[x]` | Not triggered by pat |
| Commit activity | `commit_activity_rewarded` event | `[x]` | |
| Save / code activity | `code_activity_rewarded` event | `[x]` | Lowest priority per tick |
| Pet dies | `died` / `died_of_old_age` transition | `[x]` | Fires once on the death tick |
| Pet falls asleep | `fell_asleep` event | `[x]` | Random pick from 4 Zzz texts; persists indefinitely until wake |
| Pet wakes up | `woke_up` / `auto_woke_up` event | `[x]` | Clears the persistent sleep bubble |
| Scold (attention call) | `scolded` + `attention_call_answered_misbehaviour` | `[x]` | Random pick from 4 scold texts |
| Praise (attention call) | `praised` + `attention_call_answered_gift` or `_answered_unhappiness` | `[x]` | Random pick from 4 praise texts |
| Break reminder | `attention_call_break` | `[x]` | "30 minutes already! Remember to take a break — praise <name> …"; drawn above the z's / hearts |

Bubble behaviour:
- Text reuses `humaniseEvent()` strings for most triggers; inline random-pick arrays for sleep/praise/scold
- One bubble at a time — new events replace the current bubble immediately (except sleep bubble, which cannot be overwritten)
- Bubble stays visible for 6 s then fades out over 0.5 s; sleep bubble has `fadeOutMs = Infinity` — never fades, rendered at full alpha until explicitly cleared on wake
- All bubbles suppressed while `petIsSleeping === true` (set on `fell_asleep`, cleared on `woke_up`/`auto_woke_up`)
- Priority order (non-sleeping only): attention calls > minigame > praise > scold > commit > save
- Praise/scold texts are from Codotchi's perspective (e.g. `"I feel so loved."`, `"Sorry... I'll stop."`)
- Bubble follows the pet horizontally; flips below the pet if too close to canvas top edge
- Rendered on `#sprite-canvas` via Canvas 2D API; also works in reduced-motion mode via `drawStaticPet`

---

## 8. Coding Activity Rewards

| Feature | Effect | Status | Notes |
|---------|--------|--------|-------|
| File save reward | Happiness +5, Discipline +2 | `[x]` | Throttled to 1 per 30 s; suppressed during idle or deep-idle (`wasIdle`/`wasDeepIdle` guard in `handleFileSave`); VS Code detects via `onDidSaveTextDocument` (IDE saves) + `FileSystemWatcher` on source-file glob (terminal/external/AI saves); PyCharm via `FileDocumentManagerListener` (IDE saves) + VFS `BulkFileListener` (terminal/external/AI saves) |
| Save streak (5 saves / 30 min) | Happiness +10 bonus | `[ ]` | Partially in DESIGN.md |
| Save streak (10 saves / 1 hr) | Happiness +15, Weight −1 | `[ ]` | |
| Git commit event | Happiness +15, Discipline +2 | `[x]` | Throttled to 1 per 5 min; suppressed during idle or deep-idle (`wasIdle`/`wasDeepIdle` guard in `handleCommit`); VS Code via `FileSystemWatcher` on `.git/COMMIT_EDITMSG` per workspace folder (catches all commit sources: terminal, VS Code UI, AI agents, --amend); PyCharm via JVM `WatchService` on `.git/COMMIT_EDITMSG` |
| Test pass event | Happiness +5, Energy −5 | `[ ]` | Parse task output |
| `[S]` `gotchi.codingRewards` (default true) | Enable/disable all coding rewards | `[ ]` | |
| `[S]` `gotchi.codingRewardThrottleSeconds` (default 30) | Reward cooldown | `[ ]` | |

### 8.1 Idle Detection

When the IDE has had no activity for ≥ **1 minute**, the pet is considered
idle. Hunger, happiness, and **energy** decay are all reduced to **10% of the
normal rate** (one in every 10 ticks fires decay; the rest are skipped). Aging
is also slowed to 10% during idle.

When the IDE has been idle for ≥ **10 minutes**, the pet enters **deep idle**.
Aging stops entirely (`ageIncrement = 0`) during deep idle.

**No health loss while idle (BUGFIX-165):** while the pet is idle (regular
*or* deep), health never goes down. Starvation, unhappiness, exhaustion and
sickness damage are skipped, and the senior old-age rolls don't run. A sick
pet stays sick but takes no damage.

**Idle safety floor:** applied after every other stat-decay/damage block in
`tick()`. On every idle tick, health is clamped to its value entering the
tick. In deep idle, hunger, happiness and energy are always held at
`IDLE_STAT_FLOOR = 20`, even for healthy pets (BUGFIX-229). Regular idle keeps
the floor conditional on sickness/a damage state. It is capped at the stat's value
entering the tick (`min(previousStat, 20)`), so a stat already below 20 is
never raised back up and cannot decay further in deep idle (BUGFIX-149/229).
`_damage` events are stripped from idle
ticks (BUGFIX-150).

Aging does **not** advance while the IDE is closed (`applyOfflineDecay`
preserves `dayTimer`/`ageDays` exactly).

| Threshold | Constant | Value |
|-----------|----------|-------|
| Idle after | `IDLE_THRESHOLD_SECONDS` | 120 s (2 min) — default of `codotchi.idleThresholdSeconds` |
| Deep idle after | `IDLE_DEEP_THRESHOLD_SECONDS` | 600 s (10 min) — default of `codotchi.idleDeepThresholdSeconds` |
| Decay divisor | `IDLE_DECAY_TICK_DIVISOR` | 10 (1 pt/min vs 10 pt/min active) |
| Stat floor (all deep idle; regular idle + sick/damage) | `IDLE_STAT_FLOOR` | min(previous stat, 20) — hunger, happiness, energy (health never drops while idle) |

Activity is tracked via `onDidChangeTextEditorSelection`, `onDidChangeTextDocument`,
`onDidChangeWindowState`, and `onDidChangeActiveTextEditor`. Any of these events
resets the idle timer. Additionally, any sidebar button click resets the timer
(BUGFIX-015: `markActivity` called at the top of `handleWebviewMessage`), and
mouse movement inside the sidebar panel resets it via a throttled `mousemove`
listener (at most once per 30 s) that posts `{ command: "user_activity" }` to
the host.

**Idle guard on coding rewards:** Both `handleFileSave` and `handleCommit` in
`events.ts` check `state.wasIdle` and `state.wasDeepIdle` before applying any
reward. If either is `true`, the boost is silently skipped. This means saves
and commits that happen while the IDE is idle do **not** give happiness boosts —
the pet only benefits from coding activity when the developer is actively present.
`wasIdle`/`wasDeepIdle` are the previous-tick snapshot written into `PetState` by
`tick()`, so no extra wiring is needed; `handleFileSave`/`handleCommit` read them
directly from the state returned by `getState()`.

**AI mode interaction:** With `gotchi.aiMode = true`, the three events that would
normally reset the idle timer (document change, cursor move, tab switch) are all
suppressed. This means an AI coding agent working autonomously will let the pet
drift into idle and eventually deep-idle as designed. Because of the idle guard
above, file saves and commits made by the AI agent during idle also give no
happiness boost — the pet correctly stays in its idle-protected state throughout
an unattended AI session.

When the sidebar panel is **hidden** (collapsed, tab switched away, etc.) the
extension immediately sets `lastActivityMs` back by `idleDeepThresholdSeconds`
so the very next tick enters deep idle without waiting 10 minutes. When the
panel is **shown** again, `lastActivityMs` is reset to `now` so the pet exits
deep idle instantly (the 60-second re-entry grace period then applies). The
equivalent mechanism in PyCharm uses `ToolWindowManagerListener.toolWindowHidden`
/ `toolWindowShown` to call `markDeepIdle()` / `markActivity()` on `CodotchiPlugin`.

Status: `[x]`

---

## 9. Sickness & Death

| Feature | Status | Notes |
|---------|--------|-------|
| Sickness from overfeeding snacks (>3 consecutive) | `[x]` | |
| Sickness from uncleaned poops (≥ 5 for 20 active ticks) | `[x]` | `MAX_UNCLEANED_POOPS_BEFORE_SICK = 5`, `POOP_SICK_GRACE_TICKS = 20` (≈ 1 min); counter frozen while idle/asleep, reset by Clean (BUGFIX-165) |
| Health reaches 0 → death | `[x]` | |
| Hunger stays 0 for 3+ ticks → health damage | `[x]` | `starvation_damage` event; humanised in event log; does **not** trigger sickness — only poop/overfeeding do |
| Unhappiness health drain | `[x]` | `unhappiness_damage` event; humanised in event log |
| Energy stays 0 while awake → health damage (2/tick) | `[x]` | `exhaustion_damage` event; slower than starvation/unhappiness (2 vs 5/tick) |
| Sleep decay: hunger/happiness lose 1 every 5th sleeping tick | `[x]` | Prevents infinite stat preservation during extended sleep |
| Sickness health drain message | `[x]` | `sickness_damage` event; humanised in event log |
| Death screen with age/stage stats | `[x]` | Old-age deaths also show only `Care score: N` (existing current-stage score, rounded 0–100), including after reload; other deaths do not show it. |
| Cat moves on instead of dying | `[x]` | v2.34.1: a cat's `died` / `died_of_old_age` reads "has gone back to its original owners" or "has gone off hunting" and moved on (picked from `spawnedAt`); trots off instead of the halo; game over title "<name> has moved on."; toast in both IDEs |
| Senior natural death (age-scaled chance after age ≥ 365d) | `[x]` | Roll fires once per eligible active day boundary, **only if the pet was sick at some point in the day just ended** (`wasSickToday`, any cause, even if cured); chance is `min(1, 10 × base)`, where the base ramps from 0.1%–1.0%/day at day 365 (best/worst care) to 5%–10%/day at day 1825, capped there. Tuned so perfect care survives day 365 → 730 about 50% of the time. Risk averages happiness, weight, discipline and lifetime care-mistake factors. Same probabilities for deathless pets. See [Developer Notes](../DEV_NOTES.md#senior-old-age-chances-and-deathless-mode) for the full table and formulas. |
| Senior age-related random sickness (after age ≥ 365d) | `[x]` | Fires `became_sick_old_age` event once per day boundary; chance = `3 × computeOldAgeDeathChance(state)` (`OLD_AGE_SICK_CHANCE_MULTIPLIER = 3`); skipped if already sick; the illness opens the next night's old-age death roll; message: "came down with an age-related illness." |
| Peaceful death animation | `[x]` | Covered by `died` reaction in section 5.6 (v2.22.0) |
| `[S]` `gotchi.offlineDecayMaxFraction` (default 0.60) | `[ ]` | Cap offline stat loss; value hardcoded, expose as setting |
| Deathless mode (default for new pets) | `[x]` | Health is floored at 1 for life; sickness, care mistakes and old age still apply. Choose **Leaderboard mode** at hatch to opt into death at 0 health and normal score eligibility. The IDE setting can preselect that option for future hatches. The confirmed menu action permanently switches an existing pet and requests withdrawal of that run from both public lists. A sealed `leaderboardIneligible = "deathless"` mark blocks submission, live push and high scores. |
| Afterlife: cremation record | `[x]` | v2.35.0, reworked in v2.35.1: the death screen has a single **⚱ Cremate** button; a pet left uncremated when a new one hatches is cremated then. Each cremation adds an entry (name, age, real time alive, date, ♾ marker; stage and cause in the tooltip), newest first, capped at 100. Stored per IDE (`codotchi.afterlife.v1` in VS Code globalState / PyCharm PropertiesComponent). "View Afterlife" toggle on the Menu (setup) screen with **Edit** (✕ per entry, `afterlife_remove`) and **Clear Afterlife** with confirm (`afterlife_clear`); `codotchi.afterlifeName` renames it. Logic in `vscode/src/afterlife.ts` / `pycharm/.../Afterlife.kt` |

---

## 10. Status Bar

| Feature | Status | Notes |
|---------|--------|-------|
| Mood emoji + name displayed | `[x]` | |
| Click to focus sidebar | `[x]` | Uses `codotchi.openPanel` command |
| Sprite name in status bar tooltip | `[x]` | `Sprite: <name>` shown for non-classic spriteTypes |
| Attention-needed indicator (⚠) | `[x]` | v2.26.0: text gets a "⚠ " prefix while `activeAttentionCall` is set and the tooltip leads with what the pet wants; "⚠ Sick!" tooltip line kept. Formatting in `vscode/src/statusBarText.ts` / `pycharm/.../StatusBarText.kt` |
| `[S]` `codotchi.statusBarEnabled` (default true) | `[x]` | v2.26.0: hides the VS Code item; blanks the PyCharm widget |

---

## 11. Persistence

| Feature | Status | Notes |
|---------|--------|-------|
| Full state saved to globalState on every action | `[x]` | |
| State loaded and restored on extension activation | `[x]` | |
| Offline decay applied on load (capped at 60%) | `[x]` | |
| Single-window ticker (multi-window isolation) | `[x]` | Only the focused window ticks; on focus-gain the window reloads globalState and resumes ticking; on focus-loss it saves and stops — **skipped when `aiMode` is on** (ticker always runs) |
| Focus-gated ticker (PyCharm) | `[x]` | Ticker stops when IntelliJ loses focus (`applicationDeactivated`) and restarts on focus-gain (`applicationActivated`); state saved immediately on focus-loss — **skipped when `aiMode` is on** |
| State migration when PetState schema changes | `[~]` | `deserialiseState` fills in defaults so older saves load, and `migrateStateFolder` moves old save files; there is no `schemaVersion` field yet |
| Export / import pet via JSON file | `[ ]` | For sharing or backup |
| Cross-IDE shared state bridge | `[x]` | VS Code, PyCharm, and OpenCode plugin all read/write `~/.config/gotchi/state.json` (Windows: `%APPDATA%/gotchi/state.json`); on load the copy with the newer `savedAt` timestamp wins |
| Manual refresh button (multi-window sync) | `[x]` | `$(refresh)` button in VS Code view/title bar and `AllIcons.Actions.Refresh` in PyCharm tool window title; calls `reloadFromDisk()` — reads shared file, applies offline decay, pushes to UI without saving (inactive window never overwrites active ticker) |
| Automatic file-watcher sync (multi-window) | `[x]` | VS Code: `fs.watch` on shared state file restarts automatically via 30s health-check; PyCharm: JVM `WatchService` on daemon thread with 200ms debounce; both skip reload when this window is the active ticker |
| OpenCode `/codotchi` slash command | `[x]` | Renamed from `/gotchi` in v0.10.1; supports `status`, `feed`, `pat`, `sleep`, `clean`, `medicine`, `show`, `hide`, `warnthreshold <amount>`, `shoutthreshold <amount>`, `rename <name>` (OpenCode pet only) |
| OpenCode npm package (`opencode-codotchi`) | `[x]` | Globally-installable distribution of the OpenCode plugin; add `"plugins": ["opencode-codotchi"]` (OpenCode 2; `"plugin"` on 1.x) to `~/.config/opencode/opencode.json` (the plugin registers `/codotchi` itself), or run `npx opencode-codotchi --install` for the file-based install |
| OpenCode ASCII art in every tool response | `[x]` | When enabled via `/codotchi show`, the pet's ASCII sprite + contextual speech bubble (mood + session coding stats + daily cost/token spend) appears in every tool response |
| OpenCode ASCII sprite redesign | `[x]` | All 6 life stage sprites redesigned with distinct silhouettes (v0.10.3) |
| OpenCode sprite after every LLM text response | `[x]` | Plain-ASCII speech bubble appended (in fenced code block) to every AI text response when art is enabled; `suppressNextTextArt` flag prevents double-sprite after explicit `/codotchi` calls (v0.10.4) |
| OpenCode daily cost + token speech | `[x]` | Pet mentions daily USD cost and average tokens-per-message in speech bubble; four tiers: token-only compact (cost=$0, tokens>0), normal (cost>0, < warn threshold), warning (>= warn), ALL CAPS shout (>= shout); thresholds configurable via `/codotchi warnthreshold` and `/codotchi shoutthreshold` (defaults: $30 / $50); cost and token totals persisted in `codotchi-daily.json` across sessions; reasoning tokens included in accumulation; displayed token figure is `dailyTokens / dailyMessages` (average per completed assistant message, comparable to the model's context window) rather than the raw cumulative total, falling back to the raw total before the first message of the day is counted |
| OpenCode-local unkillable pet | `[x]` | When no IDE pet is active, an OpenCode-resident codotchi auto-spawns (`codotchi-local.json`); evolves through all stages, gains activity from conversations and file edits; cannot die from neglect (health floored at 1); respawns automatically on old-age death; labelled `[OpenCode]`; default name is "Copilot"; can be renamed via `/codotchi rename <name>` |
| claude-codotchi merges identity with IDE pets | `[x]` | `resolveCanonicalPetPath()` in `state.mjs` finds the most-recently-modified VS Code/PyCharm state file (scanning both flat and per-workspace/per-project hash subdirectories); `loadStateFile()`/`saveStateFile()` adopt that pet as claude-codotchi's own — same pattern as claude-desktop-codotchi — instead of keeping a separate local pet, and write edits (feed, pat, etc.) back to it. Falls back to a private local pet (default name "Copilot") only when neither IDE has any state; that fallback pet is never written anywhere discoverable. Any other still-independent IDE pet saved within the last 60 s is still shown as an extra "peek" speech bubble below the primary one (BUGFIX-139) |
| VSCode "Today's Token Cost" play option | `[x]` | Button in the minigame-select overlay; reads `~/.claude/projects/*.jsonl` via `scanClaudeCodeDailyUsage()` and `~/.config/opencode/codotchi-daily.json` via `scanOpenCodeDailyUsage()` in `sidebarProvider.ts` — each source scanned and reported independently (BUGFIX-148) rather than blended into one average; fires a speech bubble showing one segment per enabled source, e.g. `Claude: $X.XX, Avg Nk tok/msg \| OpenCode: $Y.YY, Avg Mk tok/msg`; applies `applyTokenCostView()` (−20 energy, +10 happiness — same deltas as Pat, but no weight loss, events, or attention-call side effects) |
| Today's Token Cost — GitHub Copilot quota source | `[x]` | `codotchi.tokenCostSources` (VS Code, multi-select array) / three checkboxes (PyCharm) choose any combination of `claudeCode`, `openCode`, `copilot`. The `copilot` source reports a premium-request quota **percentage**, not a dollar figure — fetched via `vscode.authentication.getSession('github', ['read:user'])` (VS Code) or a manually-implemented GitHub OAuth Device Flow (PyCharm, `CopilotDeviceFlow` in `CopilotQuota.kt`, Tools > Codotchi: Sign in to GitHub (Copilot Quota)); hits the undocumented `api.github.com/copilot_internal/user` endpoint used by VS Code's own Copilot status bar. No PAT, no org billing-admin access needed. 12-minute in-memory cache; failures/no-session degrade silently (base Claude/OpenCode segment always still shows) |
| "dylscoop" character pool passcode | `[x]` | `CUSTOM_CHARACTER_POOLS` in `customCharacters.ts` maps `"dylscoop"` → the full `ROTATION_ANIMALS` set (cat, dog, snake, sheep, classic, kangaroo, dragon) plus tim and stu (9 total; roo removed in v2.33.0); entering this passcode randomly forces one of the nine at each new game; mirrored in `CustomCharacters.kt` |

---

## 11.1 High Score

| Feature | Status | Notes |
|---------|--------|-------|
| Record best-ever pet (by age) on death | `[x]` | Stored via `saveHighScore()` in `persistence.ts`; skipped in dev mode and for deathless pets |
| Display high score on dead screen | `[x]` | Shows name, age, stage, and real-time duration |
| Display high score on new-game (setup) screen | `[x]` | `renderSetupHighScore()` called from `showScreen("setup")`; hidden when no record exists |

---

## 12. Settings Reference

All settings live under the `gotchi.*` namespace in VS Code settings.

Since v2.23.0 `contributes.configuration` is an array of two categories, each with an explicit `order` per setting: **Codotchi** (general → AI mode → display → idle → leaderboard) and **Developer** (`devModeEnabled`, `developerPasscode`, `devModeAgingMultiplier`, `devModeHealthFloor`, `devModeBossBattle`, `devModeBossBattleAlways`), which shows as its own node in the Settings tree. PyCharm's settings page uses the same order and puts the six developer settings in a collapsed **Developer settings** section (`HideableDecorator`).

| Setting | Type | Default | Description | Status |
|---------|------|---------|-------------|--------|
| `codotchi.leaderboardModeByDefault` | boolean | `false` | Preselect Leaderboard mode in the hatch menu. Does not change existing pets or sharing preferences. | `[x]` |
| `codotchi.leaderboard.livePushIntervalMinutes` | enum | `30` | How often a subscribed pet's live progress is pushed: `10` / `30` / `60` minutes (v2.43.1; was a fixed 15). PyCharm: **Live leaderboard updates**. | `[x]` |
| `gotchi.fontSize` | enum | `normal` | Sidebar font size: `small` / `normal` / `large` | `[x]` |
| `gotchi.reducedMotion` | boolean | `false` | Disable all pet movement and reaction animations | `[x]` |
| `gotchi.codingRewards` | boolean | `true` | Enable coding-activity stat rewards | `[ ]` |
| `gotchi.codingRewardThrottleSeconds` | number | `30` | Minimum seconds between coding rewards | `[ ]` |
| `gotchi.autoWake` | boolean | `true` | Auto-wake pet when energy reaches 100 | `[ ]` |
| `gotchi.enableAttentionCalls` | boolean | `true` | Enable/disable the entire attention-call mechanic | `[x]` |
| `codotchi.osNotifications` | boolean | `true` | Desktop (OS) notification when the pet is sick (`SICK_ALERT`), hunger, happiness or energy hits 0 (`ZERO_ALERT_STATS`) or health < 25 (`HEALTH_ALERT_THRESHOLD`) or an open `critical_health` call (health ≤ 50); repeats every 15 min (`CRITICAL_STAT_NOTIFY_REPEAT_MS`) while critical. VS Code: `src/criticalStatNotifier.ts` shells out to a PowerShell toast / osascript / notify-send. PyCharm: `CriticalStatNotifier.kt` runs the same commands via `ProcessBuilder`, plus a "Codotchi Critical Stats" balloon | `[x]` |
| `gotchi.idleThresholdSeconds` | integer | `60` | Seconds of no activity before idle mode (min 10) | `[x]` |
| `gotchi.idleDeepThresholdSeconds` | integer | `600` | Seconds of no activity before deep-idle mode (min 30) | `[x]` |
| `gotchi.alwaysShowGamePicker` | boolean | `false` | Always show game select screen before playing | `[ ]` |
| `gotchi.leftRightTimeoutMs` | number | `3000` | Milliseconds to respond in Left/Right game | `[ ]` |
| `gotchi.simonFlashDurationMs` | number | `600` | Flash duration in Pattern Memory game | `[ ]` |
| `gotchi.catchTheBugDifficulty` | enum | `normal` | `easy` / `normal` / `hard` | `[ ]` |
| `gotchi.typeSprintWordLength` | enum | `normal` | `short` (3–5 chars) / `normal` (3–8 chars) | `[ ]` |
| `gotchi.typeSprintTimeoutMs` | number | `5000` | Milliseconds to type word in Type Sprint | `[ ]` |
| `gotchi.offlineDecayMaxFraction` | number | `0.60` | Maximum fraction of stats lost while extension is off | `[ ]` |
| `codotchi.statusBarEnabled` | boolean | `true` | Show pet in the status bar (⚠ during attention calls) | `[x]` |
| `gotchi.tickIntervalSeconds` | number | `6` | Game tick rate (lower = faster game time; min 1) | `[ ]` |
| `gotchi.developerPasscode` | string | `""` | Developer passcode — also requires `gotchi.devModeEnabled = true` to activate dev mode | `[x]` |
| `codotchi.characterPasscode` | string | `""` | Character passcode — enter the secret passcode to unlock a hidden character on new game | `[x]` |
| `gotchi.devModeAgingMultiplier` | integer | `10` | Aging speed multiplier when developer mode is active | `[x]` |
| `gotchi.devModeEnabled` | boolean | `false` | Must be `true` AND passcode must match to activate dev mode | `[x]` |
| `gotchi.devModeHealthFloor` | integer | `1` | Minimum health in dev mode (0–100); set to 0 to allow pet death in dev mode | `[x]` |
| `codotchi.devModeBossBattle` | boolean | `false` | Show the Boss Battle preview (dev mode only); off hides the button and boss bubbles, and hosts ignore boss results (`bossAccessFor`) | `[x]` |
| `codotchi.devModeBossBattleAlways` | boolean | `false` | Boss Battle always available for testing: with no boss queued the pet fights its tier's boss, which is never stored | `[x]` |
| `gotchi.aiMode` | boolean | `true` | Suppress doc-change / cursor / tab-switch idle resets (the three events AI agents fire). Window focus and mouse movement still work. | `[x]` |
| `gotchi.idleResetOnDocumentChange` | boolean | `true` | Reset idle timer on text document changes (keystrokes, AI edits). Suppressed by `aiMode`. | `[x]` |
| `gotchi.idleResetOnCursorMovement` | boolean | `true` | Reset idle timer on cursor/selection changes. Suppressed by `aiMode`. | `[x]` |
| `gotchi.idleResetOnTabSwitch` | boolean | `true` | Reset idle timer when the active editor tab changes. Suppressed by `aiMode`. | `[x]` |
| `gotchi.idleResetOnWindowFocus` | boolean | `true` | Reset idle timer when the VS Code window gains focus. Never suppressed by `aiMode`. | `[x]` |
| `gotchi.idleResetOnMouseMovement` | boolean | `true` | Reset idle timer on mouse movement in the sidebar panel (throttled to once/30 s). Never suppressed by `aiMode`. | `[x]` |
| `codotchi.backgroundStyle` | enum | `scenic` | **Removed in v2.45.3** (always scenic; `drawLegacyBackground` kept for Sprite Preview). Was `scenic` / `legacy`: legacy drew the pre-2.25 look via `backgroundArt.drawLegacyBackground` (`#243444` day base, flat tint, old buckets dawn 7–10 · morning 10–13 · afternoon 13–16 · sunset 16–19 · dusk 19–22 · night 22–7, ground strip and props); ignores opacity and animations (v2.25.4) | `[x]` |
| `codotchi.backgroundOpacity` | enum | `medium` | `subtle` / `medium` / `vivid`: veil of the pet backdrop colour over the scene, [day, night] alpha `subtle` [0.45, 0.15] · `medium` [0.10, 0.05] · `vivid` none; small moving bits draw above it (v2.25.1) | `[x]` |
| `codotchi.backgroundAnimations` | boolean | `true` | **Removed in v2.45.3**: only reduced motion stills the background now. Off (or reduced motion) drew one still frame: no drifting clouds, twinkle, light cycling, petals / leaves, weather or critters (v2.25.1) | `[x]` |
| `codotchi.southernHemisphere` | boolean | `false` | Flips the real-month seasons (Dec–Feb summer); December gets a snowless Christmas pine with fairy lights among the summer trees, and the June–August winter pine has no lights. A kangaroo always uses southern seasons. PyCharm and mobile have the same setting (v2.44.0) | `[x]` |
| `codotchi.background` | enum | `ordered` | Canvas background mode: `plain` (pet colour + dark ground strip), `ordered` (auto season+time), `spring`, `summer`, `autumn`, `winter` | `[x]` |
| `codotchi.perWorkspacePet` | boolean | `false` | Give each workspace its own independent pet. State is stored in a workspace-specific file (`<hash12>/state.json`). On first enable the current shared pet is copied to the workspace file. | `[x]` |

---

## 13. Developer Mode

Activated when both `gotchi.devModeEnabled = true` AND `gotchi.developerPasscode` matches the secret passcode (see `dev_notes.md`).

| Behaviour | Status | Notes |
|-----------|--------|-------|
| Health floored at `gotchi.devModeHealthFloor` (default 1) before death check | `[x]` | Set to 0 to allow pet death in dev mode; applies to all damage sources |
| Aging accelerated by `gotchi.devModeAgingMultiplier` (default 10×) | `[x]` | Multiplied on top of per-type `agingMultiplier` |
| High score not recorded on death in dev mode | `[x]` | Prevents polluting the leaderboard with dev-mode runs |
| "DEV MODE" banner shown on game screen while dev mode is active | `[x]` | Red banner at the top of the game screen |
| Reset Best Run button on setup screen | `[x]` | Inline confirmation ("Are you sure?" / "Yes, reset" / "Cancel") clears stored high score |

---

## 14. Future / Stretch Features

These are lower-priority ideas that require design work before implementation. All rows are `[ ]` unless otherwise noted.

| Feature | Status | Notes |
|---------|--------|-------|
| **— Tamagotchi parity gaps —** | | |
| CPU partner movement (friends preview) | `[x]` | Dev-mode social only. In the shared VS Code/PyCharm webview, partners use the visitor's independent wander and face-to-face meetings. In-memory presence: stay 30–90 s, away 20–60 s; after a friend's visit, wait 20–60 s before returning. One social guest slot: friends take priority and a new guest waits for the outgoing guest's 700 ms wave + 900 ms exit. Wedding resets the stay; games together defer departure. Hidden while sleeping, an egg, dead, in stage games or social disabled. Reduced motion: static partner, no scheduled absences or animated handoffs. |
| Potty training | `[-]` | If player presses Clean during the pre-poop warning animation, pet uses a toilet instead of making a mess. Repeating this trains the pet to go automatically. Original Tamagotchi P1/P2 feature. |
| Care mistakes counter | `[x]` | `careMistakes` (per-stage, resets on evolution) + `lifetimeCareMistakes` (never resets). Incremented on every expired attention call. Caps the achievable evolution tier; delays evolution threshold; feeds old-age risk factor. |
| Secret / rare characters | `[x]` | `secret_best` (careMistakes=0 + careScore ≥ 0.95) and `secret_worst` (lifetimeCareMistakes ≥ 10) evolution tiers implemented; sprite assets alias existing `_a`/`_c` sprites as placeholders until dedicated art is drawn. |
| Matchmaker NPC | `[ ]` | If the pet reaches senior age without marrying, a Matchmaker character arrives and automatically pairs it with a CPU partner. Prevents the marriage mechanic from being permanently skipped. Original Tamagotchi Connection feature. |
| Marriage & offspring | `[ ]` | Two pets (two users / two windows) meet via a shared code (e.g. VS Code Live Share session ID). High enough friendship → kiss animation → female produces an egg; parent departs after ~24 h; new generation begins and generation counter increments. Original Tamagotchi Connection V1+ feature. |
| Friendship meter | `[ ]` | 0–100 stat tracking closeness to another pet (requires connectivity). Levels: Acquaintance → Buddy → Friend → Good Friend → Best Friend → Partner. Partner level gates marriage. |
| Gift exchange | `[ ]` | Connected pets can send each other items/gifts. Complement to the marriage/connectivity system. |
| Pause function | `[x]` | Explicitly suspend all game ticks (hunger/happiness/energy decay, aging) without closing the IDE. ⏸/▶ sidebar button; all care actions disabled while paused; offline decay and coding reward frozen; pause persisted in state.json. |
| Sound effects & mute toggle | `[ ]` | Short 8-bit jingles on key events: hatch, evolve, death, sleep, wake, feed, play win/lose. A mute toggle (VS Code command + sidebar button) to silence all sounds. Respect `gotchi.reducedMotion` and the OS system mute. |
| Visual night-mode on canvas | `[ ]` | Darken canvas background when pet is sleeping (already tracked in §6.2). |
| Day / night cycle | `[x]` | Seasonal + time-of-day pixel-art backgrounds drawn on canvas by `vscode/media/backgroundArt.js` via the `codotchi.background` setting (`plain` / `ordered` / `spring` / `summer` / `autumn` / `winter`). `ordered` uses real calendar month + clock hour automatically. The sky is 8 opaque bands blended minute by minute between hourly keyframes (night → dawn 6:30 → pastel morning 8–10:30 → midday 12:30 → afternoon 14:30 → golden hour 16:00 → sunset 17:30 → dusk 19:00 → night 20:30; daytime horizons are kept off-white so the pet reads against them). `getTimeOfDay()` buckets: dawn 06–08, morning 08–12, afternoon 12–16, sunset 16–19, dusk 19–21, night 21–06. Pixel sun climbs and sets in an arc (right → left) between 06:00 and 18:30; pixel crescent moon and twinkling stars at night; scenery is shaded toward night ink as it gets dark (v2.25.1). |
| Background art polish | `[x]` | v2.25.1. Trees at the canvas edges (one on canvases < 220 px wide). **Spring:** blossom trees with drifting petals, tulips / daisies, rare bird or butterflies, a shower 18% of 3-min windows then a 75 s rainbow, puddles. **Summer:** leafy apple trees, sunflowers, tall grass, picnic blanket, beach ball, fluffy clouds, rare bee by day / fireflies at dusk and night. **Autumn:** orange tree + half-bare tree, leaf-and-grass ground, falling leaves, pumpkins, toadstools, leaf pile; v2.33.3: thunderstorms in 10% of 4-min windows (5% from v2.33.7) (dark sky, heavy slanted rain, 3–5 lightning flashes with a bolt, puddles, wind-blown leaves), morning fog in 25% (7.5% from v2.33.7) of 5-min dawn / morning windows (never in a storm), and a rare V of five geese (5%, from v2.33.7 2.5%, of 3-min windows, daytime, not in a storm). **Winter:** snowman, snowy bare tree, pine with fairy lights (on at dawn / morning / dusk / night, off 12–19), icicles, drifts, snow spells in 40% of 4-min windows. Morning is a soft pastel sky (`#a9cdea` → `#c4d4de`) instead of the old 50% tint over `#243444`. Sprite Preview has a background picker (season, hour, size, event) |
| Generation counter display | `[ ]` | Display current generation number in the info line (requires generation stat from §1). |
| **— Cosmetics & economy —** | | |
| Scoop Coin currency | `[x]` | Earned through care, games, coding, challenges, evolution and achievements. The wallet and daily earning caps carry across pets with the trainer. |
| Gift-call item finds | `[x]` | v2.45.0: one roll when a gift call fires; `GIFT_DECOR_CHANCE` 1% a random catalogue decoration, `GIFT_TOY_CHANCE` 5% a random toy, into the bag (`item_found_<id>`); nothing if the bag is full. About 0.7 toys and 0.14 decorations a day at the fast call rate with ~6 h active. |
| In-game shop | `[x]` | Spend Scoop Coins on consumables, toys, decorations and hats. Keep hats across pets and wear one at a time. |
| Sprite animation frames | `[x]` | v2.39.0: dog/cat/sheep have an eight-pose distance-driven gait (see §17); other callers/species retain the legacy two-frame walk. Happy, sad, sleeping and eating retain their 2–3 frame flip-book mood layer; see `developer_notes/history/FEATURES_2.md` §3.1 |
| Redesign minigame art | `[x]` | v2.22.2: `vscode/media/minigameArt.js` draws the Left / Right doors, the Higher or Lower number card, a spinning Coin Flip coin and a 3×5 bitmap font on the `#mg-canvas` overlay (was `#lr-canvas`), whole-pixel `fillRect` like the mood layer. See §4.1, §4.4, §4.6 |
| Egg-hatch animation | `[x]` | Wiggle → crack → burst sequence before baby stage (v2.22.0; see §2.2). |
| Seasonal / holiday characters | `[ ]` | Special evolution paths unlocked on calendar dates (e.g. Christmas, Halloween). |
| Kangaroo character | `[x]` | Web-image-derived pixel-art sprite type (baby through senior stages) in the existing `sprites.js` pipeline; included in random hatch rotation and unlockable with character passcode `straya`. v2.33.1: boxes instead of Left / Right, Bounce is three big hops, and it speaks Aussie (see §14 custom characters). |
| **— Platform & social —** | | |
| Multiple simultaneous pets | `[ ]` | Tabbed or scrollable sidebar; pets can interact with each other. Expanded (multi-pet, visiting and emoting with other people's pets): see `developer_notes/FUTURE_IDEAS.md` §2.4 |
| New pet types via extension pack | `[ ]` | Contribution point so third-party packs can add sprite types. |
| Leaderboard | `[x]` | GitHub Pages leaderboard at `https://dylscoop.github.io/codotchi/leaderboard/`. Submit via VS Code (GitHub OAuth → issue POST) or PyCharm (pre-filled issue URL). Auto-refreshes every hour in the browser (localStorage opt-out). One-time IDE death notification (VS Code `globalState`; PyCharm via `PropertiesComponent`; the `codotchi.leaderboard.autoRefresh` setting was removed in v2.45.3). Admin delete via `workflow_dispatch` in `.github/workflows/delete-leaderboard-score.yml`. Live rank indicator: "Rank #X of Y" shown in VS Code sidebar, PyCharm tool window, Claude Code statusline, and OpenCode while pet is alive (5-min cache); rank pool combines `scores.json` + fresh `live.json` entries (<48h), ranked like the page (stage then stored ageDays) with the pet's own live entry excluded by `spawnedAt` (v2.26.3, BUGFIX-191). "View Leaderboard" link on game screen while pet is alive. Subscribe toggle above Menu link pushes hourly live progress to `leaderboard/live.json` via `leaderboard-live` GitHub issue (VS Code and PyCharm via PasswordSafe PAT). All-time leaderboard tab shows live pets inline with "live" badge and "last seen" time; stale threshold 48h. Manual death submission requires typing the pet's name to confirm (blocks automated API submissions). Server validates: stage-age consistency (bounds from `EVOLUTION_DAY_THRESHOLDS` + 9-day care-mistake tolerance), timestamp sanity (future or >3yr-old timestamps rejected), physics floor. Ranked by stage descending (senior → egg) then ageDays descending; live ages shown as-submitted (no extrapolation). |
| Export / import pet via JSON | `[ ]` | Already tracked in §11; listed here for visibility. Allows sharing or backup of a pet. |
| State schema versioning | `[~]` | Already tracked in §11; listed here for visibility. Defaults fill-in migration exists; still need a `schemaVersion` field on `PetState` for safe migrations. |
| Language packs | `[ ]` | Localise all UI strings into regional language variants; initial packs: Australian English, Scottish English. Community-contributed packs loadable at runtime. Full design and sample phrases: see `developer_notes/FUTURE_IDEAS.md` §2.3 |

---

## 15. Suggested Implementation Order

Superseded: what ships next is in `developer_notes/RELEASE_PLAN.md`, and every other open idea in `developer_notes/FUTURE_IDEAS.md`.

---

## 16. Custom Characters

Unlockable via passcode. Stored in `CUSTOM_CHARACTERS` registry in `customCharacters.ts` / `customCharacters.js` / `CustomCharacters.kt`.

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `spriteType` | `string` | — | Matches a key in `DEFS` in `sprites.js` |
| `passcode` | `string` | — | Exact-match string entered in the new-game screen |
| `defaultName` | `string` | — | Suggested name pre-filled on new-game screen |
| `patActionLabel` | `string?` | `"Go for a Run"` | Label shown on the pat button |
| `patBubbles` | `string[]?` | — | Bubble messages shown on pat |
| `patCall` | `{call, answered, expired, status}?` | — | Replaces "wants a pat!" in the bubble, log, toast and status bar (Tim: a run; Stu: stickers) |
| `snackCravings` | `string[]?` | — | What a snack craving asks for, picked at random per craving (webview entries are `{label, item}` so the floor snack matches) |
| `snackType` | `string?` | `"candy"` | Controls snack pixel art drawn in sidebar |
| `feedMealMaxPerCycle` | `number?` | `3` | Meal cap between completed normal sleeps (Stu 10) |
| `feedSnackMaxPerCycle` | `number?` | `7` | Snack cap between completed normal sleeps (Stu 15), separate from 3-floor cap |
| `feedHungerMult` | `number?` | `1.0` | Hunger gain multiplier per feed event |

### 16.1 Registered custom characters

Stu and Tim sizing (v2.38.4): adult and senior match at the same preset, with
0.9 mature stage tuning versus teen's 0.85 stage scale. Both grow from teen,
while exact-size mature raster scaling avoids whole-cell size jumps.

| Name | Passcode | spriteType | Feed cap | Notes |
|------|----------|------------|----------|-------|
| Stugotchi | `rubylovessalmon` | `stu` | 10 meals / 15 snacks per full normal sleep | Scottish, 64×48 sprite; Guinness/salmon snacks; kilt palette; "Collect Stickers" (sticker binder or pack) instead of a pat; craves a pint or salmon; Blackjack instead of Coin Flip; lives with a companion cat (own hunger/happiness, grows with him, fed and cheered by his meals/snacks/play (eats its own tuna/milk beside him), 🐾 Pet cat in the Play menu (Stu walks over and strokes it), small cat tree, sleeps in place while he sleeps, joins every game beside him, hisses at visiting dogs). Adult/senior match and exceed teen with 0.9 mature tuning (v2.38.4). Adult/senior companion remains 75% of its former size (scale 0.495 of standalone cat); younger stages unchanged. Cat random turns 4–8 s, facing settles for 350 ms with at least 1 s between turns, held during sleep. |
| Skippy | `straya` | `kangaroo` | default | Applies to every kangaroo: Boxing instead of Left / Right; Bounce (three big hops, no hand or hearts) as its pat; Aussie voice: a beer or some Tim Tams as its gift (`gifts`, picked per call by `giftFor`; praising the Tim Tams gets "These are better than Penguins!"), "keen as for a bounce" pat call, "Yeah, nah… fair enough." when ignored, and smoko for its break (`breakNap` with a custom `call`, a Bunnings snag and a "Smoko" button). v2.33.2: it hops off the stage for the break and back in after, leaving a "Gone for smoko 🚬" / "Off to Bunnings for a snag 🌭" bubble (`breakNap.bubbles`, `isOnSmoko`) |
| Any cat | `blackcat` | `cat` | default | Applies to every cat (v2.33.5): Laser Pointer instead of Left / Right; a mouse or a bird as its gift (`gifts` with `kind`, a smug or proud-hunter line each), fetched on stage: it trots off, comes back with the gift in its mouth and drops it (`catErrand`); a cat tree in place of the edge tree on the scenic background (v2.34.0: the senior climbs it too and lies on the perch; v2.34.1: the senior lounges 20–40 s between 4–8 s strolls with no hops, lies down only after 1.5 s still and never mid-reaction, eases between poses over 450 ms (in Laser Pointer it stands watching the dot and through the leap, and lies down as it lands), lies with its belly on the floor via `restRow` (legs and tail through the stage, hanging over the perch), and climbs the cat tree every ~40 s at energy ≥ 30 to nap there for 45 s (z's once settled)), which an awake teen or adult cat at energy ≥ 60 climbs about every 90 s, perching for 6 s (only if it fits under the top of the stage); v2.34.1: any cat on its 5-minute break nap walks over, climbs up and naps on the perch until the break ends, then hops down (already up there when opened during the break); normal sleep stays on the floor, and a pet falling asleep off the floor settles down instead of teleporting; "demands chin scratches" pat call, "Hmph. Fine." when ignored, tuna / saucer-of-milk cravings and snacks, catnap break |
| Shibagotchi / any dog | `shiba` | `dog` | default | Applies to every dog: Fetch and Tug-of-War instead of Coin Flip and Left / Right; biscuit-bone snacks and a meaty-bone meal; a ball as its gift (opens Fetch); pat bubbles; whimpers when ignored (`ignoredBubble`); wags when happy and standing still, and chases its tail at energy ≥ 70; chews a shrinking big bone through the break nap (`breakNap`) |

## 17. Recognisable ASCII Pets and Natural Quadruped Gaits

Version: **2.39.0** (consolidated development build). Branch: `feat/pet-ascii-and-natural-gaits`.

| Feature | Status | Notes |
|---------|--------|-------|
| Sourced rotation-pet ASCII | `[x]` | Implemented for cat, dog, kangaroo, sheep, snake and dragon in the shared core, consumed by OpenCode, Claude Code and Desktop. Selected silhouettes and signatures are unchanged across non-egg stages/moods. Artists credited in `packages/core/ASCII_ART_CREDITS.md`, shipped in each terminal package (v2.45.0). |
| Classic and people ASCII preservation | `[x]` | Every original stage/mood is protected by baseline SHA-256 snapshots. Eggs and unknown-stage fallbacks remain unchanged. Other zodiac pets keep their existing head overrides. |
| Natural main-pet walking | `[x]` | Dog/cat/sheep: eight cached poses, phase driven by actual horizontal displacement. Small forward swing/lift and backward stance; front-far + hind-near alternate with front-near + hind-far at both speeds, with 50% swing. Above 1.25× stage base speed, the longer trot stride is retained, not different leg timing. Source reach ≤3/lift ≤2 cells for imported dog/cat; sheep use one cell. Same `vscode/media/` supplies PyCharm at build time. |
| Explicit visible-leg rigs | `[x]` | Per-stage roots, foot heights, front/hind labels and phase slots; no bottom-row guessing. Baby/child/teen/adult/senior counts: dog 4/2/4/3/4, cat 3/4/2/3/3, sheep 3/3/4/4/4. Two visible legs move together; three keep their mapped diagonal pairing without inventing a fourth leg. |
| Attached roots and source-image preservation | `[x]` | Lower legs shear forward/back and compress upward in swing. A contact dip moves the rigid torso by at most one displayed pixel; roots follow it while body-motion compensation tapers to zero at each paw. Very short legs suppress the dip. Supporting paws retain their own floor height; fringe pixels cannot sink below the source floor. Adjacent source pixels are bridged through shear. No image/grid pixel data is edited, and no separate head/tail motion is added. |
| Gentle ordinary wandering | `[x]` | Dog/cat/sheep floor wandering uses a 0.18 s acceleration / 0.12 s braking ramp at nominal speed. Integrated distance drives gait phase; direction follows eased velocity. Bounds, sleep/lying, scripted reactions, snack targets and social/game movement keep immediate safety/target handling, without residual eased drift. |
| Stationary/reduced-motion behaviour | `[x]` | Neutral standing frame when idle or statically redrawn; no gait while sleeping, lying, dead or showing a different mood grid. Existing climb animation is retained. |
| Sprite Preview | `[x]` | Animate uses the real distance-driven gait and stage-specific box sizing, rather than the old numeric-frame path. Other species keep their legacy animation. |

Limitations: a flat side-profile sprite with two visible legs still shows two
legs, not a reconstructed four-legged model. Companions, visitors and minigame
previews retain their existing numeric-frame animation. Kangaroo hopping,
dragon floating, snake movement, Classic and people movement are unchanged.
The gait is procedural pixel articulation, not a hand-drawn skeletal animation
or perfect world-space foot locking (support compensation is vertical, not a
horizontal inverse-kinematics solver). Chromium browser coverage and pose contact
sheets exercise the shared media; live IDE visual acceptance is still pending.
At the smallest preset, short paired legs may resolve to only two distinct
displayed positions; offsets are not inflated just to make more unique images.

Tests: `npm test` in `vscode/` exercises rendered cells, gait phase/footfalls,
cache reuse and both draw paths; `npm run test:rotation` at the root exercises
both compiled CLI renderers, source fidelity, preservation and layout.
`scripts/check_walk_browser.py` exercises the real sidebar loop and final display
pixels for all 15 species/stage combinations at all three sizes, walk/trot and
both directions, plus Sprite Preview. Use `--output <directory>` (and optional
`--chromium <executable>`) with `uv run --with playwright --with pillow python`.
The harness also checks rounded pair timing/amplitude, final-display body-dip
bounds and floor height. It saves a continuous normal-size, both-direction
start/walk/stop/restart gallery as `paired-walk-motion.gif`.
