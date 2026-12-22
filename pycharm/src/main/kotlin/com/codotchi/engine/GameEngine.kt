package com.codotchi.engine

import kotlin.math.E
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.roundToLong
import kotlin.random.Random

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

private fun clamp(value: Int, minimum: Int, maximum: Int): Int =
    max(minimum, min(maximum, value))

private fun clampStat(value: Int): Int = clamp(value, STAT_MIN, STAT_MAX)
private fun clampWeight(value: Int): Int = clamp(value, WEIGHT_MIN, WEIGHT_MAX)

// ---------------------------------------------------------------------------
// Sprite helpers
// ---------------------------------------------------------------------------

/**
 * Animals in the random rotation pool at pet creation.
 * All entries have equal probability (1 / ROTATION_ANIMALS.size each).
 * Snake and sheep are not in the pool: they only come from the "dylscoop"
 * character pool (see LOCKED_ANIMALS).
 * Mirrors ROTATION_ANIMALS in packages/core/src/gameEngine.ts.
 */
val ROTATION_ANIMALS = listOf(
    "cat", "dog", "classic",
    "kangaroo", "dragon"
)

/** Animals left out of the random pool, reachable only via the "dylscoop" passcode pool. */
val LOCKED_ANIMALS = listOf("snake", "sheep")

/**
 * Sample a random sprite type at pet creation.
 * Each entry in ROTATION_ANIMALS has equal probability.
 * Mirrors randomSpriteType() in vscode/src/gameEngine.ts.
 */
private fun randomSpriteType(): String {
    return ROTATION_ANIMALS[Random.nextInt(ROTATION_ANIMALS.size)]
}

/**
 * Logarithmic probability helper for probabilistic attention calls.
 *
 * Returns min(max, base × ln(ticksSinceLast + e)).
 * The probability grows slowly as more ticks pass without the call firing.
 */
private fun logChance(ticksSinceLast: Int, base: Double, max: Double): Double =
    min(max, base * ln(ticksSinceLast.toDouble() + E))

/**
 * Decide what a craving call asks for ("meal" / "snack"), or null if the pet shouldn't crave now.
 *
 * Asks for a meal instead of a snack once another snack would be risky or
 * impossible (2+ snacks in a row, or the snack caps are used up), so a craving
 * never asks for something that makes the pet sick. Otherwise it's a 50/50 pick.
 */
private fun pickCravingFood(state: PetState, hunger: Int, sick: Boolean): String? {
    if (sick || hunger >= STAT_MAX) return null
    val snackBlocked = state.consecutiveSnacks >= 2 ||
        state.snacksGivenThisCycle >= (if (state.spriteType == "stu") 15 else SNACK_MAX_PER_CYCLE) ||
        state.snacksOnFloor >= maxFloorSnacks(state.spriteType)
    val mealPointless = hunger >= CRAVING_MEAL_MAX_HUNGER ||
        state.mealsGivenThisCycle >= (if (state.spriteType == "stu") 10 else FEED_MEAL_MAX_PER_CYCLE)
    if (snackBlocked) return if (mealPointless) null else "meal"
    if (mealPointless) return "snack"
    return if (Random.nextDouble() < 0.5) "snack" else "meal"
}

/**
 * Sample the next poop interval (in ticks) for a given pet type.
 *
 * Mirrors [sampleNextPoopInterval] in gameEngine.ts exactly:
 *   base   = POOP_TICKS_INTERVAL × poopIntervalMultiplier
 *   jitter = base × poopIntervalVolatility
 *   result = uniform(base − jitter, base + jitter), clamped to [1, POOP_TICKS_INTERVAL]
 */
fun sampleNextPoopInterval(petType: String): Int {
    val mods = PET_TYPE_MODIFIERS[petType] ?: PET_TYPE_MODIFIERS["codeling"]!!
    val base   = POOP_TICKS_INTERVAL * mods.poopIntervalMultiplier
    val jitter = base * mods.poopIntervalVolatility
    val raw    = base - jitter + Random.nextDouble() * 2.0 * jitter
    return max(1, min(POOP_TICKS_INTERVAL, raw.roundToLong().toInt()))
}

// ---------------------------------------------------------------------------
// Weight tier helpers
// ---------------------------------------------------------------------------

/**
 * Return the weight tier for a given weight value.
 *  0 = too skinny (<17), 1 = normal (17–50), 2 = slightly fat (51–80), 3 = overweight (>80)
 */
private fun weightTierOf(w: Int): Int = when {
    w > WEIGHT_OVERWEIGHT_THRESHOLD   -> 3
    w > WEIGHT_SLIGHTLY_FAT_THRESHOLD -> 2
    w < WEIGHT_HAPPINESS_LOW_THRESHOLD -> 0
    else                               -> 1
}

/**
 * Compare weight tiers before and after a change and append crossing events.
 */
private fun checkWeightTierEvents(prev: Int, next: Int, events: MutableList<String>) {
    val pt = weightTierOf(prev)
    val nt = weightTierOf(next)
    if (pt == nt) return
    when {
        nt == 3       -> events.add("weight_became_overweight")
        nt == 2 && pt < 2 -> events.add("weight_became_slightly_fat")
        nt == 0       -> events.add("weight_became_too_skinny")
        pt == 3       -> events.add("weight_no_longer_overweight")
        pt == 0       -> events.add("weight_no_longer_too_skinny")
    }
}

// ---------------------------------------------------------------------------
// Derived-field helpers
// ---------------------------------------------------------------------------

fun moodFromStats(hunger: Int, happiness: Int, health: Int, sleeping: Boolean): String {
    if (sleeping) return "sleeping"
    if (health < 30) return "sick"
    if (hunger < HUNGER_CRITICAL_THRESHOLD) return "sad"
    if (happiness < HAPPINESS_CRITICAL_THRESHOLD) return "sad"
    if (happiness >= 70 && hunger >= 50) return "happy"
    return "neutral"
}

fun tierFromCareScore(careScore: Double): String = when {
    careScore >= CARE_SCORE_BEST_TIER_THRESHOLD -> "best"
    careScore >= CARE_SCORE_MID_TIER_THRESHOLD  -> "mid"
    else                                         -> "low"
}

/**
 * Determine the evolution tier from care score + mistake counters.
 *
 * Priority order:
 *   1. secret_worst — lifetimeCareMistakes >= CARE_MISTAKE_SECRET_WORST_THRESHOLD
 *   2. secret_best  — careMistakes == 0 AND careScore >= CARE_MISTAKE_SECRET_BEST_CARE_SCORE
 *   3. low          — careMistakes > CARE_MISTAKE_MID_MAX
 *   4. mid          — careMistakes > CARE_MISTAKE_BEST_MAX AND score tier would be "best"
 *   5. otherwise    — standard score-based tier
 */
fun tierFromState(careScore: Double, careMistakes: Double, lifetimeCareMistakes: Int): String {
    if (lifetimeCareMistakes >= CARE_MISTAKE_SECRET_WORST_THRESHOLD) return "secret_worst"
    if (careMistakes == 0.0 && careScore >= CARE_MISTAKE_SECRET_BEST_CARE_SCORE) return "secret_best"
    val scoreTier = tierFromCareScore(careScore)
    if (careMistakes > CARE_MISTAKE_MID_MAX) return "low"
    if (careMistakes > CARE_MISTAKE_BEST_MAX && scoreTier == "best") return "mid"
    return scoreTier
}

fun characterForStage(
    petType: String,
    stage: String,
    careScore: Double,
    careMistakes: Double = 0.0,
    lifetimeCareMistakes: Int = 0,
): String {
    val tier = tierFromState(careScore, careMistakes, lifetimeCareMistakes)
    return EVOLUTION_CHARACTERS[petType]?.get(stage)?.get(tier) ?: ""
}

/** Plain post-mortem care score, only for an old-age death (including reloaded saves). */
fun oldAgeCareScore(state: PetState): Int? {
    if (state.alive || "died_of_old_age" !in state.recentEventLog) return null
    return kotlin.math.floor(computeCareScore(state) * 100 + 0.5).toInt()
}

fun computeCareScore(state: PetState): Double {
    if (state.careScoreTicks == 0L) return 0.5
    val avgHunger    = state.careScoreHungerSum.toDouble() / state.careScoreTicks
    val avgHappiness = state.careScoreHappinessSum.toDouble() / state.careScoreTicks
    val avgHealth    = state.careScoreHealthSum.toDouble() / state.careScoreTicks
    val cleanlinessNorm = clampStat(100 - state.poops * 20).toDouble() / STAT_MAX

    return CARE_SCORE_HUNGER_WEIGHT     * (avgHunger    / STAT_MAX) +
           CARE_SCORE_HAPPINESS_WEIGHT  * (avgHappiness / STAT_MAX) +
           CARE_SCORE_DISCIPLINE_WEIGHT * (state.discipline.toDouble() / STAT_MAX) +
           CARE_SCORE_CLEANLINESS_WEIGHT * cleanlinessNorm +
           CARE_SCORE_HEALTH_WEIGHT     * (avgHealth    / STAT_MAX)
}

internal fun withDerivedFields(s: PetState): PetState {
    val careScore = computeCareScore(s)
    val mood      = moodFromStats(s.hunger, s.happiness, s.health, s.sleeping)
    val sprite    = "${s.stage}_${mood}"
    // Append current events to the rolling log (capped at RECENT_EVENT_LOG_MAX)
    // Silent events (display-suppressed) are excluded from the persistent log.
    val silentEvents = setOf("game_paused", "game_resumed", "snack_placed")
    val loggableEvents = s.events.filter { it !in silentEvents }
    val newLog = if (loggableEvents.isNotEmpty())
        (s.recentEventLog + loggableEvents).takeLast(RECENT_EVENT_LOG_MAX)
    else
        s.recentEventLog
    return s.copy(
        careScore      = (careScore * 10000).roundToLong() / 10000.0,
        mood           = mood,
        sprite         = sprite,
        recentEventLog = newLog,
    )
}

// ---------------------------------------------------------------------------
// Attention call helper
// ---------------------------------------------------------------------------

/**
 * Data class returned when an attention call is answered — the three fields
 * that change when the call is cleared.
 */
private data class AnsweredCall(
    val activeAttentionCall: String?,
    val attentionCallActiveTicks: Int,
    val attentionCallCooldowns: Map<String, Int>,
)

/**
 * If the given call type is currently active, return the cleared fields plus
 * the answer cooldown. Returns null if that call is not active.
 */
private fun answerAttentionCall(state: PetState, callType: String): AnsweredCall? {
    if (state.activeAttentionCall != callType) return null
    val newCooldowns = state.attentionCallCooldowns.toMutableMap()
    newCooldowns[callType] = ATTENTION_ANSWER_COOLDOWN_TICKS
    return AnsweredCall(
        activeAttentionCall       = null,
        attentionCallActiveTicks  = 0,
        attentionCallCooldowns    = newCooldowns,
    )
}

/**
 * Answer an active craving call, but only with the food it asked for — the
 * wrong food still feeds the pet but leaves the call open. Callers clear
 * cravingFood when this returns non-null.
 */
private fun answerCraving(state: PetState, food: String): AnsweredCall? =
    if (state.cravingFood == food) answerAttentionCall(state, "craving") else null

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

/**
 * @param lineage - Family line for an heir (see hatchHeir): the generation number; null starts generation 1.
 */
fun createPet(
    name: String, petType: String, color: String, unlockedCharacter: String? = null,
    trainer: TrainerProgress? = null, lineage: Int? = null,
): PetState {
    val modifiers = PET_TYPE_MODIFIERS[petType] ?: PET_TYPE_MODIFIERS["codeling"]!!
    val resolvedSprite = unlockedCharacter ?: randomSpriteType()
    return withDerivedFields(
        PetState(
            name               = name,
            petType            = petType,
            color              = color,
            spriteType         = resolvedSprite,
            companion          = newCompanionFor(resolvedSprite),
            nameChosen         = false,   // named once it hatches (renamePet)
            // A new pet is an egg, and an egg's needs stay full until it hatches (keepEggFull)
            hunger             = STAT_MAX,
            happiness          = STAT_MAX,
            discipline         = 50,
            energy             = STAT_MAX,
            health             = modifiers.baseHealth,
            weight             = 40,
            ageDays            = 0,
            lastAgeBumpDate    = localDateKey(System.currentTimeMillis()),
            stage              = "egg",
            character          = "",
            alive              = true,
            sick               = false,
            sleeping           = false,
            mood               = "",
            sprite             = "",
            careScore          = 0.0,
            ticksAlive         = 0,
            poops              = 0,
            ticksSinceLastPoop = 0,
            nextPoopIntervalTicks = sampleNextPoopInterval(petType),
            consecutiveSnacks  = 0,
            hungerZeroTicks    = 0,
            medicineDosesGiven = 0,
            dayTimer           = 0.0,
            careScoreHungerSum    = 0L,
            careScoreHappinessSum = 0L,
            careScoreHealthSum    = 0L,
            careScoreTicks        = 0L,
            events             = emptyList(),
            recentEventLog     = emptyList(),
            wasIdle            = false,
            wasDeepIdle        = false,
            spawnedAt          = System.currentTimeMillis(),
            snacksGivenThisCycle = 0,
            snacksOnFloor        = 0,
            paused               = false,
            activeAttentionCall       = null,
            attentionCallActiveTicks  = 0,
            attentionCallCooldowns    = emptyMap(),
            careMistakes              = 0.0,
            lifetimeCareMistakes      = 0,
            ticksWithUncleanedPoop    = 0,
            ticksSinceLastMisbehaviour = 0,
            ticksSinceLastGift        = 0,
            trainer                   = trainer ?: TrainerProgress(),
            generation                = max(1, lineage ?: 1),
        )
    )
}

// ---------------------------------------------------------------------------
// Deathless mode
// ---------------------------------------------------------------------------

/** True once this pet has lived in deathless mode (it can't reach the leaderboard or high score). */
fun isDeathlessPet(state: PetState): Boolean = state.leaderboardIneligible == "deathless"

/** Mark a pet as having used deathless mode. Sticky; a "tampered" mark wins. */
fun markDeathless(state: PetState): PetState =
    if (state.leaderboardIneligible == "deathless" || state.leaderboardIneligible == "tampered") state
    else state.copy(leaderboardIneligible = "deathless")

// ---------------------------------------------------------------------------
// Tick
// ---------------------------------------------------------------------------

/** Local calendar date of a timestamp as YYYY-MM-DD. Mirrors localDateKey() in gameEngine.ts. */
fun localDateKey(ms: Long): String =
    java.time.Instant.ofEpochMilli(ms).atZone(java.time.ZoneId.systemDefault()).toLocalDate().toString()

/**
 * Daily age bump: the first tick on a new local calendar day adds one day to dayTimer and
 * drops the fraction (8.5 → 9.0). One bump however many days were missed; older saves
 * (lastAgeBumpDate null) just record today. Emits "aged_overnight". Mirrors gameEngine.ts.
 */
fun applyDailyAgeBump(state: PetState, nowMs: Long = System.currentTimeMillis()): PetState {
    if (!state.alive || state.paused) return state
    val today = localDateKey(nowMs)
    if (state.lastAgeBumpDate == today) return state
    if (state.lastAgeBumpDate == null) return state.copy(lastAgeBumpDate = today)
    val dayTimer = floor(state.dayTimer + 1)
    val careMistakes = if (floor(dayTimer / CARE_MISTAKE_FORGIVENESS_DAYS) >
                           floor(state.dayTimer / CARE_MISTAKE_FORGIVENESS_DAYS))
        max(0.0, state.careMistakes - 1) else state.careMistakes
    return state.copy(
        dayTimer        = dayTimer,
        ageDays         = dayTimer.toInt(),
        careMistakes    = careMistakes,
        lastAgeBumpDate = today,
        events          = state.events + "aged_overnight",
    )
}

/**
 * Advance the pet by one tick: tickCore(), then the social step, then XP for
 * evolving, making a friend and becoming best friends. Mirrors tick() in gameEngine.ts.
 *
 * @param rand - Random source for the social step (visits, gifts, CPU identities);
 *   tests stub it the way the TS tests stub Math.random.
 */
fun tick(
    state: PetState, isIdle: Boolean = false, isDeepIdle: Boolean = false, config: GameConfig = DEFAULT_GAME_CONFIG,
    rand: () -> Double = { Random.nextDouble() },
    nowMs: Long = System.currentTimeMillis(),
): PetState {
    val bumped = applyDailyAgeBump(state, nowMs)
    var next = tickCompanion(tickSocial(bumped, tickCore(bumped, isIdle, isDeepIdle, config), isIdle, isDeepIdle, config, rand), isIdle, isDeepIdle)
    next = tickStageItems(bumped, next, nowMs, rand)
    if (bumped.dayTimer != state.dayTimer && "aged_overnight" !in next.events) {
        next = next.copy(events = next.events + "aged_overnight")
    }
    if (next.events.any { it.startsWith("evolved_to_") }) next = awardXp(next, "evolve")
    if ("friend_made" in next.events) next = awardXp(next, "befriend")
    if ("best_friends" in next.events) next = awardXp(next, "best_friend")
    return keepEggFull(next)
}

/** Longest pet name, the same as the setup screen's old name box. */
const val PET_NAME_MAX_LENGTH = 16

/**
 * Name (or rename) the pet; the webview asks once the egg hatches. A blank
 * name keeps the current one but still counts as chosen. Mirrors renamePet()
 * in gameEngine.ts.
 */
fun renamePet(state: PetState, name: String): PetState {
    val chosen = name.trim().take(PET_NAME_MAX_LENGTH).ifEmpty { state.name }
    return withDerivedFields(state.copy(name = chosen, nameChosen = true, events = listOf("renamed")))
}

/**
 * An egg has no needs: hunger, happiness and energy stay at STAT_MAX until it
 * hatches, so the baby starts full. Applied after every tick and offline
 * catch-up; the egg can't be fed. Mirrors keepEggFull() in gameEngine.ts.
 */
fun keepEggFull(state: PetState): PetState {
    if (state.stage != "egg" || !state.alive) return state
    if (state.hunger == STAT_MAX && state.happiness == STAT_MAX && state.energy == STAT_MAX) return state
    val mood = moodFromStats(STAT_MAX, STAT_MAX, state.health, state.sleeping)
    return state.copy(hunger = STAT_MAX, happiness = STAT_MAX, energy = STAT_MAX, mood = mood, sprite = "${state.stage}_$mood")
}

private fun tickCore(state: PetState, isIdle: Boolean, isDeepIdle: Boolean, config: GameConfig): PetState {
    if (!state.alive) return state
    if (state.paused) return if (state.events.isNotEmpty()) state.copy(events = emptyList()) else state
    // Any tick in dev mode (faster aging, health floor) bars this pet from the leaderboard for life.
    if (config.devMode && !state.devModeEverUsed) {
        return tickCore(state.copy(devModeEverUsed = true), isIdle, isDeepIdle, config)
    }
    if (config.deathless && !isDeathlessPet(state) && state.leaderboardIneligible != "tampered") {
        return tickCore(markDeathless(state), isIdle, isDeepIdle, config)
    }

    val modifiers = PET_TYPE_MODIFIERS[state.petType] ?: PET_TYPE_MODIFIERS["codeling"]!!
    if (state.breakNapTicksRemaining > 0) return tickBreakNap(state, isIdle, isDeepIdle, config, modifiers)
    val events    = mutableListOf<String>()

    var hunger             = state.hunger
    var happiness          = state.happiness
    var energy             = state.energy
    var health             = state.health
    var weight             = state.weight
    var poops              = state.poops
    var ticksSinceLastPoop = state.ticksSinceLastPoop
    var nextPoopIntervalTicks = state.nextPoopIntervalTicks
    var hungerZeroTicks    = state.hungerZeroTicks
    var sick               = state.sick
    var tookDamageThisTick = false
    var alive              = state.alive
    var sleeping           = state.sleeping
    var ageDays            = state.ageDays
    val ticksAlive         = state.ticksAlive + 1

    // Attention call mutable state
    var activeAttentionCall: String?       = state.activeAttentionCall
    var attentionCallActiveTicks: Int      = state.attentionCallActiveTicks
    val attentionCallCooldowns = state.attentionCallCooldowns.toMutableMap()
    var careMistakes: Double               = state.careMistakes
    var lifetimeCareMistakes: Int          = state.lifetimeCareMistakes
    var ticksWithUncleanedPoop: Int        = state.ticksWithUncleanedPoop
    var poopOverLimitTicks: Int            = state.poopOverLimitTicks
    var ticksSinceLastMisbehaviour: Int    = state.ticksSinceLastMisbehaviour
    var ticksSinceLastGift: Int            = state.ticksSinceLastGift
    var ticksSinceLastPlayCall: Int        = state.ticksSinceLastPlayCall
    var ticksSinceLastPatCall: Int         = state.ticksSinceLastPatCall
    var ticksSinceLastCraving: Int         = state.ticksSinceLastCraving
    var ticksSinceLastBreakCall: Int       = state.ticksSinceLastBreakCall
    var cravingFood: String?               = state.cravingFood

    // Capture sleeping state at tick entry so day-timer uses it even if auto-wake fires mid-tick
    val sleepingAtTickStart = sleeping

    // Stat decay — interval-based, mirroring VS Code's DECAY_TICK_INTERVAL approach.
    // Each stat decays 1 point every N ticks; N is scaled by the per-type multiplier
    // (higher multiplier → shorter interval → faster decay).  During idle the interval
    // is stretched by IDLE_DECAY_TICK_DIVISOR so decay is ~20× slower.
    // Aging uses a separate AGING_TICK_INTERVAL gate so the two rates are independent.
    val weightHappinessMult = if (state.weight > WEIGHT_HAPPINESS_HIGH_THRESHOLD || state.weight < WEIGHT_HAPPINESS_LOW_THRESHOLD)
        WEIGHT_HAPPINESS_DEBUFF_MULTIPLIER else 1.0
    val hungerInterval    = maxOf(1, Math.round(DECAY_TICK_INTERVAL / modifiers.hungerDecayMultiplier).toInt())
    val happinessInterval = maxOf(1, Math.round((DECAY_TICK_INTERVAL / (modifiers.happinessDecayMultiplier * weightHappinessMult)).toFloat()).toInt())
    val energyInterval    = DECAY_TICK_INTERVAL

    val hungerDecayTick    = if (!isIdle) (ticksAlive % hungerInterval    == 0)
                             else         (ticksAlive % (hungerInterval    * IDLE_DECAY_TICK_DIVISOR) == 0)
    val happinessDecayTick = if (!isIdle) (ticksAlive % happinessInterval == 0)
                             else         (ticksAlive % (happinessInterval * IDLE_DECAY_TICK_DIVISOR) == 0)
    val energyDecayTick    = if (!isIdle) (ticksAlive % energyInterval    == 0)
                             else         (ticksAlive % (energyInterval    * IDLE_DECAY_TICK_DIVISOR) == 0)

    // Shared gate for aging (unaffected by per-type multipliers).
    // Uses AGING_TICK_INTERVAL (3 ticks = 9 s) which is independent of the
    // stat-decay interval so the two rates can be tuned separately.
    val decayThisTick = (ticksAlive % AGING_TICK_INTERVAL == 0) &&
        (!isIdle || (ticksAlive % IDLE_DECAY_TICK_DIVISOR == 0))

    if (!state.wasIdle && isIdle) {
        events.add("went_idle")
    }
    if (!state.wasDeepIdle && isDeepIdle) {
        events.add("went_deep_idle")
    }

    // ── Step 0–3: Attention-call mechanic (skipped when disabled) ────────────
    if (config.attentionCallsEnabled) {

    // ── Step 0: Maintain log counters (active ticks only) ────────────────────
    // Idle time doesn't raise the chance of a call, so the pet can't build up a
    // burst of calls while the user is away.
    val activeTick = !isIdle && !isDeepIdle
    if (poops == 0) {
        ticksWithUncleanedPoop = 0
    } else if (activeTick) {
        ticksWithUncleanedPoop += 1
    }
    if (activeTick) {
        ticksSinceLastMisbehaviour += 1
        ticksSinceLastGift += 1
        ticksSinceLastPlayCall += 1
        ticksSinceLastPatCall += 1
        ticksSinceLastCraving += 1
        if (!sleeping) ticksSinceLastBreakCall += 1
    }

    } // end Step 0

    if (!sleeping) {
        if (hungerDecayTick)    hunger    = clampStat(hunger    - 1)
        if (happinessDecayTick) happiness = clampStat(happiness - 1)
        if (energyDecayTick)    energy    = clampStat(energy    - ENERGY_DECAY_PER_TICK)
    } else {
        val energyRegen = ceil(ENERGY_REGEN_PER_TICK_SLEEPING * modifiers.energyRegenMultiplier).toInt()
        energy = clampStat(energy + energyRegen)

        if (energy >= STAT_MAX) {
            sleeping = false
            events.add("auto_woke_up")
        }
        if (sleeping && ticksAlive % SLEEP_DECAY_TICK_INTERVAL == 0) {
            hunger    = clampStat(hunger    - 1)
            happiness = clampStat(happiness - 1)
        }
        // Random chance to recover from sickness while sleeping
        if (sleeping && sick && Math.random() < SLEEP_SICK_RECOVERY_CHANCE) {
            sick = false
            events.add("recovered_while_sleeping")
        }
    }

    // Advance day timer
    // When devMode is active, aging is additionally multiplied by devModeAgingMultiplier.
    val devAgingMult = if (config.devMode) config.devModeAgingMultiplier else 1.0
    val ageIncrement = if (!isDeepIdle && decayThisTick)
        (if (sleepingAtTickStart) 1.0 / TICKS_PER_GAME_DAY_SLEEPING
         else 1.0 / TICKS_PER_GAME_DAY_AWAKE) * modifiers.agingMultiplier * devAgingMult
    else 0.0
    val dayTimer = state.dayTimer + ageIncrement
    ageDays = dayTimer.toInt()

    // Time-based care-mistake forgiveness — decrement by 1 every CARE_MISTAKE_FORGIVENESS_DAYS game-days.
    if (floor(dayTimer / CARE_MISTAKE_FORGIVENESS_DAYS) >
            floor(state.dayTimer / CARE_MISTAKE_FORGIVENESS_DAYS)) {
        careMistakes = max(0.0, careMistakes - 1.0)
    }

    // Poop accumulation — suppressed during any idle state so the pet never
    // poops when the user is away from the IDE.
    if (!sleeping && !isIdle) {
        ticksSinceLastPoop += 1
        if (ticksSinceLastPoop >= nextPoopIntervalTicks) {
            poops += 1
            ticksSinceLastPoop = 0
            nextPoopIntervalTicks = sampleNextPoopInterval(state.petType)
            events.add("pooped")
            val prevWeightPoop = weight
            weight = clampWeight(weight - POOP_WEIGHT_LOSS)
            checkWeightTierEvents(prevWeightPoop, weight, events)
        }
    }

    // Passive weight decay — throttled during idle just like hunger/happiness (BUGFIX-033)
    val weightDecayInterval = if (isIdle) WEIGHT_DECAY_TICK_INTERVAL * IDLE_DECAY_TICK_DIVISOR
                              else WEIGHT_DECAY_TICK_INTERVAL
    if (ticksAlive % weightDecayInterval == 0) {
        val prevWeight = weight
        weight = clampWeight(weight - 1)
        checkWeightTierEvents(prevWeight, weight, events)
    }

    // Sickness from dirty environment — the pet must sit at or above the poop
    // limit for POOP_SICK_GRACE_TICKS consecutive active ticks first, so cleaning
    // up in time prevents it. The counter is frozen (not reset) while idle or
    // asleep, so the pet cannot be made sick by poop while the user is away.
    if (!isIdle && !isDeepIdle && !sleeping) {
        poopOverLimitTicks = if (poops >= MAX_UNCLEANED_POOPS_BEFORE_SICK) poopOverLimitTicks + 1 else 0
    }
    if (poops >= MAX_UNCLEANED_POOPS_BEFORE_SICK && poopOverLimitTicks >= POOP_SICK_GRACE_TICKS &&
        !sick && !isIdle && !isDeepIdle) {
        sick = true
        events.add("became_sick")
    }

    // Starvation counter
    if (hunger == STAT_MIN) hungerZeroTicks += 1 else hungerZeroTicks = 0

    // True while any health-damage source below is live (starving, miserable,
    // exhausted or sick). The damage itself is skipped while idle, but the idle
    // stat floor further down still keys off this, so a pet in trouble stops
    // sliding further while the user is away (BUGFIX-177).
    val inDamageState =
        hungerZeroTicks >= HUNGER_ZERO_TICKS_BEFORE_RISK ||
        (happiness == STAT_MIN && !sleeping) ||
        (energy == STAT_MIN && !sleeping) ||
        sick

    // Health damage only applies while the user is active (BUG-S02). While idle
    // or deep idle, hunger and happiness still decay slowly so there is something
    // to care for on return, but the pet never loses health. Existing sickness
    // stays (no auto-cure) but does no damage — matching applyOfflineDecay.
    if (!isIdle && !isDeepIdle) {
        // Starvation damage — no longer triggers sickness. Sickness is now only
        // caused by a dirty environment (poop) or overfeeding (snacks), so a pet
        // left hungry takes health damage but must not become "sick" from it.
        if (hungerZeroTicks >= HUNGER_ZERO_TICKS_BEFORE_RISK) {
            health = clampStat(health - CRITICAL_HEALTH_DAMAGE_PER_TICK)
            events.add("starvation_damage")
            tookDamageThisTick = true
        }

        // Happiness-critical health drain — does not cause sickness (see above).
        if (happiness == STAT_MIN && !sleeping) {
            health = clampStat(health - CRITICAL_HEALTH_DAMAGE_PER_TICK)
            events.add("unhappiness_damage")
            tookDamageThisTick = true
        }

        // Energy-exhaustion health drain
        if (energy == STAT_MIN && !sleeping) {
            health = clampStat(health - EXHAUSTION_HEALTH_DAMAGE_PER_TICK)
            events.add("exhaustion_damage")
            tookDamageThisTick = true
        }

        // Sickness health drain.
        if (sick) {
            health = clampStat(health - CRITICAL_HEALTH_DAMAGE_PER_TICK)
            events.add("sickness_damage")
            tookDamageThisTick = true
        }
    }

    // Passive health regen
    if (!sick && health < STAT_MAX) {
        if (sleeping) {
            health = clampStat(health + 1)
        } else if (ticksAlive % HEALTH_REGEN_AWAKE_TICK_INTERVAL == 0) {
            health = clampStat(health + 1)
        }
    }

    /** A toy or decoration the pet brought back with a gift call ([rollGiftItem]). */
    var giftFound: String? = null

    // ── Step 1: Advance active call timer (non-idle ticks only) ────────────────
    if (config.attentionCallsEnabled) {
    if (activeAttentionCall != null && !isIdle) {
        attentionCallActiveTicks += 1
        // Attention-based calls get 10 active minutes; need-based calls get 1 active minute.
        val expiryTicks = if (activeAttentionCall == "poop" ||
                              activeAttentionCall == "misbehaviour" ||
                              activeAttentionCall == "gift" ||
                              activeAttentionCall == "play" ||
                              activeAttentionCall == "pat" ||
                              activeAttentionCall == "craving" ||
                              activeAttentionCall == "break")
            ATTENTION_CALL_EXPIRY_TICKS
        else
            ATTENTION_CALL_RESPONSE_TICKS
        if (attentionCallActiveTicks >= expiryTicks) {
            val expiredType = activeAttentionCall!!
            events.add("attention_call_expired_$expiredType")
            when (expiredType) {
                "critical_health" -> { health = clampStat(health - ATTENTION_EXPIRY_STAT_PENALTY); happiness = clampStat(happiness - ATTENTION_EXPIRY_STAT_PENALTY) }
                "sick"            -> health    = clampStat(health    - ATTENTION_EXPIRY_STAT_PENALTY)
                // An ignored poop call is a care mistake (counted below); it only makes
                // the pet sick if the poop pile is already over the sickness limit.
                "poop"            -> if (!sick && poops >= MAX_UNCLEANED_POOPS_BEFORE_SICK) { sick = true; events.add("became_sick") }
                "hunger"          -> hunger    = clampStat(hunger    - ATTENTION_EXPIRY_STAT_PENALTY)
                "unhappiness"     -> happiness = clampStat(happiness - ATTENTION_EXPIRY_STAT_PENALTY)
                "misbehaviour"    -> { health  = clampStat(health    - ATTENTION_EXPIRY_STAT_PENALTY); careMistakes += 1; lifetimeCareMistakes += 1 }
                "low_energy"      -> happiness = clampStat(happiness - ATTENTION_EXPIRY_STAT_PENALTY)
                "gift"            -> { happiness = clampStat(happiness - 5); careMistakes += 1; lifetimeCareMistakes += 1 }
                "play", "pat"     -> health    = clampStat(health    - ATTENTION_EXPIRY_STAT_PENALTY)
                "craving"         -> { health  = clampStat(health    - ATTENTION_EXPIRY_STAT_PENALTY); cravingFood = null }
                "break"           -> {}   // just a reminder — no penalty for skipping it
            }
            // General care mistake increment (except misbehaviour and gift which have their own
            // above, and break, which is never a care mistake)
            if (expiredType != "misbehaviour" && expiredType != "gift" && expiredType != "break") {
                careMistakes += 1
                lifetimeCareMistakes += 1
            }
            attentionCallCooldowns[expiredType] = ATTENTION_EXPIRY_COOLDOWN_TICKS
            activeAttentionCall = null
            attentionCallActiveTicks = 0
        }
    }

    // ── Step 2: Decrement all cooldowns (non-idle ticks only) ──────────────────
    // Idle time doesn't count towards a cooldown, so a pet can't save up calls
    // while the user is away and fire them all the moment they return.
    if (!isIdle && !isDeepIdle) {
        for (type in attentionCallCooldowns.keys.toList()) {
            val remaining = (attentionCallCooldowns[type] ?: 0) - 1
            attentionCallCooldowns[type] = max(0, remaining)
        }
    }

    // ── Step 3: Fire new call if none active ────────────────────────────────────
    val currentMood = moodFromStats(hunger, happiness, health, sleeping)

    // An egg has no needs, so it never calls (it can't be fed either).
    if (activeAttentionCall == null && state.stage != "egg") {
        fun cooldownClear(t: String) = (attentionCallCooldowns[t] ?: 0) == 0
        val rd = config.attentionCallRateDivisor
        var cravingPick: String? = null

        // Poop call fires even while sleeping, but not while the user is idle —
        // it could never expire and nobody is there to answer it.
        if (poops >= 1 && !isIdle && !isDeepIdle && cooldownClear("poop") &&
            Random.nextDouble() < logChance(ticksWithUncleanedPoop, POOP_CALL_BASE_CHANCE / rd, POOP_CALL_MAX_CHANCE / rd)) {
            activeAttentionCall = "poop"
            attentionCallActiveTicks = 0
            events.add("attention_call_poop")
        } else if (!sleeping && health <= ATTENTION_HEALTH_THRESHOLD && cooldownClear("critical_health")) {
            activeAttentionCall = "critical_health"
            attentionCallActiveTicks = 0
            events.add("attention_call_critical_health")
        } else if (!sleeping && sick && cooldownClear("sick")) {
            activeAttentionCall = "sick"
            attentionCallActiveTicks = 0
            events.add("attention_call_sick")
        } else if (!sleeping && hunger <= ATTENTION_HUNGER_THRESHOLD && cooldownClear("hunger")) {
            activeAttentionCall = "hunger"
            attentionCallActiveTicks = 0
            events.add("attention_call_hunger")
        } else if (!sleeping && happiness <= ATTENTION_UNHAPPINESS_THRESHOLD && cooldownClear("unhappiness")) {
            activeAttentionCall = "unhappiness"
            attentionCallActiveTicks = 0
            events.add("attention_call_unhappiness")
        } else if (!sleeping && !isIdle && !isDeepIdle && cooldownClear("misbehaviour") &&
            Random.nextDouble() < logChance(ticksSinceLastMisbehaviour, MISBEHAVIOUR_BASE_CHANCE / rd, MISBEHAVIOUR_MAX_CHANCE / rd)) {
            activeAttentionCall = "misbehaviour"
            attentionCallActiveTicks = 0
            ticksSinceLastMisbehaviour = 0
            events.add("attention_call_misbehaviour")
        } else if (!sleeping && energy <= ATTENTION_ENERGY_THRESHOLD && cooldownClear("low_energy")) {
            activeAttentionCall = "low_energy"
            attentionCallActiveTicks = 0
            events.add("attention_call_low_energy")
        // Break reminder — every 30 active minutes, after the real needs but before the whims
        } else if (!sleeping && !isIdle && !isDeepIdle && cooldownClear("break") &&
            ticksSinceLastBreakCall >= BREAK_CALL_INTERVAL_TICKS) {
            activeAttentionCall = "break"
            attentionCallActiveTicks = 0
            events.add("attention_call_break")
        // Whim calls — random, at any stat level, after every need-based call so a
        // real need always wins. Not while idle: nobody is there to answer them.
        } else if (!sleeping && !isIdle && !isDeepIdle && cooldownClear("craving") &&
            Random.nextDouble() < logChance(ticksSinceLastCraving, CRAVING_CALL_BASE_CHANCE / rd, CRAVING_CALL_MAX_CHANCE / rd) &&
            pickCravingFood(state, hunger, sick).also { cravingPick = it } != null) {
            activeAttentionCall = "craving"
            attentionCallActiveTicks = 0
            ticksSinceLastCraving = 0
            cravingFood = cravingPick
            events.add("attention_call_craving_$cravingPick")
        } else if (!sleeping && !isIdle && !isDeepIdle && cooldownClear("play") &&
            energy >= PLAY_ENERGY_COST && !sick &&
            Random.nextDouble() < logChance(ticksSinceLastPlayCall, PLAY_CALL_BASE_CHANCE / rd, PLAY_CALL_MAX_CHANCE / rd)) {
            activeAttentionCall = "play"
            attentionCallActiveTicks = 0
            ticksSinceLastPlayCall = 0
            events.add("attention_call_play")
        } else if (!sleeping && !isIdle && !isDeepIdle && cooldownClear("pat") &&
            energy >= PAT_ENERGY_COST &&
            Random.nextDouble() < logChance(ticksSinceLastPatCall, PAT_CALL_BASE_CHANCE / rd, PAT_CALL_MAX_CHANCE / rd)) {
            activeAttentionCall = "pat"
            attentionCallActiveTicks = 0
            ticksSinceLastPatCall = 0
            events.add("attention_call_pat")
        } else if (!sleeping && !isIdle && !isDeepIdle && cooldownClear("gift") &&
            health > ATTENTION_HEALTH_THRESHOLD &&
            !sick &&
            (currentMood == "happy" || currentMood == "neutral") &&
            Random.nextDouble() < logChance(ticksSinceLastGift, GIFT_BASE_CHANCE / rd, GIFT_MAX_CHANCE / rd)) {
            activeAttentionCall = "gift"
            attentionCallActiveTicks = 0
            ticksSinceLastGift = 0
            events.add("attention_call_gift")
            giftFound = if (state.items.size < MAX_ITEMS) rollGiftItem() else null
            giftFound?.let { events.add("item_found_$it") }
        }
    }

    } // end if (config.attentionCallsEnabled)

    // Idle safety floor — applied last, after every stat-decay and damage block
    // above, so a same-tick damage source can never slip through.
    //  • Health never falls below its value entering this tick while idle
    //    (BUG-S02) — the damage blocks above are already gated, this is the net.
    //  • Always in deep idle, or when sick/in any damage state during regular idle,
    //    hunger/happiness/energy stop decaying at IDLE_STAT_FLOOR. The damage
    //    blocks are skipped while idle, so this keys off inDamageState rather
    //    than damage actually taken. The floor is capped at each stat's value
    //    entering this tick, so a stat already below IDLE_STAT_FLOOR is never
    //    raised back up.
    if (isIdle || isDeepIdle) {
        health = maxOf(health, state.health)
        if (isDeepIdle || inDamageState || tookDamageThisTick) {
            hunger    = maxOf(hunger,    minOf(state.hunger,    IDLE_STAT_FLOOR))
            happiness = maxOf(happiness, minOf(state.happiness, IDLE_STAT_FLOOR))
            energy    = maxOf(energy,    minOf(state.energy,    IDLE_STAT_FLOOR))
        }

        // Drop any damage events pushed earlier this tick so idle logging /
        // notifications don't claim the pet is losing health when it isn't.
        events.removeAll { it in HEALTH_DAMAGE_EVENTS }
    }

    // Dev mode: configurable health floor — prevents death from stat decay or old age
    // when devModeHealthFloor > 0 (default 1). Set floor to 0 to allow death in dev mode.
    if (config.devMode && health <= config.devModeHealthFloor) {
        health = config.devModeHealthFloor
    }

    // Deathless (setting on, or a pet that has ever been deathless — it stays
    // deathless for life): health never drops below 1; the old-age roll still applies.
    if ((config.deathless || isDeathlessPet(state)) && health < 1) {
        health = 1
    }

    // Death check
    if (health <= HEALTH_DEATH_THRESHOLD) {
        alive = false
        events.add("died")
        return withDerivedFields(
            state.copy(
                hunger = hunger, happiness = happiness, energy = energy,
                health = health, weight = weight, poops = poops,
                ticksSinceLastPoop = ticksSinceLastPoop,
                nextPoopIntervalTicks = nextPoopIntervalTicks,
                hungerZeroTicks = hungerZeroTicks, sick = sick,
                alive = alive, diedAt = System.currentTimeMillis(), ticksAlive = ticksAlive,
                sleeping = sleeping, ageDays = ageDays, dayTimer = dayTimer,
                events = events,
                activeAttentionCall      = activeAttentionCall,
                attentionCallActiveTicks = attentionCallActiveTicks,
                attentionCallCooldowns   = attentionCallCooldowns,
                careMistakes             = careMistakes,
                lifetimeCareMistakes     = lifetimeCareMistakes,
                ticksWithUncleanedPoop   = ticksWithUncleanedPoop,
                poopOverLimitTicks       = poopOverLimitTicks,
                ticksSinceLastMisbehaviour = ticksSinceLastMisbehaviour,
                ticksSinceLastGift       = ticksSinceLastGift,
                ticksSinceLastPlayCall   = ticksSinceLastPlayCall,
                ticksSinceLastPatCall    = ticksSinceLastPatCall,
                ticksSinceLastCraving    = ticksSinceLastCraving,
                ticksSinceLastBreakCall  = ticksSinceLastBreakCall,
                cravingFood              = cravingFood,
            )
        )
    }

    // Care-score accumulation
    val careScoreHungerSum    = state.careScoreHungerSum    + hunger
    val careScoreHappinessSum = state.careScoreHappinessSum + happiness
    val careScoreHealthSum    = state.careScoreHealthSum    + health
    val careScoreTicks        = state.careScoreTicks        + 1

    val afterDecay = state.copy(
        hunger = hunger, happiness = happiness, energy = energy,
        health = health, weight = weight, poops = poops,
        ticksSinceLastPoop = ticksSinceLastPoop,
        nextPoopIntervalTicks = nextPoopIntervalTicks,
        hungerZeroTicks = hungerZeroTicks, sick = sick,
        wasSickToday = state.wasSickToday || state.sick || sick,
        alive = alive, ticksAlive = ticksAlive,
        sleeping = sleeping, ageDays = ageDays, dayTimer = dayTimer,
        careScoreHungerSum = careScoreHungerSum,
        careScoreHappinessSum = careScoreHappinessSum,
        careScoreHealthSum = careScoreHealthSum,
        careScoreTicks = careScoreTicks,
        events = events,
        mealsGivenThisCycle = if (events.contains("auto_woke_up")) 0 else state.mealsGivenThisCycle,
        snacksGivenThisCycle = if (events.contains("auto_woke_up")) 0 else state.snacksGivenThisCycle,
        wasIdle = isIdle,
        wasDeepIdle = isDeepIdle,
        activeAttentionCall      = activeAttentionCall,
        attentionCallActiveTicks = attentionCallActiveTicks,
        attentionCallCooldowns   = attentionCallCooldowns,
        careMistakes             = careMistakes,
        lifetimeCareMistakes     = lifetimeCareMistakes,
        ticksWithUncleanedPoop   = ticksWithUncleanedPoop,
        poopOverLimitTicks       = poopOverLimitTicks,
        ticksSinceLastMisbehaviour = ticksSinceLastMisbehaviour,
        ticksSinceLastGift       = ticksSinceLastGift,
        ticksSinceLastPlayCall   = ticksSinceLastPlayCall,
        ticksSinceLastPatCall    = ticksSinceLastPatCall,
        ticksSinceLastCraving    = ticksSinceLastCraving,
        ticksSinceLastBreakCall  = ticksSinceLastBreakCall,
        cravingFood              = cravingFood,
        items                    = giftFound?.let { withItem(state.items, it) } ?: state.items,
    )

    // Stage progression + old-age death/sickness rolls (once per day boundary for seniors).
    // Evolution only fires on active (non-idle) ticks so the user is present to witness it;
    // dayTimer keeps accumulating while idle (see aging above), so once the threshold is
    // reached while idle the promotion is simply deferred — not lost — to the next active tick.
    val afterStage = if (isIdle) withDerivedFields(afterDecay) else checkStageProgression(afterDecay)
    // Skipped while idle so a senior can never die of old age while the user is away.
    // The death roll only fires if the pet was sick during the day just ended
    // (wasSickToday). Every boundary, rolled or not, starts the new day's flag
    // from the current sick state, so an illness still running carries over.
    if (afterDecay.ageDays <= state.ageDays) return afterStage
    if (isIdle || isDeepIdle) return afterStage.copy(wasSickToday = afterStage.sick)
    val afterDeath = rollOldAgeDeath(afterStage)
    if (!afterDeath.alive) return afterDeath
    val afterSick = rollOldAgeSickness(afterDeath)
    return afterSick.copy(wasSickToday = afterSick.sick)
}

// ---------------------------------------------------------------------------
// Stage progression
// ---------------------------------------------------------------------------

private fun checkStageProgression(state: PetState): PetState {
    val baseThreshold = EVOLUTION_DAY_THRESHOLDS[state.stage] ?: return withDerivedFields(state)
    val excessMistakes = max(0.0, state.careMistakes - CARE_MISTAKE_DELAY_THRESHOLD)
    val rawDelay = excessMistakes * CARE_MISTAKE_DAYS_PER_EXCESS
    val effectiveThreshold = baseThreshold + min(rawDelay, CARE_MISTAKE_DELAY_MAX_DAYS)
    if (state.dayTimer < effectiveThreshold) return withDerivedFields(state)
    val nextStage = NEXT_STAGE_MAP[state.stage] ?: return withDerivedFields(state)
    // A held evolution waits for the day boundary it was pushed to.
    val held = state.evolutionHeldUntilDay
    if (held != null && state.dayTimer < held) return withDerivedFields(state)
    // Sick or a stat at 0: no evolving today. Try again at the next day boundary.
    if (evolutionBlocked(state)) {
        return withDerivedFields(state.copy(
            evolutionHeldUntilDay = floor(state.dayTimer) + 1.0,
            events = state.events + "evolution_held",
        ))
    }
    return evolveTo(state, nextStage)
}

/**
 * True when a pet that has reached its evolution threshold must not evolve
 * yet: it is sick, or hunger, happiness, energy or health is at 0. The egg
 * has no needs, so it always hatches on time. Mirrors evolutionBlocked in
 * packages/core/src/gameEngine.ts.
 */
fun evolutionBlocked(state: PetState): Boolean {
    if (state.stage == "egg") return false
    return state.sick ||
        state.hunger == STAT_MIN || state.happiness == STAT_MIN ||
        state.energy == STAT_MIN || state.health == STAT_MIN
}

private fun evolveTo(state: PetState, nextStage: String): PetState {
    val careScore = computeCareScore(state)
    val character = if (nextStage != "egg")
        characterForStage(state.petType, nextStage, careScore, state.careMistakes, state.lifetimeCareMistakes)
    else state.character

    return withDerivedFields(
        state.copy(
            stage              = nextStage,
            character          = character,
            ticksAlive         = 0,
            careScoreHungerSum    = 0L,
            careScoreHappinessSum = 0L,
            careScoreHealthSum    = 0L,
            careScoreTicks        = 0L,
            careMistakes          = 0.0,
            evolutionHeldUntilDay = null,
            // lifetimeCareMistakes intentionally preserved
            events             = state.events + "evolved_to_$nextStage",
        )
    )
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

fun feedMeal(state: PetState, mealsGivenThisCycle: Int = state.mealsGivenThisCycle, feedMealMaxPerCycle: Int? = null, feedHungerMult: Double? = null, feedMealWeightGain: Int? = null): PetState {
    val cap = feedMealMaxPerCycle ?: if (state.spriteType == "stu") 10 else FEED_MEAL_MAX_PER_CYCLE
    val mealsUsed = max(state.mealsGivenThisCycle, mealsGivenThisCycle)
    val baseHungerBoost = if (state.spriteType == "stu") STU_MEAL_HUNGER_BOOST else FEED_MEAL_HUNGER_BOOST
    val hungerBoost = (baseHungerBoost * (feedHungerMult ?: 1.0)).roundToInt()
    if (state.stage == "egg")
        return withDerivedFields(state.copy(events = listOf("meal_refused_egg")))
    if (state.sick)
        return withDerivedFields(state.copy(events = listOf("meal_refused_sick")))
    if (mealsUsed >= cap)
        return withDerivedFields(state.copy(events = listOf("meal_refused")))
    val newWeight = clampWeight(state.weight + (feedMealWeightGain ?: if (state.spriteType == "stu") 4 else FEED_MEAL_WEIGHT_GAIN))
    val events = mutableListOf("fed_meal")
    checkWeightTierEvents(state.weight, newWeight, events)

    // Answers hunger, a meal craving, or critical_health — whichever is active.
    val pick = answerAttentionCall(state, "hunger")
        ?: answerCraving(state, "meal")
        ?: answerAttentionCall(state, "critical_health")
    if (pick != null) events.add("attention_call_answered_${state.activeAttentionCall}")

    return withDerivedFields(
        state.copy(
            hunger            = clampStat(state.hunger + hungerBoost),
            weight            = newWeight,
            consecutiveSnacks = 0,
            mealsGivenThisCycle = mealsUsed + 1,
            companion         = careForCompanion(state.companion, COMPANION_MEAL_HUNGER, 0),
            careMistakes      = max(0.0, state.careMistakes - if (pick != null) CARE_MISTAKE_ANSWER_CREDIT else 0.0),
            events            = events,
            activeAttentionCall      = if (pick != null) pick.activeAttentionCall else state.activeAttentionCall,
            attentionCallActiveTicks = pick?.attentionCallActiveTicks ?: state.attentionCallActiveTicks,
            attentionCallCooldowns   = pick?.attentionCallCooldowns   ?: state.attentionCallCooldowns,
            cravingFood              = if (pick != null && state.activeAttentionCall == "craving") null else state.cravingFood,
        )
    ).let { awardXp(it, "care", answeredCall = pick != null) }
}

/**
 * Register a snack being given to the pet (button-press phase).
 *
 * Validates the per-cycle cap, increments snack counters, and answers any
 * active hunger/critical_health attention call.  Does NOT yet apply stat
 * effects — those are deferred until the pet physically reaches the snack on
 * the stage (see [consumeSnack]).
 *
 * Emits `snack_placed` (triggers the floor-item animation in the webview) or
 * `snack_refused` if the cap has been reached.
 */
fun startSnack(state: PetState, feedSnackMaxPerCycle: Int? = null): PetState {
    if (state.stage == "egg")
        return withDerivedFields(state.copy(events = listOf("snack_refused_egg")))
    if (state.sick)
        return withDerivedFields(state.copy(events = listOf("snack_refused_sick")))
    if (state.snacksOnFloor >= maxFloorSnacks(state.spriteType))
        return withDerivedFields(state.copy(events = listOf("snack_refused")))
    val cap = feedSnackMaxPerCycle ?: if (state.spriteType == "stu") 15 else SNACK_MAX_PER_CYCLE
    if (state.snacksGivenThisCycle >= cap)
        return withDerivedFields(state.copy(events = listOf("snack_refused")))

    val snacksGivenThisCycle = state.snacksGivenThisCycle + 1
    val events = mutableListOf("snack_placed")

    val answered = answerAttentionCall(state, "hunger")
        ?: answerCraving(state, "snack")
        ?: answerAttentionCall(state, "critical_health")
    if (answered != null) events.add("attention_call_answered_${state.activeAttentionCall}")

    return withDerivedFields(
        state.copy(
            snacksGivenThisCycle = snacksGivenThisCycle,
            snacksOnFloor        = state.snacksOnFloor + 1,
            careMistakes         = max(0.0, state.careMistakes - if (answered != null) CARE_MISTAKE_ANSWER_CREDIT else 0.0),
            events               = events,
            activeAttentionCall      = if (answered != null) answered.activeAttentionCall else state.activeAttentionCall,
            attentionCallActiveTicks = answered?.attentionCallActiveTicks ?: state.attentionCallActiveTicks,
            attentionCallCooldowns   = answered?.attentionCallCooldowns   ?: state.attentionCallCooldowns,
            cravingFood              = if (answered != null && state.activeAttentionCall == "craving") null else state.cravingFood,
        )
    ).let { if (answered != null) awardXp(it, "call") else it }
}

/**
 * Apply the stat effects of a snack once the pet reaches it on the stage.
 *
 * Called when the webview detects the pet touching the snack floor item.
 * Increments [PetState.consecutiveSnacks] and — if the new count reaches
 * the maximum — triggers sickness. Ignored (no stat effects, no events, so no toast) if
 * [PetState.snacksOnFloor] is already 0 — guards against a stale/duplicate
 * `snack_consumed` report (e.g. a second open project window sharing the
 * same pet independently simulating the same floor item) applying the
 * effect more than once.
 */
fun consumeSnack(state: PetState, feedHungerMult: Double? = null, snackSickThreshold: Int? = null, feedSnackWeightGain: Int? = null): PetState {
    if (state.snacksOnFloor <= 0) {
        return withDerivedFields(state.copy(events = emptyList()))
    }
    val baseHungerBoost = if (state.spriteType == "stu") STU_SNACK_HUNGER_BOOST else FEED_SNACK_HUNGER_BOOST
    val hungerBoost = (baseHungerBoost * (feedHungerMult ?: 1.0)).roundToInt()
    val sickAt = snackSickThreshold ?: MAX_CONSECUTIVE_SNACKS_BEFORE_SICK
    val events = mutableListOf<String>()
    var sick = state.sick
    val consecutiveSnacks = state.consecutiveSnacks + 1
    if (consecutiveSnacks >= sickAt && !sick) {
        sick = true
        events.add("became_sick")
    }
    events.add("fed_snack")
    val newWeight = clampWeight(state.weight + (feedSnackWeightGain ?: if (state.spriteType == "stu") 2 else FEED_SNACK_WEIGHT_GAIN))
    checkWeightTierEvents(state.weight, newWeight, events)

    return withDerivedFields(
        state.copy(
            happiness         = clampStat(state.happiness + FEED_SNACK_HAPPINESS_BOOST),
            hunger            = clampStat(state.hunger    + hungerBoost),
            weight            = newWeight,
            consecutiveSnacks = consecutiveSnacks,
            snacksOnFloor     = max(0, state.snacksOnFloor - 1),
            companion         = careForCompanion(state.companion, COMPANION_SNACK_HUNGER, COMPANION_SNACK_HAPPINESS),
            sick              = sick,
            wasSickToday      = state.wasSickToday || sick,
            events            = events,
        )
    ).let { awardXp(it, "snack") }
}

fun play(state: PetState, playWeightLoss: Int? = null): PetState {
    if (state.sick)
        return withDerivedFields(state.copy(events = listOf("play_refused_sick")))
    if (state.energy < PLAY_ENERGY_COST)
        return withDerivedFields(state.copy(events = listOf("play_refused_no_energy")))
    val newWeight = clampWeight(state.weight - (playWeightLoss ?: PLAY_WEIGHT_LOSS))
    val events = mutableListOf("played")
    checkWeightTierEvents(state.weight, newWeight, events)

    val answered = answerAttentionCall(state, "play") ?: answerAttentionCall(state, "unhappiness")
    if (answered != null) events.add("attention_call_answered_${state.activeAttentionCall}")

    return withDerivedFields(
        state.copy(
            happiness         = clampStat(state.happiness + PLAY_HAPPINESS_BOOST),
            energy            = clampStat(state.energy    - PLAY_ENERGY_COST),
            weight            = newWeight,
            consecutiveSnacks = 0,
            companion         = careForCompanion(state.companion, 0, COMPANION_PLAY_HAPPINESS),
            careMistakes      = max(0.0, state.careMistakes - if (answered != null) CARE_MISTAKE_ANSWER_CREDIT else 0.0),
            events            = events,
            activeAttentionCall      = if (answered != null) answered.activeAttentionCall else state.activeAttentionCall,
            attentionCallActiveTicks = answered?.attentionCallActiveTicks ?: state.attentionCallActiveTicks,
            attentionCallCooldowns   = answered?.attentionCallCooldowns   ?: state.attentionCallCooldowns,
        )
    ).let { awardXp(it, "care", answeredCall = answered != null) }
}

/**
 * Pat the pet — a gentle interaction that gives a modest happiness boost at a
 * lower energy cost than play. No minigame; just a direct stat change.
 */
fun pat(state: PetState): PetState {
    if (state.energy < PAT_ENERGY_COST)
        return withDerivedFields(state.copy(events = listOf("pat_refused_no_energy")))

    val newWeight = clampWeight(state.weight - PAT_WEIGHT_LOSS)
    val answered = answerAttentionCall(state, "pat") ?: answerAttentionCall(state, "unhappiness")
    val events = mutableListOf("patted")
    checkWeightTierEvents(state.weight, newWeight, events)
    if (answered != null) events.add("attention_call_answered_${state.activeAttentionCall}")

    return withDerivedFields(
        state.copy(
            happiness                = clampStat(state.happiness + PAT_HAPPINESS_BOOST),
            energy                   = clampStat(state.energy    - PAT_ENERGY_COST),
            weight                   = newWeight,
            consecutiveSnacks        = 0,
            careMistakes             = max(0.0, state.careMistakes - if (answered != null) CARE_MISTAKE_ANSWER_CREDIT else 0.0),
            events                   = events,
            activeAttentionCall      = if (answered != null) answered.activeAttentionCall else state.activeAttentionCall,
            attentionCallActiveTicks = answered?.attentionCallActiveTicks ?: state.attentionCallActiveTicks,
            attentionCallCooldowns   = answered?.attentionCallCooldowns   ?: state.attentionCallCooldowns,
        )
    ).let { awardXp(it, "care", answeredCall = answered != null, coinOptions = CoinOptions(noActionCoins = true, noCallCoins = true)) }
}

/**
 * Apply the stat cost of viewing the token cost overlay: same energy/happiness
 * change as a pat, but no weight, events, or attention-call side effects — the
 * cost bubble is shown separately, so this must not emit a "patted" event that
 * would race it with a reaction bubble (BUGFIX-140).
 */
fun applyTokenCostView(state: PetState): PetState {
    return withDerivedFields(
        state.copy(
            happiness = clampStat(state.happiness + PAT_HAPPINESS_BOOST),
            energy    = clampStat(state.energy    - PAT_ENERGY_COST),
            events    = emptyList(),
        )
    )
}

/**
 * Return the happiness delta for a mini-game outcome.
 *
 * @param game   "left_right", "higher_lower", "coin_flip", "blackjack", "fetch", "tug_of_war", "boxing", "laser", "guess", or "memory"
 * @param result "win" or "lose" ("push" too for blackjack)
 * @return An integer delta applied on top of the play baseline (+15); net totals: LR win 20–30, LR lose 10, HL win 25–35, HL lose 10, coin_flip win 15, coin_flip lose 5.
 */
fun happinessDeltaForMinigame(game: String, result: String): Int {
    val game = minigameStatsKey(game)
    if (game == "left_right") {
        if (result == "win") return Random.nextInt(MINIGAME_LR_WIN_MIN, MINIGAME_LR_WIN_MAX + 1) // +5–+15
        return MINIGAME_LR_LOSE_DELTA // −5
    }
    if (game == "higher_lower") {
        if (result == "win") return Random.nextInt(MINIGAME_HL_WIN_MIN, MINIGAME_HL_WIN_MAX + 1) // +10–+20
        return MINIGAME_HL_LOSE_DELTA // −5
    }
    if (game == "coin_flip") return if (result == "win") MINIGAME_COIN_FLIP_WIN else MINIGAME_COIN_FLIP_LOSE // 0 win, −10 lose
    if (game == "blackjack") return when (result) {
        "win"  -> MINIGAME_BLACKJACK_WIN   // +10
        "push" -> MINIGAME_BLACKJACK_PUSH  // 0
        else   -> MINIGAME_BLACKJACK_LOSE  // −10
    }
    if (game == "boss_battle") return if (result == "win") MINIGAME_BOSS_BATTLE_WIN else MINIGAME_BOSS_BATTLE_LOSE // +10 win, −5 lose
    if (game == "memory" && result == "win") return MINIGAME_MEMORY_WIN_HAPPINESS_BOOST
    if (result == "win") return MINIGAME_WIN_HAPPINESS_BOOST
    return MINIGAME_LOSE_HAPPINESS_BOOST
}

/**
 * The game whose stats a mini-game uses. The dog's Fetch replaces Coin Flip and
 * its Tug-of-War replaces Left / Right, as do the kangaroos' Boxing and the cat's
 * Laser Pointer, so they share those games' rewards.
 */
fun minigameStatsKey(game: String): String = when (game) {
    "fetch"      -> "coin_flip"
    "tug_of_war" -> "left_right"
    "boxing"     -> "left_right"
    "laser"      -> "left_right"
    else         -> game
}

fun applyMinigameResult(state: PetState, game: String, result: String, bossAccess: String = "queue"): PetState {
    // Hosts call this straight after play(): carry over any attention call that
    // play() answered, otherwise its answered event (and notification / log line) is lost.
    val answered = state.events.filter { it.startsWith("attention_call_answered_") }
    // bossAccess "always" with nothing queued fights a stand-in boss that is never stored.
    val pending = if (game == "boss_battle" && bossAccess == "always" && state.pendingBosses.isEmpty())
        listOf(bossIdForLevel(state.petLevel)) else state.pendingBosses
    if (game == "boss_battle" && (bossAccess == "off" || pending.isEmpty())) {
        // No boss unlocked: ignore the result so the webview can't farm boss XP.
        return withDerivedFields(state.copy(events = answered + "boss_battle_no_boss"))
    }
    val delta = happinessDeltaForMinigame(game, result)
    // All normal games lose 5 in play(); only Stu keeps the vigorous-game bonus.
    val statsGame = minigameStatsKey(game)
    val weightBonus = if (state.spriteType == "stu" && (statsGame == "left_right" || statsGame == "higher_lower")) PLAY_WEIGHT_LOSS_BONUS else 0
    val newWeight = clampWeight(state.weight - weightBonus)
    val events = answered.toMutableList()
    events.add("minigame_${game}_${result}")
    if (weightBonus > 0) checkWeightTierEvents(state.weight, newWeight, events)
    val won = result == "win"
    return withDerivedFields(
        state.copy(
            happiness = clampStat(state.happiness + delta),
            weight    = newWeight,
            events    = events,
            pendingBosses = if (game == "boss_battle" && won) state.pendingBosses.drop(1) else state.pendingBosses,
        )
    ).let {
        when {
            won -> if (game == "boss_battle") awardXp(it, "boss_battle")
                   else awardXp(it, "minigame", coinOptions = CoinOptions(minigame = game))
            result == "lose" -> it.copy(trainer = earnScoopCoins(it.trainer, listOf("minigame_loss"), localDayKey(System.currentTimeMillis())))
            else -> it
        }
    }
        .let { s ->
            // Every MINIGAME_WINS_PER_ITEM wins finds an item, cycling through the catalogue
            val found = if (won && s.items.size < MAX_ITEMS) minigameItemFor(s.trainer.counters["minigameWins"] ?: 0) else null
            if (found == null) s else s.copy(
                items = withItem(s.items, found),
                events = s.events + "item_found_$found",
                recentEventLog = (s.recentEventLog + "item_found_$found").takeLast(RECENT_EVENT_LOG_MAX),
            )
        }
}

fun sleep(state: PetState): PetState {
    if (state.sleeping) return withDerivedFields(state.copy(events = listOf("already_sleeping")))
    if (state.energy >= SLEEP_ENERGY_THRESHOLD)
        return withDerivedFields(state.copy(events = listOf("sleep_refused_high_energy")))
    val answered = answerAttentionCall(state, "low_energy")
    val events = mutableListOf("fell_asleep")
    if (answered != null) events.add("attention_call_answered_low_energy")
    return withDerivedFields(
        state.copy(
            sleeping = true,
            consecutiveSnacks = 0,
            careMistakes = max(0.0, state.careMistakes - if (answered != null) CARE_MISTAKE_ANSWER_CREDIT else 0.0),
            events   = events,
            activeAttentionCall      = if (answered != null) answered.activeAttentionCall else state.activeAttentionCall,
            attentionCallActiveTicks = answered?.attentionCallActiveTicks ?: state.attentionCallActiveTicks,
            attentionCallCooldowns   = answered?.attentionCallCooldowns   ?: state.attentionCallCooldowns,
        )
    ).let { if (answered != null) awardXp(it, "call", coinOptions = CoinOptions(noCallCoins = true)) else it }
}

/**
 * One tick of a break nap: every stat, counter and attention-call timer is frozen
 * except energy, which regenerates at the sleeping rate (no auto-wake at full energy).
 * The pet keeps aging at the sleeping rate — even while the user is idle, since they
 * are away on their break. Wakes the pet when the timer runs out.
 */
private fun tickBreakNap(state: PetState, isIdle: Boolean, isDeepIdle: Boolean, config: GameConfig,
                         modifiers: PetTypeModifiers): PetState {
    val events = mutableListOf<String>()
    val ticksAlive = state.ticksAlive + 1
    val devAgingMult = if (config.devMode) config.devModeAgingMultiplier else 1.0
    val ageIncrement = if (ticksAlive % AGING_TICK_INTERVAL == 0)
        (1.0 / TICKS_PER_GAME_DAY_SLEEPING) * modifiers.agingMultiplier * devAgingMult
    else 0.0
    val dayTimer = state.dayTimer + ageIncrement
    val careMistakes = if (floor(dayTimer / CARE_MISTAKE_FORGIVENESS_DAYS) >
                           floor(state.dayTimer / CARE_MISTAKE_FORGIVENESS_DAYS))
        max(0.0, state.careMistakes - 1.0) else state.careMistakes
    val energy = clampStat(state.energy + ceil(ENERGY_REGEN_PER_TICK_SLEEPING * modifiers.energyRegenMultiplier).toInt())
    val breakNapTicksRemaining = max(0, state.breakNapTicksRemaining - 1)
    val napOver = breakNapTicksRemaining == 0
    if (napOver) events.add("break_nap_over")
    return withDerivedFields(
        state.copy(
            ticksAlive             = ticksAlive,
            dayTimer               = dayTimer,
            ageDays                = dayTimer.toInt(),
            careMistakes           = careMistakes,
            energy                 = energy,
            breakNapTicksRemaining = breakNapTicksRemaining,
            sleeping               = if (napOver) false else state.sleeping,
            wasIdle                = isIdle,
            wasDeepIdle            = isDeepIdle,
            events                 = events,
        )
    )
}

fun wake(state: PetState): PetState {
    if (!state.sleeping) return withDerivedFields(state.copy(events = listOf("already_awake")))
    // A break nap can't be cut short — the pet wakes on its own after BREAK_NAP_TICKS.
    if (state.breakNapTicksRemaining > 0)
        return withDerivedFields(state.copy(events = listOf("break_nap_no_wake")))
    return withDerivedFields(
        state.copy(
            sleeping             = false,
            events               = listOf("woke_up"),
        )
    )
}

fun clean(state: PetState): PetState {
    if (state.poops == 0) return withDerivedFields(state.copy(events = listOf("already_clean")))
    val answered = answerAttentionCall(state, "poop")
    val events = mutableListOf("cleaned")
    if (answered != null) events.add("attention_call_answered_poop")
    return withDerivedFields(
        state.copy(
            poops                = 0,
            ticksSinceLastPoop   = 0,
            ticksWithUncleanedPoop = 0,
            poopOverLimitTicks   = 0,
            careMistakes         = max(0.0, state.careMistakes - if (answered != null) CARE_MISTAKE_ANSWER_CREDIT else 0.0),
            events               = events,
            activeAttentionCall      = if (answered != null) answered.activeAttentionCall else state.activeAttentionCall,
            attentionCallActiveTicks = answered?.attentionCallActiveTicks ?: state.attentionCallActiveTicks,
            attentionCallCooldowns   = answered?.attentionCallCooldowns   ?: state.attentionCallCooldowns,
        )
    ).let { awardXp(it, "clean", answeredCall = answered != null) }
}

fun giveMedicine(state: PetState): PetState {
    if (!state.sick) return withDerivedFields(state.copy(events = listOf("medicine_not_needed")))
    val doses  = state.medicineDosesGiven + 1
    val events = mutableListOf("medicine_given")
    val answered = answerAttentionCall(state, "sick")
    if (answered != null) events.add("attention_call_answered_sick")

    return if (doses >= MEDICINE_DOSES_TO_CURE) {
        events.add("cured")
        withDerivedFields(
            state.copy(
                sick = false, wasSickToday = true, medicineDosesGiven = 0, consecutiveSnacks = 0,
                careMistakes = max(0.0, state.careMistakes - if (answered != null) CARE_MISTAKE_ANSWER_CREDIT else 0.0),
                events = events,
                activeAttentionCall      = if (answered != null) answered.activeAttentionCall else state.activeAttentionCall,
                attentionCallActiveTicks = answered?.attentionCallActiveTicks ?: state.attentionCallActiveTicks,
                attentionCallCooldowns   = answered?.attentionCallCooldowns   ?: state.attentionCallCooldowns,
            )
        ).let { awardXp(it, "cure", answeredCall = answered != null) }
    } else {
        withDerivedFields(
            state.copy(
                medicineDosesGiven = doses,
                careMistakes = max(0.0, state.careMistakes - if (answered != null) CARE_MISTAKE_ANSWER_CREDIT else 0.0),
                events = events,
                activeAttentionCall      = if (answered != null) answered.activeAttentionCall else state.activeAttentionCall,
                attentionCallActiveTicks = answered?.attentionCallActiveTicks ?: state.attentionCallActiveTicks,
                attentionCallCooldowns   = answered?.attentionCallCooldowns   ?: state.attentionCallCooldowns,
            )
        ).let { awardXp(it, "care", answeredCall = answered != null) }
    }
}

fun scold(state: PetState): PetState {
    val answered = answerAttentionCall(state, "misbehaviour")
    val events = mutableListOf("scolded")
    if (answered != null) events.add("attention_call_answered_misbehaviour")
    return withDerivedFields(
        state.copy(
            discipline = clampStat(state.discipline + DISCIPLINE_BOOST_PER_ACTION),
            careMistakes = max(0.0, state.careMistakes - if (answered != null) CARE_MISTAKE_ANSWER_CREDIT else 0.0),
            events     = events,
            activeAttentionCall      = if (answered != null) answered.activeAttentionCall else state.activeAttentionCall,
            attentionCallActiveTicks = answered?.attentionCallActiveTicks ?: state.attentionCallActiveTicks,
            attentionCallCooldowns   = answered?.attentionCallCooldowns   ?: state.attentionCallCooldowns,
        )
    // Scold / praise cost nothing, so they only earn XP when they answer a call.
    ).let { if (answered != null) awardXp(it, "care", answeredCall = true) else it }
}

/**
 * Praise the pet. Answers a gift call (+GIFT_PRAISE_HAPPINESS_BOOST), a break call
 * (+BREAK_PRAISE_HAPPINESS_BOOST, and the pet takes a BREAK_NAP_TICKS (5-minute) nap
 * while you rest: stats frozen except energy, aging continues, can't be woken early), or an
 * unhappiness call, in that order. breakWeightGain is added to weight when a break
 * call is answered (the dog's big bone). Refused while sick ("praise_refused_sick").
 */
fun praise(state: PetState, breakWeightGain: Int = 0): PetState {
    // Successful praise always resets the snack streak, never food allowances.
    if (state.sick) {
        return withDerivedFields(state.copy(events = listOf("praise_refused_sick")))
    }
    val answeredGift        = answerAttentionCall(state, "gift")
    val answeredBreak       = if (answeredGift == null) answerAttentionCall(state, "break") else null
    val answeredUnhappiness = if (answeredGift == null && answeredBreak == null) answerAttentionCall(state, "unhappiness") else null
    val answered            = answeredGift ?: answeredBreak ?: answeredUnhappiness
    val events = mutableListOf("praised")
    if (answeredGift        != null) events.add("attention_call_answered_gift")
    if (answeredBreak       != null) events.add("attention_call_answered_break")
    if (answeredUnhappiness != null) events.add("attention_call_answered_unhappiness")
    val happinessBonus = when {
        answeredGift  != null -> GIFT_PRAISE_HAPPINESS_BOOST
        answeredBreak != null -> BREAK_PRAISE_HAPPINESS_BOOST
        else                  -> 0
    }
    // Answering a break call sends the pet for a timed nap while you take your break
    val goesToSleep = answeredBreak != null && !state.sleeping
    if (goesToSleep) events.add("fell_asleep")
    if (answeredBreak != null) events.add("break_nap_started")
    return withDerivedFields(
        state.copy(
            sleeping    = state.sleeping || goesToSleep,
            breakNapTicksRemaining = if (answeredBreak != null) BREAK_NAP_TICKS else state.breakNapTicksRemaining,
            ticksSinceLastBreakCall = if (answeredBreak != null) 0 else state.ticksSinceLastBreakCall,
            consecutiveSnacks = 0,
            weight      = if (answeredBreak != null) clampWeight(state.weight + breakWeightGain) else state.weight,
            discipline  = clampStat(state.discipline + DISCIPLINE_BOOST_PER_ACTION),
            happiness   = clampStat(state.happiness  + happinessBonus),
            careMistakes = max(0.0, state.careMistakes - if (answered != null) CARE_MISTAKE_ANSWER_CREDIT else 0.0),
            events      = events,
            activeAttentionCall      = if (answered != null) answered.activeAttentionCall else state.activeAttentionCall,
            attentionCallActiveTicks = answered?.attentionCallActiveTicks ?: state.attentionCallActiveTicks,
            attentionCallCooldowns   = answered?.attentionCallCooldowns   ?: state.attentionCallCooldowns,
        )
    ).let { if (answered != null) awardXp(it, "care", answeredCall = true) else it }
}

fun applyCodeActivity(state: PetState): PetState {
    if (state.paused) return state
    return withDerivedFields(
        state.copy(
            happiness  = clampStat(state.happiness  + CODE_ACTIVITY_HAPPINESS_BOOST),
            discipline = clampStat(state.discipline + CODE_ACTIVITY_DISCIPLINE_BOOST),
            events     = listOf("code_activity_rewarded"),
        )
    ).let { awardXp(it, "code") }
}

/** Freeze all tick-based progression (decay, aging, code activity). */
fun pause(state: PetState): PetState =
    withDerivedFields(state.copy(paused = true, events = listOf("game_paused")))

/** Resume normal tick-based progression after a pause. */
fun resume(state: PetState): PetState =
    withDerivedFields(state.copy(paused = false, events = listOf("game_resumed")))

fun applyCommitActivity(state: PetState): PetState {
    if (state.paused) return state
    return withDerivedFields(
        state.copy(
            happiness  = clampStat(state.happiness  + COMMIT_HAPPINESS_BOOST),
            discipline = clampStat(state.discipline + COMMIT_DISCIPLINE_BOOST),
            events     = listOf("commit_activity_rewarded"),
        )
    ).let { awardXp(it, "commit") }
}

// ---------------------------------------------------------------------------
// Senior promotion
// ---------------------------------------------------------------------------

fun promoteToSenior(state: PetState): PetState {
    require(state.stage == "adult") { "promoteToSenior called on stage '${state.stage}'; expected 'adult'." }
    val character = characterForStage(state.petType, "senior", state.careScore, state.careMistakes, state.lifetimeCareMistakes)
    return withDerivedFields(
        state.copy(
            stage                 = "senior",
            character             = character,
            ticksAlive            = 0,
            careScoreHungerSum    = 0L,
            careScoreHappinessSum = 0L,
            careScoreHealthSum    = 0L,
            careScoreTicks        = 0L,
            careMistakes          = 0.0,
            evolutionHeldUntilDay = null,
            // lifetimeCareMistakes intentionally preserved
            events                = listOf("evolved_to_senior"),
        )
    ).let { awardXp(it, "evolve") }
}

/**
 * Compute the per-day probability of old-age death for a senior pet.
 *
 * riskScore = average of happinessFactor, weightFactor, disciplineFactor  in [0, 1]
 *
 * The chance ramps from onset values at day 365 (ageFactor = 0) to peak at day 1825
 * (ageFactor = 1), then stays at peak:
 *
 *   ageFactor = clamp((ageDays - 365) / (1825 - 365), 0, 1)
 *   minChance = lerp(0.001, 0.05,  ageFactor)
 *   maxChance = lerp(0.010, 0.10,  ageFactor)
 *   chance    = lerp(minChance, maxChance, riskScore)
 *
 * This is the base chance. The old-age sickness roll uses 3× it; the death
 * roll uses 10× it (capped at 1) and only after a day with sickness.
 */
fun computeOldAgeDeathChance(state: PetState): Double {
    val avgHappiness = if (state.careScoreTicks > 0)
        state.careScoreHappinessSum.toDouble() / state.careScoreTicks
    else state.happiness.toDouble()
    val happinessFactor = (100.0 - avgHappiness) / 100.0

    val weightFactor = when {
        state.weight < WEIGHT_HAPPINESS_LOW_THRESHOLD ->
            (WEIGHT_HAPPINESS_LOW_THRESHOLD - state.weight).toDouble() /
            (WEIGHT_HAPPINESS_LOW_THRESHOLD - WEIGHT_MIN).toDouble()
        state.weight > WEIGHT_HAPPINESS_HIGH_THRESHOLD ->
            (state.weight - WEIGHT_HAPPINESS_HIGH_THRESHOLD).toDouble() /
            (WEIGHT_MAX - WEIGHT_HAPPINESS_HIGH_THRESHOLD).toDouble()
        else -> 0.0
    }

    val disciplineFactor = (100.0 - state.discipline) / 100.0

    // Lifetime care mistakes factor — saturates at CARE_MISTAKE_OLD_AGE_SATURATE
    val mistakesFactor = min(1.0, state.lifetimeCareMistakes.toDouble() / CARE_MISTAKE_OLD_AGE_SATURATE)

    val riskScore = (happinessFactor + weightFactor + disciplineFactor + mistakesFactor) / 4.0

    val ageFactor = minOf(1.0, maxOf(0.0,
        (state.ageDays - SENIOR_NATURAL_DEATH_AGE_DAYS).toDouble() /
        (OLD_AGE_DEATH_PEAK_AGE_DAYS - SENIOR_NATURAL_DEATH_AGE_DAYS).toDouble()
    ))

    val baseWorstCare = OLD_AGE_DEATH_BASE_CHANCE_PER_DAY * (1.0 + OLD_AGE_DEATH_RISK_MULTIPLIER)
    val minChance = OLD_AGE_DEATH_BASE_CHANCE_PER_DAY +
        ageFactor * (OLD_AGE_DEATH_PEAK_BEST_CARE_CHANCE - OLD_AGE_DEATH_BASE_CHANCE_PER_DAY)
    val maxChance = baseWorstCare +
        ageFactor * (OLD_AGE_DEATH_PEAK_WORST_CARE_CHANCE - baseWorstCare)

    return minChance + riskScore * (maxChance - minChance)
}

/**
 * Roll for natural old-age death once per game-day boundary for a senior pet.
 * Returns state with alive=false and event "died_of_old_age" if the roll hits.
 */
fun rollOldAgeDeath(state: PetState, random: Double = Math.random()): PetState {
    if (state.stage != "senior") return state
    if (state.ageDays < SENIOR_NATURAL_DEATH_AGE_DAYS) return state
    // Only after a day in which the pet was sick at some point.
    if (!state.wasSickToday) return state
    val chance = minOf(1.0, OLD_AGE_SICK_DAY_DEATH_MULTIPLIER * computeOldAgeDeathChance(state))
    if (random >= chance) return state
    return withDerivedFields(state.copy(alive = false, diedAt = System.currentTimeMillis(), events = listOf("died_of_old_age")))
}

/**
 * Roll for a random age-related illness once per game-day boundary for a senior pet.
 * Returns state with sick=true and event "became_sick_old_age" if the roll hits.
 * No-op if the pet is already sick.
 */
fun rollOldAgeSickness(state: PetState): PetState {
    if (state.stage != "senior") return state
    if (state.ageDays < SENIOR_NATURAL_DEATH_AGE_DAYS) return state
    if (state.sick) return state
    val chance = OLD_AGE_SICK_CHANCE_MULTIPLIER * computeOldAgeDeathChance(state)
    if (Math.random() >= chance) return state
    return withDerivedFields(state.copy(sick = true, events = state.events + "became_sick_old_age"))
}

// ---------------------------------------------------------------------------
// Offline decay
// ---------------------------------------------------------------------------

fun applyOfflineDecay(state: PetState, elapsedSeconds: Int): PetState =
    keepEggFull(offlineDecayStep(state, elapsedSeconds))

private fun offlineDecayStep(state: PetState, elapsedSeconds: Int): PetState {
    if (elapsedSeconds <= 0 || !state.alive || state.paused) return state
    val modifiers = PET_TYPE_MODIFIERS[state.petType] ?: PET_TYPE_MODIFIERS["codeling"]!!
    // A break nap in progress keeps stats frozen for its remaining time; only
    // the time after the nap ends counts towards decay, and the pet wakes if
    // the nap ran out while the IDE was closed.
    val napTicksUsed = min(state.breakNapTicksRemaining, elapsedSeconds / TICK_INTERVAL_SECONDS)
    val breakNapTicksRemaining = state.breakNapTicksRemaining - napTicksUsed
    val napEnded = state.breakNapTicksRemaining > 0 && breakNapTicksRemaining == 0
    val elapsedTicks = max(0.0, elapsedSeconds.toDouble() / TICK_INTERVAL_SECONDS - napTicksUsed)
    // Tool-driven hosts have no continuous ticker; elapsed normal sleep can finish.
    val normalSleep = state.sleeping && state.breakNapTicksRemaining == 0
    val energy = if (normalSleep) clampStat(state.energy + (elapsedSeconds / TICK_INTERVAL_SECONDS) *
        ceil(ENERGY_REGEN_PER_TICK_SLEEPING * modifiers.energyRegenMultiplier).toInt()) else state.energy
    val fullSleep = normalSleep && energy >= STAT_MAX

    val hungerDecayTotal    = ceil(elapsedTicks * HUNGER_DECAY_PER_TICK    * modifiers.hungerDecayMultiplier).toInt()
    val happinessDecayTotal = ceil(elapsedTicks * HAPPINESS_DECAY_PER_TICK * modifiers.happinessDecayMultiplier).toInt()

    val maxHungerLoss    = (state.hunger    * OFFLINE_DECAY_MAX_FRACTION).toInt()
    val maxHappinessLoss = (state.happiness * OFFLINE_DECAY_MAX_FRACTION).toInt()

    return withDerivedFields(
        state.copy(
            hunger    = clampStat(state.hunger    - min(hungerDecayTotal,    maxHungerLoss)),
            happiness = clampStat(state.happiness - min(happinessDecayTotal, maxHappinessLoss)),
            dayTimer  = state.dayTimer,
            ageDays   = state.ageDays,
            breakNapTicksRemaining = breakNapTicksRemaining,
            energy    = energy,
            sleeping  = if (napEnded || fullSleep) false else state.sleeping,
            mealsGivenThisCycle = if (fullSleep) 0 else state.mealsGivenThisCycle,
            snacksGivenThisCycle = if (fullSleep) 0 else state.snacksGivenThisCycle,
            events    = if (fullSleep) listOf("auto_woke_up") else emptyList(),
        )
    )
}

// ---------------------------------------------------------------------------
// Social — CPU friends, gifts, marriage, heir egg, matchmaker (v2.36.0)
// Mirrors the Social section of packages/core/src/gameEngine.ts.
// ---------------------------------------------------------------------------

/** The friendship level name for a friendship score. */
fun friendshipLevel(friendship: Int): String {
    var name = FRIENDSHIP_LEVELS[0].name
    for (lvl in FRIENDSHIP_LEVELS) {
        if (friendship >= lvl.min) name = lvl.name
    }
    return name
}

/** A random CPU pet, never sharing a name with the ones in [avoid]. */
fun randomFriendIdentity(avoid: List<String> = emptyList(), rand: () -> Double = { Random.nextDouble() }): PetIdentity {
    val pool = FRIEND_NAMES.filter { it !in avoid }
    val names = if (pool.isNotEmpty()) pool else FRIEND_NAMES
    return PetIdentity(
        name = names[floor(rand() * names.size).toInt()],
        spriteType = ROTATION_ANIMALS[floor(rand() * ROTATION_ANIMALS.size).toInt()],
        petType = FRIEND_PET_TYPES[floor(rand() * FRIEND_PET_TYPES.size).toInt()],
    )
}

/** Add friendship (clamped to 0–100), adding "best_friends" when it first crosses BEST_FRIEND_FRIENDSHIP. */
private fun withFriendship(friend: FriendPet, delta: Int, events: MutableList<String>): FriendPet {
    val friendship = max(0, min(100, friend.friendship + delta))
    if (friend.friendship < BEST_FRIEND_FRIENDSHIP && friendship >= BEST_FRIEND_FRIENDSHIP) {
        events.add("best_friends")
    }
    return friend.copy(friendship = friendship)
}

/**
 * Finish a social change on a state that already has its derived fields:
 * recompute mood and sprite, and append the new events to [original]'s
 * `events` and event log (like awardXp). [merged] is [original] with the changes.
 */
private fun withSocialPatch(merged: PetState, original: PetState, events: List<String>): PetState {
    val mood = moodFromStats(merged.hunger, merged.happiness, merged.health, merged.sleeping)
    return merged.copy(
        mood = mood,
        sprite = "${merged.stage}_$mood",
        events = original.events + events,
        recentEventLog = if (events.isNotEmpty()) (original.recentEventLog + events).takeLast(RECENT_EVENT_LOG_MAX)
                         else original.recentEventLog,
    )
}

/** True when the pet could marry: adult or senior, single, no egg waiting and no offer pending. */
private fun canMarry(state: PetState): Boolean =
    (state.stage == "adult" || state.stage == "senior") &&
        state.partner == null && state.heirEgg == null && state.proposal == null

/**
 * The social step of a tick, run after tickCore(): visits start and end,
 * friendship decays, the friend proposes and the matchmaker arrives.
 * Visits and proposals only start on active, awake ticks.
 *
 * @param prev - State entering the tick.
 * @param next - State after tickCore().
 */
/**
 * Visit pacing as (minGapTicks, chancePerTick). In dev mode the friend comes
 * devModeAgingMultiplier times faster so visits can be tested; a visit itself
 * still lasts VISIT_TICKS. Mirrors visitPacing() in gameEngine.ts.
 */
fun visitPacing(config: GameConfig): Pair<Int, Double> {
    val mult = if (config.devMode) maxOf(1.0, config.devModeAgingMultiplier) else 1.0
    return Pair(ceil(VISIT_MIN_GAP_TICKS / mult).toInt(), minOf(1.0, VISIT_CHANCE_PER_TICK * mult))
}

private fun tickSocial(
    prev: PetState, next: PetState, isIdle: Boolean, isDeepIdle: Boolean, config: GameConfig, rand: () -> Double,
): PetState {
    if (!next.alive || next.paused) return next
    if (!config.socialEnabled) {
        return if (next.visit != null) withSocialPatch(next.copy(visit = null), next, listOf("friend_visit_ended")) else next
    }
    val events = mutableListOf<String>()
    val active = !isIdle && !isDeepIdle
    val napping = next.breakNapTicksRemaining > 0
    var friend = next.friend
    var otherFriends = next.otherFriends
    var visit = next.visit
    var proposal = next.proposal
    var items = next.items
    var ticksSinceLastVisit = next.ticksSinceLastVisit
    var proposalCooldownTicks = next.proposalCooldownTicks
    var seniorSinceDay = next.seniorSinceDay

    if (next.stage == "senior" && seniorSinceDay == null) seniorSinceDay = next.dayTimer
    if (active && !napping) {
        ticksSinceLastVisit += 1
        proposalCooldownTicks = max(0, proposalCooldownTicks - 1)
    }
    if (floor(next.dayTimer) > floor(prev.dayTimer)) {
        if (friend != null && visit == null) friend = withFriendship(friend, -FRIENDSHIP_DECAY_PER_DAY, events)
        otherFriends = otherFriends.map { withFriendship(it, -FRIENDSHIP_DECAY_PER_DAY, events) }
        // Friends at 0 friendship who haven't visited for FRIEND_DRIFT_DAYS drift away (never the partner)
        val drifting = { f: FriendPet ->
            f.friendship <= 0 && next.dayTimer - (f.lastVisitDay ?: next.dayTimer) >= FRIEND_DRIFT_DAYS &&
                next.partner?.name != f.name
        }
        if (otherFriends.any(drifting)) {
            otherFriends = otherFriends.filterNot(drifting)
            events.add("friend_drifted_away")
        }
        if (friend != null && visit == null && drifting(friend)) {
            friend = otherFriends.firstOrNull()
            otherFriends = otherFriends.drop(1)
            events.add("friend_drifted_away")
        }
    }

    if (visit != null) {
        val pausedForGame = (visit.gameTicks ?: 0) > 0
        val ticksLeft = if (pausedForGame) visit.ticksLeft else visit.ticksLeft - 1
        if (ticksLeft <= 0 || next.sleeping) {
            visit = null
            events.add("friend_visit_ended")
        } else if (pausedForGame) {
            visit = visit.copy(gameTicks = (visit.gameTicks ?: 0) - 1)
        } else {
            visit = visit.copy(ticksLeft = ticksLeft)
        }
    } else if (active && !napping && !next.sleeping && next.stage != "egg" && next.stage != "baby" &&
               next.activeAttentionCall == null && proposal == null &&
               ticksSinceLastVisit >= visitPacing(config).first && rand() < visitPacing(config).second) {
        val roster = if (friend != null) listOf(friend) + otherFriends else emptyList()
        var f = pickVisitor(roster, rand())
        if (f == null) {
            val avoid = listOf(next.name) + roster.map { it.name } + listOfNotNull(next.partner?.name)
            val id = randomFriendIdentity(avoid, rand)
            f = FriendPet(id.name, id.spriteType, id.petType, friendship = 0, visits = 0)
            events.add("friend_made")
        }
        val visitorName = f.name
        otherFriends = roster.filter { it.name != visitorName }.take(MAX_FRIENDS - 1)
        f = withFriendship(f.copy(visits = f.visits + 1, lastVisitDay = next.dayTimer), FRIENDSHIP_PER_VISIT, events)
        visit = FriendVisit(ticksLeft = VISIT_TICKS, played = false, gifted = false)
        ticksSinceLastVisit = 0
        events.add("friend_visit_started")
        if (rand() < FRIEND_GIFT_CHANCE) {
            val broughtItem = randomItemId(rand)
            f = withFriendship(f, FRIENDSHIP_PER_RECEIVED_GIFT, events)
            visit = visit.copy(broughtItem = broughtItem)
            items = withItem(items, broughtItem)
            events.add("friend_gift_received")
            events.add("friend_gift_item_$broughtItem")
        }
        if (f.friendship >= PARTNER_FRIENDSHIP && proposalCooldownTicks == 0 && canMarry(next)) {
            proposal = Proposal(from = "friend", name = f.name, spriteType = f.spriteType, petType = f.petType)
            events.add("proposal_received")
        }
        friend = f
    }

    if (active && !napping && !next.sleeping && proposal == null && proposalCooldownTicks == 0 &&
        next.stage == "senior" && seniorSinceDay != null &&
        next.dayTimer - seniorSinceDay >= MATCHMAKER_SENIOR_DAYS && canMarry(next)) {
        val match = randomFriendIdentity(listOf(next.name) + listOfNotNull(friend?.name) + otherFriends.map { it.name }, rand)
        proposal = Proposal(from = "matchmaker", name = match.name, spriteType = match.spriteType, petType = match.petType)
        events.add("matchmaker_arrived")
    }

    if (events.isEmpty() && friend == next.friend && otherFriends == next.otherFriends && visit == next.visit && proposal == next.proposal &&
        ticksSinceLastVisit == next.ticksSinceLastVisit && proposalCooldownTicks == next.proposalCooldownTicks &&
        seniorSinceDay == next.seniorSinceDay) {
        return next
    }
    return withSocialPatch(
        next.copy(
            friend = friend, otherFriends = otherFriends, visit = visit, proposal = proposal, items = items,
            ticksSinceLastVisit = ticksSinceLastVisit, proposalCooldownTicks = proposalCooldownTicks,
            seniorSinceDay = seniorSinceDay,
        ),
        next, events,
    )
}

/**
 * Who visits, from the pet's friends (the last visitor first): with a slot
 * free, a NEW_FRIEND_CHANCE share of [r] means someone new (null); the rest
 * picks a friend weighted by friendship + 10. Mirrors pickVisitor() in gameEngine.ts.
 */
fun pickVisitor(roster: List<FriendPet>, r: Double): FriendPet? {
    if (roster.isEmpty()) return null
    val oldShare = if (roster.size < MAX_FRIENDS) 1.0 - NEW_FRIEND_CHANCE else 1.0
    if (r >= oldShare) return null
    val weights = roster.map { it.friendship + 10 }
    var target = (r / oldShare) * weights.sum()
    for (i in roster.indices) {
        target -= weights[i]
        if (target < 0) return roster[i]
    }
    return roster.last()
}

/** Friendship from playing a minigame with the visiting friend, by result. A plain play counts as a draw. */
val FRIENDSHIP_PER_PLAY_RESULT: Map<String, Int> = mapOf("win" to 12, "draw" to FRIENDSHIP_PER_PLAY, "lose" to 6)
/** Most ticks a minigame with the friend holds the visit open (the visit timer is paused meanwhile). */
const val FRIEND_GAME_PAUSE_TICKS: Int = 20

/**
 * The pet starts a minigame with the visiting friend: the visit timer pauses
 * for up to FRIEND_GAME_PAUSE_TICKS. No events; unchanged when there is no
 * visit, it already played, or the pet sleeps. Mirrors startFriendGame() in gameEngine.ts.
 */
fun startFriendGame(state: PetState): PetState {
    val visit = state.visit
    if (!state.alive || visit == null || visit.played || state.sleeping) return state
    return state.copy(visit = visit.copy(gameTicks = FRIEND_GAME_PAUSE_TICKS))
}

/**
 * Play with the visiting friend: friendship and happiness up, a little energy
 * spent. Once per visit. With a minigame [result] ("win", "lose", or "draw" /
 * "push") the friendship gain follows FRIENDSHIP_PER_PLAY_RESULT and a loss
 * gives half the happiness; it also emits `friend_game_<win|draw|lose>`.
 * Refused (event `friend_play_refused`) with no visit, when already played
 * this visit, while asleep, or with too little energy.
 */
fun playWithFriend(state: PetState, result: String? = null): PetState {
    val visit = state.visit
    val friend = state.friend
    if (!state.alive || visit == null || friend == null || visit.played || state.sleeping ||
        state.energy < FRIEND_PLAY_ENERGY_COST) {
        return withDerivedFields(state.copy(events = listOf("friend_play_refused")))
    }
    val outcome = when (result) {
        "win" -> "win"
        "lose" -> "lose"
        "draw", "push" -> "draw"
        else -> null
    }
    val events = mutableListOf("friend_played")
    if (outcome != null) events.add("friend_game_$outcome")
    val newFriend = withFriendship(friend, FRIENDSHIP_PER_PLAY_RESULT.getValue(outcome ?: "draw"), events)
    val joy = if (outcome == "lose") Math.round(FRIEND_PLAY_HAPPINESS / 2.0).toInt() else FRIEND_PLAY_HAPPINESS
    val next = withDerivedFields(state.copy(
        friend = newFriend,
        visit = visit.copy(played = true, gameTicks = null),
        happiness = clampStat(state.happiness + joy),
        energy = clampStat(state.energy - FRIEND_PLAY_ENERGY_COST),
        events = events.toList(),
    ))
    val xp = awardXp(next, "friend_play")
    return if ("best_friends" in events) awardXp(xp, "best_friend") else xp
}

/**
 * Give the visiting friend an item the pet owns: friendship up by
 * FRIENDSHIP_PER_GIFT_KIND for its kind, and the item is gone. Without
 * [itemId] the pet gives its oldest item. Once per visit. Emits
 * `friend_gift_given` and `friend_gift_item_<id>`. Refused (event
 * `friend_gift_refused`) with no visit, when already gifted this visit,
 * while asleep, or when the pet has no such item.
 */
fun giveFriendGift(state: PetState, itemId: String? = null): PetState {
    val visit = state.visit
    val friend = state.friend
    val item = (itemId ?: state.items.firstOrNull())?.let(::itemById)
    if (!state.alive || visit == null || friend == null || visit.gifted || state.sleeping ||
        item == null || item.id !in state.items) {
        return withDerivedFields(state.copy(events = listOf("friend_gift_refused")))
    }
    val events = mutableListOf("friend_gift_given", "friend_gift_item_${item.id}")
    val newFriend = withFriendship(friend, FRIENDSHIP_PER_GIFT_KIND.getValue(item.kind), events)
    val next = withDerivedFields(state.copy(
        friend = newFriend,
        visit = visit.copy(gifted = true),
        items = withoutItem(state.items, item.id),
        events = events.toList(),
    ))
    val xp = awardXp(next, "friend_gift")
    return if ("best_friends" in events) awardXp(xp, "best_friend") else xp
}

/**
 * Say goodbye to the visiting friend: the visit ends early. Emits
 * `friend_waved_goodbye` then `friend_visit_ended`. Refused (event
 * `friend_goodbye_refused`) when no friend is visiting.
 */
fun sayGoodbyeToFriend(state: PetState): PetState {
    if (!state.alive || state.visit == null) {
        return withDerivedFields(state.copy(events = listOf("friend_goodbye_refused")))
    }
    return withDerivedFields(state.copy(visit = null, events = listOf("friend_waved_goodbye", "friend_visit_ended")))
}

fun wearHat(state: PetState, itemId: String): PetState {
    val hat = SHOP_HATS.firstOrNull { it.id == itemId }
    if (!state.alive || state.paused || state.stage == "egg" ||
        (itemId.isNotEmpty() && (hat == null || itemId !in state.trainer.shopOwned))) {
        return withDerivedFields(state.copy(events = listOf("hat_unavailable")))
    }
    return withDerivedFields(state.copy(trainer = state.trainer.copy(wornHat = hat?.id),
        events = listOf(if (hat == null) "hat_removed" else "hat_worn_${hat.id}")))
}

fun buyItem(state: PetState, itemId: String): PetState {
    val item = SHOP_CATALOG.firstOrNull { it.id == itemId }
    val owned = state.trainer.shopOwned
    val event = when {
        !state.alive || state.paused || item == null || itemId in owned || (itemId == "vitamin" && state.sick) -> "shop_unavailable"
        state.trainer.scoopCoins < item.price -> "shop_insufficient_coins"
        (item.kind == "food" || item.kind == "care") && state.items.size >= MAX_ITEMS -> "shop_bag_full"
        else -> null
    }
    if (event != null || item == null) return withDerivedFields(state.copy(events = listOf(event ?: "shop_unavailable")))
    val durable = item.kind == "toy" || item.kind == "decor" || item.kind == "hat"
    val replaced = itemId in state.trainer.brokenItems
    val trainer = state.trainer.copy(scoopCoins = state.trainer.scoopCoins - item.price, shopOwned = if (durable) owned + itemId else owned)
    return withDerivedFields(state.copy(
        items = if (durable) state.items else withItem(state.items, itemId),
        trainer = if (replaced) trainer.copy(brokenItems = trainer.brokenItems - itemId, itemWear = trainer.itemWear - itemId) else trainer,
        events = listOf(if (replaced) "shop_replaced_$itemId" else "shop_bought_$itemId"),
    ))
}

/** Fresh wear for a toy or decoration placed for the first time. */
private fun newItemWear(kind: String, nowMs: Long, rand: () -> Double): ItemWear {
    val days = if (kind == "toy") TOY_LIFE_DAYS else DECOR_LIFE_DAYS
    val span = days.last - days.first
    val daysLeft = days.first + min(span, floor(rand() * (span + 1)).toInt())
    val lifeMs = if (kind == "toy") TOY_LIFE_MS
        else DECOR_LIFE_MS.first + floor(rand() * (DECOR_LIFE_MS.last - DECOR_LIFE_MS.first)).toLong()
    return ItemWear(breakAt = nowMs + lifeMs, daysLeft = daysLeft)
}

/** The trainer with [itemId] broken: off the stage, no longer owned, waiting to be replaced. */
private fun withBrokenItem(trainer: TrainerProgress, itemId: String): TrainerProgress = trainer.copy(
    shopOwned = trainer.shopOwned - itemId,
    placedItems = trainer.placedItems - itemId,
    itemWear = trainer.itemWear - itemId,
    brokenItems = if (itemId in trainer.brokenItems) trainer.brokenItems else trainer.brokenItems + itemId,
)

/**
 * Put an owned toy or decoration on the stage, or take it off again. At most
 * MAX_STAGE_TOYS toys and MAX_DECOR decorations are out at once. Its wear
 * starts the first time it goes out. Mirrors toggleStageItem() in gameEngine.ts.
 */
fun toggleStageItem(
    state: PetState, itemId: String, nowMs: Long = System.currentTimeMillis(),
    rand: () -> Double = { Random.nextDouble() },
): PetState {
    val item = itemById(itemId)
    val t = state.trainer
    if (!state.alive || state.paused || item == null || !isStageItem(item) || itemId !in t.shopOwned) {
        return withDerivedFields(state.copy(events = listOf("item_refused")))
    }
    if (itemId in t.placedItems) {
        return withDerivedFields(state.copy(trainer = t.copy(placedItems = t.placedItems - itemId),
            events = listOf("item_removed_$itemId")))
    }
    val max = if (item.kind == "toy") MAX_STAGE_TOYS else MAX_DECOR
    if (t.placedItems.count { itemById(it)?.kind == item.kind } >= max) {
        return withDerivedFields(state.copy(events = listOf("stage_full_${item.kind}")))
    }
    val wear = t.itemWear[itemId] ?: newItemWear(item.kind, nowMs, rand)
    return withDerivedFields(state.copy(
        trainer = t.copy(placedItems = t.placedItems + itemId, itemWear = t.itemWear + (itemId to wear)),
        happiness = clampStat(state.happiness + if (item.kind == "decor") ITEM_DECOR_HAPPINESS else 0),
        events = listOf("item_placed_$itemId"),
    ))
}

/**
 * Wear on the stage items for one tick, and now and then an awake pet plays
 * with a toy on the stage. Mirrors tickStageItems() in gameEngine.ts.
 */
fun tickStageItems(
    before: PetState, state: PetState, nowMs: Long = System.currentTimeMillis(),
    rand: () -> Double = { Random.nextDouble() },
): PetState {
    if (!state.alive || state.paused || state.trainer.placedItems.isEmpty()) return state
    val daysPassed = if (before.spawnedAt == state.spawnedAt) max(0, state.ageDays - before.ageDays) else 0
    val events = mutableListOf<String>()
    var trainer = state.trainer
    for (id in state.trainer.placedItems) {
        val wear = trainer.itemWear[id] ?: continue
        val daysLeft = wear.daysLeft - daysPassed
        if (daysLeft <= 0 || nowMs >= wear.breakAt) {
            trainer = withBrokenItem(trainer, id)
            events.add("item_broke_$id")
        } else if (daysPassed > 0) {
            trainer = trainer.copy(itemWear = trainer.itemWear + (id to wear.copy(daysLeft = daysLeft)))
        }
    }
    var happiness = state.happiness
    val toys = trainer.placedItems.filter { itemById(it)?.kind == "toy" }
    if (toys.isNotEmpty() && !state.sleeping && !state.sick && state.stage != "egg" &&
        state.breakNapTicksRemaining == 0 && rand() < STAGE_TOY_PLAY_CHANCE) {
        val toy = toys[min(toys.size - 1, floor(rand() * toys.size).toInt())]
        happiness = clampStat(happiness + STAGE_TOY_PLAY_HAPPINESS)
        events.add("toy_played_$toy")
    }
    if (events.isEmpty() && trainer == state.trainer) return state
    return state.copy(trainer = trainer, happiness = happiness, events = state.events + events)
}

/**
 * Move decorations from the old per-pet floor (decor) onto the trainer's
 * stage: each becomes an owned decoration, placed while there is room.
 */
fun migrateFloorDecor(state: PetState): PetState {
    if (state.decor.isEmpty()) return state
    var trainer = state.trainer
    for (id in state.decor) {
        if (itemById(id)?.kind != "decor") continue
        val placedDecor = trainer.placedItems.count { itemById(it)?.kind == "decor" }
        trainer = trainer.copy(
            shopOwned = if (id in trainer.shopOwned) trainer.shopOwned else trainer.shopOwned + id,
            placedItems = if (id in trainer.placedItems || placedDecor >= MAX_DECOR) trainer.placedItems else trainer.placedItems + id,
        )
    }
    return state.copy(decor = emptyList(), trainer = trainer)
}

/**
 * Use an item: food raises hunger and care items heal or energise. An owned
 * toy or decoration goes on the stage or comes off it (toggleStageItem). One
 * from the bag becomes an owned one first, which also replaces a broken one.
 * Emits `item_used_<id>`. Refused (event `item_refused`) when the pet doesn't
 * own it, is asleep or has died. Mirrors useItem() in gameEngine.ts.
 */
fun useItem(
    state: PetState, itemId: String, nowMs: Long = System.currentTimeMillis(),
    rand: () -> Double = { Random.nextDouble() },
): PetState {
    if (SHOP_HATS.any { it.id == itemId }) {
        return wearHat(state, if (state.trainer.wornHat == itemId) "" else itemId)
    }
    val item = itemById(itemId)
    val durable = itemId in state.trainer.shopOwned
    if (!state.alive || state.paused || item == null || (!durable && itemId !in state.items)) {
        return withDerivedFields(state.copy(events = listOf("item_refused")))
    }
    if (isStageItem(item)) {
        if (durable) return toggleStageItem(state, itemId, nowMs, rand)
        val adopted = state.copy(
            items = withoutItem(state.items, itemId),
            trainer = state.trainer.copy(
                shopOwned = state.trainer.shopOwned + itemId,
                brokenItems = state.trainer.brokenItems - itemId,
                itemWear = state.trainer.itemWear - itemId,
            ),
        )
        val placed = toggleStageItem(adopted, itemId, nowMs, rand)
        return if (placed.events.firstOrNull() == "item_placed_$itemId") placed
            else withDerivedFields(adopted.copy(events = listOf("item_kept_$itemId")))
    }
    if (state.sleeping) return withDerivedFields(state.copy(events = listOf("item_refused")))
    if (item.kind == "food" && state.stage == "egg") {
        return withDerivedFields(state.copy(events = listOf("meal_refused_egg")))
    }
    val gameDay = "${state.spawnedAt}:${state.ageDays}"
    if ((itemId == "energy_drink" && state.trainer.shopEnergyUse == gameDay) ||
        (itemId == "vitamin" && state.sick) || (itemId == "quick_cure" && !state.sick)) {
        return withDerivedFields(state.copy(events = listOf("item_refused")))
    }
    val items = withoutItem(state.items, itemId)
    val events = listOf("item_used_$itemId")
    val b = if (itemId in SHOP_CARE_BOOST_ITEMS) withCareBoost(state) else state
    when (itemId) {
        "treat_snack" -> return withDerivedFields(b.copy(items = items, hunger = clampStat(state.hunger + 5),
            happiness = clampStat(state.happiness + 10), events = events))
        "gourmet_meal" -> return withDerivedFields(b.copy(items = items, hunger = clampStat(state.hunger + 25), events = events))
        "vitamin" -> return withDerivedFields(b.copy(items = items, health = clampStat(state.health + 10), events = events))
        "quick_cure" -> {
            val cured = giveMedicine(state.copy(items = items, medicineDosesGiven = MEDICINE_DOSES_TO_CURE - 1))
            return cured.copy(events = events + cured.events)
        }
        "energy_drink" -> return withDerivedFields(state.copy(items = items, energy = clampStat(state.energy + 20),
            trainer = state.trainer.copy(shopEnergyUse = gameDay), events = events))
    }
    return withDerivedFields(state.copy(items = items, hunger = clampStat(state.hunger + ITEM_FOOD_HUNGER), events = events))
}

/**
 * Accept the pending proposal: the pet marries. Emits `married`. Refused
 * (event `proposal_refused`) when there is no offer.
 *
 * Marriage does not lay an heir egg while offspring are being redesigned
 * (backlog); `heirEgg` and `hatchHeir` stay for that redesign and old saves.
 */
@Suppress("UNUSED_PARAMETER")
fun acceptProposal(state: PetState, rand: () -> Double = { Random.nextDouble() }): PetState {
    val p = state.proposal
    if (!state.alive || p == null) {
        return withDerivedFields(state.copy(events = listOf("proposal_refused")))
    }
    val partner = PetIdentity(name = p.name, spriteType = p.spriteType, petType = p.petType)
    return awardXp(withDerivedFields(state.copy(
        partner = partner,
        proposal = null,
        happiness = clampStat(state.happiness + MARRIAGE_HAPPINESS),
        events = listOf("married"),
    )), "marriage")
}

/** Decline the pending proposal; no new offer for PROPOSAL_DECLINE_COOLDOWN_TICKS active ticks. */
fun declineProposal(state: PetState): PetState {
    if (state.proposal == null) {
        return withDerivedFields(state.copy(events = listOf("proposal_refused")))
    }
    return withDerivedFields(state.copy(
        proposal = null,
        proposalCooldownTicks = PROPOSAL_DECLINE_COOLDOWN_TICKS,
        events = listOf("proposal_declined"),
    ))
}

/**
 * Hatch the heir egg a married parent left behind, as a new egg one
 * generation on. Returns null when the parent has no heir egg.
 * The heir keeps the parent's colour (the Kotlin createPet takes a colour; the TS one has none).
 *
 * @param parent - The previous pet (normally dead), carrying `heirEgg`.
 * @param name - The new pet's name.
 * @param trainer - Trainer progress to carry over (defaults to the parent's).
 */
fun hatchHeir(parent: PetState, name: String, trainer: TrainerProgress? = null): PetState? {
    val egg = parent.heirEgg ?: return null
    val pet = createPet(name, egg.petType, parent.color, egg.spriteType, trainer ?: parent.trainer,
        lineage = parent.generation + 1)
    return awardXp(pet, "heir")
}

/** The social fields of a PetState, as loaded from a save. */
data class SocialFields(
    val generation: Int = 1,
    val friend: FriendPet? = null,
    val otherFriends: List<FriendPet> = emptyList(),
    val visit: FriendVisit? = null,
    val ticksSinceLastVisit: Int = 0,
    val partner: PetIdentity? = null,
    val heirEgg: HeirEgg? = null,
    val seniorSinceDay: Double? = null,
    val proposal: Proposal? = null,
    val proposalCooldownTicks: Int = 0,
    val items: List<String> = emptyList(),
    val decor: List<String> = emptyList(),
    val companion: CompanionPet? = null,
)

/** Copy [fields] onto [state]. */
fun withSocialFields(state: PetState, fields: SocialFields): PetState = state.copy(
    companion = fields.companion,
    generation = fields.generation,
    friend = fields.friend,
    otherFriends = fields.otherFriends,
    visit = fields.visit,
    ticksSinceLastVisit = fields.ticksSinceLastVisit,
    partner = fields.partner,
    heirEgg = fields.heirEgg,
    seniorSinceDay = fields.seniorSinceDay,
    proposal = fields.proposal,
    proposalCooldownTicks = fields.proposalCooldownTicks,
    items = fields.items,
    decor = fields.decor,
)

/** Parse a PetIdentity from a Gson-decoded value; null when it is missing or malformed. */
private fun identityFromRaw(raw: Any?): PetIdentity? {
    val r = raw as? Map<*, *> ?: return null
    val name = r["name"] as? String ?: return null
    val spriteType = r["spriteType"] as? String ?: return null
    val petType = r["petType"] as? String ?: return null
    return PetIdentity(name, if (spriteType == "goat") "sheep" else spriteType, petType)
}

/**
 * Parse the social fields from a Gson-decoded save (keys as in serialiseState),
 * filling in defaults: saves before schemaVersion 2 have none. Malformed values
 * load as null, and a visit without a friend is dropped. Mirrors deserialiseSocial in gameEngine.ts.
 */
fun socialFromRaw(data: Map<String, Any?>): SocialFields {
    fun num(v: Any?, fallback: Double): Double =
        if (v is Number && v.toDouble().isFinite()) v.toDouble() else fallback

    // Saves from before several friends have no lastVisitDay: count from today.
    val today = num(data["dayTimer"], 0.0)
    fun friendFromRaw(raw: Any?): FriendPet? {
        val id = identityFromRaw(raw) ?: return null
        val r = raw as Map<*, *>
        return FriendPet(
            id.name, id.spriteType, id.petType,
            friendship = max(0.0, min(100.0, num(r["friendship"], 0.0))).toInt(),
            visits = max(0.0, num(r["visits"], 0.0)).toInt(),
            lastVisitDay = num(r["lastVisitDay"], today),
        )
    }
    val friend = friendFromRaw(data["friend"])
    val otherFriends = mutableListOf<FriendPet>()
    if (friend != null) {
        for (raw in (data["otherFriends"] as? List<*>).orEmpty()) {
            val f = friendFromRaw(raw) ?: continue
            if (f.name != friend.name && otherFriends.none { it.name == f.name } && otherFriends.size < MAX_FRIENDS - 1) {
                otherFriends.add(f)
            }
        }
    }
    val visitRaw = data["visit"] as? Map<*, *>
    val visit = if (visitRaw != null && friend != null && num(visitRaw["ticksLeft"], 0.0) > 0) FriendVisit(
        ticksLeft = min(VISIT_TICKS.toDouble(), num(visitRaw["ticksLeft"], 0.0)).toInt(),
        played = visitRaw["played"] == true,
        gifted = visitRaw["gifted"] == true,
        broughtItem = (visitRaw["broughtItem"] as? String)?.takeIf { itemById(it) != null },
        gameTicks = num(visitRaw["gameTicks"], 0.0).takeIf { it > 0 }?.let { min(FRIEND_GAME_PAUSE_TICKS.toDouble(), floor(it)).toInt() },
    ) else null
    fun itemIds(key: String, max: Int): List<String> =
        (data[key] as? List<*>).orEmpty().filterIsInstance<String>().filter { itemById(it) != null }.take(max)
    val eggRaw = data["heirEgg"] as? Map<*, *>
    val eggSprite = eggRaw?.get("spriteType") as? String
    val eggType = eggRaw?.get("petType") as? String
    val heirEgg = if (eggSprite != null && eggType != null)
        HeirEgg(if (eggSprite == "goat") "sheep" else eggSprite, eggType) else null
    val propId = identityFromRaw(data["proposal"])
    val from = (data["proposal"] as? Map<*, *>)?.get("from")
    val proposal = if (propId != null && (from == "friend" || from == "matchmaker"))
        Proposal(from as String, propId.name, propId.spriteType, propId.petType) else null
    return SocialFields(
        generation = max(1.0, floor(num(data["generation"], 1.0))).toInt(),
        friend = friend,
        otherFriends = otherFriends,
        visit = visit,
        ticksSinceLastVisit = max(0.0, num(data["ticksSinceLastVisit"], 0.0)).toInt(),
        partner = identityFromRaw(data["partner"]),
        heirEgg = heirEgg,
        seniorSinceDay = (data["seniorSinceDay"] as? Number)?.toDouble(),
        proposal = proposal,
        proposalCooldownTicks = max(0.0, num(data["proposalCooldownTicks"], 0.0)).toInt(),
        items = itemIds("items", MAX_ITEMS),
        // Old saves kept up to 3 decorations on the pet's floor; migrateFloorDecor moves them to the trainer
        decor = itemIds("decor", 3).filter { itemById(it)!!.kind == "decor" },
        companion = companionFromRaw(data["companion"], (data["spriteType"] as? String) ?: "classic"),
    )
}

/** A friend as a JSON-ready map (lastVisitDay left out while unknown). */
private fun friendToRaw(f: FriendPet): Map<String, Any?> =
    mapOf("name" to f.name, "spriteType" to f.spriteType, "petType" to f.petType,
          "friendship" to f.friendship, "visits" to f.visits) +
        (if (f.lastVisitDay != null) mapOf("lastVisitDay" to f.lastVisitDay) else emptyMap())

/** The social fields as JSON-ready values, with the keys and shapes serialiseState() in gameEngine.ts uses. */
fun socialToRaw(s: PetState): Map<String, Any?> = mapOf(
    "generation" to s.generation,
    "friend" to s.friend?.let(::friendToRaw),
    "otherFriends" to s.otherFriends.map(::friendToRaw),
    "visit" to s.visit?.let {
        mapOf("ticksLeft" to it.ticksLeft, "played" to it.played, "gifted" to it.gifted) +
            (if (it.broughtItem != null) mapOf("broughtItem" to it.broughtItem) else emptyMap()) +
            (if (it.gameTicks != null) mapOf("gameTicks" to it.gameTicks) else emptyMap())
    },
    "ticksSinceLastVisit" to s.ticksSinceLastVisit,
    "partner" to s.partner?.let { mapOf("name" to it.name, "spriteType" to it.spriteType, "petType" to it.petType) },
    "heirEgg" to s.heirEgg?.let { mapOf("spriteType" to it.spriteType, "petType" to it.petType) },
    "seniorSinceDay" to s.seniorSinceDay,
    "proposal" to s.proposal?.let {
        mapOf("from" to it.from, "name" to it.name, "spriteType" to it.spriteType, "petType" to it.petType)
    },
    "proposalCooldownTicks" to s.proposalCooldownTicks,
    "items" to s.items,
    "decor" to s.decor,
    "companion" to s.companion?.let {
        mapOf("spriteType" to it.spriteType, "hunger" to it.hunger, "happiness" to it.happiness,
              "petCooldownTicks" to it.petCooldownTicks)
    },
)
