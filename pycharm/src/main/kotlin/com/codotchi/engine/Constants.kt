package com.codotchi.engine

// ---------------------------------------------------------------------------
// Constants — ported 1:1 from packages/core/src/gameEngine.ts (the TS source of truth)
// ---------------------------------------------------------------------------

const val TICK_INTERVAL_SECONDS: Int = 3

private const val TICKS_PER_MINUTE: Int = 60 / TICK_INTERVAL_SECONDS
private const val TICKS_PER_HOUR: Int = 60 * TICKS_PER_MINUTE

const val EGG_DURATION_TICKS: Int = 2 * TICKS_PER_MINUTE
const val BABY_DURATION_TICKS: Int = 28 * TICKS_PER_MINUTE
const val CHILD_DURATION_TICKS: Int = 90 * TICKS_PER_MINUTE
const val TEEN_DURATION_TICKS: Int = 6 * TICKS_PER_HOUR
const val ADULT_DURATION_TICKS: Int = 16 * TICKS_PER_HOUR

const val STAT_MIN: Int = 0
const val STAT_MAX: Int = 100
const val WEIGHT_MIN: Int = 1
const val WEIGHT_MAX: Int = 99

/**
 * Stat decay (hunger, happiness, energy) fires once every DECAY_TICK_INTERVAL
 * ticks — identical to VS Code: one stat point lost every 18 real-world seconds
 * at 3 s/tick (2× slower than v1.19.x).
 * Per-type multipliers shorten the interval: interval = round(DECAY_TICK_INTERVAL / multiplier).
 */
const val DECAY_TICK_INTERVAL: Int = 6

/**
 * Aging gate — dayTimer advances once every AGING_TICK_INTERVAL ticks
 * (every 9 real-world seconds at 3 s/tick), decoupled from stat decay.
 * Idle stretches this by IDLE_DECAY_TICK_DIVISOR; deep idle stops it entirely.
 * Identical to VS Code AGING_TICK_INTERVAL.
 */
const val AGING_TICK_INTERVAL: Int = 3

const val HUNGER_DECAY_PER_TICK: Int = 1
const val HAPPINESS_DECAY_PER_TICK: Int = 1
const val ENERGY_REGEN_PER_TICK_SLEEPING: Int = 3

const val HUNGER_CRITICAL_THRESHOLD: Int = 10
const val HAPPINESS_CRITICAL_THRESHOLD: Int = 10
const val HEALTH_DEATH_THRESHOLD: Int = 0
const val HUNGER_ZERO_TICKS_BEFORE_RISK: Int = 3
const val CRITICAL_HEALTH_DAMAGE_PER_TICK: Int = 5

const val MAX_CONSECUTIVE_SNACKS_BEFORE_SICK: Int = 3
const val MAX_UNCLEANED_POOPS_BEFORE_SICK: Int = 5
/**
 * Consecutive active (awake, non-idle) ticks the pet must spend at or above
 * MAX_UNCLEANED_POOPS_BEFORE_SICK before it becomes sick (≈ 1 real minute),
 * so cleaning up in time prevents the sickness.
 */
const val POOP_SICK_GRACE_TICKS: Int = 20
/** Maximum snacks allowed per wake cycle before further snacks are refused. */
const val SNACK_MAX_PER_CYCLE: Int = 7
/** Maximum snacks allowed on the stage floor simultaneously before further snacks are refused. */
const val MAX_FLOOR_SNACKS: Int = 3
/** Stugotchi can have this many snacks out on the floor at once. */
const val STU_MAX_FLOOR_SNACKS: Int = 5
/** How many snacks this character may have on the floor at once. */
fun maxFloorSnacks(spriteType: String): Int = if (spriteType == "stu") STU_MAX_FLOOR_SNACKS else MAX_FLOOR_SNACKS
/** Maximum number of events kept in recentEventLog. */
const val RECENT_EVENT_LOG_MAX: Int = 20
const val POOP_TICKS_INTERVAL: Int = 20 * TICKS_PER_MINUTE

const val FEED_MEAL_HUNGER_BOOST: Int = 15
const val STU_MEAL_HUNGER_BOOST: Int = 10
const val FEED_MEAL_WEIGHT_GAIN: Int = 5
const val FEED_MEAL_MAX_PER_CYCLE: Int = 3

const val FEED_SNACK_HAPPINESS_BOOST: Int = 5
const val FEED_SNACK_HUNGER_BOOST: Int = 5
const val STU_SNACK_HUNGER_BOOST: Int = 2
const val FEED_SNACK_WEIGHT_GAIN: Int = 3

const val PLAY_HAPPINESS_BOOST: Int = 15
const val PLAY_ENERGY_COST: Int = 25
const val PLAY_WEIGHT_LOSS: Int = 5

const val PAT_HAPPINESS_BOOST: Int = 10
const val PAT_ENERGY_COST: Int = 20
/** Manual sleep is allowed only below this energy (currently two pats). */
const val SLEEP_ENERGY_THRESHOLD: Int = 40
/** Weight lost when pat() is called (BUGFIX-034). */
const val PAT_WEIGHT_LOSS: Int = 3
const val POOP_WEIGHT_LOSS: Int = 5

/** Stu alone retains the extra loss for vigorous games: 5 + 3 = 8. */
const val PLAY_WEIGHT_LOSS_BONUS: Int = 3

/** Ticks between passive weight decay pulses (1 weight per interval = 1 per minute). */
const val WEIGHT_DECAY_TICK_INTERVAL: Int = TICKS_PER_MINUTE // 20 ticks = 1 min

/** Weight above which happiness decays 1.5× faster. */
const val WEIGHT_HAPPINESS_HIGH_THRESHOLD: Int = 66
/** Weight below which happiness decays 1.5× faster. */
const val WEIGHT_HAPPINESS_LOW_THRESHOLD: Int = 17
/** Happiness decay multiplier when weight is at an extreme. */
const val WEIGHT_HAPPINESS_DEBUFF_MULTIPLIER: Double = 1.5

/** Weight above which the sprite is drawn 1.25× wider. */
const val WEIGHT_SLIGHTLY_FAT_THRESHOLD: Int = 50
/** Weight above which the sprite is drawn 1.5× wider. */
const val WEIGHT_OVERWEIGHT_THRESHOLD: Int = 80

/** Passive energy drain per tick while awake — throttled by idle just like hunger/happiness. */
const val ENERGY_DECAY_PER_TICK: Int = 1

/** Health lost per tick when the pet's energy is fully depleted while awake. */
const val EXHAUSTION_HEALTH_DAMAGE_PER_TICK: Int = 2

/** Per-tick probability that sickness clears naturally while the pet is sleeping. */
const val SLEEP_SICK_RECOVERY_CHANCE: Double = 0.03

/** While sleeping, hunger and happiness decay once every this many ticks (very slow drain). */
const val SLEEP_DECAY_TICK_INTERVAL: Int = 5

/** Medicine doses needed to cure sickness. Feed, Snack and Play are refused until then. */
const val MEDICINE_DOSES_TO_CURE: Int = 3

/** Ticks between passive health regen pulses while awake (1 hp per interval). */
const val HEALTH_REGEN_AWAKE_TICK_INTERVAL: Int = 5

const val DISCIPLINE_BOOST_PER_ACTION: Int = 10

const val CODE_ACTIVITY_HAPPINESS_BOOST: Int = 8
const val CODE_ACTIVITY_DISCIPLINE_BOOST: Int = 2
const val CODE_ACTIVITY_THROTTLE_SECONDS: Int = 10

const val COMMIT_HAPPINESS_BOOST: Int = 15
const val COMMIT_DISCIPLINE_BOOST: Int = 2
/** Minimum seconds between commit happiness boosts (prevents rapid --amend abuse). */
const val COMMIT_ACTIVITY_THROTTLE_SECONDS: Int = 300

/**
 * Milliseconds of no IDE activity (no keystrokes or mouse events) before the
 * pet is considered "idle" and hunger/happiness decay drops to
 * 1/IDLE_DECAY_TICK_DIVISOR of the normal rate.
 */
const val IDLE_THRESHOLD_MS: Long = 2 * 60 * 1000L // 2 minutes

/**
 * Milliseconds of sustained idle before entering "deep idle": stats are floored
 * at IDLE_STAT_FLOOR and aging stops completely.
 */
const val IDLE_DEEP_THRESHOLD_MS: Long = 10 * 60 * 1000L // 10 minutes

/**
 * Minimum stat value (hunger, happiness) enforced while in deep idle (20 = 20%).
 */
const val IDLE_STAT_FLOOR: Int = 20

/**
 * Event names that report health loss. When the idle safety floor fully
 * absorbs a tick's computed damage (net health unchanged), these are
 * stripped from the tick's events so logging/notifications don't claim the
 * pet is losing health when it isn't (follow-up to BUGFIX-149).
 */
val HEALTH_DAMAGE_EVENTS: Set<String> = setOf(
    "starvation_damage",
    "unhappiness_damage",
    "exhaustion_damage",
    "sickness_damage"
)

/**
 * When the user is idle, hunger/happiness decay fires only once every this
 * many ticks (5% of normal rate — matches VS Code IDLE_DECAY_TICK_DIVISOR).
 */
const val IDLE_DECAY_TICK_DIVISOR: Int = 20

/**
 * Grace period (ms) after exiting deep idle before full active decay resumes.
 * When the user returns from deep idle (e.g. screen unlock, IDE focus regain),
 * the pet stays in deep-idle protection for this long so it cannot die moments
 * after the user sits back down.  Mirrors VS Code DEEP_IDLE_REENTRY_GRACE_MS.
 */
const val DEEP_IDLE_REENTRY_GRACE_MS: Long = 60_000L // 60 seconds

const val MINIGAME_WIN_HAPPINESS_BOOST: Int = 15
const val MINIGAME_LOSE_HAPPINESS_BOOST: Int = 5
const val MINIGAME_MEMORY_WIN_HAPPINESS_BOOST: Int = 20

/** Left/Right: play baseline +15; delta win +5–+15, lose −5 → totals: win 20–30, lose 10. */
const val MINIGAME_LR_WIN_MIN: Int = 5
const val MINIGAME_LR_WIN_MAX: Int = 15
const val MINIGAME_LR_LOSE_DELTA: Int = -5
/** Higher/Lower: play baseline +15; delta win +10–+20, lose −5 → totals: win 25–35, lose 10. */
const val MINIGAME_HL_WIN_MIN: Int = 10
const val MINIGAME_HL_WIN_MAX: Int = 20
const val MINIGAME_HL_LOSE_DELTA: Int = -5
/** Coin Flip: play baseline +15; delta win 0, lose −10 → totals: win 15, lose 5. */
const val MINIGAME_COIN_FLIP_WIN: Int = 0
const val MINIGAME_COIN_FLIP_LOSE: Int = -10
// Blackjack (Stu's Coin Flip): delta win +10, push 0, lose −10 → totals: 25 / 15 / 5
const val MINIGAME_BLACKJACK_WIN: Int = 10
const val MINIGAME_BLACKJACK_PUSH: Int = 0
const val MINIGAME_BLACKJACK_LOSE: Int = -10
/** Boss Battle: play baseline +15; delta win +10, lose −5 → totals: win 25, lose 10. */
const val MINIGAME_BOSS_BATTLE_WIN: Int = 10
const val MINIGAME_BOSS_BATTLE_LOSE: Int = -5

const val CARE_SCORE_HUNGER_WEIGHT: Double = 0.30
const val CARE_SCORE_HAPPINESS_WEIGHT: Double = 0.25
const val CARE_SCORE_DISCIPLINE_WEIGHT: Double = 0.20
const val CARE_SCORE_CLEANLINESS_WEIGHT: Double = 0.15
const val CARE_SCORE_HEALTH_WEIGHT: Double = 0.10

const val CARE_SCORE_BEST_TIER_THRESHOLD: Double = 0.80
const val CARE_SCORE_MID_TIER_THRESHOLD: Double = 0.55

const val OFFLINE_DECAY_MAX_FRACTION: Double = 0.60

/** Age in game days at which a senior pet may die of old age (365 game days = 1 in-game year). */
const val SENIOR_NATURAL_DEATH_AGE_DAYS: Int = 365
/** Base per-day probability of a senior dying of old age when all stats are optimal. */
const val OLD_AGE_DEATH_BASE_CHANCE_PER_DAY: Double = 0.001
/**
 * Risk multiplier applied to the base chance when all three longevity factors are at their worst.
 * At ageFactor=0 (day 365): chance = BASE × (1 + MULTIPLIER × riskScore), range [0.001, 0.010].
 */
const val OLD_AGE_DEATH_RISK_MULTIPLIER: Int = 9
/** Peak age in game days at which old-age death chance is capped (5 in-game years). */
const val OLD_AGE_DEATH_PEAK_AGE_DAYS: Int = 1825
/** Best-care (riskScore = 0) per-day death probability at peak age. */
const val OLD_AGE_DEATH_PEAK_BEST_CARE_CHANCE: Double = 0.05
/** Worst-care (riskScore = 1) per-day death probability at peak age. */
const val OLD_AGE_DEATH_PEAK_WORST_CARE_CHANCE: Double = 0.10
/**
 * Multiplier applied to the old-age death chance to get the per-day sickness
 * chance for senior pets.  Seniors are 3× more likely to fall ill than to die.
 */
const val OLD_AGE_SICK_CHANCE_MULTIPLIER: Int = 3
/**
 * A senior can only die of old age at a day boundary if it was sick at some
 * point in the game day just ended (`wasSickToday`). That roll uses
 * `min(1, OLD_AGE_SICK_DAY_DEATH_MULTIPLIER × computeOldAgeDeathChance(state))`.
 * Tuned so a perfect-care pet that only falls ill from the old-age sickness
 * roll survives from day 365 to day 730 about 50% of the time (50.2%).
 */
const val OLD_AGE_SICK_DAY_DEATH_MULTIPLIER: Int = 10

/** Ticks elapsed while awake before the day timer advances by 1.0 (1 game day = 5 real minutes awake). */
const val TICKS_PER_GAME_DAY_AWAKE: Int = 5 * TICKS_PER_MINUTE

/**
 * Ticks elapsed while sleeping before the day timer advances by 1.0
 * (~4 min asleep = 1 day, ~25% faster than awake).
 */
val TICKS_PER_GAME_DAY_SLEEPING: Int = Math.round(5 * TICKS_PER_MINUTE * 0.8f)

// ---------------------------------------------------------------------------
// Per-type modifiers
// ---------------------------------------------------------------------------

data class PetTypeModifiers(
    val hungerDecayMultiplier: Double,
    val happinessDecayMultiplier: Double,
    val baseHealth: Int,
    val energyRegenMultiplier: Double,
    /**
     * Average poop interval as a fraction of POOP_TICKS_INTERVAL (20 min).
     * 1.0 = every 20 min on average; 0.5 = every 10 min on average.
     */
    val poopIntervalMultiplier: Double,
    /**
     * Fractional jitter applied to the poop interval each time the pet poops.
     * 0.0 = perfectly regular; 0.9 = highly unpredictable.
     */
    val poopIntervalVolatility: Double,
    /**
     * Multiplier applied to the dayTimer increment each tick (and in offline
     * decay).  Values > 1.0 make the pet age faster in real time; values < 1.0
     * make it age slower.  1.0 is the Codeling baseline.
     */
    val agingMultiplier: Double,
)

val PET_TYPE_MODIFIERS: Map<String, PetTypeModifiers> = mapOf(
    // Codeling — balanced default, ~15 min avg, ±50% volatility, 1.0× aging
    "codeling"    to PetTypeModifiers(1.0, 1.0, 100, 1.0, 0.75, 0.5,  1.0),
    // Bytebug — fast hunger + very unpredictable poop, ~8 min avg, ±80%, 1.5× aging
    "bytebug"     to PetTypeModifiers(1.5, 1.0, 100, 1.2, 0.4,  0.8,  1.5),
    // Pixelpup — active social type, ~12 min avg, ±70%, 1.25× aging
    "pixelpup"    to PetTypeModifiers(1.0, 1.5, 100, 1.0, 0.6,  0.7,  1.25),
    // Shellscript — slow and regular, ~20 min avg, ±20% (near-clockwork), 0.75× aging
    "shellscript" to PetTypeModifiers(0.8, 1.0, 120, 1.0, 1.0,  0.2,  0.75),
)

val VALID_PET_TYPES: List<String> = PET_TYPE_MODIFIERS.keys.toList()

val STAGE_ORDER: List<String> = listOf("egg", "baby", "child", "teen", "adult", "senior")

// Evolution character name lookup: petType → stage → tier → characterName
val EVOLUTION_CHARACTERS: Map<String, Map<String, Map<String, String>>> = mapOf(
    "codeling" to mapOf(
        "baby"   to mapOf("best" to "codeling_baby_a",   "mid" to "codeling_baby_b",   "low" to "codeling_baby_c"),
        "child"  to mapOf("best" to "codeling_child_a",  "mid" to "codeling_child_b",  "low" to "codeling_child_c"),
        "teen"   to mapOf("best" to "codeling_teen_a",   "mid" to "codeling_teen_b",   "low" to "codeling_teen_c"),
        "adult"  to mapOf("best" to "codeling_adult_a",  "mid" to "codeling_adult_b",  "low" to "codeling_adult_c"),
        "senior" to mapOf("best" to "codeling_senior_a", "mid" to "codeling_senior_b", "low" to "codeling_senior_c"),
    ),
    "bytebug" to mapOf(
        "baby"   to mapOf("best" to "bytebug_baby_a",   "mid" to "bytebug_baby_b",   "low" to "bytebug_baby_c"),
        "child"  to mapOf("best" to "bytebug_child_a",  "mid" to "bytebug_child_b",  "low" to "bytebug_child_c"),
        "teen"   to mapOf("best" to "bytebug_teen_a",   "mid" to "bytebug_teen_b",   "low" to "bytebug_teen_c"),
        "adult"  to mapOf("best" to "bytebug_adult_a",  "mid" to "bytebug_adult_b",  "low" to "bytebug_adult_c"),
        "senior" to mapOf("best" to "bytebug_senior_a", "mid" to "bytebug_senior_b", "low" to "bytebug_senior_c"),
    ),
    "pixelpup" to mapOf(
        "baby"   to mapOf("best" to "pixelpup_baby_a",   "mid" to "pixelpup_baby_b",   "low" to "pixelpup_baby_c"),
        "child"  to mapOf("best" to "pixelpup_child_a",  "mid" to "pixelpup_child_b",  "low" to "pixelpup_child_c"),
        "teen"   to mapOf("best" to "pixelpup_teen_a",   "mid" to "pixelpup_teen_b",   "low" to "pixelpup_teen_c"),
        "adult"  to mapOf("best" to "pixelpup_adult_a",  "mid" to "pixelpup_adult_b",  "low" to "pixelpup_adult_c"),
        "senior" to mapOf("best" to "pixelpup_senior_a", "mid" to "pixelpup_senior_b", "low" to "pixelpup_senior_c"),
    ),
    "shellscript" to mapOf(
        "baby"   to mapOf("best" to "shellscript_baby_a",   "mid" to "shellscript_baby_b",   "low" to "shellscript_baby_c"),
        "child"  to mapOf("best" to "shellscript_child_a",  "mid" to "shellscript_child_b",  "low" to "shellscript_child_c"),
        "teen"   to mapOf("best" to "shellscript_teen_a",   "mid" to "shellscript_teen_b",   "low" to "shellscript_teen_c"),
        "adult"  to mapOf("best" to "shellscript_adult_a",  "mid" to "shellscript_adult_b",  "low" to "shellscript_adult_c"),
        "senior" to mapOf("best" to "shellscript_senior_a", "mid" to "shellscript_senior_b", "low" to "shellscript_senior_c"),
    ),
)

/** Cumulative dayTimer thresholds to evolve out of each stage.
 * Scaled so that real-world evolution timing (in active ticks) is preserved:
 * 1 game day = 50 ticks (5 min awake). */
val EVOLUTION_DAY_THRESHOLDS: Map<String, Double> = mapOf(
    "egg"   to 0.04,     // ≈ 36 s awake for codeling 1× (under 1 min for every type)
    "baby"  to 5.988,    // ≈ tick 300 cumulative for codeling 1× (~30 min)
    "child" to 23.988,   // ≈ tick 1200 cumulative for codeling 1× (~2 hr)
    "teen"  to 95.988,   // ≈ tick 4800 cumulative for codeling 1× (~8 hr)
    "adult" to 287.988,  // ≈ tick 14400 cumulative for codeling 1× (~24 hr)
)

val NEXT_STAGE_MAP: Map<String, String> = mapOf(
    "egg"   to "baby",
    "baby"  to "child",
    "child" to "teen",
    "teen"  to "adult",
    "adult" to "senior",
)

// ---------------------------------------------------------------------------
// Attention Call constants
// ---------------------------------------------------------------------------

/**
 * Runtime configuration passed into tick() on every game step.
 * Populated from IDE settings so players can tune timing behaviour.
 */
data class GameConfig(
    /** Whether the attention-call mechanic is active at all. */
    val attentionCallsEnabled: Boolean = true,
    /**
     * Response-window in ticks for poop, misbehaviour, and gift calls.
     * needy=80 (4 min), standard=200 (10 min), chilled=400 (20 min).
     */
    /**
     * Divisor applied to the base and max logChance probabilities for all
     * probabilistic call spawns (poop, misbehaviour, gift).
     * fast=3.0, medium=4.5, slow=6.0 (doubled in v2.24.3 to halve call frequency).
     */
    val attentionCallRateDivisor: Double = 3.0,
    /**
     * When true, developer mode is active:
     *   - Health is floored at devModeHealthFloor (default 1; set to 0 to allow death).
     *   - Aging is multiplied by devModeAgingMultiplier.
     *   - Deaths never update the high score.
     * Activated by setting the developer passcode and enabling devModeEnabled.
     */
    val devMode: Boolean = false,
    /**
     * Aging speed multiplier applied on top of the per-type agingMultiplier
     * when devMode is true. Default is 10 (10x faster than normal).
     */
    val devModeAgingMultiplier: Double = 10.0,
    /**
     * Minimum health enforced when devMode is true.
     * Default 1 means the pet cannot die from stat decay or old age.
     * Set to 0 to allow the pet to die normally even in dev mode.
     */
    val devModeHealthFloor: Int = 1,
    /**
     * Deathless mode (user setting): health is floored at 1 so the pet can't die
     * from neglect or sickness, but it still gets sick and can still die of old age.
     * Any tick with it on marks the pet "deathless" — off the leaderboard and high
     * score for life.
     */
    val deathless: Boolean = false,
    /**
     * Social features (v2.36.0): CPU friends visit, the matchmaker arrives for
     * unmarried seniors. When false, no visits or proposals start and an
     * ongoing visit ends.
     */
    val socialEnabled: Boolean = false, // dev-mode preview until release
)

/** Sensible defaults used when no explicit config is provided. */
val DEFAULT_GAME_CONFIG = GameConfig()

/** Active (non-idle) ticks the player has to respond before a call expires (20 × 3 s = 1 min). */
const val ATTENTION_CALL_RESPONSE_TICKS: Int = 20
/** Fixed response window for attention-based calls: 10 active minutes at 3 s/tick. */
const val ATTENTION_CALL_EXPIRY_TICKS: Int = 200

/** Hunger stat at or below which a hunger attention call fires. */
const val ATTENTION_HUNGER_THRESHOLD: Int = 25
/** Happiness stat at or below which an unhappiness attention call fires. */
const val ATTENTION_UNHAPPINESS_THRESHOLD: Int = 40
/** Energy stat at or below which a low_energy attention call fires. */
const val ATTENTION_ENERGY_THRESHOLD: Int = 20
/** Health stat at or below which a critical_health attention call fires. */
const val ATTENTION_HEALTH_THRESHOLD: Int = 50

/**
 * Cooldown ticks (100 × 3 s = 5 min) applied to a call type after it is answered.
 * Cooldowns only count down on active (non-idle) ticks. Must match gameEngine.ts (BUG-S06).
 */
const val ATTENTION_ANSWER_COOLDOWN_TICKS: Int = 100
/** Cooldown ticks (100 × 3 s = 5 min) applied to a call type after it expires unanswered. */
const val ATTENTION_EXPIRY_COOLDOWN_TICKS: Int = 100
/** Stat penalty applied to the relevant stat when an attention call expires. */
const val ATTENTION_EXPIRY_STAT_PENALTY: Int = 10

/** Happiness boost applied when a gift attention call is answered via praise(). */
const val GIFT_PRAISE_HAPPINESS_BOOST: Int = 15

/**
 * Active (non-idle, awake) ticks between "take a break" calls: 600 × 3 s = 30 min.
 * The timer only restarts when the break is actually taken (call answered via
 * praise()). Idle time pauses it; an ignored call re-fires after its expiry cooldown.
 */
const val BREAK_CALL_INTERVAL_TICKS: Int = 600
/** Happiness boost when a break call is answered via praise() — same as a gift. */
const val BREAK_PRAISE_HAPPINESS_BOOST: Int = GIFT_PRAISE_HAPPINESS_BOOST
/**
 * Length of the nap the pet takes when a break call is answered: 100 × 3 s = 5 min.
 * While napping every stat except energy is frozen (energy regenerates), the pet
 * keeps aging, and it can't be woken early — it wakes on its own when the timer runs out.
 */
const val BREAK_NAP_TICKS: Int = 100

/** neglectCount decrements by 1 every this many ticks (600 × 3 s = 30 min). */
const val NEGLECT_DECAY_TICK_INTERVAL: Int = 600

// Care-mistake thresholds — mirror of packages/core/src/gameEngine.ts
/** Per-stage mistakes allowed before tier is penalised (equivalent of CARE_MISTAKE_BEST_MAX in TS). */
const val CARE_MISTAKE_BEST_MAX: Int = 3
/** Above this per-stage count, tier is capped at "low". */
const val CARE_MISTAKE_MID_MAX: Int = 6
/** Same as CARE_MISTAKE_BEST_MAX — evolution delay kicks in above this value. */
const val CARE_MISTAKE_DELAY_THRESHOLD: Int = 3
/** Game-days of evolution delay per excess mistake. */
const val CARE_MISTAKE_DAYS_PER_EXCESS: Double = 1.0
/** Maximum total game-days of evolution delay regardless of how many mistakes have accumulated. */
const val CARE_MISTAKE_DELAY_MAX_DAYS: Double = 9.0
/** Game-days between automatic forgiveness ticks — careMistakes decrements by 1 every this many game-days. */
const val CARE_MISTAKE_FORGIVENESS_DAYS: Double = 2.0
/** Amount by which careMistakes decrements each time an attention call is answered (0.5 = two answered calls = -1 mistake). */
const val CARE_MISTAKE_ANSWER_CREDIT: Double = 0.5
/** Lifetime mistakes at which the secret_worst tier is unlocked. */
const val CARE_MISTAKE_SECRET_WORST_THRESHOLD: Int = 10
/** careScore threshold for the secret_best tier (per-stage mistakes must also be 0). */
const val CARE_MISTAKE_SECRET_BEST_CARE_SCORE: Double = 0.95
/** Lifetime mistakes at which the old-age risk factor saturates (no further increase). */
const val CARE_MISTAKE_OLD_AGE_SATURATE: Int = 20

// Logarithmic random-chance tuning constants for probabilistic calls.
const val POOP_CALL_BASE_CHANCE: Double = 0.03
const val POOP_CALL_MAX_CHANCE: Double = 0.12
const val MISBEHAVIOUR_BASE_CHANCE: Double = 0.005
const val MISBEHAVIOUR_MAX_CHANCE: Double = 0.08
const val GIFT_BASE_CHANCE: Double = 0.002
const val GIFT_MAX_CHANCE: Double = 0.05
// Whim calls — fire at any stat level, unlike the need-based calls.
const val PLAY_CALL_BASE_CHANCE: Double = 0.003
const val PLAY_CALL_MAX_CHANCE: Double = 0.04
const val PAT_CALL_BASE_CHANCE: Double = 0.004
const val PAT_CALL_MAX_CHANCE: Double = 0.05
const val CRAVING_CALL_BASE_CHANCE: Double = 0.003
const val CRAVING_CALL_MAX_CHANCE: Double = 0.04
/** A craving never asks for a meal when hunger is already at or above this. */
const val CRAVING_MEAL_MAX_HUNGER: Int = 90

// ---------------------------------------------------------------------------
// Social — CPU friends, gifts, marriage, heir egg, matchmaker (v2.36.0)
// Keep identical to the Social section of packages/core/src/gameEngine.ts.
// ---------------------------------------------------------------------------

/** How long a friend's visit lasts, in ticks (3 min). Counts down even while idle. */
const val VISIT_TICKS: Int = 60
/** Active ticks after a visit starts before another can start (~1 h). */
const val VISIT_MIN_GAP_TICKS: Int = 1200
/** Chance per active tick, once the gap is over, that the friend visits (~50 min on average). */
const val VISIT_CHANCE_PER_TICK: Double = 0.001
/** Friendship gained just by visiting. */
const val FRIENDSHIP_PER_VISIT: Int = 2
/** Chance a visit brings a gift for the pet. */
const val FRIEND_GIFT_CHANCE: Double = 0.3
/** Friendship gained when the friend brings a gift. */
const val FRIENDSHIP_PER_RECEIVED_GIFT: Int = 5
/** Friendship gained by playing together (once per visit). */
const val FRIENDSHIP_PER_PLAY: Int = 10
/** Happiness gained by playing together. */
const val FRIEND_PLAY_HAPPINESS: Int = 10
/** Energy spent playing together. */
const val FRIEND_PLAY_ENERGY_COST: Int = 5
/** Friendship gained by giving the friend a toy (once per visit); food is a little less, decor more (FRIENDSHIP_PER_GIFT_KIND). */
const val FRIENDSHIP_PER_GIVEN_GIFT: Int = 15
/** Friendship lost per game-day boundary without a visit. */
const val FRIENDSHIP_DECAY_PER_DAY: Int = 1
/** Senior game-days without a marriage before the matchmaker arrives. */
const val MATCHMAKER_SENIOR_DAYS: Int = 3
/** Most friends a pet can have at once (the visiting / last friend plus otherFriends). */
const val MAX_FRIENDS: Int = 3
/** Chance a visit, with a friend slot free, is from someone new rather than an old friend. */
const val NEW_FRIEND_CHANCE: Double = 0.25
/** Game-days without a visit, at 0 friendship, before a friend drifts away. */
const val FRIEND_DRIFT_DAYS: Int = 5
/** Active ticks after a declined proposal before another can be made (~1 game day). */
const val PROPOSAL_DECLINE_COOLDOWN_TICKS: Int = 300
/** Happiness gained on marriage. */
const val MARRIAGE_HAPPINESS: Int = 20
/** Custom-character sprites an heir egg never inherits from its parent. */
val HEIR_EXCLUDED_SPRITES: List<String> = listOf("tim", "stu", "testsprite")

/** A friendship level: reached once friendship is at least [min]. */
data class FriendshipLevel(val name: String, val min: Int)

/** Friendship levels, lowest first: the level is the last one whose `min` is reached. */
val FRIENDSHIP_LEVELS: List<FriendshipLevel> = listOf(
    FriendshipLevel("Acquaintance", 0),
    FriendshipLevel("Buddy",        15),
    FriendshipLevel("Friend",       35),
    FriendshipLevel("Good Friend",  55),
    FriendshipLevel("Best Friend",  75),
    FriendshipLevel("Partner",      90),
)

/** Friendship needed for the "best_friends" event and achievement. */
const val BEST_FRIEND_FRIENDSHIP: Int = 75
/** Friendship needed before the friend proposes. */
const val PARTNER_FRIENDSHIP: Int = 90

/** Names CPU friends and matchmaker matches are drawn from. */
val FRIEND_NAMES: List<String> = listOf(
    "Pixel", "Biscuit", "Noodle", "Widget", "Sprocket", "Mochi",
    "Gizmo", "Pebble", "Rusty", "Clover", "Byte", "Waffle",
)

/** Pet types a CPU friend can have. */
val FRIEND_PET_TYPES: List<String> = listOf("codeling", "bytebug", "pixelpup", "shellscript")
