import { describe, it } from "node:test";
import * as assert from "node:assert/strict";
import {
  buildGameConfig, catchUp, applyOfflineDecay, createPet, DEFAULT_GAME_CONFIG, MOBILE_GAME_CONFIG,
  TICK_INTERVAL_SECONDS, type GameSettings,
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
});

describe("catchUp", () => {
  const pet = { ...createPet("Pip", "codeling"), hunger: 80, happiness: 80 };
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
