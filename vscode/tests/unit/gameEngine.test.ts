/**
 * gameEngine.test.ts
 *
 * Unit tests for src/gameEngine.ts — mirrors the coverage of the 94 Python
 * tests in the retired tests/unit_tests/ and tests/integration_tests/.
 *
 * Uses the built-in Node.js test runner (node:test + node:assert), available
 * since Node 18.  No additional npm packages are required.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createPet,
  awardXp,
  minigameWinCoins,
  tickStageItems,
  MAX_STAGE_TOYS,
  MAX_DECOR,
  TOY_LIFE_MS,
  TOY_LIFE_DAYS,
  DECOR_LIFE_DAYS,
  DECOR_LIFE_MS,
  STAGE_TOY_PLAY_HAPPINESS,
  pickDailyChallenges,
  DAILY_CHALLENGES,
  levelProgress,
  buyItem,
  wearHat,
  localDayKey,
  randomSpriteType,
  tick,
  feedMeal,
  startSnack,
  consumeSnack,
  play,
  pat,
  applyTokenCostView,
  applyMinigameResult,
  sleep,
  wake,
  clean,
  giveMedicine,
  scold,
  praise,
  applyCodeActivity,
  applyCommitActivity,
  COMMIT_ACTIVITY_THROTTLE_SECONDS,
  pause,
  resume,
  promoteToSenior,
  rollOldAgeDeath,
  rollOldAgeSickness,
  applyOfflineDecay,
  moodFromStats,
  tierFromCareScore,
  characterForStage,
  computeCareScore,
  oldAgeCareScore,
  careTierLabel,
  happinessDeltaForMinigame,
  serialiseState,
  deserialiseState,
  markDeathless,
  resetFloorSnacks,
  TICK_INTERVAL_SECONDS,
  CODE_ACTIVITY_THROTTLE_SECONDS,
  EGG_DURATION_TICKS,
  BABY_DURATION_TICKS,
  CHILD_DURATION_TICKS,
  TEEN_DURATION_TICKS,
  ADULT_DURATION_TICKS,
  SENIOR_NATURAL_DEATH_AGE_DAYS,
  OLD_AGE_DEATH_BASE_CHANCE_PER_DAY,
  OLD_AGE_DEATH_RISK_MULTIPLIER,
  OLD_AGE_DEATH_PEAK_AGE_DAYS,
  OLD_AGE_DEATH_PEAK_BEST_CARE_CHANCE,
  OLD_AGE_DEATH_PEAK_WORST_CARE_CHANCE,
  OLD_AGE_SICK_CHANCE_MULTIPLIER,
  OLD_AGE_SICK_DAY_DEATH_MULTIPLIER,
  computeOldAgeDeathChance,
  CARE_MISTAKE_OLD_AGE_SATURATE,
  MAX_FLOOR_SNACKS,
  STU_MAX_FLOOR_SNACKS,
  SNACK_MAX_PER_CYCLE,
  VALID_PET_TYPES,
  STAGE_ORDER,
  DEFAULT_GAME_CONFIG,
  evolutionBlocked,
  ATTENTION_ANSWER_COOLDOWN_TICKS,
  ATTENTION_EXPIRY_COOLDOWN_TICKS,
  ATTENTION_CALL_EXPIRY_TICKS,
  ATTENTION_CALL_RESPONSE_TICKS,
  BREAK_CALL_INTERVAL_TICKS,
  BREAK_NAP_TICKS,
  GIFT_PRAISE_HAPPINESS_BOOST,
  PetState,
  GameConfig,
  AttentionCallType,
  minigameStatsKey,
  projectOffline,
  useItem,
  SHOP_CATALOG,
  ITEM_CATALOG,
  renamePet,
  PET_NAME_MAX_LENGTH,
} from "../../src/gameEngine";

/** Config with attention calls off, so random calls don't perturb deterministic tick tests. */
const NO_CALLS: GameConfig = { ...DEFAULT_GAME_CONFIG, attentionCallsEnabled: false };

describe("integration — Scoop Coins", () => {
  it("sells vitamins but no medicine, and vitamins, treats and gourmet meals quietly lift the care score", () => {
    assert.ok(!SHOP_CATALOG.some((e) => e.id === "quick_cure"));
    assert.ok(SHOP_CATALOG.some((e) => e.id === "vitamin"));
    for (const id of ["vitamin", "treat_snack", "gourmet_meal"]) {
      const pet = makePet({ items: [id], careScoreTicks: 10, careScoreHungerSum: 0, careScoreHappinessSum: 0, careScoreHealthSum: 0 });
      const used = useItem(pet, id);
      assert.equal(used.careScoreTicks, 40, id);
      assert.equal(used.careScoreHealthSum, 3000, id);
    }
    const ball = makePet({ items: ["energy_drink"], careScoreTicks: 10 });
    assert.equal(useItem(ball, "energy_drink").careScoreTicks, 10);
  });
  it("caps coding coins independently of XP and keeps the cap across save and next pet", () => {
    const now = new Date(2026, 11, 17, 12).getTime();
    let pet = makePet();
    for (let reward = 0; reward < 25; reward++) {
      pet = awardXp(pet, "code", now);
    }
    assert.equal(pet.trainer.coinsToday.code, 20);
    assert.ok(pet.trainer.xpThisHour.code < pet.trainer.coinsToday.code);
    const restored = deserialiseState(serialiseState(pet));
    assert.deepEqual(restored.trainer, pet.trainer);
    const next = createPet("Nova", "codeling", undefined, restored.trainer);
    assert.equal(awardXp(next, "code", now).trainer.coinsToday.code, 20);
    const tomorrow = new Date(2026, 11, 18, 12).getTime();
    assert.equal(awardXp(next, "code", tomorrow).trainer.coinsToday.code, 1);
  });

  it("rewards completed games and answered calls, but not a refused boss result", () => {
    const pet = makePet({ activeAttentionCall: "play" });
    const played = play(pet);
    const win = applyMinigameResult(played, "left_right", "win");
    const loss = applyMinigameResult(played, "left_right", "lose");
    assert.equal(win.trainer.coinsToday.call, 5);
    assert.equal(win.trainer.coinsToday.minigame, 5);
    assert.equal(loss.trainer.coinsToday.minigame_loss, 1);
    assert.equal(loss.petXp, played.petXp);
    assert.equal(applyMinigameResult(played, "boss_battle", "lose").trainer.scoopCoins, played.trainer.scoopCoins);
  });

  it("pays 3, 5 and 7 coins for coin flip, left/right and higher/lower wins, sharing one daily cap", () => {
    const pet = makePet();
    const coins = (game: string) => applyMinigameResult(pet, game, "win").trainer.coinsToday.minigame;
    assert.equal(minigameWinCoins("coin_flip"), 3);
    assert.equal(minigameWinCoins("fetch"), 3);
    assert.equal(minigameWinCoins("left_right"), 5);
    assert.equal(minigameWinCoins("tug_of_war"), 5);
    assert.equal(minigameWinCoins("higher_lower"), 7);
    assert.equal(coins("coin_flip"), 3);
    assert.equal(coins("left_right"), 5);
    assert.equal(coins("higher_lower"), 7);
    assert.equal(applyMinigameResult(pet, "coin_flip", "lose").trainer.coinsToday.minigame_loss, 1);
    let capped = pet;
    for (let i = 0; i < 10; i++) { capped = applyMinigameResult(capped, "higher_lower", "win"); }
    assert.equal(capped.trainer.coinsToday.minigame, 30);
  });

  it("pays nothing for Pat, even when it answers a call", () => {
    const pet = makePet({ activeAttentionCall: "pat", energy: 100 });
    const patted = pat(pet);
    assert.ok(patted.events.includes("attention_call_answered_pat"));
    assert.equal(patted.trainer.scoopCoins, pet.trainer.scoopCoins);
  });

  it("pays nothing for answering the exhaustion call, but still for other calls", () => {
    const tired = makePet({ activeAttentionCall: "low_energy", energy: 10 });
    const slept = sleep(tired);
    assert.ok(slept.events.includes("attention_call_answered_low_energy"));
    assert.equal(slept.trainer.coinsToday.call ?? 0, 0);
    const played = play(makePet({ activeAttentionCall: "play" }));
    assert.equal(played.trainer.coinsToday.call, 5);
  });

  it("always includes a save (code activity) or commit objective in the day's challenges", () => {
    for (let d = 1; d <= 60; d++) {
      const day = localDayKey(new Date(2026, 0, d, 12).getTime());
      const picks = pickDailyChallenges(day, { name: `Pet${d}`, spawnedAt: d * 1000 });
      const coding = picks.some((id) => DAILY_CHALLENGES.find((c) => c.id === id)!.reqs
        .some(([counter]) => counter === "codeActivity" || counter === "commits"));
      assert.ok(coding, `${day}: ${picks.join(", ")}`);
    }
  });

  it("pays 5 coins per trainer level and 20 more on every fifth level", () => {
    let threshold = 0;
    while (levelProgress(threshold).level < 5) { threshold++; }
    const pet = makePet();
    const start = { ...pet, trainer: { ...pet.trainer, xp: threshold - 1, level: 4 } };
    const next = awardXp(start, "commit");
    assert.ok(next.events.includes("trainer_level_up"));
    const achievements = next.events.filter((e) => e.startsWith("achievement_unlocked_")).length;
    const dailies = next.events.filter((e) => e.startsWith("daily_challenge_done_")).length;
    const allDailies = next.events.includes("daily_challenges_all_done") ? 15 : 0;
    assert.equal(next.trainer.scoopCoins - pet.trainer.scoopCoins,
      5 + 5 + 20 + 25 * achievements + 10 * dailies + allDailies);
  });

  it("starts migrated wallets at zero without taking earned XP", () => {
    const now = Date.now();
    const raw = { ...serialiseState(makePet()), schemaVersion: 2, trainer: { xp: 30, xpDay: localDayKey(now) } };
    const restored = deserialiseState(raw);
    assert.equal(restored.schemaVersion, 3);
    assert.equal(restored.trainer.xp, 30);
    assert.equal(restored.trainer.scoopCoins, 0);
  });
});

describe("integration — Codotchi Shop", () => {
  it("buys, equips, saves and removes a hat without consuming it", () => {
    const pet = makePet();
    assert.equal(wearHat(pet, "cap").events[0], "hat_unavailable");
    const funded = { ...pet, trainer: { ...pet.trainer, scoopCoins: 250 } };
    const bought = buyItem(funded, "cap");
    assert.equal(bought.trainer.scoopCoins, 0);
    assert.deepEqual(bought.items, []);
    const dressed = wearHat(bought, "cap");
    const restored = deserialiseState(serialiseState(dressed));
    assert.equal(restored.trainer.wornHat, "cap");
    assert.equal(wearHat({ ...restored, stage: "egg" }, "cap").events[0], "hat_unavailable");
    const removed = useItem(restored, "cap");
    assert.equal(removed.trainer.wornHat, undefined);
    assert.deepEqual(removed.trainer.shopOwned, ["cap"]);
  });

  it("buys a meal, keeps it in a save and consumes it only once", () => {
    const pet = makePet({ hunger: 90 });
    const funded = { ...pet, trainer: { ...pet.trainer, scoopCoins: 30 } };
    const bought = buyItem(funded, "gourmet_meal");
    assert.equal(bought.trainer.scoopCoins, 0);
    const restored = deserialiseState(serialiseState(bought));
    const fed = useItem(restored, "gourmet_meal");
    assert.equal(fed.hunger, 100);
    assert.deepEqual(fed.items, []);
    assert.deepEqual(useItem(fed, "gourmet_meal").events, ["item_refused"]);
    assert.deepEqual(buyItem(fed, "gourmet_meal").events, ["shop_insufficient_coins"]);
  });

  it("keeps paid toys across pets, refuses duplicate purchases and puts them on the stage", () => {
    const pet = makePet();
    const bought = buyItem({ ...pet, trainer: { ...pet.trainer, scoopCoins: 100 } }, "ball");
    assert.equal(bought.trainer.scoopCoins, 50);
    assert.equal(buyItem(bought, "ball").trainer.scoopCoins, 50);
    const replacement = makePet({ trainer: deserialiseState(serialiseState(bought)).trainer });
    const placed = useItem(replacement, "ball");
    assert.deepEqual(placed.events, ["item_placed_ball"]);
    assert.deepEqual(placed.trainer.placedItems, ["ball"]);
    const removed = useItem(placed, "ball");
    assert.deepEqual(removed.events, ["item_removed_ball"]);
    assert.deepEqual(removed.trainer.placedItems, []);
    assert.deepEqual(removed.trainer.shopOwned, ["ball"]);
    assert.deepEqual(removed.trainer.itemWear, placed.trainer.itemWear, "wear is kept while off the stage");
  });

  it("holds at most 3 toys and 2 decorations on the stage", () => {
    const pet = makePet();
    let s: PetState = { ...pet, trainer: { ...pet.trainer,
      shopOwned: ["ball", "yarn", "kite", "teddy", "plant", "flower", "lantern"] } };
    for (const id of ["ball", "yarn", "kite", "plant", "flower"]) { s = useItem(s, id, 0, () => 0); }
    assert.deepEqual(s.trainer.placedItems, ["ball", "yarn", "kite", "plant", "flower"]);
    assert.deepEqual(useItem(s, "teddy").events, ["stage_full_toy"]);
    assert.deepEqual(useItem(s, "lantern").events, ["stage_full_decor"]);
    assert.equal(MAX_STAGE_TOYS, 3);
    assert.equal(MAX_DECOR, 2);
  });

  it("breaks a toy after its game days or 2 real days, and the shop replaces it", () => {
    const pet = makePet();
    const owned: PetState = { ...pet, trainer: { ...pet.trainer, shopOwned: ["ball"], scoopCoins: 50 } };
    const placed = useItem(owned, "ball", 1000, () => 0);
    assert.deepEqual(placed.trainer.itemWear!.ball, { breakAt: 1000 + TOY_LIFE_MS, daysLeft: TOY_LIFE_DAYS[0] });
    const later = tickStageItems(placed, { ...placed, ageDays: placed.ageDays + 2 }, 2000, () => 1);
    assert.equal(later.trainer.itemWear!.ball.daysLeft, TOY_LIFE_DAYS[0] - 2);
    const broken = tickStageItems(placed, placed, 1000 + TOY_LIFE_MS, () => 1);
    assert.ok(broken.events.includes("item_broke_ball"));
    assert.deepEqual(broken.trainer.placedItems, []);
    assert.deepEqual(broken.trainer.shopOwned, []);
    assert.deepEqual(broken.trainer.brokenItems, ["ball"]);
    const byDays = tickStageItems(placed, { ...placed, ageDays: placed.ageDays + TOY_LIFE_DAYS[0] }, 2000, () => 1);
    assert.ok(byDays.events.includes("item_broke_ball"));
    const replaced = buyItem(broken, "ball");
    assert.deepEqual(replaced.events, ["shop_replaced_ball"]);
    assert.deepEqual(replaced.trainer.brokenItems, []);
    assert.deepEqual(replaced.trainer.shopOwned, ["ball"]);
    assert.equal(replaced.trainer.itemWear!.ball, undefined, "the new one starts with fresh wear");
  });

  it("gives a decoration 50–80 game days or 1–2 real weeks", () => {
    const pet = makePet();
    const owned: PetState = { ...pet, trainer: { ...pet.trainer, shopOwned: ["plant"] } };
    const low = useItem(owned, "plant", 0, () => 0).trainer.itemWear!.plant;
    const high = useItem(owned, "plant", 0, () => 0.999).trainer.itemWear!.plant;
    assert.equal(low.daysLeft, DECOR_LIFE_DAYS[0]);
    assert.equal(high.daysLeft, DECOR_LIFE_DAYS[1]);
    assert.equal(low.breakAt, DECOR_LIFE_MS[0]);
    assert.ok(high.breakAt < DECOR_LIFE_MS[1] && high.breakAt > DECOR_LIFE_MS[0]);
  });

  it("lets an awake pet play with a toy on the stage now and then", () => {
    const pet = makePet({ happiness: 50 });
    const placed = useItem({ ...pet, trainer: { ...pet.trainer, shopOwned: ["yarn"] } }, "yarn", 0, () => 0);
    const played = tickStageItems(placed, placed, 1, () => 0);
    assert.ok(played.events.includes("toy_played_yarn"));
    assert.equal(played.happiness, 50 + STAGE_TOY_PLAY_HAPPINESS);
    assert.equal(tickStageItems(placed, placed, 1, () => 0.5).events.length, placed.events.length);
    const asleep = { ...placed, sleeping: true };
    assert.ok(!tickStageItems(asleep, asleep, 1, () => 0).events.includes("toy_played_yarn"));
  });

  it("turns a found toy into an owned one on the stage, replacing a broken one", () => {
    const pet = makePet({ items: ["kite"] });
    const s: PetState = { ...pet, trainer: { ...pet.trainer, brokenItems: ["kite"] } };
    const used = useItem(s, "kite", 0, () => 0);
    assert.deepEqual(used.events, ["item_placed_kite"]);
    assert.deepEqual(used.items, []);
    assert.deepEqual(used.trainer.shopOwned, ["kite"]);
    assert.deepEqual(used.trainer.brokenItems, []);
  });

  it("moves old floor decorations onto the trainer's stage when a save loads", () => {
    const raw = serialiseState(makePet()) as Record<string, unknown>;
    raw.decor = ["plant", "flower", "lantern"];
    const loaded = deserialiseState(raw);
    assert.deepEqual(loaded.decor, []);
    assert.deepEqual(loaded.trainer.shopOwned, ["plant", "flower", "lantern"]);
    assert.deepEqual(loaded.trainer.placedItems, ["plant", "flower"]);
    const again = deserialiseState(serialiseState(loaded) as Record<string, unknown>);
    assert.deepEqual(again.trainer.placedItems, ["plant", "flower"]);
  });
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * A default codeling pet for tests: already hatched (an egg can't be fed and
 * its needs stay full), with hunger and happiness at 50 so tests see decay
 * and gains. Pass `stage: "egg"` for egg behaviour.
 */
function makePet(overrides: Partial<PetState> = {}): PetState {
  return hatchedPet("Pixel", "codeling", overrides);
}

/** createPet, hatched into a baby with hunger and happiness at 50. */
function hatchedPet(name: string, petType: string, overrides: Partial<PetState> = {}): PetState {
  return { ...createPet(name, petType), stage: "baby", hunger: 50, happiness: 50, ...overrides };
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

describe("constants", () => {
  it("TICK_INTERVAL_SECONDS is 3", () => {
    assert.equal(TICK_INTERVAL_SECONDS, 3);
  });

  it("CODE_ACTIVITY_THROTTLE_SECONDS is 10", () => {
    assert.equal(CODE_ACTIVITY_THROTTLE_SECONDS, 10);
  });

  it("VALID_PET_TYPES contains the four types", () => {
    assert.deepEqual([...VALID_PET_TYPES].sort(), [
      "bytebug",
      "codeling",
      "pixelpup",
      "shellscript",
    ]);
  });

  it("STAGE_ORDER has six stages in order", () => {
    assert.deepEqual([...STAGE_ORDER], [
      "egg", "baby", "child", "teen", "adult", "senior",
    ]);
  });

  it("randomSpriteType returns a value from the ROTATION_ANIMALS pool", () => {
    const ROTATION_ANIMALS = [
      "cat", "dog", "snake", "sheep", "classic",
      "rooster", "tiger", "kangaroo", "dragon",
    ];
    // Run enough iterations to cover all 9 slots
    const originalRandom = Math.random;
    try {
      for (let i = 0; i < ROTATION_ANIMALS.length; i++) {
        // Simulate Math.random() returning a value that selects index i
        Math.random = () => i / ROTATION_ANIMALS.length;
        const result = randomSpriteType();
        assert.ok(
          ROTATION_ANIMALS.includes(result),
          `Expected "${result}" to be in ROTATION_ANIMALS`,
        );
      }
    } finally {
      Math.random = originalRandom;
    }
  });

  it("randomSpriteType includes kangaroo, dragon, cat, classic, and rotation-zodiac animals", () => {
    const ROTATION_ANIMALS = [
      "cat", "dog", "snake", "sheep", "classic",
      "rooster", "tiger", "kangaroo", "dragon",
    ];
    const originalRandom = Math.random;
    try {
      // Force last index → dragon
      Math.random = () => 0.99;
      assert.equal(randomSpriteType(), "dragon");
      // Force first index → cat
      Math.random = () => 0;
      assert.equal(randomSpriteType(), "cat");
      // Confirm zodiac-only animals are never returned
      for (let i = 0; i < ROTATION_ANIMALS.length; i++) {
        Math.random = () => i / ROTATION_ANIMALS.length;
        assert.notEqual(randomSpriteType(), "rat");
        assert.notEqual(randomSpriteType(), "ox");
        assert.notEqual(randomSpriteType(), "rabbit");
        assert.notEqual(randomSpriteType(), "horse");
        assert.notEqual(randomSpriteType(), "monkey");
        assert.notEqual(randomSpriteType(), "pig");
      }
    } finally {
      Math.random = originalRandom;
    }
  });

  it("stage durations are positive integers", () => {
    assert.ok(EGG_DURATION_TICKS > 0);
    assert.ok(BABY_DURATION_TICKS > 0);
    assert.ok(CHILD_DURATION_TICKS > 0);
    assert.ok(TEEN_DURATION_TICKS > 0);
  });
});

// ---------------------------------------------------------------------------
// createPet
// ---------------------------------------------------------------------------

describe("createPet", () => {
  it("creates a pet with the given name and type", () => {
    const pet = createPet("Noodle", "bytebug");
    assert.equal(pet.name, "Noodle");
    assert.equal(pet.petType, "bytebug");
  });

  it("starts at stage egg", () => {
    const pet = createPet("X", "codeling");
    assert.equal(pet.stage, "egg");
  });

  it("starts alive, as an egg whose needs are full", () => {
    const pet = createPet("X", "codeling");
    assert.equal(pet.alive, true);
    assert.equal(pet.sick, false);
    assert.equal(pet.sleeping, false);
    assert.equal(pet.hunger, 100);
    assert.equal(pet.happiness, 100);
    assert.equal(pet.energy, 100);
  });

  it("shellscript gets base health of 120", () => {
    const pet = createPet("Shell", "shellscript");
    assert.equal(pet.health, 120);
  });

  it("codeling gets base health of 100", () => {
    const pet = createPet("Code", "codeling");
    assert.equal(pet.health, 100);
  });

  it("has mood and sprite derived fields", () => {
    const pet = createPet("X", "codeling");
    assert.ok(typeof pet.mood === "string" && pet.mood.length > 0);
    assert.ok(typeof pet.sprite === "string" && pet.sprite.length > 0);
  });

  it("care score defaults to 0.5 with no ticks accumulated", () => {
    const pet = createPet("X", "codeling");
    assert.equal(pet.careScore, 0.5);
  });
});

describe("egg rules (no feeding; needs stay full until it hatches)", () => {
  const egg = (o: Partial<PetState> = {}): PetState => ({ ...createPet("Eggy", "codeling"), ...o });

  it("refuses meals, snacks and food items, without using an allowance", () => {
    const meal = feedMeal(egg());
    assert.deepEqual(meal.events, ["meal_refused_egg"]);
    assert.equal(meal.mealsGivenThisCycle, 0);
    const snack = startSnack(egg());
    assert.deepEqual(snack.events, ["snack_refused_egg"]);
    assert.equal(snack.snacksOnFloor, 0);
    assert.equal(snack.snacksGivenThisCycle, 0);
    const food = ITEM_CATALOG.find((i) => i.kind === "food")!;
    const item = useItem(egg({ items: [food.id] }), food.id);
    assert.deepEqual(item.events, ["meal_refused_egg"]);
    assert.deepEqual(item.items, [food.id]);
  });

  it("keeps hunger, happiness and energy at 100 through ticks, idle and offline time", () => {
    let pet = egg({ hunger: 40, happiness: 30, energy: 20 });
    pet = tick(pet);
    assert.deepEqual([pet.hunger, pet.happiness, pet.energy], [100, 100, 100]);
    assert.equal(pet.mood, moodFromStats(100, 100, pet.health, pet.sleeping));
    for (let i = 0; i < 8; i++) { pet = tick(pet, i % 2 === 0, false); }
    assert.equal(pet.stage, "egg");
    assert.deepEqual([pet.hunger, pet.happiness, pet.energy], [100, 100, 100]);
    const offline = applyOfflineDecay(egg(), 6 * 3600);
    assert.deepEqual([offline.hunger, offline.happiness, offline.energy], [100, 100, 100]);
    const phone = projectOffline(egg(), 6 * 3600);
    assert.deepEqual([phone.hunger, phone.happiness, phone.energy], [100, 100, 100]);
  });

  it("never calls for attention while an egg", () => {
    const realRandom = Math.random;
    Math.random = () => 0;
    try {
      let pet = egg({ ticksSinceLastCraving: 10_000, ticksSinceLastPlayCall: 10_000, ticksSinceLastPatCall: 10_000 });
      for (let i = 0; i < 8; i++) { pet = tick(pet); assert.equal(pet.activeAttentionCall, null); }
    } finally {
      Math.random = realRandom;
    }
  });

  it("starts unnamed; renamePet names it, trims, caps the length and keeps the old name for a blank", () => {
    const egg = createPet("Codotchi", "codeling");
    assert.equal(egg.nameChosen, false);
    const named = renamePet({ ...egg, stage: "baby" }, "  Pixel  ");
    assert.equal(named.name, "Pixel");
    assert.equal(named.nameChosen, true);
    assert.deepEqual(named.events, ["renamed"]);
    assert.equal(renamePet(egg, "A".repeat(30)).name.length, PET_NAME_MAX_LENGTH);
    const blank = renamePet(egg, "   ");
    assert.equal(blank.name, "Codotchi");
    assert.equal(blank.nameChosen, true);
  });

  it("saves nameChosen, and old saves without it count as named", () => {
    const egg = createPet("Codotchi", "codeling");
    assert.equal(deserialiseState(serialiseState(egg)).nameChosen, false);
    const old = serialiseState(egg) as Record<string, unknown>;
    delete old["nameChosen"];
    assert.equal(deserialiseState(old).nameChosen, true);
  });

  it("lets a hatched baby be fed and decay as normal", () => {
    const baby = makePet();
    assert.ok(feedMeal(baby).events.includes("fed_meal"));
    assert.ok(startSnack(baby).events.includes("snack_placed"));
    let later = baby;
    for (let i = 0; i < 20; i++) { later = tick(later, false, false, NO_CALLS); }
    assert.ok(later.hunger < 50);
  });
});

// ---------------------------------------------------------------------------
// moodFromStats
// ---------------------------------------------------------------------------

describe("moodFromStats", () => {
  it("returns sleeping when sleeping is true", () => {
    assert.equal(moodFromStats(50, 50, 100, true), "sleeping");
  });

  it("returns sick when health < 30", () => {
    assert.equal(moodFromStats(50, 50, 29, false), "sick");
  });

  it("returns sad when hunger < 10", () => {
    assert.equal(moodFromStats(5, 50, 100, false), "sad");
  });

  it("returns sad when happiness < 10", () => {
    assert.equal(moodFromStats(50, 5, 100, false), "sad");
  });

  it("returns happy when happiness >= 70 and hunger >= 50", () => {
    assert.equal(moodFromStats(50, 70, 100, false), "happy");
  });

  it("returns neutral otherwise", () => {
    assert.equal(moodFromStats(50, 50, 100, false), "neutral");
  });

  it("sleeping takes priority over sick", () => {
    assert.equal(moodFromStats(50, 50, 10, true), "sleeping");
  });
});

// ---------------------------------------------------------------------------
// tierFromCareScore
// ---------------------------------------------------------------------------

describe("tierFromCareScore", () => {
  it("returns best for score >= 0.80", () => {
    assert.equal(tierFromCareScore(0.80), "best");
    assert.equal(tierFromCareScore(1.0), "best");
  });

  it("returns mid for score >= 0.55 and < 0.80", () => {
    assert.equal(tierFromCareScore(0.55), "mid");
    assert.equal(tierFromCareScore(0.79), "mid");
  });

  it("returns low for score < 0.55", () => {
    assert.equal(tierFromCareScore(0.54), "low");
    assert.equal(tierFromCareScore(0.0), "low");
  });
});

// ---------------------------------------------------------------------------
// careTierLabel
// ---------------------------------------------------------------------------

describe("careTierLabel", () => {
  it("returns Excellent for best tier", () => {
    assert.equal(careTierLabel(0.9), "Excellent");
  });

  it("returns Good for mid tier", () => {
    assert.equal(careTierLabel(0.6), "Good");
  });

  it("returns Poor for low tier", () => {
    assert.equal(careTierLabel(0.3), "Poor");
  });
});

// ---------------------------------------------------------------------------
// characterForStage
// ---------------------------------------------------------------------------

describe("characterForStage", () => {
  it("resolves a character name for codeling baby best tier", () => {
    assert.equal(characterForStage("codeling", "baby", 0.9), "codeling_baby_a");
  });

  it("resolves mid tier correctly", () => {
    assert.equal(characterForStage("codeling", "baby", 0.6), "codeling_baby_b");
  });

  it("resolves low tier correctly", () => {
    assert.equal(characterForStage("codeling", "baby", 0.3), "codeling_baby_c");
  });

  it("works for all four pet types at adult stage", () => {
    for (const petType of VALID_PET_TYPES) {
      const char = characterForStage(petType, "adult", 0.9);
      assert.ok(char.startsWith(petType), `${petType} adult best char should start with type`);
    }
  });
});

// ---------------------------------------------------------------------------
// tick — stat decay
// ---------------------------------------------------------------------------

describe("tick — stat decay", () => {
  it("decrements hunger by 1 per tick while awake", () => {
    // ticksAlive starts at 5 → becomes 6 → 6 % DECAY_TICK_INTERVAL(6) === 0 → decay fires
    const pet = makePet({ hunger: 50, ticksAlive: 5 });
    const next = tick(pet);
    assert.equal(next.hunger, 49);
  });

  it("decrements happiness by 1 per tick while awake", () => {
    // weight=40 keeps the pet in the neutral weight range (17–66) so no happiness debuff fires
    // ticksAlive starts at 5 → becomes 6 → decay fires
    const pet = makePet({ happiness: 50, weight: 40, ticksAlive: 5 });
    const next = tick(pet);
    assert.equal(next.happiness, 49);
  });

  it("does not decay hunger or happiness on most sleeping ticks (not a 5th-tick)", () => {
    // ticksAlive starts at 0 → becomes 1 after tick → 1 % 5 ≠ 0 → no sleep decay
    const pet = makePet({ hunger: 50, happiness: 50, sleeping: true });
    const next = tick(pet);
    assert.equal(next.hunger, 50);
    assert.equal(next.happiness, 50);
  });

  it("decays hunger and happiness by 1 on every 5th sleeping tick", () => {
    // ticksAlive starts at 4 → becomes 5 → 5 % 5 === 0 → sleep decay fires
    const pet = makePet({ hunger: 50, happiness: 50, sleeping: true, ticksAlive: 4, energy: 50 });
    const next = tick(pet);
    assert.equal(next.hunger, 49);
    assert.equal(next.happiness, 49);
  });

  it("regenerates energy while sleeping", () => {
    const pet = makePet({ energy: 50, sleeping: true });
    const next = tick(pet);
    assert.ok(next.energy > 50, "energy should increase while sleeping");
  });

  it("does not go below 0 when hunger is already 0", () => {
    const pet = makePet({ hunger: 0 });
    const next = tick(pet);
    assert.equal(next.hunger, 0);
  });

  it("increments ticksAlive on each tick", () => {
    const pet = makePet({ ticksAlive: 0 });
    const next = tick(pet);
    assert.equal(next.ticksAlive, 1);
  });

  it("returns state unchanged when pet is dead", () => {
    const pet = makePet({ alive: false });
    const next = tick(pet);
    assert.equal(next, pet);
  });

  it("bytebug decays hunger faster than codeling", () => {
    // bytebug hungerInterval=round(6/1.5)=4, codeling hungerInterval=round(6/1.0)=6.
    // Run 4 ticks: at tick 4 bytebug fires (4%4=0), codeling does not (4%6≠0).
    let codeling = hatchedPet("A", "codeling");
    let bytebug = hatchedPet("B", "bytebug");
    for (let i = 0; i < 4; i++) {
      codeling = tick(codeling);
      bytebug  = tick(bytebug);
    }
    assert.ok(
      bytebug.hunger < codeling.hunger,
      "bytebug hunger should drop more than codeling"
    );
  });

  it("pixelpup decays happiness faster than codeling", () => {
    // pixelpup happinessInterval=round(6/1.5)=4, codeling happinessInterval=round(6/1.0)=6.
    // Run 4 ticks: at tick 4 pixelpup fires (4%4=0), codeling does not (4%6≠0).
    let codeling = hatchedPet("A", "codeling");
    let pixelpup = hatchedPet("B", "pixelpup");
    for (let i = 0; i < 4; i++) {
      codeling = tick(codeling);
      pixelpup = tick(pixelpup);
    }
    assert.ok(
      pixelpup.happiness < codeling.happiness,
      "pixelpup happiness should drop more than codeling"
    );
  });

  it("bytebug accumulates dayTimer faster than codeling per tick", () => {
    // decayThisTick fires when ticksAlive % 3 === 0; createPet starts at ticksAlive=0.
    // After tick 1: ticksAlive=1 → no aging. After tick 3: ticksAlive=3 → aging fires.
    // Run 3 ticks so aging fires once; bytebug ageMultiplier=1.5 advances dayTimer faster.
    let codeling = hatchedPet("A", "codeling");
    let bytebug = hatchedPet("B", "bytebug");
    for (let i = 0; i < 3; i++) {
      codeling = tick(codeling);
      bytebug  = tick(bytebug);
    }
    assert.ok(
      bytebug.dayTimer > codeling.dayTimer,
      "bytebug dayTimer should advance faster (1.5× multiplier)"
    );
  });

  it("shellscript accumulates dayTimer slower than codeling per tick", () => {
    // Same reasoning: run 3 ticks so decayThisTick fires once.
    let codeling = hatchedPet("A", "codeling");
    let shellscript = hatchedPet("B", "shellscript");
    for (let i = 0; i < 3; i++) {
      codeling    = tick(codeling);
      shellscript = tick(shellscript);
    }
    assert.ok(
      shellscript.dayTimer < codeling.dayTimer,
      "shellscript dayTimer should advance slower (0.75× multiplier)"
    );
  });

  it("does not decay energy while idle (throttled like hunger/happiness)", () => {
    // ticksAlive goes from 0 → 1; 1 % (energyInterval * IDLE_DECAY_TICK_DIVISOR = 3*20=60) ≠ 0 → no decay
    const pet = makePet({ energy: 50 });
    const next = tick(pet, true);  // isIdle = true
    assert.equal(next.energy, 50, "energy should not decay on a throttled idle tick");
  });

  it("decays energy on the 120th idle tick (IDLE_DECAY_TICK_DIVISOR=20, energyInterval=6)", () => {
    // ticksAlive starts at 119 → becomes 120 → 120 % 120 === 0 → idle energy decay fires
    const pet = makePet({ energy: 50, ticksAlive: 119 });
    const next = tick(pet, true);
    assert.equal(next.energy, 49, "energy should decay by 1 on the 120th idle tick");
  });
});

// ---------------------------------------------------------------------------
// tick — poop accumulation
// ---------------------------------------------------------------------------

describe("tick — poop accumulation", () => {
  it("accumulates a poop after POOP_TICKS_INTERVAL ticks", () => {
    // POOP_TICKS_INTERVAL = 20 minutes * (60/3) ticks/min = 400 ticks
    let state = makePet({ ticksSinceLastPoop: 399 });
    state = tick(state);
    assert.equal(state.poops, 1);
    assert.ok(state.events.includes("pooped"));
  });

  it("resets ticksSinceLastPoop to 0 after a poop", () => {
    let state = makePet({ ticksSinceLastPoop: 399 });
    state = tick(state);
    assert.equal(state.ticksSinceLastPoop, 0);
  });

  it("does not accumulate poops while sleeping", () => {
    const state = makePet({ sleeping: true, energy: 50, ticksSinceLastPoop: 999 });
    const next = tick(state);
    assert.equal(next.poops, 0);
  });
});

// ---------------------------------------------------------------------------
// tick — sickness from poops
// ---------------------------------------------------------------------------

describe("tick — sickness from dirty environment", () => {
  it("becomes sick only after POOP_SICK_GRACE_TICKS (20) active ticks at MAX_UNCLEANED_POOPS_BEFORE_SICK (5)", () => {
    let state = makePet({ poops: 5, nextPoopIntervalTicks: 99999 });
    for (let i = 0; i < 19; i++) {
      state = tick(state, false, false, NO_CALLS);
      assert.equal(state.sick, false, `should not be sick after ${i + 1} ticks`);
    }
    assert.equal(state.poopOverLimitTicks, 19);
    state = tick(state, false, false, NO_CALLS);
    assert.equal(state.sick, true);
    assert.ok(state.events.includes("became_sick"));
  });

  it("never becomes sick with 4 poops", () => {
    let state = makePet({ poops: 4, nextPoopIntervalTicks: 99999 });
    for (let i = 0; i < 100; i++) state = tick(state, false, false, NO_CALLS);
    assert.equal(state.sick, false);
    assert.equal(state.poopOverLimitTicks, 0);
  });

  it("cleaning within the grace period prevents sickness and resets the counter", () => {
    let state = makePet({ poops: 5, nextPoopIntervalTicks: 99999 });
    for (let i = 0; i < 15; i++) state = tick(state, false, false, NO_CALLS);
    state = clean(state);
    assert.equal(state.poopOverLimitTicks, 0);
    for (let i = 0; i < 30; i++) state = tick(state, false, false, NO_CALLS);
    assert.equal(state.sick, false);
  });

  it("idle ticks freeze the grace counter (no increment, no reset)", () => {
    let state = makePet({ poops: 5, poopOverLimitTicks: 10, nextPoopIntervalTicks: 99999 });
    for (let i = 0; i < 50; i++) state = tick(state, true, false, NO_CALLS);
    assert.equal(state.poopOverLimitTicks, 10);
    for (let i = 0; i < 50; i++) state = tick(state, false, true, NO_CALLS);
    assert.equal(state.poopOverLimitTicks, 10);
    assert.equal(state.sick, false);
  });

  it("poopOverLimitTicks round-trips through serialise/deserialise and defaults to 0", () => {
    const pet = makePet({ poops: 5, poopOverLimitTicks: 7 });
    assert.equal(deserialiseState(serialiseState(pet)).poopOverLimitTicks, 7);
    const legacy = serialiseState(pet) as Record<string, unknown>;
    delete legacy.poopOverLimitTicks;
    assert.equal(deserialiseState(legacy).poopOverLimitTicks, 0);
  });

  it("does not trigger sickness again if already sick", () => {
    let state = makePet({ poops: 5, poopOverLimitTicks: 99, sick: true });
    state = tick(state);
    const becameSickCount = state.events.filter((e) => e === "became_sick").length;
    assert.equal(becameSickCount, 0);
  });
});

// ---------------------------------------------------------------------------
// tick — poop attention call (expiry + idle suppression)
// ---------------------------------------------------------------------------

describe("tick — poop attention call", () => {
  it("an expired poop call below the poop limit is a care mistake, not sickness", () => {
    const pet = makePet({ poops: 2, activeAttentionCall: "poop", attentionCallActiveTicks: 999, careMistakes: 0, nextPoopIntervalTicks: 99999 });
    const next = tick(pet);
    assert.ok(next.events.includes("attention_call_expired_poop"));
    assert.equal(next.sick, false);
    assert.equal(next.careMistakes, 1);
  });

  it("an expired poop call at the poop limit makes the pet sick", () => {
    const pet = makePet({ poops: 5, activeAttentionCall: "poop", attentionCallActiveTicks: 999, nextPoopIntervalTicks: 99999 });
    const next = tick(pet);
    assert.ok(next.events.includes("attention_call_expired_poop"));
    assert.equal(next.sick, true);
  });

  it("no poop call fires while idle or deep idle", () => {
    const originalRandom = Math.random;
    Math.random = () => 0; // any chance-based call would fire
    try {
      const pet = makePet({ poops: 3, ticksWithUncleanedPoop: 500, nextPoopIntervalTicks: 99999 });
      assert.ok(!tick(pet, true, false).events.includes("attention_call_poop"));
      assert.ok(!tick(pet, false, true).events.includes("attention_call_poop"));
      assert.ok(tick(pet).events.includes("attention_call_poop"), "control: fires when active");
    } finally {
      Math.random = originalRandom;
    }
  });
});

// ---------------------------------------------------------------------------
// tick — no health loss while idle (BUG-S02)
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// tick — whim attention calls: play, pat, craving (§2.6)
// ---------------------------------------------------------------------------

/** Run fn with Math.random stubbed to a constant. */
function withRandom<T>(value: number, fn: () => T): T {
  const originalRandom = Math.random;
  Math.random = () => value;
  try { return fn(); } finally { Math.random = originalRandom; }
}

/** A content pet that no need-based call would fire for, with the given calls on cooldown. */
function contentPet(blocked: AttentionCallType[], overrides: Partial<PetState> = {}): PetState {
  const attentionCallCooldowns: Partial<Record<AttentionCallType, number>> = { misbehaviour: 999 };
  for (const t of blocked) attentionCallCooldowns[t] = 999;
  return makePet({
    hunger: 70, happiness: 80, energy: 80, health: 100, nextPoopIntervalTicks: 99999,
    attentionCallCooldowns, ...overrides,
  });
}

describe("tick — whim attention calls (play / pat / craving)", () => {
  it("cooldowns are 5 minutes (100 ticks) after an answer and after an expiry (BUG-S06)", () => {
    assert.equal(ATTENTION_ANSWER_COOLDOWN_TICKS, 100);
    assert.equal(ATTENTION_EXPIRY_COOLDOWN_TICKS, 100);
  });

  it("defaults to the standard 10-minute expiry and the fast (3.0) rate divisor", () => {
    assert.equal(ATTENTION_CALL_EXPIRY_TICKS, 200);
    assert.equal(DEFAULT_GAME_CONFIG.attentionCallRateDivisor, 3.0);
  });

  it("a craving fires at any hunger level and records the food", () => {
    const next = withRandom(0, () => tick(contentPet([])));
    assert.equal(next.activeAttentionCall, "craving");
    assert.equal(next.cravingFood, "snack");
    assert.ok(next.events.includes("attention_call_craving_snack"));
    assert.equal(next.ticksSinceLastCraving, 0);
  });

  it("idle ticks don't advance the call-chance counters", () => {
    const pet = contentPet([], {
      poops: 1, ticksWithUncleanedPoop: 5, ticksSinceLastMisbehaviour: 5, ticksSinceLastGift: 5,
      ticksSinceLastPlayCall: 5, ticksSinceLastPatCall: 5, ticksSinceLastCraving: 5,
    });
    const quiet: GameConfig = { ...DEFAULT_GAME_CONFIG, attentionCallRateDivisor: 1e9 };
    for (const [idle, deep] of [[true, false], [false, true]] as const) {
      const next = tick(pet, idle, deep, quiet);
      for (const k of ["ticksWithUncleanedPoop", "ticksSinceLastMisbehaviour", "ticksSinceLastGift",
                       "ticksSinceLastPlayCall", "ticksSinceLastPatCall", "ticksSinceLastCraving"] as const) {
        assert.equal(next[k], 5, `${k} (idle=${idle} deep=${deep})`);
      }
    }
    const active = tick(pet, false, false, quiet);
    assert.equal(active.ticksSinceLastCraving, 6, "control: counts on active ticks");
    assert.equal(active.ticksWithUncleanedPoop, 6);
  });

  it("misbehaviour and gift calls don't fire while idle", () => {
    const pet = makePet({
      hunger: 70, happiness: 80, energy: 80, health: 100, nextPoopIntervalTicks: 99999,
      attentionCallCooldowns: { craving: 999, play: 999, pat: 999 },
    });
    for (const [idle, deep] of [[true, false], [false, true]] as const) {
      const next = withRandom(0, () => tick(pet, idle, deep));
      assert.equal(next.activeAttentionCall, null, `idle=${idle} deep=${deep} fired ${next.activeAttentionCall}`);
    }
    assert.equal(withRandom(0, () => tick(pet)).activeAttentionCall, "misbehaviour", "control: fires when active");
    const noMisbehaviour = { ...pet, attentionCallCooldowns: { ...pet.attentionCallCooldowns, misbehaviour: 999 } };
    assert.equal(withRandom(0, () => tick(noMisbehaviour)).activeAttentionCall, "gift", "control: gift fires when active");
  });

  it("cravings fire regularly for a well-kept pet on active ticks", () => {
    // Seeded LCG so the run is deterministic; every call is answered straight away.
    let seed = 12345;
    const originalRandom = Math.random;
    Math.random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let cravings = 0;
    try {
      let s = makePet({ nextPoopIntervalTicks: 99999 });
      for (let i = 0; i < 20 * 60 * 2; i++) { // 2 hours active
        s = tick(s);
        if (s.events.some((e) => e.startsWith("attention_call_craving_"))) cravings++;
        const cd = s.activeAttentionCall ? { ...s.attentionCallCooldowns, [s.activeAttentionCall]: 100 } : s.attentionCallCooldowns;
        s = { ...s, activeAttentionCall: null, cravingFood: null, attentionCallCooldowns: cd,
              hunger: 60, happiness: 80, energy: 90, health: 100, poops: 0, sleeping: false };
      }
    } finally {
      Math.random = originalRandom;
    }
    assert.ok(cravings >= 5, `only ${cravings} cravings in 2 active hours`);
  });

  it("a craving asks for a meal after 2+ snacks in a row or when the snack cap is used up", () => {
    const afterSnacks = withRandom(0, () => tick(contentPet([], { consecutiveSnacks: 2 })));
    assert.equal(afterSnacks.cravingFood, "meal");
    assert.ok(afterSnacks.events.includes("attention_call_craving_meal"));
    const capped = withRandom(0, () => tick(contentPet([], { snacksGivenThisCycle: SNACK_MAX_PER_CYCLE })));
    assert.equal(capped.cravingFood, "meal");
  });

  it("no craving when sick, full, or when only a pointless meal is left", () => {
    const blockedOthers: AttentionCallType[] = ["play", "pat", "sick", "gift"];
    for (const overrides of [{ sick: true }, { hunger: 100 }, { hunger: 95, consecutiveSnacks: 2 }] as Partial<PetState>[]) {
      const next = withRandom(0, () => tick(contentPet(blockedOthers, overrides)));
      assert.notEqual(next.activeAttentionCall, "craving", JSON.stringify(overrides));
    }
    // Nearly full but snacks are fine → it asks for a snack rather than a pointless meal
    const nearlyFull = withRandom(0, () => tick(contentPet([], { hunger: 95 })));
    assert.equal(nearlyFull.cravingFood, "snack");
  });

  it("play and pat calls fire when the earlier calls are on cooldown", () => {
    const playNext = withRandom(0, () => tick(contentPet(["craving"])));
    assert.equal(playNext.activeAttentionCall, "play");
    assert.ok(playNext.events.includes("attention_call_play"));
    const patNext = withRandom(0, () => tick(contentPet(["craving", "play"])));
    assert.equal(patNext.activeAttentionCall, "pat");
    assert.ok(patNext.events.includes("attention_call_pat"));
  });

  it("play doesn't fire at low energy or when sick; pat doesn't fire at low energy", () => {
    const lowEnergy = withRandom(0, () => tick(contentPet(["craving", "low_energy"], { energy: 22 })));
    assert.equal(lowEnergy.activeAttentionCall, "pat", "pat needs 20 energy, play needs 25");
    const sickPet = withRandom(0, () => tick(contentPet(["craving", "sick", "critical_health"], { sick: true })));
    assert.equal(sickPet.activeAttentionCall, "pat");
    const drained = withRandom(0, () => tick(contentPet(["craving", "low_energy"], { energy: 10 })));
    assert.ok(drained.activeAttentionCall !== "play" && drained.activeAttentionCall !== "pat");
  });

  it("no whim call fires while sleeping, idle or deep idle", () => {
    for (const [idle, deep, sleeping] of [[true, false, false], [false, true, false], [false, false, true]] as const) {
      const next = withRandom(0, () => tick(contentPet(["gift"], { sleeping, energy: 50 }), idle, deep));
      assert.ok(!["play", "pat", "craving"].includes(next.activeAttentionCall ?? ""),
        `fired ${next.activeAttentionCall} (idle=${idle} deep=${deep} sleeping=${sleeping})`);
    }
  });

  it("need-based calls win over whims", () => {
    const hungry = withRandom(0, () => tick(contentPet([], { hunger: 10 })));
    assert.equal(hungry.activeAttentionCall, "hunger");
  });

  it("cooldowns only count down on active ticks", () => {
    const pet = contentPet([], { attentionCallCooldowns: { play: 10 } });
    let state = pet;
    for (let i = 0; i < 20; i++) state = tick(state, true, false, { ...DEFAULT_GAME_CONFIG, attentionCallRateDivisor: 1e9 });
    assert.equal(state.attentionCallCooldowns.play, 10);
    state = tick(state, false, false, { ...DEFAULT_GAME_CONFIG, attentionCallRateDivisor: 1e9 });
    assert.equal(state.attentionCallCooldowns.play, 9);
  });

  it("play() answers a play call and pat() answers a pat call", () => {
    const played = play(makePet({ energy: 80, activeAttentionCall: "play", careMistakes: 1 }));
    assert.equal(played.activeAttentionCall, null);
    assert.ok(played.events.includes("attention_call_answered_play"));
    assert.equal(played.attentionCallCooldowns.play, 100);
    assert.equal(played.careMistakes, 0.5);
    const patted = pat(makePet({ energy: 80, activeAttentionCall: "pat" }));
    assert.equal(patted.activeAttentionCall, null);
    assert.ok(patted.events.includes("attention_call_answered_pat"));
  });

  it("the answered event survives applyMinigameResult after play()", () => {
    const afterPlay = play(makePet({ energy: 80, activeAttentionCall: "play" }));
    const afterGame = applyMinigameResult(afterPlay, "coin_flip", "win");
    assert.ok(afterGame.events.includes("attention_call_answered_play"), JSON.stringify(afterGame.events));
    assert.ok(afterGame.events.includes("minigame_coin_flip_win"));
    assert.ok(!afterGame.events.includes("played"), "only answered events are carried over");
  });

  it("only the craved food answers a craving", () => {
    const wantsMeal = makePet({ activeAttentionCall: "craving", cravingFood: "meal" });
    const snacked = startSnack(wantsMeal);
    assert.equal(snacked.activeAttentionCall, "craving", "a snack doesn't answer a meal craving");
    const fed = feedMeal(wantsMeal, 0);
    assert.equal(fed.activeAttentionCall, null);
    assert.equal(fed.cravingFood, null);
    assert.ok(fed.events.includes("attention_call_answered_craving"));

    const wantsSnack = makePet({ activeAttentionCall: "craving", cravingFood: "snack" });
    assert.equal(feedMeal(wantsSnack, 0).activeAttentionCall, "craving", "a meal doesn't answer a snack craving");
    const placed = startSnack(wantsSnack);
    assert.equal(placed.activeAttentionCall, null);
    assert.equal(placed.cravingFood, null);
    assert.ok(placed.events.includes("attention_call_answered_craving"));
  });

  for (const type of ["play", "pat", "craving"] as const) {
    it(`an ignored ${type} call costs 10 health and a care mistake after 10 minutes`, () => {
      const cfg: GameConfig = { ...DEFAULT_GAME_CONFIG };
      const pet = makePet({
        activeAttentionCall: type, cravingFood: type === "craving" ? "meal" : null,
        attentionCallActiveTicks: 198, health: 100, careMistakes: 0, nextPoopIntervalTicks: 99999,
      });
      const stillOpen = tick(pet, false, false, cfg);
      assert.equal(stillOpen.activeAttentionCall, type, "tick 199 of 200 — still open");
      const expired = tick(stillOpen, false, false, cfg);
      assert.ok(expired.events.includes(`attention_call_expired_${type}`));
      assert.equal(expired.health, 90);
      assert.equal(expired.careMistakes, 1);
      assert.equal(expired.cravingFood, null);
      assert.equal(expired.attentionCallCooldowns[type], 99, "expiry cooldown set, then counted down once");
    });
  }

  it("new call fields round-trip and default for old saves", () => {
    const pet = makePet({ ticksSinceLastPlayCall: 3, ticksSinceLastPatCall: 4, ticksSinceLastCraving: 5, cravingFood: "snack" });
    const back = deserialiseState(serialiseState(pet));
    assert.equal(back.ticksSinceLastPlayCall, 3);
    assert.equal(back.ticksSinceLastPatCall, 4);
    assert.equal(back.ticksSinceLastCraving, 5);
    assert.equal(back.cravingFood, "snack");
    const legacy = serialiseState(pet) as Record<string, unknown>;
    for (const k of ["ticksSinceLastPlayCall", "ticksSinceLastPatCall", "ticksSinceLastCraving"]) delete legacy[k];
    legacy.cravingFood = "pizza";
    const old = deserialiseState(legacy);
    assert.equal(old.ticksSinceLastPlayCall, 0);
    assert.equal(old.cravingFood, null);
  });
});

describe("tick — no health loss while idle (BUG-S02)", () => {
  const cases: Array<[string, Partial<PetState>]> = [
    ["starving",  { hunger: 0, hungerZeroTicks: 99 }],
    ["unhappy",   { happiness: 0 }],
    ["exhausted", { energy: 0 }],
    ["sick",      { sick: true }],
    ["all at once", { hunger: 0, hungerZeroTicks: 99, happiness: 0, energy: 0, sick: true }],
  ];
  for (const [label, overrides] of cases) {
    for (const [mode, idle, deep] of [["idle", true, false], ["deep idle", false, true]] as const) {
      it(`${label} pet keeps its health over 200 ${mode} ticks`, () => {
        let state = makePet({ ...overrides, health: 80, nextPoopIntervalTicks: 99999 });
        for (let i = 0; i < 200; i++) {
          state = tick(state, idle, deep);
          for (const e of ["starvation_damage", "unhappiness_damage", "exhaustion_damage", "sickness_damage"]) {
            assert.ok(!state.events.includes(e), `unexpected ${e} on tick ${i}`);
          }
        }
        assert.ok(state.health >= 80, `health dropped to ${state.health}`);
        assert.equal(state.alive, true);
      });
    }
  }

  it("a senior crossing a day boundary while idle skips the old-age rolls", () => {
    const originalRandom = Math.random;
    Math.random = () => 0; // guarantees death if the roll happens
    try {
      // ticksAlive 59 → 60, divisible by AGING_TICK_INTERVAL (3) and IDLE_DECAY_TICK_DIVISOR (20),
      // so aging advances even in regular idle and dayTimer crosses into the next whole day.
      const age = SENIOR_NATURAL_DEATH_AGE_DAYS + 10;
      const pet = makePet({ stage: "senior", ticksAlive: 59, ageDays: age, dayTimer: age + 0.99999, wasSickToday: true });
      const idleNext = tick(pet, true, false, NO_CALLS);
      assert.equal(idleNext.ageDays, age + 1, "precondition: day boundary crossed");
      assert.equal(idleNext.alive, true);
      assert.equal(tick(pet, false, false, NO_CALLS).alive, false, "control: active tick rolls old-age death");
    } finally {
      Math.random = originalRandom;
    }
  });
});

// ---------------------------------------------------------------------------
// tick — starvation and health damage
// ---------------------------------------------------------------------------

describe("tick — starvation damage", () => {
  it("starts counting hunger_zero_ticks when hunger reaches 0", () => {
    // ticksAlive:5 → after tick becomes 6 → 6%6=0 → hungerDecayTick fires → hunger 1→0
    const pet = makePet({ hunger: 1, ticksAlive: 5 });
    const next = tick(pet);
    // hunger will be 0 after decay
    assert.equal(next.hunger, 0);
    assert.equal(next.hungerZeroTicks, 1);
  });

  it("deals health damage after 3 consecutive hunger-zero ticks", () => {
    let state = makePet({ hunger: 0, hungerZeroTicks: 2, health: 100 });
    state = tick(state);
    assert.ok(state.health < 100, "health should drop after starvation damage");
    assert.ok(state.events.includes("starvation_damage"));
  });

  it("resets hunger_zero_ticks when hunger is above 0", () => {
    let state = makePet({ hunger: 50, hungerZeroTicks: 2 });
    state = tick(state);
    assert.equal(state.hungerZeroTicks, 0);
  });

  it("does not become sick from starvation damage — sickness only comes from poop/overfeeding", () => {
    let state = makePet({ hunger: 0, hungerZeroTicks: 2, health: 100 });
    state = tick(state);
    assert.equal(state.sick, false);
    assert.ok(!state.events.includes("became_sick"));
    assert.ok(state.events.includes("starvation_damage"));
  });

  it("stays sick-free even after many consecutive starvation-damage ticks", () => {
    let state = makePet({ hunger: 0, hungerZeroTicks: 99, health: 100 });
    for (let i = 0; i < 10; i++) {
      state = tick(state);
    }
    assert.equal(state.sick, false);
  });
});

// ---------------------------------------------------------------------------
// tick — happiness-critical health damage
// ---------------------------------------------------------------------------

describe("tick — happiness-critical health damage", () => {
  it("damages health when happiness drops to 0 while awake", () => {
    const pet = makePet({ happiness: 0, health: 100 });
    const next = tick(pet);
    assert.ok(next.health < 100);
    assert.ok(next.events.includes("unhappiness_damage"));
  });

  it("does not damage health from happiness-critical while sleeping", () => {
    const pet = makePet({ happiness: 0, health: 100, sleeping: true, energy: 50 });
    const next = tick(pet);
    assert.equal(next.health, 100);
  });
});

// ---------------------------------------------------------------------------
// tick — energy exhaustion health damage
// ---------------------------------------------------------------------------

describe("tick — energy exhaustion health damage", () => {
  it("damages health when energy is 0 while awake", () => {
    const pet = makePet({ energy: 0, health: 100 });
    const next = tick(pet);
    assert.ok(next.health < 100);
    assert.ok(next.events.includes("exhaustion_damage"));
  });

  it("exhaustion damage is slower than hunger/happiness critical (2 vs 5 per tick)", () => {
    const exhausted = makePet({ energy: 0, health: 100 });
    const starving   = makePet({ hunger: 0, hungerZeroTicks: 3, health: 100 });
    const nextExhausted = tick(exhausted);
    const nextStarving  = tick(starving);
    assert.ok(nextExhausted.health > nextStarving.health,
      "exhaustion damage (2/tick) should be less than starvation damage (5/tick)");
  });

  it("does not damage health from exhaustion while sleeping", () => {
    const pet = makePet({ energy: 0, health: 100, sleeping: true });
    const next = tick(pet);
    assert.ok(!next.events.includes("exhaustion_damage"));
  });
});

// ---------------------------------------------------------------------------
// tick — sickness health drain and death
// ---------------------------------------------------------------------------

describe("tick — sickness health drain and death", () => {
  it("drains health each tick when sick", () => {
    const pet = makePet({ sick: true, health: 50 });
    const next = tick(pet);
    assert.ok(next.health < 50);
  });

  it("pet dies when health drops to 0", () => {
    // Set health to exactly CRITICAL_HEALTH_DAMAGE_PER_TICK (5) so one sick
    // tick kills it.
    const pet = makePet({ sick: true, health: 5 });
    const next = tick(pet);
    assert.equal(next.alive, false);
    assert.ok(next.events.includes("died"));
  });

  // BUGFIX-198: the death time is recorded once, on the death tick, and persisted.
  it("records diedAt on the death tick and never moves it afterwards", () => {
    const before = Date.now();
    const dead = tick(makePet({ sick: true, health: 5 }));
    assert.ok(dead.diedAt >= before && dead.diedAt <= Date.now());
    assert.equal(tick(dead).diedAt, dead.diedAt);
    assert.equal(deserialiseState(serialiseState(dead)).diedAt, dead.diedAt);
  });

  it("diedAt is 0 while alive, and a dead pre-diedAt save gets a fixed time on load", () => {
    assert.equal(makePet().diedAt, 0);
    const legacyAlive = serialiseState(makePet()) as Record<string, unknown>;
    delete legacyAlive.diedAt;
    assert.equal(deserialiseState(legacyAlive).diedAt, 0);
    const legacyDead = serialiseState(makePet({ alive: false })) as Record<string, unknown>;
    delete legacyDead.diedAt;
    assert.ok(deserialiseState(legacyDead).diedAt > 0);
  });

  // BUGFIX-040: sickness damage suppressed during deep idle (lock screen / sleep)
  it("sick pet takes no sickness damage during deep idle (BUGFIX-040)", () => {
    const pet = makePet({ sick: true, health: 50 });
    const next = tick(pet, false, true); // isIdle=false, isDeepIdle=true
    assert.equal(next.health, 50);
    assert.ok(!next.events.includes("sickness_damage"));
  });

  it("sick pet takes no sickness damage during regular idle and stays sick (BUG-S02)", () => {
    const pet = makePet({ sick: true, health: 50 });
    const next = tick(pet, true, false); // isIdle=true, isDeepIdle=false
    assert.equal(next.health, 50);
    assert.equal(next.sick, true);
    assert.ok(!next.events.includes("sickness_damage"));
  });

  it("sick pet at 5 hp does not die when deep idle, and health is not raised (BUGFIX-040)", () => {
    const pet = makePet({ sick: true, health: 5 });
    const next = tick(pet, false, true); // isIdle=false, isDeepIdle=true
    assert.equal(next.alive, true);
    // The idle floor prevents this tick's decay from dropping health below its
    // starting value (5), but must never raise an already-low stat up to 20.
    assert.equal(next.health, 5);
  });
});

// ---------------------------------------------------------------------------
// tick — idle safety floor (sick or losing health while idle)
// ---------------------------------------------------------------------------

describe("tick — deep-idle floor (BUGFIX-229)", () => {
  for (const isIdle of [true, false]) {
    it(`protects a healthy pet overnight, including after a save/reload (isIdle=${isIdle})`, () => {
      let pet = makePet({ hunger: 24, happiness: 26, energy: 28, health: 100 });
      for (let i = 0; i < 10000; i++) {
        if (i === 5000) pet = deserialiseState(serialiseState(pet))!;
        pet = tick(pet, isIdle, true, NO_CALLS);
        assert.ok(pet.hunger >= 20 && pet.happiness >= 20 && pet.energy >= 20, `stats fell below 20 on tick ${i}`);
      }
      assert.deepEqual([pet.hunger, pet.happiness, pet.energy, pet.health], [20, 20, 20, 100]);
      assert.ok(pet.alive && !pet.sick);
    });
  }

  for (const sick of [false, true]) {
    it(`holds each already-low stat at its own value without healing (sick=${sick})`, () => {
      let pet = makePet({ hunger: 5, happiness: 12, energy: 19, health: 100, sick });
      for (let i = 0; i < 1000; i++) pet = tick(pet, true, true, NO_CALLS);
      assert.deepEqual([pet.hunger, pet.happiness, pet.energy, pet.health], [5, 12, 19, 100]);
    });
  }

  it("preserves an existing zero without letting the other stats decay", () => {
    let pet = makePet({ hunger: 0, happiness: 12, energy: 19, health: 100 });
    for (let i = 0; i < 1000; i++) pet = tick(pet, true, true, NO_CALLS);
    assert.deepEqual([pet.hunger, pet.happiness, pet.energy, pet.health], [0, 12, 19, 100]);
  });

  it("leaves healthy regular-idle decay unchanged and resumes decay on activity", () => {
    const pet = makePet({ hunger: 20, happiness: 20, energy: 20, health: 100, ticksAlive: 119 });
    const idle = tick(pet, true, false, NO_CALLS);
    assert.deepEqual([idle.hunger, idle.happiness, idle.energy], [19, 19, 19]);
    const protectedPet = tick(pet, true, true, NO_CALLS);
    const active = tick({ ...protectedPet, ticksAlive: 125 }, false, false, NO_CALLS);
    assert.deepEqual([active.hunger, active.happiness, active.energy], [19, 19, 19]);
  });
});

describe("tick — idle safety floor for sick/losing-health pets", () => {
  it("does not raise health already below IDLE_STAT_FLOOR when starving pet takes damage while idle", () => {
    const pet = makePet({ hunger: 0, hungerZeroTicks: 99, health: 5 });
    const next = tick(pet, true, false); // isIdle=true, isDeepIdle=false
    assert.equal(next.health, 5);
  });

  it("does not raise health already below IDLE_STAT_FLOOR during deep idle", () => {
    const pet = makePet({ hunger: 0, hungerZeroTicks: 99, health: 5 });
    const next = tick(pet, false, true); // isIdle=false, isDeepIdle=true
    assert.equal(next.health, 5);
  });

  it("does not log a health-loss event when the idle floor fully absorbs the damage (net health unchanged)", () => {
    const pet = makePet({ hunger: 0, hungerZeroTicks: 99, health: 5 });
    const next = tick(pet, true, false); // isIdle=true, isDeepIdle=false
    assert.equal(next.health, 5);
    assert.ok(!next.events.includes("starvation_damage"), `events should not include starvation_damage (got ${JSON.stringify(next.events)})`);
  });

  it("does not lose health while idle even when well above IDLE_STAT_FLOOR (BUG-S02)", () => {
    const pet = makePet({ hunger: 0, hungerZeroTicks: 99, health: 25 });
    const next = tick(pet, true, false); // isIdle=true, isDeepIdle=false
    assert.equal(next.health, 25);
    assert.ok(!next.events.includes("starvation_damage"), `events should not include starvation_damage (got ${JSON.stringify(next.events)})`);
  });

  it("floors health at IDLE_STAT_FLOOR when a healthy pet takes damage while idle", () => {
    const pet = makePet({ hunger: 0, hungerZeroTicks: 99, sick: true, health: 25 });
    const next = tick(pet, true, false); // isIdle=true, isDeepIdle=false
    assert.ok(next.health >= 20, `health should not decay below the idle floor (got ${next.health})`);
  });

  it("does not floor health when starving and NOT idle — pet can still die", () => {
    const pet = makePet({ hunger: 0, hungerZeroTicks: 99, health: 5 });
    const next = tick(pet); // active
    assert.equal(next.alive, false);
  });

  it("does not raise hunger/happiness/energy already below IDLE_STAT_FLOOR for a sick pet while idle", () => {
    const pet = makePet({ sick: true, hunger: 5, happiness: 5, energy: 5, health: 50 });
    const next = tick(pet, true, false);
    assert.ok(next.hunger <= 5, `hunger should not be raised above its starting value (got ${next.hunger})`);
    assert.ok(next.happiness <= 5, `happiness should not be raised above its starting value (got ${next.happiness})`);
    assert.ok(next.energy <= 5, `energy should not be raised above its starting value (got ${next.energy})`);
  });

  it("does not floor stats when the pet is neither sick nor taking damage while idle", () => {
    const pet = makePet({ hunger: 5, happiness: 5, energy: 5, health: 50, sick: false });
    const next = tick(pet, true, false);
    assert.ok(next.hunger <= 5, "hunger should not be artificially raised when not sick/damaged");
  });

  it("a same-tick damage source cannot push health back below the floor", () => {
    // Starving (damage) + sick (damage) stacked in the same tick, health just above floor.
    const pet = makePet({ hunger: 0, hungerZeroTicks: 99, sick: true, health: 21 });
    const next = tick(pet, true, false);
    assert.ok(next.health >= 20, `health should never drop below the idle floor (got ${next.health})`);
  });

  // BUGFIX-177: damage is skipped while idle, so the floor must key off the
  // damage *state*, not damage taken — otherwise only sick pets were floored.
  for (const [label, isIdle, isDeepIdle] of [["idle", true, false], ["deep idle", true, true]] as const) {
    it(`floors happiness and energy for a starving (not sick) pet during ${label}`, () => {
      let pet = makePet({ hunger: 0, hungerZeroTicks: 99, happiness: 30, energy: 30, health: 50, sick: false });
      for (let i = 0; i < 3000; i++) { pet = tick(pet, isIdle, isDeepIdle); }
      assert.ok(pet.alive);
      assert.ok(pet.happiness >= 20, `happiness slid below the idle floor (got ${pet.happiness})`);
      assert.ok(pet.energy >= 20, `energy slid below the idle floor (got ${pet.energy})`);
      assert.ok(pet.health >= 50, `health dropped while idle (got ${pet.health})`);
    });

    it(`floors hunger and energy for a miserable (happiness 0) pet during ${label}`, () => {
      let pet = makePet({ happiness: 0, hunger: 30, energy: 30, health: 50, sick: false, sleeping: false });
      for (let i = 0; i < 3000; i++) { pet = tick(pet, isIdle, isDeepIdle); }
      assert.ok(pet.alive);
      assert.ok(pet.hunger >= 20, `hunger slid below the idle floor (got ${pet.hunger})`);
      assert.ok(pet.energy >= 20, `energy slid below the idle floor (got ${pet.energy})`);
      assert.ok(!pet.events.includes("unhappiness_damage"));
    });
  }
});

// ---------------------------------------------------------------------------
// tick — care-score accumulation
// ---------------------------------------------------------------------------

describe("tick — care-score accumulation", () => {
  it("increments careScoreTicks after a tick if pet survives", () => {
    const pet = makePet({ careScoreTicks: 0 });
    const next = tick(pet);
    assert.equal(next.careScoreTicks, 1);
  });

  it("does not increment careScoreTicks if pet dies on this tick", () => {
    const pet = makePet({ health: 5, sick: true, careScoreTicks: 0 });
    const next = tick(pet);
    assert.equal(next.alive, false);
    // careScoreTicks should not be incremented after death
    assert.equal(next.careScoreTicks, 0);
  });
});

// ---------------------------------------------------------------------------
// tick — stage progression (egg → baby)
// ---------------------------------------------------------------------------

describe("tick — stage progression", () => {
  it("hatches a new egg in under a minute of active time for every pet type", () => {
    for (const petType of VALID_PET_TYPES) {
      let pet = createPet("Eggy", petType);
      let seconds = 0;
      while (pet.stage === "egg" && seconds < 600) {
        pet = tick(pet, false, false, NO_CALLS);
        seconds += TICK_INTERVAL_SECONDS;
      }
      assert.equal(pet.stage, "baby", petType);
      assert.ok(seconds < 60, `${petType} hatched after ${seconds} s`);
    }
  });

  it("promotes egg to baby when dayTimer reaches threshold", () => {
    // dayTimer just below the 0.04 hatch point → next tick pushes it over.
    // ticksAlive=38 → after tick=39 → 39%3=0 → decayThisTick fires → ageIncrement added.
    const pet = makePet({ stage: "egg", ticksAlive: 38, dayTimer: 0.039 });
    const next = tick(pet);
    assert.equal(next.stage, "baby");
    assert.ok(next.events.includes("evolved_to_baby"));
  });

  it("resets ticksAlive to 0 on evolution", () => {
    const pet = makePet({ stage: "egg", ticksAlive: 38, dayTimer: 0.039 });
    const next = tick(pet);
    assert.equal(next.ticksAlive, 0);
  });

  it("does not evolve while idle even if dayTimer threshold is reached", () => {
    const pet = makePet({ stage: "egg", ticksAlive: 38, dayTimer: 0.039 });
    const next = tick(pet, true); // isIdle=true
    assert.equal(next.stage, "egg");
    assert.ok(!next.events.includes("evolved_to_baby"));
  });

  it("evolves on the first non-idle tick after threshold was reached while idle", () => {
    // ticksAlive 59→60 hits the idle aging gate (60 % 3 === 0 && 60 % 20 === 0),
    // so dayTimer actually crosses the threshold on this idle tick.
    const pet = makePet({ stage: "egg", ticksAlive: 59, dayTimer: 0.039 });
    const idled = tick(pet, true); // isIdle=true — threshold crossed but evolution deferred
    assert.equal(idled.stage, "egg");
    assert.ok(idled.dayTimer >= 0.04);
    const next = tick(idled, false); // user returns — deferred evolution fires now
    assert.equal(next.stage, "baby");
    assert.ok(next.events.includes("evolved_to_baby"));
  });

  it("deep idle also blocks evolution", () => {
    // Real callers always pass isIdle=true whenever isDeepIdle=true (deep idle
    // is a stricter/longer threshold than regular idle) — the gate itself
    // only checks isIdle, matching the house convention used for every other
    // idle-suppressed mechanic (poop, sickness, attention calls).
    const pet = makePet({ stage: "egg", ticksAlive: 38, dayTimer: 0.395 });
    const next = tick(pet, true, true); // isIdle=true, isDeepIdle=true
    assert.equal(next.stage, "egg");
    assert.ok(!next.events.includes("evolved_to_baby"));
  });

  it("resets care accumulators on evolution", () => {
    const pet = makePet({
      stage: "egg",
      ticksAlive: 38,
      dayTimer: 0.395,
      careScoreHungerSum: 1000,
      careScoreTicks: 20,
    });
    const next = tick(pet);
    assert.equal(next.careScoreHungerSum, 0);
    assert.equal(next.careScoreTicks, 0);
  });

  it("promotes adult to senior when dayTimer reaches threshold", () => {
    // ticksAlive=19199 → after tick=19200 → 19200%3=0 → decayThisTick fires.
    const pet = makePet({ stage: "adult", ticksAlive: 19199, dayTimer: 287.987 });
    const next = tick(pet);
    assert.equal(next.stage, "senior");
    assert.ok(next.events.includes("evolved_to_senior"));
  });

  it("does not promote senior via normal tick", () => {
    const senior = makePet({ stage: "senior", ticksAlive: 99999, dayTimer: 9999 });
    const next = tick(senior);
    assert.equal(next.stage, "senior");
  });

  it("promotes baby to child when dayTimer reaches threshold", () => {
    // ticksAlive=560 → after tick=561 → 561%3=0 → decayThisTick fires.
    const pet = makePet({ stage: "baby", ticksAlive: 560, dayTimer: 5.987 });
    const next = tick(pet);
    assert.equal(next.stage, "child");
  });

  it("promotes child to teen when dayTimer reaches threshold", () => {
    // ticksAlive=1799 → after tick=1800 → 1800%3=0 → decayThisTick fires.
    const pet = makePet({ stage: "child", ticksAlive: 1799, dayTimer: 23.987 });
    const next = tick(pet);
    assert.equal(next.stage, "teen");
  });

  it("promotes teen to adult when dayTimer reaches threshold", () => {
    // ticksAlive=7199 → after tick=7200 → 7200%3=0 → decayThisTick fires.
    const pet = makePet({ stage: "teen", ticksAlive: 7199, dayTimer: 95.987 });
    const next = tick(pet);
    assert.equal(next.stage, "adult");
  });
});

// ---------------------------------------------------------------------------
// tick — evolution held while sick or a stat is at 0
// ---------------------------------------------------------------------------

describe("tick — evolution held while unwell", () => {
  // A baby past its threshold (5.988) on an ordinary active tick.
  const ready = (overrides: Partial<PetState> = {}): PetState =>
    makePet({ stage: "baby", ticksAlive: 100, dayTimer: 6.5, ...overrides });

  it("evolutionBlocked: sick or any of hunger, happiness, energy, health at 0", () => {
    const well = { stage: "baby", sick: false, hunger: 50, happiness: 50, energy: 50, health: 50 };
    assert.equal(evolutionBlocked(well), false);
    assert.equal(evolutionBlocked({ ...well, sick: true }), true);
    for (const stat of ["hunger", "happiness", "energy", "health"] as const) {
      assert.equal(evolutionBlocked({ ...well, [stat]: 0 }), true, stat);
    }
  });

  it("evolutionBlocked: the egg always hatches", () => {
    assert.equal(evolutionBlocked({ stage: "egg", sick: true, hunger: 0, happiness: 0, energy: 0, health: 0 }), false);
  });

  it("a sick pet does not evolve and is held until the next whole day", () => {
    const next = tick(ready({ sick: true }), false, false, NO_CALLS);
    assert.equal(next.stage, "baby");
    assert.equal(next.evolutionHeldUntilDay, 7);
    assert.ok(next.events.includes("evolution_held"));
    assert.ok(!next.events.some((e) => e.startsWith("evolved_to_")));
  });

  it("a starving pet does not evolve", () => {
    const next = tick(ready({ hunger: 0 }), false, false, NO_CALLS);
    assert.equal(next.stage, "baby");
    assert.equal(next.evolutionHeldUntilDay, 7);
  });

  it("recovering the same day is not enough: it waits for the next day", () => {
    const next = tick(ready({ dayTimer: 6.6, evolutionHeldUntilDay: 7 }), false, false, NO_CALLS);
    assert.equal(next.stage, "baby");
    assert.equal(next.evolutionHeldUntilDay, 7);
    assert.ok(!next.events.includes("evolution_held"));
  });

  it("evolves at the next day once well, and clears the hold", () => {
    const next = tick(ready({ dayTimer: 7, evolutionHeldUntilDay: 7 }), false, false, NO_CALLS);
    assert.equal(next.stage, "child");
    assert.equal(next.evolutionHeldUntilDay, null);
    assert.ok(next.events.includes("evolved_to_child"));
  });

  it("still unwell at the next day: held one more day", () => {
    const next = tick(ready({ dayTimer: 7, evolutionHeldUntilDay: 7, sick: true }), false, false, NO_CALLS);
    assert.equal(next.stage, "baby");
    assert.equal(next.evolutionHeldUntilDay, 8);
  });

  it("the hold survives a save and old saves load with none", () => {
    const held = { ...ready(), evolutionHeldUntilDay: 7 };
    assert.equal(deserialiseState(serialiseState(held)).evolutionHeldUntilDay, 7);
    const old = { ...serialiseState(ready()) };
    delete old["evolutionHeldUntilDay"];
    assert.equal(deserialiseState(old).evolutionHeldUntilDay, null);
  });
});

// ---------------------------------------------------------------------------
// feedMeal
// ---------------------------------------------------------------------------

describe("feedMeal", () => {
  it("increases hunger by 15", () => {
    const pet = makePet({ hunger: 30 });
    const next = feedMeal(pet, 0);
    assert.equal(next.hunger, 45);
  });

  it("increases weight by 5 (FEED_MEAL_WEIGHT_GAIN)", () => {
    const pet = makePet({ weight: 10 });
    const next = feedMeal(pet, 0);
    assert.equal(next.weight, 15);
  });

  it("resets consecutiveSnacks to 0", () => {
    const pet = makePet({ consecutiveSnacks: 2 });
    const next = feedMeal(pet, 0);
    assert.equal(next.consecutiveSnacks, 0);
  });

  it("emits fed_meal event", () => {
    const pet = makePet();
    const next = feedMeal(pet, 0);
    assert.ok(next.events.includes("fed_meal"));
  });

  it("clamps hunger at 100", () => {
    const pet = makePet({ hunger: 90 });
    const next = feedMeal(pet, 0);
    assert.equal(next.hunger, 100);
  });

  it("refuses when cycle cap (3) is reached", () => {
    const pet = makePet({ hunger: 30 });
    const next = feedMeal(pet, 3);
    assert.equal(next.hunger, 30);
    assert.ok(next.events.includes("meal_refused"));
  });

  it("refuses while sick (BUG-S04)", () => {
    const pet = makePet({ hunger: 30, sick: true, activeAttentionCall: "hunger" });
    const next = feedMeal(pet, 0);
    assert.equal(next.hunger, 30);
    assert.deepEqual(next.events, ["meal_refused_sick"]);
    assert.equal(next.activeAttentionCall, "hunger", "the call is not answered");
  });

  it("allows exactly 3 meals per cycle (indices 0–2)", () => {
    let pet = makePet({ hunger: 0 });
    for (let i = 0; i < 3; i++) {
      pet = feedMeal(pet, i);
      assert.ok(pet.events.includes("fed_meal"));
    }
  });

  it("opts.weightGain overrides FEED_MEAL_WEIGHT_GAIN", () => {
    const pet = makePet({ weight: 10 });
    const next = feedMeal(pet, 0, { weightGain: 1 });
    assert.equal(next.weight, 11);
  });
});

// ---------------------------------------------------------------------------
// feedSnack
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// startSnack / consumeSnack
// ---------------------------------------------------------------------------

describe("startSnack", () => {
  it("refuses while sick (BUG-S04)", () => {
    const pet = makePet({ sick: true, snacksOnFloor: 0, snacksGivenThisCycle: 0 });
    const next = startSnack(pet);
    assert.deepEqual(next.events, ["snack_refused_sick"]);
    assert.equal(next.snacksOnFloor, 0);
    assert.equal(next.snacksGivenThisCycle, 0);
  });

  it("does not change consecutiveSnacks", () => {
    const pet = makePet({ consecutiveSnacks: 0 });
    const next = startSnack(pet);
    assert.equal(next.consecutiveSnacks, 0);
  });

  it("increments snacksGivenThisCycle", () => {
    const pet = makePet({ snacksGivenThisCycle: 0 });
    const next = startSnack(pet);
    assert.equal(next.snacksGivenThisCycle, 1);
  });

  it("emits snack_placed event", () => {
    const pet = makePet();
    const next = startSnack(pet);
    assert.ok(next.events.includes("snack_placed"));
  });

  it("emits snack_refused when cap reached", () => {
    const pet = makePet({ snacksGivenThisCycle: SNACK_MAX_PER_CYCLE });
    const next = startSnack(pet);
    assert.ok(next.events.includes("snack_refused"));
  });

  it("emits snack_refused when floor is full", () => {
    const pet = makePet({ snacksOnFloor: MAX_FLOOR_SNACKS });
    const next = startSnack(pet);
    assert.ok(next.events.includes("snack_refused"));
  });

  it("lets Stugotchi have 5 snacks on the floor at once", () => {
    const stu = makePet({ spriteType: "stu", snacksOnFloor: MAX_FLOOR_SNACKS });
    assert.ok(startSnack(stu).events.includes("snack_placed"));
    const full = makePet({ spriteType: "stu", snacksOnFloor: STU_MAX_FLOOR_SNACKS });
    assert.equal(STU_MAX_FLOOR_SNACKS, 5);
    assert.ok(startSnack(full).events.includes("snack_refused"));
  });

  it("does not increment snacksGivenThisCycle when floor is full", () => {
    const pet = makePet({ snacksOnFloor: MAX_FLOOR_SNACKS, snacksGivenThisCycle: 1 });
    const next = startSnack(pet);
    assert.equal(next.snacksGivenThisCycle, 1);
  });

  it("increments snacksOnFloor on success", () => {
    const pet = makePet({ snacksOnFloor: 1 });
    const next = startSnack(pet);
    assert.equal(next.snacksOnFloor, 2);
  });
});

describe("consumeSnack", () => {
  it("increases happiness by 5", () => {
    const pet = makePet({ happiness: 40, snacksOnFloor: 1 });
    const next = consumeSnack(pet);
    assert.equal(next.happiness, 45);
  });

  it("increases weight by 3 (FEED_SNACK_WEIGHT_GAIN)", () => {
    const pet = makePet({ weight: 10, snacksOnFloor: 1 });
    const next = consumeSnack(pet);
    assert.equal(next.weight, 13);
  });

  it("triggers sickness on 3rd consecutive snack consumed", () => {
    const pet = makePet({ consecutiveSnacks: 2, snacksOnFloor: 1 });
    const next = consumeSnack(pet);
    assert.equal(next.sick, true);
    assert.ok(next.events.includes("became_sick"));
  });

  it("does not trigger sickness again if already sick", () => {
    const pet = makePet({ consecutiveSnacks: 2, sick: true, snacksOnFloor: 1 });
    const next = consumeSnack(pet);
    assert.equal(next.sick, true);
    const becameSickCount = next.events.filter((e: string) => e === "became_sick").length;
    assert.equal(becameSickCount, 0);
  });

  it("emits fed_snack event", () => {
    const pet = makePet({ snacksOnFloor: 1 });
    const next = consumeSnack(pet);
    assert.ok(next.events.includes("fed_snack"));
  });

  it("clamps happiness at 100", () => {
    const pet = makePet({ happiness: 95, snacksOnFloor: 1 });
    const next = consumeSnack(pet);
    assert.equal(next.happiness, 100);
  });

  it("decrements snacksOnFloor", () => {
    const pet = makePet({ snacksOnFloor: 2 });
    const next = consumeSnack(pet);
    assert.equal(next.snacksOnFloor, 1);
  });

  it("opts.weightGain overrides FEED_SNACK_WEIGHT_GAIN", () => {
    const pet = makePet({ weight: 10, snacksOnFloor: 1 });
    const next = consumeSnack(pet, { weightGain: 2 });
    assert.equal(next.weight, 12);
  });

  it("is silently ignored when snacksOnFloor is already 0 (duplicate report from another window)", () => {
    const pet = makePet({ snacksOnFloor: 0, happiness: 40, weight: 10, consecutiveSnacks: 2 });
    const next = consumeSnack(pet);
    assert.equal(next.snacksOnFloor, 0);
    assert.equal(next.happiness, 40);
    assert.equal(next.weight, 10);
    assert.equal(next.consecutiveSnacks, 2);
    assert.equal(next.sick, false);
    assert.deepEqual(next.events, [], "no snack_refused, so no 'threw the snack away' toast");
  });
});

// ---------------------------------------------------------------------------
// resetFloorSnacks
// ---------------------------------------------------------------------------

describe("resetFloorSnacks", () => {
  it("sets snacksOnFloor to 0", () => {
    const pet = makePet({ snacksOnFloor: 3 });
    const next = resetFloorSnacks(pet);
    assert.equal(next.snacksOnFloor, 0);
  });

  it("clears any stale events already on state", () => {
    const pet = makePet({ snacksOnFloor: 1, events: ["snack_placed"] });
    const next = resetFloorSnacks(pet);
    assert.deepEqual(next.events, []);
  });

  it("is a no-op when snacksOnFloor is already 0", () => {
    const pet = makePet({ snacksOnFloor: 0 });
    const next = resetFloorSnacks(pet);
    assert.equal(next.snacksOnFloor, 0);
  });
});

// ---------------------------------------------------------------------------
// pause / resume
// ---------------------------------------------------------------------------

describe("pause", () => {
  it("sets paused to true", () => {
    const pet = makePet({});
    assert.equal(pet.paused, false);
    const next = pause(pet);
    assert.equal(next.paused, true);
  });

  it("emits game_paused event", () => {
    const next = pause(makePet({}));
    assert.ok(next.events.includes("game_paused"));
  });
});

describe("resume", () => {
  it("sets paused to false", () => {
    const pet = makePet({ paused: true });
    const next = resume(pet);
    assert.equal(next.paused, false);
  });

  it("emits game_resumed event", () => {
    const next = resume(makePet({ paused: true }));
    assert.ok(next.events.includes("game_resumed"));
  });
});

describe("tick — paused early-out", () => {
  it("returns state unchanged when paused", () => {
    const pet = makePet({ paused: true, hunger: 80 });
    const next = tick(pet);
    assert.equal(next.hunger, pet.hunger);
    assert.equal(next.ticksAlive, pet.ticksAlive);
  });
});

describe("applyOfflineDecay — paused early-out", () => {
  it("returns state unchanged when paused", () => {
    const pet = makePet({ paused: true, hunger: 80, happiness: 80 });
    const next = applyOfflineDecay(pet, 3600);
    assert.equal(next.hunger, 80);
    assert.equal(next.happiness, 80);
  });
});

describe("applyCodeActivity — paused early-out", () => {
  it("returns state unchanged when paused", () => {
    const pet = makePet({ paused: true, happiness: 50 });
    const next = applyCodeActivity(pet);
    assert.equal(next.happiness, 50);
  });
});

describe("serialise/deserialise — paused field", () => {
  it("round-trips paused: true", () => {
    const pet = pause(makePet({}));
    const restored = deserialiseState(serialiseState(pet));
    assert.equal(restored.paused, true);
  });

  it("deserialises missing paused field as false (back-compat)", () => {
    const raw = serialiseState(makePet({}));
    delete (raw as Record<string, unknown>)["paused"];
    const restored = deserialiseState(raw);
    assert.equal(restored.paused, false);
  });
});

describe("tick — paused clears stale events", () => {
  it("clears events array when paused and events is non-empty", () => {
    const pet = makePet({ paused: true, events: ["game_paused"] as any });
    const next = tick(pet);
    assert.deepEqual(next.events, []);
  });

  it("returns same reference when paused and events already empty", () => {
    const pet = makePet({ paused: true, events: [] as any });
    const next = tick(pet);
    assert.equal(next, pet);
  });
});

describe("SILENT_EVENTS — recentEventLog filtering", () => {
  it("pause() does not append to recentEventLog", () => {
    const pet = makePet({});
    const before = pet.recentEventLog.length;
    const next = pause(pet);
    assert.equal(next.recentEventLog.length, before);
  });

  it("resume() does not append to recentEventLog", () => {
    const pet = makePet({ paused: true });
    const before = pet.recentEventLog.length;
    const next = resume(pet);
    assert.equal(next.recentEventLog.length, before);
  });

  it("snack_placed does not append to recentEventLog", () => {
    const pet = makePet({});
    const before = pet.recentEventLog.length;
    const next = startSnack(pet);
    // snack_placed is the event emitted; recentEventLog must not grow
    assert.ok(next.events.includes("snack_placed"));
    assert.equal(next.recentEventLog.length, before);
  });

  it("fed_meal (non-silent) does append to recentEventLog", () => {
    const pet = makePet({ hunger: 50 });
    const before = pet.recentEventLog.length;
    const next = feedMeal(pet, 0);
    assert.ok(next.events.includes("fed_meal"));
    assert.equal(next.recentEventLog.length, before + 1);
  });
});

// ---------------------------------------------------------------------------
// play
// ---------------------------------------------------------------------------

describe("play", () => {
  it("increases happiness by 15", () => {
    const pet = makePet({ happiness: 50, energy: 50 });
    const next = play(pet);
    assert.equal(next.happiness, 65);
  });

  it("decreases energy by 25", () => {
    const pet = makePet({ energy: 50 });
    const next = play(pet);
    assert.equal(next.energy, 25);
  });

  it("decreases weight by 5 (PLAY_WEIGHT_LOSS)", () => {
    const pet = makePet({ weight: 10, energy: 50 });
    const next = play(pet);
    assert.equal(next.weight, 5);
  });

  it("resets consecutiveSnacks to 0", () => {
    const pet = makePet({ consecutiveSnacks: 2, energy: 50 });
    const next = play(pet);
    assert.equal(next.consecutiveSnacks, 0);
  });

  it("emits played event", () => {
    const pet = makePet({ energy: 50 });
    const next = play(pet);
    assert.ok(next.events.includes("played"));
  });

  it("refuses when energy is 0", () => {
    const pet = makePet({ energy: 0, happiness: 50 });
    const next = play(pet);
    assert.equal(next.happiness, 50);
    assert.ok(next.events.includes("play_refused_no_energy"));
  });

  it("refuses while sick, before the energy check (BUG-S04)", () => {
    const pet = makePet({ energy: 0, happiness: 50, sick: true });
    const next = play(pet);
    assert.equal(next.happiness, 50);
    assert.deepEqual(next.events, ["play_refused_sick"]);
  });

  it("clamps happiness at 100", () => {
    const pet = makePet({ happiness: 90, energy: 50 });
    const next = play(pet);
    assert.equal(next.happiness, 100);
  });

  it("clamps weight at WEIGHT_MIN (1)", () => {
    const pet = makePet({ weight: 1, energy: 50 });
    const next = play(pet);
    assert.equal(next.weight, 1);
  });

  it("opts.weightLoss overrides PLAY_WEIGHT_LOSS", () => {
    const pet = makePet({ weight: 10, energy: 50 });
    const next = play(pet, { weightLoss: 5 });
    assert.equal(next.weight, 5);
  });
});

// ---------------------------------------------------------------------------
// pat — BUGFIX-034
// ---------------------------------------------------------------------------

describe("pat", () => {
  it("increases happiness by 10", () => {
    const pet = makePet({ happiness: 50, energy: 50 });
    const next = pat(pet);
    assert.equal(next.happiness, 60);
  });

  it("decreases energy by 20", () => {
    const pet = makePet({ energy: 50 });
    const next = pat(pet);
    assert.equal(next.energy, 30);
  });

  it("decreases weight by 3 (BUGFIX-034: PAT_WEIGHT_LOSS)", () => {
    const pet = makePet({ weight: 30, energy: 50 });
    const next = pat(pet);
    assert.equal(next.weight, 27);
  });

  it("emits patted event", () => {
    const pet = makePet({ energy: 50 });
    const next = pat(pet);
    assert.ok(next.events.includes("patted"));
  });

  it("refuses when energy < PAT_ENERGY_COST (20)", () => {
    const pet = makePet({ energy: 15, happiness: 50 });
    const next = pat(pet);
    assert.equal(next.happiness, 50);
    assert.ok(next.events.includes("pat_refused_no_energy"));
  });

  it("clamps weight at WEIGHT_MIN (1) (BUGFIX-034)", () => {
    const pet = makePet({ weight: 1, energy: 50 });
    const next = pat(pet);
    assert.equal(next.weight, 1);
  });
});

// ---------------------------------------------------------------------------
// applyTokenCostView — BUGFIX-142
// ---------------------------------------------------------------------------

describe("applyTokenCostView", () => {
  it("increases happiness by 10", () => {
    const pet = makePet({ happiness: 50, energy: 50 });
    const next = applyTokenCostView(pet);
    assert.equal(next.happiness, 60);
  });

  it("decreases energy by 20", () => {
    const pet = makePet({ energy: 50 });
    const next = applyTokenCostView(pet);
    assert.equal(next.energy, 30);
  });

  it("does not change weight", () => {
    const pet = makePet({ weight: 30, energy: 50 });
    const next = applyTokenCostView(pet);
    assert.equal(next.weight, 30);
  });

  it("does not emit a patted event", () => {
    const pet = makePet({ energy: 50 });
    const next = applyTokenCostView(pet);
    assert.equal(next.events.length, 0);
  });

  it("clears any stale events already on state (does not leak a prior action's one-shot event)", () => {
    const pet = makePet({ energy: 50, events: ["snack_placed"] });
    const next = applyTokenCostView(pet);
    assert.deepEqual(next.events, []);
  });

  it("clamps energy at 0 rather than refusing when energy < 20", () => {
    const pet = makePet({ energy: 15, happiness: 50 });
    const next = applyTokenCostView(pet);
    assert.equal(next.energy, 0);
    assert.equal(next.happiness, 60);
  });
});

// ---------------------------------------------------------------------------
// applyMinigameResult
// ---------------------------------------------------------------------------

describe("applyMinigameResult", () => {
  it("guess win adds 15 happiness", () => {
    const pet = makePet({ happiness: 50 });
    const next = applyMinigameResult(pet, "guess", "win");
    assert.equal(next.happiness, 65);
  });

  it("guess lose adds 5 happiness", () => {
    const pet = makePet({ happiness: 50 });
    const next = applyMinigameResult(pet, "guess", "lose");
    assert.equal(next.happiness, 55);
  });

  it("memory win adds 20 happiness", () => {
    const pet = makePet({ happiness: 50 });
    const next = applyMinigameResult(pet, "memory", "win");
    assert.equal(next.happiness, 70);
  });

  it("memory lose adds 5 happiness", () => {
    const pet = makePet({ happiness: 50 });
    const next = applyMinigameResult(pet, "memory", "lose");
    assert.equal(next.happiness, 55);
  });

  it("unknown game falls back to lose bonus", () => {
    const pet = makePet({ happiness: 50 });
    const next = applyMinigameResult(pet, "unknown", "whatever");
    assert.equal(next.happiness, 55);
  });

  // ── left_right ─────────────────────────────────────────────────────────────

  it("left_right win raises happiness by 5–15", () => {
    const pet = makePet({ happiness: 50 });
    const next = applyMinigameResult(pet, "left_right", "win");
    assert.ok(next.happiness >= 55 && next.happiness <= 65,
      `happiness after left_right win should be 55–65, got ${next.happiness}`);
  });

  it("left_right lose applies delta of exactly −5", () => {
    const pet = makePet({ happiness: 50 });
    const next = applyMinigameResult(pet, "left_right", "lose");
    assert.equal(next.happiness, 45);
  });

  it("left_right lose clamps at 0 (never negative)", () => {
    const pet = makePet({ happiness: 3 });
    const next = applyMinigameResult(pet, "left_right", "lose");
    assert.ok(next.happiness >= 0,
      `happiness should be clamped at 0, got ${next.happiness}`);
  });

  it("left_right win clamps happiness at 100", () => {
    const pet = makePet({ happiness: 96 });
    const next = applyMinigameResult(pet, "left_right", "win");
    assert.equal(next.happiness, 100);
  });

  // ── higher_lower ───────────────────────────────────────────────────────────

  it("higher_lower win raises happiness by 10–20", () => {
    const pet = makePet({ happiness: 50 });
    const next = applyMinigameResult(pet, "higher_lower", "win");
    assert.ok(next.happiness >= 60 && next.happiness <= 70,
      `happiness after higher_lower win should be 60–70, got ${next.happiness}`);
  });

  it("higher_lower lose applies delta of exactly −5", () => {
    const pet = makePet({ happiness: 50 });
    const next = applyMinigameResult(pet, "higher_lower", "lose");
    assert.equal(next.happiness, 45);
  });

  it("higher_lower lose clamps at 0 (never negative)", () => {
    const pet = makePet({ happiness: 3 });
    const next = applyMinigameResult(pet, "higher_lower", "lose");
    assert.ok(next.happiness >= 0,
      `happiness should be clamped at 0, got ${next.happiness}`);
  });

  it("higher_lower win clamps happiness at 100", () => {
    const pet = makePet({ happiness: 90 });
    const next = applyMinigameResult(pet, "higher_lower", "win");
    assert.equal(next.happiness, 100);
  });

  // Stu retains the vigorous-game bonus; normal games now have a flat cost.

  it("Stu left_right win reduces weight by 3 (PLAY_WEIGHT_LOSS_BONUS)", () => {
    const pet = makePet({ spriteType: "stu", happiness: 50, weight: 40 });
    const next = applyMinigameResult(pet, "left_right", "win");
    assert.equal(next.weight, 37);
  });

  it("Stu left_right lose reduces weight by 3 (PLAY_WEIGHT_LOSS_BONUS)", () => {
    const pet = makePet({ spriteType: "stu", happiness: 50, weight: 40 });
    const next = applyMinigameResult(pet, "left_right", "lose");
    assert.equal(next.weight, 37);
  });

  it("Stu higher_lower win reduces weight by 3 (PLAY_WEIGHT_LOSS_BONUS)", () => {
    const pet = makePet({ spriteType: "stu", happiness: 50, weight: 40 });
    const next = applyMinigameResult(pet, "higher_lower", "win");
    assert.equal(next.weight, 37);
  });

  it("Stu higher_lower lose reduces weight by 3 (PLAY_WEIGHT_LOSS_BONUS)", () => {
    const pet = makePet({ spriteType: "stu", happiness: 50, weight: 40 });
    const next = applyMinigameResult(pet, "higher_lower", "lose");
    assert.equal(next.weight, 37);
  });

  it("coin_flip does NOT change weight (BUGFIX-034)", () => {
    const pet = makePet({ happiness: 50, weight: 40 });
    const next = applyMinigameResult(pet, "coin_flip", "win");
    assert.equal(next.weight, 40);
  });

  it("coin_flip lose does NOT change weight (BUGFIX-034)", () => {
    const pet = makePet({ happiness: 50, weight: 40 });
    const next = applyMinigameResult(pet, "coin_flip", "lose");
    assert.equal(next.weight, 40);
  });

  it("blackjack win / push / lose → happiness +10 / 0 / −10, no weight change", () => {
    const pet = makePet({ happiness: 50, weight: 40 });
    for (const [result, happiness] of [["win", 60], ["push", 50], ["lose", 40]] as const) {
      const next = applyMinigameResult(pet, "blackjack", result);
      assert.equal(next.happiness, happiness, result);
      assert.equal(next.weight, 40, result);
      assert.ok(next.events.includes(`minigame_blackjack_${result}`), result);
    }
  });

  it("fetch (the dog's Coin Flip) uses Coin Flip's rewards and no weight change", () => {
    const pet = makePet({ happiness: 50, weight: 40 });
    const won = applyMinigameResult(pet, "fetch", "win");
    const lost = applyMinigameResult(pet, "fetch", "lose");
    assert.equal(won.happiness, 50);
    assert.equal(lost.happiness, 40);
    assert.equal(won.weight, 40);
    assert.equal(lost.weight, 40);
    assert.ok(won.events.includes("minigame_fetch_win"));
    assert.ok(lost.events.includes("minigame_fetch_lose"));
  });

  it("tug_of_war uses Left / Right's rewards without an extra weight charge", () => {
    const pet = makePet({ happiness: 50, weight: 40 });
    const won = applyMinigameResult(pet, "tug_of_war", "win");
    const lost = applyMinigameResult(pet, "tug_of_war", "lose");
    assert.ok(won.happiness >= 55 && won.happiness <= 65, `got ${won.happiness}`);
    assert.equal(lost.happiness, 45);
    assert.equal(won.weight, 40);
    assert.equal(lost.weight, 40);
    assert.ok(won.events.includes("minigame_tug_of_war_win"));
    assert.ok(lost.events.includes("minigame_tug_of_war_lose"));
  });

  it("boxing uses Left / Right's rewards without an extra weight charge", () => {
    assert.equal(minigameStatsKey("boxing"), "left_right");
    const pet = makePet({ happiness: 50, weight: 40 });
    const won = applyMinigameResult(pet, "boxing", "win");
    const lost = applyMinigameResult(pet, "boxing", "lose");
    assert.ok(won.happiness >= 55 && won.happiness <= 65, `got ${won.happiness}`);
    assert.equal(lost.happiness, 45);
    assert.equal(won.weight, 40);
    assert.equal(lost.weight, 40);
    assert.ok(won.events.includes("minigame_boxing_win"));
    assert.ok(lost.events.includes("minigame_boxing_lose"));
    assert.ok(won.petXp > 0);
  });

  it("laser uses Left / Right's rewards without an extra weight charge", () => {
    assert.equal(minigameStatsKey("laser"), "left_right");
    const pet = makePet({ happiness: 50, weight: 40 });
    const won = applyMinigameResult(pet, "laser", "win");
    const lost = applyMinigameResult(pet, "laser", "lose");
    assert.ok(won.happiness >= 55 && won.happiness <= 65, `got ${won.happiness}`);
    assert.equal(lost.happiness, 45);
    assert.equal(won.weight, 40);
    assert.ok(won.events.includes("minigame_laser_win"));
    assert.ok(lost.events.includes("minigame_laser_lose"));
    assert.ok(won.petXp > 0);
  });

  it("fetch and tug_of_war wins award minigame XP", () => {
    assert.ok(applyMinigameResult(makePet(), "fetch", "win").petXp > 0);
    assert.ok(applyMinigameResult(makePet(), "tug_of_war", "win").petXp > 0);
  });

  it("left_right clamps weight at WEIGHT_MIN (1) (BUGFIX-034)", () => {
    const pet = makePet({ happiness: 50, weight: 1 });
    const next = applyMinigameResult(pet, "left_right", "win");
    assert.equal(next.weight, 1);
  });
});

// ---------------------------------------------------------------------------
// happinessDeltaForMinigame
// ---------------------------------------------------------------------------

describe("happinessDeltaForMinigame", () => {
  it("guess win → 15", () => {
    assert.equal(happinessDeltaForMinigame("guess", "win"), 15);
  });

  it("guess lose → 5", () => {
    assert.equal(happinessDeltaForMinigame("guess", "lose"), 5);
  });

  it("memory win → 20", () => {
    assert.equal(happinessDeltaForMinigame("memory", "win"), 20);
  });

  it("memory lose → 5", () => {
    assert.equal(happinessDeltaForMinigame("memory", "lose"), 5);
  });

  // ── left_right ─────────────────────────────────────────────────────────────

  it("left_right win → between 5 and 15 inclusive", () => {
    const delta = happinessDeltaForMinigame("left_right", "win");
    assert.ok(delta >= 5 && delta <= 15,
      `left_right win delta should be 5–15, got ${delta}`);
  });

  it("left_right win result is always a positive integer", () => {
    for (let i = 0; i < 20; i++) {
      const delta = happinessDeltaForMinigame("left_right", "win");
      assert.ok(Number.isInteger(delta) && delta > 0,
        `expected positive integer, got ${delta}`);
    }
  });

  it("left_right lose → exactly −5", () => {
    assert.equal(happinessDeltaForMinigame("left_right", "lose"), -5);
  });

  // ── higher_lower ───────────────────────────────────────────────────────────

  it("higher_lower win → between 10 and 20 inclusive", () => {
    const delta = happinessDeltaForMinigame("higher_lower", "win");
    assert.ok(delta >= 10 && delta <= 20,
      `higher_lower win delta should be 10–20, got ${delta}`);
  });

  it("higher_lower win result is always a positive integer", () => {
    for (let i = 0; i < 20; i++) {
      const delta = happinessDeltaForMinigame("higher_lower", "win");
      assert.ok(Number.isInteger(delta) && delta > 0,
        `expected positive integer, got ${delta}`);
    }
  });

  it("higher_lower lose → exactly −5", () => {
    assert.equal(happinessDeltaForMinigame("higher_lower", "lose"), -5);
  });

  // ── coin_flip ──────────────────────────────────────────────────────────────

  it("coin_flip win → exactly 0", () => {
    assert.equal(happinessDeltaForMinigame("coin_flip", "win"), 0);
  });

  it("coin_flip lose → exactly −10", () => {
    assert.equal(happinessDeltaForMinigame("coin_flip", "lose"), -10);
  });

  // ── blackjack (Stu) ────────────────────────────────────────────────────────

  it("blackjack win → +10, push → 0, lose → −10", () => {
    assert.equal(happinessDeltaForMinigame("blackjack", "win"), 10);
    assert.equal(happinessDeltaForMinigame("blackjack", "push"), 0);
    assert.equal(happinessDeltaForMinigame("blackjack", "lose"), -10);
  });

  it("boss_battle win → +10, lose → −5", () => {
    assert.equal(happinessDeltaForMinigame("boss_battle", "win"), 10);
    assert.equal(happinessDeltaForMinigame("boss_battle", "lose"), -5);
  });
});

// ---------------------------------------------------------------------------
// sleep / wake
// ---------------------------------------------------------------------------

describe("sleep", () => {
  it("sets sleeping to true", () => {
    const pet = makePet({ sleeping: false, energy: 39 });
    const next = sleep(pet);
    assert.equal(next.sleeping, true);
  });

  it("emits fell_asleep event", () => {
    const pet = makePet({ sleeping: false, energy: 39 });
    const next = sleep(pet);
    assert.ok(next.events.includes("fell_asleep"));
  });

  it("is a no-op when already sleeping", () => {
    const pet = makePet({ sleeping: true });
    const next = sleep(pet);
    assert.equal(next.sleeping, true);
    assert.ok(next.events.includes("already_sleeping"));
  });

  it("allows sleep at zero and just below 40 energy", () => {
    for (const energy of [0, 39, 39.9]) {
      const next = sleep(makePet({ energy, consecutiveSnacks: 2 }));
      assert.equal(next.sleeping, true);
      assert.equal(next.energy, energy);
      assert.equal(next.consecutiveSnacks, 0);
    }
  });

  it("refuses sleep at 40 or above without resetting care or granting XP", () => {
    for (const energy of [40, 41, 100]) {
      const pet = makePet({ energy, consecutiveSnacks: 2, careMistakes: 3,
        activeAttentionCall: "low_energy", attentionCallActiveTicks: 7 });
      const next = sleep(pet);
      assert.equal(next.sleeping, false);
      assert.deepEqual(next.events, ["sleep_refused_high_energy"]);
      assert.equal(next.energy, energy);
      assert.equal(next.consecutiveSnacks, 2);
      assert.equal(next.careMistakes, 3);
      assert.equal(next.activeAttentionCall, "low_energy");
      assert.equal(next.attentionCallActiveTicks, 7);
      assert.equal(next.petXp, pet.petXp);
      assert.deepEqual(next.trainer, pet.trainer);
    }
  });
});

describe("wake", () => {
  it("sets sleeping to false", () => {
    const pet = makePet({ sleeping: true });
    const next = wake(pet);
    assert.equal(next.sleeping, false);
  });

  it("ageDays is unchanged after wake (ageDays is driven by dayTimer in tick)", () => {
    const pet = makePet({ sleeping: true, ageDays: 3 });
    const next = wake(pet);
    assert.equal(next.ageDays, 3);
  });

  it("emits woke_up event", () => {
    const pet = makePet({ sleeping: true });
    const next = wake(pet);
    assert.ok(next.events.includes("woke_up"));
  });

  it("is a no-op when already awake", () => {
    const pet = makePet({ sleeping: false });
    const next = wake(pet);
    assert.equal(next.sleeping, false);
    assert.ok(next.events.includes("already_awake"));
  });
});

// ---------------------------------------------------------------------------
// clean
// ---------------------------------------------------------------------------

describe("clean", () => {
  it("sets poops to 0", () => {
    const pet = makePet({ poops: 3 });
    const next = clean(pet);
    assert.equal(next.poops, 0);
  });

  it("resets ticksSinceLastPoop to 0", () => {
    const pet = makePet({ poops: 3, ticksSinceLastPoop: 100 });
    const next = clean(pet);
    assert.equal(next.ticksSinceLastPoop, 0);
  });

  it("emits cleaned event", () => {
    const pet = makePet({ poops: 2 });
    const next = clean(pet);
    assert.ok(next.events.includes("cleaned"));
  });

  it("is a no-op when already clean", () => {
    const pet = makePet({ poops: 0 });
    const next = clean(pet);
    assert.equal(next.poops, 0);
    assert.ok(next.events.includes("already_clean"));
  });
});

// ---------------------------------------------------------------------------
// giveMedicine
// ---------------------------------------------------------------------------

describe("giveMedicine", () => {
  it("does not change health (medicine no longer boosts health)", () => {
    const pet = makePet({ sick: true, health: 50 });
    const next = giveMedicine(pet);
    assert.equal(next.health, 50);
  });

  it("increments medicineDosesGiven", () => {
    const pet = makePet({ sick: true, medicineDosesGiven: 0 });
    const next = giveMedicine(pet);
    assert.equal(next.medicineDosesGiven, 1);
  });

  it("cures after 3 doses", () => {
    let pet = makePet({ sick: true, medicineDosesGiven: 0, health: 50 });
    pet = giveMedicine(pet); // dose 1
    pet = giveMedicine(pet); // dose 2
    pet = giveMedicine(pet); // dose 3
    assert.equal(pet.sick, false);
    assert.ok(pet.events.includes("cured"));
  });

  it("cures in one dose when the host asks for one (the phone)", () => {
    const pet = giveMedicine(makePet({ sick: true, medicineDosesGiven: 0, health: 50 }), 1);
    assert.equal(pet.sick, false);
    assert.ok(pet.events.includes("cured"));
    assert.equal(pet.medicineDosesGiven, 0);
  });

  it("resets medicineDosesGiven to 0 after cure", () => {
    let pet = makePet({ sick: true, medicineDosesGiven: 2, health: 50 });
    pet = giveMedicine(pet);
    assert.equal(pet.medicineDosesGiven, 0);
  });

  it("resets consecutiveSnacks to 0 after cure", () => {
    let pet = makePet({ sick: true, medicineDosesGiven: 2, consecutiveSnacks: 3 });
    pet = giveMedicine(pet);
    assert.equal(pet.consecutiveSnacks, 0);
  });

  it("does not reset consecutiveSnacks before the cure (partial dose)", () => {
    const pet = makePet({ sick: true, medicineDosesGiven: 0, consecutiveSnacks: 3 });
    const next = giveMedicine(pet);
    assert.equal(next.consecutiveSnacks, 3);
  });

  it("emits medicine_given event", () => {
    const pet = makePet({ sick: true });
    const next = giveMedicine(pet);
    assert.ok(next.events.includes("medicine_given"));
  });

  it("is a no-op when pet is not sick", () => {
    const pet = makePet({ sick: false, health: 80 });
    const next = giveMedicine(pet);
    assert.equal(next.health, 80);
    assert.ok(next.events.includes("medicine_not_needed"));
  });

  it("health is unchanged (no longer boosted by medicine)", () => {
    const pet = makePet({ sick: true, health: 90 });
    const next = giveMedicine(pet);
    assert.equal(next.health, 90);
  });
});

// ---------------------------------------------------------------------------
// scold / praise
// ---------------------------------------------------------------------------

describe("scold", () => {
  it("increases discipline by 10", () => {
    const pet = makePet({ discipline: 40 });
    const next = scold(pet);
    assert.equal(next.discipline, 50);
  });

  it("emits scolded event", () => {
    const pet = makePet();
    const next = scold(pet);
    assert.ok(next.events.includes("scolded"));
  });

  it("clamps discipline at 100", () => {
    const pet = makePet({ discipline: 95 });
    const next = scold(pet);
    assert.equal(next.discipline, 100);
  });
});

describe("praise", () => {
  it("increases discipline by 10", () => {
    const pet = makePet({ discipline: 40 });
    const next = praise(pet);
    assert.equal(next.discipline, 50);
  });

  it("emits praised event", () => {
    const pet = makePet();
    const next = praise(pet);
    assert.ok(next.events.includes("praised"));
  });

  it("refuses while sick, so a sick pet can't start a break nap", () => {
    const pet = makePet({ sick: true, discipline: 40, activeAttentionCall: "break" });
    const next = praise(pet);
    assert.deepEqual(next.events, ["praise_refused_sick"]);
    assert.equal(next.discipline, 40);
    assert.equal(next.activeAttentionCall, "break");
    assert.equal(next.breakNapTicksRemaining, 0);
    assert.equal(next.sleeping, false);
  });
});

// ---------------------------------------------------------------------------
// applyCodeActivity
// ---------------------------------------------------------------------------

describe("applyCodeActivity", () => {
  it("increases happiness by 8", () => {
    const pet = makePet({ happiness: 50 });
    const next = applyCodeActivity(pet);
    assert.equal(next.happiness, 58);
  });

  it("increases discipline by 2", () => {
    const pet = makePet({ discipline: 50 });
    const next = applyCodeActivity(pet);
    assert.equal(next.discipline, 52);
  });

  it("emits code_activity_rewarded event", () => {
    const pet = makePet();
    const next = applyCodeActivity(pet);
    assert.ok(next.events.includes("code_activity_rewarded"));
  });

  it("clamps happiness at 100", () => {
    const pet = makePet({ happiness: 98 });
    const next = applyCodeActivity(pet);
    assert.equal(next.happiness, 100);
  });
});

// ---------------------------------------------------------------------------
// applyCommitActivity
// ---------------------------------------------------------------------------

describe("applyCommitActivity", () => {
  it("increases happiness by 15", () => {
    const pet = makePet({ happiness: 50 });
    const next = applyCommitActivity(pet);
    assert.equal(next.happiness, 65);
  });

  it("increases discipline by 2", () => {
    const pet = makePet({ discipline: 50 });
    const next = applyCommitActivity(pet);
    assert.equal(next.discipline, 52);
  });

  it("emits commit_activity_rewarded event", () => {
    const pet = makePet();
    const next = applyCommitActivity(pet);
    assert.ok(next.events.includes("commit_activity_rewarded"));
  });

  it("clamps happiness at 100", () => {
    const pet = makePet({ happiness: 90 });
    const next = applyCommitActivity(pet);
    assert.equal(next.happiness, 100);
  });

  it("COMMIT_ACTIVITY_THROTTLE_SECONDS is 300", () => {
    assert.equal(COMMIT_ACTIVITY_THROTTLE_SECONDS, 300);
  });
});

// ---------------------------------------------------------------------------
// promoteToSenior
// ---------------------------------------------------------------------------

describe("promoteToSenior", () => {
  it("transitions adult to senior", () => {
    const pet = makePet({ stage: "adult" });
    const next = promoteToSenior(pet);
    assert.equal(next.stage, "senior");
  });

  it("emits evolved_to_senior event", () => {
    const pet = makePet({ stage: "adult" });
    const next = promoteToSenior(pet);
    assert.ok(next.events.includes("evolved_to_senior"));
  });

  it("resets ticksAlive and care accumulators", () => {
    const pet = makePet({
      stage: "adult",
      ticksAlive: 5000,
      careScoreHungerSum: 9000,
      careScoreTicks: 100,
    });
    const next = promoteToSenior(pet);
    assert.equal(next.ticksAlive, 0);
    assert.equal(next.careScoreHungerSum, 0);
    assert.equal(next.careScoreTicks, 0);
  });

  it("assigns a character string", () => {
    const pet = makePet({ stage: "adult" });
    const next = promoteToSenior(pet);
    assert.ok(typeof next.character === "string" && next.character.length > 0);
  });

  it("throws when called on a non-adult pet", () => {
    const pet = makePet({ stage: "teen" });
    assert.throws(() => promoteToSenior(pet), /adult/);
  });
});

// ---------------------------------------------------------------------------
// rollOldAgeDeath
// ---------------------------------------------------------------------------

describe("rollOldAgeDeath", () => {
  // Death is only rolled after a day with sickness, at K × the base chance (capped at 1).
  const K = OLD_AGE_SICK_DAY_DEATH_MULTIPLIER;
  const sickSenior = (over: Partial<PetState>) => makePet({ stage: "senior", wasSickToday: true, ...over });
  const perfectStats = { discipline: 100, weight: 40, careScoreHappinessSum: 10000, careScoreTicks: 100 };
  const worstStats = { discipline: 0, weight: 1, careScoreHappinessSum: 0, careScoreTicks: 1,
    lifetimeCareMistakes: CARE_MISTAKE_OLD_AGE_SATURATE };

  it("returns unchanged state for non-senior pets", () => {
    const pet = makePet({ stage: "adult", ageDays: 400, wasSickToday: true });
    const next = rollOldAgeDeath(pet, 0);          // random=0 guarantees a hit if guards pass
    assert.equal(next, pet);                        // same reference = no-op
  });

  it("returns unchanged state when ageDays < 365", () => {
    const pet = sickSenior({ ageDays: 364 });
    assert.equal(rollOldAgeDeath(pet, 0), pet);
  });

  it("never rolls when the pet was not sick at any point in the day", () => {
    const pet = makePet({ stage: "senior", ageDays: OLD_AGE_DEATH_PEAK_AGE_DAYS, wasSickToday: false, ...worstStats });
    assert.equal(rollOldAgeDeath(pet, 0), pet);
  });

  it("kills the pet when random < chance", () => {
    const next = rollOldAgeDeath(sickSenior({ ageDays: 365 }), 0);
    assert.equal(next.alive, false);
    assert.ok(next.events.includes("died_of_old_age"));
  });

  it("spares the pet when random >= chance", () => {
    const pet = sickSenior({ ageDays: 365 });
    assert.equal(rollOldAgeDeath(pet, 0.9999), pet);   // same reference = no-op
  });

  it("death chance is K × computeOldAgeDeathChance", () => {
    const pet = sickSenior({ ageDays: 730, discipline: 70, weight: 40,
      careScoreHappinessSum: 6000, careScoreTicks: 100 });
    const chance = K * computeOldAgeDeathChance(pet);
    assert.ok(chance > 0 && chance < 1);
    assert.equal(rollOldAgeDeath(pet, chance * 0.999).alive, false);
    assert.equal(rollOldAgeDeath(pet, chance * 1.001), pet);
  });

  it("higher average happiness produces lower death chance than lower average happiness", () => {
    const base = { ageDays: 365, discipline: 50, weight: 40, careScoreTicks: 100 };
    const happyPet = sickSenior({ ...base, careScoreHappinessSum: 9000 });   // avg = 90
    const sadPet   = sickSenior({ ...base, careScoreHappinessSum: 1000 });   // avg = 10
    const happyChance = K * computeOldAgeDeathChance(happyPet);
    const sadChance   = K * computeOldAgeDeathChance(sadPet);
    assert.ok(sadChance > happyChance);
    const midRandom = (happyChance + sadChance) / 2;
    assert.equal(rollOldAgeDeath(happyPet, midRandom), happyPet);
    assert.equal(rollOldAgeDeath(sadPet,   midRandom).alive, false);
  });

  it("weight outside healthy zone increases death chance vs inside zone", () => {
    const base = { ageDays: 365, discipline: 50, careScoreHappinessSum: 5000, careScoreTicks: 100 };
    const healthyPet = sickSenior({ ...base, weight: 40 });
    const thinPet    = sickSenior({ ...base, weight: 1 });
    const fatPet     = sickSenior({ ...base, weight: 99 });
    const healthyChance = K * computeOldAgeDeathChance(healthyPet);
    const extremeChance = K * computeOldAgeDeathChance(thinPet);
    assert.ok(extremeChance > healthyChance);
    const midRandom = (healthyChance + extremeChance) / 2;
    assert.equal(rollOldAgeDeath(healthyPet, midRandom), healthyPet);
    assert.equal(rollOldAgeDeath(thinPet,    midRandom).alive, false);
    assert.equal(rollOldAgeDeath(fatPet,     midRandom).alive, false);
  });

  it("higher discipline produces lower death chance than lower discipline", () => {
    const base = { ageDays: 365, weight: 40, careScoreHappinessSum: 5000, careScoreTicks: 100 };
    const disciplined = sickSenior({ ...base, discipline: 100 });
    const unruly      = sickSenior({ ...base, discipline: 0 });
    const disciplinedChance = K * computeOldAgeDeathChance(disciplined);
    const unrulyChance      = K * computeOldAgeDeathChance(unruly);
    assert.ok(unrulyChance > disciplinedChance);
    const midRandom = (disciplinedChance + unrulyChance) / 2;
    assert.equal(rollOldAgeDeath(disciplined, midRandom), disciplined);
    assert.equal(rollOldAgeDeath(unruly,      midRandom).alive, false);
  });

  it("base chance is exactly BASE when all factors are 0; the roll uses K × BASE", () => {
    const perfect = sickSenior({ ageDays: 365, ...perfectStats });
    assert.equal(computeOldAgeDeathChance(perfect), OLD_AGE_DEATH_BASE_CHANCE_PER_DAY);
    const chance = K * OLD_AGE_DEATH_BASE_CHANCE_PER_DAY;   // 0.01
    assert.equal(rollOldAgeDeath(perfect, chance - 0.0001).alive, false);
    assert.equal(rollOldAgeDeath(perfect, chance + 0.0001), perfect);
  });

  it("base chance is BASE × (1 + MULTIPLIER) when all factors are 1; the roll uses K × that", () => {
    const worst = sickSenior({ ageDays: 365, ...worstStats });
    const baseMax = OLD_AGE_DEATH_BASE_CHANCE_PER_DAY * (1 + OLD_AGE_DEATH_RISK_MULTIPLIER);
    assert.ok(Math.abs(computeOldAgeDeathChance(worst) - baseMax) < 1e-12);
    assert.equal(rollOldAgeDeath(worst, K * baseMax - 0.001).alive, false);
    assert.equal(rollOldAgeDeath(worst, K * baseMax + 0.001), worst);
  });

  it("SENIOR_NATURAL_DEATH_AGE_DAYS is 365", () => {
    assert.equal(SENIOR_NATURAL_DEATH_AGE_DAYS, 365);
  });

  it("chance at mid-range age (day 1095) is greater than at onset (day 365) for perfect stats", () => {
    const onsetPerfect  = sickSenior({ ageDays: 365,  ...perfectStats });   // K × 0.001  = 0.01
    const midAgePerfect = sickSenior({ ageDays: 1095, ...perfectStats });   // K × 0.0255 = 0.255
    const midRandom = 0.02;
    assert.equal(rollOldAgeDeath(onsetPerfect,  midRandom), onsetPerfect);
    assert.equal(rollOldAgeDeath(midAgePerfect, midRandom).alive, false);
  });

  it("at peak age (day 1825) with perfect stats, base chance equals OLD_AGE_DEATH_PEAK_BEST_CARE_CHANCE", () => {
    const perfect = sickSenior({ ageDays: 1825, ...perfectStats });
    assert.ok(Math.abs(computeOldAgeDeathChance(perfect) - OLD_AGE_DEATH_PEAK_BEST_CARE_CHANCE) < 1e-12);
    const chance = K * OLD_AGE_DEATH_PEAK_BEST_CARE_CHANCE;   // 0.5
    assert.equal(rollOldAgeDeath(perfect, chance - 0.001).alive, false);
    assert.equal(rollOldAgeDeath(perfect, chance + 0.001), perfect);
  });

  it("at peak age (day 1825) with worst stats, the roll is capped at certain death", () => {
    const worst = sickSenior({ ageDays: 1825, ...worstStats });
    assert.ok(Math.abs(computeOldAgeDeathChance(worst) - OLD_AGE_DEATH_PEAK_WORST_CARE_CHANCE) < 1e-12);
    assert.equal(rollOldAgeDeath(worst, 0.9999).alive, false);
  });

  it("chance is capped at peak values for ageDays beyond OLD_AGE_DEATH_PEAK_AGE_DAYS", () => {
    const peakPerfect   = sickSenior({ ageDays: OLD_AGE_DEATH_PEAK_AGE_DAYS, ...perfectStats });
    const beyondPerfect = sickSenior({ ageDays: OLD_AGE_DEATH_PEAK_AGE_DAYS + 200, ...perfectStats });
    assert.equal(computeOldAgeDeathChance(beyondPerfect), computeOldAgeDeathChance(peakPerfect));
  });

  it("perfect care survives from day 365 to day 730 about 50% of the time (old-age sickness only)", () => {
    // Each boundary: death roll if sick the day before, then the 3x sickness roll.
    // The illness is cured within the day, so only a fresh old-age illness opens the gate.
    let survival = 1;
    let sickChancePrevDay = 0;
    for (let day = 365; day < 730; day++) {
      const base = computeOldAgeDeathChance(makePet({ stage: "senior", ageDays: day, ...perfectStats }));
      survival *= 1 - sickChancePrevDay * Math.min(1, K * base);
      sickChancePrevDay = OLD_AGE_SICK_CHANCE_MULTIPLIER * base;
    }
    assert.ok(Math.abs(survival - 0.5) < 0.01, `survival ${survival}`);
  });
});

// ---------------------------------------------------------------------------
// wasSickToday — the old-age death gate
// ---------------------------------------------------------------------------

describe("wasSickToday", () => {
  it("is set when a tick runs while the pet is sick", () => {
    const next = tick(makePet({ sick: true, wasSickToday: false, ticksAlive: 1 }), false, false, NO_CALLS);
    assert.equal(next.wasSickToday, true);
  });

  it("stays false for a healthy pet within the same day", () => {
    const next = tick(makePet({ sick: false, wasSickToday: false, ticksAlive: 1 }), false, false, NO_CALLS);
    assert.equal(next.wasSickToday, false);
  });

  it("is set when snacks make the pet sick", () => {
    const pet = makePet({ snacksOnFloor: 1, consecutiveSnacks: 100, wasSickToday: false });
    const next = consumeSnack(pet);
    assert.equal(next.sick, true);
    assert.equal(next.wasSickToday, true);
  });

  it("stays set after medicine cures the pet", () => {
    let pet = makePet({ sick: true, wasSickToday: true });
    for (let i = 0; i < 3; i++) { pet = giveMedicine(pet); }
    assert.equal(pet.sick, false);
    assert.equal(pet.wasSickToday, true);
  });

  // ticksAlive 59 → 60 is an aging tick; dayTimer crosses into the next whole day.
  const atBoundary = (over: Partial<PetState>) => {
    const age = SENIOR_NATURAL_DEATH_AGE_DAYS + 10;
    return makePet({ stage: "senior", ticksAlive: 59, ageDays: age, dayTimer: age + 0.99999,
      discipline: 100, weight: 40, careScoreHappinessSum: 10000, careScoreTicks: 100, ...over });
  };
  const withRandom = <T>(value: number, fn: () => T): T => {
    const original = Math.random;
    Math.random = () => value;
    try { return fn(); } finally { Math.random = original; }
  };

  it("a healthy senior is never killed at a day boundary, even with random = 0", () => {
    const next = withRandom(0, () => tick(atBoundary({ wasSickToday: false }), false, false, NO_CALLS));
    assert.equal(next.alive, true);
  });

  it("a senior that was sick earlier in the day can die at the boundary", () => {
    const next = withRandom(0, () => tick(atBoundary({ wasSickToday: true }), false, false, NO_CALLS));
    assert.equal(next.alive, false);
    assert.ok(next.events.includes("died_of_old_age"));
  });

  it("resets to the current sick state at a day boundary", () => {
    const healthy = withRandom(0.9999, () => tick(atBoundary({ wasSickToday: true, sick: false }), false, false, NO_CALLS));
    assert.equal(healthy.alive, true);
    assert.equal(healthy.wasSickToday, false);
    const stillSick = withRandom(0.9999, () => tick(atBoundary({ wasSickToday: true, sick: true }), false, false, NO_CALLS));
    assert.equal(stillSick.wasSickToday, true);
  });

  it("an old-age illness rolled at the boundary counts for the new day", () => {
    // No death roll (flag false). Worst care at day 375 has base ≈ 0.0106, so the
    // sickness chance is ≈ 0.032 and random = 0.02 makes the pet sick.
    const pet = atBoundary({ wasSickToday: false, discipline: 0, weight: 1, careScoreHappinessSum: 0,
      careScoreTicks: 1, lifetimeCareMistakes: CARE_MISTAKE_OLD_AGE_SATURATE });
    const next = withRandom(0.02, () => tick(pet, false, false, NO_CALLS));
    assert.equal(next.alive, true);
    assert.equal(next.sick, true);
    assert.ok(next.events.includes("became_sick_old_age"));
    assert.equal(next.wasSickToday, true);
  });

  it("an idle day boundary skips the rolls but still resets the flag", () => {
    const next = withRandom(0, () => tick(atBoundary({ wasSickToday: true, sick: false }), true, false, NO_CALLS));
    assert.equal(next.alive, true);
    assert.equal(next.wasSickToday, false);
  });

  it("round-trips through save/load, and old saves default to the sick state", () => {
    const pet = makePet({ wasSickToday: true, sick: false });
    assert.equal(deserialiseState(serialiseState(pet)).wasSickToday, true);
    const legacy = serialiseState(makePet({ sick: true }));
    delete legacy["wasSickToday"];
    assert.equal(deserialiseState(legacy).wasSickToday, true);
    const legacyHealthy = serialiseState(makePet({ sick: false }));
    delete legacyHealthy["wasSickToday"];
    assert.equal(deserialiseState(legacyHealthy).wasSickToday, false);
  });
});

// ---------------------------------------------------------------------------
// rollOldAgeSickness
// ---------------------------------------------------------------------------

describe("rollOldAgeSickness", () => {
  it("returns unchanged state for non-senior pets", () => {
    const pet = makePet({ stage: "adult", ageDays: 400 });
    assert.equal(rollOldAgeSickness(pet, 0), pet);
  });

  it("returns unchanged state when ageDays < 365", () => {
    const pet = makePet({ stage: "senior", ageDays: 364 });
    assert.equal(rollOldAgeSickness(pet, 0), pet);
  });

  it("returns unchanged state when already sick", () => {
    const pet = makePet({ stage: "senior", ageDays: 365, sick: true });
    assert.equal(rollOldAgeSickness(pet, 0), pet);
  });

  it("makes the pet sick when random < chance", () => {
    const pet = makePet({ stage: "senior", ageDays: 365 });
    const next = rollOldAgeSickness(pet, 0);   // random=0 always < any positive chance
    assert.equal(next.sick, true);
    assert.ok(next.events.includes("became_sick_old_age"));
  });

  it("leaves the pet healthy when random >= chance", () => {
    const pet = makePet({ stage: "senior", ageDays: 365 });
    assert.equal(rollOldAgeSickness(pet, 0.9999), pet);
  });

  it("sickness chance is OLD_AGE_SICK_CHANCE_MULTIPLIER × death chance at onset with perfect stats", () => {
    const perfect = makePet({ stage: "senior", ageDays: 365,
      discipline: 100, weight: 40,
      careScoreHappinessSum: 10000, careScoreTicks: 100 });
    // onset, riskScore=0 → deathChance = 0.001; sickChance = 3 × 0.001 = 0.003
    const sickChance = OLD_AGE_SICK_CHANCE_MULTIPLIER * OLD_AGE_DEATH_BASE_CHANCE_PER_DAY;
    assert.equal(rollOldAgeSickness(perfect, sickChance - 0.0001).sick, true);
    assert.equal(rollOldAgeSickness(perfect, sickChance), perfect);
  });

  it("sickness chance is OLD_AGE_SICK_CHANCE_MULTIPLIER × peak worst-care death chance at peak age", () => {
    const worst = makePet({ stage: "senior", ageDays: 1825,
      discipline: 0, weight: 1,
      careScoreHappinessSum: 0, careScoreTicks: 1,
      lifetimeCareMistakes: CARE_MISTAKE_OLD_AGE_SATURATE });  // mistakesFactor=1 → riskScore=1
    // ageFactor=1, riskScore=1 → deathChance = 0.10; sickChance = 3 × 0.10 = 0.30
    const sickChance = OLD_AGE_SICK_CHANCE_MULTIPLIER * OLD_AGE_DEATH_PEAK_WORST_CARE_CHANCE;
    assert.equal(rollOldAgeSickness(worst, sickChance - 0.001).sick, true);
    assert.equal(rollOldAgeSickness(worst, sickChance), worst);
  });

  it("sick chance at mid-range age (day 1095) is between onset and peak values", () => {
    const perfect = makePet({ stage: "senior", ageDays: 1095,
      discipline: 100, weight: 40,
      careScoreHappinessSum: 10000, careScoreTicks: 100 });
    // ageFactor=0.5, riskScore=0 → deathChance ≈ 0.0255; sickChance ≈ 0.0765
    // 0.003 (onset sick threshold) < 0.0765 < 0.15 (peak sick threshold)
    assert.equal(rollOldAgeSickness(perfect, 0.005).sick, true);   // above onset, but below mid-age
    assert.equal(rollOldAgeSickness(perfect, 0.080), perfect);     // above mid-age threshold
  });
});

// ---------------------------------------------------------------------------
// applyOfflineDecay
// ---------------------------------------------------------------------------

describe("applyOfflineDecay", () => {
  it("decreases hunger and happiness for elapsed time", () => {
    const pet = makePet({ hunger: 80, happiness: 80 });
    // 100 seconds offline ≈ 16 ticks of decay
    const next = applyOfflineDecay(pet, 100);
    assert.ok(next.hunger < 80, "hunger should decrease");
    assert.ok(next.happiness < 80, "happiness should decrease");
  });

  it("caps hunger loss at 60% of current value", () => {
    const pet = makePet({ hunger: 50, happiness: 50 });
    // Extremely long time offline
    const next = applyOfflineDecay(pet, 999999);
    // Max loss = floor(50 * 0.60) = 30, so hunger >= 50 - 30 = 20
    assert.ok(next.hunger >= 20, `hunger should be at least 20, got ${next.hunger}`);
  });

  it("caps happiness loss at 60% of current value", () => {
    const pet = makePet({ hunger: 50, happiness: 50 });
    const next = applyOfflineDecay(pet, 999999);
    assert.ok(next.happiness >= 20, `happiness should be at least 20, got ${next.happiness}`);
  });

  it("is a no-op for elapsed <= 0", () => {
    const pet = makePet({ hunger: 80 });
    const next = applyOfflineDecay(pet, 0);
    assert.equal(next, pet);
  });

  it("is a no-op if pet is dead", () => {
    const pet = makePet({ alive: false, hunger: 80 });
    const next = applyOfflineDecay(pet, 3600);
    assert.equal(next, pet);
  });

  it("applies faster decay for bytebug (higher hunger multiplier)", () => {
    const codeling = hatchedPet("A", "codeling");
    const bytebug = hatchedPet("B", "bytebug");
    const nextCodeling = applyOfflineDecay({ ...codeling, hunger: 80 } as PetState, 100);
    const nextBytebug = applyOfflineDecay({ ...bytebug, hunger: 80 } as PetState, 100);
    assert.ok(
      nextBytebug.hunger < nextCodeling.hunger,
      "bytebug should lose more hunger offline"
    );
  });
});

// ---------------------------------------------------------------------------
// computeCareScore
// ---------------------------------------------------------------------------

describe("computeCareScore", () => {
  it("returns 0.5 when no ticks have been accumulated", () => {
    const pet = makePet({ careScoreTicks: 0 });
    assert.equal(computeCareScore(pet), 0.5);
  });

  it("returns a higher score for a well-fed, happy, healthy pet", () => {
    const wellCared = makePet({
      careScoreTicks: 100,
      careScoreHungerSum: 8000,    // average 80
      careScoreHappinessSum: 8000, // average 80
      careScoreHealthSum: 9000,    // average 90
      discipline: 90,
      poops: 0,
    });
    const neglected = makePet({
      careScoreTicks: 100,
      careScoreHungerSum: 1000,    // average 10
      careScoreHappinessSum: 1000, // average 10
      careScoreHealthSum: 2000,    // average 20
      discipline: 10,
      poops: 3,
    });
    assert.ok(
      computeCareScore(wellCared) > computeCareScore(neglected),
      "well-cared pet should have higher care score"
    );
  });

  it("returns a value in the range 0.0–1.0", () => {
    const pet = makePet({
      careScoreTicks: 50,
      careScoreHungerSum: 4000,
      careScoreHappinessSum: 4000,
      careScoreHealthSum: 4500,
      discipline: 50,
      poops: 0,
    });
    const score = computeCareScore(pet);
    assert.ok(score >= 0.0 && score <= 1.0, `score ${score} out of range`);
  });
});

// ---------------------------------------------------------------------------
// serialiseState / deserialiseState (round-trip)
// ---------------------------------------------------------------------------

describe("serialiseState / deserialiseState", () => {
  it("round-trips a pet state without loss", () => {
    const original = createPet("RoundTrip", "pixelpup");
    const serialised = serialiseState(original);
    const restored = deserialiseState(serialised);
    assert.equal(restored.name, original.name);
    assert.equal(restored.petType, original.petType);

    assert.equal(restored.hunger, original.hunger);
    assert.equal(restored.happiness, original.happiness);
    assert.equal(restored.discipline, original.discipline);
    assert.equal(restored.energy, original.energy);
    assert.equal(restored.health, original.health);
    assert.equal(restored.stage, original.stage);
    assert.equal(restored.alive, original.alive);
    assert.equal(restored.sick, original.sick);
    assert.equal(restored.sleeping, original.sleeping);
  });

  it("deserialiseState fills in defaults for missing fields", () => {
    const minimal: Record<string, unknown> = { name: "Ghost" };
    const pet = deserialiseState(minimal);
    assert.equal(pet.name, "Ghost");
    assert.equal(pet.petType, "codeling");

    assert.equal(pet.hunger, 50);
    assert.equal(pet.alive, true);
  });

  it("serialiseState includes derived fields for the webview", () => {
    const pet = createPet("Test", "codeling");
    const serialised = serialiseState(pet);
    assert.ok("mood" in serialised);
    assert.ok("sprite" in serialised);
    assert.ok("careScore" in serialised);
  });
});

// ---------------------------------------------------------------------------
// Integration: sleep-scoped food allowances and weight balance
// ---------------------------------------------------------------------------

describe("integration — food and sleep balance", () => {
  for (const [spriteType, mealHunger, snackHunger] of [["cat", 15, 5], ["stu", 10, 2]] as const) {
    it(`${spriteType}: meal and snack hunger gains persist, with unchanged weights and allowances`, () => {
      const original = makePet({ spriteType, hunger: 20, weight: 10 });
      const meal = deserialiseState(serialiseState(feedMeal(original)));
      assert.equal(meal.hunger, 20 + mealHunger);
      assert.equal(meal.weight, spriteType === "stu" ? 14 : 15);
      assert.equal(meal.mealsGivenThisCycle, 1);
      const snack = deserialiseState(serialiseState(consumeSnack(startSnack(meal))));
      assert.equal(snack.hunger, 20 + mealHunger + snackHunger);
      assert.equal(snack.weight, spriteType === "stu" ? 16 : 18);
      assert.equal(snack.snacksGivenThisCycle, 1);
      assert.equal(feedMeal({ ...original, hunger: 99 }).hunger, 100);
      assert.equal(consumeSnack(startSnack({ ...original, hunger: 99 })).hunger, 100);
    });

    it(`${spriteType}: two snacks then ordinary Praise avoids sickness without replenishing snacks`, () => {
      let pet = makePet({ spriteType, mealsGivenThisCycle: 1 });
      const snackCap = spriteType === "stu" ? 15 : 7;
      for (let i = 1; i <= snackCap; i++) {
        pet = consumeSnack(startSnack(pet));
        assert.equal(pet.sick, false, `snack ${i}`);
        assert.equal(pet.snacksGivenThisCycle, i);
        if (i % 2 === 0) {
          const energy = pet.energy;
          const weight = pet.weight;
          pet = deserialiseState(serialiseState(praise(pet)));
          assert.equal(pet.consecutiveSnacks, 0);
          assert.equal(pet.snacksGivenThisCycle, i);
          assert.equal(pet.mealsGivenThisCycle, 1);
          assert.equal(pet.energy, energy);
          assert.equal(pet.weight, weight);
        }
      }
      assert.ok(startSnack(pet).events.includes("snack_refused"));
    });
  }

  for (const activeAttentionCall of [null, "gift", "unhappiness", "break"] as const) {
    it(`Praise resets the streak with ${activeAttentionCall ?? "no"} call and does not refill food`, () => {
      const next = praise(makePet({ activeAttentionCall, consecutiveSnacks: 2,
        mealsGivenThisCycle: 3, snacksGivenThisCycle: 7 }));
      assert.ok(next.events.includes("praised"));
      assert.equal(next.consecutiveSnacks, 0);
      assert.equal(next.mealsGivenThisCycle, 3);
      assert.equal(next.snacksGivenThisCycle, 7);
      assert.equal(next.sleeping, activeAttentionCall === "break");
    });
  }

  it("Praise refused while sick preserves the streak and does not cure sickness", () => {
    const next = praise(makePet({ sick: true, consecutiveSnacks: 3 }));
    assert.deepEqual(next.events, ["praise_refused_sick"]);
    assert.equal(next.consecutiveSnacks, 3);
    assert.equal(next.sick, true);
  });

  for (const [spriteType, mealCap, snackCap, mealGain, snackGain] of [
    ["cat", 3, 7, 5, 3], ["stu", 10, 15, 4, 2],
  ] as const) {
    it(`${spriteType}: persists meal usage and refuses the next meal, including legacy zero`, () => {
      let pet = makePet({ spriteType, weight: 10 });
      for (let i = 1; i <= mealCap; i++) {
        pet = feedMeal(pet);
        assert.ok(pet.events.includes("fed_meal"));
        pet = deserialiseState(serialiseState(pet));
        assert.equal(pet.mealsGivenThisCycle, i);
      }
      const refused = feedMeal(pet, 0);
      assert.deepEqual(refused.events, ["meal_refused"]);
      assert.equal(refused.mealsGivenThisCycle, mealCap);
      assert.equal(refused.weight, 10 + mealCap * mealGain);
    });

    it(`${spriteType}: full food allowance exceeds 100 energy of vigorous games by a wide margin`, () => {
      let fed = makePet({ spriteType, weight: 10 });
      for (let i = 0; i < mealCap; i++) { fed = feedMeal(fed); }
      for (let i = 0; i < snackCap; i++) {
        fed = consumeSnack(startSnack(fed));
        assert.ok(fed.events.includes("fed_snack"));
        // Existing sickness rules remain: medicine allows the rest of the ration.
        while (fed.sick) { fed = giveMedicine(fed); }
      }
      const refused = startSnack(fed);
      assert.deepEqual(refused.events, ["snack_refused"]);
      assert.equal(refused.snacksGivenThisCycle, snackCap);
      const foodWeight = mealCap * mealGain + snackCap * snackGain;
      assert.equal(fed.weight - 10, foodWeight);
      let played = makePet({ spriteType, energy: 100, weight: 90 });
      for (let i = 0; i < 4; i++) { played = applyMinigameResult(play(played), "higher_lower", "lose"); }
      assert.equal(played.energy, 0);
      const burned = 90 - played.weight;
      assert.equal(burned, spriteType === "stu" ? 32 : 20);
      assert.ok(foodWeight >= burned * 1.75, `${foodWeight} food vs ${burned} games`);
    });

    it(`${spriteType}: floor snack cap holds, but eating one frees a slot without refilling quota`, () => {
      const floorCap = spriteType === "stu" ? 5 : 3;
      let pet = makePet({ spriteType });
      for (let i = 0; i < floorCap; i++) { pet = startSnack(pet); }
      assert.equal(pet.snacksOnFloor, floorCap);
      pet = startSnack(pet);
      assert.deepEqual(pet.events, ["snack_refused"]);
      assert.equal(pet.snacksGivenThisCycle, floorCap);
      pet = startSnack(consumeSnack(pet));
      assert.ok(pet.events.includes("snack_placed"));
      assert.equal(pet.snacksOnFloor, floorCap);
      assert.equal(pet.snacksGivenThisCycle, floorCap + 1);
    });
  }

  it("only completed normal sleep refills both allowances, and allows food again", () => {
    let pet = sleep(makePet({ stage: "child", energy: 20, mealsGivenThisCycle: 3, snacksGivenThisCycle: 7 }));
    assert.equal(pet.mealsGivenThisCycle, 3, "sleep entry does not refill meals");
    assert.equal(pet.snacksGivenThisCycle, 7);
    pet = tick(pet, false, false, NO_CALLS);
    assert.equal(pet.sleeping, true);
    assert.equal(pet.mealsGivenThisCycle, 3, "partial sleep does not refill meals");
    const early = deserialiseState(serialiseState(wake(pet)));
    assert.equal(early.mealsGivenThisCycle, 3);
    assert.equal(early.snacksGivenThisCycle, 7);
    assert.ok(feedMeal(early).events.includes("meal_refused"));
    assert.ok(startSnack(early).events.includes("snack_refused"));
    for (let i = 0; i < 100 && pet.sleeping; i++) { pet = tick(pet, false, false, NO_CALLS); }
    assert.ok(pet.events.includes("auto_woke_up"));
    assert.equal(pet.energy, 100);
    assert.equal(pet.mealsGivenThisCycle, 0);
    assert.equal(pet.snacksGivenThisCycle, 0);
    assert.ok(feedMeal(pet).events.includes("fed_meal"));
    assert.ok(startSnack(pet).events.includes("snack_placed"));
  });

  it("break naps preserve both allowances even at full energy and after offline expiry", () => {
    const pet = makePet({ stage: "child", sleeping: true, energy: 100, breakNapTicksRemaining: 1,
      mealsGivenThisCycle: 3, snacksGivenThisCycle: 7 });
    for (const next of [tick(pet, false, false, NO_CALLS), applyOfflineDecay(pet, 600)]) {
      assert.equal(next.sleeping, false);
      assert.equal(next.mealsGivenThisCycle, 3);
      assert.equal(next.snacksGivenThisCycle, 7);
    }
  });

  it("elapsed normal sleep refills only once fully recovered, including tool-driven hosts", () => {
    const sleeping = sleep(makePet({ energy: 20, mealsGivenThisCycle: 3, snacksGivenThisCycle: 7 }));
    const partial = applyOfflineDecay(sleeping, 3);
    assert.equal(partial.sleeping, true);
    assert.equal(partial.mealsGivenThisCycle, 3);
    assert.equal(partial.snacksGivenThisCycle, 7);
    const full = applyOfflineDecay(sleeping, 90);
    assert.equal(full.energy, 100);
    assert.equal(full.sleeping, false);
    assert.equal(full.mealsGivenThisCycle, 0);
    assert.equal(full.snacksGivenThisCycle, 0);
    const awake = applyOfflineDecay(wake(sleeping), 90);
    assert.equal(awake.mealsGivenThisCycle, 3, "awake offline time doesn't refill");
    assert.equal(applyOfflineDecay({ ...sleeping, paused: true }, 90).mealsGivenThisCycle, 3);
  });

  it("old saves default to zero meals, and sick refusals don't use an allowance", () => {
    const raw = serialiseState(makePet());
    delete raw.mealsGivenThisCycle;
    assert.equal(deserialiseState(raw).mealsGivenThisCycle, 0);
    const pet = makePet({ sick: true, mealsGivenThisCycle: 1 });
    assert.equal(feedMeal(pet).mealsGivenThisCycle, 1);
    assert.equal(feedMeal(makePet({ weight: 98 })).weight, 99);
    assert.equal(consumeSnack(makePet({ weight: 98, snacksOnFloor: 1 })).weight, 99);
  });

  for (const game of ["left_right", "higher_lower", "coin_flip", "blackjack", "fetch", "tug_of_war", "boxing", "laser", "guess", "memory", "boss_battle"]) {
    for (const result of ["win", "lose"]) {
      it(`${game} ${result}: normal pet loses exactly 5 weight and 25 energy`, () => {
        const next = applyMinigameResult(play(makePet({ weight: 40, energy: 100 })), game, result, "always");
        assert.equal(next.weight, 35);
        assert.equal(next.energy, 75);
      });
    }
  }
});

// ---------------------------------------------------------------------------
// Integration: full action sequence
// ---------------------------------------------------------------------------

describe("integration — action sequence", () => {
  it("new pet can be fed, played with until tired, and put to sleep", () => {
    let pet = hatchedPet("Gotchi", "codeling");
    pet = feedMeal(pet, 0);
    assert.ok(pet.events.includes("fed_meal"));

    pet = play(pet);
    assert.ok(pet.events.includes("played"));

    assert.equal(sleep(pet).sleeping, false, "one game leaves too much energy for sleep");
    pet = play(play(pet));
    assert.equal(pet.energy, 25);

    pet = sleep(pet);
    assert.ok(pet.sleeping);

    pet = wake(pet);
    assert.equal(pet.sleeping, false);
  });

  it("two pats from 80 reach the blocked boundary; a game then permits sleep and regeneration", () => {
    let pet = pat(pat(makePet({ energy: 80 })));
    assert.equal(pet.energy, 40);
    assert.ok(sleep(pet).events.includes("sleep_refused_high_energy"));
    pet = sleep(play(pet));
    assert.equal(pet.energy, 15);
    assert.equal(pet.sleeping, true);
    for (let i = 0; i < 10; i++) { pet = tick(pet); }
    assert.ok(pet.energy >= 40, "already sleeping may recharge above the entry threshold");
    assert.equal(pet.sleeping, true);
    assert.equal(wake(pet).sleeping, false);
  });

  it("consecutive snacks → sick → medicine → cured", () => {
    let pet = hatchedPet("Sickly", "codeling");
    // Use the two-step snack model: startSnack (button press) + consumeSnack (pet eats).
    // consecutiveSnacks is incremented in consumeSnack; sickness fires when it reaches 3.
    pet = consumeSnack(startSnack(pet));                              // snack 1
    pet = consumeSnack(startSnack(pet));                              // snack 2
    pet = consumeSnack(startSnack(pet));                              // snack 3 → sick
    assert.equal(pet.sick, true);

    pet = giveMedicine(pet);
    pet = giveMedicine(pet);
    pet = giveMedicine(pet);
    assert.equal(pet.sick, false);
    assert.equal(pet.consecutiveSnacks, 0);
  });

  it("starving pet loses health over time and dies", () => {
    let pet = hatchedPet("Starved", "codeling");
    // Zero out hunger and simulate HUNGER_ZERO_TICKS_BEFORE_RISK+1 ticks
    pet = { ...pet, hunger: 0, hungerZeroTicks: 0 } as PetState;
    // Run enough ticks so health drains to 0 (100 health / 5 per tick = 20 ticks after risk)
    for (let i = 0; i < 200; i++) {
      if (!pet.alive) {
        break;
      }
      // Force hunger to stay 0 so starvation damage always applies
      pet = tick({ ...pet, hunger: 0 } as PetState);
    }
    assert.equal(pet.alive, false);
  });

  it("evolves from egg through all stages to adult when dayTimer milestones are reached", () => {
    // Seed dayTimer just below the teen→adult threshold; one tick will push it over.
    let pet = createPet("Grower", "codeling");
    pet = {
      ...pet,
      stage: "teen",
      hunger: 80,
      happiness: 80,
      health: 100,
      poops: 0,
      sick: false,
      dayTimer: 95.987,
      // ticksAlive=2 → after tick=3 → 3%3=0 → decayThisTick fires → ageIncrement advances dayTimer
      ticksAlive: 2,
    } as PetState;
    const next = tick(pet);
    assert.equal(next.stage, "adult");
  });
});

// ---------------------------------------------------------------------------
// Integration: play + minigame (left_right and higher_lower)
// ---------------------------------------------------------------------------

describe("integration — play + left_right minigame", () => {
  it("play then left_right win: energy drops by 25, happiness rises by >= 20 total", () => {
    const pet = makePet({ happiness: 50, energy: 80 });
    // Step 1: player presses Play — always costs 25 energy and adds 15 happiness.
    const afterPlay = play(pet);
    assert.equal(afterPlay.energy, 55, "play should cost 25 energy");
    assert.equal(afterPlay.happiness, 65, "play should add 15 happiness");

    // Step 2: minigame result sent after the game finishes.
    const afterGame = applyMinigameResult(afterPlay, "left_right", "win");
    // Win delta is +5–+15 on top of happiness already at 65 → final 70–80.
    assert.ok(afterGame.happiness >= 70 && afterGame.happiness <= 80,
      `happiness after play+win should be 70–80, got ${afterGame.happiness}`);
    assert.equal(afterGame.energy, 55, "energy should not change from minigame result");
  });

  it("play then left_right lose: total happiness delta is exactly +10", () => {
    const pet = makePet({ happiness: 50, energy: 80 });
    const afterPlay = play(pet);
    // Lose delta = −5.  Total happiness delta = +15 (play) + (−5) (lose) = +10.
    const afterGame = applyMinigameResult(afterPlay, "left_right", "lose");
    assert.equal(afterGame.happiness, 60,
      `happiness after play+lose should be 60 (50+15−5), got ${afterGame.happiness}`);
    assert.equal(afterGame.energy, 55);
  });

  it("play then left_right lose: net delta is always positive (play baseline absorbs lose penalty)", () => {
    const pet = makePet({ happiness: 20, energy: 50 });
    const afterPlay = play(pet);
    const afterGame = applyMinigameResult(afterPlay, "left_right", "lose");
    // Net from initial: +15 play + (−5) lose = +10 total, so afterGame > initial.
    assert.ok(afterGame.happiness > pet.happiness,
      "net play+lose delta must still be positive");
  });

  it("play refused when energy too low — minigame not reachable", () => {
    // Verify that play() with energy < 25 emits refused event (gate for minigame overlay).
    const pet = makePet({ happiness: 50, energy: 24 });
    const next = play(pet);
    assert.ok(next.events.includes("play_refused_no_energy"));
    assert.equal(next.happiness, 50, "happiness unchanged on refusal");
  });
});

describe("integration — play + higher_lower minigame", () => {
  it("play then higher_lower win: energy drops by 25, happiness rises by >= 25 total", () => {
    const pet = makePet({ happiness: 50, energy: 80 });
    const afterPlay = play(pet);
    const afterGame = applyMinigameResult(afterPlay, "higher_lower", "win");
    // Win delta is +10–+20 on top of happiness at 65 → final 75–85.
    assert.ok(afterGame.happiness >= 75 && afterGame.happiness <= 85,
      `happiness after play+win should be 75–85, got ${afterGame.happiness}`);
    assert.equal(afterGame.energy, 55);
  });

  it("play then higher_lower lose: total happiness delta is exactly +10", () => {
    const pet = makePet({ happiness: 50, energy: 80 });
    const afterPlay = play(pet);
    const afterGame = applyMinigameResult(afterPlay, "higher_lower", "lose");
    assert.equal(afterGame.happiness, 60,
      `happiness after play+lose should be 60 (50+15−5), got ${afterGame.happiness}`);
  });

  it("happiness never exceeds 100 even on a perfect win streak", () => {
    let pet = makePet({ happiness: 80, energy: 100 });
    // Two rounds: play + win × 2.
    for (let round = 0; round < 2; round++) {
      pet = { ...pet, energy: 100 } as PetState; // refill energy to allow play
      pet = play(pet);
      pet = applyMinigameResult(pet, "higher_lower", "win");
    }
    assert.ok(pet.happiness <= 100, `happiness must be clamped at 100, got ${pet.happiness}`);
  });

  it("multiple consecutive losses never drop happiness below starting value", () => {
    let pet = makePet({ happiness: 50, energy: 100 });
    const startHappiness = pet.happiness;
    for (let round = 0; round < 3; round++) {
      pet = { ...pet, energy: 100 } as PetState;
      pet = play(pet);
      pet = applyMinigameResult(pet, "higher_lower", "lose");
    }
    // Each round adds +15 (play) + (−5) (lose delta) = +10 per round.
    assert.ok(pet.happiness > startHappiness,
      "happiness should always increase with play+lose cycles (net +10 each round)");
  });
});

// ---------------------------------------------------------------------------
// Integration: play + coin_flip minigame
// ---------------------------------------------------------------------------

describe("integration — play + coin_flip minigame", () => {
  it("play then coin_flip win: happiness rises by exactly +15 total (15 play + 0 win)", () => {
    const pet = makePet({ happiness: 50, energy: 80 });
    const afterPlay = play(pet);
    const afterGame = applyMinigameResult(afterPlay, "coin_flip", "win");
    assert.equal(afterGame.happiness, 65,
      `happiness after play+coin_flip win should be 65 (50+15+0), got ${afterGame.happiness}`);
    assert.equal(afterGame.energy, 55);
  });

  it("play then coin_flip lose: happiness rises by exactly +5 total (15 play − 10 lose)", () => {
    const pet = makePet({ happiness: 50, energy: 80 });
    const afterPlay = play(pet);
    const afterGame = applyMinigameResult(afterPlay, "coin_flip", "lose");
    assert.equal(afterGame.happiness, 55,
      `happiness after play+coin_flip lose should be 55 (50+15−10), got ${afterGame.happiness}`);
    assert.equal(afterGame.energy, 55);
  });

  it("coin_flip lose: net delta from initial is still positive (play baseline absorbs penalty)", () => {
    const pet = makePet({ happiness: 20, energy: 50 });
    const afterPlay = play(pet);
    const afterGame = applyMinigameResult(afterPlay, "coin_flip", "lose");
    // Net from initial: +15 play + (−10) lose = +5 total.
    assert.ok(afterGame.happiness > pet.happiness,
      "coin_flip lose net delta must still be positive");
  });
});

describe("integration — play + boss_battle minigame", () => {
  it("play then boss_battle win: +25 happiness, boss XP, a mini-game win and Champion", () => {
    const pet = makePet({ happiness: 50, energy: 80, pendingBosses: ["syntax_wraith", "nullpointer_demon"] });
    const afterGame = applyMinigameResult(play(pet), "boss_battle", "win");
    assert.deepEqual(afterGame.pendingBosses, ["nullpointer_demon"], "the beaten boss leaves the queue");
    assert.equal(afterGame.happiness, 75);
    assert.equal(afterGame.energy, 55);
    assert.equal(afterGame.weight, play(pet).weight, "no extra weight loss on top of play()");
    assert.ok(afterGame.events.includes("minigame_boss_battle_win"));
    assert.equal(afterGame.trainer.counters.bossBattleWins, 1);
    assert.equal(afterGame.trainer.counters.minigameWins, 1);
    assert.ok(afterGame.trainer.achievements.includes("champion"));
  });

  it("play then boss_battle lose: +10 happiness, no boss win, the boss stays for a retry", () => {
    const pet = makePet({ happiness: 50, energy: 80, pendingBosses: ["syntax_wraith"] });
    const afterGame = applyMinigameResult(play(pet), "boss_battle", "lose");
    assert.deepEqual(afterGame.pendingBosses, ["syntax_wraith"]);
    assert.equal(afterGame.happiness, 60);
    assert.ok(afterGame.events.includes("minigame_boss_battle_lose"));
    assert.equal(afterGame.trainer.counters.bossBattleWins, undefined);
    assert.ok(!afterGame.trainer.achievements.includes("champion"));
  });

  it("ignores a boss_battle result when no boss is unlocked", () => {
    const pet = makePet({ happiness: 50, energy: 80, pendingBosses: [], activeAttentionCall: "play" });
    const afterPlay = play(pet);
    const afterGame = applyMinigameResult(afterPlay, "boss_battle", "win");
    assert.equal(afterGame.happiness, afterPlay.happiness);
    assert.equal(afterGame.petXp, afterPlay.petXp);
    assert.equal(afterGame.trainer.counters.bossBattleWins, undefined);
    assert.ok(afterGame.events.includes("boss_battle_no_boss"));
    assert.ok(afterGame.events.includes("attention_call_answered_play"));
  });
});

// ---------------------------------------------------------------------------
// Developer mode
// ---------------------------------------------------------------------------

describe("integration — fixed attention response windows", () => {
  for (const type of ["poop", "misbehaviour", "gift", "play", "pat", "craving", "break",
    "hunger", "unhappiness", "sick", "low_energy", "critical_health"] as AttentionCallType[]) {
    it(`${type} expires at its fixed boundary, with idle time excluded`, () => {
      const needs = ["hunger", "unhappiness", "sick", "low_energy", "critical_health"];
      const limit = needs.includes(type) ? 20 : 200;
      assert.equal(needs.includes(type) ? ATTENTION_CALL_RESPONSE_TICKS : ATTENTION_CALL_EXPIRY_TICKS, limit);
      let pet = makePet({ stage: "adult", activeAttentionCall: type,
        attentionCallActiveTicks: limit - 2, nextPoopIntervalTicks: 99999 });
      pet = tick(pet, true);
      assert.equal(pet.attentionCallActiveTicks, limit - 2);
      pet = tick(pet);
      assert.equal(pet.activeAttentionCall, type);
      assert.equal(pet.attentionCallActiveTicks, limit - 1);
      pet = tick(pet);
      assert.ok(pet.events.includes(`attention_call_expired_${type}`));
    });
  }
});

describe("integration — hatch mode persistence", () => {
  it("keeps new Deathless pets protected and existing unmarked pets mortal after loading", () => {
    const pet = makePet({ stage: "adult", health: 0.5, sick: true, happiness: 0, energy: 0 });
    const legacy = serialiseState(pet) as Record<string, unknown>;
    delete legacy.leaderboardIneligible;
    const existingPet = deserialiseState(legacy);
    const deathless = deserialiseState(serialiseState(markDeathless(pet)));

    const protectedPet = tick(deathless, false, false, DEFAULT_GAME_CONFIG);
    assert.equal(protectedPet.health, 1);
    assert.equal(protectedPet.alive, true);
    assert.equal(protectedPet.leaderboardIneligible, "deathless");
    const mortalPet = tick(existingPet, false, false, DEFAULT_GAME_CONFIG);
    assert.equal(mortalPet.health, 0);
    assert.equal(mortalPet.alive, false);
  });
});

describe("integration — old-age care score", () => {
  it("shows the existing rounded care score after death and save/load, not a risk score", () => {
    const senior = makePet({ stage: "senior", ageDays: 365, careScoreTicks: 10,
      careScoreHungerSum: 730, careScoreHappinessSum: 810, careScoreHealthSum: 920,
      discipline: 67, poops: 1, wasSickToday: true });
    assert.equal(oldAgeCareScore(senior), null);
    const dead = rollOldAgeDeath(senior, 0);
    assert.equal(oldAgeCareScore(dead), Math.round(computeCareScore(dead) * 100));
    const restored = deserialiseState(serialiseState(dead));
    assert.deepEqual(restored.events, []);
    assert.equal(oldAgeCareScore(restored), oldAgeCareScore(dead));
  });

  it("has no score for other deaths or living pets, and uses the neutral fallback", () => {
    assert.equal(oldAgeCareScore(makePet({ alive: false, recentEventLog: ["died"] })), null);
    assert.equal(oldAgeCareScore(makePet({ recentEventLog: ["died_of_old_age"] })), null);
    const dead = rollOldAgeDeath(makePet({ stage: "senior", ageDays: 365, careScoreTicks: 0, wasSickToday: true }), 0);
    assert.equal(oldAgeCareScore(dead), 50);
  });
});

describe("developer mode — health floor", () => {
  const devConfig: GameConfig = {
    attentionCallsEnabled: false,
    attentionCallRateDivisor: 1.0,
    devMode: true,
    devModeAgingMultiplier: 1,
    devModeHealthFloor: 1,
  };

  it("pet with health=1 and zero hunger does not die when devMode is true", () => {
    // With health at 1 and starvation damage each tick, the health floor prevents death.
    let pet = makePet({ health: 1, hunger: 0, hungerZeroTicks: 99 });
    for (let i = 0; i < 10; i++) {
      pet = tick(pet, false, false, devConfig);
    }
    assert.equal(pet.alive, true, "pet should stay alive in dev mode even with 0 hunger");
    assert.ok(pet.health >= 1, "health should be floored at 1 in dev mode");
  });

  it("health stays >= 1 even with starvation + unhappiness + sickness simultaneously", () => {
    let pet = makePet({ health: 1, hunger: 0, happiness: 0, sick: true, hungerZeroTicks: 99 });
    for (let i = 0; i < 20; i++) {
      pet = tick(pet, false, false, devConfig);
    }
    assert.equal(pet.alive, true, "pet must survive multi-damage in dev mode");
    assert.ok(pet.health >= 1, "health floor must hold against combined damage");
  });

  it("pet still dies normally when devMode is false", () => {
    const normalConfig: GameConfig = {
      attentionCallsEnabled: false,
      attentionCallRateDivisor: 1.0,
      devMode: false,
      devModeAgingMultiplier: 1,
      devModeHealthFloor: 1,
    };
    let pet = makePet({ health: 1, hunger: 0, hungerZeroTicks: 99 });
    let died = false;
    for (let i = 0; i < 50; i++) {
      pet = tick({ ...pet, hunger: 0 } as PetState, false, false, normalConfig);
      if (!pet.alive) { died = true; break; }
    }
    assert.equal(died, true, "pet should die without dev mode when health would reach 0");
  });

  it("devModeHealthFloor=0 allows pet to die in dev mode", () => {
    const floorZeroConfig: GameConfig = {
      attentionCallsEnabled: false,
      attentionCallRateDivisor: 1.0,
      devMode: true,
      devModeAgingMultiplier: 1,
      devModeHealthFloor: 0,
    };
    let pet = makePet({ health: 1, hunger: 0, hungerZeroTicks: 99 });
    let died = false;
    for (let i = 0; i < 50; i++) {
      pet = tick({ ...pet, hunger: 0 } as PetState, false, false, floorZeroConfig);
      if (!pet.alive) { died = true; break; }
    }
    assert.equal(died, true, "pet should be able to die in dev mode when devModeHealthFloor=0");
  });

  it("devModeHealthFloor=25 keeps health at 25 when damage would push it below", () => {
    const floor25Config: GameConfig = {
      attentionCallsEnabled: false,
      attentionCallRateDivisor: 1.0,
      devMode: true,
      devModeAgingMultiplier: 1,
      devModeHealthFloor: 25,
    };
    let pet = makePet({ health: 25, hunger: 0, happiness: 0, sick: true, hungerZeroTicks: 99 });
    for (let i = 0; i < 30; i++) {
      pet = tick(pet, false, false, floor25Config);
    }
    assert.equal(pet.alive, true, "pet should stay alive with floor=25");
    assert.ok(pet.health >= 25, `health should not drop below floor (got ${pet.health})`);
  });
});

describe("developer mode — aging multiplier", () => {
  it("devModeAgingMultiplier=10 advances dayTimer 10x faster than normal", () => {
    const normal: GameConfig = {
      attentionCallsEnabled: false,
      attentionCallRateDivisor: 1.0,
      devMode: false,
      devModeAgingMultiplier: 1,
      devModeHealthFloor: 1,
    };
    const fast: GameConfig = {
      attentionCallsEnabled: false,
      attentionCallRateDivisor: 1.0,
      devMode: true,
      devModeAgingMultiplier: 10,
      devModeHealthFloor: 1,
    };

    // Use a healthy awake pet so decay fires (not deep idle)
    // ticksAlive=2 → after tick=3 → 3%3=0 → decayThisTick fires → ageIncrement > 0
    const base = makePet({ health: 100, hunger: 80, happiness: 80, energy: 80, ticksAlive: 2 });
    const afterNormal = tick(base, false, false, normal);
    const afterFast   = tick(base, false, false, fast);

    const normalDelta = afterNormal.dayTimer - base.dayTimer;
    const fastDelta   = afterFast.dayTimer   - base.dayTimer;

    assert.ok(fastDelta > 0, "dayTimer should advance with devMode on");
    assert.ok(normalDelta > 0, "dayTimer should advance normally too");
    // Allow a small floating-point tolerance: fast should be ~10× normal
    const ratio = fastDelta / normalDelta;
    assert.ok(ratio > 9.9 && ratio < 10.1,
      `aging ratio should be ~10, got ${ratio.toFixed(4)}`);
  });

  it("devModeAgingMultiplier=1 produces the same dayTimer delta as devMode=false", () => {
    const nodev: GameConfig = {
      attentionCallsEnabled: false,
      attentionCallRateDivisor: 1.0,
      devMode: false,
      devModeAgingMultiplier: 1,
      devModeHealthFloor: 1,
    };
    const dev1: GameConfig = {
      attentionCallsEnabled: false,
      attentionCallRateDivisor: 1.0,
      devMode: true,
      devModeAgingMultiplier: 1,
      devModeHealthFloor: 1,
    };

    const base = makePet({ health: 100, hunger: 80, happiness: 80, energy: 80, ticksAlive: 2 });
    const afterNodev = tick(base, false, false, nodev);
    const afterDev1  = tick(base, false, false, dev1);

    assert.ok(
      Math.abs(afterNodev.dayTimer - afterDev1.dayTimer) < 1e-10,
      "multiplier of 1 should produce identical dayTimer to devMode=false"
    );
  });
});

describe("break reminder attention call", () => {
  // Every random call (whims, gift, misbehaviour) on cooldown so only the break can fire
  const RANDOM_CALLS: AttentionCallType[] = ["craving", "play", "pat", "gift", "misbehaviour", "poop"];

  it("fires after 30 active, awake minutes and doesn't restart its timer just by firing", () => {
    assert.equal(BREAK_CALL_INTERVAL_TICKS * 3, 30 * 60, "600 ticks × 3 s = 30 min");
    const almost = withRandom(0.99, () => tick(contentPet(RANDOM_CALLS, { ticksSinceLastBreakCall: BREAK_CALL_INTERVAL_TICKS - 2 })));
    assert.equal(almost.activeAttentionCall, null);
    const due = withRandom(0.99, () => tick(almost));
    assert.equal(due.activeAttentionCall, "break");
    assert.ok(due.events.includes("attention_call_break"));
    assert.ok(due.ticksSinceLastBreakCall >= BREAK_CALL_INTERVAL_TICKS, "timer keeps running until the break is taken");
  });

  it("only counts active, awake time; idle and deep idle pause it without restarting", () => {
    const start = contentPet(RANDOM_CALLS, { ticksSinceLastBreakCall: 100 });
    assert.equal(withRandom(0.99, () => tick(start, true, false)).ticksSinceLastBreakCall, 100, "idle doesn't count");
    assert.equal(withRandom(0.99, () => tick({ ...start, sleeping: true })).ticksSinceLastBreakCall, 100, "asleep doesn't count");
    assert.equal(withRandom(0.99, () => tick(start, false, true)).ticksSinceLastBreakCall, 100, "deep idle is not a break");
  });

  it("an ignored break call fires again as soon as its expiry cooldown clears", () => {
    const ignored = contentPet(RANDOM_CALLS, { ticksSinceLastBreakCall: BREAK_CALL_INTERVAL_TICKS + 50 });
    const next = withRandom(0.99, () => tick(ignored));
    assert.equal(next.activeAttentionCall, "break");
  });

  it("praise on a break call restarts the break timer", () => {
    const calling = makePet({ activeAttentionCall: "break", ticksSinceLastBreakCall: 900 });
    assert.equal(praise(calling).ticksSinceLastBreakCall, 0);
    assert.equal(praise(makePet({ ticksSinceLastBreakCall: 900 })).ticksSinceLastBreakCall, 900, "praise without a break call doesn't reset it");
  });

  it("doesn't fire while asleep or idle, and a real need wins", () => {
    const due = contentPet(RANDOM_CALLS, { ticksSinceLastBreakCall: BREAK_CALL_INTERVAL_TICKS });
    assert.notEqual(withRandom(0.99, () => tick({ ...due, sleeping: true, energy: 50 })).activeAttentionCall, "break");
    assert.notEqual(withRandom(0.99, () => tick(due, true, false)).activeAttentionCall, "break");
    assert.equal(withRandom(0.99, () => tick({ ...due, hunger: 10 })).activeAttentionCall, "hunger");
  });

  it("praise answers it: happiness up by the gift amount, and the pet goes to sleep", () => {
    const calling = makePet({ activeAttentionCall: "break", happiness: 50, sleeping: false, consecutiveSnacks: 2 });
    const next = praise(calling);
    assert.equal(next.activeAttentionCall, null);
    assert.equal(next.happiness, 50 + GIFT_PRAISE_HAPPINESS_BOOST);
    assert.equal(next.sleeping, true);
    assert.equal(next.consecutiveSnacks, 0);
    assert.ok(next.events.includes("attention_call_answered_break"));
    assert.ok(next.events.includes("fell_asleep"));
  });

  it("praise with no break call doesn't put the pet to sleep", () => {
    const next = praise(makePet({ sleeping: false }));
    assert.equal(next.sleeping, false);
    assert.ok(!next.events.includes("fell_asleep"));
  });

  it("skipping it is no care mistake and costs no stats", () => {
    const pet = makePet({ activeAttentionCall: "break", attentionCallActiveTicks: 10_000,
                          careMistakes: 0, happiness: 80, health: 100, hunger: 70, energy: 80, nextPoopIntervalTicks: 99999 });
    const next = withRandom(0.99, () => tick(pet));
    assert.ok(next.events.includes("attention_call_expired_break"));
    assert.equal(next.careMistakes, 0);
    assert.equal(next.health, 100);
  });

  it("survives serialise / deserialise", () => {
    const back = deserialiseState(serialiseState(makePet({ ticksSinceLastBreakCall: 321, breakNapTicksRemaining: 17 })));
    assert.equal(back.ticksSinceLastBreakCall, 321);
    assert.equal(back.breakNapTicksRemaining, 17);
  });
});

describe("break nap", () => {
  it("adds breakWeightGain only when a break call is answered (the dog's big bone)", () => {
    assert.equal(praise(makePet({ activeAttentionCall: "break", weight: 25 }), { breakWeightGain: 5 }).weight, 30);
    assert.equal(praise(makePet({ activeAttentionCall: "gift", weight: 25 }), { breakWeightGain: 5 }).weight, 25);
    assert.equal(praise(makePet({ weight: 25 }), { breakWeightGain: 5 }).weight, 25);
  });
  const napping = (): PetState => praise(makePet({
    activeAttentionCall: "break", sleeping: false, hunger: 40, happiness: 30, energy: 20,
    health: 70, weight: 25, poops: 2, sick: false, nextPoopIntervalTicks: 1,
  }));

  it("praising a break call starts a 5-minute nap", () => {
    assert.equal(BREAK_NAP_TICKS * 3, 5 * 60, "100 ticks × 3 s = 5 min");
    const pet = napping();
    assert.equal(pet.weight, 25, "no weight change by default");
    assert.equal(pet.sleeping, true);
    assert.equal(pet.breakNapTicksRemaining, BREAK_NAP_TICKS);
    assert.ok(pet.events.includes("break_nap_started"));
  });

  it("starts the nap even if the pet was already asleep", () => {
    const pet = praise(makePet({ activeAttentionCall: "break", sleeping: true }));
    assert.equal(pet.breakNapTicksRemaining, BREAK_NAP_TICKS);
  });

  it("freezes every stat except energy but keeps aging — idle and deep idle included — then wakes on its own", () => {
    const start = napping();
    let pet = start;
    for (let i = 0; i < BREAK_NAP_TICKS - 1; i++) {
      pet = withRandom(0.0, () => tick(pet, i > 20, i > 40));
      assert.equal(pet.sleeping, true, `still asleep at tick ${i + 1}`);
    }
    for (const k of ["hunger", "happiness", "health", "weight", "poops", "sick",
                     "ticksSinceLastPoop", "careMistakes", "ticksSinceLastBreakCall"] as const) {
      assert.equal(pet[k], start[k], `${k} is frozen`);
    }
    assert.ok(pet.dayTimer > start.dayTimer, "keeps aging");
    assert.equal(pet.energy, 100, "energy regenerates while napping");
    assert.equal(pet.breakNapTicksRemaining, 1);
    const awake = withRandom(0.0, () => tick(pet, true, true));
    assert.equal(awake.sleeping, false);
    assert.equal(awake.breakNapTicksRemaining, 0);
    assert.ok(awake.events.includes("break_nap_over"));
  });

  it("ages at the normal sleeping rate even while deep idle", () => {
    const start = napping();
    let deepIdle = start;
    for (let i = 0; i < 30; i++) { deepIdle = tick(deepIdle, true, true); }
    let active = start;
    for (let i = 0; i < 30; i++) { active = tick(active); }
    assert.ok(Math.abs(deepIdle.dayTimer - active.dayTimer) < 1e-10);
    assert.ok(deepIdle.dayTimer > start.dayTimer);
  });

  it("does not auto-wake on full energy", () => {
    let pet = { ...napping(), energy: 100 };
    pet = tick(pet);
    assert.equal(pet.sleeping, true);
    assert.equal(pet.energy, 100);
  });

  it("regenerates energy at the sleeping rate", () => {
    const start = napping();
    const pet = tick(start);
    assert.ok(pet.energy > start.energy);
  });

  it("never loses health, even when starving and sick", () => {
    const start = { ...napping(), hunger: 0, happiness: 0, sick: true, health: 50 };
    let pet = start;
    for (let i = 0; i < BREAK_NAP_TICKS - 1; i++) { pet = withRandom(0.0, () => tick(pet)); }
    assert.equal(pet.health, 50);
    assert.equal(pet.alive, true);
  });

  it("can't be woken manually — the nap carries on", () => {
    const start = napping();
    const pet = wake(start);
    assert.equal(pet.sleeping, true);
    assert.equal(pet.breakNapTicksRemaining, BREAK_NAP_TICKS);
    assert.deepEqual(pet.events, ["break_nap_no_wake"]);
    assert.equal(tick(pet).breakNapTicksRemaining, BREAK_NAP_TICKS - 1);
  });

  it("can be woken normally once the nap is over", () => {
    const pet = wake(makePet({ sleeping: true, breakNapTicksRemaining: 0 }));
    assert.equal(pet.sleeping, false);
    assert.ok(pet.events.includes("woke_up"));
  });

  it("offline time during the nap doesn't decay stats; the pet wakes if the nap ran out", () => {
    const start = makePet({ sleeping: true, breakNapTicksRemaining: 40, hunger: 80, happiness: 80 });
    const short = applyOfflineDecay(start, 30 * 3);
    assert.equal(short.hunger, 80);
    assert.equal(short.happiness, 80);
    assert.equal(short.sleeping, true);
    assert.equal(short.breakNapTicksRemaining, 10);
    const long = applyOfflineDecay(start, 50 * 3);
    assert.equal(long.sleeping, false);
    assert.equal(long.breakNapTicksRemaining, 0);
    assert.ok(long.hunger < 80, "time after the nap still decays");
    const noNap = applyOfflineDecay({ ...start, breakNapTicksRemaining: 0 }, 50 * 3);
    assert.ok(long.hunger > noNap.hunger, "the nap portion was not counted");
  });
});
