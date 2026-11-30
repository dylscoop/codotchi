// MobileHost with fake storage and a fake clock (bundled by scripts/build.mjs).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MobileHost, KEYS, MOBILE_HOST_FEATURES } from "../build/mobileHost.mjs";

function memoryStore() {
  const map = new Map();
  return {
    map,
    get: async (k) => (map.has(k) ? map.get(k) : null),
    set: async (k, v) => { map.set(k, v); },
    remove: async (k) => { map.delete(k); },
  };
}

function makeHost(store, clock) {
  const posted = [];
  const host = new MobileHost({ store, post: (m) => posted.push(m), now: () => clock.now });
  return { host, posted, last: () => posted.at(-1) };
}

describe("MobileHost", () => {
  it("shows the new-game screen with no save, with IDE-only features off", async () => {
    const { host, last } = makeHost(memoryStore(), { now: 0 });
    await host.start();
    assert.equal(last().state.needs_new_game, true);
    assert.deepEqual(last().hostFeatures, MOBILE_HOST_FEATURES);
  });

  it("hatches, feeds and saves through the shared router", async () => {
    const store = memoryStore();
    const { host, last } = makeHost(store, { now: 1_000 });
    await host.start();
    await host.handleMessage({ command: "new_game", name: "Pip", petType: "codeling" });
    assert.equal(host.pet.name, "Pip");
    assert.equal(last().type, "stateUpdate");
    assert.equal(last().leaderboardAvailable, false);
    assert.equal(last().deathless, true, "no leaderboard on mobile, so every pet is deathless");

    const before = host.pet.hunger;
    await host.handleMessage({ command: "feed", feedType: "meal" });
    assert.ok(host.pet.hunger >= before);
    const saved = JSON.parse(store.map.get(KEYS.state));
    assert.equal(saved.state.name, "Pip");
    assert.equal(saved.savedAt, 1_000);
  });

  it("applies catch-up decay for the time the app was closed", async () => {
    const store = memoryStore();
    const clock = { now: 1_000_000 };
    const first = makeHost(store, clock);
    await first.host.start();
    await first.host.handleMessage({ command: "new_game", name: "Pip", petType: "codeling" });
    // Hatch fully so stats decay (an egg doesn't), then save at a known hunger.
    const pet = { ...first.host.pet, stage: "child", hunger: 90, happiness: 90 };
    await store.set(KEYS.state, JSON.stringify({ state: pet, savedAt: clock.now }));
    await first.host.pause();

    clock.now += 2 * 60 * 60 * 1_000; // two hours later
    const second = makeHost(store, clock);
    await second.host.start();
    assert.equal(second.host.pet.name, "Pip");
    assert.ok(second.host.pet.hunger < 90, `hunger ${second.host.pet.hunger} should have decayed`);
    assert.equal(JSON.parse(store.map.get(KEYS.state)).savedAt, clock.now);
  });

  it("ticks the pet forward", async () => {
    const store = memoryStore();
    const clock = { now: 5_000 };
    const { host, posted } = makeHost(store, clock);
    await host.start();
    await host.handleMessage({ command: "new_game", name: "Pip", petType: "codeling" });
    const count = posted.length;
    clock.now += 3_000;
    await host.runTick();
    assert.equal(posted.length, count + 1);
    assert.equal(JSON.parse(store.map.get(KEYS.state)).savedAt, clock.now);
  });

  it("ignores leaderboard and token-cost commands", async () => {
    const { host, posted } = makeHost(memoryStore(), { now: 0 });
    await host.start();
    await host.handleMessage({ command: "new_game", name: "Pip" });
    const count = posted.length;
    for (const command of ["token_cost", "submit_leaderboard", "sign_in_leaderboard", "open_leaderboard_url"]) {
      await host.handleMessage({ command });
    }
    assert.equal(posted.length, count);
  });
});
