// The phone's offline rule in MobileHost, and the notification plan made on pause.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MobileHost, SAVE_KEY, DEFAULT_SETTINGS, planNotifications, capPerDay, NOTIFICATION_IDS,
  ALL_NOTIFICATION_IDS, MAX_PER_DAY, MIN_NUDGE_LEAD_MS,
} from "../build/mobileHost.mjs";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function memoryStore() {
  const map = new Map();
  return { map, get: async (k) => map.get(k) ?? null, set: async (k, v) => { map.set(k, v); } };
}

const pet = {
  name: "Pip", alive: true, paused: false, sleeping: false, breakNapTicksRemaining: 0,
  petType: "codeling", hunger: 90, happiness: 80, energy: 70,
};

describe("planNotifications", () => {
  it("sends a friendly nudge, then one alert at the floor, never more than two a day", () => {
    const plan = planNotifications(pet, 0, DEFAULT_SETTINGS);
    const want = plan.find((n) => n.id === NOTIFICATION_IDS.want);
    assert.equal(want.atMs, 4 * HOUR, "energy 70 → 50 at 5 points an hour, first to want something");
    assert.equal(want.title, "Pip");
    assert.match(want.body, /sleepy/);
    const low = plan.find((n) => n.id === NOTIFICATION_IDS.low);
    assert.equal(low.atMs, 10 * HOUR, "energy 70 → 20 at 5 an hour");
    assert.equal(low.title, "Pip is getting tired");
    // Day 1's check-in (24 h) would be a third within a day of the nudge (4 h): dropped.
    assert.ok(!plan.some((n) => n.id === NOTIFICATION_IDS.checkIn1));
    assert.deepEqual(plan.filter((n) => n.id === NOTIFICATION_IDS.checkIn2 || n.id === NOTIFICATION_IDS.checkIn3).map((n) => n.atMs), [2 * DAY, 3 * DAY]);
    for (const n of plan) {
      assert.ok(plan.filter((k) => k.atMs <= n.atMs && n.atMs - k.atMs < DAY).length <= MAX_PER_DAY);
    }
    assert.deepEqual(plan.map((n) => n.atMs), [...plan.map((n) => n.atMs)].sort((a, b) => a - b));
  });

  it("doesn't nudge in the first hour, or for a pet that already wants something", () => {
    const soon = planNotifications({ ...pet, energy: 52 }, 0, DEFAULT_SETTINGS);
    assert.ok(!soon.some((n) => n.id === NOTIFICATION_IDS.want), "50 is reached in 24 minutes");
    assert.ok(MIN_NUDGE_LEAD_MS >= HOUR);
    const wanting = planNotifications({ ...pet, hunger: 40, happiness: 40, energy: 40 }, 0, DEFAULT_SETTINGS);
    assert.ok(!wanting.some((n) => n.id === NOTIFICATION_IDS.want));
    assert.ok(wanting.some((n) => n.id === NOTIFICATION_IDS.low));
  });

  it("follows the settings", () => {
    assert.deepEqual(planNotifications(pet, 0, { ...DEFAULT_SETTINGS, notifyLowStats: false }).map((n) => n.id),
      [NOTIFICATION_IDS.checkIn1, NOTIFICATION_IDS.checkIn2, NOTIFICATION_IDS.checkIn3]);
    assert.equal(planNotifications(pet, 0, { ...DEFAULT_SETTINGS, notifyLowStats: false, notifyCheckIn: false }).length, 0);
  });

  it("is empty with no pet, a dead one or a paused one", () => {
    assert.equal(planNotifications(null, 0, DEFAULT_SETTINGS).length, 0);
    assert.equal(planNotifications({ ...pet, alive: false }, 0, DEFAULT_SETTINGS).length, 0);
    assert.equal(planNotifications({ ...pet, paused: true }, 0, DEFAULT_SETTINGS).length, 0);
  });

  it("caps at two in any 24 hours, keeping the earliest", () => {
    const at = (h) => ({ id: h, atMs: h * HOUR, title: "", body: "" });
    assert.deepEqual(capPerDay([at(30), at(1), at(5), at(20)]).map((n) => n.id), [1, 5, 30]);
  });

  it("cancels the old per-stat ids too", () => {
    for (const id of [101, 102, 103, 110]) { assert.ok(ALL_NOTIFICATION_IDS.includes(id), String(id)); }
  });
});

describe("MobileHost offline rule and hooks", () => {
  /** A host over `store` whose save holds a grown pet at known stats and age. */
  async function grownPet(store, clock, extra = {}) {
    const host = new MobileHost({ store, post: () => {}, now: () => clock.now, newId: () => "d" });
    await host.start();
    await host.handleMessage({ command: "new_game", name: "Pip", petType: "codeling" });
    host.stopTicker();
    const file = JSON.parse(store.map.get(SAVE_KEY));
    file.pet = { ...file.pet, stage: "child", dayTimer: 10, ageDays: 10, hunger: 90, happiness: 90, energy: 90, sleeping: false, ...extra };
    store.map.set(SAVE_KEY, JSON.stringify(file));
  }

  it("decays at half the idle rate while closed, and plans on pause / cancels on resume", async () => {
    const store = memoryStore();
    const clock = { now: 1_000_000 };
    const calls = [];
    await grownPet(store, clock);
    const cold = new MobileHost({
      store, post: () => {}, now: () => clock.now, newId: () => "d",
      onBackground: (p, savedAt) => calls.push(["background", p?.name, savedAt]),
      onForeground: () => calls.push(["foreground"]),
    });
    await cold.start();
    await cold.pause();
    assert.deepEqual(calls.slice(-2), [["foreground"], ["background", "Pip", clock.now]]);

    clock.now += 6 * HOUR;
    await cold.resume();
    cold.stopTicker();
    assert.deepEqual(calls.at(-1), ["foreground"]);
    assert.ok(Math.abs(cold.pet.energy - 60) < 1e-6, `energy ${cold.pet.energy}: 6 h at 5 an hour`);
    assert.ok(cold.pet.hunger < 90 && cold.pet.hunger > 20);

    await cold.pause();
    clock.now += 48 * HOUR;
    await cold.resume();
    cold.stopTicker();
    assert.equal(cold.pet.hunger, 20, "never below the idle floor");
    assert.equal(cold.pet.alive, true);
  });

  it("ages a phone-only pet 2 game days a day while closed, and a linked one not at all", async () => {
    for (const [linked, expected] of [[false, 12], [true, 10]]) {
      const store = memoryStore();
      const clock = { now: 1_000_000 };
      await grownPet(store, clock);
      const host = new MobileHost({ store, post: () => {}, now: () => clock.now, newId: () => "d", isLinked: async () => linked });
      await host.start();
      await host.pause();
      clock.now += DAY;
      await host.resume();
      host.stopTicker();
      assert.ok(Math.abs(host.pet.dayTimer - expected) < 1e-6, `linked=${linked}: dayTimer ${host.pet.dayTimer}`);
      assert.ok(host.pet.lastAgeBumpDate, "the calendar bump is marked done, so the day isn't counted twice");
    }
  });

  it("treats a failing link check as not linked", async () => {
    const store = memoryStore();
    const clock = { now: 1_000_000 };
    await grownPet(store, clock);
    const host = new MobileHost({ store, post: () => {}, now: () => clock.now, newId: () => "d", isLinked: async () => { throw new Error("no store"); } });
    await host.start();
    await host.pause();
    clock.now += DAY;
    await host.resume();
    host.stopTicker();
    assert.ok(Math.abs(host.pet.dayTimer - 12) < 1e-6);
  });
});
