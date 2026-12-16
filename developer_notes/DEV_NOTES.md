# Developer Notes

## Custom Characters (passcode-unlocked)

Custom characters are unlocked by entering a passcode in **Settings → Character Passcode** (VS Code) or **Settings → Codotchi → Character Passcode** (PyCharm). The passcode forces a specific `spriteType` on the next new game and pre-fills a default pet name.

| spriteType | Passcode | Default name | Pat action | Special behaviour |
|------------|----------|--------------|------------|-------------------|
| `tim` | `teawtim` | Timagotchi | Go for a Run | Tea-themed snacks; custom gift message ("Timagotchi wants a tea break!"); "Codotchi" (case-insensitive) name auto-replaces with "Timagotchi" |
| `kangaroo` | `straya` | Skippy | Bounce | Also in the random rotation pool. Every kangaroo boxes instead of playing Left / Right, bounces (three big hops, no hand or hearts) when patted, speaks Aussie, brings a beer or some Tim Tams as its gift and takes smoko for its break, hopping off the stage until it's over (v2.33.2) |
| `cat` | `blackcat` | Codotchi | Pat | Built-in cat sprite. Every cat plays Laser Pointer instead of Left / Right, fetches a mouse or a bird as its gift (trots off stage and drops it at your feet), climbs a cat tree that replaces the edge tree on the scenic background (v2.34.0: a senior cat lies down whenever it rests, on the perch too), demands chin scratches, craves tuna or milk and takes a catnap for its break (v2.33.5) |
| `dog` | `shiba` | Shibagotchi | Pat | Imported Shiba dog sprite; passcode maps to the built-in dog sprite type. Every dog (passcode or rotation) plays Fetch instead of Coin Flip and Tug-of-War instead of Left / Right, eats biscuit-bone snacks and meaty-bone meals, brings a ball as its gift (accepting opens Fetch), whimpers when a call is ignored, wags when happy and standing still, chases its tail when energetic, and chews a shrinking big bone through its 5-minute break instead of napping |
| `testsprite` | `pixel` | Pixel | Pat | Dev/test sprite; 700-column grid; single adult stage only |
| `stu` | `rubylovessalmon` | Stugotchi | Collect Stickers | 10 meals / 15 snacks per full normal sleep; hunger +10 / +2, weight +4 / +2; base game loss 5 (8 vigorous); snack-sick threshold 5; every successful Praise resets the streak without refilling allowances; companion cat (`COMPANION_BY_SPRITE` in core `gameEngine.ts`) |

Defined in `vscode/src/customCharacters.ts` (`CUSTOM_CHARACTERS` array). Mirrored to:
- `pycharm/src/main/kotlin/com/codotchi/CustomCharacters.kt`
- `vscode/media/customCharacters.js` (webview runtime, also used by PyCharm — copied at build time)

---

## Dev Mode Passcode

`1234`

Enter this in the **Developer Passcode** field (Settings → Gotchi) with **Developer Mode Enabled** checked to activate dev mode.

---

Internal notes covering design philosophy, the evolution system, character
identities, and sprite descriptions. Not intended as user-facing documentation.

---

## Interaction Philosophy

The core tension in Codotchi is **low friction vs meaningful consequence**.
A developer is in the middle of work — the pet must never demand attention in a
way that interrupts flow, but neglect should have real consequences.

### Principles

1. **Passive first.** The most important interaction is the one the player does
   not have to perform: the pet reacts positively to code being saved. The
   player gets care credit just by working. The pet degrades slowly enough that
   a focused hour of coding more than covers the decay.

2. **No modal interruptions.** No popups, no blocking dialogs. All feedback is
   in the sidebar and the status bar. The player can ignore both indefinitely
   without VS Code breaking.

3. **Punishment is delayed, not instant.** Hunger hits zero → three-tick grace
   period before health starts draining. Droppings accumulate → three before
   sickness. This means a five-minute meeting won't kill a pet.

4. **Recovery is always possible.** Death is rare and requires sustained
   neglect across multiple vectors. Any single bad stat can be rescued.
   BUGFIX-004 makes this explicit: health passively regenerates when the pet
   is not sick, so a pet that was starving but has been fed will eventually
   return to full health without further player action.

5. **Sleep is the reset.** The sleep/wake cycle is the primary rhythm. Putting
   the pet to sleep clears the meal counter, lets energy recover, and (via
   BUGFIX-003) auto-wakes the pet when ready. The player does not need to
   babysit the wake-up.

6. **Discipline is a long-term lever.** Scold and Praise both raise discipline.
   Discipline feeds directly into the care score (20% weight) and therefore
   into which character the pet evolves into. A player who never disciplines
   will consistently get the "low" tier character regardless of how well they
   feed and play.

---

## Evolution System

Evolution is **data-driven**. The logic in `gameEngine.ts` does not know what
any character looks like — it only knows petType × stage × tier → characterName.
Adding a new pet type is purely additive: extend `EVOLUTION_CHARACTERS` and
`PET_TYPE_MODIFIERS`, no logic changes.

### How dayTimer drives aging

`dayTimer` is a floating-point accumulator stored in `PetState`. It advances
every tick by:

```
dayTimer += agingMultiplier / TICKS_PER_GAME_DAY_AWAKE    (awake)
dayTimer += agingMultiplier / TICKS_PER_GAME_DAY_SLEEPING  (sleeping)
```

Key constants:

| Constant | Value | Notes |
|----------|-------|-------|
| `TICK_INTERVAL_SECONDS` | 3 s | Wall-clock time per tick (both VS Code and PyCharm) |
| `TICKS_PER_MINUTE` | 20 | |
| `DECAY_TICK_INTERVAL` | 6 | Stat decay fires every 6 ticks = every 18 s (active) |
| `AGING_TICK_INTERVAL` | 3 | Aging gate fires every 3 ticks = every 9 s (active) |
| `TICKS_PER_GAME_DAY_AWAKE` | 100 ticks | 15 min awake = 1 game day (codeling 1×) |
| `TICKS_PER_GAME_DAY_SLEEPING` | 80 ticks | ~12 min asleep = 1 game day (~25% faster) |

`ageDays` is derived as `Math.floor(dayTimer)` on every tick — it is **not**
manual and does not require sleep/wake events to advance.

Evolution is triggered in `checkStageProgression()` whenever
`dayTimer >= EVOLUTION_DAY_THRESHOLDS[stage]`. The threshold is **cumulative**
from birth, not relative to the start of the current stage.

**Evolution requires an active (non-idle) tick.** `checkStageProgression()`
is only invoked when `isIdle` is `false` — while idle or deep-idle, the
pet's `dayTimer` keeps accumulating (slowed, per the Aging rates section
below) but the stage-promotion check itself is skipped for that tick. A
threshold reached while the user is away is never lost: the promotion
fires on the next tick where the user is active again, so evolutions are
always witnessed rather than happening silently in the background.

---

### EVOLUTION_DAY_THRESHOLDS (cumulative from birth)

```ts
egg:   0.04     // hatch         (~36 s awake for codeling 1×; under 1 min for every type)
baby:  5.988    // grow to child (~30 min awake)
child: 23.988   // grow to teen  (~2 hr awake)
teen:  95.988   // grow to adult (~8 hr awake)
adult: 287.988  // grow to senior (~24 hr awake)
```

Adult → Senior promotion is **automatic**: once `dayTimer >= 287.988` the
`checkStageProgression()` function transitions adult to senior via
`NEXT_STAGE_MAP` (same path as all other stage transitions). The legacy
`promoteToSenior()` function still exists as a fallback but is no longer the
primary trigger. Senior dies naturally once `ageDays >= 365` (1 in-game year)
and health reaches 0.

---

### Per-stage durations (awake time only)

Each stage lasts for the *difference* between consecutive thresholds, measured
in game days. The real-world clock time depends on `agingMultiplier`:

**Formula:** `real_minutes = (threshold_end − threshold_start) × 15 / agingMultiplier`
(since 1 game day = 15 min awake for codeling 1× at `TICKS_PER_GAME_DAY_AWAKE = 100`, `TICK_INTERVAL_SECONDS = 3`, `AGING_TICK_INTERVAL = 3`)

#### All types — game-day milestones (identical for every pet type)

| Stage  | dayTimer span          | Duration (game days) | Evolves at age |
|--------|------------------------|----------------------|----------------|
| Egg    | 0 → 0.04               | ~0d                  | ~0d            |
| Baby   | 0.04 → 5.988           | ~6d                  | ~6d            |
| Child  | 5.988 → 23.988         | ~18d                 | ~24d           |
| Teen   | 23.988 → 95.988        | ~72d                 | ~96d           |
| Adult  | 95.988 → 287.988       | ~192d                | ~288d          |
| Senior | 287.988 → ∞            | Indefinite           | Natural death ≥ 365d |

**The egg has no needs.** A new pet starts with hunger, happiness and energy
at 100, and `keepEggFull` keeps them there after every tick and offline
catch-up until it hatches. It can't be fed (`meal_refused_egg` /
`snack_refused_egg`, food items refused too) and no attention calls fire
while it's an egg. See `keepEggFull` in `packages/core/src/gameEngine.ts`
(mirrored in the PyCharm `GameEngine.kt`).

**Evolution needs a well pet.** If the pet reaches a threshold (any stage after
the egg) while sick or with hunger, happiness, energy or health at 0, it does
not evolve. `evolutionHeldUntilDay` is set to `floor(dayTimer) + 1` and an
`evolution_held` event fires. From that day boundary it evolves on the first
active tick where it is well; if it is still unwell it is held another day.
See `evolutionBlocked` / `checkStageProgression` in
`packages/core/src/gameEngine.ts` (mirrored in the PyCharm `GameEngine.kt`).

#### Consolidated stage duration table — all pet types (active awake time)

| Stage | dayTimer span | Codeling (1×) | Bytebug (1.5×) | Pixelpup (1.25×) | Shellscript (0.75×) |
|-------|--------------|--------------|----------------|-----------------|---------------------|
| Egg → Baby | 0 → 0.04 | ~36 s | ~27 s | ~36 s | ~54 s |
| Baby → Child | 0.396 → 5.988 | ~84 min (~1.4 hr) | ~56 min | ~67 min | ~112 min (~1.9 hr) |
| Child → Teen | 5.988 → 23.988 | ~270 min (4.5 hr) | ~180 min (3 hr) | ~216 min (3.6 hr) | ~360 min (6 hr) |
| Teen → Adult | 23.988 → 95.988 | ~1080 min (18 hr) | ~720 min (12 hr) | ~864 min (14.4 hr) | ~1440 min (24 hr) |
| Adult → Senior | 95.988 → 287.988 | ~2880 min (48 hr) | ~1920 min (32 hr) | ~2304 min (38.4 hr) | ~3840 min (64 hr) |
| Senior death risk | ≥ 365 game days | — | — | — | — |

> All times are **active awake** real time. Sleeping reduces wall-clock time
> by ~20% (ages 25% faster per real minute asleep). Idle extends it 20×.

---

### agingMultiplier summary

| Type | Multiplier | Effect on all stage durations |
|------|-----------|------------------------------|
| codeling | 1.0 | Baseline |
| bytebug | 1.5 | Reaches adult in ~2/3 the time of codeling |
| pixelpup | 1.25 | Reaches adult in ~80% the time of codeling |
| shellscript | 0.75 | Reaches adult in ~133% the time of codeling |

The multiplier applies equally to offline decay (`applyOfflineDecay`) so a
bytebug that was closed for an hour ages as much offline as it would have awake.

---

### Aging rates

`dayTimer` advances on every tick where `ticksAlive % AGING_TICK_INTERVAL == 0`
and the pet is not in deep idle. The increment per qualifying tick is:

```
dayTimer += (1 / TICKS_PER_GAME_DAY_AWAKE) × agingMultiplier    (awake)
dayTimer += (1 / TICKS_PER_GAME_DAY_SLEEPING) × agingMultiplier  (sleeping)
```

With `AGING_TICK_INTERVAL = 3`, `TICK_INTERVAL_SECONDS = 3`,
`TICKS_PER_GAME_DAY_AWAKE = 100`, `TICKS_PER_GAME_DAY_SLEEPING = 80`:

- **Active awake (codeling 1×):** 100 gate firings × 9 s = 900 s = **15 min/game day**
- **Sleeping (codeling 1×):** 80 gate firings × 9 s = 720 s = **12 min/game day**
- **Idle:** gate fires every `AGING_TICK_INTERVAL × IDLE_DECAY_TICK_DIVISOR` = 3 × 20 = 60 ticks × 3 s = 180 s;
  100 firings × 180 s = 18,000 s = **300 min (5 hr)/game day**
- **Deep idle:** aging stops entirely (`ageIncrement = 0`)

#### Real minutes per game day by pet type

| Pet type | agingMultiplier | Active awake | Sleeping | Idle |
|----------|----------------|-------------|----------|------|
| codeling | 1.0× | 15 min | 12 min | 300 min (5 hr) |
| bytebug | 1.5× | 10 min | 8 min | 200 min (3.3 hr) |
| pixelpup | 1.25× | 12 min | 9.6 min | 240 min (4 hr) |
| shellscript | 0.75× | 20 min | 16 min | 400 min (6.7 hr) |

---

### Care Score Tiers

The care score is a rolling weighted average of hunger, happiness, discipline,
cleanliness, and health. It is computed fresh from accumulators on each
`withDerivedFields()` call.

| Tier | Threshold | Character suffix |
|------|-----------|-----------------|
| best | ≥ 0.80    | `_a`            |
| mid  | ≥ 0.55    | `_b`            |
| low  | < 0.55    | `_c`            |

Accumulators (`careScoreHungerSum`, `careScoreHappinessSum`,
`careScoreHealthSum`, `careScoreTicks`) reset at each stage transition so the
score reflects care quality *within* the current stage, not lifetime averages.

#### Care score formula

```
careScore =
  0.30 × (avgHunger / 100) +
  0.25 × (avgHappiness / 100) +
  0.20 × (discipline / 100) +
  0.15 × clamp(100 − poops × 20) / 100 +
  0.10 × (avgHealth / 100)
```

where `avgHunger`, `avgHappiness`, `avgHealth` are running tick-level averages
since the last stage evolution.

#### Care mistakes and their effects

A **care mistake** is recorded whenever an attention call expires unanswered.
Two counters are maintained:

- `careMistakes` — per-stage, resets on evolution
- `lifetimeCareMistakes` — never resets, accumulates across all stages

**Effect on evolution tier (per-stage `careMistakes`):**

| careMistakes this stage | Max achievable tier |
|------------------------|---------------------|
| 0–3 | best (Excellent) — subject to careScore |
| 4–6 | mid (Good) — best blocked even with high careScore |
| 7+ | low (Poor) — always low regardless of careScore |
| 0 AND careScore ≥ 0.95 | secret_best |

**Effect on evolution timing:**

Each mistake above `CARE_MISTAKE_DELAY_THRESHOLD = 3` adds 1 game day to the
stage's evolution threshold:

```
effectiveThreshold = baseThreshold + max(0, careMistakes − 3) × 1 game day
```

Example — codeling child stage (1 game day = 15 min awake):

| careMistakes | Extra delay | Wall-clock delay (codeling, awake) |
|---|---|---|
| 0–3 | 0 days | 0 min |
| 4 | 1 day | +15 min |
| 6 | 3 days | +45 min |
| 10 | 7 days | +105 min (~1.75 hr) |

**Effect on secret worst tier (`lifetimeCareMistakes`):**

`lifetimeCareMistakes ≥ 10` → always evolves to `secret_worst` regardless of
careScore or per-stage mistakes.

## Senior Old-age Chances and Deathless Mode

### Eligibility and timing

Only seniors aged at least **365 game days** can die of old age, and only at
a day boundary that follows a day in which the pet was **sick at some point**
(`wasSickToday`, from any cause — old-age illness, poop or snacks — and still
counted if medicine cured it). A senior that stayed healthy all day cannot die
of old age that night.

The engine rolls once when an eligible tick crosses a game-day boundary, not
on every tick and not per real day: first the death roll (if the day had
sickness), then the old-age sickness roll. The flag then restarts from the
pet's current sick state, so an illness still running (or one just rolled)
counts for the new day. Idle/deep-idle ticks skip death and sickness rolls
but still restart the flag; missed boundaries are not replayed. Break naps
return before these rolls. `immortal` skips both rolls. Deathless mode does
**not** skip them.

The baseline is 5 active, awake minutes per game day, modified by pet type,
sleep and developer aging settings; see [aging rates](#aging-rates).

### Base old-age chance

`computeOldAgeDeathChance` gives a per-day **base chance** from four longevity
risk factors (each 0 = safest, 1 = riskiest):

| Factor | Formula |
|--------|---------|
| `happinessFactor` | `(100 − avgHappiness) / 100` |
| `weightFactor` | 0 inside healthy zone `[17, 66]`; scales to 1 at `weight = 1` or `weight = 99` |
| `disciplineFactor` | `(100 − discipline) / 100` |
| `mistakesFactor` | `min(1, lifetimeCareMistakes / 20)` — saturates at 20 mistakes |

```text
riskScore = (happinessFactor + weightFactor + disciplineFactor + mistakesFactor) / 4
```

The base chance ramps linearly from onset (day 365) to peak (day 1825 = 5
in-game years), then stays at peak:

```text
ageFactor = clamp((ageDays − 365) / (1825 − 365), 0, 1)
minChance = lerp(0.001, 0.05, ageFactor)   ← best care  (riskScore = 0)
maxChance = lerp(0.010, 0.10, ageFactor)   ← worst care (riskScore = 1)
base      = lerp(minChance, maxChance, riskScore)

sickness chance          = 3 × base               (only if not already sick)
death chance after a sick day = min(1, 10 × base)
```

`avgHappiness` is the current stage's accumulated average, falling back to
current happiness when there are no samples. Weight and discipline are current
values; care mistakes are lifetime. The displayed care score is a different
calculation, not `1 − riskScore`.

The ×10 (`OLD_AGE_SICK_DAY_DEATH_MULTIPLIER`) is tuned so a perfect-care pet
that only falls ill from the old-age sickness roll survives from day 365 to
day 730 about **50%** of the time.

### Per-day chances

| Age (game days) | Old-age sickness: best / mid (0.5) / worst | Death after a sick day: best / mid / worst |
|----------------|-------------------------------------------|-------------------------------------------|
| Under 365, or not senior | 0% | 0% |
| 365 (onset) | 0.3% / 1.65% / 3% | 1% / 5.5% / 10% |
| 730 | 3.98% / 6.86% / 9.75% | 13.3% / 22.9% / 32.5% |
| 1095 | 7.65% / 12.1% / 16.5% | 25.5% / 40.3% / 55% |
| 1460 | 11.3% / 17.3% / 23.3% | 37.8% / 57.6% / 77.5% |
| 1825 and older (peak, capped) | 15% / 22.5% / 30% | 50% / 75% / 100% |

All percentages are **per eligible game-day roll**. Midpoint risk is an
example, not a population average.

### Survival

Assuming the pet only falls ill from the old-age roll and is cured within the
day (sickness from poop or snacks makes it worse; an illness left untreated
for several days gives a death roll after each of them):

| riskScore | Survives day 365 → 730 | Survives day 365 → 1095 | Median death age |
|-----------|------------------------|-------------------------|------------------|
| 0 (perfect) | 50.2% | 0.71% | day 730 |
| 0.25 | 23.7% | 0.015% | day 634 |
| 0.5 | 8.4% | ~0% | day 568 |
| 0.75 | 2.2% | ~0% | day 520 |
| 1 (worst) | 0.44% | ~0% | day 485 |

At peak age with perfect care the daily death risk is about 15% × 50% = 7.5%
(30-roll survival ≈ 9.6%); with worst care it is about 30% (every sick day is
fatal).

**Practical note:** a healthy day is a safe day. Old age only kills through
illness, so keeping a senior well — cleaning poop, not over-snacking, curing
it quickly — matters as much as its care factors. Both chances still climb
with age, so almost no pet lives past 3 in-game years.

### Deathless and the post-mortem care score

- Deathless pets keep at least 1 health: neglect and sickness cannot kill them.
- They still get sick. Only seniors at day 365 or later can die, after a sick
  day, using exactly the normal old-age probabilities above.
- The deathless mark is permanent for the pet and excludes leaderboard/high
  scores; disabling the setting does not remove its health protection.
- After an old-age death, the death screen/message adds only `Care score: N`.
  There is no tier, explanation, risk breakdown or probability beside it.
- `N = round(computeCareScore(state) × 100)`, using the existing current-stage
  care score (hunger, happiness, discipline, cleanliness, health), not lifetime
  care or the old-age risk score. With no samples, the score is 50. Other deaths
  do not show it. The saved event log preserves the old-age cause across reloads.

### Attention-call response windows

Both windows are fixed; the former `attentionCallExpiry` setting is ignored.
Only active ticks count (3 seconds each).

| Calls | Window | On expiry |
|-------|--------|-----------|
| Hunger / unhappiness / sick / low energy / critical health | 20 ticks = 1 minute | Hunger −10 / happiness −10 / health −10 / happiness −10 / health and happiness −10 respectively; +1 care mistake |
| Poop | 200 ticks = 10 minutes | +1 care mistake; sickness only if at least 5 poops |
| Misbehaviour | 200 ticks = 10 minutes | Health −10; +1 care mistake |
| Gift | 200 ticks = 10 minutes | Happiness −5; +1 care mistake |
| Play / pat / craving | 200 ticks = 10 minutes | Health −10; +1 care mistake |
| Break | 200 ticks = 10 minutes | No penalty or care mistake |

### Source references

- `packages/core/src/gameEngine.ts`: `computeOldAgeDeathChance`,
  `rollOldAgeDeath`, `rollOldAgeSickness`, `oldAgeCareScore`, `computeCareScore`;
  the `wasSickToday` flag is set in `tick`, `consumeSnack` and `giveMedicine` and
  restarted at each day boundary in `tick`.
- Constants: `SENIOR_NATURAL_DEATH_AGE_DAYS = 365`,
  `OLD_AGE_DEATH_BASE_CHANCE_PER_DAY = 0.001`,
  `OLD_AGE_DEATH_RISK_MULTIPLIER = 9`, `OLD_AGE_DEATH_PEAK_AGE_DAYS = 1825`,
  `OLD_AGE_DEATH_PEAK_BEST_CARE_CHANCE = 0.05`,
  `OLD_AGE_DEATH_PEAK_WORST_CARE_CHANCE = 0.10`,
  `CARE_MISTAKE_OLD_AGE_SATURATE = 20`, `OLD_AGE_SICK_CHANCE_MULTIPLIER = 3`,
  `OLD_AGE_SICK_DAY_DEATH_MULTIPLIER = 10`,
  `ATTENTION_CALL_RESPONSE_TICKS = 20`, `ATTENTION_CALL_EXPIRY_TICKS = 200`.
- Kotlin equivalents: `pycharm/src/main/kotlin/com/codotchi/engine/GameEngine.kt`
  and `Constants.kt`. TypeScript client copies are generated with
  `node scripts/sync-core.mjs`.

---

## Stat Decay Rates

All decay occurs in `tick()`. Rates below assume the pet is **awake**.

### Active decay (normal coding activity within the last 5 minutes)

Stat decay fires every `DECAY_TICK_INTERVAL = 6` ticks × 3 s = every 18 s for
the codeling baseline. Per-type multipliers shorten the interval:
`interval = round(6 / multiplier)` ticks.

| Stat | Pet type | Interval (ticks) | Seconds/pt | Pts/min | Full bar (100 pts) |
|------|----------|-----------------|------------|---------|-------------------|
| Hunger | codeling / pixelpup (1×) | 6 | 18 s | ~3.3 | ~30 min |
| Hunger | bytebug (1.5×) | 4 | 12 s | ~5 | ~20 min |
| Hunger | shellscript (0.8×) | 8 | 24 s | ~2.5 | ~40 min |
| Happiness | codeling / bytebug / shellscript (1×) | 6 | 18 s | ~3.3 | ~30 min |
| Happiness | pixelpup (1.5×) | 4 | 12 s | ~5 | ~20 min |
| Energy | all types (no multiplier) | 6 | 18 s | ~3.3 | ~30 min |

### Idle decay (no IDE activity for ≥ 1 minute)

Hunger, happiness, and **energy** are all skipped on 19 out of every 20 ticks
(`ticksAlive % IDLE_DECAY_TICK_DIVISOR != 0`, `IDLE_DECAY_TICK_DIVISOR = 20`).
Aging is also slowed by the same divisor.
Stage evolution is also deferred (not skipped) during idle — see the
Evolution System section above.
A `"went_idle"` event is pushed once on the tick when the IDE transitions from
active to idle, showing "IDE idle — decay and aging slowed." in the event log.

| Stat      | Effective rate    | Full bar lasts    |
|-----------|------------------|-------------------|
| Hunger    | 1 pt / 6 min     | ~600 min (~10 hr) |
| Happiness | 1 pt / 6 min     | ~600 min (~10 hr) |
| Energy    | 1 pt / 6 min     | ~600 min (~10 hr) |
| Aging     | 1/20 normal rate | 20× longer        |

### Deep idle (no IDE activity for the deep-idle threshold, default 10 minutes)

When the IDE has been idle for the deep-idle threshold (setting `idleDeepThresholdSeconds`,
default **600 s**; `IDLE_DEEP_THRESHOLD_SECONDS = 600`),
the engine enters deep-idle mode. A `"went_deep_idle"` event fires once on
transition, showing "IDE deep idle — stats protected, aging stopped." in the
event log.

In deep-idle mode:
- `ageIncrement` is set to **0** — aging stops completely.

**No health loss while idle (regular or deep idle, BUG-S02 / BUGFIX-165):**
starvation, unhappiness, exhaustion and sickness damage are all skipped while
`isIdle || isDeepIdle`. Hunger and happiness still decay (slowed, see above)
so there is something to care for on return, but health never falls below its
value entering the tick. A pet that is already sick stays sick (no auto-cure)
but takes no damage. The following are also suspended while idle:

- the senior old-age death and sickness rolls — a day boundary crossed while
  idle simply does not roll, so a senior can't die while the user is away
- poop spawning, poop sickness and the poop attention call
- attention-call expiry timers (they only advance on active ticks)

**Idle safety floor:** applied last in `tick()`, after every stat-decay and
damage block. Health is clamped to `max(health, previousHealth)`. In deep idle,
hunger, happiness and energy are always prevented from decaying below
`IDLE_STAT_FLOOR = 20`, even for healthy pets (BUGFIX-229). During regular idle,
the stat floor still applies only when sick or in a damage state. It is capped at
`min(previousStat, 20)`, so a stat already below 20 from earlier neglect is
never raised back up and cannot decay further in deep idle (BUGFIX-149/229).
Any `_damage` events are stripped from idle
ticks so logging/notifications never report the pet as losing health while
the user is away (BUGFIX-150).

**Claude Code replays:** `statusline.mjs` and `hook-stop.mjs` replay elapsed
ticks on the shared IDE pet. They pass the IDE's own last-known idle flags
(the raw `wasIdle` / `wasDeepIdle` in the anchored state file, via
`idleFlagsForFile()` in `state.mjs`) so a replay can't bypass idle protection.

### Offline decay (IDE fully closed)

Applied as a single lump sum on the next launch via `applyOfflineDecay()`.
Capped at **`OFFLINE_DECAY_MAX_FRACTION = 0.60`** of the current value —
regardless of how long the IDE was closed, no stat can lose more than 60%.

**Aging does not advance while the IDE is closed.** `applyOfflineDecay()`
preserves `dayTimer` and `ageDays` exactly as saved. Only hunger and
happiness are subject to offline decay; energy and health are left as saved.

### Sleep decay

Manual `sleep()` requires `energy < SLEEP_ENERGY_THRESHOLD` (fixed at **40**,
currently twice the 20-energy pat cost). At 40 or above it emits
`sleep_refused_high_energy` without resetting the snack streak, answering a call
or granting care/XP credit. Both IDEs keep Sleep clickable at that boundary and
show "Name is not tired enough to sleep yet", substituting the pet's name;
terminal/Desktop actions use the same refusal text. Pause and uninterruptible
break naps still disable the button.
Already sleeping pets keep regenerating past 40 to full energy; normal Wake
and automatic break naps are unchanged.

While sleeping, hunger and happiness each lose **1 point every 5th sleeping
tick** (`ticksAlive % SLEEP_DECAY_TICK_INTERVAL === 0`). At 3 s/tick that is
every 15 s — approximately **4 pts/min**. This prevents the pet from entering
sleep with low stats and exiting with perfectly preserved hunger and happiness.
A brief nap costs very little but an indefinitely sleeping pet will eventually
reach critical stats.

The check is guarded by `sleeping` being `true` at the time it fires — if the
pet auto-wakes on this same tick the check is skipped, preventing a spurious
decay on the wake tick.

### Exhaustion damage

When `energy === 0` and the pet is **not** sleeping, health loses
`EXHAUSTION_HEALTH_DAMAGE_PER_TICK = 2` HP per tick and the
`"exhaustion_damage"` event fires. This is slower than starvation or
unhappiness critical damage (both 5 HP/tick) to give the player a wider
recovery window: putting the pet to sleep stops the drain immediately.

---

## Idle State Transitions

There are two distinct "wake" concepts: exiting **IDE idle** (returning to
active decay) and waking from **sleep** (ending the sleep/energy-regen cycle).

---

### Exiting IDE idle (returning to active)

The idle clock is a wall-clock timestamp (`lastActivityMs` in VS Code,
`lastActivityTime` in PyCharm). Any event that resets that timestamp will
cause the next tick to see `idleMs < IDLE_THRESHOLD_MS` and resume full-rate
decay. There is no named event emitted on exit — the transition is silent.

#### VS Code — what resets the idle clock

All four hooks are registered in `extension.ts:125-130` and call `markActivity()`:

| Trigger | VS Code API hook |
|---------|-----------------|
| Keystroke / cursor movement | `onDidChangeTextEditorSelection` |
| Typing / editing text | `onDidChangeTextDocument` |
| IDE window regains focus | `onDidChangeWindowState` (only when `e.focused === true`) |
| Switching to a different editor tab | `onDidChangeActiveTextEditor` |
| Any sidebar button click or interaction | `SidebarProvider.handleWebviewMessage` (`sidebarProvider.ts:164`) — `markActivity()` is called on every incoming message before dispatch, including the no-op `"user_activity"` command sent by the throttled mouse-move listener in the webview |

> **Note:** The VS Code API exposes no mouse-movement hook outside the editor
> area, so mouse movement inside the webview panel is handled by the webview
> itself posting a `"user_activity"` message (see `vscode/media/sidebar.js`,
> throttled to once per 30 s).

#### PyCharm — what resets the idle clock

A single AWT event listener (`awtActivityListener`, `GotchiPlugin.kt:41-43`)
is registered in `initialize()` at `GotchiPlugin.kt:60-63` and sets
`lastActivityTime = System.currentTimeMillis()` on every matching event:

| Trigger | AWT mask |
|---------|----------|
| Any key press/release | `AWTEvent.KEY_EVENT_MASK` |
| Any mouse click | `AWTEvent.MOUSE_EVENT_MASK` |
| Any mouse movement | `AWTEvent.MOUSE_MOTION_EVENT_MASK` |
| Any sidebar command | `handleCommand()` `GotchiPlugin.kt:114` — `lastActivityTime` reset unconditionally on every incoming webview message |

> **Key difference from VS Code:** PyCharm's AWT listener fires on native
> mouse-movement events at the OS level, so mouse movement anywhere in the IDE
> window resets the idle clock without the webview needing to post a message.
> The webview `"user_activity"` message is still sent (for consistency) but is
> redundant in PyCharm.

---

### Waking from sleep

| Mechanism | Trigger | Event name | Where |
|-----------|---------|-----------|-------|
| Auto-wake | `energy >= STAT_MAX (100)` on any tick | `"auto_woke_up"` | `gameEngine.ts:726-729` / `GameEngine.kt:194-197` |
| Manual wake | User clicks "Wake" button → `"wake"` command | `"woke_up"` | `sidebarProvider.ts:223-228` / `GotchiPlugin.kt:158-161` |
| Break nap over | `breakNapTicksRemaining` reaches 0 in `tickBreakNap` (manual wake is refused with `"break_nap_no_wake"` until then) | `"break_nap_over"` | `gameEngine.ts` / `GameEngine.kt` `tickBreakNap`, `wake` |

On auto-wake, `snacksGivenThisCycle` is reset to 0. On manual wake it is not.
`mealsGivenThisCycle` is reset when the pet *falls* asleep, not on wake.

---

## Poop Rate System

Each pet type has its own average poop interval and volatility, both encoded
in `PetTypeModifiers` inside `gameEngine.ts` (TypeScript) and `Constants.kt`
(Kotlin).

### How it works

```text
base = POOP_TICKS_INTERVAL × poopIntervalMultiplier   // average ticks
jitter = base × poopIntervalVolatility                 // half-width of spread
next = uniform(base − jitter, base + jitter)           // sampled fresh each time
next = clamp(next, 1, POOP_TICKS_INTERVAL)             // hard cap at 20 min
```

`POOP_TICKS_INTERVAL` is the absolute ceiling (20 min at the default 6s tick
rate). `nextPoopIntervalTicks` is stored in `PetState` so it is:

- Stable between ticks (not re-rolled every 6 s)
- Persisted across restarts (serialised with the rest of `PetState`)
- Resampled fresh each time the pet actually poops

Old save files that lack `nextPoopIntervalTicks` fall back to a fresh sample
at load time (see `deserialiseState`).

### Poop sickness

- **Limit:** `MAX_UNCLEANED_POOPS_BEFORE_SICK = 5` (was 3 before v2.20.17).
- **Grace period:** the pet only gets sick after spending
  `POOP_SICK_GRACE_TICKS = 20` consecutive active ticks (≈ 1 minute) at or
  above the limit. The count lives in `PetState.poopOverLimitTicks`:
  - it goes up on every awake, non-idle tick at the limit, and resets to 0 on
    any awake, non-idle tick below the limit
  - it is frozen (not reset) while idle, deep idle or asleep
  - `clean()` sets it back to 0
  - saves without the field load as 0
- **Ignored poop call:** an expired `poop` attention call is a care mistake
  (like every other expired call). It only makes the pet sick if the poop
  count is already at the limit.
- **No poop while idle:** poops don't spawn and the poop call doesn't fire
  while the user is idle.

### Per-type summary

| Type        | Avg interval | Volatility | Min possible | Max possible |
|-------------|-------------|------------|-------------|-------------|
| codeling    | ~15 min     | ±50%       | ~7.5 min    | 20 min (cap) |
| bytebug     | ~8 min      | ±80%       | ~1.5 min    | ~14.5 min   |
| pixelpup    | ~12 min     | ±70%       | ~3.5 min    | 20 min (cap) |
| shellscript | ~20 min     | ±20%       | ~16 min     | 20 min (cap) |

Bytebug is deliberately unpredictable (highest hunger rate + highest poop
volatility). Shellscript is the opposite: slow, regular, easy to manage.

---

## Pet Types

### Codeling

The default, balanced type. No stat multiplier skews. Base health 100.
Intended as the reference type for balancing other types against.

Design intent: a generic blob-shaped creature that embodies a compiled program.
Shell-like in appearance, changes colour and shape as it evolves. The `_a`
lineage should look more refined and purposeful; the `_c` lineage more chaotic
and glitchy.

Poop rate: **~15 min average**, ±50% volatility (uniform).  
Effective range per cycle: roughly 7.5 – 22.5 min (capped at 20 min).

### Bytebug

Hunger decays 1.5× faster, energy regens 1.2× faster. Base health 100.
Requires more frequent feeding but recovers from sleep faster.

Design intent: an insect-like creature. Small and quick. The `_a` lineage
becomes sleek and iridescent; the `_c` lineage stays grub-like and dull.

Poop rate: **~8 min average**, ±80% volatility — the most unpredictable type.  
Effective range per cycle: roughly 1.5 – 14.5 min. Can surprise you almost
immediately after cleaning.

### Pixelpup

Happiness decays 1.5× faster. Base health 100.
Needs more play/praise to stay content but is otherwise average.

Design intent: a quadruped pixel dog. Very expressive face. The `_a` lineage
grows tall and proud; the `_c` lineage stays scruffy and small.

Poop rate: **~12 min average**, ±70% volatility.  
Effective range per cycle: roughly 3.5 – 20 min.

### Shellscript

Hunger decays 0.8× (slower). Base health 120.
A tanky slow-paced type. Hardest to kill, but the high base health means
Medicine heals a smaller fraction per dose.

Design intent: a tortoise/snail hybrid. Deliberately slow movement speed in
the canvas animation (speed multiplier in `getPetSpeed` is effectively lower
because the body is bigger and more majestic). The `_a` lineage has an
elaborate shell; the `_c` lineage has a cracked one.

Poop rate: **~20 min average**, ±20% volatility — nearly clockwork.  
Effective range per cycle: 16 – 20 min (capped).

---

## Character Designs

Characters are identified by `petType_stage_tier` (e.g. `codeling_child_a`).
As of v1.0.0, `spriteType` is a separate field on `PetState` that selects which
pixel-art grid to render. It is assigned once at new-game time via
`randomSpriteType()` and never changes. The random pool (`ROTATION_ANIMALS`) is
8 animals with equal probability (12.5% each): `cat`, `dog`, `snake`, `sheep`,
`classic`, `rooster`, `tiger`, `kangaroo`. The 12 Chinese zodiac animals
(`ZODIAC_ANIMALS`) are accessible only via character code. Old saves without a
`spriteType` field default to `"classic"`.

The 15 sprite grids live in `vscode/media/sprites.js` (copied into the PyCharm plugin at build time). Each grid is a 12-column ×
16-row pixel array per non-egg stage (baby, child, teen, adult, senior). The
renderer is `window.renderSpriteGrid()`, called from `drawBody()` in
`sidebar.js`.

### Egg stage (all types share one visual)

A plain oval. Slight wobble animation. No mouth. Eyes are two dots.
Hatches by cracking at the top before `evolved_to_baby` fires.

### Baby stage

All types: small, pudgy, large head relative to body. No legs visible, just a
waddling blob. Very large eyes. Expressive but simple.

| Type        | Baby distinctive feature                     |
|-------------|----------------------------------------------|
| codeling    | Smooth rounded body, two antenna bumps       |
| bytebug     | Tiny wing nubs, segmented abdomen hint       |
| pixelpup    | Floppy ear pixel on each side                |
| shellscript | Small dome on back (proto-shell)             |

### Child stage

Legs appear. Body elongates slightly. More defined eyes with pupils.

### Teen stage

Noticeably taller. Limbs are proportional. `_a` teens show early signs of
their final form. `_c` teens look underfed or over-caffeinated.

### Adult stage

Full size (stageScale 0.85). Most visual variety between tiers.

### Senior stage

Slightly larger than adult (stageScale 0.90). `_a` seniors look wise and
serene. `_b` seniors look tired but content. `_c` seniors look worn out.

---

## Sprite Rendering Notes (canvas-based)

The renderer in `sidebar.js` draws everything programmatically on a `<canvas>`
element. No image files are loaded. As of v1.0.0, body rendering is handled by
`window.renderSpriteGrid()` (defined in `sprites.js`), which replaced the old
procedural `drawSprite()` / `drawBody()` approach.

### How renderSpriteGrid works

`renderSpriteGrid(ctx, state, x, bodyY, facingLeft, legFrame, breathPhase,
STAGE_SCALES, STAGE_BODY_HEIGHT_MULTS, weightWidthMultiplier, getPalette)`

1. Looks up the 12×16 pixel grid for `state.spriteType` + `state.stage`.
2. Computes `cellSize = Math.round(bodySize / 12)`.
3. Iterates the grid, painting each non-zero cell at the correct canvas position.
4. Applies the same weight-width multiplier and horizontal flip (`facingLeft`)
   that the old procedural renderer used.
5. The egg stage is still drawn as an ellipse directly in `drawBody()` — the
   grid system only applies to non-egg stages.

### Mood layer (v2.22.1)

`sprites.js` exports `window.spriteMood`. Each frame, `animationLoop` in
`sidebar.js` does the following:

1. `current(state, reactionType, chomping)` picks the mood: `eating`,
   `sleeping`, `happy` or `sad`. It returns `null` for neutral, sick and egg.
2. `frame(mood, animTick)` gives the flip-book frame.
3. `spawn` / `step` update the particle pool (at most 20), and `drawParticles`
   draws it.
4. `drawProps` draws the meal bowl before the body, so it sits behind the pet.
   Snacks and every other mood draw no props. During `fed_meal` the movement
   chain locks the pet in place, so the bowl doesn't slide.
5. `scaleY(mood, frame)` is passed to `drawBodyWithReaction`, which squashes
   the body around the feet when no reaction is playing.

The sprite pixels are never changed. For real art,
`DEFS[type][stage + "_" + mood]` (e.g. `adult_sleeping`) replaces the stage
grid when it exists. The mood comes from `state.displayMood`, which the
sidebar sets, or else from `state.mood`. The variant name is also part of the
raster and sparse cache keys.

### spriteType assignment

`spriteType` is assigned once by `randomSpriteType()` in `gameEngine.ts` at new-game time from the `ROTATION_ANIMALS` pool. All 8 entries have equal probability (12.5% each).

| spriteType | Pool | Probability |
|------------|------|-------------|
| `cat` | `ROTATION_ANIMALS` | 12.5% |
| `dog` | `ROTATION_ANIMALS` | 12.5% |
| `snake` | `ROTATION_ANIMALS` | 12.5% |
| `sheep` | `ROTATION_ANIMALS` | 12.5% |
| `classic` | `ROTATION_ANIMALS` | 12.5% |
| `rooster` | `ROTATION_ANIMALS` | 12.5% |
| `tiger` | `ROTATION_ANIMALS` | 12.5% |
| `kangaroo` | `ROTATION_ANIMALS` | 12.5% |
| `rat`, `ox`, `rabbit`, `dragon`, `horse`, `monkey`, `pig` | `ZODIAC_ANIMALS` (code only) | 0% (random) |

Old saves without `spriteType` default to `"classic"` via `deserialiseState`.

Each `spriteType` carries its own fixed realistic colour palette (primary body,
secondary eyes/snout, accent markings, background) defined in `ANIMAL_PALETTES`
in `spriteConstants.js`. The `color` field on `PetState` is deprecated as of
v1.17.0 — colour is no longer user-selectable and the colour picker has been
removed from the new-game setup screen. See `developer_notes/SPRITES.md` for
the full palette table.

### Key constants

| Variable     | Value source                         | Purpose                          |
|--------------|--------------------------------------|----------------------------------|
| STAGE_SCALES | static map in sidebar.js             | Body size relative to 24px base  |
| STAGE_BODY_HEIGHT_MULTS | static map in sidebar.js  | Height multiplier per stage (e.g. adult=1.5×) |
| ANIMAL_PALETTES | static map in spriteConstants.js  | primary / secondary / accent / background per spriteType |
| weightWidthMultiplier | function in sidebar.js      | >80→1.5×, >50→1.25×, else 1.0× width |
| getPetSpeed  | mood-based lookup                    | px/frame horizontal movement     |
| bobOffset    | 0 or 1 px alternating per 10 frames  | Walking animation                |
| legFrame     | 0 or 1                               | Leg height alternation           |

### Per-stage sprite grids

Each non-egg stage has a 12-column × 16-row pixel grid per `spriteType` in
`sprites.js`. The egg stage is still drawn as an ellipse directly in
`drawBody()`. `cellSize = Math.round(bodySize / 12)`.

| Stage | Grid rows used | Notes |
|-------|---------------|-------|
| Egg | — | Drawn as `ctx.ellipse`; no grid |
| Baby | 16 | Compact, large-head proportion |
| Child | 16 | Legs appear, body elongates |
| Teen | 16 | Taller, limbs proportional |
| Adult | 16 | Full size (`stageScale 0.85`) |
| Senior | 16 | Slightly larger than adult (`stageScale 0.90`) |

### Weight-based sprite width

`weightWidthMultiplier(weight)` returns a multiplier applied to `bodyWidth`:

- weight > 80 → 1.5× (overweight tier)
- weight > 50 → 1.25× (slightly fat tier)
- else → 1.0× (normal)

`bodyHeight` is always `bodySize * STAGE_BODY_HEIGHT_MULTS[stage]` — weight
only affects width, not height. The `maxX` clamp in `animationLoop()` and
`resizeCanvas()` use `bWidth = Math.round(bodySize * wwm)` so the pet never
walks off the right edge when wide.

### Weight event strings

| Event code | Human-readable message |
|-----------|------------------------|
| `weight_became_too_skinny` | `<Name> is getting too skinny!` |
| `weight_became_slightly_fat` | `<Name> is looking a little chubby.` |
| `weight_became_overweight` | `<Name> is overweight!` |
| `weight_no_longer_overweight` | `<Name> has slimmed down.` |
| `weight_no_longer_too_skinny` | `<Name> is looking healthier now.` |

### Sprite anatomy

As of v1.0.0, anatomy (eyes, mouth, legs) is encoded in the per-spriteType
pixel grids in `sprites.js`. Status overlays (Zzz, +) are still drawn by
`drawBody()` in `sidebar.js` after `renderSpriteGrid()` returns, so they
always read left-to-right regardless of flip direction.

### Horizontal flip

The sprite is drawn facing right by default. When `petFacingLeft === true`,
the canvas context is translated and `scale(-1, 1)` is applied around the
body's horizontal centre (using `bodyWidth` not `bodySize` for correct centering
when weight-scaled). Status indicators (Zzz, +) are drawn *after*
`spriteCtx.restore()` so they always read left-to-right.

---

## Message Protocol (host ↔ webview)

| Direction   | Shape                                                              |
|-------------|--------------------------------------------------------------------|
| Host → JS   | `{ type: "stateUpdate", state: PetState, mealsGivenThisCycle: number }` |
| JS → Host   | `{ command: "feed", feedType?: "meal" \| "snack" }`                |
| JS → Host   | `{ command: "play", game?: string, result?: string }`              |
| JS → Host   | `{ command: "sleep" \| "wake" \| "clean" \| "medicine" \| "scold" \| "praise" }` |
| JS → Host   | `{ command: "new_game", name: string, petType: string, color: string }` |
| JS → Host   | `{ command: "user_activity" }` — no-op on host; resets idle timer only (BUGFIX-015) |

`mealsGivenThisCycle` is held in `SidebarProvider` (not in `PetState`) because
`PetState` is immutable and the counter must survive across tick boundaries
without being serialised into the save state.

---

## PyCharm Plugin Architecture

The PyCharm port uses the same webview files with a JCEF bridge shim.

| VS Code concept           | PyCharm equivalent                          |
|---------------------------|---------------------------------------------|
| Extension host TypeScript | Kotlin `ApplicationService` (GotchiPlugin)  |
| `context.globalState`     | `PersistentStateComponent` (GotchiPersistence) |
| `WebviewView`             | JCEF `JBCefBrowser` (GotchiBrowserPanel)    |
| `setInterval` tick        | `AppExecutorUtil.scheduleWithFixedDelay`     |
| `onDidSaveTextDocument`   | `FileDocumentManagerListener`               |
| Status bar item           | `StatusBarWidgetFactory` + `StatusBarWidget` |
| `vsce package`            | `./gradlew buildPlugin` → `.zip`            |

### JCEF bridge pattern

JS → Kotlin: `JBCefJSQuery.create(browser)` injected as `window.__vscodeSendMessage`  
Kotlin → JS: `browser.cefBrowser.executeJavaScript("window.__gotchiMsg($json)")`

The `sidebar.js` shim replaces `acquireVsCodeApi()` with a JCEF-compatible
object so the webview code itself is unchanged beyond the shim injection.

HTML is built as an inline string in `GotchiBrowserPanel.buildHtml()` — CSS
and JS are embedded, no `file://` URL is needed and the CSP meta tag is
removed for JCEF compatibility.

---

## Attention-Call Probability Formula

Probabilistic attention calls (poop, misbehaviour, gift, and the whim calls
craving, play and pat) use a **logarithmic
probability function** — not a flat random chance — so that the longer the
event has not fired, the higher the chance it fires on the next tick.

### Formula

```
logChance(ticksSinceLast, base, max) = min(max, base × ln(ticksSinceLast + e))
```

- `ticksSinceLast` — ticks since the event last fired (or since the counter was
  last reset).  For poop calls this is `ticksWithUncleanedPoop`; for misbehaviour
  it is `ticksSinceLastMisbehaviour`; for gifts it is `ticksSinceLastGift`; for
  the whim calls it is `ticksSinceLastCraving` / `ticksSinceLastPlayCall` /
  `ticksSinceLastPatCall`. These counters rise every tick and reset only when
  the call fires.
- `base` — scaling factor (slope of the log curve).
- `max` — hard cap on the probability.
- Returns a probability in `[0, max]`.  Each tick a `Math.random()` / `Random.nextDouble()`
  roll is compared against this value.

### Tuning constants

| Call type     | base constant              | value  | max constant              | value  |
|---------------|----------------------------|--------|---------------------------|--------|
| Poop          | `POOP_CALL_BASE_CHANCE`    | 0.03   | `POOP_CALL_MAX_CHANCE`    | 0.12   |
| Misbehaviour  | `MISBEHAVIOUR_BASE_CHANCE` | 0.005  | `MISBEHAVIOUR_MAX_CHANCE` | 0.08   |
| Gift          | `GIFT_BASE_CHANCE`         | 0.002  | `GIFT_MAX_CHANCE`         | 0.05   |
| Craving       | `CRAVING_CALL_BASE_CHANCE` | 0.003  | `CRAVING_CALL_MAX_CHANCE` | 0.04   |
| Play          | `PLAY_CALL_BASE_CHANCE`    | 0.003  | `PLAY_CALL_MAX_CHANCE`    | 0.04   |
| Pat           | `PAT_CALL_BASE_CHANCE`     | 0.004  | `PAT_CALL_MAX_CHANCE`     | 0.05   |

Both base and max are divided by `config.attentionCallRateDivisor` (the
`codotchi.attentionCallRate` setting: Fast 3.0, Medium 4.5, Slow 6.0 — doubled in v2.24.3).

Constants are defined next to each other in:
- TypeScript: `vscode/src/gameEngine.ts` (search `POOP_CALL_BASE_CHANCE`)
- Kotlin: `pycharm/src/main/kotlin/com/codotchi/engine/Constants.kt`

### How the curve behaves (poop example, base=0.03, max=0.12)

At tick 0 the probability is `min(0.12, 0.03 × ln(1 + e)) ≈ 0.055` (5.5%).  
At tick 10 it reaches `min(0.12, 0.03 × ln(11 + e)) ≈ 0.085` (8.5%).  
It saturates at the max of **12%** once `ticksSinceLast` is large enough.  
Misbehaviour and gift start much lower (0.5% / 0.2% respectively) so they are
rare events that gradually become more likely the longer nothing has happened.

### Where it fires

All call sites are in **Step 3** (the fire chain) of the attention-call section
of `tick()`, wrapped by the `attentionCallsEnabled` guard. Only one call can be
active at a time, and the chain is an if/else in this order:

1. `poop` (can fire while asleep; not while idle)
2. need-based calls: `critical_health`, `sick`, `hunger`, `unhappiness`
3. `misbehaviour`, then `low_energy`
4. whim calls: `craving`, `play`, `pat`. These need the pet awake and the user
   active; `play` needs energy ≥ `PLAY_ENERGY_COST` and no sickness, and `pat`
   needs energy ≥ `PAT_ENERGY_COST`
5. `gift`

**Craving food:** `pickCravingFood()` picks `meal` or `snack`:

- It asks for a meal once another snack would be risky or impossible: 2+
  snacks in a row, `SNACK_MAX_PER_CYCLE` used up, or `MAX_FLOOR_SNACKS` on the
  floor.
- It asks for a snack when the pet is nearly full (hunger ≥ 90), since a meal
  would be pointless.
- Otherwise it's 50/50.
- It doesn't fire at all when the pet is sick or full.

The choice is stored in `PetState.cravingFood`. The fired event is
`attention_call_craving_meal` / `attention_call_craving_snack`. Only the
matching food answers the call: `feedMeal` for a meal, `startSnack` for a snack.

**Cooldowns:** after a call is answered or expires, that type waits
`ATTENTION_ANSWER_COOLDOWN_TICKS` / `ATTENTION_EXPIRY_COOLDOWN_TICKS` (both
100 ticks = 5 min). Cooldowns only count down on active (non-idle) ticks,
and TS and Kotlin share the same values (BUGFIX-166).

---

## Known Intentional Simplifications

- **Mini-games are client-side only.** The win/lose result is computed by
  `sidebar.js` using `Math.random()`. The host never validates it. A determined
  cheater could always win, but this is a single-player toy.

- **ageDays is derived from dayTimer.** `ageDays` is computed as
  `Math.floor(dayTimer)` on every tick in `withDerivedFields()`. It advances
  continuously as `dayTimer` accumulates — it does not require the pet to
  sleep or wake to increment.

- **No network.** All state is local. No telemetry, no sync, no leaderboard
  (the leaderboard idea in history/DESIGN.md is a future aspiration).

---

## Pet Phrases Reference

All text the codotchi can say, grouped by context. Source files: `opencode-codotchi/src/asciiArt.ts` (mood/activity phrases), `opencode-codotchi/src/index.ts` (all other phrases), `vscode/src/extension.ts` (VS Code IDE popups).

**Voice style (v0.11.0+):** Terse, confident, humanised. No exclamation marks on neutral/positive states. Short declarative sentences.

---

### Contextual speech bubble — mood phrases

Displayed in the speech bubble attached to every LLM response and every `/codotchi` command output. First matching condition wins.

| Condition | Phrase |
|-----------|--------|
| `energy < 15` and not sleeping | `"Running on fumes. Let me sleep soon."` |
| `sick === true` | `"Something's wrong. I need medicine."` |
| `hunger < 15` | `"Starving. Feed me when you get a chance."` |
| `poops > 2` | `"It's a mess in here. Clean up?"` |
| `happiness < 20` | `"Could use some attention right now."` |
| `health < 30` | `"Health is low. Keep an eye on me."` |
| `sleeping === true` | `"Recharging. Back soon."` |
| `hunger < 40` | `"Getting hungry. A meal would help."` |
| `energy < 40` | `"A bit tired, but still here."` |
| `happiness > 70` and `health > 70` | `"Feeling good. Let's keep at it."` |
| `mood === "happy"` | `"Doing well today."` |
| fallback | `"All good. Ready when you are."` |

### Contextual speech bubble — activity suffix

Appended after the mood phrase. Session time formats: `"just started"` (< 1 min), `"{m}m"` (< 1 hr), `"{h}h {m}m"` (≥ 1 hr).

| Condition | Phrase |
|-----------|--------|
| `filesEdited === 0` | `"Nothing edited yet."` |
| `filesEdited === 1` | `"1 file touched."` |
| `filesEdited < 5` (2–4 files) | `"{n} files touched — warming up."` |
| `filesEdited < 15` | `"{n} files in {time} — solid pace."` |
| `filesEdited < 30` | `"{n} files in {time} — on a roll."` |
| `filesEdited >= 30` | `"{n} files in {time} — serious focus."` |

---

### Plugin startup greeting

Shown once when the plugin loads.

| Condition | Phrase |
|-----------|--------|
| Alive and `hunger < 30` | `"I'm here. Pretty hungry though."` |
| Alive and `sick === true` | `"I'm here. Not feeling great."` |
| Alive and `energy < 20` | `"I'm here. A bit tired."` |
| Alive (all stats okay) | `"I'm here. Let's get to work."` |
| Pet is dead | `"My codotchi passed away. Start a new game in VS Code or PyCharm."` |

### Session reconnect greeting (`server.connected`)

| Condition | Phrase |
|-----------|--------|
| `hunger < 30` | `"Really hungry. Feed me when you get a chance (/codotchi feed)"` |
| `sick === true` | `"Not feeling well. Need medicine (/codotchi medicine)"` |
| `energy < 20` | `"Running on empty. Let me rest (/codotchi sleep)"` |
| `happiness < 30` | `"Been a while. Pat me? (/codotchi pat)"` |
| All stats okay | `"Hey. Ready when you are."` |

---

### OpenCode event hook phrases

#### `todo.updated` — status transitions

| Transition | Phrase | Stat effect |
|-----------|--------|------------|
| `* → completed` | One of `TODO_COMPLETE_PHRASES(content)` — e.g. `"Done: {content}."`, `"That's a wrap on {content}."`, `"Knocked out {content}."`, `"Shipped: {content}."` | `applyCodeActivity()`: +5 happiness, +2 discipline |
| `* → in_progress` | `"On it: {content}."` | None |
| `* → cancelled` | `"Fair enough — {content} dropped."` | None |

#### `session.diff` (deferred — Option B)

When a `session.diff` event arrives with ≥ 1 changed file, `pendingDiffSinceIdle = true`.
On the next `session.idle`, if the flag is set, a phrase from `SESSION_DIFF_PHRASES` is queued:

Examples: `"Changes landed."`, `"Diff committed to memory."`, `"Code saved. Good progress."`, `"That's in the codebase now."`, `"Solid work."`.

#### `vcs.branch.updated`

| Condition | Phrase |
|-----------|--------|
| `branch` is present | `"Switched to {branch}. New mission?"` |

---

### Tick events

Queued by the tick loop and prepended to the next command output.

| Event | Phrase |
|-------|--------|
| `auto_woke_up` | `"I feel rested! Time to code!"` |
| `died` | `"Goodbye... take care of the next one."` |
| `died_of_old_age` | `"I lived a full life. Thank you for everything."` |
| `evolved_to_baby` / `_child` / `_teen` / `_adult` / `_senior` | `"I evolved into a {stageName}!"` |
| `attention_call_hunger` | `"I'm so hungry... please feed me!"` |
| `attention_call_unhappiness` | `"I want to play"` |
| `attention_call_sick` | `"I don't feel well. I need medicine!"` |
| `attention_call_critical_health` | `"My health is critical! Please help me!"` |
| `attention_call_low_energy` | `"I'm exhausted... let me sleep!"` |
| `attention_call_poop` | `"There is a mess here! Can you clean it up?"` |
| `attention_call_gift` | `"I brought you a gift! Praise me in the IDE to accept it."` |
| `attention_call_misbehaviour` | `"I'm acting up! Scold me in the IDE to discipline me."` |
| `attention_call_play` | `"Play a game with me! (/codotchi play)"` |
| `attention_call_pat` | `"I want a pat! (/codotchi pat)"` |
| `attention_call_craving_meal` | `"I'm craving a proper meal! (/codotchi feed)"` |
| `attention_call_craving_snack` | `"I'm craving a snack! (/codotchi snack)"` |

The attention-call phrases, moods and short labels live in `ATTENTION_CALL_TEXT`
in `packages/core/src/asciiArt.ts` (`attentionCallSpeech` / `attentionCallKey`).
OpenCode uses them for these notifications, and the Claude Code status line
uses them to show the active call (v2.22.0). In bubble mode the call phrase
replaces the usual speech and the header gets a ⚠. In emoji mode the line
reads `<name> ⚠ wants <label>`. In plain mode (`/codotchi off`) a
`⚠ <name> wants <label> (<command>)` line is added. The status line changes
phrase once a minute, not on every refresh.

### Toast notifications (brief, one-line)

| Event | Phrase |
|-------|--------|
| `became_sick` | `"{name} has fallen sick."` |
| `pooped` | `"{name} made a mess! (use /codotchi clean)"` |

---

### Command responses

#### `/codotchi show` / `/codotchi hide`

These map to `action: "on"` and `action: "off"` internally.

| Condition | Phrase |
|-----------|--------|
| `show` (`on`), pet exists | `"ASCII art enabled."` |
| `show` (`on`), no pet | `"ASCII art enabled. No pet found yet — start a game in VS Code or PyCharm."` |
| `hide` (`off`), pet exists | `"ASCII art disabled. Stats will be shown as plain text."` |
| `hide` (`off`), no pet | `"ASCII art disabled."` |

#### `/codotchi new_game`

| Condition | Phrase |
|-----------|--------|
| Created | `"New game started! Your {petKind} named \"{petName}\" has hatched."` |

#### Guards (no pet / dead pet)

| Condition | Phrase |
|-----------|--------|
| No pet found | `"No pet found. Start a new game first:\n  - In VS Code: open the Gotchi sidebar and choose New Game\n  - In PyCharm: open the Gotchi panel and choose New Game"` |
| Pet is dead | `"{name} has passed away. Start a new game to continue."` |

#### `/codotchi feed`

| Condition | Phrase |
|-----------|--------|
| Pet is sleeping | `"{name} is sleeping and can't eat right now."` |
| Meal refused (toast) | `"{name} is too full for another meal."` |
| Meal accepted (toast) | `"{name} enjoyed the meal! (hunger: {n})"` |
| Meal refused (result) | `"Meal refused — {name} has already had {n} meals this wake cycle."` |
| Meal accepted (result) | `"Fed {name}. Hunger: {n}/100, Weight: {n}."` |

#### `/codotchi pat`

| Condition | Phrase |
|-----------|--------|
| Pet is sleeping | `"{name} is sleeping."` |
| Pat refused (toast) | `"{name} is too tired even for a pat."` |
| Pat accepted (toast) | `"{name} enjoyed the pat!"` |
| Pat refused (result) | `"Pat refused — {name} is too exhausted."` |
| Pat accepted (result) | `"Patted {name}. Happiness: {n}."` |

#### `/codotchi sleep`

| Condition | Phrase |
|-----------|--------|
| Already sleeping | `"{name} is already sleeping."` |
| Now sleeping | `"{name} is now sleeping. Energy will recharge."` |

#### `/codotchi clean`

| Condition | Phrase |
|-----------|--------|
| Already clean (toast) | `"{name}'s area is already clean."` |
| Cleaned (toast) | `"Cleaned up after {name}."` |
| Already clean (result) | `"Nothing to clean — {name}'s area is already spotless."` |
| Cleaned (result) | `"Cleaned up {name}'s mess. Poops remaining: 0."` |

#### `/codotchi medicine`

| Condition | Phrase |
|-----------|--------|
| Not sick | `"{name} is not sick — medicine not needed."` |
| Cured (toast) | `"{name} is cured!"` |
| Dose given (toast) | `"Gave {name} medicine ({n}/3 doses)."` |
| Cured (result) | `"{name} has been cured!"` |
| Dose given (result) | `"Gave medicine to {name}. Doses given: {n}/3."` |

#### Unknown action fallback

`"Unknown action. Use one of: status, feed, pat, sleep, clean, medicine, show, hide."`

---

### VS Code IDE popup notifications

Shown as VS Code warning popups with an "Open Codotchi" button. Defined in `vscode/src/extension.ts`.

| Event | Phrase |
|-------|--------|
| `attention_call_hunger` | `"{name} is hungry!"` |
| `attention_call_unhappiness` | `"{name} is feeling sad!"` |
| `attention_call_poop` | `"{name} made a mess and wants you to clean it up!"` |
| `attention_call_sick` | `"{name} is sick!"` |
| `attention_call_low_energy` | `"{name} is exhausted!"` |
| `attention_call_misbehaviour` | `"{name} is misbehaving!"` |
| `attention_call_gift` | `"{name} brought you a gift!"` |
| `attention_call_critical_health` | `"{name}'s health is critical!"` |
| `attention_call_play` | `"{name} wants to play a game!"` |
| `attention_call_pat` | `"{name} wants a pat!"` |
| `attention_call_craving_meal` | `"{name} is craving a meal!"` |
| `attention_call_craving_snack` | `"{name} is craving a snack!"` |
| `died_of_old_age` | `"{name} has passed away of unforeseen natural causes due to old age."` |

**Rescue notification (error-level, repeating):** when the pet is sick or
losing health *while idle*, a separate notification fires at error severity
(`showErrorMessage` in VS Code, `NotificationType.ERROR` in PyCharm) — louder
than the warning-level table above — with the message `"{name} needs help and
you're away — come back and rescue them!"`. It re-fires every 5 minutes
(`RESCUE_NOTIFY_REPEAT_MS`) while the sick/losing-health-while-idle condition
persists, rather than firing once, so a dismissed or missed toast doesn't
leave the user unaware the pet is at risk.

### Weight event strings (VS Code sidebar event log)

| Event code | Message |
|-----------|---------|
| `weight_became_too_skinny` | `"<Name> is getting too skinny!"` |
| `weight_became_slightly_fat` | `"<Name> is looking a little chubby."` |
| `weight_became_overweight` | `"<Name> is overweight!"` |
| `weight_no_longer_overweight` | `"<Name> has slimmed down."` |
| `weight_no_longer_too_skinny` | `"<Name> is looking healthier now."` |

---

## Release Notes

v0.5.1 was built and packaged by [dylscoop](https://github.com/dylscoop).
