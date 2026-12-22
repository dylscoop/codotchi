package com.codotchi.engine

import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.roundToInt

// ---------------------------------------------------------------------------
// Progression — XP, levels and achievements (mirrors packages/core gameEngine.ts)
// ---------------------------------------------------------------------------

/** Current save-format version. Bump when a migration step is added to the loader. */
const val SCHEMA_VERSION: Int = 3

private val COIN_REWARDS = mapOf(
    "call" to 5, "minigame" to 5, "minigame_loss" to 1, "code" to 1, "commit" to 5,
    "daily" to 10, "daily_bonus" to 15, "evolve" to 25, "achievement" to 25,
    "minigame_coin_flip" to 3, "minigame_left_right" to 5, "minigame_higher_lower" to 7,
    "level_up" to 5, "level_milestone" to 20,
)
private val COIN_DAILY_CAPS = mapOf(
    "call" to 50, "minigame" to 30, "minigame_loss" to 5, "code" to 20,
    "commit" to 30, "daily" to 30, "daily_bonus" to 15,
)
/** Sources that share another source's daily cap. */
private val COIN_CAP_BUCKET = mapOf(
    "minigame_coin_flip" to "minigame", "minigame_left_right" to "minigame", "minigame_higher_lower" to "minigame",
)
/** Scoop Coins for each trainer level reached; every LEVEL_COIN_MILESTONE-th level adds the milestone bonus. */
const val LEVEL_UP_COINS: Int = 5
const val LEVEL_MILESTONE_COINS: Int = 20
const val LEVEL_COIN_MILESTONE: Int = 5

/** Coin source for a mini-game win: coin flip pays least, higher/lower most. */
fun minigameCoinSource(game: String): String = when (val key = minigameStatsKey(game)) {
    "coin_flip", "blackjack" -> "minigame_coin_flip"
    "left_right", "higher_lower" -> "minigame_$key"
    else -> "minigame"
}

/** Scoop Coins a mini-game win pays before the daily cap. */
fun minigameWinCoins(game: String): Int = COIN_REWARDS[minigameCoinSource(game)] ?: 0

/** Coin sources for reaching each level after [from] up to [to]. */
private fun levelCoinSources(from: Int, to: Int): List<String> = (from + 1..to).flatMap { level ->
    if (level % LEVEL_COIN_MILESTONE == 0) listOf("level_up", "level_milestone") else listOf("level_up")
}

/** Which Scoop Coins an XP award pays besides dailies, achievements and levels. */
data class CoinOptions(
    /** The action pays no coins of its own (Pat). */
    val noActionCoins: Boolean = false,
    /** An answered call pays no coins (the exhaustion call, answered by Sleep). */
    val noCallCoins: Boolean = false,
    /** The mini-game won, for its own coin rate. */
    val minigame: String? = null,
)

internal fun earnScoopCoins(trainer: TrainerProgress, sources: List<String>, day: String): TrainerProgress {
    val coinsToday = if (trainer.coinDay == day) trainer.coinsToday.toMutableMap() else mutableMapOf()
    var scoopCoins = trainer.scoopCoins.toLong()
    for (source in sources) {
        val reward = COIN_REWARDS[source] ?: continue
        val bucket = COIN_CAP_BUCKET[source] ?: source
        val cap = COIN_DAILY_CAPS[bucket]
        if (cap == null) {
            scoopCoins += reward
        } else {
            val alreadyEarned = coinsToday[bucket] ?: 0
            val earned = max(0, minOf(reward, cap - alreadyEarned))
            coinsToday[bucket] = alreadyEarned + earned
            scoopCoins += earned
        }
    }
    return trainer.copy(scoopCoins = minOf(scoopCoins, Int.MAX_VALUE.toLong()).toInt(), coinDay = day, coinsToday = coinsToday)
}

/**
 * XP per source ("code", "commit", "call", "care", "snack", "clean", "cure", "minigame", "evolve", "debug", "boss_kill", "boss_battle",
 * "befriend", "best_friend", "friend_play", "friend_gift", "marriage", "heir").
 * Care actions pay nothing on their own: they only earn "call" XP when they answer an attention call.
 */
val XP_AMOUNTS: Map<String, Int> = mapOf(
    "code" to 2,
    "commit" to 15,
    "call" to 10,
    "care" to 0,
    "snack" to 0,
    "clean" to 0,
    "cure" to 0,
    "minigame" to 10,
    "evolve" to 30,
    "debug" to 10,
    "boss_kill" to 50,
    "boss_battle" to 40,
    "befriend" to 10,
    "best_friend" to 25,
    "friend_play" to 5,
    "friend_gift" to 5,
    "marriage" to 50,
    "heir" to 30,
)

/** Bonus XP for unlocking an achievement. */
const val XP_ACHIEVEMENT_BONUS: Int = 50

/** Boss ids, weakest first. Keep identical to BOSS_IDS in gameEngine.ts. */
val BOSS_IDS: List<String> = listOf("syntax_wraith", "nullpointer_demon", "stackoverflow_behemoth")

/** Most unbeaten bosses a pet can hold at once. */
const val BOSS_QUEUE_MAX: Int = 3

/**
 * Boss Battle access ("off" | "queue" | "always") for the host's settings. Boss
 * Battles are a dev-mode preview: off unless dev mode and the setting are on.
 */
fun bossAccessFor(devMode: Boolean, enabled: Boolean, alwaysAvailable: Boolean): String = when {
    !devMode || !enabled -> "off"
    alwaysAvailable      -> "always"
    else                 -> "queue"
}

/** Pet levels that unlock a Boss Battle: 3, 5, 10, then every 5. */
fun isBossMilestone(level: Int): Boolean = level == 3 || level == 5 || (level >= 10 && level % 5 == 0)

/** The boss tier for a pet level. */
fun bossIdForLevel(level: Int): String = when {
    level >= 10 -> BOSS_IDS[2]
    level >= 5  -> BOSS_IDS[1]
    else        -> BOSS_IDS[0]
}

/** Bosses unlocked by levelling from [from] up to [to] (one per milestone passed). */
fun bossesUnlockedBetween(from: Int, to: Int): List<String> =
    ((from + 1)..to).filter { isBossMilestone(it) }.map { bossIdForLevel(it) }

/** Load the pending bosses; saves from before boss unlocks get one boss of their tier from level 3. */
fun pendingBossesFromRaw(raw: List<*>?, petLevel: Int): List<String> =
    raw?.filterIsInstance<String>()?.filter { it in BOSS_IDS }?.take(BOSS_QUEUE_MAX)
        ?: if (petLevel >= 3) listOf(bossIdForLevel(petLevel)) else emptyList()

/** Hourly XP caps per source (local clock hour). Sources not listed have no hourly cap. */
val XP_HOURLY_CAPS: Map<String, Int> = mapOf("code" to 10, "commit" to 30, "minigame" to 20, "boss_battle" to 40)

/** Daily XP caps per source (local day). Sources not listed are uncapped. */
val XP_DAILY_CAPS: Map<String, Int> = mapOf("code" to 40, "commit" to 90, "call" to 100, "minigame" to 50, "boss_battle" to 80,
    "friend_play" to 10, "friend_gift" to 10)

/** Commits made from midnight up to this hour (local time) count as late-night commits. */
const val NIGHT_OWL_END_HOUR: Int = 5

private val XP_COUNTERS: Map<String, List<String>> = mapOf(
    "code" to listOf("codeActivity"),
    "commit" to listOf("commits"),
    "call" to listOf("callsAnswered"),
    "care" to listOf("care"),
    "snack" to listOf("care", "snacks"),
    "clean" to listOf("care", "cleans"),
    "cure" to listOf("care", "cures"),
    "minigame" to listOf("minigameWins"),
    "evolve" to listOf("evolutions"),
    "debug" to listOf("debugSessions"),
    "boss_kill" to listOf("bossKills"),
    "boss_battle" to listOf("bossBattleWins", "minigameWins"),
    "befriend" to listOf("friendsMade"),
    "best_friend" to listOf("bestFriends"),
    "friend_play" to listOf("friendPlays"),
    "friend_gift" to listOf("giftsGiven"),
    "marriage" to listOf("marriages"),
    "heir" to listOf("heirs"),
)

/**
 * An unlockable achievement: reached when [counter] (or the trainer level, for "level") hits [threshold].
 * [path] is "coder", "keeper" or "trainer"; [comingSoon] ones are shown greyed out and never unlock.
 */
data class Achievement(
    val id: String,
    val name: String,
    val description: String,
    val emoji: String,
    val counter: String,
    val threshold: Int,
    val path: String,
    val comingSoon: Boolean = false,
)

/** Every achievement, in display order. Keep identical to ACHIEVEMENTS in gameEngine.ts. */
val ACHIEVEMENTS: List<Achievement> = listOf(
    Achievement("hello_world",  "Hello World",   "Write some code with your pet watching", "👋", "codeActivity",   1,    "coder"),
    Achievement("save_100",     "Busy Fingers",  "Get 100 code-activity rewards",          "⌨️", "codeActivity",   100,  "coder"),
    Achievement("save_1000",    "Ctrl+S Master", "Get 1,000 code-activity rewards",        "💾", "codeActivity",   1000, "coder"),
    Achievement("first_commit", "First Commit",  "Make a commit",                          "📌", "commits",        1,    "coder"),
    Achievement("committed",    "Committed",     "Make 100 commits",                       "📚", "commits",        100,  "coder"),
    Achievement("night_owl",    "Night Owl",     "Commit between midnight and 5 am",       "🦉", "nightCommits",   1,    "coder"),
    Achievement("detective",    "Detective",     "Finish 10 debug sessions",               "🔍", "debugSessions",  10,   "coder", comingSoon = true),
    Achievement("first_blood",  "First Blood",   "Defeat a Bug Boss",                      "⚔️", "bossKills",      1,    "coder", comingSoon = true),
    Achievement("exterminator", "Exterminator",  "Defeat 10 Bug Bosses",                   "🐛", "bossKills",      10,   "coder", comingSoon = true),
    Achievement("on_call",      "On Call",       "Answer 100 calls from your pet",         "🤲", "callsAnswered",  100,  "keeper"),
    Achievement("snack_fiend",  "Snack Fiend",   "Hand out 50 snacks",                     "🍪", "snacks",         50,   "keeper"),
    Achievement("clean_freak",  "Clean Freak",   "Clean up 50 times",                      "🧹", "cleans",         50,   "keeper"),
    Achievement("nurse",        "Nurse",         "Cure your pet 10 times",                 "💊", "cures",          10,   "keeper"),
    Achievement("gamer",        "Gamer",         "Win 10 mini-games",                      "🎮", "minigameWins",   10,   "keeper"),
    Achievement("growing_up",   "Growing Up",    "See your pets evolve 3 times",           "🌱", "evolutions",     3,    "keeper"),
    Achievement("survivor",     "Survivor",      "Raise a pet to senior",                  "🧓", "seniors",        1,    "keeper"),
    Achievement("first_friend", "First Friend",  "Make a friend when another pet visits",  "🤝", "friendsMade",    1,    "keeper"),
    Achievement("best_buds",    "Best Buds",     "Become Best Friends with a visitor",     "💛", "bestFriends",    1,    "keeper"),
    Achievement("tied_the_knot", "Tied the Knot", "Get your pet married",                  "💍", "marriages",      1,    "keeper"),
    Achievement("dynasty",      "Dynasty",       "Hatch two heirs (raise a third generation)", "👑", "heirs",       2,    "keeper"),
    Achievement("champion",    "Champion",      "Win a Boss Battle",                      "🥊", "bossBattleWins", 1,    "keeper"),
    Achievement("level_5",      "Rising Star",   "Reach trainer level 5",                  "⭐", "level",          5,    "trainer"),
    Achievement("level_10",     "Veteran",       "Reach trainer level 10",                 "🌟", "level",          10,   "trainer"),
    Achievement("level_25",     "Legend",        "Reach trainer level 25",                 "🏆", "level",          25,   "trainer"),
)

/** Progress towards [a]: current value (capped at the threshold) and the threshold. */
fun achievementProgress(a: Achievement, trainer: TrainerProgress): Pair<Int, Int> {
    val raw = if (a.counter == "level") trainer.level else trainer.counters[a.counter] ?: 0
    return minOf(raw, a.threshold) to a.threshold
}

fun achievementById(id: String): Achievement? = ACHIEVEMENTS.firstOrNull { it.id == id }

/**
 * Notification text for a progression event (achievement unlock or trainer
 * level-up), or null for any other event. Mirrors progressionMessage in gameEngine.ts.
 */
fun progressionMessage(event: String, state: PetState): String? {
    if (event == "trainer_level_up") return "Level up! You're now trainer level ${state.trainer.level}."
    if (event.startsWith("achievement_unlocked_")) {
        val a = achievementById(event.removePrefix("achievement_unlocked_")) ?: return null
        return "Achievement unlocked: ${a.emoji} ${a.name} — ${a.description}"
    }
    if (event.startsWith("daily_challenge_done_")) {
        val c = dailyChallengeById(event.removePrefix("daily_challenge_done_")) ?: return null
        return "Daily challenge done: ${c.text} (+$DAILY_CHALLENGE_XP XP)"
    }
    if (event == "daily_challenges_all_done") {
        val d = state.dailies
        val streak = if (d.streakDay == d.day && d.streak > 0) " Streak: ${d.streak} day${if (d.streak == 1) "" else "s"}." else ""
        return "All of today's challenges done! +$DAILY_ALL_DONE_BONUS bonus XP.$streak"
    }
    return null
}

/** XP needed to go from [level] to level + 1. */
fun xpToNextLevel(level: Int): Int = (50.0 * max(1, level).toDouble().pow(1.5)).roundToInt()

data class LevelProgress(val level: Int, val intoLevel: Int, val needed: Int)

/** Level reached with [xp] total XP, plus the progress into that level. */
fun levelProgress(xp: Int): LevelProgress {
    var level = 1
    var remaining = max(0, xp)
    while (remaining >= xpToNextLevel(level)) {
        remaining -= xpToNextLevel(level)
        level++
    }
    return LevelProgress(level, remaining, xpToNextLevel(level))
}

private fun localDateTime(now: Long): LocalDateTime =
    LocalDateTime.ofInstant(Instant.ofEpochMilli(now), ZoneId.systemDefault())

/** Local calendar date as YYYY-MM-DD. */
fun localDayKey(now: Long): String = localDateTime(now).toLocalDate().toString()

/** Local clock hour as YYYY-MM-DDTHH. */
fun localHourKey(now: Long): String = "${localDayKey(now)}T${localDateTime(now).hour.toString().padStart(2, '0')}"

/**
 * Award XP to both the trainer and the current pet, update the achievement
 * counters, and unlock any achievements now reached. With [answeredCall] the
 * action also answered an attention call and earns "call" XP on top.
 * See awardXp in gameEngine.ts.
 */
fun awardXp(
    state: PetState, source: String, now: Long = System.currentTimeMillis(), answeredCall: Boolean = false,
    coinOptions: CoinOptions = CoinOptions(),
): PetState {
    val t = state.trainer
    val day = localDayKey(now)
    val hour = localHourKey(now)
    val xpToday = if (t.xpDay == day) t.xpToday.toMutableMap() else mutableMapOf()
    val xpThisHour = if (t.xpHour == hour) t.xpThisHour.toMutableMap() else mutableMapOf()
    val counters = t.counters.toMutableMap()
    fun bump(key: String) { counters[key] = (counters[key] ?: 0) + 1 }
    if (source == "commit" && localDateTime(now).hour < NIGHT_OWL_END_HOUR) bump("nightCommits")
    if (source == "evolve" && state.stage == "senior") bump("seniors")

    var amount = 0
    val sources = if (answeredCall && source != "call") listOf(source, "call") else listOf(source)
    for (src in sources) {
        XP_COUNTERS[src]?.forEach { bump(it) }
        var earned = XP_AMOUNTS[src] ?: 0
        val hourCap = XP_HOURLY_CAPS[src]
        val dayCap = XP_DAILY_CAPS[src]
        if (hourCap != null) earned = minOf(earned, max(0, hourCap - (xpThisHour[src] ?: 0)))
        if (dayCap != null) earned = minOf(earned, max(0, dayCap - (xpToday[src] ?: 0)))
        if (hourCap != null) xpThisHour[src] = (xpThisHour[src] ?: 0) + earned
        if (dayCap != null) xpToday[src] = (xpToday[src] ?: 0) + earned
        amount += earned
    }
    val daily = advanceDailies(state, t.counters, counters, day)
    amount += daily.xp
    val coinSources = sources.flatMap { src ->
        when {
            src == "call" -> if (coinOptions.noCallCoins) emptyList() else listOf("call")
            coinOptions.noActionCoins -> emptyList()
            src == "minigame" && coinOptions.minigame != null -> listOf(minigameCoinSource(coinOptions.minigame))
            else -> listOf(if (src == "boss_battle") "minigame" else src)
        }
    }.toMutableList()
    for (event in daily.events) {
        if (event.startsWith("daily_challenge_done_")) coinSources.add("daily")
        if (event == "daily_challenges_all_done") coinSources.add("daily_bonus")
    }

    val events = daily.events.toMutableList()
    var xp = t.xp + amount
    var level = levelProgress(xp).level
    val achievements = t.achievements.toMutableList()
    var items = state.items
    // Unlock bonuses can raise the level, which can unlock a level achievement.
    while (true) {
        val fresh = ACHIEVEMENTS.filter {
            !it.comingSoon && it.id !in achievements &&
                (if (it.counter == "level") level else counters[it.counter] ?: 0) >= it.threshold
        }
        if (fresh.isEmpty()) break
        for (a in fresh) {
            achievements.add(a.id)
            events.add("achievement_unlocked_${a.id}")
            coinSources.add("achievement")
            xp += XP_ACHIEVEMENT_BONUS
            // Each achievement finds an item: the same one every time for that achievement
            val found = achievementItemFor(ACHIEVEMENTS.indexOf(a))
            if (items.size < MAX_ITEMS) {
                items = withItem(items, found)
                events.add("item_found_$found")
            }
        }
        level = levelProgress(xp).level
    }
    if (level > t.level) events.add(0, "trainer_level_up")
    coinSources.addAll(levelCoinSources(t.level, level))

    val petXp = state.petXp + amount
    val petLevel = levelProgress(petXp).level
    if (petLevel > state.petLevel) events.add(0, "pet_level_up")
    val unlocked = bossesUnlockedBetween(state.petLevel, petLevel)
    if (unlocked.isNotEmpty()) events.add("boss_unlocked")

    return state.copy(
        items = items,
        petXp = petXp,
        petLevel = petLevel,
        pendingBosses = if (unlocked.isNotEmpty()) (state.pendingBosses + unlocked).take(BOSS_QUEUE_MAX) else state.pendingBosses,
        trainer = earnScoopCoins(t.copy(xp = xp, level = level, achievements = achievements, counters = counters,
            xpDay = day, xpToday = xpToday, xpHour = hour, xpThisHour = xpThisHour), coinSources, day),
        dailies = daily.dailies,
        events = state.events + events,
        recentEventLog = if (events.isNotEmpty()) (state.recentEventLog + events).takeLast(RECENT_EVENT_LOG_MAX) else state.recentEventLog,
    )
}

/** Parse a TrainerProgress from a Gson-decoded map, filling in defaults for anything missing. */
fun trainerFromRaw(raw: Map<*, *>?): TrainerProgress {
    if (raw == null) return TrainerProgress()
    fun numMap(v: Any?): Map<String, Int> =
        (v as? Map<*, *>)?.entries
            ?.mapNotNull { (k, n) -> if (k is String && n is Number && n.toDouble().isFinite()) k to n.toInt() else null }
            ?.toMap() ?: emptyMap()
    val xp = max(0, (raw["xp"] as? Number)?.toInt() ?: 0)
    val hats = SHOP_HATS.map { it.id }.toSet()
    val owned = (raw["shopOwned"] as? List<*>)?.filterIsInstance<String>()
        ?.filter { it in SHOP_DURABLE_PRICES || it in hats }?.distinct().orEmpty()
    return TrainerProgress(
        xp = xp,
        level = levelProgress(xp).level,
        // Unknown ids (e.g. the retired "caretaker") are dropped.
        achievements = (raw["achievements"] as? List<*>)?.filterIsInstance<String>()?.filter { achievementById(it) != null } ?: emptyList(),
        counters = numMap(raw["counters"]),
        xpDay = raw["xpDay"] as? String ?: "",
        // Buckets for uncapped sources, or over today's cap, come from the old rules: start them afresh.
        xpToday = numMap(raw["xpToday"]).filter { (k, v) -> XP_DAILY_CAPS[k]?.let { v <= it } ?: false },
        xpHour = raw["xpHour"] as? String ?: "",
        xpThisHour = numMap(raw["xpThisHour"]).filter { (k, v) -> XP_HOURLY_CAPS[k]?.let { v <= it } ?: false },
        scoopCoins = (raw["scoopCoins"] as? Number)?.toDouble()
            ?.takeIf { it.isFinite() && it % 1.0 == 0.0 }?.toInt()?.coerceAtLeast(0) ?: 0,
        coinDay = raw["coinDay"] as? String ?: "",
        coinsToday = COIN_DAILY_CAPS.mapNotNull { (source, cap) ->
            val amount = ((raw["coinsToday"] as? Map<*, *>)?.get(source) as? Number)?.toDouble()
            amount?.takeIf { it >= 0 && it <= cap && it % 1.0 == 0.0 }?.let { source to it.toInt() }
        }.toMap(),
        shopOwned = owned,
        lastShopToyAt = (raw["lastShopToyAt"] as? Number)?.toLong(),
        shopEnergyUse = raw["shopEnergyUse"] as? String,
        wornHat = (raw["wornHat"] as? String)?.takeIf { it in hats && it in owned },
        placedItems = stageIdsFromRaw(raw["placedItems"]).filter { it in owned }.let { placed ->
            placed.filter { itemById(it)!!.kind == "toy" }.take(MAX_STAGE_TOYS) +
                placed.filter { itemById(it)!!.kind == "decor" }.take(MAX_DECOR)
        },
        itemWear = (raw["itemWear"] as? Map<*, *>)?.entries?.mapNotNull { (id, w) ->
            val wear = w as? Map<*, *>
            val breakAt = (wear?.get("breakAt") as? Number)?.toDouble()
            val daysLeft = (wear?.get("daysLeft") as? Number)?.toDouble()
            if (id is String && isStageItem(itemById(id)) && breakAt != null && breakAt.isFinite() &&
                daysLeft != null && daysLeft.isFinite()) id to ItemWear(breakAt.toLong(), daysLeft.toInt()) else null
        }?.toMap().orEmpty(),
        brokenItems = stageIdsFromRaw(raw["brokenItems"]).filter { it !in owned },
    )
}

/** Known toy and decoration ids from a saved list, without duplicates. */
private fun stageIdsFromRaw(v: Any?): List<String> =
    (v as? List<*>)?.filterIsInstance<String>()?.filter { isStageItem(itemById(it)) }?.distinct().orEmpty()

// ---------------------------------------------------------------------------
// Daily challenges (mirrors the Daily challenges section of gameEngine.ts)
// ---------------------------------------------------------------------------

/**
 * A daily challenge from the "coder", "keeper" or "wild" pool: done once every
 * counter in [reqs] has gone up by its target since the day started.
 */
data class DailyChallenge(
    val id: String,
    val path: String,
    val text: String,
    val reqs: List<Pair<String, Int>>,
)

/** XP for each completed daily challenge. Uncapped, but each pays once a day. */
const val DAILY_CHALLENGE_XP: Int = 25

/** Extra XP for completing all three of the day's challenges. */
const val DAILY_ALL_DONE_BONUS: Int = 25

/** Every daily challenge, grouped by pool. Keep identical to DAILY_CHALLENGES in gameEngine.ts. */
val DAILY_CHALLENGES: List<DailyChallenge> = listOf(
    DailyChallenge("code_10",          "coder",  "Get 10 code-activity rewards",                    listOf("codeActivity" to 10)),
    DailyChallenge("code_25",          "coder",  "Get 25 code-activity rewards",                    listOf("codeActivity" to 25)),
    DailyChallenge("commit_1",         "coder",  "Make a commit",                                   listOf("commits" to 1)),
    DailyChallenge("commit_3",         "coder",  "Make 3 commits",                                  listOf("commits" to 3)),
    DailyChallenge("commit_5",         "coder",  "Make 5 commits",                                  listOf("commits" to 5)),
    DailyChallenge("calls_3",          "keeper", "Answer 3 calls from your pet",                    listOf("callsAnswered" to 3)),
    DailyChallenge("calls_6",          "keeper", "Answer 6 calls from your pet",                    listOf("callsAnswered" to 6)),
    DailyChallenge("snacks_3",         "keeper", "Hand out 3 snacks",                               listOf("snacks" to 3)),
    DailyChallenge("clean_2",          "keeper", "Clean up twice",                                  listOf("cleans" to 2)),
    DailyChallenge("care_10",          "keeper", "Look after your pet 10 times",                    listOf("care" to 10)),
    DailyChallenge("win_1",            "wild",   "Win a mini-game",                                 listOf("minigameWins" to 1)),
    DailyChallenge("win_3",            "wild",   "Win 3 mini-games",                                listOf("minigameWins" to 3)),
    DailyChallenge("commit_and_call",  "wild",   "Make a commit and answer a call",                 listOf("commits" to 1, "callsAnswered" to 1)),
    DailyChallenge("code_and_win",     "wild",   "Get 5 code-activity rewards and win a mini-game", listOf("codeActivity" to 5, "minigameWins" to 1)),
    DailyChallenge("snack_and_commit", "wild",   "Hand out a snack and make a commit",              listOf("snacks" to 1, "commits" to 1)),
)

private val DAILY_PATHS = listOf("coder", "keeper", "wild")

fun dailyChallengeById(id: String): DailyChallenge? = DAILY_CHALLENGES.firstOrNull { it.id == id }

/** 32-bit FNV-1a over UTF-16 code units, identical to seedHash in gameEngine.ts. */
private fun seedHash(s: String): Long {
    var h = 0x811c9dc5.toInt()
    for (c in s) {
        h = h xor c.code
        h *= 16777619
    }
    return h.toLong() and 0xFFFFFFFFL
}

/** The day's three challenge ids (coder, keeper, wild), seeded from the date and the pet. */
fun pickDailyChallenges(day: String, name: String, spawnedAt: Long): List<String> {
    val seed = "$day|$name|$spawnedAt"
    return DAILY_PATHS.map { path ->
        val pool = DAILY_CHALLENGES.filter { it.path == path }
        pool[(seedHash("$seed|$path") % pool.size).toInt()].id
    }
}

/** Saturday or Sunday. */
fun isWeekendDay(day: String): Boolean =
    LocalDate.parse(day).dayOfWeek.let { it == DayOfWeek.SATURDAY || it == DayOfWeek.SUNDAY }

/** The most recent weekday before [day]. */
fun previousWeekday(day: String): String {
    var d = LocalDate.parse(day).minusDays(1)
    while (d.dayOfWeek == DayOfWeek.SATURDAY || d.dayOfWeek == DayOfWeek.SUNDAY) d = d.minusDays(1)
    return d.toString()
}

/** The streak as of [now]: weekdays in a row with all three done. Weekends neither break nor extend it. */
fun currentStreak(dailies: DailyChallenges, now: Long = System.currentTimeMillis()): Int {
    val today = localDayKey(now)
    if (dailies.streak <= 0 || dailies.streakDay.isEmpty()) return 0
    return if (dailies.streakDay == today || dailies.streakDay == previousWeekday(today)) dailies.streak else 0
}

private fun rollDailies(dailies: DailyChallenges, state: PetState, counters: Map<String, Int>, day: String): DailyChallenges =
    if (dailies.day == day) dailies
    else dailies.copy(day = day, picks = pickDailyChallenges(day, state.name, state.spawnedAt), baseline = counters, done = emptyList())

data class DailyRequirementProgress(val counter: String, val value: Int, val target: Int)

/** Progress on each requirement of [c], capped at its target. */
fun dailyChallengeProgress(c: DailyChallenge, baseline: Map<String, Int>, counters: Map<String, Int>): List<DailyRequirementProgress> =
    c.reqs.map { (counter, target) ->
        DailyRequirementProgress(counter, minOf(target, max(0, (counters[counter] ?: 0) - (baseline[counter] ?: 0))), target)
    }

data class DailyChallengeView(val id: String, val path: String, val text: String, val value: Int, val target: Int, val done: Boolean)

data class DailiesView(val challenges: List<DailyChallengeView>, val streak: Int, val allDone: Boolean)

/** Today's challenges with progress, and the streak as of [now]. Works before the day's first roll too. */
fun dailiesView(state: PetState, now: Long = System.currentTimeMillis()): DailiesView {
    val d = rollDailies(state.dailies, state, state.trainer.counters, localDayKey(now))
    val challenges = d.picks.mapNotNull { id ->
        val c = dailyChallengeById(id) ?: return@mapNotNull null
        val p = dailyChallengeProgress(c, d.baseline, state.trainer.counters)
        DailyChallengeView(id, c.path, c.text, p.sumOf { it.value }, p.sumOf { it.target }, id in d.done)
    }
    return DailiesView(challenges, currentStreak(d, now), challenges.isNotEmpty() && challenges.all { it.done })
}

internal data class DailyAdvance(val dailies: DailyChallenges, val xp: Int, val events: List<String>)

/** Roll the day if needed, then mark any challenges now complete. */
internal fun advanceDailies(state: PetState, before: Map<String, Int>, after: Map<String, Int>, day: String): DailyAdvance {
    val d = rollDailies(state.dailies, state, before, day)
    val done = d.done.toMutableList()
    val events = mutableListOf<String>()
    var xp = 0
    for (id in d.picks) {
        val c = dailyChallengeById(id) ?: continue
        if (id in done) continue
        if (dailyChallengeProgress(c, d.baseline, after).all { it.value >= it.target }) {
            done.add(id)
            events.add("daily_challenge_done_$id")
            xp += DAILY_CHALLENGE_XP
        }
    }
    var streak = d.streak
    var streakDay = d.streakDay
    if (events.isNotEmpty() && d.picks.isNotEmpty() && done.size == d.picks.size) {
        events.add("daily_challenges_all_done")
        xp += DAILY_ALL_DONE_BONUS
        if (!isWeekendDay(day) && streakDay != day) {
            streak = (if (streakDay == previousWeekday(day)) streak else 0) + 1
            streakDay = day
        }
    }
    return DailyAdvance(d.copy(done = done, streak = streak, streakDay = streakDay), xp, events)
}

/** Parse DailyChallenges from a Gson-decoded map, filling in defaults for anything missing. */
fun dailiesFromRaw(raw: Map<*, *>?): DailyChallenges {
    if (raw == null) return DailyChallenges()
    fun strings(v: Any?): List<String> = (v as? List<*>)?.filterIsInstance<String>() ?: emptyList()
    val baseline = (raw["baseline"] as? Map<*, *>)?.entries
        ?.mapNotNull { (k, n) -> if (k is String && n is Number && n.toDouble().isFinite()) k to n.toInt() else null }
        ?.toMap() ?: emptyMap()
    return DailyChallenges(
        day = raw["day"] as? String ?: "",
        picks = strings(raw["picks"]),
        baseline = baseline,
        done = strings(raw["done"]),
        streak = max(0, (raw["streak"] as? Number)?.toInt() ?: 0),
        streakDay = raw["streakDay"] as? String ?: "",
    )
}
