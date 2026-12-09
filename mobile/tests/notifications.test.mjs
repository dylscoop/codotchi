// The phone's offline rule in MobileHost, and the notification plan made on pause.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MobileHost, SAVE_KEY, DEFAULT_SETTINGS, planNotifications, NOTIFICATION_IDS, CHECK_IN_AFTER_MS,
} from "../build/mobileHost.mjs";

const HOUR = 3_600_000;

function memoryStore() {
  const map = new Map();
  return { map, get: async (k) => map.get(k) ?? null, set: async (k, v) => { map.set(k, v); } };
}

const pet = {
  name: "Pip", alive: true, paused: false, sleeping: false, breakNapTicksRemaining: 0,
  petType: "codeling", hunger: 90, happiness: 25, energy: 70,
};

describe("planNotifications", () => {
  it("schedules each stat when it gets low, plus a check-in a day later", () => {
    const plan = planNotifications(pet, 0, DEFAULT_SETTINGS);
    const ids = plan.map((n) => n.id);
    assert.ok(ids.includes(NOTIFICATION_IDS.hunger));
    assert.ok(ids.includes(NOTIFICATION_IDS.energy));
    assert.ok(!ids.includes(NOTIFICATION_IDS.happiness), "already low when the app closed");
    const energy = plan.find((n) => n.id === NOTIFICATION_IDS.energy);
    assert.equal(energy.atMs, 4 * HOUR, "70 → 30 at 10 points an hour");
    assert.equal(energy.title, "Pip is getting tired");
    assert.equal(plan.at(-1).id, NOTIFICATION_IDS.checkIn);
    assert.equal(plan.at(-1).atMs, CHECK_IN_AFTER_MS);
    assert.deepEqual(plan.map((n) => n.atMs), [...plan.map((n) => n.atMs)].sort((a, b) => a - b));
  });

  it("follows the settings", () => {
    assert.deepEqual(planNotifications(pet, 0, { ...DEFAULT_SETTINGS, notifyLowStats: false }).map((n) => n.id), [NOTIFICATION_IDS.checkIn]);
    assert.equal(planNotifications(pet, 0, { ...DEFAULT_SETTINGS, notifyLowStats: false, notifyCheckIn: false }).length, 0);
  });

  it("is empty with no pet or a dead one; a paused pet only gets the check-in", () => {
    assert.equal(planNotifications(null, 0, DEFAULT_SETTINGS).length, 0);
    assert.equal(planNotifications({ ...pet, alive: false }, 0, DEFAULT_SETTINGS).length, 0);
    assert.deepEqual(planNotifications({ ...pet, paused: true }, 0, DEFAULT_SETTINGS).map((n) => n.id), [NOTIFICATION_IDS.checkIn]);
  });
});

describe("MobileHost offline rule and hooks", () => {
  it("decays at the idle rate while closed, and plans on pause / cancels on resume", async () => {
    const store = memoryStore();
    const clock = { now: 1_000_000 };
    const calls = [];
    const host = new MobileHost({
      store, post: () => {}, now: () => clock.now, newId: () => "d",
      onBackground: (p, savedAt) => calls.push(["background", p?.name, savedAt]),
      onForeground: () => calls.push(["foreground"]),
    });
    await host.start();
    await host.handleMessage({ command: "new_game", name: "Pip", petType: "codeling" });
    host.stopTicker();
    // A grown pet at known stats.
    const file = JSON.parse(store.map.get(SAVE_KEY));
    file.pet = { ...file.pet, stage: "child", hunger: 90, happiness: 90, energy: 90, sleeping: false };
    store.map.set(SAVE_KEY, JSON.stringify(file));

    const cold = new MobileHost({
      store, post: () => {}, now: () => clock.now, newId: () => "d",
      onBackground: (p, savedAt) => calls.push(["background", p?.name, savedAt]),
      onForeground: () => calls.push(["foreground"]),
    });
    await cold.start();
    await cold.pause();
    assert.deepEqual(calls.slice(-2), [["foreground"], ["background", "Pip", clock.now]]);

    clock.now += 3 * HOUR;
    await cold.resume();
    cold.stopTicker();
    assert.deepEqual(calls.at(-1), ["foreground"]);
    assert.ok(Math.abs(cold.pet.energy - 60) < 1e-6, `energy ${cold.pet.energy}: 3 h at 10 an hour`);
    assert.ok(cold.pet.hunger < 90 && cold.pet.hunger > 20);

    await cold.pause();
    clock.now += 48 * HOUR;
    await cold.resume();
    cold.stopTicker();
    assert.equal(cold.pet.hunger, 20, "never below the idle floor");
    assert.equal(cold.pet.alive, true);
  });
});
