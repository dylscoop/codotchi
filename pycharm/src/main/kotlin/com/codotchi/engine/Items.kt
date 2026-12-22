package com.codotchi.engine

import kotlin.math.floor
import kotlin.math.min
import kotlin.random.Random

// ---------------------------------------------------------------------------
// Items (v2.38.0): a small inventory filled by friends' gifts, minigame wins
// and achievements, used on the pet or given to a visiting friend.
// Mirrors the Items block of packages/core/src/gameEngine.ts.
// ---------------------------------------------------------------------------

/** One kind of item the pet can own. [kind] is "food", "toy" or "decor". */
data class ItemDef(val id: String, val kind: String, val emoji: String, val name: String)

/** Every item there is. Ids are saved, so never rename one. */
val ITEM_CATALOG: List<ItemDef> = listOf(
    ItemDef("apple",   "food",  "🍎", "apple"),
    ItemDef("cookie",  "food",  "🍪", "cookie"),
    ItemDef("cake",    "food",  "🍰", "slice of cake"),
    ItemDef("fish",    "food",  "🐟", "fish"),
    ItemDef("ball",    "toy",   "⚽", "ball"),
    ItemDef("yarn",    "toy",   "🧶", "ball of yarn"),
    ItemDef("kite",    "toy",   "🪁", "kite"),
    ItemDef("teddy",   "toy",   "🧸", "teddy bear"),
    ItemDef("plant",   "decor", "🪴", "potted plant"),
    ItemDef("flower",  "decor", "🌻", "sunflower"),
    ItemDef("lantern", "decor", "🏮", "lantern"),
    ItemDef("star",    "decor", "⭐", "star lamp"),
)

/** Most items the pet can carry; a new one is lost when the bag is full. */
const val MAX_ITEMS: Int = 12
/** Most decorations on the stage at once. */
const val MAX_DECOR: Int = 2
/** Most toys on the stage at once. */
const val MAX_STAGE_TOYS: Int = 3
/** A toy breaks after this many game days on the stage (random in the range), or TOY_LIFE_MS, whichever is first. */
val TOY_LIFE_DAYS: IntRange = 5..15
const val TOY_LIFE_MS: Long = 2L * 24 * 60 * 60 * 1000
/** A decoration breaks after this many game days on the stage, or 1–2 real weeks, whichever is first. */
val DECOR_LIFE_DAYS: IntRange = 50..80
val DECOR_LIFE_MS: LongRange = (7L * 24 * 60 * 60 * 1000)..(14L * 24 * 60 * 60 * 1000)
/** Chance each tick that an awake pet plays with a toy on the stage. */
const val STAGE_TOY_PLAY_CHANCE: Double = 1.0 / 200
/** Happiness from playing with a toy on the stage. */
const val STAGE_TOY_PLAY_HAPPINESS: Int = 5
/** Hunger from eating a food item. */
const val ITEM_FOOD_HUNGER: Int = 15
/** Happiness from playing with a toy item. */
const val ITEM_TOY_HAPPINESS: Int = 10
/** Happiness from placing a decoration. */
const val ITEM_DECOR_HAPPINESS: Int = 5
/** Friendship from giving the visiting friend an item, by kind. */
val FRIENDSHIP_PER_GIFT_KIND: Map<String, Int> = mapOf("food" to 12, "toy" to FRIENDSHIP_PER_GIVEN_GIFT, "decor" to 20, "care" to 12)
/** Every this-many minigame wins finds an item. */
const val MINIGAME_WINS_PER_ITEM: Int = 4
/** Chance a gift call brings back a random toy from ITEM_CATALOG. */
const val GIFT_TOY_CHANCE: Double = 0.05
/** Chance a gift call brings back a random decoration from ITEM_CATALOG. */
const val GIFT_DECOR_CHANCE: Double = 0.01

/**
 * Roll what a gift call brings back: one roll, a decoration under
 * GIFT_DECOR_CHANCE, a toy in the next GIFT_TOY_CHANCE, otherwise nothing.
 * Mirrors rollGiftItem in packages/core/src/gameEngine.ts.
 */
fun rollGiftItem(rand: () -> Double = { Random.nextDouble() }): String? {
    val r = rand()
    val kind = when {
        r < GIFT_DECOR_CHANCE -> "decor"
        r < GIFT_DECOR_CHANCE + GIFT_TOY_CHANCE -> "toy"
        else -> return null
    }
    val pool = ITEM_CATALOG.filter { it.kind == kind }
    return pool[min(pool.size - 1, floor(rand() * pool.size).toInt())].id
}

data class ShopEntry(val id: String, val kind: String, val emoji: String, val name: String, val price: Int)

private val SHOP_CONSUMABLES = listOf(
    ShopEntry("treat_snack", "food", "🍬", "treat snack", 15),
    ShopEntry("gourmet_meal", "food", "🍱", "gourmet meal", 30),
    ShopEntry("vitamin", "care", "💊", "vitamin", 25),
    ShopEntry("quick_cure", "care", "🩹", "quick cure", 60),
    ShopEntry("energy_drink", "care", "🧃", "energy drink", 35),
)
internal val SHOP_DURABLE_PRICES = mapOf(
    "ball" to 50, "yarn" to 60, "kite" to 70, "teddy" to 80,
    "plant" to 100, "flower" to 125, "lantern" to 150, "star" to 200,
)

internal val SHOP_HATS = listOf(
    ShopEntry("cap", "hat", "🧢", "baseball cap", 250),
    ShopEntry("beanie", "hat", "🧶", "beanie", 300),
    ShopEntry("bow", "hat", "🎀", "bow", 350),
    ShopEntry("party_hat", "hat", "🎉", "party hat", 450),
    ShopEntry("crown", "hat", "👑", "crown", 600),
)

// Medicine isn't sold; old bags keep theirs
val SHOP_CATALOG = SHOP_CONSUMABLES.filter { it.id != "quick_cure" } + ITEM_CATALOG.mapNotNull { item ->
    SHOP_DURABLE_PRICES[item.id]?.let { ShopEntry(item.id, item.kind, item.emoji, item.name, it) }
} + SHOP_HATS

/** Shop items that quietly lift the care score (not shown to the player). */
val SHOP_CARE_BOOST_ITEMS = listOf("vitamin", "treat_snack", "gourmet_meal")
/** The care score counts each boost as this many ticks at full hunger, happiness and health. */
const val SHOP_CARE_BOOST_TICKS = 30

internal fun withCareBoost(state: PetState): PetState {
    val full = 100L * SHOP_CARE_BOOST_TICKS
    return state.copy(
        careScoreHungerSum = state.careScoreHungerSum + full,
        careScoreHappinessSum = state.careScoreHappinessSum + full,
        careScoreHealthSum = state.careScoreHealthSum + full,
        careScoreTicks = state.careScoreTicks + SHOP_CARE_BOOST_TICKS,
    )
}

/** The item with this id, or null. */
fun itemById(id: String): ItemDef? = ITEM_CATALOG.firstOrNull { it.id == id }
    ?: SHOP_CONSUMABLES.firstOrNull { it.id == id }?.let { ItemDef(it.id, it.kind, it.emoji, it.name) }

/** True for items that go on the stage instead of being used up. */
fun isStageItem(item: ItemDef?): Boolean = item?.kind == "toy" || item?.kind == "decor"

/** A random item id. */
fun randomItemId(rand: () -> Double = { Random.nextDouble() }): String =
    ITEM_CATALOG[min(ITEM_CATALOG.size - 1, floor(rand() * ITEM_CATALOG.size).toInt())].id

/** [items] with [id] added, unless the bag is full. */
internal fun withItem(items: List<String>, id: String): List<String> =
    if (items.size < MAX_ITEMS) items + id else items

/** [items] with one [id] taken out. */
internal fun withoutItem(items: List<String>, id: String): List<String> {
    val i = items.indexOf(id)
    return if (i < 0) items else items.take(i) + items.drop(i + 1)
}

/** The item a minigame win finds, when [wins] is a multiple of MINIGAME_WINS_PER_ITEM; null otherwise. */
internal fun minigameItemFor(wins: Int): String? =
    if (wins == 0 || wins % MINIGAME_WINS_PER_ITEM != 0) null
    else ITEM_CATALOG[(wins / MINIGAME_WINS_PER_ITEM - 1) % ITEM_CATALOG.size].id

/** The item an achievement finds: the same one every time for that achievement. */
internal fun achievementItemFor(achievementIndex: Int): String = ITEM_CATALOG[achievementIndex % ITEM_CATALOG.size].id
