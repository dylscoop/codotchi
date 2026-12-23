// MobileHost with fake storage and a fake clock (bundled by scripts/build.mjs).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MobileHost, SAVE_KEY, SAVE_SCHEMA, MOBILE_HOST_FEATURES, TICK_SAVE_INTERVAL_MS, parseSaveFile } from "../build/mobileHost.mjs";

function memoryStore() {
  const map = new Map();
  return {
    map,
    writes: 0,
    get: async (k) => (map.has(k) ? map.get(k) : null),
    async set(k, v) { this.writes++; map.set(k, v); },
  };
}

function makeHost(store, clock) {
  const posted = [];
  const host = new MobileHost({ store, post: (m) => posted.push(m), now: () => clock.now, newId: () => "device-1" });
  return { host, posted, last: () => posted.at(-1) };
}

const saved = (store) => JSON.parse(store.map.get(SAVE_KEY));

async function hatched(store, clock) {
  const h = makeHost(store, clock);
  await h.host.start();
  await h.host.handleMessage({ command: "new_game", name: "Pip", petType: "codeling" });
  return h;
}

describe("MobileHost", () => {
  it("shows the new-game screen with no save, with IDE-only features off", async () => {
    const { host, last } = makeHost(memoryStore(), { now: 0 });
    await host.start();
    assert.equal(last().state.needs_new_game, true);
    assert.deepEqual(last().hostFeatures, MOBILE_HOST_FEATURES);
  });

  it("hatches, feeds and saves everything in one versioned document", async () => {
    const store = memoryStore();
    const { host, last } = await hatched(store, { now: 1_000 });
    assert.equal(host.pet.name, "Pip");
    assert.equal(last().leaderboardAvailable, false);
    assert.equal(last().deathless, true, "no leaderboard on mobile, so every pet is deathless");

    await host.handleMessage({ command: "feed", feedType: "meal" });
    const file = saved(store);
    assert.equal(file.schema, SAVE_SCHEMA);
    assert.equal(file.writerId, "device-1");
    assert.equal(file.pet.name, "Pip");
    assert.equal(file.savedAt, 1_000);
    assert.ok(file.afterlife && Array.isArray(file.afterlife.cremated));
    assert.deepEqual([...store.map.keys()], [SAVE_KEY]);
  });

  it("applies catch-up decay for the time the app was closed", async () => {
    const store = memoryStore();
    const clock = { now: 1_000_000 };
    const first = await hatched(store, clock);
    // Hatch fully so stats decay (an egg doesn't), then save at a known hunger.
    const file = saved(store);
    file.pet = { ...file.pet, stage: "child", hunger: 90, happiness: 90 };
    store.map.set(SAVE_KEY, JSON.stringify(file));
    first.host.stopTicker();

    clock.now += 2 * 60 * 60 * 1_000; // two hours later, a cold start
    const second = makeHost(store, clock);
    await second.host.start();
    assert.equal(second.host.pet.name, "Pip");
    assert.ok(second.host.pet.hunger < 90, `hunger ${second.host.pet.hunger} should have decayed`);
    assert.equal(saved(store).savedAt, clock.now);
    assert.equal(saved(store).writerId, "device-1", "the writerId survives a restart");
  });

  it("resume catches up in memory and keeps changes made before the pause", async () => {
    const store = memoryStore();
    const clock = { now: 50_000 };
    const { host } = await hatched(store, clock);
    await host.handleMessage({ command: "feed", feedType: "meal" });
    const fedHunger = host.pet.hunger;
    await host.pause();
    // Something else rewrites storage while we're away; resume must not reload it.
    const file = saved(store);
    file.pet = { ...file.pet, name: "Stale" };
    store.map.set(SAVE_KEY, JSON.stringify(file));
    clock.now += 60_000;
    await host.resume();
    host.stopTicker();
    assert.equal(host.pet.name, "Pip");
    assert.ok(host.pet.hunger <= fedHunger);
  });

  it("runs operations in order even when they're fired together", async () => {
    const store = memoryStore();
    const clock = { now: 10_000 };
    const { host } = makeHost(store, clock);
    // Fired without awaiting, as the app lifecycle and webview do.
    const ops = [
      host.start(),
      host.handleMessage({ command: "new_game", name: "Pip" }),
      host.handleMessage({ command: "feed", feedType: "meal" }),
      host.resume(),
    ];
    await Promise.all(ops);
    host.stopTicker();
    assert.equal(host.pet.name, "Pip");
    assert.equal(saved(store).pet.name, "Pip");
  });

  it("ticks every 3 s but only saves every 30 s", async () => {
    const store = memoryStore();
    const clock = { now: 5_000 };
    const { host, posted } = await hatched(store, clock);
    const writes = store.writes;
    const shown = posted.length;
    for (let i = 0; i < 5; i++) { clock.now += 3_000; await host.runTick(); }
    assert.equal(posted.length, shown + 5);
    assert.equal(store.writes, writes, "no save within 30 s of the last one");
    clock.now += TICK_SAVE_INTERVAL_MS;
    await host.runTick();
    assert.equal(store.writes, writes + 1);
  });

  it("ignores token-cost and, without a leaderboard, leaderboard commands", async () => {
    const { host, posted } = await hatched(memoryStore(), { now: 0 });
    const count = posted.length;
    for (const command of ["token_cost", "submit_leaderboard", "sign_in_leaderboard", "open_leaderboard_url"]) {
      await host.handleMessage({ command });
    }
    assert.equal(posted.length, count);
  });

  it("rejects unreadable or unknown-schema saves", () => {
    assert.equal(parseSaveFile(null), null);
    assert.equal(parseSaveFile("{not json"), null);
    assert.equal(parseSaveFile(JSON.stringify({ schema: 99 })), null);
  });
  it("a pet doesn't age while closed, but does at game pace while open", async () => {
    const store = memoryStore();
    const clock = { now: 1_000_000 };
    const host = new MobileHost({ store, post: () => {}, now: () => clock.now, newId: () => "d" });
    await host.start();
    await host.handleMessage({ command: "new_game", name: "Pip", petType: "codeling" });
    const before = host.pet.dayTimer;
    await host.pause();
    clock.now += 3 * 24 * 3_600_000;
    await host.resume();
    assert.equal(host.pet.dayTimer, before, "a closed app is deep idle: no ageing");
    for (let i = 0; i < 20; i++) { clock.now += 3_000; await host.runTick(); }
    assert.ok(host.pet.dayTimer > before, "an open pet ages on its ticks");
    await host.pause(); // stops the tick timer so the test run can exit
  });

  it("one dose of medicine cures on the phone", async () => {
    assert.equal(MOBILE_HOST_FEATURES.medicineDosesToCure, 1, "the doses-left badge says 1");
    const store = memoryStore();
    const clock = { now: 1_000_000 };
    const first = new MobileHost({ store, post: () => {}, now: () => clock.now, newId: () => "d" });
    await first.start();
    await first.handleMessage({ command: "new_game", name: "Pip", petType: "codeling" });
    first.stopTicker();
    const file = JSON.parse(store.map.get(SAVE_KEY));
    file.pet = { ...file.pet, stage: "child", dayTimer: 10, ageDays: 10, sick: true, sleeping: false };
    store.map.set(SAVE_KEY, JSON.stringify(file));
    const host = new MobileHost({ store, post: () => {}, now: () => clock.now, newId: () => "d" });
    await host.start();
    host.stopTicker();
    assert.ok(host.pet.sick);
    await host.handleMessage({ command: "medicine" });
    assert.equal(host.pet.sick, false);
  });

  describe("going to sleep adds a day", () => {
    async function awakeChild(store, clock, petType = "codeling") {
      const host = new MobileHost({ store, post: () => {}, now: () => clock.now, newId: () => "d" });
      await host.start();
      await host.handleMessage({ command: "new_game", name: "Pip", petType });
      host.stopTicker();
      const file = JSON.parse(store.map.get(SAVE_KEY));
      file.pet = { ...file.pet, stage: "child", dayTimer: 10, ageDays: 10, energy: 20, sleeping: false };
      store.map.set(SAVE_KEY, JSON.stringify(file));
      const open = new MobileHost({ store, post: () => {}, now: () => clock.now, newId: () => "d" });
      await open.start();
      open.stopTicker();
      return open;
    }

    it("once per 5 minutes, and the cooldown survives a restart", async () => {
      const store = memoryStore();
      const clock = { now: 1_000_000 };
      const host = await awakeChild(store, clock);
      await host.handleMessage({ command: "sleep" });
      assert.ok(host.pet.sleeping);
      assert.ok(Math.abs(host.pet.dayTimer - 11) < 1e-9, `dayTimer ${host.pet.dayTimer}`);
      assert.ok(host.pet.events.includes("aged_by_sleep"));
      await host.handleMessage({ command: "wake" });
      clock.now += 60_000;
      await host.handleMessage({ command: "sleep" });
      assert.ok(host.pet.dayTimer < 11.5, "a minute later: no second day");
      await host.handleMessage({ command: "wake" });
      // A restart doesn't reset the cooldown
      const again = new MobileHost({ store, post: () => {}, now: () => clock.now, newId: () => "d" });
      await again.start();
      again.stopTicker();
      await again.handleMessage({ command: "sleep" });
      assert.ok(again.pet.dayTimer < 11.5, "still within 5 minutes after a restart");
      await again.handleMessage({ command: "wake" });
      clock.now += 5 * 60_000;
      await again.handleMessage({ command: "sleep" });
      assert.ok(again.pet.dayTimer >= 12 - 1e-9, "5 minutes on: another day");
      await again.pause();
    });

    it("a faster-ageing pet waits less (bytebug: 200 s)", async () => {
      const store = memoryStore();
      const clock = { now: 1_000_000 };
      const host = await awakeChild(store, clock, "bytebug");
      await host.handleMessage({ command: "sleep" });
      await host.handleMessage({ command: "wake" });
      clock.now += 201_000;
      await host.handleMessage({ command: "sleep" });
      assert.ok(host.pet.dayTimer >= 12 - 1e-9, `dayTimer ${host.pet.dayTimer}`);
      await host.pause();
    });
  });

});
