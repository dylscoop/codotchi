// GENERATED from packages/core/src/gameEngine.ts by scripts/sync-core.mjs — do not edit here.
// Edit packages/core/src/gameEngine.ts, then run: node scripts/sync-core.mjs
/**
 * gameEngine.ts
 *
 * Pure-TypeScript game engine for codotchi.
 *
 * Replaces the retired Python subprocess architecture.  All game logic lives
 * here as pure functions; side effects (persistence, VS Code API calls) belong
 * in extension.ts / sidebarProvider.ts / events.ts.
 *
 * Design:
 *   - No global mutable state — callers hold the PetState value.
 *   - Every exported function returns a NEW PetState object (immutable updates).
 *   - All constants are co-located at the top of this file (ported from
 *     python/config.py and python/models.py).
 */

// ---------------------------------------------------------------------------
// Constants (ported from python/config.py)
// ---------------------------------------------------------------------------

/** How many real-world seconds elapse between each game tick. */
export const TICK_INTERVAL_SECONDS: number = 3;

/**
 * Stat decay (hunger, happiness, energy) fires once every DECAY_TICK_INTERVAL
 * ticks — one stat point lost every 18 real-world seconds at 3 s/tick
 * (2× slower than v1.19.x).  Aging uses a separate AGING_TICK_INTERVAL so
 * the two rates can be tuned independently.
 */
const DECAY_TICK_INTERVAL: number = 6;

/**
 * Aging gate — dayTimer advances once every AGING_TICK_INTERVAL ticks
 * (every 9 real-world seconds at 3 s/tick), decoupled from stat decay.
 * Idle stretches this by IDLE_DECAY_TICK_DIVISOR; deep idle stops it entirely.
 */
const AGING_TICK_INTERVAL: number = 3;

const TICKS_PER_MINUTE: number = 60 / TICK_INTERVAL_SECONDS;
const TICKS_PER_HOUR: number = 60 * TICKS_PER_MINUTE;

/** Duration of the egg stage in ticks. */
export const EGG_DURATION_TICKS: number = 2 * TICKS_PER_MINUTE;
/** Duration of the baby stage in ticks. */
export const BABY_DURATION_TICKS: number = 28 * TICKS_PER_MINUTE;
/** Duration of the child stage in ticks. */
export const CHILD_DURATION_TICKS: number = 90 * TICKS_PER_MINUTE;
/** Duration of the teen stage in ticks. */
export const TEEN_DURATION_TICKS: number = 6 * TICKS_PER_HOUR;
/** Duration of the adult stage in ticks (used as a seed for tests). */
export const ADULT_DURATION_TICKS: number = 16 * TICKS_PER_HOUR;

const STAT_MIN: number = 0;
const STAT_MAX: number = 100;
const WEIGHT_MIN: number = 1;
const WEIGHT_MAX: number = 99;

const HUNGER_DECAY_PER_TICK: number = 1;
const HAPPINESS_DECAY_PER_TICK: number = 1;
const ENERGY_REGEN_PER_TICK_SLEEPING: number = 3;

const HUNGER_CRITICAL_THRESHOLD: number = 10;
const HAPPINESS_CRITICAL_THRESHOLD: number = 10;
const HEALTH_DEATH_THRESHOLD: number = 0;
/** Consecutive ticks at hunger === 0 before health starts dropping. */
const HUNGER_ZERO_TICKS_BEFORE_RISK: number = 3;
/** Health lost per tick when starving, happiness-critical, or sick. */
const CRITICAL_HEALTH_DAMAGE_PER_TICK: number = 5;

const MAX_CONSECUTIVE_SNACKS_BEFORE_SICK: number = 3;
const MAX_UNCLEANED_POOPS_BEFORE_SICK: number = 5;
/**
 * Consecutive active (awake, non-idle) ticks the pet must spend at or above
 * MAX_UNCLEANED_POOPS_BEFORE_SICK before it becomes sick (≈ 1 real minute),
 * so cleaning up in time prevents the sickness.
 */
const POOP_SICK_GRACE_TICKS: number = 20;

/** Maximum snacks allowed per wake cycle before further snacks are refused. */
export const SNACK_MAX_PER_CYCLE: number = 7;

/** Maximum snacks allowed on the stage floor simultaneously before further snacks are refused. */
export const MAX_FLOOR_SNACKS: number = 3;

/** Stugotchi can have this many snacks out on the floor at once. */
export const STU_MAX_FLOOR_SNACKS: number = 5;

/** How many snacks this character may have on the floor at once. */
export function maxFloorSnacks(spriteType: string): number {
  return spriteType === "stu" ? STU_MAX_FLOOR_SNACKS : MAX_FLOOR_SNACKS;
}

/** Maximum number of events kept in recentEventLog. */
const RECENT_EVENT_LOG_MAX: number = 20;
/** Ticks between droppings (≈ 20 real minutes). */
const POOP_TICKS_INTERVAL: number = 20 * TICKS_PER_MINUTE;

const FEED_MEAL_HUNGER_BOOST: number = 15;
const STU_MEAL_HUNGER_BOOST: number = 10;
const FEED_MEAL_WEIGHT_GAIN: number = 5;
const FEED_MEAL_MAX_PER_CYCLE: number = 3;

const FEED_SNACK_HAPPINESS_BOOST: number = 5;
const FEED_SNACK_HUNGER_BOOST: number = 5;
const STU_SNACK_HUNGER_BOOST: number = 2;
const FEED_SNACK_WEIGHT_GAIN: number = 3;

const PLAY_HAPPINESS_BOOST: number = 15;
const PLAY_ENERGY_COST: number = 25;
const PLAY_WEIGHT_LOSS: number = 5;

const PAT_HAPPINESS_BOOST: number = 10;
const PAT_ENERGY_COST: number = 20;
/** Manual sleep is allowed only below this energy (currently two pats). */
export const SLEEP_ENERGY_THRESHOLD: number = 40;
/** Weight lost when the pet is patted (BUGFIX-034). */
const PAT_WEIGHT_LOSS: number = 3;
/** Stu alone retains the extra loss for vigorous games: 5 + 3 = 8. */
const PLAY_WEIGHT_LOSS_BONUS: number = 3;
const POOP_WEIGHT_LOSS: number = 5;

/** Ticks between passive weight decay pulses (1 weight per interval = 1 per minute). */
const WEIGHT_DECAY_TICK_INTERVAL: number = TICKS_PER_MINUTE; // 20 ticks = 1 min

/** Weight above which happiness decays 1.5× faster. */
const WEIGHT_HAPPINESS_HIGH_THRESHOLD: number = 66;
/** Weight below which happiness decays 1.5× faster. */
const WEIGHT_HAPPINESS_LOW_THRESHOLD: number = 17;
/** Happiness decay multiplier when weight is at an extreme. */
const WEIGHT_HAPPINESS_DEBUFF_MULTIPLIER: number = 1.5;

/** Weight above which the sprite is drawn 1.25× wider. */
export const WEIGHT_SLIGHTLY_FAT_THRESHOLD: number = 50;
/** Weight above which the sprite is drawn 1.5× wider. */
export const WEIGHT_OVERWEIGHT_THRESHOLD: number = 80;

/** Passive energy drain per tick while awake — throttled by idle just like hunger/happiness. */
const ENERGY_DECAY_PER_TICK: number = 1;

/** Health lost per tick when the pet's energy is fully depleted while awake. Slower than other critical conditions. */
const EXHAUSTION_HEALTH_DAMAGE_PER_TICK: number = 2;

/** Per-tick probability that sickness clears naturally while the pet is sleeping. */
const SLEEP_SICK_RECOVERY_CHANCE: number = 0.03;

/** While sleeping, hunger and happiness decay once every this many ticks (very slow drain). */
const SLEEP_DECAY_TICK_INTERVAL: number = 5;

/** Medicine doses needed to cure sickness. Feed, Snack and Play are refused until then. */
export const MEDICINE_DOSES_TO_CURE: number = 3;

/** On the phone one dose cures (mobileHost.ts passes it to the router). */
export const PHONE_MEDICINE_DOSES_TO_CURE: number = 1;

/** Ticks between passive health regen pulses while awake (1 hp per interval). */
const HEALTH_REGEN_AWAKE_TICK_INTERVAL: number = 5;

const DISCIPLINE_BOOST_PER_ACTION: number = 10;

const CODE_ACTIVITY_HAPPINESS_BOOST: number = 8;
const CODE_ACTIVITY_DISCIPLINE_BOOST: number = 2;
/** Minimum seconds between code-activity happiness boosts. */
export const CODE_ACTIVITY_THROTTLE_SECONDS: number = 10;

const COMMIT_HAPPINESS_BOOST: number = 15;
const COMMIT_DISCIPLINE_BOOST: number = 2;
/** Minimum seconds between commit happiness boosts (prevents rapid --amend abuse). */
export const COMMIT_ACTIVITY_THROTTLE_SECONDS: number = 300;

/**
 * Seconds of no IDE activity (no keystrokes, cursor movement, or window focus)
 * before the pet is considered "idle" and decay is reduced to IDLE_DECAY_FRACTION.
 */
export const IDLE_THRESHOLD_SECONDS: number = 120; // 2 minutes

/**
 * Seconds of sustained idle before entering "deep idle": stats are floored at
 * IDLE_STAT_FLOOR and aging stops completely.
 */
export const IDLE_DEEP_THRESHOLD_SECONDS: number = 600; // 10 minutes

/**
 * Minimum stat value (hunger, happiness) enforced while in deep idle.
 * Expressed as a 0-100 value (20 = 20%).
 */
export const IDLE_STAT_FLOOR: number = 20;

/**
 * Event names that report health loss. When the idle safety floor fully
 * absorbs a tick's computed damage (net health unchanged), these are
 * stripped from the tick's events so logging/notifications don't claim the
 * pet is losing health when it isn't (follow-up to BUGFIX-149).
 */
const HEALTH_DAMAGE_EVENTS = new Set([
  "starvation_damage",
  "unhappiness_damage",
  "exhaustion_damage",
  "sickness_damage",
]);

/**
 * When the user is idle, hunger and happiness decay at this fraction of the
 * normal rate (applied by skipping decay on most ticks — 1 in every
 * IDLE_DECAY_TICK_DIVISOR ticks actually decays).
 */
const IDLE_DECAY_TICK_DIVISOR: number = 20; // 10% of normal rate (every 20 ticks × 3s = every 60s)

const MINIGAME_WIN_HAPPINESS_BOOST: number = 15;   // legacy "guess" fallback
const MINIGAME_LOSE_HAPPINESS_BOOST: number = 5;   // legacy "guess" fallback
const MINIGAME_MEMORY_WIN_HAPPINESS_BOOST: number = 20;
// Left/Right: play baseline +15; delta win +5–+15, lose −5 → totals: win 20–30, lose 10
const MINIGAME_LR_WIN_MIN: number = 5;
const MINIGAME_LR_WIN_MAX: number = 15;
const MINIGAME_LR_LOSE_DELTA: number = -5;
// Higher/Lower: play baseline +15; delta win +10–+20, lose −5 → totals: win 25–35, lose 10
const MINIGAME_HL_WIN_MIN: number = 10;
const MINIGAME_HL_WIN_MAX: number = 20;
const MINIGAME_HL_LOSE_DELTA: number = -5;
// Coin Flip: play baseline +15; delta win 0, lose −10 → totals: win 15, lose 5
const MINIGAME_COIN_FLIP_WIN: number = 0;
const MINIGAME_COIN_FLIP_LOSE: number = -10;
// Blackjack (Stu's Coin Flip): play baseline +15; delta win +10, push 0, lose −10 → totals: 25 / 15 / 5
const MINIGAME_BLACKJACK_WIN: number = 10;
const MINIGAME_BLACKJACK_PUSH: number = 0;
const MINIGAME_BLACKJACK_LOSE: number = -10;
// Boss Battle: play baseline +15; delta win +10, lose −5 → totals: win 25, lose 10
const MINIGAME_BOSS_BATTLE_WIN: number = 10;
const MINIGAME_BOSS_BATTLE_LOSE: number = -5;

const CARE_SCORE_HUNGER_WEIGHT: number = 0.30;
const CARE_SCORE_HAPPINESS_WEIGHT: number = 0.25;
const CARE_SCORE_DISCIPLINE_WEIGHT: number = 0.20;
const CARE_SCORE_CLEANLINESS_WEIGHT: number = 0.15;
const CARE_SCORE_HEALTH_WEIGHT: number = 0.10;

const CARE_SCORE_BEST_TIER_THRESHOLD: number = 0.80;
const CARE_SCORE_MID_TIER_THRESHOLD: number = 0.55;

/** Maximum fraction of any stat that can be lost while the extension is off. */
const OFFLINE_DECAY_MAX_FRACTION: number = 0.60;

// ---------------------------------------------------------------------------
// Attention Call constants
// ---------------------------------------------------------------------------

/** Active (non-idle) ticks the player has to respond before a call expires (20 × 3 s = 1 min). */
export const ATTENTION_CALL_RESPONSE_TICKS: number = 20;
/** Fixed response window for attention-based calls: 10 active minutes at 3 s/tick. */
export const ATTENTION_CALL_EXPIRY_TICKS: number = 200;

/** Hunger stat at or below which a hunger attention call fires. */
export const ATTENTION_HUNGER_THRESHOLD: number = 25;
/** Happiness stat at or below which an unhappiness attention call fires. */
export const ATTENTION_UNHAPPINESS_THRESHOLD: number = 40;
/** Energy stat at or below which a low_energy attention call fires. */
export const ATTENTION_ENERGY_THRESHOLD: number = 20;
/** Health stat at or below which a critical_health attention call fires. */
export const ATTENTION_HEALTH_THRESHOLD: number = 50;

/**
 * Cooldown ticks (100 × 3 s = 5 min) applied to a call type after it is answered.
 * Cooldowns only count down on active (non-idle) ticks. Must match Constants.kt (BUG-S06).
 */
export const ATTENTION_ANSWER_COOLDOWN_TICKS: number = 100;
/** Cooldown ticks (100 × 3 s = 5 min) applied to a call type after it expires unanswered. */
export const ATTENTION_EXPIRY_COOLDOWN_TICKS: number = 100;
/** Stat penalty applied to the relevant stat when an attention call expires. */
export const ATTENTION_EXPIRY_STAT_PENALTY: number = 10;

/** Happiness boost applied when a gift attention call is answered via praise(). */
export const GIFT_PRAISE_HAPPINESS_BOOST: number = 15;

/**
 * Active (non-idle, awake) ticks between "take a break" calls: 600 × 3 s = 30 min.
 * The timer only restarts when the break is actually taken (call answered via
 * praise()). Idle time pauses it; an ignored call re-fires after its expiry cooldown.
 */
export const BREAK_CALL_INTERVAL_TICKS: number = 600;
/** Happiness boost when a break call is answered via praise() — same as a gift. */
export const BREAK_PRAISE_HAPPINESS_BOOST: number = GIFT_PRAISE_HAPPINESS_BOOST;
/**
 * Length of the nap the pet takes when a break call is answered: 100 × 3 s = 5 min.
 * While napping every stat except energy is frozen (energy regenerates), the pet
 * keeps aging, and it can't be woken early — it wakes on its own when the timer runs out.
 */
export const BREAK_NAP_TICKS: number = 100;

// ---------------------------------------------------------------------------
// Care Mistakes constants
// ---------------------------------------------------------------------------

/**
 * Number of care mistakes in a single stage that are tolerated before the
 * evolution tier begins to be penalised.  0–CARE_MISTAKE_BEST_MAX = "best"
 * tier is still achievable (subject to careScore); above this the tier is
 * capped downward.
 */
export const CARE_MISTAKE_BEST_MAX: number = 3;

/**
 * Above this many per-stage care mistakes the maximum achievable evolution
 * tier is "low" (regardless of careScore).
 */
export const CARE_MISTAKE_MID_MAX: number = 6;

/**
 * Number of excess per-stage care mistakes (above CARE_MISTAKE_BEST_MAX)
 * required before any evolution delay is applied.  Mistakes ≤ BEST_MAX = no
 * delay; each mistake above this threshold adds CARE_MISTAKE_DAYS_PER_EXCESS
 * game-days to the evolution threshold for that stage.
 */
export const CARE_MISTAKE_DELAY_THRESHOLD: number = CARE_MISTAKE_BEST_MAX;

/**
 * Game-days added to the current stage's evolution threshold for each care
 * mistake above CARE_MISTAKE_DELAY_THRESHOLD (1 game-day = TICKS_PER_GAME_DAY_AWAKE ticks).
 */
export const CARE_MISTAKE_DAYS_PER_EXCESS: number = 1;

/**
 * Maximum total game-days of evolution delay regardless of how many care mistakes
 * have accumulated (caps at 9 game-days ≈ 1.5× the baby stage duration).
 */
export const CARE_MISTAKE_DELAY_MAX_DAYS: number = 9.0;

/**
 * Game-days between automatic forgiveness ticks — every this many game-days,
 * careMistakes is decremented by 1 (floored at 0).
 */
export const CARE_MISTAKE_FORGIVENESS_DAYS: number = 2.0;

/**
 * Amount by which careMistakes is decremented each time an attention call is
 * successfully answered (0.5 = two answered calls forgive one mistake).
 */
export const CARE_MISTAKE_ANSWER_CREDIT: number = 0.5;

/**
 * Lifetime care mistakes required to unlock the "secret_worst" evolution path
 * (equivalent to Oyajitchi / Bill in the original Tamagotchi).
 */
export const CARE_MISTAKE_SECRET_WORST_THRESHOLD: number = 10;

/**
 * Per-stage care mistakes must be exactly 0 AND careScore ≥ this value to
 * unlock the "secret_best" evolution path (equivalent to Mametchi).
 */
export const CARE_MISTAKE_SECRET_BEST_CARE_SCORE: number = 0.95;

/**
 * Lifetime care mistakes saturate the old-age risk factor at this value.
 * At lifetimeCareMistakes === CARE_MISTAKE_OLD_AGE_SATURATE, the mistakes
 * factor contributes its maximum (1.0) to the riskScore.
 */
export const CARE_MISTAKE_OLD_AGE_SATURATE: number = 20;

// Logarithmic random-chance tuning constants for probabilistic calls.
export const POOP_CALL_BASE_CHANCE: number = 0.03;
export const POOP_CALL_MAX_CHANCE: number = 0.12;
export const MISBEHAVIOUR_BASE_CHANCE: number = 0.005;
export const MISBEHAVIOUR_MAX_CHANCE: number = 0.08;
export const GIFT_BASE_CHANCE: number = 0.002;
export const GIFT_MAX_CHANCE: number = 0.05;
// Whim calls — fire at any stat level, unlike the need-based calls.
export const PLAY_CALL_BASE_CHANCE: number = 0.003;
export const PLAY_CALL_MAX_CHANCE: number = 0.04;
export const PAT_CALL_BASE_CHANCE: number = 0.004;
export const PAT_CALL_MAX_CHANCE: number = 0.05;
export const CRAVING_CALL_BASE_CHANCE: number = 0.003;
export const CRAVING_CALL_MAX_CHANCE: number = 0.04;
/** A craving never asks for a meal when hunger is already at or above this. */
const CRAVING_MEAL_MAX_HUNGER: number = 90;

/** Age in game days at which a senior pet may die of old age (365 game days = 1 in-game year). */
export const SENIOR_NATURAL_DEATH_AGE_DAYS: number = 365;
/** Base per-day probability of a senior dying of old age when all stats are optimal. */
export const OLD_AGE_DEATH_BASE_CHANCE_PER_DAY: number = 0.001;
/**
 * Risk multiplier applied to the base chance when all three longevity factors
 * (happiness, weight, discipline) are at their worst.
 * Final chance = BASE × (1 + MULTIPLIER × riskScore), where riskScore ∈ [0, 1].
 * Range: 0.1 % / day (perfect) → 1.0 % / day (neglected) at the onset age (day 365).
 */
export const OLD_AGE_DEATH_RISK_MULTIPLIER: number = 9;
/** Peak age in game days at which old-age death chance is capped (5 in-game years). */
export const OLD_AGE_DEATH_PEAK_AGE_DAYS: number = 1825;
/** Best-care (riskScore = 0) per-day death probability at peak age. */
export const OLD_AGE_DEATH_PEAK_BEST_CARE_CHANCE: number = 0.05;
/** Worst-care (riskScore = 1) per-day death probability at peak age. */
export const OLD_AGE_DEATH_PEAK_WORST_CARE_CHANCE: number = 0.10;
/**
 * Multiplier applied to the old-age death chance to get the per-day sickness
 * chance for senior pets.  Seniors are 3× more likely to fall ill than to die.
 */
export const OLD_AGE_SICK_CHANCE_MULTIPLIER: number = 3;
/**
 * A senior can only die of old age at a day boundary if it was sick at some
 * point in the game day just ended (`wasSickToday`). That roll uses
 * `min(1, OLD_AGE_SICK_DAY_DEATH_MULTIPLIER × computeOldAgeDeathChance(state))`.
 * Tuned so a perfect-care pet that only falls ill from the old-age sickness
 * roll survives from day 365 to day 730 about 50% of the time (50.2%).
 */
export const OLD_AGE_SICK_DAY_DEATH_MULTIPLIER: number = 10;

/**
 * Ticks elapsed while awake before the day timer advances by 1.0 (1 game day = 5 real minutes awake).
 * 5 min × 60 s ÷ 6 s/tick = 50 ticks.
 */
export const TICKS_PER_GAME_DAY_AWAKE: number = 5 * TICKS_PER_MINUTE;

/**
 * Ticks elapsed while sleeping before the day timer advances by 1.0 (≈ 4 min asleep = 1 day,
 * ~25% faster than awake).
 */
export const TICKS_PER_GAME_DAY_SLEEPING: number = Math.round(5 * TICKS_PER_MINUTE * 0.8);

// ---------------------------------------------------------------------------
// Types (ported from python/models.py)
// ---------------------------------------------------------------------------

/**
 * Runtime configuration passed into tick() on every game step.
 * Populated from VS Code settings so players can tune timing behaviour.
 */
export interface GameConfig {
  /** Whether the attention-call mechanic is active at all. */
  attentionCallsEnabled: boolean;
  /**
   * Divisor applied to the base and max logChance probabilities for all
   * probabilistic call spawns (poop, misbehaviour, gift).
   * fast=3.0, medium=4.5, slow=6.0 (doubled in v2.24.3 to halve call frequency).
   */
  attentionCallRateDivisor: number;
  /**
   * When true, developer mode is active:
   *   - Health is floored at 1 (the pet cannot die from stat decay or old age).
   *   - Aging is multiplied by devModeAgingMultiplier.
   *   - Deaths never update the high score.
   * Activated by setting codotchi.developerPasscode to "1234".
   */
  devMode: boolean;
  /**
   * Aging speed multiplier applied on top of the per-type agingMultiplier
   * when devMode is true. Default is 10 (10× faster than normal).
   */
  devModeAgingMultiplier: number;
  /**
   * Minimum health enforced when devMode is true.
   * Default 1 means the pet cannot die from stat decay or old age.
   * Set to 0 to allow the pet to die normally even in dev mode.
   */
  devModeHealthFloor: number;
  /**
   * When true, the pet can never die — the stat-decay death check and the
   * senior old-age death roll are both skipped, independent of devMode
   * (which also speeds up aging and is meant for testing, not permanent play).
   * Optional so existing config literals don't need it; absent means false.
   */
  immortal?: boolean;
  /**
   * Deathless mode (user setting): health is floored at 1 so the pet can't die
   * from neglect or sickness, but it still gets sick and can still die of old age.
   * Any tick with it on marks the pet "deathless" — off the leaderboard and high
   * score, and floored at 1 health, for life even if the setting is later
   * turned off. Optional; absent means false.
   */
  deathless?: boolean;
  /**
   * Social features (v2.36.0): CPU friends visit, the matchmaker arrives for
   * unmarried seniors. A dev-mode preview until release: only `true` turns it
   * on (absent means off). When off, no visits or proposals start and an
   * ongoing visit ends.
   */
  socialEnabled?: boolean;
}

/** Sensible defaults used when no explicit config is provided. */
export const DEFAULT_GAME_CONFIG: GameConfig = {
  attentionCallsEnabled:    true,
  attentionCallRateDivisor: 3.0,  // "fast"
  devMode:                  false,
  devModeAgingMultiplier:   10,
  devModeHealthFloor:       1,
  immortal:                 false,
  deathless:                false,
};

/**
 * Config used by the claude-codotchi Claude Code plugin. Looked up by
 * scripts/action.mjs, statusline.mjs, and the hooks via `LOCAL_PET_GAME_CONFIG
 * ?? DEFAULT_GAME_CONFIG` — the pet living in Claude's own chat is immortal.
 */
export const LOCAL_PET_GAME_CONFIG: GameConfig = {
  ...DEFAULT_GAME_CONFIG,
  immortal: true,
};

/**
 * Config for the standalone mobile app. Mobile differences belong here, not in
 * a forked engine. "Idle" on mobile means the app is closed, which `catchUp`
 * covers, so the foreground ticker always passes isIdle = false. While open
 * the pet ages at the IDE's pace: one game day per 15 minutes awake.
 */
export const MOBILE_GAME_CONFIG: GameConfig = {
  ...DEFAULT_GAME_CONFIG,
};

/** The developer passcode (the `developerPasscode` setting). */
export const DEVELOPER_PASSCODE = "1234";

/** Developer mode is on only when it's enabled *and* the passcode is right. */
export function isDevModeActive(enabled: boolean, passcode: string): boolean {
  return enabled && passcode === DEVELOPER_PASSCODE;
}

/** How often attention calls spawn: the `attentionCallRate` setting. */
export type AttentionCallRate = "fast" | "medium" | "slow";

/** Rate setting → `GameConfig.attentionCallRateDivisor`. Unknown values count as "fast". */
export const ATTENTION_CALL_RATE_DIVISORS: Readonly<Record<AttentionCallRate, number>> = {
  fast: 3.0, medium: 4.5, slow: 6.0,
};

/** The user settings a host reads to build a GameConfig. */
export interface GameSettings {
  attentionCalls: boolean;
  attentionCallRate: string;
  /** True only when developer mode is on *and* the passcode is right. */
  devMode: boolean;
  devModeAgingMultiplier: number;
  devModeHealthFloor: number;
  socialEnabled: boolean;
}

/** Build a GameConfig from host settings, clamping out-of-range values. */
export function buildGameConfig(s: GameSettings): GameConfig {
  return {
    attentionCallsEnabled:    s.attentionCalls,
    attentionCallRateDivisor: ATTENTION_CALL_RATE_DIVISORS[s.attentionCallRate as AttentionCallRate] ?? 3.0,
    devMode:                  s.devMode,
    devModeAgingMultiplier:   Math.max(1, s.devModeAgingMultiplier),
    devModeHealthFloor:       Math.max(0, Math.min(100, s.devModeHealthFloor)),
    socialEnabled:            s.socialEnabled,
  };
}

/** Per-type stat multipliers applied on top of base config constants. */
interface PetTypeModifiers {
  readonly hungerDecayMultiplier: number;
  readonly happinessDecayMultiplier: number;
  readonly baseHealth: number;
  readonly energyRegenMultiplier: number;
  /**
   * Average poop interval as a fraction of POOP_TICKS_INTERVAL (20 min).
   * 1.0 = every 20 min on average; 0.5 = every 10 min on average.
   * Must be in the range (0, 1].
   */
  readonly poopIntervalMultiplier: number;
  /**
   * Fractional jitter applied to the poop interval each time the pet poops.
   * The next interval is sampled as:
   *   base ± jitter × base   (uniform distribution, clamped to [1, base × 2])
   * 0.0 = perfectly regular; 0.9 = highly unpredictable.
   */
  readonly poopIntervalVolatility: number;
  /**
   * Multiplier applied to the dayTimer increment each tick (and in offline
   * decay).  Values > 1.0 make the pet age faster in real time; values < 1.0
   * make it age slower.  1.0 is the Codeling baseline.
   */
  readonly agingMultiplier: number;
}

const PET_TYPE_MODIFIERS: Record<string, PetTypeModifiers> = {
  /**
   * Codeling — balanced default.
   * Poops every ~15 min on average (0.75× baseline), moderate volatility.
   */
  codeling: {
    hungerDecayMultiplier: 1.0,
    happinessDecayMultiplier: 1.0,
    baseHealth: 100,
    energyRegenMultiplier: 1.0,
    poopIntervalMultiplier: 0.75,
    poopIntervalVolatility: 0.5,
    agingMultiplier: 1.0,
  },
  /**
   * Bytebug — eats fast, digests fast.
   * Poops every ~8 min on average (0.4× baseline), very high volatility —
   * could pop one in 2 min or not for 16 min.
   */
  bytebug: {
    hungerDecayMultiplier: 1.5,
    happinessDecayMultiplier: 1.0,
    baseHealth: 100,
    energyRegenMultiplier: 1.2,
    poopIntervalMultiplier: 0.4,
    poopIntervalVolatility: 0.8,
    agingMultiplier: 1.5,
  },
  /**
   * Pixelpup — active and social, irregular bathroom habits.
   * Poops every ~12 min on average (0.6× baseline), high volatility.
   */
  pixelpup: {
    hungerDecayMultiplier: 1.0,
    happinessDecayMultiplier: 1.5,
    baseHealth: 100,
    energyRegenMultiplier: 1.0,
    poopIntervalMultiplier: 0.6,
    poopIntervalVolatility: 0.7,
    agingMultiplier: 1.25,
  },
  /**
   * Shellscript — slow metabolism, very regular.
   * Poops every ~20 min on average (1.0× baseline), low volatility — almost
   * clockwork.
   */
  shellscript: {
    hungerDecayMultiplier: 0.8,
    happinessDecayMultiplier: 1.0,
    baseHealth: 120,
    energyRegenMultiplier: 1.0,
    poopIntervalMultiplier: 1.0,
    poopIntervalVolatility: 0.2,
    agingMultiplier: 0.75,
  },
};

/** All valid pet type identifiers. */
export const VALID_PET_TYPES: readonly string[] = Object.keys(PET_TYPE_MODIFIERS);

/** Life-stage names in order. */
export const STAGE_ORDER: readonly string[] = [
  "egg",
  "baby",
  "child",
  "teen",
  "adult",
  "senior",
];

/** Evolution character name lookup: petType → stage → tier → characterName. */
const EVOLUTION_CHARACTERS: Record<string, Record<string, Record<string, string>>> = {
  codeling: {
    baby: { best: "codeling_baby_a", mid: "codeling_baby_b", low: "codeling_baby_c", secret_best: "codeling_baby_a", secret_worst: "codeling_baby_c" },
    child: { best: "codeling_child_a", mid: "codeling_child_b", low: "codeling_child_c", secret_best: "codeling_child_a", secret_worst: "codeling_child_c" },
    teen: { best: "codeling_teen_a", mid: "codeling_teen_b", low: "codeling_teen_c", secret_best: "codeling_teen_a", secret_worst: "codeling_teen_c" },
    adult: { best: "codeling_adult_a", mid: "codeling_adult_b", low: "codeling_adult_c", secret_best: "codeling_adult_a", secret_worst: "codeling_adult_c" },
    senior: { best: "codeling_senior_a", mid: "codeling_senior_b", low: "codeling_senior_c", secret_best: "codeling_senior_a", secret_worst: "codeling_senior_c" },
  },
  bytebug: {
    baby: { best: "bytebug_baby_a", mid: "bytebug_baby_b", low: "bytebug_baby_c", secret_best: "bytebug_baby_a", secret_worst: "bytebug_baby_c" },
    child: { best: "bytebug_child_a", mid: "bytebug_child_b", low: "bytebug_child_c", secret_best: "bytebug_child_a", secret_worst: "bytebug_child_c" },
    teen: { best: "bytebug_teen_a", mid: "bytebug_teen_b", low: "bytebug_teen_c", secret_best: "bytebug_teen_a", secret_worst: "bytebug_teen_c" },
    adult: { best: "bytebug_adult_a", mid: "bytebug_adult_b", low: "bytebug_adult_c", secret_best: "bytebug_adult_a", secret_worst: "bytebug_adult_c" },
    senior: { best: "bytebug_senior_a", mid: "bytebug_senior_b", low: "bytebug_senior_c", secret_best: "bytebug_senior_a", secret_worst: "bytebug_senior_c" },
  },
  pixelpup: {
    baby: { best: "pixelpup_baby_a", mid: "pixelpup_baby_b", low: "pixelpup_baby_c", secret_best: "pixelpup_baby_a", secret_worst: "pixelpup_baby_c" },
    child: { best: "pixelpup_child_a", mid: "pixelpup_child_b", low: "pixelpup_child_c", secret_best: "pixelpup_child_a", secret_worst: "pixelpup_child_c" },
    teen: { best: "pixelpup_teen_a", mid: "pixelpup_teen_b", low: "pixelpup_teen_c", secret_best: "pixelpup_teen_a", secret_worst: "pixelpup_teen_c" },
    adult: { best: "pixelpup_adult_a", mid: "pixelpup_adult_b", low: "pixelpup_adult_c", secret_best: "pixelpup_adult_a", secret_worst: "pixelpup_adult_c" },
    senior: { best: "pixelpup_senior_a", mid: "pixelpup_senior_b", low: "pixelpup_senior_c", secret_best: "pixelpup_senior_a", secret_worst: "pixelpup_senior_c" },
  },
  shellscript: {
    baby: { best: "shellscript_baby_a", mid: "shellscript_baby_b", low: "shellscript_baby_c", secret_best: "shellscript_baby_a", secret_worst: "shellscript_baby_c" },
    child: { best: "shellscript_child_a", mid: "shellscript_child_b", low: "shellscript_child_c", secret_best: "shellscript_child_a", secret_worst: "shellscript_child_c" },
    teen: { best: "shellscript_teen_a", mid: "shellscript_teen_b", low: "shellscript_teen_c", secret_best: "shellscript_teen_a", secret_worst: "shellscript_teen_c" },
    adult: { best: "shellscript_adult_a", mid: "shellscript_adult_b", low: "shellscript_adult_c", secret_best: "shellscript_adult_a", secret_worst: "shellscript_adult_c" },
    senior: {
      best: "shellscript_senior_a",
      mid: "shellscript_senior_b",
      low: "shellscript_senior_c",
      secret_best: "shellscript_senior_a",
      secret_worst: "shellscript_senior_c",
    },
  },
};

// ---------------------------------------------------------------------------
// PetState interface — the single source of truth for in-memory pet state
// ---------------------------------------------------------------------------

/**
 * All valid attention call type identifiers.
 * A call of each type can be active at most once at any given time.
 */
export type AttentionCallType =
  | "hunger"
  | "unhappiness"
  | "poop"
  | "sick"
  | "low_energy"
  | "misbehaviour"
  | "gift"
  | "critical_health"
  | "play"
  | "pat"
  | "craving"
  | "break";

/** Every AttentionCallType, for code that needs to list them at runtime. */
export const ATTENTION_CALL_TYPES: readonly AttentionCallType[] = [
  "hunger", "unhappiness", "poop", "sick", "low_energy", "misbehaviour",
  "gift", "critical_health", "play", "pat", "craving", "break",
];

/** What a craving attention call asks for. */
export type CravingFood = "meal" | "snack";

/**
 * Full serialisable snapshot of the pet's state.
 *
 * All integer stats are in the range [0, 100] unless documented otherwise.
 * This interface is used for both the in-memory representation and
 * persistence via VS Code's globalState API.
 */
export interface PetState {
  // Identity
  readonly name: string;
  readonly petType: string;
  readonly spriteType: string;
  readonly color?: string;  // deprecated — kept for back-compat with old saves only

  // Core stats
  readonly hunger: number;
  readonly happiness: number;
  readonly discipline: number;
  readonly energy: number;
  readonly health: number;
  /** Valid range: [1, 99]. */
  readonly weight: number;
  readonly ageDays: number;

  // Life-cycle
  readonly stage: string;
  readonly character: string;
  readonly alive: boolean;
  readonly sick: boolean;
  readonly sleeping: boolean;

  // Derived display fields
  readonly mood: string;
  readonly sprite: string;
  readonly careScore: number;

  // Bookkeeping
  readonly ticksAlive: number;
  readonly poops: number;
  readonly ticksSinceLastPoop: number;
  /**
   * How many ticks must elapse after the last dropping before the next one.
   *
   * Sampled fresh each time the pet poops using the type's
   * `poopIntervalMultiplier` and `poopIntervalVolatility`.  Stored so the
   * value is stable between ticks (no re-roll every tick) and survives
   * serialisation.
   */
  readonly nextPoopIntervalTicks: number;
  readonly consecutiveSnacks: number;
  readonly hungerZeroTicks: number;
  readonly medicineDosesGiven: number;
  /**
   * True if the pet has been sick at any point in the current game day (from
   * any cause, even if cured since). Reset to the current `sick` value at each
   * day boundary. Old-age death is only rolled when this is true.
   */
  readonly wasSickToday: boolean;
  /**
   * Whole game day the pet must reach before it may evolve, or null when
   * nothing is held. Set when the pet reaches its evolution threshold while
   * sick or with a stat at 0 (see evolutionBlocked), so evolution waits for
   * the next day boundary instead of firing the moment the pet recovers.
   */
  readonly evolutionHeldUntilDay: number | null;

  /**
   * False from the egg until the player names the hatched pet (renamePet).
   * The webview asks for a name once the egg hatches; old saves count as named.
   */
  readonly nameChosen: boolean;

  /**
   * Monotonically-increasing fractional day counter.
   * `ageDays` is derived as `Math.floor(dayTimer)` each tick.
   * Advances by `1 / TICKS_PER_GAME_DAY_SLEEPING` per tick while sleeping,
   * or `1 / TICKS_PER_GAME_DAY_AWAKE` per tick while awake.
   */
  readonly dayTimer: number;

  // Care-quality accumulators
  readonly careScoreHungerSum: number;
  readonly careScoreHappinessSum: number;
  readonly careScoreHealthSum: number;
  readonly careScoreTicks: number;

  // Events emitted during the last action (cleared on each new action)
  readonly events: readonly string[];

  // Persistent rolling log of the last 20 events (survives across actions)
  readonly recentEventLog: readonly string[];

  /** Whether the IDE was idle on the previous tick (used to detect idle transition). */
  readonly wasIdle: boolean;

  /** Whether the IDE was in deep idle (≥10 min) on the previous tick. */
  readonly wasDeepIdle: boolean;

  /** Unix ms timestamp when this pet was first created (spawnedAt). */
  readonly spawnedAt: number;

  /**
   * Unix ms timestamp of the tick on which the pet died; 0 while alive.
   * Persisted so a leaderboard submission made after an IDE restart still
   * reports the real death time, not the time the IDE was reopened.
   */
  readonly diedAt: number;

  /** Meals given since the last completed normal sleep; persisted across hosts. */
  readonly mealsGivenThisCycle: number;

  /** Snacks placed since the last completed normal sleep. */
  readonly snacksGivenThisCycle: number;

  /** Snacks currently placed on the floor but not yet consumed. Resets to 0 when the webview reloads. */
  readonly snacksOnFloor: number;

  /** When true all tick-based changes (decay, aging, code activity) are frozen until resumed. */
  readonly paused: boolean;

  // ── Attention Call fields ────────────────────────────────────────────────

  /** The currently active attention call type, or null if none is active. */
  readonly activeAttentionCall: AttentionCallType | null;

  /** Number of active (non-idle) ticks elapsed since the current attention call fired. */
  readonly attentionCallActiveTicks: number;

  /** Per-type cooldown counters (ticks remaining). Decremented each tick. */
  readonly attentionCallCooldowns: Partial<Record<AttentionCallType, number>>;

  /**
   * Per-stage count of care mistakes (attention calls that expired unanswered).
   * Resets to 0 on every stage transition.  Used to gate/delay evolution and
   * select the evolution tier for the current stage.
   */
  readonly careMistakes: number;

  /**
   * Cumulative care mistakes across the pet's entire life — never resets.
   * Used for old-age death chance and secret character unlocks.
   */
  readonly lifetimeCareMistakes: number;

  /** Ticks the current poop(s) have remained uncleaned; resets to 0 when poops === 0. */
  readonly ticksWithUncleanedPoop: number;

  /** Consecutive active ticks spent at or above MAX_UNCLEANED_POOPS_BEFORE_SICK; frozen while idle or asleep, reset by clean(). */
  readonly poopOverLimitTicks: number;

  /** Ticks since the last misbehaviour attention call fired; used for log-chance formula. */
  readonly ticksSinceLastMisbehaviour: number;

  /** Ticks since the last gift attention call fired; used for log-chance formula. */
  readonly ticksSinceLastGift: number;

  /** Ticks since the last play attention call fired; used for log-chance formula. */
  readonly ticksSinceLastPlayCall: number;

  /** Ticks since the last pat attention call fired; used for log-chance formula. */
  readonly ticksSinceLastPatCall: number;

  /** Ticks since the last craving attention call fired; used for log-chance formula. */
  readonly ticksSinceLastCraving: number;

  /** Active, awake ticks since the last "take a break" call (BREAK_CALL_INTERVAL_TICKS). */
  readonly ticksSinceLastBreakCall: number;
  /** Ticks left in the break nap (BREAK_NAP_TICKS); 0 when not on a break nap. */
  readonly breakNapTicksRemaining: number;

  /** What the active craving call asks for; null when no craving call is active. */
  readonly cravingFood: CravingFood | null;

  // ── Leaderboard integrity (sticky: never cleared once set) ───────────────

  /** True once any tick has run with dev mode on — the pet can never go on the leaderboard. */
  readonly devModeEverUsed: boolean;

  /**
   * Local calendar date (YYYY-MM-DD) of the last daily age bump; null in saves
   * from before the feature. See applyDailyAgeBump().
   */
  readonly lastAgeBumpDate: string | null;

  /**
   * Why this pet can't go on the leaderboard, apart from dev mode: "tampered" (the saved
   * state failed its integrity seal) or "unverified" (loaded from a save written before
   * seals existed). "" when eligible.
   */
  readonly leaderboardIneligible: LeaderboardIneligibleReason;

  // ── Progression ──────────────────────────────────────────────────────────

  /** Save-format version (SCHEMA_VERSION). Old saves without it load as version 0 and are migrated. */
  readonly schemaVersion: number;
  /** XP earned by this pet; resets with each new egg. */
  readonly petXp: number;
  /** This pet's level (derived from petXp, stored for display). */
  readonly petLevel: number;
  /** The player's lifetime progression; carried over to the next pet by createPet(). */
  readonly trainer: TrainerProgress;
  /** This pet's daily challenges and streak; a new pet starts afresh. */
  readonly dailies: DailyChallenges;
  /** Boss Battles unlocked at level milestones and not yet beaten (boss ids, oldest first). */
  readonly pendingBosses: readonly string[];

  // ── Social (schemaVersion 2) ─────────────────────────────────────────────

  /** Family line: 1 for a fresh egg, parent's generation + 1 for an heir. */
  readonly generation: number;
  /** The friend visiting now, or the one that visited last; null until the first visit. */
  readonly friend: FriendPet | null;
  /** The pet's other friends (MAX_FRIENDS in all, counting `friend`), most recent first. */
  readonly otherFriends: readonly FriendPet[];
  /** The friend is on the canvas right now; null otherwise. */
  readonly visit: FriendVisit | null;
  /** Active ticks since the last visit started (VISIT_MIN_GAP_TICKS). */
  readonly ticksSinceLastVisit: number;
  /** Who this pet married; null while single. */
  readonly partner: PetIdentity | null;
  /** The egg left by a marriage; hatches as the next pet once this one dies. */
  readonly heirEgg: HeirEgg | null;
  /** dayTimer when the pet became a senior; null before then. Drives the matchmaker. */
  readonly seniorSinceDay: number | null;
  /** A marriage offer waiting for acceptProposal() / declineProposal(); null when none. */
  readonly proposal: Proposal | null;
  /** Active ticks before another proposal can be made after a decline. */
  readonly proposalCooldownTicks: number;
  /** Item ids the pet carries (ITEM_CATALOG), oldest first; at most MAX_ITEMS. */
  readonly items: readonly string[];
  /** Decoration item ids placed on the floor, oldest first; at most MAX_DECOR. */
  readonly decor: readonly string[];
  /** The animal that lives with this pet (COMPANION_BY_SPRITE); null when the character has none. */
  readonly companion: CompanionPet | null;
}

/** An animal living with the pet. It ages with the pet, never dies and has no buttons except "pet". */
export interface CompanionPet {
  readonly spriteType: string;
  readonly hunger: number;
  readonly happiness: number;
  /** Active ticks before petCompanion() works again. */
  readonly petCooldownTicks: number;
}

/** Who another (CPU) pet is: enough to draw it. */
export interface PetIdentity {
  readonly name: string;
  readonly spriteType: string;
  readonly petType: string;
}

/** The CPU friend that visits; friendship 0–100 (see FRIENDSHIP_LEVELS). */
export interface FriendPet extends PetIdentity {
  readonly friendship: number;
  readonly visits: number;
  /** dayTimer when this friend last visited; drives drifting away (FRIEND_DRIFT_DAYS). */
  readonly lastVisitDay?: number;
}

/** An ongoing visit. Play and gift can each be done once per visit. */
export interface FriendVisit {
  readonly ticksLeft: number;
  readonly played: boolean;
  readonly gifted: boolean;
  /** Item id the friend brought this visit, if any (drawn being dropped on arrival). */
  readonly broughtItem?: string;
  /** Ticks left of the visit-timer pause while a minigame with the friend runs (startFriendGame). */
  readonly gameTicks?: number;
}

/** The egg a married pet leaves for the next generation. */
export interface HeirEgg {
  readonly spriteType: string;
  readonly petType: string;
}

/** A marriage offer: from the friend (at Partner level) or a matchmaker's CPU match. */
export interface Proposal extends PetIdentity {
  readonly from: "friend" | "matchmaker";
}

/**
 * The player's lifetime progression. Survives pet death: hosts pass the old
 * pet's `trainer` into createPet() when a new egg starts.
 */
export interface TrainerProgress {
  readonly xp: number;
  readonly level: number;
  /** Ids of unlocked achievements (see ACHIEVEMENTS), in unlock order. */
  readonly achievements: readonly string[];
  /** Lifetime counters that drive the achievements (keys: AchievementCounter). */
  readonly counters: Readonly<Record<string, number>>;
  /** Local date (YYYY-MM-DD) the daily XP buckets belong to. */
  readonly xpDay: string;
  /** XP earned today per daily-capped source (see XP_DAILY_CAPS). */
  readonly xpToday: Readonly<Record<string, number>>;
  /** Local clock hour (YYYY-MM-DDTHH) the hourly XP buckets belong to. */
  readonly xpHour: string;
  /** XP earned this hour per hourly-capped source (see XP_HOURLY_CAPS). */
  readonly xpThisHour: Readonly<Record<string, number>>;
  readonly scoopCoins: number;
  readonly coinDay: string;
  readonly coinsToday: Readonly<Record<string, number>>;
  readonly shopOwned?: readonly string[];
  readonly lastShopToyAt?: number;
  readonly shopEnergyUse?: string;
  readonly wornHat?: string;
  /** Owned toys and decorations out on the stage, in placement order (see MAX_STAGE_TOYS, MAX_DECOR). */
  readonly placedItems?: readonly string[];
  /** Wear on each owned toy or decoration, set the first time it goes on the stage. */
  readonly itemWear?: Readonly<Record<string, ItemWear>>;
  /** Toys and decorations that broke; buy one again in the shop to replace it. */
  readonly brokenItems?: readonly string[];
}

/** How long an owned toy or decoration lasts: whichever runs out first breaks it. */
export interface ItemWear {
  /** Wall-clock ms when it breaks. */
  readonly breakAt: number;
  /** Game days on the stage left before it breaks. */
  readonly daysLeft: number;
}

/** A pet's daily challenges (see DAILY_CHALLENGES) and its streak. */
export interface DailyChallenges {
  /** Local date (YYYY-MM-DD) the picks belong to; "" before the first roll. */
  readonly day: string;
  /** Today's challenge ids: one coder, one keeper, one wildcard. */
  readonly picks: readonly string[];
  /** Trainer counters when the day started; progress is measured from these. */
  readonly baseline: Readonly<Record<string, number>>;
  /** Ids of today's completed challenges. */
  readonly done: readonly string[];
  /** Weekdays in a row with all three done (weekends neither break nor extend it). */
  readonly streak: number;
  /** Last day (YYYY-MM-DD) the streak was extended. */
  readonly streakDay: string;
}

/** Reasons (besides dev mode) a pet can't be submitted to the leaderboard. */
export type LeaderboardIneligibleReason = "" | "tampered" | "unverified" | "deathless";

/** True once this pet has lived in deathless mode (it can't reach the leaderboard or high score). */
export function isDeathlessPet(state: PetState): boolean {
  return state.leaderboardIneligible === "deathless";
}

/**
 * Mark a pet as having used deathless mode. Sticky; a "tampered" mark wins since
 * it is the stronger reason. Returns the same object when nothing changes.
 */
export function markDeathless(state: PetState): PetState {
  if (state.leaderboardIneligible === "deathless" || state.leaderboardIneligible === "tampered") {
    return state;
  }
  return { ...state, leaderboardIneligible: "deathless" };
}

// ---------------------------------------------------------------------------
// HighScore — persisted record of the best run
// ---------------------------------------------------------------------------

/**
 * Summary of the best run ever recorded for this installation.
 * Compared by ageDays; ties broken by real-world elapsed time (longer wins).
 */
export interface HighScore {
  /** In-game days lived (primary sort key). */
  readonly ageDays: number;
  readonly name: string;
  readonly stage: string;
  readonly petType: string;
  readonly color?: string;  // deprecated — kept for back-compat with old saves only
  /** Unix ms when the pet was created. */
  readonly spawnedAt: number;
  /** Unix ms when the pet died (used to compute real elapsed time). */
  readonly diedAt: number;
}

// ---------------------------------------------------------------------------
// Helper — pure stat math
// ---------------------------------------------------------------------------

/**
 * Clamp a value to the closed interval [minimum, maximum].
 *
 * @param value - The value to clamp.
 * @param minimum - The lower bound (inclusive).
 * @param maximum - The upper bound (inclusive).
 * @returns The clamped value.
 */
function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

/**
 * Clamp a standard 0–100 stat.
 *
 * @param value - The stat value to clamp.
 * @returns Value clamped to [STAT_MIN, STAT_MAX].
 */
function clampStat(value: number): number {
  return clamp(value, STAT_MIN, STAT_MAX);
}

/**
 * Clamp weight to its valid range [WEIGHT_MIN, WEIGHT_MAX].
 *
 * @param value - The weight value to clamp.
 * @returns Value clamped to [WEIGHT_MIN, WEIGHT_MAX].
 */
function clampWeight(value: number): number {
  return clamp(value, WEIGHT_MIN, WEIGHT_MAX);
}

/**
 * Logarithmic probability helper for probabilistic attention calls.
 *
 * Returns min(max, base × ln(ticksSinceLast + e)).
 * The probability grows slowly as more ticks pass without the call firing.
 *
 * @param ticksSinceLast - Ticks since the last instance of this event.
 * @param base - Scaling factor (slope of the log curve).
 * @param max - Maximum probability (hard cap).
 * @returns Probability in the range [0, max].
 */
function logChance(ticksSinceLast: number, base: number, max: number): number {
  return Math.min(max, base * Math.log(ticksSinceLast + Math.E));
}

/**
 * Decide what a craving call asks for, or null if the pet shouldn't crave now.
 *
 * Asks for a meal instead of a snack once another snack would be risky or
 * impossible (2+ snacks in a row — the next one would count towards
 * MAX_CONSECUTIVE_SNACKS_BEFORE_SICK — or the snack caps are used up), so a
 * craving never asks for something that makes the pet sick. Otherwise it's a
 * 50/50 pick.
 *
 * @param state - Pet state entering the tick (snack counters).
 * @param hunger - Hunger after this tick's decay.
 * @param sick - Sickness after this tick's updates.
 * @returns The craved food, or null when no craving should fire.
 */
function pickCravingFood(state: PetState, hunger: number, sick: boolean): CravingFood | null {
  if (sick || hunger >= STAT_MAX) return null;
  const snackBlocked = state.consecutiveSnacks >= 2 ||
    state.snacksGivenThisCycle >= (state.spriteType === "stu" ? 15 : SNACK_MAX_PER_CYCLE) ||
    state.snacksOnFloor >= maxFloorSnacks(state.spriteType);
  const mealPointless = hunger >= CRAVING_MEAL_MAX_HUNGER ||
    state.mealsGivenThisCycle >= (state.spriteType === "stu" ? 10 : FEED_MEAL_MAX_PER_CYCLE);
  if (snackBlocked) return mealPointless ? null : "meal";
  if (mealPointless) return "snack";
  return Math.random() < 0.5 ? "snack" : "meal";
}

/**
 * Sample the next poop interval (in ticks) for a given pet type.
 *
 * The interval is drawn from a uniform distribution centred on the type's
 * average interval, with a ± spread determined by `poopIntervalVolatility`:
 *
 *   base = POOP_TICKS_INTERVAL × poopIntervalMultiplier
 *   jitter = base × poopIntervalVolatility
 *   result = uniform(base − jitter, base + jitter), clamped to [1, POOP_TICKS_INTERVAL]
 *
 * A volatility of 0 gives perfectly regular intervals; a volatility of 0.9
 * means the next dropping could arrive almost immediately or be delayed by
 * nearly twice the average.
 *
 * @param petType - The pet type identifier.
 * @returns An integer number of ticks until the next dropping.
 */
export function sampleNextPoopInterval(petType: string): number {
  const mods = PET_TYPE_MODIFIERS[petType] ?? PET_TYPE_MODIFIERS.codeling;
  const base = POOP_TICKS_INTERVAL * mods.poopIntervalMultiplier;
  const jitter = base * mods.poopIntervalVolatility;
  // uniform in [base - jitter, base + jitter]
  const raw = base - jitter + Math.random() * 2 * jitter;
  return Math.max(1, Math.min(POOP_TICKS_INTERVAL, Math.round(raw)));
}

// ---------------------------------------------------------------------------
// Derived-field helpers
// ---------------------------------------------------------------------------

/**
 * Derive a mood label from current stats.
 *
 * @param hunger - Current hunger stat.
 * @param happiness - Current happiness stat.
 * @param health - Current health stat.
 * @param sleeping - Whether the pet is sleeping.
 * @returns One of: "sleeping" | "sick" | "sad" | "neutral" | "happy".
 */
export function moodFromStats(
  hunger: number,
  happiness: number,
  health: number,
  sleeping: boolean
): string {
  if (sleeping) {
    return "sleeping";
  }
  if (health < 30) {
    return "sick";
  }
  if (hunger < HUNGER_CRITICAL_THRESHOLD) {
    return "sad";
  }
  if (happiness < HAPPINESS_CRITICAL_THRESHOLD) {
    return "sad";
  }
  if (happiness >= 70 && hunger >= 50) {
    return "happy";
  }
  return "neutral";
}

/**
 * Return the evolution tier string for the given care score (no mistake override).
 *
 * @param careScore - The accumulated care quality score (0.0–1.0).
 * @returns One of: "best" | "mid" | "low".
 */
export function tierFromCareScore(careScore: number): string {
  if (careScore >= CARE_SCORE_BEST_TIER_THRESHOLD) {
    return "best";
  }
  if (careScore >= CARE_SCORE_MID_TIER_THRESHOLD) {
    return "mid";
  }
  return "low";
}

/**
 * Return the full evolution tier, applying the care-mistakes override on top of
 * the care-score tier.  This is the authoritative function for all evolution
 * character selection.
 *
 * Priority (highest to lowest):
 *   1. secret_worst — lifetimeCareMistakes ≥ CARE_MISTAKE_SECRET_WORST_THRESHOLD
 *   2. secret_best  — careMistakes === 0 AND careScore ≥ CARE_MISTAKE_SECRET_BEST_CARE_SCORE
 *   3. low          — careMistakes > CARE_MISTAKE_MID_MAX  (cap: cannot be best or mid)
 *   4. mid          — careMistakes > CARE_MISTAKE_BEST_MAX AND score tier would be "best"
 *   5. score tier   — otherwise falls through to careScore-derived tier
 *
 * @param careScore           - Per-stage accumulated care score (0.0–1.0).
 * @param careMistakes        - Per-stage mistakes counter (resets on evolution).
 * @param lifetimeCareMistakes - Total lifetime mistakes (never resets).
 * @returns One of: "secret_best" | "secret_worst" | "best" | "mid" | "low".
 */
export function tierFromState(
  careScore: number,
  careMistakes: number,
  lifetimeCareMistakes: number
): string {
  // Secret worst: lifetime neglect overwhelming enough to unlock the "bad" secret path
  if (lifetimeCareMistakes >= CARE_MISTAKE_SECRET_WORST_THRESHOLD) {
    return "secret_worst";
  }
  // Secret best: flawless stage AND excellent care score
  if (careMistakes === 0 && careScore >= CARE_MISTAKE_SECRET_BEST_CARE_SCORE) {
    return "secret_best";
  }
  // Standard tier with downward cap from per-stage mistakes
  const scoreTier = tierFromCareScore(careScore);
  if (careMistakes > CARE_MISTAKE_MID_MAX) {
    return "low";
  }
  if (careMistakes > CARE_MISTAKE_BEST_MAX && scoreTier === "best") {
    return "mid";
  }
  return scoreTier;
}

/**
 * Resolve the character name for a pet type at a given stage using the full
 * tier resolution (care score + care mistakes + lifetime mistakes).
 *
 * @param petType              - The pet type identifier.
 * @param stage                - The life stage name.
 * @param careScore            - The accumulated care quality score (0.0–1.0).
 * @param careMistakes         - Per-stage mistakes counter.
 * @param lifetimeCareMistakes - Lifetime mistakes counter.
 * @returns The character name string.
 */
export function characterForStage(
  petType: string,
  stage: string,
  careScore: number,
  careMistakes: number = 0,
  lifetimeCareMistakes: number = 0
): string {
  const tier = tierFromState(careScore, careMistakes, lifetimeCareMistakes);
  return EVOLUTION_CHARACTERS[petType][stage][tier];
}

/**
 * Compute the weighted care quality score for a state.
 *
 * Returns 0.5 (neutral) if no ticks have been accumulated yet.
 *
 * @param state - The pet state to evaluate.
 * @returns Care score in the range 0.0–1.0.
 */
export function computeCareScore(state: PetState): number {
  if (state.careScoreTicks === 0) {
    return 0.5;
  }
  const averageHunger = state.careScoreHungerSum / state.careScoreTicks;
  const averageHappiness = state.careScoreHappinessSum / state.careScoreTicks;
  const averageHealth = state.careScoreHealthSum / state.careScoreTicks;
  const cleanlinessNormalised = clampStat(100 - state.poops * 20) / STAT_MAX;

  return (
    CARE_SCORE_HUNGER_WEIGHT * (averageHunger / STAT_MAX) +
    CARE_SCORE_HAPPINESS_WEIGHT * (averageHappiness / STAT_MAX) +
    CARE_SCORE_DISCIPLINE_WEIGHT * (state.discipline / STAT_MAX) +
    CARE_SCORE_CLEANLINESS_WEIGHT * cleanlinessNormalised +
    CARE_SCORE_HEALTH_WEIGHT * (averageHealth / STAT_MAX)
  );
}

/**
 * Return a human-readable care tier label for a given care score.
 *
 * @param careScore - The accumulated care quality score (0.0–1.0).
 * @returns One of: "Excellent" | "Good" | "Poor".
 */
export function careTierLabel(careScore: number): string {
  const tier = tierFromCareScore(careScore);
  const labels: Record<string, string> = { best: "Excellent", mid: "Good", low: "Poor" };
  return labels[tier];
}

/** Plain post-mortem care score, only for an old-age death (including reloaded saves). */
export function oldAgeCareScore(state: PetState): number | null {
  if (state.alive || !state.recentEventLog.includes("died_of_old_age")) { return null; }
  return Math.round(computeCareScore(state) * 100);
}

// ---------------------------------------------------------------------------
// Sprite type — randomly assigned at hatch
// ---------------------------------------------------------------------------

/**
 * Animals in the random rotation pool at pet creation.
 * All entries have equal probability (1 / ROTATION_ANIMALS.length each).
 * Note: some rotation animals (dog, snake, sheep) are also zodiac animals —
 * they remain accessible via zodiac character codes too.
 */
export const ROTATION_ANIMALS = [
  "cat", "dog", "snake", "sheep", "classic",
  "kangaroo", "dragon",
] as const;

/**
 * All valid sprite type keys: the 12 Chinese zodiac animals (reachable via
 * character code only), the rotation pool, and the custom characters.
 */
export type SpriteType =
  | "rat" | "ox" | "tiger" | "rabbit" | "dragon" | "snake"
  | "horse" | "sheep" | "monkey" | "rooster" | "dog" | "pig"
  | typeof ROTATION_ANIMALS[number]
  | "tim" | "testsprite" | "stu";

/**
 * Sample a random sprite type at pet creation.
 * Each entry in ROTATION_ANIMALS has equal probability.
 */
export function randomSpriteType(): string {
  return ROTATION_ANIMALS[Math.floor(Math.random() * ROTATION_ANIMALS.length)];
}

// ---------------------------------------------------------------------------
// Factory — create a new pet
// ---------------------------------------------------------------------------

/**
 * Create a brand-new pet state at stage "egg" with default stats.
 *
 * @param name - The player-chosen name for the pet.
 * @param petType - One of the valid pet type identifiers.
 * @param unlockedCharacter - spriteType of a custom character to force (e.g. "tim"), or null for random.
 *   When provided, the forced name must be resolved by the caller or registry before passing `name`.
 * @param trainer - The previous pet's trainer progress, so XP and achievements carry over; null starts fresh.
 * @param lineage - Family line for an heir (see hatchHeir); null starts generation 1.
 * @returns A freshly initialised PetState.
 */
export function createPet(
  name: string, petType: string, unlockedCharacter: string | null = null,
  trainer: TrainerProgress | null = null, lineage: { generation: number } | null = null,
): PetState {
  const modifiers = PET_TYPE_MODIFIERS[petType] ?? PET_TYPE_MODIFIERS.codeling;
  const baseHealth = modifiers.baseHealth;
  const resolvedName   = name;
  const resolvedSprite = unlockedCharacter ?? randomSpriteType();

  const partial: Omit<PetState, "mood" | "sprite" | "careScore"> = {
    name: resolvedName,
    petType,
    spriteType: resolvedSprite,
    // A new pet is an egg, and an egg's needs stay full until it hatches (keepEggFull)
    hunger: STAT_MAX,
    happiness: STAT_MAX,
    discipline: 50,
    energy: STAT_MAX,
    health: baseHealth,
    weight: 40,
    ageDays: 0,
    stage: "egg",
    character: "",
    alive: true,
    sick: false,
    sleeping: false,
    ticksAlive: 0,
    poops: 0,
    ticksSinceLastPoop: 0,
    nextPoopIntervalTicks: sampleNextPoopInterval(petType),
    consecutiveSnacks: 0,
    hungerZeroTicks: 0,
    medicineDosesGiven: 0,
    wasSickToday: false,
    evolutionHeldUntilDay: null,
    nameChosen: false,
    careScoreHungerSum: 0,
    careScoreHappinessSum: 0,
    careScoreHealthSum: 0,
    careScoreTicks: 0,
    events: [],
    recentEventLog: [],
    wasIdle: false,
    wasDeepIdle: false,
    spawnedAt: Date.now(),
    diedAt: 0,
    mealsGivenThisCycle: 0,
    snacksGivenThisCycle: 0,
    snacksOnFloor: 0,
    paused: false,
    dayTimer: 0,
    activeAttentionCall: null,
    attentionCallActiveTicks: 0,
    attentionCallCooldowns: {},
    careMistakes: 0,
    lifetimeCareMistakes: 0,
    ticksWithUncleanedPoop: 0,
    poopOverLimitTicks: 0,
    ticksSinceLastMisbehaviour: 0,
    ticksSinceLastGift: 0,
    ticksSinceLastPlayCall: 0,
    ticksSinceLastPatCall: 0,
    ticksSinceLastCraving: 0,
    ticksSinceLastBreakCall: 0,
    breakNapTicksRemaining: 0,
    cravingFood: null,
    devModeEverUsed: false,
    lastAgeBumpDate: localDateKey(Date.now()),
    leaderboardIneligible: "",
    schemaVersion: SCHEMA_VERSION,
    petXp: 0,
    petLevel: 1,
    trainer: trainer ?? createTrainer(),
    dailies: createDailies(),
    pendingBosses: [],
    generation: Math.max(1, Math.floor(lineage?.generation ?? 1)),
    friend: null,
    otherFriends: [],
    visit: null,
    ticksSinceLastVisit: 0,
    partner: null,
    heirEgg: null,
    seniorSinceDay: null,
    proposal: null,
    proposalCooldownTicks: 0,
    items: [],
    decor: [],
    companion: newCompanionFor(resolvedSprite),
  };

  return withDerivedFields(partial);
}

// ---------------------------------------------------------------------------
// Internal — attach derived fields (mood, sprite, careScore)
// ---------------------------------------------------------------------------

/**
 * Attach derived display fields to a partial state object.
 *
 * @param partial - State without mood, sprite, or careScore.
 * @returns Complete PetState with all derived fields populated.
 */
function withDerivedFields(
  partial: Omit<PetState, "mood" | "sprite" | "careScore">
): PetState {
  const careScore = computeCareScore(partial as PetState);
  const mood = moodFromStats(partial.hunger, partial.happiness, partial.health, partial.sleeping);
  const sprite = `${partial.stage}_${mood}`;
  // Append current events to the rolling log (capped at RECENT_EVENT_LOG_MAX)
  // Silent events (display-suppressed) are excluded from the persistent log.
  const SILENT_EVENTS = new Set(["game_paused", "game_resumed", "snack_placed"]);
  const loggableEvents = (partial.events as string[]).filter(e => !SILENT_EVENTS.has(e));
  const newLog = loggableEvents.length > 0
    ? [...(partial.recentEventLog as string[]), ...loggableEvents].slice(-RECENT_EVENT_LOG_MAX)
    : partial.recentEventLog;
  return { ...partial, careScore: Math.round(careScore * 10000) / 10000, mood, sprite, recentEventLog: newLog };
}

// ---------------------------------------------------------------------------
// Weight tier helpers
// ---------------------------------------------------------------------------

/**
 * Return the weight tier for a given weight value.
 *  0 = too skinny (<17), 1 = normal (17–50), 2 = slightly fat (51–80), 3 = overweight (>80)
 */
function weightTierOf(w: number): number {
  if (w > WEIGHT_OVERWEIGHT_THRESHOLD)   { return 3; }
  if (w > WEIGHT_SLIGHTLY_FAT_THRESHOLD) { return 2; }
  if (w < WEIGHT_HAPPINESS_LOW_THRESHOLD) { return 0; }
  return 1;
}

/**
 * Compare the weight tiers before and after a change and push crossing events
 * onto the provided events array.
 */
function checkWeightTierEvents(prev: number, next: number, events: string[]): void {
  const pt = weightTierOf(prev);
  const nt = weightTierOf(next);
  if (pt === nt) { return; }
  if (nt === 3)              { events.push("weight_became_overweight"); }
  else if (nt === 2 && pt < 2) { events.push("weight_became_slightly_fat"); }
  else if (nt === 0)         { events.push("weight_became_too_skinny"); }
  else if (pt === 3)         { events.push("weight_no_longer_overweight"); }
  else if (pt === 0)         { events.push("weight_no_longer_too_skinny"); }
}

// ---------------------------------------------------------------------------
// Tick — advance game state by one step
// ---------------------------------------------------------------------------

/** Local calendar date of a timestamp as YYYY-MM-DD. */
export function localDateKey(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number): string => (n < 10 ? "0" : "") + n;
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}

/**
 * Daily age bump: the first tick on a new local calendar day adds one day to
 * dayTimer and drops the fraction (8.5 → 9.0), so idle pets still age. Only one
 * bump however many days were missed. Saves from before the feature
 * (lastAgeBumpDate null) just record today. Emits "aged_overnight".
 */
export function applyDailyAgeBump(state: PetState, nowMs: number = Date.now()): PetState {
  if (!state.alive || state.paused) { return state; }
  const today = localDateKey(nowMs);
  if (state.lastAgeBumpDate === today) { return state; }
  if (state.lastAgeBumpDate === null || state.lastAgeBumpDate === undefined) {
    return { ...state, lastAgeBumpDate: today };
  }
  const dayTimer = Math.floor(state.dayTimer + 1);
  const careMistakes = Math.floor(dayTimer / CARE_MISTAKE_FORGIVENESS_DAYS) >
                       Math.floor(state.dayTimer / CARE_MISTAKE_FORGIVENESS_DAYS)
    ? Math.max(0, state.careMistakes - 1) : state.careMistakes;
  return {
    ...state,
    dayTimer,
    ageDays: dayTimer,
    careMistakes,
    lastAgeBumpDate: today,
    events: [...state.events, "aged_overnight"],
  };
}

/**
 * Advance the pet's game state by one tick (TICK_INTERVAL_SECONDS real seconds).
 *
 * Applies:
 *  - Stat decay (hunger, happiness while awake; energy regen while sleeping)
 *  - Poop accumulation
 *  - Sickness from a dirty environment
 *  - Starvation health damage
 *  - Happiness-critical health drain
 *  - Sickness health drain
 *  - Death check
 *  - Care-score accumulation
 *  - Stage progression
 *
 * @param state - The current pet state.
 * @returns A new PetState after one tick.
 */
/**
 * An egg has no needs: hunger, happiness and energy stay at STAT_MAX until it
 * hatches, so the baby starts full. Applied after every tick and offline
 * catch-up; the egg can't be fed (feedMeal / startSnack / food items refuse).
 */
export function keepEggFull(state: PetState): PetState {
  if (state.stage !== "egg" || !state.alive) { return state; }
  if (state.hunger === STAT_MAX && state.happiness === STAT_MAX && state.energy === STAT_MAX) { return state; }
  const mood = moodFromStats(STAT_MAX, STAT_MAX, state.health, state.sleeping);
  return { ...state, hunger: STAT_MAX, happiness: STAT_MAX, energy: STAT_MAX, mood, sprite: `${state.stage}_${mood}` };
}

/** Longest pet name, the same as the setup screen's old name box. */
export const PET_NAME_MAX_LENGTH = 16;

/**
 * Name (or rename) the pet. The webview asks once the egg hatches; the
 * terminal plugins' rename command uses it too. A blank name keeps the
 * current one but still counts as chosen.
 */
export function renamePet(state: PetState, name: string): PetState {
  const chosen = (name ?? "").trim().slice(0, PET_NAME_MAX_LENGTH) || state.name;
  return withDerivedFields({ ...state, name: chosen, nameChosen: true, events: ["renamed"] });
}

export function tick(state: PetState, isIdle: boolean = false, isDeepIdle: boolean = false, config: GameConfig = DEFAULT_GAME_CONFIG, nowMs: number = Date.now()): PetState {
  return keepEggFull(tickStep(state, isIdle, isDeepIdle, config, nowMs));
}

function tickStep(state: PetState, isIdle: boolean, isDeepIdle: boolean, config: GameConfig, nowMs: number): PetState {
  const bumped = applyDailyAgeBump(state, nowMs);
  const agedOvernight = bumped.dayTimer !== state.dayTimer;
  state = bumped;
  let next = tickCompanion(tickSocial(state, tickCore(state, isIdle, isDeepIdle, config), isIdle, isDeepIdle, config), isIdle, isDeepIdle);
  next = tickStageItems(state, next, nowMs);
  if (agedOvernight && !next.events.includes("aged_overnight")) {
    next = { ...next, events: [...next.events, "aged_overnight"] };
  }
  if (next.events.some((e) => e.startsWith("evolved_to_"))) { next = awardXp(next, "evolve"); }
  if (next.events.includes("friend_made")) { next = awardXp(next, "befriend"); }
  if (next.events.includes("best_friends")) { next = awardXp(next, "best_friend"); }
  return next;
}

function tickCore(state: PetState, isIdle: boolean, isDeepIdle: boolean, config: GameConfig): PetState {
  if (!state.alive) {
    return state;
  }
  if (state.paused) {
    return state.events.length > 0 ? { ...state, events: [] } : state;
  }
  // Any tick in dev mode (faster aging, health floor) bars this pet from the leaderboard for life.
  if (config.devMode && !state.devModeEverUsed) {
    state = { ...state, devModeEverUsed: true };
  }
  if (config.deathless) {
    state = markDeathless(state);
  }
  const modifiers = PET_TYPE_MODIFIERS[state.petType] ?? PET_TYPE_MODIFIERS.codeling;
  if (state.breakNapTicksRemaining > 0) {
    return tickBreakNap(state, isIdle, isDeepIdle, config, modifiers);
  }
  const events: string[] = [];
  let hunger: number = state.hunger;
  let happiness: number = state.happiness;
  let energy: number = state.energy;
  let health: number = state.health;
  let weight: number = state.weight;
  let poops: number = state.poops;
  let ticksSinceLastPoop: number = state.ticksSinceLastPoop;
  let nextPoopIntervalTicks: number = state.nextPoopIntervalTicks;
  let hungerZeroTicks: number = state.hungerZeroTicks;
  let sick: boolean = state.sick;
  let tookDamageThisTick: boolean = false;
  let alive: boolean = state.alive;
  let sleeping: boolean = state.sleeping;
  let ageDays: number = state.ageDays;
  const ticksAlive = state.ticksAlive + 1;

  // Attention call mutable state
  let activeAttentionCall: AttentionCallType | null = state.activeAttentionCall;
  let attentionCallActiveTicks: number = state.attentionCallActiveTicks;
  let attentionCallCooldowns: Partial<Record<AttentionCallType, number>> = { ...state.attentionCallCooldowns };
  let careMistakes: number = state.careMistakes;
  let lifetimeCareMistakes: number = state.lifetimeCareMistakes;
  let ticksWithUncleanedPoop: number = state.ticksWithUncleanedPoop;
  let poopOverLimitTicks: number = state.poopOverLimitTicks;
  let ticksSinceLastMisbehaviour: number = state.ticksSinceLastMisbehaviour;
  let ticksSinceLastGift: number = state.ticksSinceLastGift;
  let ticksSinceLastPlayCall: number = state.ticksSinceLastPlayCall;
  let ticksSinceLastPatCall: number = state.ticksSinceLastPatCall;
  let ticksSinceLastCraving: number = state.ticksSinceLastCraving;
  let ticksSinceLastBreakCall: number = state.ticksSinceLastBreakCall;
  let cravingFood: CravingFood | null = state.cravingFood;

  // Capture sleeping state at tick entry so day-timer uses it even if auto-wake fires mid-tick
  const sleepingAtTickStart = sleeping;

  // Stat decay — each stat fires on its own tick interval derived from its multiplier.
  // Base interval: DECAY_TICK_INTERVAL ticks (every 9 real-world seconds at 3s/tick).
  // A higher multiplier shortens the interval (faster decay); lower multiplier lengthens it.
  // Idle: each stat's effective interval is scaled up by IDLE_DECAY_TICK_DIVISOR (same proportional slowdown).
  // Aging uses the shared decayThisTick gate (unaffected by per-type multipliers).
  const weightHappinessMult = (state.weight > WEIGHT_HAPPINESS_HIGH_THRESHOLD || state.weight < WEIGHT_HAPPINESS_LOW_THRESHOLD)
    ? WEIGHT_HAPPINESS_DEBUFF_MULTIPLIER : 1.0;

  const hungerInterval    = Math.round(DECAY_TICK_INTERVAL / modifiers.hungerDecayMultiplier);
  const happinessInterval = Math.round(DECAY_TICK_INTERVAL / (modifiers.happinessDecayMultiplier * weightHappinessMult));
  const energyInterval    = DECAY_TICK_INTERVAL; // energy has no per-type multiplier

  const hungerDecayTick    = !isIdle
    ? (ticksAlive % hungerInterval === 0)
    : (ticksAlive % (hungerInterval * IDLE_DECAY_TICK_DIVISOR) === 0);
  const happinessDecayTick = !isIdle
    ? (ticksAlive % happinessInterval === 0)
    : (ticksAlive % (happinessInterval * IDLE_DECAY_TICK_DIVISOR) === 0);
  const energyDecayTick    = !isIdle
    ? (ticksAlive % energyInterval === 0)
    : (ticksAlive % (energyInterval * IDLE_DECAY_TICK_DIVISOR) === 0);

  // Shared gate for aging (unaffected by per-type multipliers).
  // Uses AGING_TICK_INTERVAL (3 ticks = 9 s) which is independent of the
  // stat-decay interval so the two rates can be tuned separately.
  const decayThisTick = (ticksAlive % AGING_TICK_INTERVAL === 0) &&
    (!isIdle || (ticksAlive % IDLE_DECAY_TICK_DIVISOR === 0));
  if (!state.wasIdle && isIdle) {
    events.push("went_idle");
  }
  if (!state.wasDeepIdle && isDeepIdle) {
    events.push("went_deep_idle");
  }

  if (config.attentionCallsEnabled) {
  // ── Step 0: Maintain log counters (active ticks only) ────────────────────
  // Idle time doesn't raise the chance of a call, so the pet can't build up a
  // burst of calls while the user is away.
  const activeTick = !isIdle && !isDeepIdle;
  if (poops === 0) {
    ticksWithUncleanedPoop = 0;
  } else if (activeTick) {
    ticksWithUncleanedPoop += 1;
  }
  if (activeTick) {
    ticksSinceLastMisbehaviour += 1;
    ticksSinceLastGift += 1;
    ticksSinceLastPlayCall += 1;
    ticksSinceLastPatCall += 1;
    ticksSinceLastCraving += 1;
    if (!sleeping) { ticksSinceLastBreakCall += 1; }
  }
  } // end Step 0

  if (!sleeping) {
    if (hungerDecayTick)    hunger    = clampStat(hunger - 1);
    if (happinessDecayTick) happiness = clampStat(happiness - 1);
    // Energy uses a fixed interval (no per-type multiplier) — throttled by idle (BUGFIX-014)
    if (energyDecayTick)    energy    = clampStat(energy - ENERGY_DECAY_PER_TICK);
  } else {
    const energyRegen = ENERGY_REGEN_PER_TICK_SLEEPING * modifiers.energyRegenMultiplier;
    energy = clampStat(energy + energyRegen);

    // BUGFIX-003: auto-wake when energy is fully restored
    if (energy >= STAT_MAX) {
      sleeping = false;
      events.push("auto_woke_up");
    }
    // Very slow hunger/happiness drain while asleep (1 pt every SLEEP_DECAY_TICK_INTERVAL ticks)
    if (sleeping && ticksAlive % SLEEP_DECAY_TICK_INTERVAL === 0) {
      hunger = clampStat(hunger - 1);
      happiness = clampStat(happiness - 1);
    }
    // Random chance to recover from sickness while sleeping
    if (sleeping && sick && Math.random() < SLEEP_SICK_RECOVERY_CHANCE) {
      sick = false;
      events.push("recovered_while_sleeping");
    }
  }

  // Advance day timer — use sleepingAtTickStart to avoid mid-tick flip affecting the rate.
  // When idle, aging is slowed (same divisor as hunger/happiness decay).
  // When deep idle, aging stops entirely.
  // When devMode is active, aging is additionally multiplied by devModeAgingMultiplier.
  const devAgingMult = config.devMode ? config.devModeAgingMultiplier : 1.0;
  const ageIncrement = (!isDeepIdle && decayThisTick)
    ? (sleepingAtTickStart ? 1 / TICKS_PER_GAME_DAY_SLEEPING : 1 / TICKS_PER_GAME_DAY_AWAKE)
      * modifiers.agingMultiplier * devAgingMult
    : 0;
  const dayTimer = state.dayTimer + ageIncrement;
  ageDays = Math.floor(dayTimer);

  // Time-based care-mistake forgiveness — decrement by 1 every CARE_MISTAKE_FORGIVENESS_DAYS game-days.
  if (Math.floor(dayTimer / CARE_MISTAKE_FORGIVENESS_DAYS) >
      Math.floor(state.dayTimer / CARE_MISTAKE_FORGIVENESS_DAYS)) {
    careMistakes = Math.max(0, careMistakes - 1);
  }

  // Poop accumulation — interval is per-type and resampled with high volatility.
  // Suppressed during any idle state (regular idle, deep idle) so the pet never
  // poops when the user is away from the IDE.
  if (!sleeping && !isIdle) {
    ticksSinceLastPoop += 1;
    if (ticksSinceLastPoop >= nextPoopIntervalTicks) {
      poops += 1;
      ticksSinceLastPoop = 0;
      // Resample the next interval so timing is unpredictable
      nextPoopIntervalTicks = sampleNextPoopInterval(state.petType);
      events.push("pooped");
      // Pooping burns weight
      const prevWeightPoop = weight;
      weight = clampWeight(weight - POOP_WEIGHT_LOSS);
      checkWeightTierEvents(prevWeightPoop, weight, events);
    }
  }

  // Passive weight decay — throttled during idle just like hunger/happiness (BUGFIX-033)
  const weightDecayInterval = isIdle
    ? WEIGHT_DECAY_TICK_INTERVAL * IDLE_DECAY_TICK_DIVISOR
    : WEIGHT_DECAY_TICK_INTERVAL;
  if (ticksAlive % weightDecayInterval === 0) {
    const prevWeight = weight;
    weight = clampWeight(weight - 1);
    checkWeightTierEvents(prevWeight, weight, events);
  }

  // Sickness from dirty environment — the pet must sit at or above the poop
  // limit for POOP_SICK_GRACE_TICKS consecutive active ticks first, so cleaning
  // up in time prevents it. The counter is frozen (not reset) while idle or
  // asleep, so the pet cannot be made sick by poop while the user is away.
  if (!isIdle && !isDeepIdle && !sleeping) {
    poopOverLimitTicks = poops >= MAX_UNCLEANED_POOPS_BEFORE_SICK ? poopOverLimitTicks + 1 : 0;
  }
  if (poops >= MAX_UNCLEANED_POOPS_BEFORE_SICK && poopOverLimitTicks >= POOP_SICK_GRACE_TICKS &&
      !sick && !isIdle && !isDeepIdle) {
    sick = true;
    events.push("became_sick");
  }

  // Starvation counter
  if (hunger === STAT_MIN) {
    hungerZeroTicks += 1;
  } else {
    hungerZeroTicks = 0;
  }

  // True while any health-damage source below is live (starving, miserable,
  // exhausted or sick). The damage itself is skipped while idle, but the idle
  // stat floor further down still keys off this, so a pet in trouble stops
  // sliding further while the user is away (BUGFIX-177).
  const inDamageState =
    hungerZeroTicks >= HUNGER_ZERO_TICKS_BEFORE_RISK ||
    (happiness === STAT_MIN && !sleeping) ||
    (energy === STAT_MIN && !sleeping) ||
    sick;

  // Health damage only applies while the user is active (BUG-S02). While idle
  // or deep idle, hunger and happiness still decay slowly so there is something
  // to care for on return, but the pet never loses health. Existing sickness
  // stays (no auto-cure) but does no damage — matching applyOfflineDecay.
  if (!isIdle && !isDeepIdle) {
    // Starvation damage — no longer triggers sickness. Sickness is now only
    // caused by a dirty environment (poop) or overfeeding (snacks), so a pet
    // left hungry takes health damage but must not become "sick" from it.
    if (hungerZeroTicks >= HUNGER_ZERO_TICKS_BEFORE_RISK) {
      health = clampStat(health - CRITICAL_HEALTH_DAMAGE_PER_TICK);
      events.push("starvation_damage");
      tookDamageThisTick = true;
    }

    // Happiness-critical health drain — does not cause sickness (see above).
    if (happiness === STAT_MIN && !sleeping) {
      health = clampStat(health - CRITICAL_HEALTH_DAMAGE_PER_TICK);
      events.push("unhappiness_damage");
      tookDamageThisTick = true;
    }

    // Energy-exhaustion health drain (slower than hunger/happiness critical)
    if (energy === STAT_MIN && !sleeping) {
      health = clampStat(health - EXHAUSTION_HEALTH_DAMAGE_PER_TICK);
      events.push("exhaustion_damage");
      tookDamageThisTick = true;
    }

    // Sickness health drain.
    if (sick) {
      health = clampStat(health - CRITICAL_HEALTH_DAMAGE_PER_TICK);
      events.push("sickness_damage");
      tookDamageThisTick = true;
    }
  }

  // BUGFIX-004: passive health regen — full rate while sleeping, much slower awake
  if (!sick && health < STAT_MAX) {
    if (sleeping) {
      health = clampStat(health + 1);
    } else if (ticksAlive % HEALTH_REGEN_AWAKE_TICK_INTERVAL === 0) {
      health = clampStat(health + 1);
    }
  }

  /** A toy or decoration the pet brought back with a gift call (rollGiftItem). */
  let giftFound: string | null = null;

  // ── Step 1: Advance active call timer (non-idle ticks only) ────────────────
  if (config.attentionCallsEnabled) {
  if (activeAttentionCall !== null && !isIdle) {
    attentionCallActiveTicks += 1;
    // Attention-based calls get 10 active minutes; need-based calls get 1 active minute.
    const expiryTicks = (activeAttentionCall === "poop" ||
                         activeAttentionCall === "misbehaviour" ||
                         activeAttentionCall === "gift" ||
                         activeAttentionCall === "play" ||
                         activeAttentionCall === "pat" ||
                         activeAttentionCall === "craving" ||
                         activeAttentionCall === "break")
      ? ATTENTION_CALL_EXPIRY_TICKS
      : ATTENTION_CALL_RESPONSE_TICKS;
    if (attentionCallActiveTicks >= expiryTicks) {
      // Call expired — apply stat penalty
      const expiredType = activeAttentionCall;
      events.push(`attention_call_expired_${expiredType}`);
      switch (expiredType) {
        case "critical_health": health = clampStat(health - ATTENTION_EXPIRY_STAT_PENALTY); happiness = clampStat(happiness - ATTENTION_EXPIRY_STAT_PENALTY); break;
        case "sick":            health = clampStat(health - ATTENTION_EXPIRY_STAT_PENALTY); break;
        // An ignored poop call is a care mistake (counted below); it only makes
        // the pet sick if the poop pile is already over the sickness limit.
        case "poop":            if (!sick && poops >= MAX_UNCLEANED_POOPS_BEFORE_SICK) { sick = true; events.push("became_sick"); } break;
        case "hunger":          hunger = clampStat(hunger - ATTENTION_EXPIRY_STAT_PENALTY); break;
        case "unhappiness":     happiness = clampStat(happiness - ATTENTION_EXPIRY_STAT_PENALTY); break;
        case "misbehaviour":    health = clampStat(health - ATTENTION_EXPIRY_STAT_PENALTY); careMistakes += 1; lifetimeCareMistakes += 1; break;
        case "low_energy":      happiness = clampStat(happiness - ATTENTION_EXPIRY_STAT_PENALTY); break;
        case "gift":            happiness = clampStat(happiness - 5); careMistakes += 1; lifetimeCareMistakes += 1; break;
        case "play":
        case "pat":             health = clampStat(health - ATTENTION_EXPIRY_STAT_PENALTY); break;
        case "craving":         health = clampStat(health - ATTENTION_EXPIRY_STAT_PENALTY); cravingFood = null; break;
        case "break":           break;   // just a reminder — no penalty for skipping it
      }
      // General care mistake increment (except misbehaviour and gift which have their own
      // above, and break, which is never a care mistake)
      if (expiredType !== "misbehaviour" && expiredType !== "gift" && expiredType !== "break") {
        careMistakes += 1;
        lifetimeCareMistakes += 1;
      }
      attentionCallCooldowns[expiredType] = ATTENTION_EXPIRY_COOLDOWN_TICKS;
      activeAttentionCall = null;
      attentionCallActiveTicks = 0;
    }
  }

  // ── Step 2: Decrement all cooldowns (non-idle ticks only) ──────────────────
  // Idle time doesn't count towards a cooldown, so a pet can't save up calls
  // while the user is away and fire them all the moment they return.
  if (!isIdle && !isDeepIdle) {
    for (const type of Object.keys(attentionCallCooldowns) as AttentionCallType[]) {
      const remaining = (attentionCallCooldowns[type] ?? 0) - 1;
      attentionCallCooldowns[type] = Math.max(0, remaining);
    }
  }

  // ── Step 3: Fire new call if none active ────────────────────────────────────
  // Compute mood for gift condition (uses post-decay stats)
  const currentMood = moodFromStats(hunger, happiness, health, sleeping);

  // An egg has no needs, so it never calls (it can't be fed either).
  if (activeAttentionCall === null && state.stage !== "egg") {
    const cooldownClear = (t: AttentionCallType): boolean => !(attentionCallCooldowns[t] ?? 0);
    const rd = config.attentionCallRateDivisor;
    let cravingPick: CravingFood | null = null;
    // Poop call fires even while sleeping (poops accumulate regardless), but
    // not while the user is idle — it could never expire and nobody is there
    // to answer it. All other calls are suppressed while the pet is asleep.
    if (poops >= 1 && !isIdle && !isDeepIdle && cooldownClear("poop") &&
               Math.random() < logChance(ticksWithUncleanedPoop, POOP_CALL_BASE_CHANCE / rd, POOP_CALL_MAX_CHANCE / rd)) {
      activeAttentionCall = "poop";
      attentionCallActiveTicks = 0;
      events.push("attention_call_poop");
    } else if (!sleeping && health <= ATTENTION_HEALTH_THRESHOLD && cooldownClear("critical_health")) {
      activeAttentionCall = "critical_health";
      attentionCallActiveTicks = 0;
      events.push("attention_call_critical_health");
    } else if (!sleeping && sick && cooldownClear("sick")) {
      activeAttentionCall = "sick";
      attentionCallActiveTicks = 0;
      events.push("attention_call_sick");
    } else if (!sleeping && hunger <= ATTENTION_HUNGER_THRESHOLD && cooldownClear("hunger")) {
      activeAttentionCall = "hunger";
      attentionCallActiveTicks = 0;
      events.push("attention_call_hunger");
    } else if (!sleeping && happiness <= ATTENTION_UNHAPPINESS_THRESHOLD && cooldownClear("unhappiness")) {
      activeAttentionCall = "unhappiness";
      attentionCallActiveTicks = 0;
      events.push("attention_call_unhappiness");
    } else if (!sleeping && !isIdle && !isDeepIdle && cooldownClear("misbehaviour") &&
               Math.random() < logChance(ticksSinceLastMisbehaviour, MISBEHAVIOUR_BASE_CHANCE / rd, MISBEHAVIOUR_MAX_CHANCE / rd)) {
      activeAttentionCall = "misbehaviour";
      attentionCallActiveTicks = 0;
      ticksSinceLastMisbehaviour = 0;
      events.push("attention_call_misbehaviour");
    } else if (!sleeping && energy <= ATTENTION_ENERGY_THRESHOLD && cooldownClear("low_energy")) {
      activeAttentionCall = "low_energy";
      attentionCallActiveTicks = 0;
      events.push("attention_call_low_energy");
    // Break reminder — every 30 active minutes, after the real needs but before the whims
    } else if (!sleeping && !isIdle && !isDeepIdle && cooldownClear("break") &&
               ticksSinceLastBreakCall >= BREAK_CALL_INTERVAL_TICKS) {
      activeAttentionCall = "break";
      attentionCallActiveTicks = 0;
      events.push("attention_call_break");
    // Whim calls — random, at any stat level, after every need-based call so a
    // real need always wins. Not while idle: nobody is there to answer them.
    } else if (!sleeping && !isIdle && !isDeepIdle && cooldownClear("craving") &&
               Math.random() < logChance(ticksSinceLastCraving, CRAVING_CALL_BASE_CHANCE / rd, CRAVING_CALL_MAX_CHANCE / rd) &&
               (cravingPick = pickCravingFood(state, hunger, sick)) !== null) {
      activeAttentionCall = "craving";
      attentionCallActiveTicks = 0;
      ticksSinceLastCraving = 0;
      cravingFood = cravingPick;
      events.push(`attention_call_craving_${cravingPick}`);
    } else if (!sleeping && !isIdle && !isDeepIdle && cooldownClear("play") &&
               energy >= PLAY_ENERGY_COST && !sick &&
               Math.random() < logChance(ticksSinceLastPlayCall, PLAY_CALL_BASE_CHANCE / rd, PLAY_CALL_MAX_CHANCE / rd)) {
      activeAttentionCall = "play";
      attentionCallActiveTicks = 0;
      ticksSinceLastPlayCall = 0;
      events.push("attention_call_play");
    } else if (!sleeping && !isIdle && !isDeepIdle && cooldownClear("pat") &&
               energy >= PAT_ENERGY_COST &&
               Math.random() < logChance(ticksSinceLastPatCall, PAT_CALL_BASE_CHANCE / rd, PAT_CALL_MAX_CHANCE / rd)) {
      activeAttentionCall = "pat";
      attentionCallActiveTicks = 0;
      ticksSinceLastPatCall = 0;
      events.push("attention_call_pat");
    } else if (!sleeping && !isIdle && !isDeepIdle && cooldownClear("gift") &&
               health > ATTENTION_HEALTH_THRESHOLD &&
               !sick &&
               (currentMood === "happy" || currentMood === "neutral") &&
               Math.random() < logChance(ticksSinceLastGift, GIFT_BASE_CHANCE / rd, GIFT_MAX_CHANCE / rd)) {
      activeAttentionCall = "gift";
      attentionCallActiveTicks = 0;
      ticksSinceLastGift = 0;
      events.push("attention_call_gift");
      giftFound = state.items.length < MAX_ITEMS ? rollGiftItem() : null;
      if (giftFound) { events.push(`item_found_${giftFound}`); }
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
    health = Math.max(health, state.health);
    if (isDeepIdle || inDamageState || tookDamageThisTick) {
      hunger    = Math.max(hunger,    Math.min(state.hunger,    IDLE_STAT_FLOOR));
      happiness = Math.max(happiness, Math.min(state.happiness, IDLE_STAT_FLOOR));
      energy    = Math.max(energy,    Math.min(state.energy,    IDLE_STAT_FLOOR));
    }

    // Drop any damage events pushed earlier this tick so idle logging /
    // notifications don't claim the pet is losing health when it isn't.
    for (let i = events.length - 1; i >= 0; i--) {
      if (HEALTH_DAMAGE_EVENTS.has(events[i])) events.splice(i, 1);
    }
  }

  // Dev mode: configurable health floor — prevents death from stat decay or old age
  // when devModeHealthFloor > 0 (default 1). Set floor to 0 to allow death in dev mode.
  if (config.devMode && health <= config.devModeHealthFloor) {
    health = config.devModeHealthFloor;
  }

  // Immortal pets never drop below 1 health, so the bar never reads "0" while alive.
  if (config.immortal && health < 1) {
    health = 1;
  }

  // Deathless (setting on, or a pet that has ever been deathless — it stays
  // deathless for life): same floor, but the old-age roll below still applies.
  if ((config.deathless || isDeathlessPet(state)) && health < 1) {
    health = 1;
  }

  // Death check
  if (!config.immortal && health <= HEALTH_DEATH_THRESHOLD) {
    alive = false;
    events.push("died");
    return withDerivedFields({
      ...state,
      hunger, happiness, energy, health, poops, ticksSinceLastPoop,
      nextPoopIntervalTicks,
      hungerZeroTicks, sick, alive: alive as boolean, diedAt: Date.now(), ticksAlive, events,
      sleeping, ageDays, dayTimer, weight,
      activeAttentionCall, attentionCallActiveTicks, attentionCallCooldowns,
      careMistakes, lifetimeCareMistakes, ticksWithUncleanedPoop, poopOverLimitTicks, ticksSinceLastMisbehaviour, ticksSinceLastGift,
      ticksSinceLastPlayCall, ticksSinceLastPatCall, ticksSinceLastCraving, ticksSinceLastBreakCall, cravingFood,
    });
  }

  // Care-score accumulation
  const careScoreHungerSum = state.careScoreHungerSum + hunger;
  const careScoreHappinessSum = state.careScoreHappinessSum + happiness;
  const careScoreHealthSum = state.careScoreHealthSum + health;
  const careScoreTicks = state.careScoreTicks + 1;

  const afterDecay: Omit<PetState, "mood" | "sprite" | "careScore"> = {
    ...state,
    hunger, happiness, energy, health, weight, poops, ticksSinceLastPoop,
    nextPoopIntervalTicks,
    hungerZeroTicks, sick, alive, ticksAlive, sleeping, ageDays, dayTimer,
    wasSickToday: state.wasSickToday || state.sick || sick,
    careScoreHungerSum, careScoreHappinessSum, careScoreHealthSum, careScoreTicks,
    events,
    // Only completed normal sleep refills food allowances (never a break nap).
    mealsGivenThisCycle: events.includes("auto_woke_up") ? 0 : state.mealsGivenThisCycle,
    snacksGivenThisCycle: events.includes("auto_woke_up") ? 0 : state.snacksGivenThisCycle,
    wasIdle: isIdle,
    wasDeepIdle: isDeepIdle,
    activeAttentionCall,
    attentionCallActiveTicks,
    attentionCallCooldowns,
    careMistakes,
    lifetimeCareMistakes,
    ticksWithUncleanedPoop,
    poopOverLimitTicks,
    ticksSinceLastMisbehaviour,
    ticksSinceLastGift,
    ticksSinceLastPlayCall,
    ticksSinceLastPatCall,
    ticksSinceLastCraving,
    ticksSinceLastBreakCall,
    cravingFood,
    ...(giftFound ? { items: withItem(state.items, giftFound) } : {}),
  };

  // Stage progression + old-age death/sickness rolls (once per day boundary for seniors).
  // Evolution only fires on active (non-idle) ticks so the user is present to witness it;
  // dayTimer keeps accumulating while idle (see aging above), so once the threshold is
  // reached while idle the promotion is simply deferred — not lost — to the next active tick.
  const afterStage = isIdle ? withDerivedFields(afterDecay) : checkStageProgression(afterDecay);
  // ageDays is Math.floor(new dayTimer), computed above; state.ageDays is pre-tick value.
  // Skipped while idle so a senior can never die of old age while the user is away.
  // The death roll only fires if the pet was sick during the day just ended
  // (wasSickToday). Every boundary, rolled or not, starts the new day's flag
  // from the current sick state, so an illness still running carries over.
  if (ageDays > state.ageDays) {
    if (!config.immortal && !isIdle && !isDeepIdle) {
      const afterDeath = rollOldAgeDeath(afterStage, Math.random());
      if (!afterDeath.alive) { return afterDeath; }
      const afterSick = rollOldAgeSickness(afterDeath, Math.random());
      return { ...afterSick, wasSickToday: afterSick.sick };
    }
    return { ...afterStage, wasSickToday: afterStage.sick };
  }
  return afterStage;
}

/**
 * One tick of a break nap: every stat, counter and attention-call timer is frozen
 * except energy, which regenerates at the sleeping rate (no auto-wake at full energy).
 * The pet keeps aging at the sleeping rate — even while the user is idle, since they
 * are away on their break. Wakes the pet when the timer runs out.
 */
function tickBreakNap(state: PetState, isIdle: boolean, isDeepIdle: boolean, config: GameConfig,
                      modifiers: PetTypeModifiers): PetState {
  const events: string[] = [];
  const ticksAlive = state.ticksAlive + 1;
  const devAgingMult = config.devMode ? config.devModeAgingMultiplier : 1.0;
  const ageIncrement = ticksAlive % AGING_TICK_INTERVAL === 0
    ? (1 / TICKS_PER_GAME_DAY_SLEEPING) * modifiers.agingMultiplier * devAgingMult
    : 0;
  const dayTimer = state.dayTimer + ageIncrement;
  const careMistakes = Math.floor(dayTimer / CARE_MISTAKE_FORGIVENESS_DAYS) >
                       Math.floor(state.dayTimer / CARE_MISTAKE_FORGIVENESS_DAYS)
    ? Math.max(0, state.careMistakes - 1) : state.careMistakes;
  const energy = clampStat(state.energy + ENERGY_REGEN_PER_TICK_SLEEPING * modifiers.energyRegenMultiplier);
  const breakNapTicksRemaining = Math.max(0, state.breakNapTicksRemaining - 1);
  const napOver = breakNapTicksRemaining === 0;
  if (napOver) { events.push("break_nap_over"); }
  return withDerivedFields({
    ...state,
    ticksAlive, dayTimer, ageDays: Math.floor(dayTimer), careMistakes,
    energy, breakNapTicksRemaining,
    ...(napOver ? { sleeping: false } : {}),
    wasIdle: isIdle,
    wasDeepIdle: isDeepIdle,
    events,
  });
}

// ---------------------------------------------------------------------------
// Stage progression (internal)
// ---------------------------------------------------------------------------

/** Map from stage name to the cumulative dayTimer threshold to evolve out of it.
 * Scaled so that real-world evolution timing (in active ticks) is preserved:
 * 1 game day = 50 ticks (5 min awake). */
const EVOLUTION_DAY_THRESHOLDS: Record<string, number> = {
  egg:   0.04,     // ≈ 36 s awake for codeling 1× (under 1 min for every type)
  baby:  5.988,    // ≈ tick 300 cumulative for codeling 1× (~30 min)
  child: 23.988,   // ≈ tick 1200 cumulative for codeling 1× (~2 hr)
  teen:  95.988,   // ≈ tick 4800 cumulative for codeling 1× (~8 hr)
  adult: 287.988,  // ≈ tick 14400 cumulative for codeling 1× (~24 hr)
};

/** Map from stage name to the next stage. */
const NEXT_STAGE_MAP: Record<string, string> = {
  egg:   "baby",
  baby:  "child",
  child: "teen",
  teen:  "adult",
  adult: "senior",
};

/**
 * Promote the pet to the next life stage if its cumulative dayTimer has
 * reached the threshold for the current stage.
 *
 * The effective threshold is extended by CARE_MISTAKE_DAYS_PER_EXCESS game-days
 * for each per-stage care mistake above CARE_MISTAKE_DELAY_THRESHOLD.
 *
 * @param partial - State without derived fields.
 * @returns Complete PetState, evolved if the dayTimer threshold was reached.
 */
function checkStageProgression(
  partial: Omit<PetState, "mood" | "sprite" | "careScore">
): PetState {
  const baseThreshold = EVOLUTION_DAY_THRESHOLDS[partial.stage];
  if (baseThreshold === undefined) {
    return withDerivedFields(partial);
  }

  // Apply delay for excess care mistakes, capped at CARE_MISTAKE_DELAY_MAX_DAYS
  const excessMistakes = Math.max(0, partial.careMistakes - CARE_MISTAKE_DELAY_THRESHOLD);
  const rawDelay = excessMistakes * CARE_MISTAKE_DAYS_PER_EXCESS;
  const effectiveThreshold = baseThreshold + Math.min(rawDelay, CARE_MISTAKE_DELAY_MAX_DAYS);

  if (partial.dayTimer < effectiveThreshold) {
    return withDerivedFields(partial);
  }

  const nextStage = NEXT_STAGE_MAP[partial.stage];
  if (nextStage === undefined) {
    return withDerivedFields(partial);
  }

  // A held evolution waits for the day boundary it was pushed to.
  const held = partial.evolutionHeldUntilDay;
  if (held !== null && partial.dayTimer < held) {
    return withDerivedFields(partial);
  }
  // Sick or a stat at 0: no evolving today. Try again at the next day boundary.
  if (evolutionBlocked(partial)) {
    return withDerivedFields({
      ...partial,
      evolutionHeldUntilDay: Math.floor(partial.dayTimer) + 1,
      events: [...(partial.events as string[]), "evolution_held"],
    });
  }
  return evolveTo(partial, nextStage);
}

/**
 * True when a pet that has reached its evolution threshold must not evolve
 * yet: it is sick, or hunger, happiness, energy or health is at 0. The egg
 * has no needs, so it always hatches on time.
 */
export function evolutionBlocked(
  state: Pick<PetState, "stage" | "sick" | "hunger" | "happiness" | "energy" | "health">
): boolean {
  if (state.stage === "egg") { return false; }
  return state.sick ||
    state.hunger === STAT_MIN || state.happiness === STAT_MIN ||
    state.energy === STAT_MIN || state.health === STAT_MIN;
}

/**
 * Transition a pet to nextStage, assign a character, and reset per-stage accumulators.
 *
 * careScore and careMistakes are snapshotted NOW to select the character for the
 * new stage.  careScoreHungerSum/…Sum/Ticks and careMistakes are then wiped to zero
 * so the new stage's quality is tracked independently.  lifetimeCareMistakes is
 * preserved and carries forward for the pet's entire life.
 *
 * @param partial - State without derived fields.
 * @param nextStage - The stage to transition into.
 * @returns Complete PetState at the new stage.
 */
function evolveTo(
  partial: Omit<PetState, "mood" | "sprite" | "careScore">,
  nextStage: string
): PetState {
  // Snapshot care metrics to pick the character tier
  const careScore = computeCareScore(partial as PetState);
  const character =
    nextStage !== "egg"
      ? characterForStage(partial.petType, nextStage, careScore, partial.careMistakes, partial.lifetimeCareMistakes)
      : partial.character;

  const evolved: Omit<PetState, "mood" | "sprite" | "careScore"> = {
    ...partial,
    stage: nextStage,
    character,
    ticksAlive: 0,
    // Reset per-stage accumulators
    careScoreHungerSum: 0,
    careScoreHappinessSum: 0,
    careScoreHealthSum: 0,
    careScoreTicks: 0,
    careMistakes: 0,                              // reset for new stage
    evolutionHeldUntilDay: null,
    // lifetimeCareMistakes intentionally preserved (already in ...partial)
    events: [...(partial.events as string[]), `evolved_to_${nextStage}`],
  };

  return withDerivedFields(evolved);
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

/**
 * Internal helper: if the given attention call type is currently active, answer
 * it (clear it, push answered event, set answer cooldown) and return the
 * updated partial fields.  Returns null if that call is not active.
 */
function answerAttentionCall(
  state: PetState,
  callType: AttentionCallType
): Pick<PetState, "activeAttentionCall" | "attentionCallActiveTicks" | "attentionCallCooldowns"> | null {
  if (state.activeAttentionCall !== callType) { return null; }
  return {
    activeAttentionCall: null,
    attentionCallActiveTicks: 0,
    attentionCallCooldowns: {
      ...state.attentionCallCooldowns,
      [callType]: ATTENTION_ANSWER_COOLDOWN_TICKS,
    },
  };
}

/**
 * Answer an active craving call, but only with the food it asked for — the
 * wrong food still feeds the pet but leaves the call open.
 *
 * @param state - The current pet state.
 * @param food - The food being given.
 * @returns The fields to spread into the new state, or null if not answered.
 */
function answerCraving(
  state: PetState,
  food: CravingFood
): Pick<PetState, "activeAttentionCall" | "attentionCallActiveTicks" | "attentionCallCooldowns" | "cravingFood"> | null {
  if (state.cravingFood !== food) { return null; }
  const answered = answerAttentionCall(state, "craving");
  return answered ? { ...answered, cravingFood: null } : null;
}

/**
 * Give the pet a meal.
 *
 * If the cycle cap (opts.maxPerCycle ?? FEED_MEAL_MAX_PER_CYCLE) is exceeded
 * the action is a no-op and a "meal_refused" event is emitted.
 *
 * @param state - The current pet state.
 * @param mealsGivenThisCycle - Meals already given in the current wake cycle.
 * @param opts - Optional per-character overrides.
 * @param opts.maxPerCycle - Feed cap for this character (overrides FEED_MEAL_MAX_PER_CYCLE).
 * @param opts.hungerMult  - Multiplier on the hunger boost for this character (default 1.0).
 * @param opts.weightGain  - Weight gained per meal (overrides FEED_MEAL_WEIGHT_GAIN).
 * @returns A new PetState after the action.
 */
export function feedMeal(
  state: PetState,
  mealsGivenThisCycle: number = state.mealsGivenThisCycle,
  opts?: { maxPerCycle?: number; hungerMult?: number; weightGain?: number },
): PetState {
  const cap = opts?.maxPerCycle ?? (state.spriteType === "stu" ? 10 : FEED_MEAL_MAX_PER_CYCLE);
  // Legacy hosts may pass their own counter; they cannot lower the saved count.
  const mealsUsed = Math.max(state.mealsGivenThisCycle, mealsGivenThisCycle);
  const baseHungerBoost = state.spriteType === "stu" ? STU_MEAL_HUNGER_BOOST : FEED_MEAL_HUNGER_BOOST;
  const hungerBoost = Math.round(baseHungerBoost * (opts?.hungerMult ?? 1));
  if (state.stage === "egg") {
    return withDerivedFields({ ...state, events: ["meal_refused_egg"] });
  }
  if (state.sick) {
    return withDerivedFields({ ...state, events: ["meal_refused_sick"] });
  }
  if (mealsUsed >= cap) {
    return withDerivedFields({ ...state, events: ["meal_refused"] });
  }
  const newWeight = clampWeight(state.weight + (opts?.weightGain ?? (state.spriteType === "stu" ? 4 : FEED_MEAL_WEIGHT_GAIN)));
  const events: string[] = ["fed_meal"];
  checkWeightTierEvents(state.weight, newWeight, events);
  // Answers hunger, a meal craving, or critical_health — whichever is active.
  const answered = answerAttentionCall(state, "hunger") ??
    answerCraving(state, "meal") ??
    answerAttentionCall(state, "critical_health");
  if (answered) { events.push(`attention_call_answered_${state.activeAttentionCall}`); }
  return awardXp(withDerivedFields({
    ...state,
    ...(answered ?? {}),
    hunger: clampStat(state.hunger + hungerBoost),
    weight: newWeight,
    mealsGivenThisCycle: mealsUsed + 1,
    consecutiveSnacks: 0,
    companion: careForCompanion(state.companion, COMPANION_MEAL_HUNGER, 0),
    careMistakes: Math.max(0, state.careMistakes - (answered ? CARE_MISTAKE_ANSWER_CREDIT : 0)),
    events,
  }), "care", Date.now(), answered !== null);
}

/**
 * Register a snack being given to the pet (button-press phase).
 *
 * Validates the per-cycle cap, increments the snack counters, and answers any
 * active hunger/critical_health attention call.  Does NOT yet apply stat
 * effects — those are deferred until the pet physically reaches the snack on
 * the stage (see {@link consumeSnack}).
 *
 * Emits `snack_placed` (triggers the floor-item animation in the webview) or
 * `snack_refused` if the cap has been reached.
 *
 * @param state - The current pet state.
 * @param opts - Optional per-character overrides.
 * @param opts.maxPerCycle - Snack cap for this character (overrides SNACK_MAX_PER_CYCLE).
 * @returns A new PetState after the action.
 */
export function startSnack(state: PetState, opts?: { maxPerCycle?: number }): PetState {
  if (state.stage === "egg") {
    return withDerivedFields({ ...state, events: ["snack_refused_egg"] });
  }
  if (state.sick) {
    return withDerivedFields({ ...state, events: ["snack_refused_sick"] });
  }
  if (state.snacksOnFloor >= maxFloorSnacks(state.spriteType)) {
    return withDerivedFields({ ...state, events: ["snack_refused"] });
  }
  const cap = opts?.maxPerCycle ?? (state.spriteType === "stu" ? 15 : SNACK_MAX_PER_CYCLE);
  if (state.snacksGivenThisCycle >= cap) {
    return withDerivedFields({ ...state, events: ["snack_refused"] });
  }

  const snacksGivenThisCycle = state.snacksGivenThisCycle + 1;
  const events: string[] = ["snack_placed"];

  const answered = answerAttentionCall(state, "hunger") ??
    answerCraving(state, "snack") ??
    answerAttentionCall(state, "critical_health");
  if (answered) { events.push(`attention_call_answered_${state.activeAttentionCall}`); }

  const next = withDerivedFields({
    ...state,
    ...(answered ?? {}),
    snacksGivenThisCycle,
    snacksOnFloor: state.snacksOnFloor + 1,
    careMistakes: Math.max(0, state.careMistakes - (answered ? CARE_MISTAKE_ANSWER_CREDIT : 0)),
    events,
  });
  return answered ? awardXp(next, "call") : next;
}

/**
 * Apply the stat effects of a snack once the pet reaches it on the stage.
 *
 * Called when the webview detects the pet touching the snack floor item.
 * Increments `consecutiveSnacks` and — if the new count reaches the maximum
 * — triggers sickness. Ignored (no stat effects, no events, so no toast) if `snacksOnFloor` is
 * already 0 — guards against a stale/duplicate `snack_consumed` report (e.g.
 * a second open editor window sharing the same pet independently simulating
 * the same floor item) applying the effect more than once.
 *
 * @param state - The current pet state.
 * @param opts - Optional per-character overrides.
 * @param opts.hungerMult - Multiplier on the hunger boost (default 1.0).
 * @param opts.weightGain - Weight gained per snack consumed (overrides FEED_SNACK_WEIGHT_GAIN).
 * @returns A new PetState after the action.
 */
export function consumeSnack(state: PetState, opts?: { hungerMult?: number; sickThreshold?: number; weightGain?: number }): PetState {
  if (state.snacksOnFloor <= 0) {
    return withDerivedFields({ ...state, events: [] });
  }
  const baseHungerBoost = state.spriteType === "stu" ? STU_SNACK_HUNGER_BOOST : FEED_SNACK_HUNGER_BOOST;
  const hungerBoost = Math.round(baseHungerBoost * (opts?.hungerMult ?? 1));
  const sickAt = opts?.sickThreshold ?? MAX_CONSECUTIVE_SNACKS_BEFORE_SICK;
  const events: string[] = [];
  let sick = state.sick;

  const consecutiveSnacks = state.consecutiveSnacks + 1;
  if (consecutiveSnacks >= sickAt && !sick) {
    sick = true;
    events.push("became_sick");
  }
  events.push("fed_snack");

  const newWeight = clampWeight(state.weight + (opts?.weightGain ?? (state.spriteType === "stu" ? 2 : FEED_SNACK_WEIGHT_GAIN)));
  checkWeightTierEvents(state.weight, newWeight, events);

  return awardXp(withDerivedFields({
    ...state,
    hunger: clampStat(state.hunger + hungerBoost),
    happiness: clampStat(state.happiness + FEED_SNACK_HAPPINESS_BOOST),
    weight: newWeight,
    consecutiveSnacks,
    snacksOnFloor: Math.max(0, state.snacksOnFloor - 1),
    companion: careForCompanion(state.companion, COMPANION_SNACK_HUNGER, COMPANION_SNACK_HAPPINESS),
    sick,
    wasSickToday: state.wasSickToday || sick,
    events,
  }), "snack");
}

/**
 * Zero out the in-flight floor snack counter.
 *
 * Call whenever the webview is reloaded (panel open, config change) so that
 * the engine's count stays in sync with the webview's empty `snackItems[]`.
 */
export function resetFloorSnacks(state: PetState): PetState {
  return withDerivedFields({ ...state, snacksOnFloor: 0, events: [] });
}

/**
 * Initiate a play session (stat deltas only; mini-game result is handled by
 * applyMinigameResult separately).
 *
 * Energy must be above zero; if the pet has no energy the action is refused.
 *
 * @param state - The current pet state.
 * @param opts - Optional per-character overrides.
 * @param opts.weightLoss - Weight lost per play session (overrides PLAY_WEIGHT_LOSS).
 * @returns A new PetState after the action.
 */
export function play(state: PetState, opts?: { weightLoss?: number }): PetState {
  if (state.sick) {
    return withDerivedFields({ ...state, events: ["play_refused_sick"] });
  }
  if (state.energy < PLAY_ENERGY_COST) {
    return withDerivedFields({ ...state, events: ["play_refused_no_energy"] });
  }
  const newWeight = clampWeight(state.weight - (opts?.weightLoss ?? PLAY_WEIGHT_LOSS));
  const events: string[] = ["played"];
  checkWeightTierEvents(state.weight, newWeight, events);
  const answered = answerAttentionCall(state, "play") ?? answerAttentionCall(state, "unhappiness");
  if (answered) { events.push(`attention_call_answered_${state.activeAttentionCall}`); }
  return awardXp(withDerivedFields({
    ...state,
    ...(answered ?? {}),
    happiness: clampStat(state.happiness + PLAY_HAPPINESS_BOOST),
    energy: clampStat(state.energy - PLAY_ENERGY_COST),
    weight: newWeight,
    consecutiveSnacks: 0,
    companion: careForCompanion(state.companion, 0, COMPANION_PLAY_HAPPINESS),
    careMistakes: Math.max(0, state.careMistakes - (answered ? CARE_MISTAKE_ANSWER_CREDIT : 0)),
    events,
  }), "care", Date.now(), answered !== null);
}

/**
 * Pat the pet — a gentle interaction that gives a modest happiness boost at a
 * lower energy cost than play. No minigame; just a direct stat change.
 *
 * @param state - The current pet state.
 * @returns A new PetState after the action.
 */
export function pat(state: PetState): PetState {
  if (state.energy < PAT_ENERGY_COST) {
    return withDerivedFields({ ...state, events: ["pat_refused_no_energy"] });
  }
  const newWeight = clampWeight(state.weight - PAT_WEIGHT_LOSS);
  const answered = answerAttentionCall(state, "pat") ?? answerAttentionCall(state, "unhappiness");
  const events: string[] = ["patted"];
  checkWeightTierEvents(state.weight, newWeight, events);
  if (answered) { events.push(`attention_call_answered_${state.activeAttentionCall}`); }
  return awardXp(withDerivedFields({
    ...state,
    ...(answered ?? {}),
    happiness:        clampStat(state.happiness + PAT_HAPPINESS_BOOST),
    energy:           clampStat(state.energy    - PAT_ENERGY_COST),
    weight:           newWeight,
    consecutiveSnacks: 0,
    careMistakes: Math.max(0, state.careMistakes - (answered ? CARE_MISTAKE_ANSWER_CREDIT : 0)),
    events,
  }), "care", Date.now(), answered !== null, { noActionCoins: true, noCallCoins: true });
}

/**
 * Apply the stat cost of viewing the token cost overlay: same energy/happiness
 * change as a pat, but no weight, events, or attention-call side effects — the
 * cost bubble is shown separately, so this must not emit a "patted" event that
 * would race it with a reaction bubble (BUGFIX-140).
 *
 * @param state - The current pet state.
 * @returns A new PetState after the action.
 */
export function applyTokenCostView(state: PetState): PetState {
  return withDerivedFields({
    ...state,
    happiness: clampStat(state.happiness + PAT_HAPPINESS_BOOST),
    energy:    clampStat(state.energy    - PAT_ENERGY_COST),
    events: [],
  });
}

/**
 * Return the happiness delta for a mini-game outcome.
 *
 * @param game - "guess" (legacy coin-flip), "memory" (Pattern Memory),
 *               "left_right" (Left / Right), "higher_lower" (Higher or Lower),
 *               "coin_flip" (Coin Flip), "blackjack" (Stu's one-round Blackjack),
 *               "fetch" (the dog's Coin Flip), "tug_of_war" (the dog's Left / Right),
 *               "boxing" (the kangaroos' Left / Right), "laser" (the cat's Left / Right) or
 *               "boss_battle" (turn-based Boss Battle).
 * @param result - "win" or "lose" ("push" too for blackjack).
 * @returns A positive integer to add to the pet's happiness stat (0 for coin_flip loss).
 */
export function happinessDeltaForMinigame(game: string, result: string): number {
  game = minigameStatsKey(game);
  if (game === "left_right") {
    if (result === "win") {
      return Math.floor(Math.random() * (MINIGAME_LR_WIN_MAX - MINIGAME_LR_WIN_MIN + 1)) + MINIGAME_LR_WIN_MIN; // +5–+15
    }
    return MINIGAME_LR_LOSE_DELTA; // −5
  }
  if (game === "higher_lower") {
    if (result === "win") {
      return Math.floor(Math.random() * (MINIGAME_HL_WIN_MAX - MINIGAME_HL_WIN_MIN + 1)) + MINIGAME_HL_WIN_MIN; // +10–+20
    }
    return MINIGAME_HL_LOSE_DELTA; // −5
  }
  if (game === "coin_flip") {
    return result === "win" ? MINIGAME_COIN_FLIP_WIN : MINIGAME_COIN_FLIP_LOSE; // 0 win, −10 lose
  }
  if (game === "blackjack") {
    if (result === "win")  { return MINIGAME_BLACKJACK_WIN; }   // +10
    if (result === "push") { return MINIGAME_BLACKJACK_PUSH; }  // 0
    return MINIGAME_BLACKJACK_LOSE;                             // −10
  }
  if (game === "boss_battle") {
    return result === "win" ? MINIGAME_BOSS_BATTLE_WIN : MINIGAME_BOSS_BATTLE_LOSE; // +10 win, −5 lose
  }
  if (game === "memory" && result === "win") {
    return MINIGAME_MEMORY_WIN_HAPPINESS_BOOST;
  }
  if (result === "win") {
    return MINIGAME_WIN_HAPPINESS_BOOST;
  }
  return MINIGAME_LOSE_HAPPINESS_BOOST;
}

/**
 * The game whose stats a mini-game uses. The dog's Fetch replaces Coin Flip and
 * its Tug-of-War replaces Left / Right, as do the kangaroos' Boxing and the cat's
 * Laser Pointer, so they share those games' rewards.
 */
export function minigameStatsKey(game: string): string {
  if (game === "fetch") { return "coin_flip"; }
  if (game === "tug_of_war") { return "left_right"; }
  if (game === "boxing") { return "left_right"; }
  if (game === "laser") { return "left_right"; }
  return game;
}

/**
 * Apply a mini-game result happiness delta to the pet state.
 *
 * Normal pets lose 5 weight for every game via play(). Stu retains a further
 * 3 weight loss for left_right, tug_of_war, boxing, laser and higher_lower.
 *
 * @param state - The current pet state.
 * @param game - "left_right", "higher_lower", "coin_flip", "blackjack", "fetch", "tug_of_war", "boxing", "laser", "boss_battle", "guess", or "memory".
 * @param result - "win" or "lose" ("push" too for blackjack).
 * @param bossAccess - Boss Battle access from the host's dev-mode settings:
 *          "off" ignores every boss result, "queue" needs an unlocked boss,
 *          "always" also lets a pet with no boss waiting fight its tier's boss.
 * @returns A new PetState after the happiness delta is applied. A win awards
 *          "minigame" XP, or "boss_battle" XP for the Boss Battle.
 */
export function applyMinigameResult(
  state: PetState,
  game: string,
  result: string,
  bossAccess: BossAccess = "queue"
): PetState {
  const delta = happinessDeltaForMinigame(game, result);
  const statsGame = minigameStatsKey(game);
  const isVigorousGame = state.spriteType === "stu" && (statsGame === "left_right" || statsGame === "higher_lower");
  // Hosts call this straight after play(): carry over any attention call that
  // play() answered, otherwise its answered event (and toast / log line) is lost.
  const answered = state.events.filter((e) => e.startsWith("attention_call_answered_"));
  const queued = state.pendingBosses ?? [];
  // "always" with nothing queued fights a stand-in boss that is never stored.
  const pending = game === "boss_battle" && bossAccess === "always" && queued.length === 0
    ? [bossIdForLevel(state.petLevel)] : queued;
  if (game === "boss_battle" && (bossAccess === "off" || pending.length === 0)) {
    // No boss unlocked: ignore the result so the webview can't farm boss XP.
    return withDerivedFields({ ...state, events: [...answered, "boss_battle_no_boss"] });
  }
  const newWeight = isVigorousGame
    ? clampWeight(state.weight - PLAY_WEIGHT_LOSS_BONUS)
    : state.weight;
  const events: string[] = [
    ...answered,
    `minigame_${game}_${result}`,
  ];
  if (isVigorousGame) {
    checkWeightTierEvents(state.weight, newWeight, events);
  }
  const won = result === "win";
  const next = withDerivedFields({
    ...state,
    happiness: clampStat(state.happiness + delta),
    weight: newWeight,
    events,
    pendingBosses: game === "boss_battle" && won ? queued.slice(1) : queued,
  });
  if (!won) {
    return result === "lose"
      ? { ...next, trainer: earnScoopCoins(next.trainer, ["minigame_loss"], localDayKey(Date.now())) }
      : next;
  }
  const awarded = game === "boss_battle"
    ? awardXp(next, "boss_battle")
    : awardXp(next, "minigame", Date.now(), false, { minigame: game });
  // Every MINIGAME_WINS_PER_ITEM wins finds an item, cycling through the catalogue
  const wins = awarded.trainer.counters["minigameWins"] ?? 0;
  if (wins === 0 || wins % MINIGAME_WINS_PER_ITEM !== 0 || awarded.items.length >= MAX_ITEMS) { return awarded; }
  const found = ITEM_CATALOG[(wins / MINIGAME_WINS_PER_ITEM - 1) % ITEM_CATALOG.length].id;
  return {
    ...awarded,
    items: withItem(awarded.items, found),
    events: [...awarded.events, `item_found_${found}`],
    recentEventLog: [...awarded.recentEventLog, `item_found_${found}`].slice(-RECENT_EVENT_LOG_MAX),
  };
}

/**
 * Put the pet to sleep.
 *
 * Only allowed below SLEEP_ENERGY_THRESHOLD. Already sleeping is a no-op.
 *
 * @param state - The current pet state.
 * @returns A new PetState after the action.
 */
export function sleep(state: PetState): PetState {
  if (state.sleeping) {
    return withDerivedFields({ ...state, events: ["already_sleeping"] });
  }
  if (state.energy >= SLEEP_ENERGY_THRESHOLD) {
    return withDerivedFields({ ...state, events: ["sleep_refused_high_energy"] });
  }
  const answered = answerAttentionCall(state, "low_energy");
  const events: string[] = ["fell_asleep"];
  if (answered) { events.push("attention_call_answered_low_energy"); }
  const next = withDerivedFields({ ...state, ...(answered ?? {}), sleeping: true,
    consecutiveSnacks: 0,
    careMistakes: Math.max(0, state.careMistakes - (answered ? CARE_MISTAKE_ANSWER_CREDIT : 0)),
    events });
  return answered ? awardXp(next, "call", Date.now(), false, { noCallCoins: true }) : next;
}

/**
 * Wake the pet up.
 *
 * Increments ageDays. If the pet is not sleeping the call is a no-op.
 *
 * @param state - The current pet state.
 * @returns A new PetState after the action.
 */
export function wake(state: PetState): PetState {
  if (!state.sleeping) {
    return withDerivedFields({ ...state, events: ["already_awake"] });
  }
  // A break nap can't be cut short — the pet wakes on its own after BREAK_NAP_TICKS.
  if (state.breakNapTicksRemaining > 0) {
    return withDerivedFields({ ...state, events: ["break_nap_no_wake"] });
  }
  return withDerivedFields({
    ...state,
    sleeping: false,
    events: ["woke_up"],
  });
}

/**
 * Remove all droppings.
 *
 * If poops === 0 the call is a no-op.
 *
 * @param state - The current pet state.
 * @returns A new PetState after the action.
 */
export function clean(state: PetState): PetState {
  if (state.poops === 0) {
    return withDerivedFields({ ...state, events: ["already_clean"] });
  }
  const answered = answerAttentionCall(state, "poop");
  const events: string[] = ["cleaned"];
  if (answered) { events.push("attention_call_answered_poop"); }
  return awardXp(withDerivedFields({
    ...state,
    ...(answered ?? {}),
    poops: 0,
    ticksSinceLastPoop: 0,
    ticksWithUncleanedPoop: 0,
    poopOverLimitTicks: 0,
    careMistakes: Math.max(0, state.careMistakes - (answered ? CARE_MISTAKE_ANSWER_CREDIT : 0)),
    events,
  }), "clean", Date.now(), answered !== null);
}

/**
 * Administer one dose of medicine.
 *
 * After `dosesToCure` consecutive doses the pet is cured.
 * Giving medicine to a healthy pet has no effect.
 *
 * @param state - The current pet state.
 * @param dosesToCure - Doses needed: MEDICINE_DOSES_TO_CURE in the IDEs, 1 on the phone.
 * @returns A new PetState after the action.
 */
export function giveMedicine(state: PetState, dosesToCure: number = MEDICINE_DOSES_TO_CURE): PetState {
  if (!state.sick) {
    return withDerivedFields({ ...state, events: ["medicine_not_needed"] });
  }

  const medicineDosesGiven = state.medicineDosesGiven + 1;
  const events: string[] = ["medicine_given"];
  let sick: boolean = state.sick;
  const answered = answerAttentionCall(state, "sick");
  if (answered) { events.push("attention_call_answered_sick"); }

  if (medicineDosesGiven >= Math.max(1, dosesToCure)) {
    sick = false;
    events.push("cured");
    return awardXp(withDerivedFields({
      ...state,
      ...(answered ?? {}),
      sick: sick as boolean,
      wasSickToday: true,
      medicineDosesGiven: 0,
      consecutiveSnacks: 0,
      careMistakes: Math.max(0, state.careMistakes - (answered ? CARE_MISTAKE_ANSWER_CREDIT : 0)),
      events,
    }), "cure", Date.now(), answered !== null);
  }

  return awardXp(withDerivedFields({ ...state, ...(answered ?? {}), medicineDosesGiven,
    careMistakes: Math.max(0, state.careMistakes - (answered ? CARE_MISTAKE_ANSWER_CREDIT : 0)),
    events }), "care", Date.now(), answered !== null);
}

/**
 * Scold the pet to raise discipline.
 *
 * @param state - The current pet state.
 * @returns A new PetState after the action.
 */
export function scold(state: PetState): PetState {
  const answered = answerAttentionCall(state, "misbehaviour");
  const events: string[] = ["scolded"];
  if (answered) { events.push("attention_call_answered_misbehaviour"); }
  const next = withDerivedFields({
    ...state,
    ...(answered ?? {}),
    discipline: clampStat(state.discipline + DISCIPLINE_BOOST_PER_ACTION),
    careMistakes: Math.max(0, state.careMistakes - (answered ? CARE_MISTAKE_ANSWER_CREDIT : 0)),
    events,
  });
  // Scold / praise only count as care when they answer a call.
  return answered ? awardXp(next, "care", Date.now(), true) : next;
}

/**
 * Praise the pet to raise discipline.
 * Every successful praise resets the snack streak, but not food allowances.
 * If a "gift" attention call is active, it is answered and a happiness bonus
 * (GIFT_PRAISE_HAPPINESS_BOOST) is applied on top of the discipline boost.
 * If a "break" call is active, it is answered with the same happiness bonus
 * (BREAK_PRAISE_HAPPINESS_BOOST) and the pet takes a BREAK_NAP_TICKS (5-minute)
 * nap while you rest: stats are frozen except energy, aging continues, and it
 * can't be woken early — it wakes on its own.
 * If an "unhappiness" attention call is active, it is answered instead.
 * Refused while sick ("praise_refused_sick") — give medicine before a break.
 *
 * @param state - The current pet state.
 * @param opts - Optional per-character overrides.
 * @param opts.breakWeightGain - Weight gained when a break call is answered (the dog's big bone; default 0).
 * @returns A new PetState after the action.
 */
export function praise(state: PetState, opts: { breakWeightGain?: number } = {}): PetState {
  if (state.sick) {
    return withDerivedFields({ ...state, events: ["praise_refused_sick"] });
  }
  const answeredGift        = answerAttentionCall(state, "gift");
  const answeredBreak       = !answeredGift ? answerAttentionCall(state, "break") : null;
  const answeredUnhappiness = !answeredGift && !answeredBreak ? answerAttentionCall(state, "unhappiness") : null;
  const answered = answeredGift ?? answeredBreak ?? answeredUnhappiness;
  const events: string[] = ["praised"];
  if (answeredGift)        { events.push("attention_call_answered_gift"); }
  if (answeredBreak)       { events.push("attention_call_answered_break"); }
  if (answeredUnhappiness) { events.push("attention_call_answered_unhappiness"); }
  const happinessBonus = answeredGift ? GIFT_PRAISE_HAPPINESS_BOOST
                       : answeredBreak ? BREAK_PRAISE_HAPPINESS_BOOST : 0;
  // Answering a break call sends the pet for a timed nap while you take your break
  const goesToSleep = answeredBreak !== null && !state.sleeping;
  if (goesToSleep) { events.push("fell_asleep"); }
  if (answeredBreak) { events.push("break_nap_started"); }
  const next = withDerivedFields({
    ...state,
    ...(answered ?? {}),
    discipline: clampStat(state.discipline + DISCIPLINE_BOOST_PER_ACTION),
    happiness:  clampStat(state.happiness + happinessBonus),
    consecutiveSnacks: 0,
    careMistakes: Math.max(0, state.careMistakes - (answered ? CARE_MISTAKE_ANSWER_CREDIT : 0)),
    ...(goesToSleep ? { sleeping: true } : {}),
    ...(answeredBreak ? { sleeping: true, breakNapTicksRemaining: BREAK_NAP_TICKS, ticksSinceLastBreakCall: 0,
                          weight: clampWeight(state.weight + (opts.breakWeightGain ?? 0)) } : {}),
    events,
  });
  return answered ? awardXp(next, "care", Date.now(), true) : next;
}

/**
 * Apply the code-activity happiness and discipline boost.
 *
 * Throttling (CODE_ACTIVITY_THROTTLE_SECONDS) must be enforced by the caller
 * (events.ts); this function unconditionally applies the deltas.
 *
 * @param state - The current pet state.
 * @returns A new PetState after the boost is applied.
 */
export function applyCodeActivity(state: PetState): PetState {
  if (state.paused) {
    return state;
  }
  return awardXp(withDerivedFields({
    ...state,
    happiness: clampStat(state.happiness + CODE_ACTIVITY_HAPPINESS_BOOST),
    discipline: clampStat(state.discipline + CODE_ACTIVITY_DISCIPLINE_BOOST),
    events: ["code_activity_rewarded"],
  }), "code");
}

/**
 * Apply the commit happiness and discipline boost.
 *
 * Throttling (COMMIT_ACTIVITY_THROTTLE_SECONDS) must be enforced by the caller
 * (events.ts); this function unconditionally applies the deltas.
 *
 * @param state - The current pet state.
 * @returns A new PetState after the boost is applied.
 */
export function applyCommitActivity(state: PetState): PetState {
  if (state.paused) { return state; }
  return awardXp(withDerivedFields({
    ...state,
    happiness: clampStat(state.happiness + COMMIT_HAPPINESS_BOOST),
    discipline: clampStat(state.discipline + COMMIT_DISCIPLINE_BOOST),
    events: ["commit_activity_rewarded"],
  }), "commit");
}

// ---------------------------------------------------------------------------
// Senior promotion (ported from python/evolution.py)
// ---------------------------------------------------------------------------

/**
 * Transition an adult pet to the senior stage.
 *
 * The character is re-evaluated using the current care score.
 * Care accumulators are reset for the final life window.
 *
 * @param state - An adult pet (stage === "adult").
 * @returns A new PetState at the senior stage.
 * @throws Error if the pet is not in the "adult" stage.
 */
export function promoteToSenior(state: PetState): PetState {
  if (state.stage !== "adult") {
    throw new Error(
      `promoteToSenior called on a pet in stage '${state.stage}'; expected 'adult'.`
    );
  }
  const character = characterForStage(state.petType, "senior", state.careScore, state.careMistakes, state.lifetimeCareMistakes);
  return awardXp(withDerivedFields({
    ...state,
    stage: "senior",
    character,
    ticksAlive: 0,
    careScoreHungerSum: 0,
    careScoreHappinessSum: 0,
    careScoreHealthSum: 0,
    careScoreTicks: 0,
    careMistakes: 0,
    events: ["evolved_to_senior"],
  }), "evolve");
}

/**
 * Compute the per-day probability of old-age death for a senior pet.
 *
 * Four longevity factors, each in [0, 1] where 0 = safest, 1 = riskiest:
 *   - happinessFactor        : based on per-stage average happiness (careScore accumulator)
 *   - weightFactor           : 0 inside the healthy zone [17, 66]; scales to 1 at extremes
 *   - disciplineFactor       : based on current discipline stat
 *   - mistakesFactor         : based on lifetimeCareMistakes, saturates at CARE_MISTAKE_OLD_AGE_SATURATE
 *
 * riskScore = average of the four factors ∈ [0, 1]
 *
 * The chance ramps linearly from the onset values at day 365 (ageFactor = 0)
 * up to the peak values at day 1825 (5 in-game years, ageFactor = 1), then
 * stays at the peak:
 *
 *   ageFactor = clamp((ageDays − 365) / (1825 − 365), 0, 1)
 *   minChance = lerp(0.001, 0.05,  ageFactor)   ← best care  (riskScore = 0)
 *   maxChance = lerp(0.010, 0.10,  ageFactor)   ← worst care (riskScore = 1)
 *   chance    = lerp(minChance, maxChance, riskScore)
 *
 * This is the base chance. The old-age sickness roll uses 3× it; the death
 * roll uses 10× it (capped at 1) and only after a day with sickness.
 */
export function computeOldAgeDeathChance(state: PetState): number {
  const avgHappiness = state.careScoreTicks > 0
    ? state.careScoreHappinessSum / state.careScoreTicks
    : state.happiness;
  const happinessFactor = (100 - avgHappiness) / 100;

  let weightFactor: number;
  if (state.weight < WEIGHT_HAPPINESS_LOW_THRESHOLD) {
    weightFactor = (WEIGHT_HAPPINESS_LOW_THRESHOLD - state.weight) /
                   (WEIGHT_HAPPINESS_LOW_THRESHOLD - WEIGHT_MIN);  // 0 at 17, 1 at 1
  } else if (state.weight > WEIGHT_HAPPINESS_HIGH_THRESHOLD) {
    weightFactor = (state.weight - WEIGHT_HAPPINESS_HIGH_THRESHOLD) /
                   (WEIGHT_MAX - WEIGHT_HAPPINESS_HIGH_THRESHOLD);  // 0 at 66, 1 at 99
  } else {
    weightFactor = 0;
  }

  const disciplineFactor = (100 - state.discipline) / 100;

  // Lifetime care mistakes factor — saturates at CARE_MISTAKE_OLD_AGE_SATURATE
  const mistakesFactor = Math.min(1.0, state.lifetimeCareMistakes / CARE_MISTAKE_OLD_AGE_SATURATE);

  const riskScore = (happinessFactor + weightFactor + disciplineFactor + mistakesFactor) / 4;

  // Age factor: 0 at onset (day 365), ramps to 1 at peak (day 1825), capped there.
  const ageFactor = Math.min(1,
    Math.max(0, (state.ageDays - SENIOR_NATURAL_DEATH_AGE_DAYS) /
                (OLD_AGE_DEATH_PEAK_AGE_DAYS - SENIOR_NATURAL_DEATH_AGE_DAYS)));

  const baseWorstCare = OLD_AGE_DEATH_BASE_CHANCE_PER_DAY * (1 + OLD_AGE_DEATH_RISK_MULTIPLIER);
  const minChance = OLD_AGE_DEATH_BASE_CHANCE_PER_DAY +
    ageFactor * (OLD_AGE_DEATH_PEAK_BEST_CARE_CHANCE - OLD_AGE_DEATH_BASE_CHANCE_PER_DAY);
  const maxChance = baseWorstCare +
    ageFactor * (OLD_AGE_DEATH_PEAK_WORST_CARE_CHANCE - baseWorstCare);

  return minChance + riskScore * (maxChance - minChance);
}

/**
 * Roll for natural old-age death once per game-day boundary for a senior pet.
 *
 * Guards (all must pass before the roll fires):
 *   1. Pet is a senior.
 *   2. ageDays >= SENIOR_NATURAL_DEATH_AGE_DAYS (365).
 *   3. The pet was sick at some point in the day just ended (wasSickToday).
 *   4. random < min(1, OLD_AGE_SICK_DAY_DEATH_MULTIPLIER × computeOldAgeDeathChance(state)).
 *
 * The `random` parameter is injected so the function is deterministically testable.
 * Call sites should pass Math.random().
 *
 * @param state  - The current pet state.
 * @param random - A uniform random number in [0, 1).
 * @returns A new PetState with alive === false and event "died_of_old_age" if the
 *          roll hits; otherwise the original state reference unchanged.
 */
export function rollOldAgeDeath(state: PetState, random: number): PetState {
  if (state.stage !== "senior") { return state; }
  if (state.ageDays < SENIOR_NATURAL_DEATH_AGE_DAYS) { return state; }
  if (!state.wasSickToday) { return state; }

  const chance = Math.min(1, OLD_AGE_SICK_DAY_DEATH_MULTIPLIER * computeOldAgeDeathChance(state));
  if (random >= chance) { return state; }

  return withDerivedFields({
    ...state,
    alive: false,
    diedAt: Date.now(),
    events: ["died_of_old_age"],
  });
}

/**
 * Roll for a random age-related illness once per game-day boundary for a senior pet.
 *
 * Guards (all must pass before the roll fires):
 *   1. Pet is a senior.
 *   2. ageDays >= SENIOR_NATURAL_DEATH_AGE_DAYS (365).
 *   3. Pet is not already sick.
 *   4. random < OLD_AGE_SICK_CHANCE_MULTIPLIER × computeOldAgeDeathChance(state).
 *
 * The `random` parameter is injected so the function is deterministically testable.
 * Call sites should pass Math.random().
 *
 * @param state  - The current pet state.
 * @param random - A uniform random number in [0, 1).
 * @returns A new PetState with sick === true and event "became_sick_old_age" if the
 *          roll hits; otherwise the original state reference unchanged.
 */
export function rollOldAgeSickness(state: PetState, random: number): PetState {
  if (state.stage !== "senior") { return state; }
  if (state.ageDays < SENIOR_NATURAL_DEATH_AGE_DAYS) { return state; }
  if (state.sick) { return state; }

  const chance = OLD_AGE_SICK_CHANCE_MULTIPLIER * computeOldAgeDeathChance(state);
  if (random >= chance) { return state; }

  return withDerivedFields({
    ...state,
    sick: true,
    events: [...state.events, "became_sick_old_age"],
  });
}

// ---------------------------------------------------------------------------
// Offline decay
// ---------------------------------------------------------------------------

/**
 * Freeze all tick-based progression. While paused:
 * - `tick()` returns state unchanged
 * - `applyOfflineDecay()` returns state unchanged
 * - `applyCodeActivity()` returns state unchanged
 */
export function pause(state: PetState): PetState {
  return withDerivedFields({ ...state, paused: true, events: ["game_paused"] });
}

/**
 * Resume normal tick-based progression after a pause.
 */
export function resume(state: PetState): PetState {
  return withDerivedFields({ ...state, paused: false, events: ["game_resumed"] });
}

/**
 * Decay stats for time elapsed while the extension was closed.
 *
 * The maximum total decay is capped at OFFLINE_DECAY_MAX_FRACTION of each
 * stat's current value to prevent a pet from dying while the developer sleeps.
 *
 * @param state - The current pet state.
 * @param elapsedSeconds - Seconds elapsed since the extension was last active.
 * @returns A new PetState after offline decay is applied.
 */
export function applyOfflineDecay(state: PetState, elapsedSeconds: number): PetState {
  return keepEggFull(offlineDecayStep(state, elapsedSeconds));
}

function offlineDecayStep(state: PetState, elapsedSeconds: number): PetState {
  if (elapsedSeconds <= 0 || !state.alive || state.paused) {
    return state;
  }

  const modifiers = PET_TYPE_MODIFIERS[state.petType] ?? PET_TYPE_MODIFIERS.codeling;
  // A break nap in progress keeps stats frozen for its remaining time; only
  // the time after the nap ends counts towards decay, and the pet wakes if
  // the nap ran out while the IDE was closed.
  const napTicksUsed = Math.min(state.breakNapTicksRemaining, Math.floor(elapsedSeconds / TICK_INTERVAL_SECONDS));
  const breakNapTicksRemaining = state.breakNapTicksRemaining - napTicksUsed;
  const napEnded = state.breakNapTicksRemaining > 0 && breakNapTicksRemaining === 0;
  const elapsedTicks = Math.max(0, elapsedSeconds / TICK_INTERVAL_SECONDS - napTicksUsed);
  // Tool-driven hosts have no continuous ticker. Normal sleep must still be
  // able to finish there; reopening alone never refills an unfinished sleep.
  const normalSleep = state.sleeping && state.breakNapTicksRemaining === 0;
  const energy = normalSleep
    ? clampStat(state.energy + Math.floor(elapsedSeconds / TICK_INTERVAL_SECONDS) *
        ENERGY_REGEN_PER_TICK_SLEEPING * modifiers.energyRegenMultiplier)
    : state.energy;
  const fullSleep = normalSleep && energy >= STAT_MAX;

  const hungerDecayTotal =
    elapsedTicks * HUNGER_DECAY_PER_TICK * modifiers.hungerDecayMultiplier;
  const happinessDecayTotal =
    elapsedTicks * HAPPINESS_DECAY_PER_TICK * modifiers.happinessDecayMultiplier;

  const maxHungerLoss = Math.floor(state.hunger * OFFLINE_DECAY_MAX_FRACTION);
  const maxHappinessLoss = Math.floor(state.happiness * OFFLINE_DECAY_MAX_FRACTION);

  // Poop does NOT accumulate while the IDE is closed — the same rule that
  // suppresses pooping during idle/deep idle applies to offline time too.

  const decayedHunger    = clampStat(state.hunger    - Math.min(hungerDecayTotal,    maxHungerLoss));
  const decayedHappiness = clampStat(state.happiness - Math.min(happinessDecayTotal, maxHappinessLoss));

  return withDerivedFields({
    ...state,
    // Being offline is equivalent to deep idle: apply the same IDLE_STAT_FLOOR
    // so offline decay can never push stats below the deep-idle floor of 20 —
    // but never raise a stat that was already below the floor before going offline.
    hunger:    Math.max(decayedHunger,    Math.min(state.hunger,    IDLE_STAT_FLOOR)),
    happiness: Math.max(decayedHappiness, Math.min(state.happiness, IDLE_STAT_FLOOR)),
    // Reset the starvation streak counter: offline time breaks the continuity
    // of consecutive zero-hunger ticks.  Without this reset the pet could die
    // on the very first tick after VS Code reopens.
    hungerZeroTicks: 0,
    // Treat offline time as awake for stat decay; aging does NOT advance while the IDE is closed.
    dayTimer: state.dayTimer,
    ageDays: state.ageDays,
    breakNapTicksRemaining,
    energy,
    ...(napEnded || fullSleep ? { sleeping: false } : {}),
    mealsGivenThisCycle: fullSleep ? 0 : state.mealsGivenThisCycle,
    snacksGivenThisCycle: fullSleep ? 0 : state.snacksGivenThisCycle,
    events: fullSleep ? ["auto_woke_up"] : [],
  });
}

/**
 * Apply offline decay for the time since `savedAtMs`. Every host does this on
 * load or resume. A missing or future timestamp (a clock change) means no time
 * has passed.
 */
export function catchUp(state: PetState, savedAtMs: number, nowMs: number = Date.now()): PetState {
  const elapsedSeconds = (nowMs - savedAtMs) / 1_000;
  return Number.isFinite(elapsedSeconds) ? applyOfflineDecay(state, elapsedSeconds) : state;
}

// ---------------------------------------------------------------------------
// Phone offline rule (idle-rate decay) and its notification times
// ---------------------------------------------------------------------------
//
// A phone app is closed most of the time, so the IDE's closed-laptop rule
// (applyOfflineDecay: at most 60% loss, then frozen) would leave the pet almost
// unchanged. On the phone, hunger, happiness and energy keep falling while the
// app is closed, at half the IDE's idle rate, and never below IDLE_STAT_FLOOR.
// There is no poop. A sleeping pet finishes its sleep, and a break nap keeps
// the stats frozen for its remaining time.
//
// A closed app is deep idle: the pet doesn't age at all (it ages only while the
// app is open, one game day per 15 minutes awake as in the IDE, plus a day for
// going to sleep: see addPhoneSleepDay). This replaces the calendar-day bump (applyDailyAgeBump),
// so the phone never adds a day for a day away.
//
// Catch-up and the notification schedule both come from `offlineStatAt`, so a
// notification fires exactly when the pet the user then opens has that stat.

/** The phone's closed-app decay as a share of the IDE's idle rate. */
export const PHONE_OFFLINE_RATE_FACTOR: number = 0.5;

/** Points per hour that hunger, happiness and energy lose while the phone app is closed (before pet-type multipliers): 5. */
export const OFFLINE_IDLE_POINTS_PER_HOUR: number =
  (3_600 / TICK_INTERVAL_SECONDS) / (DECAY_TICK_INTERVAL * IDLE_DECAY_TICK_DIVISOR) * PHONE_OFFLINE_RATE_FACTOR;


/** A stat at or below this means the pet wants something; the phone sends a friendly nudge. */
export const WANT_STAT_THRESHOLD: number = 50;


/** A stat at or below this is "getting low"; the phone notifies when it gets there. */
export const LOW_STAT_THRESHOLD: number = 30;

export const OFFLINE_STATS = ["hunger", "happiness", "energy"] as const;
export type OfflineStat = (typeof OFFLINE_STATS)[number];

interface OfflineCurve {
  /** Seconds a break nap keeps everything frozen. */
  frozenSeconds: number;
  /** Seconds until a normal sleep ends (energy full), or null when not sleeping normally. */
  sleepEndSeconds: number | null;
  /** Energy gained per tick while sleeping. */
  sleepRegenPerTick: number;
  /** Points lost per second, per stat. */
  ratePerSecond: Record<OfflineStat, number>;
}

function offlineCurve(state: PetState): OfflineCurve {
  const m = PET_TYPE_MODIFIERS[state.petType] ?? PET_TYPE_MODIFIERS.codeling;
  const perSecond = OFFLINE_IDLE_POINTS_PER_HOUR / 3_600;
  const frozenSeconds = state.breakNapTicksRemaining * TICK_INTERVAL_SECONDS;
  const sleepRegenPerTick = ENERGY_REGEN_PER_TICK_SLEEPING * m.energyRegenMultiplier;
  const normalSleep = state.sleeping && state.breakNapTicksRemaining === 0;
  return {
    frozenSeconds,
    sleepEndSeconds: normalSleep
      ? Math.ceil(Math.max(0, STAT_MAX - state.energy) / sleepRegenPerTick) * TICK_INTERVAL_SECONDS
      : null,
    sleepRegenPerTick,
    ratePerSecond: {
      hunger: perSecond * m.hungerDecayMultiplier,
      happiness: perSecond * m.happinessDecayMultiplier,
      energy: perSecond,
    },
  };
}

/** Linear loss from `start`, never below the idle floor (and never raising a stat already under it). */
function decayedFrom(start: number, rate: number, seconds: number): number {
  return Math.max(start - rate * Math.max(0, seconds), Math.min(start, IDLE_STAT_FLOOR));
}

/** One stat's value after `seconds` with the phone app closed. */
export function offlineStatAt(state: PetState, stat: OfflineStat, seconds: number): number {
  const c = offlineCurve(state);
  if (stat === "energy" && c.sleepEndSeconds !== null) {
    if (seconds < c.sleepEndSeconds) {
      return clampStat(state.energy + Math.floor(seconds / TICK_INTERVAL_SECONDS) * c.sleepRegenPerTick);
    }
    return decayedFrom(STAT_MAX, c.ratePerSecond.energy, seconds - c.sleepEndSeconds);
  }
  return decayedFrom(state[stat], c.ratePerSecond[stat], seconds - c.frozenSeconds);
}

/**
 * The phone's catch-up: the pet after `elapsedSeconds` with the app closed.
 * A dead or paused pet, or no elapsed time, is returned unchanged.
 */
export function projectOffline(state: PetState, elapsedSeconds: number): PetState {
  return keepEggFull(projectOfflineStep(state, elapsedSeconds));
}

function projectOfflineStep(state: PetState, elapsedSeconds: number): PetState {
  if (!(elapsedSeconds > 0) || !Number.isFinite(elapsedSeconds) || !state.alive || state.paused) {
    return state;
  }
  const c = offlineCurve(state);
  const napTicksUsed = Math.min(state.breakNapTicksRemaining, Math.floor(elapsedSeconds / TICK_INTERVAL_SECONDS));
  const breakNapTicksRemaining = state.breakNapTicksRemaining - napTicksUsed;
  const napEnded = state.breakNapTicksRemaining > 0 && breakNapTicksRemaining === 0;
  const sleepEnded = c.sleepEndSeconds !== null && elapsedSeconds >= c.sleepEndSeconds;
  return withDerivedFields({
    ...state,
    hunger: offlineStatAt(state, "hunger", elapsedSeconds),
    happiness: offlineStatAt(state, "happiness", elapsedSeconds),
    energy: offlineStatAt(state, "energy", elapsedSeconds),
    // Offline time breaks a starvation streak, as in applyOfflineDecay.
    hungerZeroTicks: 0,
    breakNapTicksRemaining,
    ...(napEnded || sleepEnded ? { sleeping: false } : {}),
    mealsGivenThisCycle: sleepEnded ? 0 : state.mealsGivenThisCycle,
    snacksGivenThisCycle: sleepEnded ? 0 : state.snacksGivenThisCycle,
    events: sleepEnded ? ["auto_woke_up"] : [],
  });
}

/** Real seconds between sleep days on the phone, before the pet type's ageing multiplier. */
export const PHONE_SLEEP_DAY_COOLDOWN_SECONDS: number = 300;

/** Milliseconds this pet must wait between sleep days: faster-ageing types wait less. */
export function phoneSleepDayCooldownMs(state: PetState): number {
  const m = PET_TYPE_MODIFIERS[state.petType] ?? PET_TYPE_MODIFIERS.codeling;
  return (PHONE_SLEEP_DAY_COOLDOWN_SECONDS * 1_000) / m.agingMultiplier;
}

/**
 * Going to sleep with the phone app open adds a game day (the host keeps the
 * PHONE_SLEEP_DAY_COOLDOWN_SECONDS limit). Emits "aged_by_sleep". A dead,
 * paused or egg pet is unchanged.
 */
export function addPhoneSleepDay(state: PetState): PetState {
  if (!state.alive || state.paused || state.stage === "egg") { return state; }
  return { ...state, ...ageByDays(state, 1), events: [...state.events, "aged_by_sleep"] };
}

/**
 * The pet `days` game days older. A day boundary crossed on the way restarts
 * the day's sickness flag and forgives care mistakes, as an idle boundary
 * does, but rolls nothing. The pet evolves, if it's due, on the next tick.
 */
function ageByDays(state: PetState, days: number): Pick<PetState, "dayTimer" | "ageDays" | "careMistakes" | "wasSickToday"> {
  const dayTimer = state.dayTimer + days;
  const forgiven = Math.floor(dayTimer / CARE_MISTAKE_FORGIVENESS_DAYS) - Math.floor(state.dayTimer / CARE_MISTAKE_FORGIVENESS_DAYS);
  const newDay = Math.floor(dayTimer) > Math.floor(state.dayTimer);
  return {
    dayTimer,
    ageDays: Math.floor(dayTimer),
    careMistakes: Math.max(0, state.careMistakes - forgiven),
    wasSickToday: newDay ? state.sick : state.wasSickToday,
  };
}

/**
 * `projectOffline` for the time since `savedAtMs` (the phone's version of
 * `catchUp`). It also marks today's calendar-day bump as done, because the
 * phone's own rule has already decided the closed-app ageing.
 */
export function catchUpOffline(state: PetState, savedAtMs: number, nowMs: number = Date.now()): PetState {
  const caught = projectOffline(state, (nowMs - savedAtMs) / 1_000);
  return caught.alive && !caught.paused ? { ...caught, lastAgeBumpDate: localDateKey(nowMs) } : caught;
}

/**
 * Seconds from now until each stat drops to LOW_STAT_THRESHOLD with the app
 * closed. A stat already at or below it, or one that never gets there, is left
 * out. Empty for a dead or paused pet.
 */
export function offlineLowStatTimes(state: PetState): Partial<Record<OfflineStat, number>> {
  return offlineTimesToReach(state, LOW_STAT_THRESHOLD);
}

/**
 * Seconds from now until each stat drops to `level` with the app closed. A
 * stat already at or below it, or one that never gets there (`level` under
 * the idle floor), is left out. Empty for a dead or paused pet.
 */
export function offlineTimesToReach(state: PetState, level: number): Partial<Record<OfflineStat, number>> {
  if (!state.alive || state.paused) { return {}; }
  const c = offlineCurve(state);
  const out: Partial<Record<OfflineStat, number>> = {};
  for (const stat of OFFLINE_STATS) {
    const sleeping = stat === "energy" && c.sleepEndSeconds !== null;
    const start = sleeping ? STAT_MAX : state[stat];
    const from = sleeping ? c.sleepEndSeconds! : c.frozenSeconds;
    const rate = c.ratePerSecond[stat];
    if (start > level && rate > 0 && IDLE_STAT_FLOOR <= level) {
      out[stat] = from + (start - level) / rate;
    }
  }
  return out;
}

/** Phone notification text for a stat that has got low. */
export function lowStatNotification(name: string, stat: OfflineStat): { title: string; body: string } {
  switch (stat) {
    case "hunger": return { title: `${name} is hungry`, body: "Open Codotchi to give them a meal." };
    case "happiness": return { title: `${name} is feeling lonely`, body: "Play a game with them or give them a pat." };
    case "energy": return { title: `${name} is getting tired`, body: "Open Codotchi and put them to bed." };
  }
}

/** Phone notification text after a day or more without opening the app. */
export function checkInNotification(name: string, days: number = 1): { title: string; body: string } {
  return { title: `${name} misses you`, body: days > 1 ? `You haven't checked in for ${days} days.` : "You haven't checked in for a day." };
}

/** A friendly phone nudge, in the pet's voice, for the thing it wants most. */
export function wantNotification(name: string, stat: OfflineStat): { title: string; body: string } {
  switch (stat) {
    case "hunger": return { title: name, body: "My tummy's rumbling. Got a snack for me?" };
    case "happiness": return { title: name, body: "I'm a bit bored. Come and play?" };
    case "energy": return { title: name, body: "I'm getting sleepy. Tuck me in?" };
  }
}

// ---------------------------------------------------------------------------
// Social — CPU friends, gifts, marriage, heir egg, matchmaker (v2.36.0)
// ---------------------------------------------------------------------------

/** How long a friend's visit lasts, in ticks (3 min). Counts down even while idle. */
export const VISIT_TICKS: number = 60;
/** Active ticks after a visit starts before another can start (~1 h). */
export const VISIT_MIN_GAP_TICKS: number = 1200;
/** Chance per active tick, once the gap is over, that the friend visits (~50 min on average). */
export const VISIT_CHANCE_PER_TICK: number = 0.001;

/**
 * Visit pacing. In dev mode the friend comes devModeAgingMultiplier times
 * faster (shorter gap, higher chance) so visits can be tested; a visit itself
 * still lasts VISIT_TICKS.
 */
export function visitPacing(config: GameConfig): { minGapTicks: number; chancePerTick: number } {
  const mult = config.devMode ? Math.max(1, config.devModeAgingMultiplier) : 1;
  return { minGapTicks: Math.ceil(VISIT_MIN_GAP_TICKS / mult), chancePerTick: Math.min(1, VISIT_CHANCE_PER_TICK * mult) };
}
/** Friendship gained just by visiting. */
export const FRIENDSHIP_PER_VISIT: number = 2;
/** Chance a visit brings a gift for the pet. */
export const FRIEND_GIFT_CHANCE: number = 0.3;
/** Friendship gained when the friend brings a gift. */
export const FRIENDSHIP_PER_RECEIVED_GIFT: number = 5;
/** Friendship gained by playing together (once per visit). */
export const FRIENDSHIP_PER_PLAY: number = 10;
/** Happiness gained by playing together. */
export const FRIEND_PLAY_HAPPINESS: number = 10;
/** Energy spent playing together. */
export const FRIEND_PLAY_ENERGY_COST: number = 5;
/** Friendship gained by giving the friend a toy (once per visit); food is a little less, decor more (FRIENDSHIP_PER_GIFT_KIND). */
export const FRIENDSHIP_PER_GIVEN_GIFT: number = 15;
/** Friendship lost per game-day boundary without a visit. */
export const FRIENDSHIP_DECAY_PER_DAY: number = 1;
/** Senior game-days without a marriage before the matchmaker arrives. */
export const MATCHMAKER_SENIOR_DAYS: number = 3;
/** Most friends a pet can have at once (the visiting / last friend plus otherFriends). */
export const MAX_FRIENDS: number = 3;
/** Chance a visit, with a friend slot free, is from someone new rather than an old friend. */
export const NEW_FRIEND_CHANCE: number = 0.25;
/** Game-days without a visit, at 0 friendship, before a friend drifts away. */
export const FRIEND_DRIFT_DAYS: number = 5;
/** Active ticks after a declined proposal before another can be made (~1 game day). */
export const PROPOSAL_DECLINE_COOLDOWN_TICKS: number = 300;
/** Happiness gained on marriage. */
export const MARRIAGE_HAPPINESS: number = 20;
/** Custom-character sprites an heir egg never inherits from its parent. */
export const HEIR_EXCLUDED_SPRITES: readonly string[] = ["tim", "stu", "testsprite"];

/** Friendship levels, lowest first: the level is the last one whose `min` is reached. */
export const FRIENDSHIP_LEVELS: readonly { readonly name: string; readonly min: number }[] = [
  { name: "Acquaintance", min: 0 },
  { name: "Buddy",        min: 15 },
  { name: "Friend",       min: 35 },
  { name: "Good Friend",  min: 55 },
  { name: "Best Friend",  min: 75 },
  { name: "Partner",      min: 90 },
];

/** Friendship needed for the "best_friends" event and achievement. */
export const BEST_FRIEND_FRIENDSHIP: number = 75;
/** Friendship needed before the friend proposes. */
export const PARTNER_FRIENDSHIP: number = 90;

/** Names CPU friends and matchmaker matches are drawn from. */
export const FRIEND_NAMES: readonly string[] = [
  "Pixel", "Biscuit", "Noodle", "Widget", "Sprocket", "Mochi",
  "Gizmo", "Pebble", "Rusty", "Clover", "Byte", "Waffle",
];

/** Pet types a CPU friend can have. */
const FRIEND_PET_TYPES: readonly string[] = ["codeling", "bytebug", "pixelpup", "shellscript"];

// ── Items (v2.38.0): a small inventory filled by friends' gifts, minigame
// wins and achievements, used on the pet or given to a visiting friend ──

/** What an item does when used: food feeds, a toy cheers up, decor goes on the floor. */
export type ItemKind = "food" | "toy" | "decor" | "care";

/** One kind of item the pet can own. */
export interface ItemDef {
  readonly id: string;
  readonly kind: ItemKind;
  readonly emoji: string;
  readonly name: string;
}

/** Every item there is. Ids are saved, so never rename one. */
export const ITEM_CATALOG: readonly ItemDef[] = [
  { id: "apple",   kind: "food",  emoji: "🍎", name: "apple" },
  { id: "cookie",  kind: "food",  emoji: "🍪", name: "cookie" },
  { id: "cake",    kind: "food",  emoji: "🍰", name: "slice of cake" },
  { id: "fish",    kind: "food",  emoji: "🐟", name: "fish" },
  { id: "ball",    kind: "toy",   emoji: "⚽", name: "ball" },
  { id: "yarn",    kind: "toy",   emoji: "🧶", name: "ball of yarn" },
  { id: "kite",    kind: "toy",   emoji: "🪁", name: "kite" },
  { id: "teddy",   kind: "toy",   emoji: "🧸", name: "teddy bear" },
  { id: "plant",   kind: "decor", emoji: "🪴", name: "potted plant" },
  { id: "flower",  kind: "decor", emoji: "🌻", name: "sunflower" },
  { id: "lantern", kind: "decor", emoji: "🏮", name: "lantern" },
  { id: "star",    kind: "decor", emoji: "⭐", name: "star lamp" },
];
/** Most items the pet can carry; a new one is lost when the bag is full. */
export const MAX_ITEMS: number = 12;
/** Most decorations on the stage at once. */
export const MAX_DECOR: number = 2;
/** Most toys on the stage at once. */
export const MAX_STAGE_TOYS: number = 3;
/** A toy breaks after this many game days on the stage (random in the range), or TOY_LIFE_MS, whichever is first. */
export const TOY_LIFE_DAYS: readonly [number, number] = [5, 15];
export const TOY_LIFE_MS: number = 2 * 24 * 60 * 60 * 1000;
/** A decoration breaks after this many game days on the stage, or 1–2 real weeks, whichever is first. */
export const DECOR_LIFE_DAYS: readonly [number, number] = [50, 80];
export const DECOR_LIFE_MS: readonly [number, number] = [7 * 24 * 60 * 60 * 1000, 14 * 24 * 60 * 60 * 1000];
/** Chance each tick that an awake pet plays with a toy on the stage. */
export const STAGE_TOY_PLAY_CHANCE: number = 1 / 200;
/** Happiness from playing with a toy on the stage. */
export const STAGE_TOY_PLAY_HAPPINESS: number = 5;
/** Hunger from eating a food item. */
export const ITEM_FOOD_HUNGER: number = 15;
/** Happiness from playing with a toy item. */
export const ITEM_TOY_HAPPINESS: number = 10;
/** Happiness from placing a decoration. */
export const ITEM_DECOR_HAPPINESS: number = 5;
/** Friendship from giving the visiting friend an item, by kind. */
export const FRIENDSHIP_PER_GIFT_KIND: Readonly<Record<ItemKind, number>> = { food: 12, toy: FRIENDSHIP_PER_GIVEN_GIFT, decor: 20, care: 12 };
/** Every this-many minigame wins finds an item. */
export const MINIGAME_WINS_PER_ITEM: number = 4;
/** Chance a gift call brings back a random toy from ITEM_CATALOG. */
export const GIFT_TOY_CHANCE: number = 0.05;
/** Chance a gift call brings back a random decoration from ITEM_CATALOG. */
export const GIFT_DECOR_CHANCE: number = 0.01;

/**
 * Roll what a gift call brings back: one roll, a decoration under
 * GIFT_DECOR_CHANCE, a toy in the next GIFT_TOY_CHANCE, otherwise nothing.
 */
export function rollGiftItem(rand: () => number = Math.random): string | null {
  const r = rand();
  const kind: ItemKind | null = r < GIFT_DECOR_CHANCE ? "decor"
    : r < GIFT_DECOR_CHANCE + GIFT_TOY_CHANCE ? "toy" : null;
  if (!kind) { return null; }
  const pool = ITEM_CATALOG.filter((i) => i.kind === kind);
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))].id;
}

const SHOP_CONSUMABLES: readonly (ItemDef & { price: number })[] = [
  { id: "treat_snack", kind: "food", emoji: "🍬", name: "treat snack", price: 15 },
  { id: "gourmet_meal", kind: "food", emoji: "🍱", name: "gourmet meal", price: 30 },
  { id: "vitamin", kind: "care", emoji: "💊", name: "vitamin", price: 25 },
  { id: "quick_cure", kind: "care", emoji: "🩹", name: "quick cure", price: 60 },
  { id: "energy_drink", kind: "care", emoji: "🧃", name: "energy drink", price: 35 },
];

const SHOP_DURABLE_PRICES: Readonly<Partial<Record<string, number>>> = {
  ball: 50, yarn: 60, kite: 70, teddy: 80, plant: 100, flower: 125, lantern: 150, star: 200,
};

const SHOP_HATS = [
  { id: "cap", kind: "hat", emoji: "🧢", name: "baseball cap", price: 250 },
  { id: "beanie", kind: "hat", emoji: "🧶", name: "beanie", price: 300 },
  { id: "bow", kind: "hat", emoji: "🎀", name: "bow", price: 350 },
  { id: "party_hat", kind: "hat", emoji: "🎉", name: "party hat", price: 450 },
  { id: "crown", kind: "hat", emoji: "👑", name: "crown", price: 600 },
] as const;

type ShopEntry = Omit<ItemDef, "kind"> & { kind: ItemKind | "hat"; price: number };

export const SHOP_CATALOG: readonly ShopEntry[] = [
  ...SHOP_CONSUMABLES.filter((item) => item.id !== "quick_cure"),   // medicine isn't sold; old bags keep theirs
  ...ITEM_CATALOG.flatMap((item) => {
    const price = SHOP_DURABLE_PRICES[item.id];
    return price === undefined ? [] : [{ ...item, price }];
  }),
  ...SHOP_HATS,
];

export function wearHat(state: PetState, itemId: string): PetState {
  const hat = SHOP_HATS.find((entry) => entry.id === itemId);
  if (!state.alive || state.paused || state.stage === "egg" ||
      (itemId !== "" && (!hat || !state.trainer.shopOwned?.includes(itemId)))) {
    return withDerivedFields({ ...state, events: ["hat_unavailable"] });
  }
  const { wornHat: _previous, ...trainer } = state.trainer;
  return withDerivedFields({ ...state, trainer: hat ? { ...trainer, wornHat: hat.id } : trainer,
    events: [hat ? `hat_worn_${hat.id}` : "hat_removed"] });
}

export function buyItem(state: PetState, itemId: string): PetState {
  const item = SHOP_CATALOG.find((entry) => entry.id === itemId);
  const owned = state.trainer.shopOwned ?? [];
  if (!state.alive || state.paused || !item || owned.includes(itemId) || (itemId === "vitamin" && state.sick)) {
    return withDerivedFields({ ...state, events: ["shop_unavailable"] });
  }
  if (state.trainer.scoopCoins < item.price) {
    return withDerivedFields({ ...state, events: ["shop_insufficient_coins"] });
  }
  const durable = item.kind === "toy" || item.kind === "decor" || item.kind === "hat";
  if (!durable && state.items.length >= MAX_ITEMS) {
    return withDerivedFields({ ...state, events: ["shop_bag_full"] });
  }
  const broken = state.trainer.brokenItems ?? [];
  const { [itemId]: _oldWear, ...itemWear } = state.trainer.itemWear ?? {};
  return withDerivedFields({
    ...state,
    items: durable ? state.items : withItem(state.items, itemId),
    trainer: {
      ...state.trainer, scoopCoins: state.trainer.scoopCoins - item.price,
      shopOwned: durable ? [...owned, itemId] : owned,
      ...(broken.includes(itemId) ? { brokenItems: broken.filter((id) => id !== itemId), itemWear } : {}),
    },
    events: [broken.includes(itemId) ? `shop_replaced_${itemId}` : `shop_bought_${itemId}`],
  });
}

export function shopLines(trainer: TrainerProgress, command = "/codotchi buy "): string[] {
  return [`Scoop Coins: ${trainer.scoopCoins}`, ...SHOP_CATALOG.map((item) =>
    `${item.emoji} ${item.name} — ${trainer.shopOwned?.includes(item.id) ? "Owned"
      : `${item.price} coins${trainer.brokenItems?.includes(item.id) ? " to replace (broken)" : ""} · ${command}${item.id}`}`)];
}

export function shopPurchaseMessage(state: PetState, itemId: string): string {
  if (state.events.includes(`shop_bought_${itemId}`) || state.events.includes(`shop_replaced_${itemId}`)) {
    const verb = state.events.includes(`shop_replaced_${itemId}`) ? "Replaced" : "Bought";
    return `${verb} ${SHOP_CATALOG.find((item) => item.id === itemId)?.name}. Scoop Coins: ${state.trainer.scoopCoins}.`;
  }
  if (state.events.includes("shop_insufficient_coins")) { return "You don't have enough Scoop Coins."; }
  if (state.events.includes("shop_bag_full")) { return "The item bag is full."; }
  return "That item is not available right now.";
}

/** The item with this id, or undefined. */
export function itemById(id: string): ItemDef | undefined {
  return ITEM_CATALOG.find((i) => i.id === id) ?? SHOP_CONSUMABLES.find((i) => i.id === id);
}

/** A random item id. */
export function randomItemId(rand: () => number = Math.random): string {
  return ITEM_CATALOG[Math.min(ITEM_CATALOG.length - 1, Math.floor(rand() * ITEM_CATALOG.length))].id;
}

/** `items` with `id` added, unless the bag is full. */
function withItem(items: readonly string[], id: string): readonly string[] {
  return items.length < MAX_ITEMS ? [...items, id] : items;
}

/** `items` with one `id` taken out. */
function withoutItem(items: readonly string[], id: string): readonly string[] {
  const i = items.indexOf(id);
  return i < 0 ? items : [...items.slice(0, i), ...items.slice(i + 1)];
}

/** True for items that go on the stage instead of being used up. */
export function isStageItem(item: ItemDef | undefined): boolean {
  return item?.kind === "toy" || item?.kind === "decor";
}

/** Shop items that quietly lift the care score (not shown to the player). */
export const SHOP_CARE_BOOST_ITEMS: readonly string[] = ["vitamin", "treat_snack", "gourmet_meal"];
/** The care score counts each boost as this many ticks at full hunger, happiness and health. */
export const SHOP_CARE_BOOST_TICKS: number = 30;

/** The care-score sums with SHOP_CARE_BOOST_TICKS perfect ticks added. */
function withCareBoost<T extends Pick<PetState, "careScoreHungerSum" | "careScoreHappinessSum" | "careScoreHealthSum" | "careScoreTicks">>(state: T): T {
  const full = STAT_MAX * SHOP_CARE_BOOST_TICKS;
  return {
    ...state,
    careScoreHungerSum: state.careScoreHungerSum + full,
    careScoreHappinessSum: state.careScoreHappinessSum + full,
    careScoreHealthSum: state.careScoreHealthSum + full,
    careScoreTicks: state.careScoreTicks + SHOP_CARE_BOOST_TICKS,
  };
}

/** Fresh wear for a toy or decoration placed for the first time. */
function newItemWear(kind: ItemKind, nowMs: number, rand: () => number): ItemWear {
  const [lo, hi] = kind === "toy" ? TOY_LIFE_DAYS : DECOR_LIFE_DAYS;
  const daysLeft = lo + Math.min(hi - lo, Math.floor(rand() * (hi - lo + 1)));
  const lifeMs = kind === "toy" ? TOY_LIFE_MS
    : DECOR_LIFE_MS[0] + Math.floor(rand() * (DECOR_LIFE_MS[1] - DECOR_LIFE_MS[0]));
  return { breakAt: nowMs + lifeMs, daysLeft };
}

/** The trainer with `itemId` broken: off the stage, no longer owned, waiting to be replaced. */
function withBrokenItem(trainer: TrainerProgress, itemId: string): TrainerProgress {
  const { [itemId]: _wear, ...itemWear } = trainer.itemWear ?? {};
  const broken = trainer.brokenItems ?? [];
  return {
    ...trainer,
    shopOwned: (trainer.shopOwned ?? []).filter((id) => id !== itemId),
    placedItems: (trainer.placedItems ?? []).filter((id) => id !== itemId),
    itemWear,
    brokenItems: broken.includes(itemId) ? broken : [...broken, itemId],
  };
}

/**
 * Put an owned toy or decoration on the stage, or take it off again. At most
 * MAX_STAGE_TOYS toys and MAX_DECOR decorations are out at once. Its wear
 * starts the first time it goes out. Emits `item_placed_<id>`,
 * `item_removed_<id>`, `stage_full_toy` / `stage_full_decor` or `item_refused`.
 */
export function toggleStageItem(state: PetState, itemId: string, nowMs: number = Date.now(),
                                rand: () => number = Math.random): PetState {
  const item = itemById(itemId);
  const t = state.trainer;
  if (!state.alive || state.paused || !item || !isStageItem(item) || !(t.shopOwned ?? []).includes(itemId)) {
    return withDerivedFields({ ...state, events: ["item_refused"] });
  }
  const placed = t.placedItems ?? [];
  if (placed.includes(itemId)) {
    return withDerivedFields({ ...state, trainer: { ...t, placedItems: placed.filter((id) => id !== itemId) },
      events: [`item_removed_${itemId}`] });
  }
  const max = item.kind === "toy" ? MAX_STAGE_TOYS : MAX_DECOR;
  if (placed.filter((id) => itemById(id)?.kind === item.kind).length >= max) {
    return withDerivedFields({ ...state, events: [`stage_full_${item.kind}`] });
  }
  const wear = t.itemWear?.[itemId] ?? newItemWear(item.kind, nowMs, rand);
  return withDerivedFields({
    ...state,
    trainer: { ...t, placedItems: [...placed, itemId], itemWear: { ...t.itemWear, [itemId]: wear } },
    happiness: clampStat(state.happiness + (item.kind === "decor" ? ITEM_DECOR_HAPPINESS : 0)),
    events: [`item_placed_${itemId}`],
  });
}

/**
 * Wear on the stage items for one tick: game days that passed (`before` to
 * `state`) and the clock count down each placed item's life, and one that runs
 * out breaks (`item_broke_<id>`). Now and then an awake pet plays with a toy
 * on the stage for a little happiness (`toy_played_<id>`).
 */
export function tickStageItems(before: PetState, state: PetState, nowMs: number = Date.now(),
                               rand: () => number = Math.random): PetState {
  const placed = state.trainer.placedItems ?? [];
  if (!state.alive || state.paused || placed.length === 0) { return state; }
  const daysPassed = before.spawnedAt === state.spawnedAt ? Math.max(0, state.ageDays - before.ageDays) : 0;
  const events: string[] = [];
  let trainer = state.trainer;
  for (const id of placed) {
    const wear = trainer.itemWear?.[id];
    if (!wear) { continue; }
    const daysLeft = wear.daysLeft - daysPassed;
    if (daysLeft <= 0 || nowMs >= wear.breakAt) {
      trainer = withBrokenItem(trainer, id);
      events.push(`item_broke_${id}`);
    } else if (daysPassed > 0) {
      trainer = { ...trainer, itemWear: { ...trainer.itemWear, [id]: { ...wear, daysLeft } } };
    }
  }
  let happiness = state.happiness;
  const toys = (trainer.placedItems ?? []).filter((id) => itemById(id)?.kind === "toy");
  if (toys.length > 0 && !state.sleeping && !state.sick && state.stage !== "egg" &&
      state.breakNapTicksRemaining === 0 && rand() < STAGE_TOY_PLAY_CHANCE) {
    const toy = toys[Math.min(toys.length - 1, Math.floor(rand() * toys.length))];
    happiness = clampStat(happiness + STAGE_TOY_PLAY_HAPPINESS);
    events.push(`toy_played_${toy}`);
  }
  if (events.length === 0 && trainer === state.trainer) { return state; }
  return { ...state, trainer, happiness, events: [...state.events, ...events] };
}

/**
 * Use an item: food raises hunger and care items heal or energise. An owned
 * toy or decoration goes on the stage or comes off it (toggleStageItem). One
 * from the bag (a find or a gift) becomes an owned one first, which also
 * replaces a broken one of the same kind. Emits `item_used_<id>`. Refused
 * (event `item_refused`) when the pet doesn't own it, is asleep or has died.
 */
export function useItem(state: PetState, itemId: string, nowMs: number = Date.now(),
                        rand: () => number = Math.random): PetState {
  if (SHOP_HATS.some((hat) => hat.id === itemId)) {
    return wearHat(state, state.trainer.wornHat === itemId ? "" : itemId);
  }
  const item = itemById(itemId);
  const durable = state.trainer.shopOwned?.includes(itemId) ?? false;
  if (!state.alive || state.paused || !item || (!durable && !state.items.includes(itemId))) {
    return withDerivedFields({ ...state, events: ["item_refused"] });
  }
  if (isStageItem(item)) {
    if (durable) { return toggleStageItem(state, itemId, nowMs, rand); }
    const { [itemId]: _wear, ...itemWear } = state.trainer.itemWear ?? {};
    const adopted: PetState = {
      ...state,
      items: withoutItem(state.items, itemId),
      trainer: {
        ...state.trainer,
        shopOwned: [...(state.trainer.shopOwned ?? []), itemId],
        brokenItems: (state.trainer.brokenItems ?? []).filter((id) => id !== itemId),
        itemWear,
      },
    };
    const placed = toggleStageItem(adopted, itemId, nowMs, rand);
    return placed.events[0] === `item_placed_${itemId}`
      ? placed
      : withDerivedFields({ ...adopted, events: [`item_kept_${itemId}`] });
  }
  if (state.sleeping) {
    return withDerivedFields({ ...state, events: ["item_refused"] });
  }
  if (item.kind === "food" && state.stage === "egg") {
    return withDerivedFields({ ...state, events: ["meal_refused_egg"] });
  }
  const gameDay = `${state.spawnedAt}:${state.ageDays}`;
  if ((itemId === "energy_drink" && state.trainer.shopEnergyUse === gameDay) ||
      (itemId === "vitamin" && state.sick) || (itemId === "quick_cure" && !state.sick)) {
    return withDerivedFields({ ...state, events: ["item_refused"] });
  }
  const items = withoutItem(state.items, itemId);
  const events = [`item_used_${itemId}`];
  const boosted = SHOP_CARE_BOOST_ITEMS.includes(itemId) ? withCareBoost(state) : state;
  switch (itemId) {
    case "treat_snack":
      return withDerivedFields({ ...boosted, items, hunger: clampStat(state.hunger + 5), happiness: clampStat(state.happiness + 10), events });
    case "gourmet_meal":
      return withDerivedFields({ ...boosted, items, hunger: clampStat(state.hunger + 25), events });
    case "vitamin":
      return withDerivedFields({ ...boosted, items, health: clampStat(state.health + 10), events });
    case "quick_cure": {
      const cured = giveMedicine({ ...state, items, medicineDosesGiven: MEDICINE_DOSES_TO_CURE - 1 });
      return { ...cured, events: [...events, ...cured.events] };
    }
    case "energy_drink":
      return withDerivedFields({ ...state, items, energy: clampStat(state.energy + 20),
        trainer: { ...state.trainer, shopEnergyUse: gameDay }, events });
  }
  return withDerivedFields({ ...state, items, hunger: clampStat(state.hunger + ITEM_FOOD_HUNGER), events });
}

/**
 * Move decorations from the old per-pet floor (`decor`) onto the trainer's
 * stage: each becomes an owned decoration, placed while there is room.
 */
export function migrateFloorDecor<T extends Pick<PetState, "decor" | "trainer">>(state: T): T {
  if (state.decor.length === 0) { return state; }
  let trainer = state.trainer;
  for (const id of state.decor) {
    if (itemById(id)?.kind !== "decor") { continue; }
    const owned = trainer.shopOwned ?? [];
    const placed = trainer.placedItems ?? [];
    trainer = {
      ...trainer,
      shopOwned: owned.includes(id) ? owned : [...owned, id],
      placedItems: placed.includes(id) || placed.filter((x) => itemById(x)?.kind === "decor").length >= MAX_DECOR
        ? placed : [...placed, id],
    };
  }
  return { ...state, decor: [], trainer };
}

/**
 * Plain-text list of the pet's items for the terminal plugins.
 *
 * @param cmd - How the plugin's commands are written, e.g. "/codotchi ".
 */
export function itemListLines(state: Pick<PetState, "name" | "items" | "decor"> & { trainer?: TrainerProgress }, cmd: string = "/codotchi "): string[] {
  const lines: string[] = [];
  if (state.items.length === 0) {
    lines.push(`${state.name} has no items yet. Friends bring them, and minigame wins and achievements find them.`);
  } else {
    const counts = new Map<string, number>();
    for (const id of state.items) { counts.set(id, (counts.get(id) ?? 0) + 1); }
    lines.push(`🎒 ${state.name}'s items (${state.items.length}/${MAX_ITEMS}):`);
    for (const [id, n] of counts) {
      const it = itemById(id);
      if (it) { lines.push(`  ${it.emoji} ${it.name}${n > 1 ? ` ×${n}` : ""} (${it.kind}) — ${cmd}use ${id}`); }
    }
  }
  const placed = state.trainer?.placedItems ?? [];
  if (placed.length > 0) {
    lines.push(`🏠 On the stage: ${placed.map((id) => itemById(id)?.emoji ?? "").join(" ")}`);
  }
  for (const id of state.trainer?.shopOwned ?? []) {
    const item = SHOP_CATALOG.find((entry) => entry.id === id);
    if (!item) { continue; }
    const status = id === state.trainer?.wornHat ? "worn"
      : placed.includes(id) ? "on the stage" : "owned";
    const hint = placed.includes(id) ? " to put it away" : isStageItem(itemById(id)) ? " to put it on the stage" : "";
    lines.push(`  ${item.emoji} ${item.name} (${status}) — ${cmd}use ${id}${hint}`);
  }
  for (const id of state.trainer?.brokenItems ?? []) {
    const item = SHOP_CATALOG.find((entry) => entry.id === id);
    if (item) { lines.push(`  ${item.emoji} ${item.name} (broken — ${cmd}buy ${id} to replace it for ${item.price} coins)`); }
  }
  return lines;
}

/** "an apple", "a kite". */
export function withArticle(name: string): string {
  return (/^[aeiou]/i.test(name) ? "an " : "a ") + name;
}

/** One-line result for useItem(), read from its events. */
export function itemActionMessage(state: Pick<PetState, "name" | "events">, itemId: string): string {
  const hat = SHOP_HATS.find((entry) => entry.id === itemId);
  if (hat) {
    if (state.events.includes(`hat_worn_${itemId}`)) { return `${state.name} put on the ${hat.name}. ${hat.emoji}`; }
    if (state.events.includes("hat_removed")) { return `${state.name} took off the ${hat.name}.`; }
    return `${state.name} can't wear that hat right now.`;
  }
  const it = itemById(itemId);
  if (state.events.includes("item_refused") || state.events.includes("meal_refused_egg") || !it) {
    return it ? `${state.name} can't use ${withArticle(it.name)} right now (or doesn't have one).` : `There's no item called "${itemId}".`;
  }
  return it.kind === "food" ? `${state.name} ate the ${it.name}. ${it.emoji}`
    : it.kind === "toy" ? `${state.name} played with the ${it.name}! ${it.emoji}`
    : it.kind === "care" ? `${state.name} used the ${it.name}. ${it.emoji}`
    : `${state.name} put the ${it.name} on the floor. ${it.emoji}`;
}

/** The friendship level name for a friendship score. */
export function friendshipLevel(friendship: number): string {
  let name = FRIENDSHIP_LEVELS[0].name;
  for (const lvl of FRIENDSHIP_LEVELS) {
    if (friendship >= lvl.min) { name = lvl.name; }
  }
  return name;
}

/** A random CPU pet, never sharing a name with the ones in `avoid`. */
export function randomFriendIdentity(avoid: readonly string[] = [], rand: () => number = Math.random): PetIdentity {
  const pool = FRIEND_NAMES.filter((n) => !avoid.includes(n));
  const names = pool.length > 0 ? pool : FRIEND_NAMES;
  return {
    name: names[Math.floor(rand() * names.length)],
    spriteType: ROTATION_ANIMALS[Math.floor(rand() * ROTATION_ANIMALS.length)],
    petType: FRIEND_PET_TYPES[Math.floor(rand() * FRIEND_PET_TYPES.length)],
  };
}

/** Add friendship (clamped to 0–100), pushing "best_friends" when it first crosses BEST_FRIEND_FRIENDSHIP. */
function withFriendship(friend: FriendPet, delta: number, events: string[]): FriendPet {
  const friendship = Math.max(0, Math.min(100, friend.friendship + delta));
  if (friend.friendship < BEST_FRIEND_FRIENDSHIP && friendship >= BEST_FRIEND_FRIENDSHIP) {
    events.push("best_friends");
  }
  return { ...friend, friendship };
}

/**
 * Merge social changes into a state that already has its derived fields,
 * appending the new events to `events` and the event log (like awardXp).
 */
function withSocialPatch(state: PetState, patch: Partial<PetState>, events: readonly string[]): PetState {
  const merged = { ...state, ...patch };
  const mood = moodFromStats(merged.hunger, merged.happiness, merged.health, merged.sleeping);
  return {
    ...merged,
    mood,
    sprite: `${merged.stage}_${mood}`,
    events: [...state.events, ...events],
    recentEventLog: events.length > 0
      ? [...state.recentEventLog, ...events].slice(-RECENT_EVENT_LOG_MAX)
      : state.recentEventLog,
  };
}

/** True when the pet could marry: adult or senior, single, no egg waiting and no offer pending. */
function canMarry(state: PetState): boolean {
  return (state.stage === "adult" || state.stage === "senior") &&
    state.partner === null && state.heirEgg === null && state.proposal === null;
}

/**
 * The social step of a tick, run after tickCore(): visits start and end,
 * friendship decays, the friend proposes and the matchmaker arrives.
 * Visits and proposals only start on active, awake ticks.
 *
 * @param prev - State entering the tick.
 * @param next - State after tickCore().
 */
function tickSocial(prev: PetState, next: PetState, isIdle: boolean, isDeepIdle: boolean, config: GameConfig): PetState {
  if (!next.alive || next.paused) { return next; }
  if (config.socialEnabled !== true) {
    return next.visit ? withSocialPatch(next, { visit: null }, ["friend_visit_ended"]) : next;
  }
  const events: string[] = [];
  const active = !isIdle && !isDeepIdle;
  const napping = next.breakNapTicksRemaining > 0;
  let friend = next.friend;
  let otherFriends = next.otherFriends;
  let visit = next.visit;
  let proposal = next.proposal;
  let items = next.items;
  let ticksSinceLastVisit = next.ticksSinceLastVisit;
  let proposalCooldownTicks = next.proposalCooldownTicks;
  let seniorSinceDay = next.seniorSinceDay;

  if (next.stage === "senior" && seniorSinceDay === null) { seniorSinceDay = next.dayTimer; }
  if (active && !napping) {
    ticksSinceLastVisit += 1;
    proposalCooldownTicks = Math.max(0, proposalCooldownTicks - 1);
  }
  if (Math.floor(next.dayTimer) > Math.floor(prev.dayTimer)) {
    if (friend && !visit) { friend = withFriendship(friend, -FRIENDSHIP_DECAY_PER_DAY, events); }
    otherFriends = otherFriends.map((f) => withFriendship(f, -FRIENDSHIP_DECAY_PER_DAY, events));
    // Friends at 0 friendship who haven't visited for FRIEND_DRIFT_DAYS drift away (never the partner)
    const drifting = (f: FriendPet): boolean => f.friendship <= 0 &&
      next.dayTimer - (f.lastVisitDay ?? next.dayTimer) >= FRIEND_DRIFT_DAYS &&
      !(next.partner && next.partner.name === f.name);
    if (otherFriends.some(drifting)) {
      otherFriends = otherFriends.filter((f) => !drifting(f));
      events.push("friend_drifted_away");
    }
    if (friend && !visit && drifting(friend)) {
      friend = otherFriends[0] ?? null;
      otherFriends = otherFriends.slice(1);
      events.push("friend_drifted_away");
    }
  }

  if (visit) {
    const pausedForGame = (visit.gameTicks ?? 0) > 0;
    const ticksLeft = pausedForGame ? visit.ticksLeft : visit.ticksLeft - 1;
    if (ticksLeft <= 0 || next.sleeping) {
      visit = null;
      events.push("friend_visit_ended");
    } else if (pausedForGame) {
      visit = { ...visit, gameTicks: (visit.gameTicks ?? 0) - 1 };
    } else {
      visit = { ...visit, ticksLeft };
    }
  } else if (active && !napping && !next.sleeping && next.stage !== "egg" && next.stage !== "baby" &&
             next.activeAttentionCall === null && proposal === null &&
             ticksSinceLastVisit >= visitPacing(config).minGapTicks && Math.random() < visitPacing(config).chancePerTick) {
    const roster = friend ? [friend, ...otherFriends] : [];
    let visitor = pickVisitor(roster, Math.random());
    if (!visitor) {
      const avoid = [next.name, ...roster.map((f) => f.name), ...(next.partner ? [next.partner.name] : [])];
      visitor = { ...randomFriendIdentity(avoid), friendship: 0, visits: 0 };
      events.push("friend_made");
    }
    const visitorName = visitor.name;
    otherFriends = roster.filter((f) => f.name !== visitorName).slice(0, MAX_FRIENDS - 1);
    friend = withFriendship({ ...visitor, visits: visitor.visits + 1, lastVisitDay: next.dayTimer }, FRIENDSHIP_PER_VISIT, events);
    visit = { ticksLeft: VISIT_TICKS, played: false, gifted: false };
    ticksSinceLastVisit = 0;
    events.push("friend_visit_started");
    if (Math.random() < FRIEND_GIFT_CHANCE) {
      const broughtItem = randomItemId();
      friend = withFriendship(friend, FRIENDSHIP_PER_RECEIVED_GIFT, events);
      visit = { ...visit, broughtItem };
      items = withItem(items, broughtItem);
      events.push("friend_gift_received", `friend_gift_item_${broughtItem}`);
    }
    if (friend.friendship >= PARTNER_FRIENDSHIP && proposalCooldownTicks === 0 && canMarry(next)) {
      proposal = { from: "friend", name: friend.name, spriteType: friend.spriteType, petType: friend.petType };
      events.push("proposal_received");
    }
  }

  if (active && !napping && !next.sleeping && proposal === null && proposalCooldownTicks === 0 &&
      next.stage === "senior" && seniorSinceDay !== null &&
      next.dayTimer - seniorSinceDay >= MATCHMAKER_SENIOR_DAYS && canMarry(next)) {
    const match = randomFriendIdentity([next.name, ...(friend ? [friend.name] : []), ...otherFriends.map((f) => f.name)]);
    proposal = { from: "matchmaker", ...match };
    events.push("matchmaker_arrived");
  }

  if (events.length === 0 && friend === next.friend && otherFriends === next.otherFriends && visit === next.visit && proposal === next.proposal &&
      ticksSinceLastVisit === next.ticksSinceLastVisit && proposalCooldownTicks === next.proposalCooldownTicks &&
      seniorSinceDay === next.seniorSinceDay) {
    return next;
  }
  return withSocialPatch(next, {
    friend, otherFriends, visit, proposal, items, ticksSinceLastVisit, proposalCooldownTicks, seniorSinceDay,
  }, events);
}

/**
 * Who visits, from the pet's friends (the last visitor first): with a slot
 * free, a NEW_FRIEND_CHANCE share of `r` means someone new (null); the rest
 * picks a friend weighted by friendship + 10, so close friends come more often.
 *
 * @param r - A random number in [0, 1).
 */
export function pickVisitor(roster: readonly FriendPet[], r: number): FriendPet | null {
  if (roster.length === 0) { return null; }
  const oldShare = roster.length < MAX_FRIENDS ? 1 - NEW_FRIEND_CHANCE : 1;
  if (r >= oldShare) { return null; }
  const weights = roster.map((f) => f.friendship + 10);
  let target = (r / oldShare) * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < roster.length; i++) {
    target -= weights[i];
    if (target < 0) { return roster[i]; }
  }
  return roster[roster.length - 1];
}

/** Friendship from playing a minigame with the visiting friend, by result. A plain play counts as a draw. */
export const FRIENDSHIP_PER_PLAY_RESULT: Readonly<Record<"win" | "draw" | "lose", number>> = {
  win: 12, draw: FRIENDSHIP_PER_PLAY, lose: 6,
};
/** Most ticks a minigame with the friend holds the visit open (the visit timer is paused meanwhile). */
export const FRIEND_GAME_PAUSE_TICKS: number = 20;

/**
 * The pet starts a minigame with the visiting friend: the visit timer pauses
 * for up to FRIEND_GAME_PAUSE_TICKS so the friend doesn't leave mid-game.
 * No events; unchanged when there is no visit, it already played, or the pet sleeps.
 */
export function startFriendGame(state: PetState): PetState {
  if (!state.alive || !state.visit || state.visit.played || state.sleeping) { return state; }
  return { ...state, visit: { ...state.visit, gameTicks: FRIEND_GAME_PAUSE_TICKS } };
}

/**
 * Play with the visiting friend: friendship and happiness up, a little energy
 * spent. Once per visit. With a minigame `result` ("win", "lose", or "draw" /
 * "push") the friendship gain follows FRIENDSHIP_PER_PLAY_RESULT and a loss
 * gives half the happiness; it also emits `friend_game_<win|draw|lose>`.
 * Refused (event `friend_play_refused`) with no visit, when already played
 * this visit, while asleep, or with too little energy.
 */
export function playWithFriend(state: PetState, result?: string): PetState {
  if (!state.alive || !state.visit || !state.friend || state.visit.played || state.sleeping ||
      state.energy < FRIEND_PLAY_ENERGY_COST) {
    return withDerivedFields({ ...state, events: ["friend_play_refused"] });
  }
  const outcome: "win" | "draw" | "lose" | null = result === "win" ? "win" : result === "lose" ? "lose"
    : result === "draw" || result === "push" ? "draw" : null;
  const events: string[] = ["friend_played", ...(outcome ? [`friend_game_${outcome}`] : [])];
  const friend = withFriendship(state.friend, FRIENDSHIP_PER_PLAY_RESULT[outcome ?? "draw"], events);
  const { gameTicks: _paused, ...visit } = state.visit;
  const next = withDerivedFields({
    ...state,
    friend,
    visit: { ...visit, played: true },
    happiness: clampStat(state.happiness + (outcome === "lose" ? Math.round(FRIEND_PLAY_HAPPINESS / 2) : FRIEND_PLAY_HAPPINESS)),
    energy: clampStat(state.energy - FRIEND_PLAY_ENERGY_COST),
    events,
  });
  const xp = awardXp(next, "friend_play");
  return events.includes("best_friends") ? awardXp(xp, "best_friend") : xp;
}

/**
 * Give the visiting friend an item the pet owns: friendship up by
 * FRIENDSHIP_PER_GIFT_KIND for its kind, and the item is gone. Without
 * `itemId` the pet gives its oldest item. Once per visit. Emits
 * `friend_gift_given` and `friend_gift_item_<id>`. Refused (event
 * `friend_gift_refused`) with no visit, when already gifted this visit,
 * while asleep, or when the pet has no such item.
 */
export function giveFriendGift(state: PetState, itemId?: string): PetState {
  const id = itemId ?? state.items[0];
  const item = id !== undefined ? itemById(id) : undefined;
  if (!state.alive || !state.visit || !state.friend || state.visit.gifted || state.sleeping ||
      !item || !state.items.includes(item.id)) {
    return withDerivedFields({ ...state, events: ["friend_gift_refused"] });
  }
  const events: string[] = ["friend_gift_given", `friend_gift_item_${item.id}`];
  const friend = withFriendship(state.friend, FRIENDSHIP_PER_GIFT_KIND[item.kind], events);
  const next = withDerivedFields({
    ...state,
    friend,
    visit: { ...state.visit, gifted: true },
    items: withoutItem(state.items, item.id),
    events,
  });
  const xp = awardXp(next, "friend_gift");
  return events.includes("best_friends") ? awardXp(xp, "best_friend") : xp;
}

/**
 * Say goodbye to the visiting friend: the visit ends early. Emits
 * `friend_waved_goodbye` then `friend_visit_ended`. Refused (event
 * `friend_goodbye_refused`) when no friend is visiting.
 */
export function sayGoodbyeToFriend(state: PetState): PetState {
  if (!state.alive || !state.visit) {
    return withDerivedFields({ ...state, events: ["friend_goodbye_refused"] });
  }
  return withDerivedFields({ ...state, visit: null, events: ["friend_waved_goodbye", "friend_visit_ended"] });
}

/**
 * Accept the pending proposal: the pet marries. Emits `married`. Refused
 * (event `proposal_refused`) when there is no offer.
 *
 * Marriage does not lay an heir egg while offspring are being redesigned
 * (backlog); `heirEgg` and `hatchHeir` stay for that redesign and old saves.
 */
export function acceptProposal(state: PetState, _rand: () => number = Math.random): PetState {
  const p = state.proposal;
  if (!state.alive || !p) {
    return withDerivedFields({ ...state, events: ["proposal_refused"] });
  }
  const partner: PetIdentity = { name: p.name, spriteType: p.spriteType, petType: p.petType };
  return awardXp(withDerivedFields({
    ...state,
    partner,
    proposal: null,
    happiness: clampStat(state.happiness + MARRIAGE_HAPPINESS),
    events: ["married"],
  }), "marriage");
}

/** Decline the pending proposal; no new offer for PROPOSAL_DECLINE_COOLDOWN_TICKS active ticks. */
export function declineProposal(state: PetState): PetState {
  if (!state.proposal) {
    return withDerivedFields({ ...state, events: ["proposal_refused"] });
  }
  return withDerivedFields({
    ...state,
    proposal: null,
    proposalCooldownTicks: PROPOSAL_DECLINE_COOLDOWN_TICKS,
    events: ["proposal_declined"],
  });
}

/**
 * Hatch the heir egg a married parent left behind, as a new egg one
 * generation on. Returns null when the parent has no heir egg.
 *
 * @param parent - The previous pet (normally dead), carrying `heirEgg`.
 * @param name - The new pet's name.
 * @param trainer - Trainer progress to carry over (defaults to the parent's).
 */
export function hatchHeir(parent: PetState, name: string, trainer: TrainerProgress | null = null): PetState | null {
  if (!parent.heirEgg) { return null; }
  const pet = createPet(name, parent.heirEgg.petType, parent.heirEgg.spriteType, trainer ?? parent.trainer,
    { generation: parent.generation + 1 });
  return awardXp(pet, "heir");
}

/** The social slice of a pet that the terminal text helpers read. */
export type SocialView = Pick<PetState, "name" | "generation" | "friend" | "visit" | "partner" | "heirEgg" | "proposal"> &
  Partial<Pick<PetState, "otherFriends">>;

/**
 * Plain-text lines for the terminal plugins' status output: generation,
 * friend and friendship, an ongoing visit, partner, heir egg and any offer
 * (with the command that answers it). Empty for a pet with no social life yet.
 *
 * @param state - The pet (any object with the social fields).
 * @param cmd - How the plugin's commands are written, e.g. "/codotchi " or "codotchi_".
 */
export function socialSummaryLines(state: SocialView, cmd: string = "/codotchi "): string[] {
  const lines: string[] = [];
  if ((state.generation ?? 1) > 1) { lines.push(`👑 Generation ${state.generation}`); }
  const f = state.friend;
  if (state.visit && f) {
    lines.push(`👋 ${f.name} is visiting! Try ${cmd}playfriend, ${cmd}gift or ${cmd}goodbye`);
  }
  if (f && !(state.partner && state.partner.name === f.name)) {
    lines.push(`🤝 Friend: ${f.name} — ${friendshipLevel(f.friendship)} (${Math.round(f.friendship)}/100)`);
  }
  if (state.partner) {
    const pf = [...(f ? [f] : []), ...(state.otherFriends ?? [])].find((x) => x.name === state.partner!.name);
    lines.push(`💍 Married to ${state.partner.name}` + (pf ? ` (${Math.round(pf.friendship)}/100)` : ""));
  }
  const others = (state.otherFriends ?? []).filter((o) => !(state.partner && state.partner.name === o.name));
  if (others.length > 0) {
    lines.push(`👥 Other friends: ${others.map((o) => `${o.name} — ${friendshipLevel(o.friendship)}`).join(", ")}`);
  }
  if (state.heirEgg) { lines.push("🥚 An heir egg is waiting for the next generation"); }
  const p = state.proposal;
  if (p) {
    lines.push((p.from === "matchmaker"
      ? `💌 The matchmaker brought ${p.name} to meet ${state.name}.`
      : `💍 ${p.name} wants to marry ${state.name}!`) + ` ${cmd}accept or ${cmd}decline`);
  }
  return lines;
}

/**
 * One-line result for a social action (playWithFriend, giveFriendGift,
 * acceptProposal, declineProposal), read from the events it emitted.
 */
export function socialActionMessage(state: SocialView & Pick<PetState, "events"> & Partial<Pick<PetState, "items">>): string {
  const e = state.events;
  const f = state.friend ? state.friend.name : "your friend";
  const level = state.friend ? ` Friendship: ${friendshipLevel(state.friend.friendship)} (${Math.round(state.friend.friendship)}/100).` : "";
  const best = e.includes("best_friends") ? ` ${state.name} and ${f} are best friends now! 💛` : "";
  if (e.includes("friend_play_refused")) {
    return !state.visit ? "No friend is visiting right now."
      : state.visit.played ? `${state.name} already played with ${f} this visit.`
      : `${state.name} is too tired to play right now.`;
  }
  if (e.includes("friend_gift_refused")) {
    return !state.visit ? "No friend is visiting right now."
      : state.visit.gifted ? `${state.name} already gave ${f} a gift this visit.`
      : (state.items ?? []).length === 0 ? `${state.name} has no items to give. Friends bring them, and minigame wins and achievements find them.`
      : `${state.name} doesn't have that item.`;
  }
  if (e.includes("friend_goodbye_refused")) { return "No friend is visiting right now."; }
  if (e.includes("friend_waved_goodbye")) { return `👋 ${state.name} waved goodbye to ${f}.`; }
  if (e.includes("proposal_refused")) { return "There's no proposal to answer."; }
  if (e.includes("married")) {
    return `💍 ${state.name} married ${state.partner ? state.partner.name : f}! An heir egg is waiting for the next generation.`;
  }
  if (e.includes("proposal_declined")) { return `${state.name} said "not yet".`; }
  if (e.includes("friend_played")) {
    const how = e.includes("friend_game_win") ? ` ${state.name} won the game!`
      : e.includes("friend_game_lose") ? ` ${f} won this time.`
      : e.includes("friend_game_draw") ? " It was a draw." : "";
    return `${state.name} and ${f} played together!${how}${level}${best}`;
  }
  if (e.includes("friend_gift_given")) {
    const giftId = e.find((x) => x.startsWith("friend_gift_item_"))?.slice("friend_gift_item_".length);
    const gift = giftId ? itemById(giftId) : undefined;
    return `${state.name} gave ${f} ${gift ? `${withArticle(gift.name)} ${gift.emoji}` : "a present"}.${level}${best}`;
  }
  return "";
}

/** Parse a PetIdentity from saved JSON; null when it is missing or malformed. */
function deserialiseIdentity(raw: unknown): PetIdentity | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) { return null; }
  const r = raw as Record<string, unknown>;
  if (typeof r.name !== "string" || typeof r.spriteType !== "string" || typeof r.petType !== "string") { return null; }
  return { name: r.name, spriteType: r.spriteType === "goat" ? "sheep" : r.spriteType, petType: r.petType };
}

/** Parse the social fields from saved JSON, filling in defaults (saves before schemaVersion 2 have none). */
export function deserialiseSocial(data: Record<string, unknown>): Pick<PetState,
  "generation" | "friend" | "otherFriends" | "visit" | "ticksSinceLastVisit" | "partner" | "heirEgg" |
  "seniorSinceDay" | "proposal" | "proposalCooldownTicks" | "items" | "decor"> {
  const num = (v: unknown, fallback: number): number => typeof v === "number" && Number.isFinite(v) ? v : fallback;
  const obj = (v: unknown): Record<string, unknown> | null =>
    v !== null && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : null;

  // Saves from before several friends have no lastVisitDay: count from today.
  const today = num(data["dayTimer"], num(data["ageDays"], 0));
  const parseFriend = (raw: unknown): FriendPet | null => {
    const id = deserialiseIdentity(raw);
    const r = obj(raw);
    return id && r
      ? {
          ...id,
          friendship: Math.max(0, Math.min(100, num(r.friendship, 0))),
          visits: Math.max(0, num(r.visits, 0)),
          lastVisitDay: num(r.lastVisitDay, today),
        }
      : null;
  };
  const friend = parseFriend(data["friend"]);
  const otherFriends: FriendPet[] = [];
  if (friend && Array.isArray(data["otherFriends"])) {
    for (const raw of data["otherFriends"] as unknown[]) {
      const f = parseFriend(raw);
      if (f && f.name !== friend.name && !otherFriends.some((o) => o.name === f.name) &&
          otherFriends.length < MAX_FRIENDS - 1) {
        otherFriends.push(f);
      }
    }
  }
  const visitRaw = obj(data["visit"]);
  const visit: FriendVisit | null = visitRaw && friend && num(visitRaw.ticksLeft, 0) > 0
    ? {
        ticksLeft: Math.min(VISIT_TICKS, num(visitRaw.ticksLeft, 0)), played: visitRaw.played === true, gifted: visitRaw.gifted === true,
        ...(typeof visitRaw.broughtItem === "string" && itemById(visitRaw.broughtItem) ? { broughtItem: visitRaw.broughtItem } : {}),
        ...(num(visitRaw.gameTicks, 0) > 0 ? { gameTicks: Math.min(FRIEND_GAME_PAUSE_TICKS, Math.floor(num(visitRaw.gameTicks, 0))) } : {}),
      }
    : null;
  const itemIds = (key: string, max: number): readonly string[] => Array.isArray(data[key])
    ? (data[key] as unknown[]).filter((v): v is string => typeof v === "string" && itemById(v) !== undefined).slice(0, max)
    : [];
  const eggRaw = obj(data["heirEgg"]);
  const heirEgg: HeirEgg | null = eggRaw && typeof eggRaw.spriteType === "string" && typeof eggRaw.petType === "string"
    ? { spriteType: eggRaw.spriteType === "goat" ? "sheep" : eggRaw.spriteType, petType: eggRaw.petType }
    : null;
  const propId = deserialiseIdentity(data["proposal"]);
  const propRaw = obj(data["proposal"]);
  const proposal: Proposal | null = propId && propRaw && (propRaw.from === "friend" || propRaw.from === "matchmaker")
    ? { ...propId, from: propRaw.from }
    : null;
  return {
    generation: Math.max(1, Math.floor(num(data["generation"], 1))),
    friend,
    otherFriends,
    visit,
    ticksSinceLastVisit: Math.max(0, num(data["ticksSinceLastVisit"], 0)),
    partner: deserialiseIdentity(data["partner"]),
    heirEgg,
    seniorSinceDay: typeof data["seniorSinceDay"] === "number" ? data["seniorSinceDay"] as number : null,
    proposal,
    proposalCooldownTicks: Math.max(0, num(data["proposalCooldownTicks"], 0)),
    items: itemIds("items", MAX_ITEMS),
    // Old saves kept up to 3 decorations on the pet's floor; migrateFloorDecor moves them to the trainer
    decor: itemIds("decor", 3).filter((id) => itemById(id)!.kind === "decor"),
  };
}

// ---------------------------------------------------------------------------
// Companion — an animal that lives with the pet (Stugotchi's cat)
// ---------------------------------------------------------------------------

/** Characters that come with a companion: pet spriteType -> companion spriteType. */
export const COMPANION_BY_SPRITE: Readonly<Record<string, string>> = { stu: "cat" };
/** Ticks between each 1-point drop in the companion's hunger / happiness (gentler than the pet). */
export const COMPANION_DECAY_TICK_INTERVAL: number = 10;
/** Below this, a stat counts as low for the linked-mood rules. */
export const COMPANION_LOW_STAT: number = 25;
/** Ticks between each extra 1-point happiness drop caused by the other animal being sad. */
export const COMPANION_LINK_TICK_INTERVAL: number = 20;
export const COMPANION_MEAL_HUNGER: number = 20;
export const COMPANION_SNACK_HUNGER: number = 10;
export const COMPANION_SNACK_HAPPINESS: number = 5;
export const COMPANION_PLAY_HAPPINESS: number = 15;
/** petCompanion(): happiness for the companion and for the pet. */
export const COMPANION_PET_HAPPINESS: number = 15;
export const COMPANION_PET_OWNER_HAPPINESS: number = 5;
export const COMPANION_PET_COOLDOWN_TICKS: number = 20;
/** Happiness the companion gets when a friend arrives. */
export const COMPANION_VISIT_HAPPINESS: number = 10;
/** Visitor spriteTypes each companion hisses at (others get a curious look). */
export const COMPANION_HISSES_AT: Readonly<Record<string, readonly string[]>> = { cat: ["dog"] };

/** A fresh companion for a pet of this spriteType, or null when it has none. */
export function newCompanionFor(spriteType: string): CompanionPet | null {
  const companionSprite = COMPANION_BY_SPRITE[spriteType];
  return companionSprite ? { spriteType: companionSprite, hunger: 50, happiness: 50, petCooldownTicks: 0 } : null;
}

/** Parse a saved companion; saves without one get a fresh companion if the character has one. */
export function deserialiseCompanion(raw: unknown, petSpriteType: string): CompanionPet | null {
  const fresh = newCompanionFor(petSpriteType);
  if (!fresh) { return null; }
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) { return fresh; }
  const r = raw as Record<string, unknown>;
  const num = (v: unknown, fallback: number): number => typeof v === "number" && Number.isFinite(v) ? v : fallback;
  return {
    spriteType: fresh.spriteType,
    hunger: clampStat(num(r.hunger, 50)),
    happiness: clampStat(num(r.happiness, 50)),
    petCooldownTicks: Math.max(0, Math.floor(num(r.petCooldownTicks, 0))),
  };
}

/** The companion after a care action; null stays null. */
function careForCompanion(c: CompanionPet | null, hunger: number, happiness: number): CompanionPet | null {
  return c ? { ...c, hunger: clampStat(c.hunger + hunger), happiness: clampStat(c.happiness + happiness) } : null;
}

/**
 * The companion's part of a tick: its stats decay, and the two animals' moods
 * are linked (a sad companion makes the pet sadder and vice versa). When a
 * friend arrives it cheers up and emits companion_hiss (at animals in
 * COMPANION_HISSES_AT) or companion_curious. Always on: ignores socialEnabled.
 */
function tickCompanion(state: PetState, isIdle: boolean, isDeepIdle: boolean): PetState {
  const c = state.companion;
  if (!c || !state.alive || state.paused || state.stage === "egg") { return state; }
  const t = state.ticksAlive;
  const awake = !state.sleeping && !isDeepIdle;
  const interval = COMPANION_DECAY_TICK_INTERVAL * (isIdle ? IDLE_DECAY_TICK_DIVISOR : 1);
  let hunger = c.hunger;
  let happiness = c.happiness;
  let ownerHappiness = state.happiness;
  const events: string[] = [];
  if (awake && t % interval === 0) {
    hunger = clampStat(hunger - 1);
    happiness = clampStat(happiness - (hunger < COMPANION_LOW_STAT ? 2 : 1));
  }
  if (awake && t % COMPANION_LINK_TICK_INTERVAL === 0) {
    if (c.happiness < COMPANION_LOW_STAT) { ownerHappiness = clampStat(ownerHappiness - 1); }
    if (state.happiness < COMPANION_LOW_STAT) { happiness = clampStat(happiness - 1); }
  }
  if (state.events.includes("friend_visit_started") && state.friend) {
    happiness = clampStat(happiness + COMPANION_VISIT_HAPPINESS);
    events.push((COMPANION_HISSES_AT[c.spriteType] ?? []).includes(state.friend.spriteType)
      ? "companion_hiss" : "companion_curious");
  }
  const petCooldownTicks = Math.max(0, c.petCooldownTicks - (isIdle || isDeepIdle ? 0 : 1));
  if (hunger === c.hunger && happiness === c.happiness && petCooldownTicks === c.petCooldownTicks &&
      ownerHappiness === state.happiness && events.length === 0) {
    return state;
  }
  return withSocialPatch(state, {
    companion: { ...c, hunger, happiness, petCooldownTicks },
    happiness: ownerHappiness,
  }, events);
}

/**
 * The player pets the companion: both animals get happier. Refused
 * (companion_pet_refused) while on cooldown, asleep, or with no companion.
 */
export function petCompanion(state: PetState): PetState {
  const c = state.companion;
  if (!c || !state.alive || state.stage === "egg") { return withDerivedFields({ ...state, events: [] }); }
  if (state.sleeping || c.petCooldownTicks > 0) {
    return withDerivedFields({ ...state, events: ["companion_pet_refused"] });
  }
  return withDerivedFields({
    ...state,
    happiness: clampStat(state.happiness + COMPANION_PET_OWNER_HAPPINESS),
    companion: { ...c, happiness: clampStat(c.happiness + COMPANION_PET_HAPPINESS), petCooldownTicks: COMPANION_PET_COOLDOWN_TICKS },
    events: ["companion_petted"],
  });
}

/** One line for the result of petCompanion(), read from its events. */
export function companionActionMessage(state: Pick<PetState, "name" | "events" | "companion" | "sleeping">): string {
  const c = state.companion;
  if (!c) { return `${state.name} doesn't have a companion.`; }
  const label = c.spriteType.charAt(0).toUpperCase() + c.spriteType.slice(1);
  if (state.events.includes("companion_petted")) {
    return `🐾 ${label} purrs, and ${state.name} looks happy too. ${label}: hunger ${Math.round(c.hunger)}, happiness ${Math.round(c.happiness)}.`;
  }
  return state.sleeping ? `Shh, ${state.name} and ${label} are sleeping.` : `${label} wants a little space right now. Try again soon.`;
}

// ---------------------------------------------------------------------------
// Progression — XP, levels and achievements
// ---------------------------------------------------------------------------

/** Current save-format version. Bump when a migration step is added to deserialiseState(). */
export const SCHEMA_VERSION: number = 3;

/** What earned the XP. Each source maps to an amount, optional hourly / daily caps and counters. */
export type XpSource =
  | "code" | "commit" | "call" | "care" | "snack" | "clean" | "cure" | "minigame" | "evolve"
  | "debug" | "boss_kill" | "boss_battle"
  | "befriend" | "best_friend" | "friend_play" | "friend_gift" | "marriage" | "heir";

/**
 * XP per source. Care actions (care / snack / clean / cure) pay nothing on
 * their own: they only earn the "call" XP when they answer an attention call.
 */
export const XP_AMOUNTS: Readonly<Record<XpSource, number>> = {
  code: 2,
  commit: 15,
  call: 10,
  care: 0,
  snack: 0,
  clean: 0,
  cure: 0,
  minigame: 10,
  evolve: 30,
  debug: 10,
  boss_kill: 50,
  boss_battle: 40,
  befriend: 10,
  best_friend: 25,
  friend_play: 5,
  friend_gift: 5,
  marriage: 50,
  heir: 30,
};

/** Bonus XP for unlocking an achievement. */
export const XP_ACHIEVEMENT_BONUS: number = 50;

/** Boss ids, weakest first. Their art and battle rules live in the webview's bossArt.js. */
export const BOSS_IDS: readonly string[] = ["syntax_wraith", "nullpointer_demon", "stackoverflow_behemoth"];

/** Most unbeaten bosses a pet can hold at once. */
export const BOSS_QUEUE_MAX: number = 3;

/** Boss Battle access, from the host's dev-mode settings (see applyMinigameResult). */
export type BossAccess = "off" | "queue" | "always";

/**
 * Boss Battle access for the host's settings. Boss Battles are a dev-mode
 * preview: off unless dev mode is active and the Boss Battle setting is on.
 */
export function bossAccessFor(devMode: boolean, enabled: boolean, alwaysAvailable: boolean): BossAccess {
  if (!devMode || !enabled) { return "off"; }
  return alwaysAvailable ? "always" : "queue";
}

/** Pet levels that unlock a Boss Battle: 3, 5, 10, then every 5. */
export function isBossMilestone(level: number): boolean {
  return level === 3 || level === 5 || (level >= 10 && level % 5 === 0);
}

/** The boss tier for a pet level: Syntax Wraith, NullPointer Demon from 5, StackOverflow Behemoth from 10. */
export function bossIdForLevel(level: number): string {
  return level >= 10 ? BOSS_IDS[2] : level >= 5 ? BOSS_IDS[1] : BOSS_IDS[0];
}

/** Bosses unlocked by levelling from `from` up to `to` (one per milestone passed). */
export function bossesUnlockedBetween(from: number, to: number): string[] {
  const out: string[] = [];
  for (let level = from + 1; level <= to; level++) {
    if (isBossMilestone(level)) { out.push(bossIdForLevel(level)); }
  }
  return out;
}

/**
 * Load the pending bosses. Saves from before boss unlocks get one boss of
 * their tier if the pet is already past the first milestone.
 */
export function deserialisePendingBosses(raw: unknown, petLevel: number): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((id): id is string => typeof id === "string" && BOSS_IDS.includes(id)).slice(0, BOSS_QUEUE_MAX);
  }
  return petLevel >= 3 ? [bossIdForLevel(petLevel)] : [];
}

/** Hourly XP caps per source (local clock hour). Sources not listed have no hourly cap. */
export const XP_HOURLY_CAPS: Readonly<Partial<Record<XpSource, number>>> = {
  code: 10,
  commit: 30,
  minigame: 20,
  boss_battle: 40,
};

/** Daily XP caps per source (local day). Sources not listed are uncapped. */
export const XP_DAILY_CAPS: Readonly<Partial<Record<XpSource, number>>> = {
  code: 40,
  commit: 90,
  call: 100,
  minigame: 50,
  boss_battle: 80,
  friend_play: 10,
  friend_gift: 10,
};

/** Commits made from midnight up to this hour (local time) count as late-night commits. */
export const NIGHT_OWL_END_HOUR: number = 5;

const XP_COUNTERS: Readonly<Record<XpSource, readonly string[]>> = {
  code: ["codeActivity"],
  commit: ["commits"],
  call: ["callsAnswered"],
  care: ["care"],
  snack: ["care", "snacks"],
  clean: ["care", "cleans"],
  cure: ["care", "cures"],
  minigame: ["minigameWins"],
  evolve: ["evolutions"],
  debug: ["debugSessions"],
  boss_kill: ["bossKills"],
  boss_battle: ["bossBattleWins", "minigameWins"],
  befriend: ["friendsMade"],
  best_friend: ["bestFriends"],
  friend_play: ["friendPlays"],
  friend_gift: ["giftsGiven"],
  marriage: ["marriages"],
  heir: ["heirs"],
};

/** Which tab an achievement sits under: the two paths, or shared trainer milestones. */
export type AchievementPath = "coder" | "keeper" | "trainer";

/** An unlockable achievement: reached when `counter` (or the trainer level, for "level") hits `threshold`. */
export interface Achievement {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly emoji: string;
  readonly counter: string;
  readonly threshold: number;
  readonly path: AchievementPath;
  /** Shown greyed out; can't be unlocked yet because its feature hasn't shipped. */
  readonly comingSoon?: boolean;
}

/** Every achievement, in display order. */
export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: "hello_world",  name: "Hello World",   description: "Write some code with your pet watching",   emoji: "👋", counter: "codeActivity",   threshold: 1,    path: "coder" },
  { id: "save_100",     name: "Busy Fingers",  description: "Get 100 code-activity rewards",            emoji: "⌨️", counter: "codeActivity",   threshold: 100,  path: "coder" },
  { id: "save_1000",    name: "Ctrl+S Master", description: "Get 1,000 code-activity rewards",          emoji: "💾", counter: "codeActivity",   threshold: 1000, path: "coder" },
  { id: "first_commit", name: "First Commit",  description: "Make a commit",                            emoji: "📌", counter: "commits",        threshold: 1,    path: "coder" },
  { id: "committed",    name: "Committed",     description: "Make 100 commits",                         emoji: "📚", counter: "commits",        threshold: 100,  path: "coder" },
  { id: "night_owl",    name: "Night Owl",     description: "Commit between midnight and 5 am",         emoji: "🦉", counter: "nightCommits",   threshold: 1,    path: "coder" },
  { id: "detective",    name: "Detective",     description: "Finish 10 debug sessions",                 emoji: "🔍", counter: "debugSessions",  threshold: 10,   path: "coder", comingSoon: true },
  { id: "first_blood",  name: "First Blood",   description: "Defeat a Bug Boss",                        emoji: "⚔️", counter: "bossKills",      threshold: 1,    path: "coder", comingSoon: true },
  { id: "exterminator", name: "Exterminator",  description: "Defeat 10 Bug Bosses",                     emoji: "🐛", counter: "bossKills",      threshold: 10,   path: "coder", comingSoon: true },
  { id: "on_call",      name: "On Call",       description: "Answer 100 calls from your pet",           emoji: "🤲", counter: "callsAnswered",  threshold: 100,  path: "keeper" },
  { id: "snack_fiend",  name: "Snack Fiend",   description: "Hand out 50 snacks",                       emoji: "🍪", counter: "snacks",         threshold: 50,   path: "keeper" },
  { id: "clean_freak",  name: "Clean Freak",   description: "Clean up 50 times",                        emoji: "🧹", counter: "cleans",         threshold: 50,   path: "keeper" },
  { id: "nurse",        name: "Nurse",         description: "Cure your pet 10 times",                   emoji: "💊", counter: "cures",          threshold: 10,   path: "keeper" },
  { id: "gamer",        name: "Gamer",         description: "Win 10 mini-games",                        emoji: "🎮", counter: "minigameWins",   threshold: 10,   path: "keeper" },
  { id: "growing_up",   name: "Growing Up",    description: "See your pets evolve 3 times",             emoji: "🌱", counter: "evolutions",     threshold: 3,    path: "keeper" },
  { id: "survivor",     name: "Survivor",      description: "Raise a pet to senior",                    emoji: "🧓", counter: "seniors",        threshold: 1,    path: "keeper" },
  { id: "first_friend", name: "First Friend",  description: "Make a friend when another pet visits",    emoji: "🤝", counter: "friendsMade",    threshold: 1,    path: "keeper" },
  { id: "best_buds",    name: "Best Buds",     description: "Become Best Friends with a visitor",       emoji: "💛", counter: "bestFriends",    threshold: 1,    path: "keeper" },
  { id: "tied_the_knot", name: "Tied the Knot", description: "Get your pet married",                    emoji: "💍", counter: "marriages",      threshold: 1,    path: "keeper" },
  { id: "dynasty",      name: "Dynasty",       description: "Hatch two heirs (raise a third generation)", emoji: "👑", counter: "heirs",        threshold: 2,    path: "keeper" },
  { id: "champion",     name: "Champion",      description: "Win a Boss Battle",                        emoji: "🥊", counter: "bossBattleWins", threshold: 1,    path: "keeper" },
  { id: "level_5",      name: "Rising Star",   description: "Reach trainer level 5",                    emoji: "⭐", counter: "level",          threshold: 5,    path: "trainer" },
  { id: "level_10",     name: "Veteran",       description: "Reach trainer level 10",                   emoji: "🌟", counter: "level",          threshold: 10,   path: "trainer" },
  { id: "level_25",     name: "Legend",        description: "Reach trainer level 25",                   emoji: "🏆", counter: "level",          threshold: 25,   path: "trainer" },
];

/** A fresh trainer with no XP. */
export function createTrainer(): TrainerProgress {
  return {
    xp: 0, level: 1, achievements: [], counters: {}, xpDay: "", xpToday: {}, xpHour: "", xpThisHour: {},
    scoopCoins: 0, coinDay: "", coinsToday: {},
  };
}

const MAX_SCOOP_COINS = 2147483647; // Kotlin Int maximum, shared save format.
const COIN_REWARDS: Readonly<Partial<Record<string, number>>> = {
  call: 5, minigame: 5, minigame_loss: 1, code: 1, commit: 5,
  daily: 10, daily_bonus: 15, evolve: 25, achievement: 25,
  minigame_coin_flip: 3, minigame_left_right: 5, minigame_higher_lower: 7,
  level_up: 5, level_milestone: 20,
};
const COIN_DAILY_CAPS: Readonly<Partial<Record<string, number>>> = {
  call: 50, minigame: 30, minigame_loss: 5, code: 20, commit: 30, daily: 30, daily_bonus: 15,
};
/** Sources that share another source's daily cap. */
const COIN_CAP_BUCKET: Readonly<Partial<Record<string, string>>> = {
  minigame_coin_flip: "minigame", minigame_left_right: "minigame", minigame_higher_lower: "minigame",
};
/** Scoop Coins for each trainer level reached; every LEVEL_COIN_MILESTONE-th level adds the milestone bonus. */
export const LEVEL_UP_COINS: number = 5;
export const LEVEL_MILESTONE_COINS: number = 20;
export const LEVEL_COIN_MILESTONE: number = 5;

/** Coin source for a mini-game win: coin flip pays least, higher/lower most. */
export function minigameCoinSource(game: string): string {
  const key = minigameStatsKey(game);
  if (key === "coin_flip" || key === "blackjack") { return "minigame_coin_flip"; }
  if (key === "left_right" || key === "higher_lower") { return `minigame_${key}`; }
  return "minigame";
}

/** Scoop Coins a mini-game win pays before the daily cap. */
export function minigameWinCoins(game: string): number {
  return COIN_REWARDS[minigameCoinSource(game)] ?? 0;
}

/** Coin sources for reaching each level after `from` up to `to`. */
function levelCoinSources(from: number, to: number): string[] {
  const sources: string[] = [];
  for (let level = from + 1; level <= to; level++) {
    sources.push("level_up");
    if (level % LEVEL_COIN_MILESTONE === 0) { sources.push("level_milestone"); }
  }
  return sources;
}

/** Which Scoop Coins an XP award pays besides dailies, achievements and levels. */
export interface CoinOptions {
  /** The action pays no coins of its own (Pat). */
  readonly noActionCoins?: boolean;
  /** An answered call pays no coins (the exhaustion call, answered by Sleep). */
  readonly noCallCoins?: boolean;
  /** The mini-game won, for its own coin rate. */
  readonly minigame?: string;
}

function earnScoopCoins(trainer: TrainerProgress, sources: readonly string[], day: string): TrainerProgress {
  const coinsToday: Record<string, number> = trainer.coinDay === day ? { ...trainer.coinsToday } : {};
  let scoopCoins = trainer.scoopCoins;
  for (const source of sources) {
    const reward = COIN_REWARDS[source] ?? 0;
    const bucket = COIN_CAP_BUCKET[source] ?? source;
    const cap = COIN_DAILY_CAPS[bucket];
    if (cap === undefined) {
      scoopCoins += reward;
    } else {
      const alreadyEarned = coinsToday[bucket] ?? 0;
      const earned = Math.max(0, Math.min(reward, cap - alreadyEarned));
      coinsToday[bucket] = alreadyEarned + earned;
      scoopCoins += earned;
    }
  }
  return { ...trainer, scoopCoins: Math.min(scoopCoins, MAX_SCOOP_COINS), coinDay: day, coinsToday };
}

/** XP needed to go from `level` to `level + 1`. */
export function xpToNextLevel(level: number): number {
  return Math.round(50 * Math.pow(Math.max(1, level), 1.5));
}

/** Level reached with `xp` total XP, plus the progress into that level. */
export function levelProgress(xp: number): { level: number; intoLevel: number; needed: number } {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));
  while (remaining >= xpToNextLevel(level)) {
    remaining -= xpToNextLevel(level);
    level++;
  }
  return { level, intoLevel: remaining, needed: xpToNextLevel(level) };
}

/** Local calendar date as YYYY-MM-DD. */
export function localDayKey(now: number): string {
  const d = new Date(now);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** Local clock hour as YYYY-MM-DDTHH. */
export function localHourKey(now: number): string {
  return `${localDayKey(now)}T${String(new Date(now).getHours()).padStart(2, "0")}`;
}

/** Progress towards an achievement: current value (capped at the threshold) and the threshold. */
export function achievementProgress(a: Achievement, trainer: TrainerProgress): { value: number; threshold: number } {
  const raw = a.counter === "level" ? trainer.level : trainer.counters[a.counter] ?? 0;
  return { value: Math.min(raw, a.threshold), threshold: a.threshold };
}

function bump(counters: Record<string, number>, key: string): void {
  counters[key] = (counters[key] ?? 0) + 1;
}

/**
 * Award XP to both the trainer and the current pet, update the achievement
 * counters, and unlock any achievements now reached.
 *
 * Capped sources stop paying XP once this hour's or today's cap is full, but
 * their counters still go up. With `answeredCall`, the action also answered
 * an attention call and earns the "call" XP on top. Also advances the pet's
 * daily challenges. Emits `trainer_level_up`, `pet_level_up`,
 * `achievement_unlocked_<id>`, `daily_challenge_done_<id>` and
 * `daily_challenges_all_done` events (appended to `events` and the event log).
 *
 * @param state - Pet state after the action that earned the XP.
 * @param source - What earned it.
 * @param now - Wall-clock ms, for the caps and time-of-day achievements.
 * @param answeredCall - The action answered an attention call.
 * @returns The state with progression applied.
 */
export function awardXp(state: PetState, source: XpSource, now: number = Date.now(), answeredCall: boolean = false,
                        coinOptions: CoinOptions = {}): PetState {
  const t = state.trainer;
  const day = localDayKey(now);
  const hour = localHourKey(now);
  const xpToday: Record<string, number> = t.xpDay === day ? { ...t.xpToday } : {};
  const xpThisHour: Record<string, number> = t.xpHour === hour ? { ...t.xpThisHour } : {};
  const counters: Record<string, number> = { ...t.counters };
  if (source === "commit" && new Date(now).getHours() < NIGHT_OWL_END_HOUR) { bump(counters, "nightCommits"); }
  if (source === "evolve" && state.stage === "senior") { bump(counters, "seniors"); }

  let amount = 0;
  const sources: XpSource[] = answeredCall && source !== "call" ? [source, "call"] : [source];
  for (const src of sources) {
    for (const key of XP_COUNTERS[src]) { bump(counters, key); }
    let earned = XP_AMOUNTS[src];
    const hourCap = XP_HOURLY_CAPS[src];
    const dayCap = XP_DAILY_CAPS[src];
    if (hourCap !== undefined) { earned = Math.min(earned, Math.max(0, hourCap - (xpThisHour[src] ?? 0))); }
    if (dayCap !== undefined) { earned = Math.min(earned, Math.max(0, dayCap - (xpToday[src] ?? 0))); }
    if (hourCap !== undefined) { xpThisHour[src] = (xpThisHour[src] ?? 0) + earned; }
    if (dayCap !== undefined) { xpToday[src] = (xpToday[src] ?? 0) + earned; }
    amount += earned;
  }
  const daily = advanceDailies(state.dailies, state, t.counters, counters, day);
  amount += daily.xp;
  const coinSources: string[] = sources.flatMap((src): string[] => {
    if (src === "call") { return coinOptions.noCallCoins ? [] : ["call"]; }
    if (coinOptions.noActionCoins) { return []; }
    if (src === "minigame" && coinOptions.minigame) { return [minigameCoinSource(coinOptions.minigame)]; }
    return [src === "boss_battle" ? "minigame" : src];
  });
  for (const event of daily.events) {
    if (event.startsWith("daily_challenge_done_")) { coinSources.push("daily"); }
    if (event === "daily_challenges_all_done") { coinSources.push("daily_bonus"); }
  }

  const events: string[] = [...daily.events];
  let xp = t.xp + amount;
  let level = levelProgress(xp).level;
  const achievements = [...t.achievements];
  let items = state.items;
  // Unlock bonuses can raise the level, which can unlock a level achievement.
  for (;;) {
    const fresh = ACHIEVEMENTS.filter((a) =>
      !a.comingSoon &&
      !achievements.includes(a.id) &&
      (a.counter === "level" ? level : counters[a.counter] ?? 0) >= a.threshold);
    if (fresh.length === 0) { break; }
    for (const a of fresh) {
      achievements.push(a.id);
      events.push(`achievement_unlocked_${a.id}`);
      coinSources.push("achievement");
      xp += XP_ACHIEVEMENT_BONUS;
      // Each achievement finds an item: the same one every time for that achievement
      const found = ITEM_CATALOG[ACHIEVEMENTS.indexOf(a) % ITEM_CATALOG.length].id;
      if (items.length < MAX_ITEMS) {
        items = withItem(items, found);
        events.push(`item_found_${found}`);
      }
    }
    level = levelProgress(xp).level;
  }
  if (level > t.level) { events.unshift("trainer_level_up"); }
  coinSources.push(...levelCoinSources(t.level, level));

  const petXp = state.petXp + amount;
  const petLevel = levelProgress(petXp).level;
  if (petLevel > state.petLevel) { events.unshift("pet_level_up"); }
  const pending = state.pendingBosses ?? [];
  const unlocked = bossesUnlockedBetween(state.petLevel, petLevel);
  if (unlocked.length > 0) { events.push("boss_unlocked"); }

  return {
    ...state,
    items,
    petXp,
    petLevel,
    pendingBosses: unlocked.length > 0 ? [...pending, ...unlocked].slice(0, BOSS_QUEUE_MAX) : pending,
    trainer: earnScoopCoins({ ...t, xp, level, achievements, counters, xpDay: day, xpToday, xpHour: hour, xpThisHour }, coinSources, day),
    dailies: daily.dailies,
    events: [...state.events, ...events],
    recentEventLog: events.length > 0
      ? [...state.recentEventLog, ...events].slice(-RECENT_EVENT_LOG_MAX)
      : state.recentEventLog,
  };
}

/** Look up an achievement by id. */
export function achievementById(id: string): Achievement | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

/**
 * Notification text for a progression event (achievement unlock or trainer
 * level-up), or null for any other event. Pet level-ups only show in the pet's
 * speech bubble, so they return null too.
 */
export function progressionMessage(event: string, state: PetState): string | null {
  if (event === "trainer_level_up") {
    return `Level up! You're now trainer level ${state.trainer.level}.`;
  }
  if (event.startsWith("achievement_unlocked_")) {
    const a = achievementById(event.slice("achievement_unlocked_".length));
    return a ? `Achievement unlocked: ${a.emoji} ${a.name} — ${a.description}` : null;
  }
  if (event.startsWith("daily_challenge_done_")) {
    const c = dailyChallengeById(event.slice("daily_challenge_done_".length));
    return c ? `Daily challenge done: ${c.text} (+${DAILY_CHALLENGE_XP} XP)` : null;
  }
  if (event === "daily_challenges_all_done") {
    const d = state.dailies;
    const streak = d.streakDay === d.day && d.streak > 0 ? ` Streak: ${d.streak} day${d.streak === 1 ? "" : "s"}.` : "";
    return `All of today's challenges done! +${DAILY_ALL_DONE_BONUS} bonus XP.${streak}`;
  }
  return null;
}

/** Keep only buckets for capped sources that are within their cap. */
function validBuckets(buckets: Record<string, number>, caps: Readonly<Partial<Record<string, number>>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(buckets)) {
    const cap = caps[k];
    if (cap !== undefined && v <= cap) { out[k] = v; }
  }
  return out;
}

/** Parse a TrainerProgress from saved JSON, filling in defaults for anything missing. */
export function deserialiseTrainer(raw: unknown): TrainerProgress {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) { return createTrainer(); }
  const r = raw as Record<string, unknown>;
  const numRecord = (v: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      for (const [k, n] of Object.entries(v as Record<string, unknown>)) {
        if (typeof n === "number" && Number.isFinite(n)) { out[k] = n; }
      }
    }
    return out;
  };
  const xp = typeof r.xp === "number" && Number.isFinite(r.xp) ? Math.max(0, r.xp) : 0;
  return {
    xp,
    level: levelProgress(xp).level,
    // Unknown ids (e.g. the retired "caretaker") are dropped.
    achievements: Array.isArray(r.achievements)
      ? r.achievements.filter((a): a is string => typeof a === "string" && ACHIEVEMENTS.some((x) => x.id === a))
      : [],
    counters: numRecord(r.counters),
    xpDay: typeof r.xpDay === "string" ? r.xpDay : "",
    // Buckets for uncapped sources, or over today's cap, come from the old rules: start them afresh.
    xpToday: validBuckets(numRecord(r.xpToday), XP_DAILY_CAPS),
    xpHour: typeof r.xpHour === "string" ? r.xpHour : "",
    xpThisHour: validBuckets(numRecord(r.xpThisHour), XP_HOURLY_CAPS),
    scoopCoins: typeof r.scoopCoins === "number" && Number.isInteger(r.scoopCoins)
      ? Math.max(0, Math.min(r.scoopCoins, MAX_SCOOP_COINS)) : 0,
    coinDay: typeof r.coinDay === "string" ? r.coinDay : "",
    coinsToday: Object.fromEntries(Object.entries(validBuckets(numRecord(r.coinsToday), COIN_DAILY_CAPS))
      .filter(([, amount]) => Number.isInteger(amount) && amount >= 0)),
    ...(Array.isArray(r.shopOwned) ? { shopOwned: [...new Set(r.shopOwned.filter((id): id is string =>
      typeof id === "string" && (Object.prototype.hasOwnProperty.call(SHOP_DURABLE_PRICES, id) ||
        SHOP_HATS.some((hat) => hat.id === id))))] } : {}),
    ...(typeof r.wornHat === "string" && Array.isArray(r.shopOwned) && r.shopOwned.includes(r.wornHat) &&
      SHOP_HATS.some((hat) => hat.id === r.wornHat) ? { wornHat: r.wornHat } : {}),
    ...(typeof r.lastShopToyAt === "number" && Number.isFinite(r.lastShopToyAt) ? { lastShopToyAt: r.lastShopToyAt } : {}),
    ...(typeof r.shopEnergyUse === "string" ? { shopEnergyUse: r.shopEnergyUse } : {}),
    ...deserialiseStageItems(r),
  };
}

/** The trainer's stage items, wear and broken list, keeping only known toys and decorations. */
function deserialiseStageItems(r: Record<string, unknown>): Pick<TrainerProgress, "placedItems" | "itemWear" | "brokenItems"> {
  const stageIds = (v: unknown): string[] => Array.isArray(v)
    ? [...new Set(v.filter((id): id is string => typeof id === "string" && isStageItem(itemById(id))))] : [];
  const owned = Array.isArray(r.shopOwned) ? r.shopOwned : [];
  const placed = stageIds(r.placedItems).filter((id) => owned.includes(id));
  const placedItems = [
    ...placed.filter((id) => itemById(id)!.kind === "toy").slice(0, MAX_STAGE_TOYS),
    ...placed.filter((id) => itemById(id)!.kind === "decor").slice(0, MAX_DECOR),
  ];
  const itemWear: Record<string, ItemWear> = {};
  if (r.itemWear !== null && typeof r.itemWear === "object" && !Array.isArray(r.itemWear)) {
    for (const [id, w] of Object.entries(r.itemWear as Record<string, unknown>)) {
      const wear = w as Record<string, unknown> | null;
      if (isStageItem(itemById(id)) && wear !== null && typeof wear === "object" &&
          typeof wear.breakAt === "number" && Number.isFinite(wear.breakAt) &&
          typeof wear.daysLeft === "number" && Number.isFinite(wear.daysLeft)) {
        itemWear[id] = { breakAt: wear.breakAt, daysLeft: wear.daysLeft };
      }
    }
  }
  const brokenItems = stageIds(r.brokenItems).filter((id) => !owned.includes(id));
  return {
    ...(placedItems.length > 0 ? { placedItems } : {}),
    ...(Object.keys(itemWear).length > 0 ? { itemWear } : {}),
    ...(brokenItems.length > 0 ? { brokenItems } : {}),
  };
}

// ---------------------------------------------------------------------------
// Daily challenges
// ---------------------------------------------------------------------------

/** Which pool a daily challenge comes from. Each day picks one from each. */
export type DailyChallengePath = "coder" | "keeper" | "wild";

/** A daily challenge: done once every counter in `reqs` has gone up by its target since the day started. */
export interface DailyChallenge {
  readonly id: string;
  readonly path: DailyChallengePath;
  readonly text: string;
  readonly reqs: readonly (readonly [counter: string, target: number])[];
}

/** XP for each completed daily challenge. Uncapped, but each pays once a day. */
export const DAILY_CHALLENGE_XP: number = 25;

/** Extra XP for completing all three of the day's challenges. */
export const DAILY_ALL_DONE_BONUS: number = 25;

/** Every daily challenge, grouped by pool. */
export const DAILY_CHALLENGES: readonly DailyChallenge[] = [
  { id: "code_10",          path: "coder",  text: "Get 10 code-activity rewards",                    reqs: [["codeActivity", 10]] },
  { id: "code_25",          path: "coder",  text: "Get 25 code-activity rewards",                    reqs: [["codeActivity", 25]] },
  { id: "commit_1",         path: "coder",  text: "Make a commit",                                   reqs: [["commits", 1]] },
  { id: "commit_3",         path: "coder",  text: "Make 3 commits",                                  reqs: [["commits", 3]] },
  { id: "commit_5",         path: "coder",  text: "Make 5 commits",                                  reqs: [["commits", 5]] },
  { id: "calls_3",          path: "keeper", text: "Answer 3 calls from your pet",                    reqs: [["callsAnswered", 3]] },
  { id: "calls_6",          path: "keeper", text: "Answer 6 calls from your pet",                    reqs: [["callsAnswered", 6]] },
  { id: "snacks_3",         path: "keeper", text: "Hand out 3 snacks",                               reqs: [["snacks", 3]] },
  { id: "clean_2",          path: "keeper", text: "Clean up twice",                                  reqs: [["cleans", 2]] },
  { id: "care_10",          path: "keeper", text: "Look after your pet 10 times",                    reqs: [["care", 10]] },
  { id: "win_1",            path: "wild",   text: "Win a mini-game",                                 reqs: [["minigameWins", 1]] },
  { id: "win_3",            path: "wild",   text: "Win 3 mini-games",                                reqs: [["minigameWins", 3]] },
  { id: "commit_and_call",  path: "wild",   text: "Make a commit and answer a call",                 reqs: [["commits", 1], ["callsAnswered", 1]] },
  { id: "code_and_win",     path: "wild",   text: "Get 5 code-activity rewards and win a mini-game", reqs: [["codeActivity", 5], ["minigameWins", 1]] },
  { id: "snack_and_commit", path: "wild",   text: "Hand out a snack and make a commit",              reqs: [["snacks", 1], ["commits", 1]] },
];

const DAILY_PATHS: readonly DailyChallengePath[] = ["coder", "keeper", "wild"];

/** Empty daily-challenge state for a new pet. */
export function createDailies(): DailyChallenges {
  return { day: "", picks: [], baseline: {}, done: [], streak: 0, streakDay: "" };
}

/** Look up a daily challenge by id. */
export function dailyChallengeById(id: string): DailyChallenge | undefined {
  return DAILY_CHALLENGES.find((c) => c.id === id);
}

/** 32-bit FNV-1a over UTF-16 code units. Kotlin mirrors this exactly. */
function seedHash(s: string): number {
  let h = 0x811c9dc5 | 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The day's three challenge ids (coder, keeper, wild), seeded from the date and the pet. */
export function pickDailyChallenges(day: string, pet: Pick<PetState, "name" | "spawnedAt">): string[] {
  const seed = `${day}|${pet.name}|${pet.spawnedAt}`;
  return DAILY_PATHS.map((path) => {
    const pool = DAILY_CHALLENGES.filter((c) => c.path === path);
    return pool[seedHash(`${seed}|${path}`) % pool.length].id;
  });
}

function parseDay(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}

/** Saturday or Sunday. */
export function isWeekendDay(day: string): boolean {
  const w = parseDay(day).getDay();
  return w === 0 || w === 6;
}

/** The most recent weekday before `day`. */
export function previousWeekday(day: string): string {
  const d = parseDay(day);
  do { d.setDate(d.getDate() - 1); } while (d.getDay() === 0 || d.getDay() === 6);
  return localDayKey(d.getTime());
}

/**
 * The streak as of `now`: weekdays in a row with all three challenges done.
 * Weekends neither break nor extend it.
 */
export function currentStreak(dailies: DailyChallenges, now: number = Date.now()): number {
  const today = localDayKey(now);
  if (dailies.streak <= 0 || dailies.streakDay === "") { return 0; }
  return dailies.streakDay === today || dailies.streakDay === previousWeekday(today) ? dailies.streak : 0;
}

/** Start a new day's picks if `day` has moved on, measuring progress from the trainer's current counters. */
function rollDailies(dailies: DailyChallenges, pet: Pick<PetState, "name" | "spawnedAt">, counters: Readonly<Record<string, number>>, day: string): DailyChallenges {
  if (dailies.day === day) { return dailies; }
  return { ...dailies, day, picks: pickDailyChallenges(day, pet), baseline: { ...counters }, done: [] };
}

/** Progress on each requirement of `c`, capped at its target. */
export function dailyChallengeProgress(
  c: DailyChallenge, baseline: Readonly<Record<string, number>>, counters: Readonly<Record<string, number>>,
): { counter: string; value: number; target: number }[] {
  return c.reqs.map(([counter, target]) => ({
    counter,
    value: Math.min(target, Math.max(0, (counters[counter] ?? 0) - (baseline[counter] ?? 0))),
    target,
  }));
}

/** One of today's challenges, ready to display. */
export interface DailyChallengeView {
  readonly id: string;
  readonly path: DailyChallengePath;
  readonly text: string;
  readonly value: number;
  readonly target: number;
  readonly done: boolean;
}

/** Today's challenges with progress, and the streak as of `now`. Works before the day's first roll too. */
export function dailiesView(
  state: Pick<PetState, "dailies" | "name" | "spawnedAt"> & { readonly trainer: Pick<TrainerProgress, "counters"> },
  now: number = Date.now(),
): { challenges: DailyChallengeView[]; streak: number; allDone: boolean } {
  const d = rollDailies(state.dailies, state, state.trainer.counters, localDayKey(now));
  const challenges = d.picks.flatMap((id) => {
    const c = dailyChallengeById(id);
    if (!c) { return []; }
    const p = dailyChallengeProgress(c, d.baseline, state.trainer.counters);
    return [{
      id, path: c.path, text: c.text,
      value: p.reduce((s, r) => s + r.value, 0),
      target: p.reduce((s, r) => s + r.target, 0),
      done: d.done.includes(id),
    }];
  });
  return { challenges, streak: currentStreak(d, now), allDone: challenges.length > 0 && challenges.every((c) => c.done) };
}

/**
 * Roll the day if needed, then mark any challenges now complete.
 * Returns the new dailies, the XP they earned and their events.
 */
function advanceDailies(
  dailies: DailyChallenges, pet: Pick<PetState, "name" | "spawnedAt">,
  before: Readonly<Record<string, number>>, after: Readonly<Record<string, number>>, day: string,
): { dailies: DailyChallenges; xp: number; events: string[] } {
  const d = rollDailies(dailies, pet, before, day);
  const done = [...d.done];
  const events: string[] = [];
  let xp = 0;
  for (const id of d.picks) {
    const c = dailyChallengeById(id);
    if (!c || done.includes(id)) { continue; }
    if (dailyChallengeProgress(c, d.baseline, after).every((r) => r.value >= r.target)) {
      done.push(id);
      events.push(`daily_challenge_done_${id}`);
      xp += DAILY_CHALLENGE_XP;
    }
  }
  let { streak, streakDay } = d;
  if (events.length > 0 && d.picks.length > 0 && done.length === d.picks.length) {
    events.push("daily_challenges_all_done");
    xp += DAILY_ALL_DONE_BONUS;
    if (!isWeekendDay(day) && streakDay !== day) {
      streak = (streakDay === previousWeekday(day) ? streak : 0) + 1;
      streakDay = day;
    }
  }
  return { dailies: { ...d, done, streak, streakDay }, xp, events };
}

/** Parse DailyChallenges from saved JSON, filling in defaults for anything missing. */
export function deserialiseDailies(raw: unknown): DailyChallenges {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) { return createDailies(); }
  const r = raw as Record<string, unknown>;
  const strings = (v: unknown): string[] => Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  const baseline: Record<string, number> = {};
  if (r.baseline !== null && typeof r.baseline === "object" && !Array.isArray(r.baseline)) {
    for (const [k, n] of Object.entries(r.baseline as Record<string, unknown>)) {
      if (typeof n === "number" && Number.isFinite(n)) { baseline[k] = n; }
    }
  }
  return {
    day: typeof r.day === "string" ? r.day : "",
    picks: strings(r.picks),
    baseline,
    done: strings(r.done),
    streak: typeof r.streak === "number" && Number.isFinite(r.streak) ? Math.max(0, Math.floor(r.streak)) : 0,
    streakDay: typeof r.streakDay === "string" ? r.streakDay : "",
  };
}

// ---------------------------------------------------------------------------
// Serialisation helpers
// ---------------------------------------------------------------------------

/**
 * Serialise a PetState to a plain JSON-compatible object.
 *
 * The returned object is safe to pass to VS Code's globalState.update().
 *
 * @param state - The pet state to serialise.
 * @returns A plain Record suitable for JSON serialisation.
 */
export function serialiseState(state: PetState): Record<string, unknown> {
  return {
    name: state.name,
    petType: state.petType,
    spriteType: state.spriteType,
    hunger: state.hunger,
    happiness: state.happiness,
    discipline: state.discipline,
    energy: state.energy,
    health: state.health,
    weight: state.weight,
    ageDays: state.ageDays,
    stage: state.stage,
    character: state.character,
    alive: state.alive,
    sick: state.sick,
    sleeping: state.sleeping,
    ticksAlive: state.ticksAlive,
    poops: state.poops,
    ticksSinceLastPoop: state.ticksSinceLastPoop,
    nextPoopIntervalTicks: state.nextPoopIntervalTicks,
    consecutiveSnacks: state.consecutiveSnacks,
    hungerZeroTicks: state.hungerZeroTicks,
    medicineDosesGiven: state.medicineDosesGiven,
    wasSickToday: state.wasSickToday,
    evolutionHeldUntilDay: state.evolutionHeldUntilDay,
    nameChosen: state.nameChosen,
    careScoreHungerSum: state.careScoreHungerSum,
    careScoreHappinessSum: state.careScoreHappinessSum,
    careScoreHealthSum: state.careScoreHealthSum,
    careScoreTicks: state.careScoreTicks,
    // Derived fields (convenience for the webview)
    mood: state.mood,
    sprite: state.sprite,
    careScore: state.careScore,
    events: state.events,
    recentEventLog: state.recentEventLog,
    wasIdle: state.wasIdle,
    wasDeepIdle: state.wasDeepIdle,
    spawnedAt: state.spawnedAt,
    diedAt: state.diedAt,
    mealsGivenThisCycle: state.mealsGivenThisCycle,
    snacksGivenThisCycle: state.snacksGivenThisCycle,
    snacksOnFloor: state.snacksOnFloor,
    paused: state.paused,
    // Attention call fields
    activeAttentionCall: state.activeAttentionCall,
    attentionCallActiveTicks: state.attentionCallActiveTicks,
    attentionCallCooldowns: state.attentionCallCooldowns,
    careMistakes: state.careMistakes,
    lifetimeCareMistakes: state.lifetimeCareMistakes,
    ticksWithUncleanedPoop: state.ticksWithUncleanedPoop,
    poopOverLimitTicks: state.poopOverLimitTicks,
    ticksSinceLastMisbehaviour: state.ticksSinceLastMisbehaviour,
    ticksSinceLastGift: state.ticksSinceLastGift,
    ticksSinceLastPlayCall: state.ticksSinceLastPlayCall,
    ticksSinceLastPatCall: state.ticksSinceLastPatCall,
    ticksSinceLastCraving: state.ticksSinceLastCraving,
    ticksSinceLastBreakCall: state.ticksSinceLastBreakCall,
    breakNapTicksRemaining: state.breakNapTicksRemaining,
    cravingFood: state.cravingFood,
    devModeEverUsed: state.devModeEverUsed,
    lastAgeBumpDate: state.lastAgeBumpDate,
    leaderboardIneligible: state.leaderboardIneligible,
    schemaVersion: state.schemaVersion,
    petXp: state.petXp,
    petLevel: state.petLevel,
    trainer: state.trainer,
    dailies: state.dailies,
    pendingBosses: state.pendingBosses,
    generation: state.generation,
    friend: state.friend,
    otherFriends: state.otherFriends,
    visit: state.visit,
    ticksSinceLastVisit: state.ticksSinceLastVisit,
    partner: state.partner,
    heirEgg: state.heirEgg,
    seniorSinceDay: state.seniorSinceDay,
    proposal: state.proposal,
    proposalCooldownTicks: state.proposalCooldownTicks,
    items: state.items,
    decor: state.decor,
    companion: state.companion,
  };
}

/**
 * Deserialise a plain object (loaded from globalState) back to a PetState.
 *
 * Unknown keys are silently ignored so older snapshots remain loadable after
 * the schema gains new fields.
 *
 * @param data - The plain object previously returned by serialiseState().
 * @returns A fully typed PetState.
 */
export function deserialiseState(data: Record<string, unknown>): PetState {
  const getString = (key: string, fallback: string): string =>
    typeof data[key] === "string" ? (data[key] as string) : fallback;
  const getNumber = (key: string, fallback: number): number =>
    typeof data[key] === "number" ? (data[key] as number) : fallback;
  const getBool = (key: string, fallback: boolean): boolean =>
    typeof data[key] === "boolean" ? (data[key] as boolean) : fallback;
  const getStringArray = (key: string): readonly string[] =>
    Array.isArray(data[key]) ? (data[key] as string[]) : [];

  // Back-compat helper for attentionCallCooldowns (stored as plain object)
  const getCooldowns = (): Partial<Record<AttentionCallType, number>> => {
    const raw = data["attentionCallCooldowns"];
    if (raw !== null && typeof raw === "object" && !Array.isArray(raw)) {
      return raw as Partial<Record<AttentionCallType, number>>;
    }
    return {};
  };

  const partial: Omit<PetState, "mood" | "sprite" | "careScore"> = {
    name: getString("name", "Codotchi"),
    petType: getString("petType", "codeling"),
    // Back-compat: old saves won't have spriteType; default to "classic" (original humanoid).
    // Legacy "goat" saves are silently migrated to "sheep".
    spriteType: (() => {
      const s = getString("spriteType", "classic");
      return s === "goat" ? "sheep" : s;
    })(),
    hunger: getNumber("hunger", 50),
    happiness: getNumber("happiness", 50),
    discipline: getNumber("discipline", 50),
    energy: getNumber("energy", 100),
    health: getNumber("health", 100),
    weight: getNumber("weight", 40),
    ageDays: getNumber("ageDays", 0),
    stage: getString("stage", "egg"),
    character: getString("character", ""),
    alive: getBool("alive", true),
    sick: getBool("sick", false),
    sleeping: getBool("sleeping", false),
    ticksAlive: getNumber("ticksAlive", 0),
    poops: getNumber("poops", 0),
    ticksSinceLastPoop: getNumber("ticksSinceLastPoop", 0),
    // Back-compat: old saves won't have this field; resample a fresh interval.
    nextPoopIntervalTicks: getNumber(
      "nextPoopIntervalTicks",
      sampleNextPoopInterval(getString("petType", "codeling"))
    ),
    consecutiveSnacks: getNumber("consecutiveSnacks", 0),
    hungerZeroTicks: getNumber("hungerZeroTicks", 0),
    medicineDosesGiven: getNumber("medicineDosesGiven", 0),
    // Back-compat: old saves count a currently sick pet as sick today.
    wasSickToday: getBool("wasSickToday", getBool("sick", false)),
    // Back-compat: old saves have no held evolution.
    evolutionHeldUntilDay: typeof data["evolutionHeldUntilDay"] === "number" ? data["evolutionHeldUntilDay"] : null,
    // Back-compat: pets from before naming-after-hatch already have their name.
    nameChosen: getBool("nameChosen", true),
    careScoreHungerSum: getNumber("careScoreHungerSum", 0),
    careScoreHappinessSum: getNumber("careScoreHappinessSum", 0),
    careScoreHealthSum: getNumber("careScoreHealthSum", 0),
    careScoreTicks: getNumber("careScoreTicks", 0),
    events: [],
    // Back-compat: old saves won't have these fields.
    recentEventLog: getStringArray("recentEventLog"),
    wasIdle: false, // back-compat: old saves default to not idle
    wasDeepIdle: false, // back-compat: old saves default to not deep idle
    spawnedAt: getNumber("spawnedAt", Date.now()),
    // Back-compat: a pet saved dead before diedAt existed gets "now". Its real
    // death time is lost, but from here on it stays fixed.
    diedAt: getNumber("diedAt", getBool("alive", true) ? 0 : Date.now()),
    mealsGivenThisCycle: Math.max(0, Math.floor(getNumber("mealsGivenThisCycle", 0))),
    snacksGivenThisCycle: getNumber("snacksGivenThisCycle", 0),
    snacksOnFloor: getNumber("snacksOnFloor", 0),
    paused: getBool("paused", false),
    dayTimer: getNumber("dayTimer", getNumber("ageDays", 0)),
    // Attention call fields — back-compat: all default to inactive/zero.
    activeAttentionCall: (data["activeAttentionCall"] as AttentionCallType | null) ?? null,
    attentionCallActiveTicks: getNumber("attentionCallActiveTicks", 0),
    attentionCallCooldowns: getCooldowns(),
    // Back-compat: old saves used "neglectCount"; migrate to careMistakes.
    careMistakes: getNumber("careMistakes", getNumber("neglectCount", 0)),
    lifetimeCareMistakes: getNumber("lifetimeCareMistakes", getNumber("neglectCount", 0)),
    ticksWithUncleanedPoop: getNumber("ticksWithUncleanedPoop", 0),
    poopOverLimitTicks: getNumber("poopOverLimitTicks", 0),
    ticksSinceLastMisbehaviour: getNumber("ticksSinceLastMisbehaviour", 0),
    ticksSinceLastGift: getNumber("ticksSinceLastGift", 0),
    ticksSinceLastPlayCall: getNumber("ticksSinceLastPlayCall", 0),
    ticksSinceLastPatCall: getNumber("ticksSinceLastPatCall", 0),
    ticksSinceLastCraving: getNumber("ticksSinceLastCraving", 0),
    ticksSinceLastBreakCall: getNumber("ticksSinceLastBreakCall", 0),
    breakNapTicksRemaining: getNumber("breakNapTicksRemaining", 0),
    cravingFood: data["cravingFood"] === "meal" || data["cravingFood"] === "snack" ? data["cravingFood"] : null,
    devModeEverUsed: getBool("devModeEverUsed", false),
    lastAgeBumpDate: typeof data["lastAgeBumpDate"] === "string" ? (data["lastAgeBumpDate"] as string) : null,
    leaderboardIneligible: data["leaderboardIneligible"] === "tampered" || data["leaderboardIneligible"] === "unverified"
      || data["leaderboardIneligible"] === "deathless"
      ? data["leaderboardIneligible"] : "",
    // Version 0 (no schemaVersion) → 1: progression fields start empty.
    // Version 1 → 2: social fields start empty (deserialiseSocial).
    schemaVersion: SCHEMA_VERSION,
    petXp: Math.max(0, getNumber("petXp", 0)),
    petLevel: levelProgress(getNumber("petXp", 0)).level,
    trainer: deserialiseTrainer(data["trainer"]),
    dailies: deserialiseDailies(data["dailies"]),
    pendingBosses: deserialisePendingBosses(data["pendingBosses"], levelProgress(getNumber("petXp", 0)).level),
    ...deserialiseSocial(data),
    companion: deserialiseCompanion(data["companion"], getString("spriteType", "classic")),
  };

  return withDerivedFields(migrateFloorDecor(partial));
}
