package com.codotchi.engine

/**
 * Full serialisable snapshot of the pet's state.
 * All fields are camelCase to match the JS/TS webview protocol.
 */
data class PetState(
    // Identity
    val name: String,
    val petType: String,
    val color: String,
    val spriteType: String,

    // Core stats
    val hunger: Int,
    val happiness: Int,
    val discipline: Int,
    val energy: Int,
    val health: Int,
    val weight: Int,
    val ageDays: Int,

    // Life-cycle
    val stage: String,
    val character: String,
    val alive: Boolean,
    val sick: Boolean,
    val sleeping: Boolean,

    // Derived display fields
    val mood: String,
    val sprite: String,
    val careScore: Double,

    // Bookkeeping
    val ticksAlive: Int,
    val poops: Int,
    val ticksSinceLastPoop: Int,
    /**
     * Ticks until the next dropping.  Sampled fresh each time the pet poops
     * using the type's poopIntervalMultiplier and poopIntervalVolatility.
     */
    val nextPoopIntervalTicks: Int,
    val consecutiveSnacks: Int,
    val hungerZeroTicks: Int,
    val medicineDosesGiven: Int,
    /**
     * True if the pet has been sick at any point in the current game day (from
     * any cause, even if cured since). Reset to the current `sick` value at each
     * day boundary. Old-age death is only rolled when this is true.
     */
    val wasSickToday: Boolean = false,
    /**
     * Whole game day the pet must reach before it may evolve, or null when
     * nothing is held. Set when the pet reaches its evolution threshold while
     * sick or with a stat at 0 (see evolutionBlocked), so evolution waits for
     * the next day boundary instead of firing the moment the pet recovers.
     */
    val evolutionHeldUntilDay: Double? = null,

    /**
     * False from the egg until the player names the hatched pet (renamePet).
     * The webview asks for a name once the egg hatches; old saves count as named.
     */
    val nameChosen: Boolean = true,

    /**
     * Monotonically-increasing fractional day counter.
     * `ageDays` is derived as `dayTimer.toInt()` each tick.
     * Advances by `1.0 / TICKS_PER_GAME_DAY_SLEEPING` per tick while sleeping,
     * or `1.0 / TICKS_PER_GAME_DAY_AWAKE` per tick while awake.
     */
    val dayTimer: Double,

    // Care-quality accumulators
    val careScoreHungerSum: Long,
    val careScoreHappinessSum: Long,
    val careScoreHealthSum: Long,
    val careScoreTicks: Long,

    // Events emitted during the last action (cleared on each new action)
    val events: List<String>,

    // Persistent rolling log of the last 20 events (survives across actions)
    val recentEventLog: List<String>,

    /** Whether the IDE was idle on the previous tick (used to detect idle transition). */
    val wasIdle: Boolean,

    /** Whether the IDE was in deep idle (≥10 min) on the previous tick. */
    val wasDeepIdle: Boolean,

    /** Unix ms timestamp when this pet was first created. */
    val spawnedAt: Long,

    /**
     * Unix ms timestamp of the tick on which the pet died; 0 while alive.
     * Persisted so a leaderboard submission made after an IDE restart still
     * reports the real death time, not the time the IDE was reopened.
     */
    val diedAt: Long = 0L,

    /** Meals given since the last completed normal sleep; persisted across hosts. */
    val mealsGivenThisCycle: Int = 0,

    /** Snacks placed since the last completed normal sleep. */
    val snacksGivenThisCycle: Int,

    /** Snacks currently placed on the floor but not yet consumed. Resets to 0 when the webview reloads. */
    val snacksOnFloor: Int,

    /** When true all tick-based changes (decay, aging, code activity) are frozen until resumed. */
    val paused: Boolean = false,

    // ── Attention Call fields ────────────────────────────────────────────────

    /** The currently active attention call type, or null if none is active. */
    val activeAttentionCall: String?,

    /** Number of active (non-idle) ticks elapsed since the current attention call fired. */
    val attentionCallActiveTicks: Int,

    /** Per-type cooldown counters (ticks remaining). Decremented each tick. */
    val attentionCallCooldowns: Map<String, Int>,

    /** Cumulative count of attention calls that expired unanswered (decays slowly over time). */
    val careMistakes: Double,

    /** Lifetime total care mistakes (never resets on stage evolution). */
    val lifetimeCareMistakes: Int,

    /** Ticks the current poop(s) have remained uncleaned; resets to 0 when poops === 0. */
    val ticksWithUncleanedPoop: Int,

    /** Ticks since the last misbehaviour attention call fired; used for log-chance formula. */
    val ticksSinceLastMisbehaviour: Int,

    /** Ticks since the last gift attention call fired; used for log-chance formula. */
    val ticksSinceLastGift: Int,

    /** Consecutive active ticks spent at or above MAX_UNCLEANED_POOPS_BEFORE_SICK; frozen while idle or asleep, reset by clean(). */
    val poopOverLimitTicks: Int = 0,

    /** Ticks since the last play attention call fired; used for log-chance formula. */
    val ticksSinceLastPlayCall: Int = 0,

    /** Ticks since the last pat attention call fired; used for log-chance formula. */
    val ticksSinceLastPatCall: Int = 0,

    /** Ticks since the last craving attention call fired; used for log-chance formula. */
    val ticksSinceLastCraving: Int = 0,

    /** Active, awake ticks since the last "take a break" call (BREAK_CALL_INTERVAL_TICKS). */
    val ticksSinceLastBreakCall: Int = 0,
    /** Ticks left in the break nap (BREAK_NAP_TICKS); 0 when not on a break nap. */
    val breakNapTicksRemaining: Int = 0,

    /** What the active craving call asks for ("meal" or "snack"); null when no craving call is active. */
    val cravingFood: String? = null,

    // ── Leaderboard integrity (sticky: never cleared once set) ───────────────

    /** True once any tick has run with dev mode on — the pet can never go on the leaderboard. */
    val devModeEverUsed: Boolean = false,

    /** Local calendar date (YYYY-MM-DD) of the last daily age bump; null in older saves. See applyDailyAgeBump(). */
    val lastAgeBumpDate: String? = null,

    /**
     * Why this pet can't go on the leaderboard, apart from dev mode: "tampered" (the saved
     * state failed its integrity seal) or "unverified" (loaded from a save written before
     * seals existed). "" when eligible.
     */
    val leaderboardIneligible: String = "",

    // ── Progression ──────────────────────────────────────────────────────────

    /** Save-format version (SCHEMA_VERSION). Old saves without it load as version 0 and are migrated. */
    val schemaVersion: Int = SCHEMA_VERSION,
    /** XP earned by this pet; resets with each new egg. */
    val petXp: Int = 0,
    /** This pet's level (derived from petXp, stored for display). */
    val petLevel: Int = 1,
    /** The player's lifetime progression; carried over to the next pet by createPet(). */
    val trainer: TrainerProgress = TrainerProgress(),
    /** This pet's daily challenges and streak; a new pet starts afresh. */
    val dailies: DailyChallenges = DailyChallenges(),
    /** Boss Battles unlocked at level milestones and not yet beaten (boss ids, oldest first). */
    val pendingBosses: List<String> = emptyList(),

    // ── Social (schemaVersion 2) ─────────────────────────────────────────────

    /** Family line: 1 for a fresh egg, parent's generation + 1 for an heir. */
    val generation: Int = 1,
    /** The friend visiting now, or the one that visited last; null until the first visit. */
    val friend: FriendPet? = null,
    /** The pet's other friends (MAX_FRIENDS in all, counting [friend]), most recent first. */
    val otherFriends: List<FriendPet> = emptyList(),
    /** The friend is on the canvas right now; null otherwise. */
    val visit: FriendVisit? = null,
    /** Active ticks since the last visit started (VISIT_MIN_GAP_TICKS). */
    val ticksSinceLastVisit: Int = 0,
    /** Who this pet married; null while single. */
    val partner: PetIdentity? = null,
    /** The egg left by a marriage; hatches as the next pet once this one dies. */
    val heirEgg: HeirEgg? = null,
    /** dayTimer when the pet became a senior; null before then. Drives the matchmaker. */
    val seniorSinceDay: Double? = null,
    /** A marriage offer waiting for acceptProposal() / declineProposal(); null when none. */
    val proposal: Proposal? = null,
    /** Active ticks before another proposal can be made after a decline. */
    val proposalCooldownTicks: Int = 0,
    /** Item ids the pet carries (ITEM_CATALOG), oldest first; at most MAX_ITEMS. */
    val items: List<String> = emptyList(),
    /** Decoration item ids placed on the floor, oldest first; at most MAX_DECOR. */
    val decor: List<String> = emptyList(),
    /** The animal that lives with this pet (COMPANION_BY_SPRITE); null when the character has none. */
    val companion: CompanionPet? = null,
)

/** An animal living with the pet. It ages with the pet, never dies and has no buttons except "pet". */
data class CompanionPet(
    val spriteType: String,
    val hunger: Int,
    val happiness: Int,
    /** Active ticks before petCompanion() works again. */
    val petCooldownTicks: Int = 0,
)

/** Who another (CPU) pet is: enough to draw it. Mirrors PetIdentity in gameEngine.ts. */
data class PetIdentity(
    val name: String,
    val spriteType: String,
    val petType: String,
)

/** The CPU friend that visits; friendship 0–100 (see FRIENDSHIP_LEVELS). */
data class FriendPet(
    val name: String,
    val spriteType: String,
    val petType: String,
    val friendship: Int,
    val visits: Int,
    /** dayTimer when this friend last visited; drives drifting away (FRIEND_DRIFT_DAYS). */
    val lastVisitDay: Double? = null,
)

/** An ongoing visit. Play and gift can each be done once per visit. */
data class FriendVisit(
    val ticksLeft: Int,
    val played: Boolean,
    val gifted: Boolean,
    /** Item id the friend brought this visit, if any (drawn being dropped on arrival). */
    val broughtItem: String? = null,
    /** Ticks left of the visit-timer pause while a minigame with the friend runs (startFriendGame). */
    val gameTicks: Int? = null,
)

/** The egg a married pet leaves for the next generation. */
data class HeirEgg(
    val spriteType: String,
    val petType: String,
)

/** A marriage offer: from the friend (at Partner level) or a matchmaker's CPU match. [from] is "friend" or "matchmaker". */
data class Proposal(
    val from: String,
    val name: String,
    val spriteType: String,
    val petType: String,
)

/** A pet's daily challenges (see DAILY_CHALLENGES) and its streak. Mirrors DailyChallenges in gameEngine.ts. */
data class DailyChallenges(
    /** Local date (YYYY-MM-DD) the picks belong to; "" before the first roll. */
    val day: String = "",
    /** Today's challenge ids: one coder, one keeper, one wildcard. */
    val picks: List<String> = emptyList(),
    /** Trainer counters when the day started; progress is measured from these. */
    val baseline: Map<String, Int> = emptyMap(),
    /** Ids of today's completed challenges. */
    val done: List<String> = emptyList(),
    /** Weekdays in a row with all three done (weekends neither break nor extend it). */
    val streak: Int = 0,
    /** Last day (YYYY-MM-DD) the streak was extended. */
    val streakDay: String = "",
)

/**
 * The player's lifetime progression. Survives pet death: hosts pass the old
 * pet's [PetState.trainer] into createPet() when a new egg starts.
 */
data class TrainerProgress(
    val xp: Int = 0,
    val level: Int = 1,
    /** Ids of unlocked achievements (see ACHIEVEMENTS), in unlock order. */
    val achievements: List<String> = emptyList(),
    /** Lifetime counters that drive the achievements. */
    val counters: Map<String, Int> = emptyMap(),
    /** Local date (YYYY-MM-DD) the daily XP buckets belong to. */
    val xpDay: String = "",
    /** XP earned today per daily-capped source (see XP_DAILY_CAPS). */
    val xpToday: Map<String, Int> = emptyMap(),
    /** Local clock hour (YYYY-MM-DDTHH) the hourly XP buckets belong to. */
    val xpHour: String = "",
    /** XP earned this hour per hourly-capped source (see XP_HOURLY_CAPS). */
    val xpThisHour: Map<String, Int> = emptyMap(),
    val scoopCoins: Int = 0,
    val coinDay: String = "",
    val coinsToday: Map<String, Int> = emptyMap(),
    val shopOwned: List<String> = emptyList(),
    val lastShopToyAt: Long? = null,
    val shopEnergyUse: String? = null,
    val wornHat: String? = null,
    /** Owned toys and decorations out on the stage, in placement order (see MAX_STAGE_TOYS, MAX_DECOR). */
    val placedItems: List<String> = emptyList(),
    /** Wear on each owned toy or decoration, set the first time it goes on the stage. */
    val itemWear: Map<String, ItemWear> = emptyMap(),
    /** Toys and decorations that broke; buy one again in the shop to replace it. */
    val brokenItems: List<String> = emptyList(),
)

/** How long an owned toy or decoration lasts: whichever runs out first breaks it. */
data class ItemWear(
    /** Wall-clock ms when it breaks. */
    val breakAt: Long,
    /** Game days on the stage left before it breaks. */
    val daysLeft: Int,
)
