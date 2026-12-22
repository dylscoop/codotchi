import { describe, it } from "node:test";
import * as assert from "node:assert/strict";
import {
  buildGameConfig, catchUp, applyOfflineDecay, createPet, DEFAULT_GAME_CONFIG, MOBILE_GAME_CONFIG,
  TICK_INTERVAL_SECONDS, type GameSettings, type PetState, projectOffline, catchUpOffline, offlineStatAt, offlineLowStatTimes,
  lowStatNotification, checkInNotification, wantNotification, offlineTimesToReach, localDateKey,
  tick, addPhoneSleepDay, phoneSleepDayCooldownMs, PHONE_SLEEP_DAY_COOLDOWN_SECONDS, WANT_STAT_THRESHOLD, OFFLINE_IDLE_POINTS_PER_HOUR, OFFLINE_STATS, LOW_STAT_THRESHOLD, IDLE_STAT_FLOOR,
} from "../../src/gameEngine";

const settings: GameSettings = {
  attentionCalls: true, attentionCallRate: "fast", devMode: false,
  devModeAgingMultiplier: 10, devModeHealthFloor: 1, socialEnabled: false,
};

describe("buildGameConfig", () => {
  it("maps each attention-call rate, and unknown ones to fast", () => {
    for (const [rate, divisor] of [["fast", 3.0], ["medium", 4.5], ["slow", 6.0], ["bogus", 3.0]] as const) {
      assert.equal(buildGameConfig({ ...settings, attentionCallRate: rate }).attentionCallRateDivisor, divisor);
    }
  });

  it("clamps the dev-mode multiplier and health floor", () => {
    const low = buildGameConfig({ ...settings, devModeAgingMultiplier: 0, devModeHealthFloor: -5 });
    assert.equal(low.devModeAgingMultiplier, 1);
    assert.equal(low.devModeHealthFloor, 0);
    assert.equal(buildGameConfig({ ...settings, devModeHealthFloor: 500 }).devModeHealthFloor, 100);
  });

  it("passes the flags through", () => {
    const c = buildGameConfig({ ...settings, attentionCalls: false, devMode: true, socialEnabled: true });
    assert.equal(c.attentionCallsEnabled, false);
    assert.equal(c.devMode, true);
    assert.equal(c.socialEnabled, true);
  });

  it("gives the defaults for default settings", () => {
    const c = buildGameConfig(settings);
    for (const key of ["attentionCallsEnabled", "attentionCallRateDivisor", "devMode", "devModeAgingMultiplier", "devModeHealthFloor"] as const) {
      assert.equal(c[key], DEFAULT_GAME_CONFIG[key], key);
    }
  });
});

describe("MOBILE_GAME_CONFIG", () => {
  it("is a mortal, non-dev preset", () => {
    assert.equal(MOBILE_GAME_CONFIG.devMode, false);
    assert.notEqual(MOBILE_GAME_CONFIG.immortal, true);
  });

  it("ages one game day per 15 minutes open and awake, scaled by pet type", () => {
    const awake = { ...createPet("Pip", "codeling"), stage: "child", dayTimer: 10, ageDays: 10, sleeping: false,
      hunger: 100, happiness: 100, energy: 100, lastAgeBumpDate: localDateKey(0) };
    const run = (p: typeof awake) => {
      let s: PetState = p;
      for (let i = 0; i < (15 * 60) / TICK_INTERVAL_SECONDS; i++) {
        s = { ...tick(s, false, false, MOBILE_GAME_CONFIG, 0), hunger: 100, happiness: 100, energy: 100, sleeping: false, poops: 0, sick: false };
      }
      return s.dayTimer - p.dayTimer;
    };
    assert.ok(Math.abs(run(awake) - 1) < 1e-6, "one day in 15 minutes");
    assert.ok(Math.abs(run({ ...awake, petType: "bytebug" }) - 1.5) < 1e-6, "bytebug ages 1.5x");
  });
});

describe("addPhoneSleepDay", () => {
  const pet = { ...createPet("Pip", "codeling"), stage: "child", dayTimer: 10.25, ageDays: 10, sleeping: true, careMistakes: 0, wasSickToday: true, sick: false };

  it("adds a game day and says so", () => {
    const aged = addPhoneSleepDay(pet);
    assert.ok(Math.abs(aged.dayTimer - 11.25) < 1e-9);
    assert.equal(aged.ageDays, 11);
    assert.equal(aged.wasSickToday, false, "a new day restarts the sickness flag");
    assert.ok(aged.events.includes("aged_by_sleep"));
  });

  it("leaves an egg, a dead or a paused pet alone", () => {
    for (const p of [{ ...pet, stage: "egg" }, { ...pet, alive: false }, { ...pet, paused: true }]) {
      assert.equal(addPhoneSleepDay(p), p);
    }
  });

  it("waits 5 minutes between sleep days, less for faster-ageing types", () => {
    assert.equal(PHONE_SLEEP_DAY_COOLDOWN_SECONDS, 300);
    assert.equal(phoneSleepDayCooldownMs(pet), 300_000);
    assert.equal(phoneSleepDayCooldownMs({ ...pet, petType: "bytebug" }), 200_000);
  });
});

describe("catchUp", () => {
  const pet = { ...createPet("Pip", "codeling"), stage: "baby", hunger: 80, happiness: 80 };
  const now = 1_000_000_000;

  it("matches applyOfflineDecay for the elapsed time", () => {
    const gap = 50 * TICK_INTERVAL_SECONDS;
    assert.deepEqual(catchUp(pet, now - gap * 1_000, now), applyOfflineDecay(pet, gap));
    assert.ok(catchUp(pet, now - gap * 1_000, now).hunger < pet.hunger);
  });

  it("leaves the pet alone for a future, missing or bad timestamp", () => {
    assert.equal(catchUp(pet, now + 60_000, now), pet);
    assert.equal(catchUp(pet, undefined as unknown as number, now), pet);
    assert.equal(catchUp(pet, Number.NaN, now), pet);
  });
});

describe("projectOffline (the phone's offline rule)", () => {
  const HOUR = 3_600;
  const pet = { ...createPet("Pip", "codeling"), stage: "baby", hunger: 90, happiness: 80, energy: 70, sleeping: false, breakNapTicksRemaining: 0 };

  it("loses about 5 points an hour (half the IDE idle rate), never below the idle floor", () => {
    assert.equal(OFFLINE_IDLE_POINTS_PER_HOUR, 5);
    const later = projectOffline(pet, 4 * HOUR);
    assert.ok(later.hunger < 90 && later.hunger > 60);
    assert.ok(Math.abs(later.energy - 50) < 1e-9);
    const overnight = projectOffline(pet, 48 * HOUR);
    for (const s of OFFLINE_STATS) { assert.equal(overnight[s], IDLE_STAT_FLOOR, s); }
    assert.equal(overnight.ageDays, pet.ageDays);
    assert.equal(overnight.alive, true);
  });

  it("never raises a stat that is already under the floor", () => {
    assert.equal(projectOffline({ ...pet, hunger: 5 }, HOUR).hunger, 5);
  });

  it("is the same in one step or two", () => {
    const once = projectOffline(pet, 5 * HOUR);
    const twice = projectOffline(projectOffline(pet, 2 * HOUR), 3 * HOUR);
    for (const s of OFFLINE_STATS) { assert.ok(Math.abs(once[s] - twice[s]) < 1e-9, s); }
  });

  it("lets a sleeping pet finish its sleep, then wakes it", () => {
    const asleep = { ...pet, sleeping: true, energy: 40 };
    const woke = projectOffline(asleep, HOUR);
    assert.equal(woke.sleeping, false);
    assert.deepEqual(woke.events, ["auto_woke_up"]);
    assert.ok(woke.energy > 90);
    assert.equal(projectOffline(asleep, TICK_INTERVAL_SECONDS).sleeping, true);
  });

  it("keeps stats frozen during a break nap", () => {
    const napping = { ...pet, sleeping: true, breakNapTicksRemaining: 1_200 };
    const mid = projectOffline(napping, 30 * 60);
    assert.equal(mid.hunger, 90);
    assert.equal(mid.sleeping, true);
    assert.equal(projectOffline(napping, 2 * HOUR).sleeping, false);
  });

  it("leaves dead and paused pets alone", () => {
    assert.equal(projectOffline({ ...pet, paused: true }, HOUR).hunger, 90);
    assert.equal(projectOffline({ ...pet, alive: false }, HOUR).hunger, 90);
    assert.equal(projectOffline(pet, Number.NaN), pet);
  });

  it("catchUpOffline uses the time since the save, and marks today's age bump done", () => {
    const now = 1_000_000_000;
    assert.deepEqual(catchUpOffline(pet, now - HOUR * 1_000, now), { ...projectOffline(pet, HOUR), lastAgeBumpDate: localDateKey(now) });
  });
});

describe("projectOffline ageing (a closed app is deep idle)", () => {
  const DAY = 86_400;
  const pet = { ...createPet("Pip", "codeling"), stage: "child", dayTimer: 10.25, ageDays: 10, hunger: 90, happiness: 80, energy: 70, sleeping: false, breakNapTicksRemaining: 0 };

  it("doesn't age the pet, however long the app is closed", () => {
    assert.equal(projectOffline(pet, 3 * DAY).dayTimer, 10.25);
    assert.equal(projectOffline(pet, 3 * DAY).ageDays, 10);
  });

  it("still lets the stats fall, never below the idle floor", () => {
    const after = projectOffline(pet, 3 * DAY);
    assert.ok(after.hunger < pet.hunger);
    assert.ok(after.hunger >= IDLE_STAT_FLOOR);
  });
});

describe("offlineLowStatTimes", () => {
  const pet = { ...createPet("Pip", "codeling"), hunger: 90, happiness: 25, energy: 70, sleeping: false, breakNapTicksRemaining: 0 };

  it("is when the projected stat reaches the threshold", () => {
    const times = offlineLowStatTimes(pet);
    assert.equal(times.happiness, undefined, "already low");
    for (const s of ["hunger", "energy"] as const) {
      const t = times[s]!;
      assert.ok(Math.abs(offlineStatAt(pet, s, t) - LOW_STAT_THRESHOLD) < 1e-6, s);
      assert.ok(offlineStatAt(pet, s, t - 60) > LOW_STAT_THRESHOLD, s);
    }
    assert.ok(Math.abs(times.energy! - 8 * 3_600) < 1e-6);
  });

  it("counts a sleep from when the pet wakes", () => {
    const asleep = { ...pet, sleeping: true, energy: 40 };
    const t = offlineLowStatTimes(asleep).energy!;
    assert.ok(t > 9 * 3_600);
    assert.ok(Math.abs(offlineStatAt(asleep, "energy", t) - LOW_STAT_THRESHOLD) < 1e-6);
  });

  it("is empty for a dead or paused pet", () => {
    assert.deepEqual(offlineLowStatTimes({ ...pet, paused: true }), {});
    assert.deepEqual(offlineLowStatTimes({ ...pet, alive: false }), {});
  });

  it("offlineTimesToReach works for any level at or above the floor", () => {
    const t = offlineTimesToReach(pet, WANT_STAT_THRESHOLD);
    assert.ok(Math.abs(offlineStatAt(pet, "hunger", t.hunger!) - WANT_STAT_THRESHOLD) < 1e-6);
    assert.equal(t.happiness, undefined);
    assert.deepEqual(offlineTimesToReach(pet, IDLE_STAT_FLOOR - 1), {});
  });

  it("has text for each stat", () => {
    for (const s of OFFLINE_STATS) {
      assert.match(lowStatNotification("Pip", s).title, /^Pip /);
      assert.equal(wantNotification("Pip", s).title, "Pip");
    }
    assert.match(checkInNotification("Pip").title, /Pip/);
    assert.match(checkInNotification("Pip", 3).body, /3 days/);
  });
});

