import { describe, it } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "fs";
import * as path from "path";
import * as vm from "vm";
import { createPet, rollOldAgeDeath, oldAgeCareScore, serialiseState, deserialiseState, SLEEP_ENERGY_THRESHOLD, sleep } from "../../src/gameEngine";

// Checks for the webview reaction animations (sidebar.js) and the hatching
// egg (sprites.js). PyCharm copies the same vscode/media files at build time.
const media = path.join(__dirname, "../../../media");
const repoRoot = path.join(__dirname, "../../../..");
const sidebarSource = fs.readFileSync(path.join(media, "sidebar.js"), "utf8");

describe("manual sleep button energy gate", () => {
  it("matches both engine thresholds", () => {
    const kotlin = fs.readFileSync(path.join(repoRoot,
      "pycharm/src/main/kotlin/com/codotchi/engine/Constants.kt"), "utf8");
    assert.equal(SLEEP_ENERGY_THRESHOLD, 40);
    assert.equal(Number(/var SLEEP_ENERGY_THRESHOLD = (\d+)/.exec(sidebarSource)?.[1]), SLEEP_ENERGY_THRESHOLD);
    assert.equal(Number(/const val SLEEP_ENERGY_THRESHOLD: Int = (\d+)/.exec(kotlin)?.[1]), SLEEP_ENERGY_THRESHOLD);
  });

  it("keeps Sleep clickable at every energy, keeps normal Wake enabled, and retains pause/nap guards", () => {
    const start = sidebarSource.indexOf("    // Update sleep/wake button label");
    const end = sidebarSource.indexOf("    // Medicine doses-left badge", start);
    assert.ok(start >= 0 && end > start);
    const sleepWakeBtn = { disabled: false, title: "", textContent: "", dataset: {} };
    const context = vm.createContext({ sleepWakeBtn, SLEEP_ENERGY_THRESHOLD,
      document: { getElementById: () => sleepWakeBtn }, customCharBySpriteType: null });
    for (const [energy, sleeping, paused, nap, disabled] of [
      [39, false, false, 0, false], [40, false, false, 0, false],
      [100, false, false, 0, false], [100, true, false, 0, false],
      [39, false, true, 0, true], [100, true, true, 0, true],
      [39, true, false, 60, true],
    ]) {
      context.state = { energy, sleeping, paused, breakNapTicksRemaining: nap };
      vm.runInContext(`{ ${sidebarSource.slice(start, end)} }`, context);
      assert.equal(sleepWakeBtn.disabled, disabled, JSON.stringify(context.state));
      if (!nap) { assert.equal(sleepWakeBtn.title, ""); }
      if (sleeping && !nap) { assert.equal(sleepWakeBtn.textContent, "Wake"); }
    }
  });

  it("clicking Sleep routes to the engine and gives the named not-tired refusal", () => {
    const start = sidebarSource.indexOf('  document.getElementById("btn-sleep-wake").addEventListener');
    const end = sidebarSource.indexOf('  document.getElementById("btn-clean")', start);
    assert.ok(start >= 0 && end > start);
    let click: (() => void) | undefined;
    let command = "";
    const button = { dataset: { sleeping: "false" }, addEventListener: (_: string, fn: () => void) => { click = fn; } };
    const context = vm.createContext({ document: { getElementById: () => button },
      vscode: { postMessage: (message: { command: string }) => { command = message.command; } } });
    vm.runInContext(sidebarSource.slice(start, end), context);
    assert.ok(click);
    click();
    assert.equal(command, "sleep");
    for (const energy of [40, 100]) {
      const next = sleep({ ...createPet("Pixel", "codeling"), energy });
      assert.equal(next.sleeping, false);
      const event = next.events[0];
      const expression = /"sleep_refused_high_energy": ([^\n]+),/.exec(sidebarSource)?.[1];
      assert.ok(expression);
      assert.equal(event, "sleep_refused_high_energy");
      assert.equal(vm.runInNewContext(expression, { n: next.name }), "Pixel is not tired enough to sleep yet");
    }
  });
});

describe("old-age care score display", () => {
  it("adds only the score line after old-age death, including after reload", () => {
    const start = sidebarSource.indexOf("  function renderDeadScreen(");
    const end = sidebarSource.indexOf("  function drawGridOutline(", start);
    const deadStats = { textContent: "" };
    const context = vm.createContext({ deadStats, deadScreen: null, deadHeir: null,
      deadTime: null, deadEventLog: null, highScoreSection: null,
      leaderboardSection: null, lbDeleteSection: null, btnViewLB: null,
      socialEnabled: false, formatAge: (age: number) => `${age} days` });
    vm.runInContext(sidebarSource.slice(start, end), context);
    const senior = { ...createPet("Pixel", "codeling"), stage: "senior", ageDays: 365, wasSickToday: true };
    const dead = rollOldAgeDeath(senior, 0);
    for (const pet of [dead, deserialiseState(serialiseState(dead))]) {
      context.pet = { ...pet, oldAgeCareScore: oldAgeCareScore(pet) };
      vm.runInContext("renderDeadScreen(pet, null)", context);
      assert.equal(deadStats.textContent, "Pixel lived 365 days.\nStage reached: senior.\nCare score: 50");
    }
    for (const pet of [senior, { ...dead, recentEventLog: ["died"] }]) {
      context.pet = { ...pet, oldAgeCareScore: oldAgeCareScore(pet) };
      vm.runInContext("renderDeadScreen(pet, null)", context);
      assert.ok(!deadStats.textContent.includes("Care score"));
    }
  });
});

function loadSpriteWindow(document?: { createElement(): unknown }): Record<string, any> {
  const window: Record<string, unknown> = {};
  const context = vm.createContext({ window, document });
  for (const file of ["spriteConstants.js", "sprites.generated.js", "sprites.js"]) {
    const source = fs.readFileSync(path.join(media, file), "utf8").replace(/^﻿/, "");
    vm.runInContext(source, context, { filename: file });
  }
  return window as Record<string, any>;
}

/** Canvas 2D context stand-in that counts method calls and accepts any property. */
function mockCtx(): { ctx: any; calls: Record<string, number> } {
  const calls: Record<string, number> = {};
  const props: Record<string, unknown> = {};
  const ctx = new Proxy(props, {
    get(target, key: string) {
      if (key in target) { return target[key]; }
      return () => { calls[key] = (calls[key] ?? 0) + 1; };
    },
    set(target, key: string, value) { target[key] = value; return true; },
  });
  return { ctx, calls };
}

function drawEgg(spriteType: string, dayTimer: number): Record<string, number> {
  const w = loadSpriteWindow();
  const { ctx, calls } = mockCtx();
  w.renderSpriteGrid(ctx, { spriteType, stage: "egg", dayTimer, weight: 40 },
    10, 10, false, 0, 0,
    w.SPRITE_STAGE_SCALES, w.spriteWeightWidthMult, w.spriteGetPalette,
    w.spriteHeightRatio, w.spriteQuadBellySag);
  return calls;
}

describe("shop hats on the shared canvas", () => {
  it("draws hats for every stage and shipped species, including the senior cat lying down", () => {
    const w = loadSpriteWindow({ createElement: () => ({ getContext: () => mockCtx().ctx }) });
    const state = { alive: true, weight: 50, trainer: { wornHat: "crown" } };
    function draw(spriteType: string, stage: string, resting = false): number {
      let goldPixels = 0;
      const { ctx } = mockCtx();
      ctx.fillRect = () => { if (ctx.fillStyle === "#ffcb47") { goldPixels++; } };
      w.renderSpriteGrid(ctx, { ...state, spriteType, stage, resting }, 20, 45, false, -1, 0,
        w.SPRITE_STAGE_SCALES, w.spriteWeightWidthMult, w.spriteGetPalette, w.spriteHeightRatio, w.spriteQuadBellySag);
      return goldPixels;
    }
    for (const species of ["classic", "cat", "dog", "dragon", "kangaroo", "sheep", "snake", "tim", "stu"]) {
      for (const stage of ["baby", "child", "teen", "adult", "senior"]) {
        assert.ok(draw(species, stage) > 0, `${species} ${stage}`);
      }
      assert.equal(draw(species, "egg"), 0, `${species} egg`);
    }
    assert.ok(draw("cat", "senior", true) > 0);
  });
});

function reactionDurationKeys(): string[] {
  const block = /const REACTION_DURATIONS = \{([\s\S]*?)\};/.exec(sidebarSource);
  assert.ok(block, "REACTION_DURATIONS not found in sidebar.js");
  return [...block[1].matchAll(/^\s*(\w+):\s*\d+/gm)].map((m) => m[1]);
}

describe("webview reactions (vscode/media/sidebar.js)", () => {
  it("has a died and a hatched reaction", () => {
    const keys = reactionDurationKeys();
    assert.ok(keys.includes("died"));
    assert.ok(keys.includes("hatched"));
  });

  it("draws every reaction in REACTION_DURATIONS", () => {
    for (const key of reactionDurationKeys()) {
      assert.ok(sidebarSource.includes(`case "${key}":`), `no case "${key}" in drawBodyWithReaction`);
    }
  });

  it("eats a meal for twice as long as a snack, bobbing twice", () => {
    const dur = (k: string) => Number(new RegExp(`^\\s*${k}:\\s*(\\d+)`, "m").exec(sidebarSource)![1]);
    assert.equal(dur("fed_meal"), 1000);
    assert.equal(dur("fed_meal"), 2 * dur("fed_snack"));
    assert.match(sidebarSource, /var bobs = reaction\.type === "fed_meal" \? 2 : 1;/);
  });

  it("queues died on death and hatched on egg -> baby", () => {
    assert.match(sidebarSource, /pushReaction\("died"/);
    assert.match(sidebarSource, /"evolved_to_baby"\) \{ pushReaction\("hatched"/);
  });
});

describe("hatching egg (vscode/media/sprites.js)", () => {
  it("uses the same hatch threshold as the TypeScript and Kotlin engines", () => {
    const hatchDays = loadSpriteWindow().SPRITE_EGG_HATCH_DAYS;
    const ts = fs.readFileSync(path.join(repoRoot, "packages/core/src/gameEngine.ts"), "utf8");
    const kt = fs.readFileSync(
      path.join(repoRoot, "pycharm/src/main/kotlin/com/codotchi/engine/Constants.kt"), "utf8");
    assert.equal(Number(/^\s*egg:\s*([\d.]+)/m.exec(ts)?.[1]), hatchDays);
    assert.equal(Number(/"egg"\s+to\s+([\d.]+)/.exec(kt)?.[1]), hatchDays);
  });

  for (const spriteType of ["dog", "classic"]) {
    it(`${spriteType}: no cracks on a fresh egg`, () => {
      const calls = drawEgg(spriteType, 0);
      assert.equal(calls["ellipse"], 1);
      assert.equal(calls["stroke"] ?? 0, 0);
    });

    it(`${spriteType}: one crack from half-way`, () => {
      const calls = drawEgg(spriteType, 0.04 * 0.6);
      assert.equal(calls["stroke"], 1);
      assert.equal(calls["lineTo"], 5);
    });

    it(`${spriteType}: second crack from 80%`, () => {
      const calls = drawEgg(spriteType, 0.04 * 0.9);
      assert.equal(calls["stroke"], 1);
      assert.equal(calls["lineTo"], 7);
    });
  }
});

describe("mood layer (vscode/media/sprites.js window.spriteMood)", () => {
  const mood = loadSpriteWindow().spriteMood;
  const box = { x: 40, y: 20, w: 32, h: 32 };
  const alive = { alive: true, stage: "adult", sleeping: false, sick: false, mood: "neutral" };

  it("picks the mood shown by the webview", () => {
    assert.equal(mood.current({ ...alive, mood: "happy" }, null, false), "happy");
    assert.equal(mood.current({ ...alive, mood: "sad" }, null, false), "sad");
    assert.equal(mood.current({ ...alive, sleeping: true, mood: "sleeping" }, null, false), "sleeping");
    assert.equal(mood.current({ ...alive, mood: "happy" }, "fed_meal", false), "eating");
    assert.equal(mood.current(alive, null, true), "eating");
    assert.equal(mood.current(alive, null, false), null);
    assert.equal(mood.current({ ...alive, sick: true, mood: "sick" }, null, false), null);
    assert.equal(mood.current({ ...alive, stage: "egg", mood: "happy" }, null, false), null);
    assert.equal(mood.current({ ...alive, alive: false, mood: "happy" }, null, false), null);
  });

  it("cycles the chomp through three frames and leaves neutral unscaled", () => {
    assert.deepEqual([0, 8, 16, 24].map((t) => mood.frame("eating", t)), [0, 1, 2, 0]);
    assert.deepEqual([0, 1, 2].map((f) => mood.scaleY("eating", f)), [1, 0.92, 1.04]);
    assert.equal(mood.scaleY(null, 0), 1);
    assert.ok(mood.scaleY("sleeping", 0) < 1);
  });

  it("draws a bowl only for a meal — no plate for a snack, nothing while sleeping", () => {
    const eating = mockCtx();
    mood.drawProps(eating.ctx, "eating", 0, box, false, false);
    assert.ok((eating.calls["fillRect"] ?? 0) >= 3, "eating: no bowl drawn");

    // The blanket read as a blue box and the pillow as a white box (BUGFIX-178)
    for (const [m, snack] of [["eating", true], ["sleeping", false], ["happy", false]] as const) {
      const { ctx, calls } = mockCtx();
      mood.drawProps(ctx, m, 0, box, false, snack);
      assert.equal(calls["fillRect"] ?? 0, 0, `${m}${snack ? " (snack)" : ""}: no props expected`);
    }
  });

  it("empties the bowl across the chomp", () => {
    const fills = [0, 1, 2].map((f) => {
      const { ctx, calls } = mockCtx();
      mood.drawProps(ctx, "eating", f, box, false, false);
      return calls["fillRect"];
    });
    assert.deepEqual(fills, [4, 4, 3]);
  });

  it("spawns crumbs on the chomp frame and tears that fall to the floor", () => {
    const particles: any[] = [];
    mood.spawn(particles, "eating", 1, true, box, false, 1 / 60, () => 0);
    assert.ok(particles.length >= 2 && particles.every((p) => p.kind === "crumb"));

    const tears: any[] = [];
    mood.spawn(tears, "sad", 1, true, box, false, 1 / 60, () => 0);
    assert.equal(tears[0].kind, "tear");
    for (let i = 0; i < 120 && tears.length; i++) { mood.step(tears, 1 / 60, box.y + box.h); }
    assert.equal(tears.length, 0, "tear should land on the floor and vanish");
  });

  it("caps the particle pool", () => {
    const particles: any[] = [];
    for (let i = 0; i < 100; i++) { mood.spawn(particles, "sleeping", 0, false, box, false, 10, () => 0); }
    assert.ok(particles.length <= 20);
  });

  /** Run a mood over `ticks` frames from animTick 0 and count what it does. */
  function runMood(m: string, ticks: number) {
    const particles: any[] = [];
    let spawned = 0, burstTicks = 0, stretched = 0, lastFrame = -1;
    for (let t = 0; t < ticks; t++) {
      const f = mood.frame(m, t);
      const before = particles.length;
      mood.spawn(particles, m, f, f !== lastFrame, box, false, 1 / 60, Math.random);
      spawned += particles.length - before;
      particles.length = 0;
      if (f > 0) { burstTicks++; }
      if (mood.scaleY(m, f) > 1) { stretched++; }
      lastFrame = f;
    }
    return { spawned, burstTicks, stretched };
  }

  it("plays happy as a short burst about every 30 s, still in between", () => {
    assert.equal(mood.frame("happy", 0), 0);
    assert.equal(mood.frame("happy", 900), 0);
    assert.equal(mood.scaleY("happy", 0), 1);
    // First burst ~20 s in: frames 1, 2, 1, 2 then idle
    assert.deepEqual([1200, 1215, 1230, 1245, 1260].map((t) => mood.frame("happy", t)), [1, 2, 1, 2, 0]);
    const oneMinute = runMood("happy", 3600);
    assert.equal(oneMinute.burstTicks, 120, "two 1-second bursts per minute");
    assert.equal(oneMinute.stretched, 60, "stretch only on the pulse frames");
    assert.ok(oneMinute.spawned >= 4 && oneMinute.spawned <= 8, `sparkles: ${oneMinute.spawned}`);
  });

  it("keeps sad drooped but only cries in bursts", () => {
    assert.equal(mood.scaleY("sad", 0), 0.95);
    assert.equal(mood.scaleY("sad", 1), 0.95);
    assert.equal(runMood("sad", 500).spawned, 0, "no tears before the first burst");
    assert.equal(runMood("sad", 1800).spawned, 3, "one burst of three tears");
  });

  it("never spawns particles for a neutral pet", () => {
    const particles: any[] = [];
    mood.spawn(particles, null, 0, true, box, false, 10, () => 0);
    assert.equal(particles.length, 0);
  });
});

describe("per-mood sprite grids (renderSpriteGrid hook)", () => {
  function drawSheep(w: Record<string, any>, state: Record<string, unknown>): Record<string, number> {
    const { ctx, calls } = mockCtx();
    w.renderSpriteGrid(ctx, { spriteType: "sheep", stage: "adult", weight: 50, ...state },
      10, 10, false, 0, 0,
      w.SPRITE_STAGE_SCALES, w.spriteWeightWidthMult, w.spriteGetPalette,
      w.spriteHeightRatio, w.spriteQuadBellySag);
    return calls;
  }

  it("uses DEFS[type][stage_mood] when present and the stage grid otherwise", () => {
    const w = loadSpriteWindow();
    const normal = w.SPRITES.sheep.adult;
    // A single-pixel stand-in grid of the same size makes the difference easy to see
    const tiny = normal.map((row: number[], r: number) => row.map((_: number, c: number) => (r === 0 && c === 0 ? 1 : 0)));
    w.SPRITES.sheep.adult_sleeping = tiny;
    w.invalidateSpriteRasterCache();
    const asleep = drawSheep(w, { mood: "sleeping", sleeping: true });
    const awake = drawSheep(w, { mood: "happy" });
    assert.ok(asleep["fillRect"] < awake["fillRect"], `mood grid not used: ${asleep["fillRect"]} vs ${awake["fillRect"]}`);
  });

  it("ships no per-mood grids, only the senior cat's lying pose", () => {
    const w = loadSpriteWindow();
    for (const [type, stages] of Object.entries(w.SPRITES as Record<string, Record<string, unknown>>)) {
      const extra = Object.keys(stages).filter((k) => k.includes("_"));
      assert.deepEqual(extra, type === "cat" ? ["senior_lying"] : [], `${type}: ${extra.join(", ")}`);
    }
  });
});

describe("lying pose at rest (renderSpriteGrid hook)", () => {
  function drawSheep(w: Record<string, any>, state: Record<string, unknown>): Record<string, number> {
    const { ctx, calls } = mockCtx();
    w.renderSpriteGrid(ctx, { spriteType: "sheep", stage: "adult", weight: 50, ...state },
      10, 10, false, 0, 0,
      w.SPRITE_STAGE_SCALES, w.spriteWeightWidthMult, w.spriteGetPalette,
      w.spriteHeightRatio, w.spriteQuadBellySag);
    return calls;
  }

  it("uses DEFS[type][stage_lying] at rest and the stage grid when moving", () => {
    const w = loadSpriteWindow();
    // A single-pixel stand-in lying grid makes the difference easy to see
    w.SPRITES.sheep.adult_lying = w.SPRITES.sheep.adult.map((row: number[], r: number) =>
      row.map((_: number, c: number) => (r === 0 && c === 0 ? 1 : 0)));
    w.invalidateSpriteRasterCache();
    const resting = drawSheep(w, { resting: true });
    const moving  = drawSheep(w, { resting: false });
    assert.ok(resting["fillRect"] < moving["fillRect"], `lying grid not used: ${resting["fillRect"]} vs ${moving["fillRect"]}`);
  });

  it("walks the senior cat as the adult art", () => {
    const w = loadSpriteWindow();
    assert.ok(!w.SPRITES.cat.senior && w.SPRITES.cat.adult && w.SPRITES.cat.senior_lying);
  });

  it("only species with a lying grid have a lying pose", () => {
    const w = loadSpriteWindow();
    assert.equal(w.spriteHasLyingPose({ spriteType: "cat", stage: "senior" }), true);
    assert.equal(w.spriteHasLyingPose({ spriteType: "cat", stage: "adult" }), false);
    assert.equal(w.spriteHasLyingPose({ spriteType: "dog", stage: "senior" }), false);
  });

  it("rests when still on the floor, perched or asleep, and skips the sleep squash when lying", () => {
    assert.ok(sidebarSource.includes(
      '(!catErrand && !walking && petY >= floorY - 0.5);'));
    assert.ok(sidebarSource.includes('var onPerch  = catErrand && catErrand.kind === "climb" && catErrand.phase === "perch";'));
    assert.ok(sidebarSource.includes("lying ? 1 : window.spriteMood.scaleY(mood, moodFrame)"));
    assert.ok(sidebarSource.includes("{ sleeping: false, displayMood: null, resting: false }"), "bounds are measured standing");
  });
});

describe("pet stands still while eating a meal (sidebar.js)", () => {
  it("locks movement during the fed_meal reaction so the bowl stays put", () => {
    assert.match(sidebarSource,
      /\} else if \(activeReaction && \(activeReaction\.type === "fed_meal" \|\| activeReaction\.type === "tail_chase"\)\) \{[^}]*petVx = 0;/);
    const lock = sidebarSource.indexOf('activeReaction.type === "tail_chase")) {');
    const wander = sidebarSource.indexOf("// ── Normal movement");
    assert.ok(lock > 0 && lock < wander, "fed_meal lock must come before the wander branch");
  });
});

describe("care buttons while sick (sidebar.js)", () => {
  it("greys out Feed, Snack, Play and Praise and explains a refused praise", () => {
    assert.match(sidebarSource,
      /if \(isSick\) \{\s*\["btn-feed-meal", "btn-feed-snack", "btn-play", "btn-praise"\]/);
    assert.match(sidebarSource, /"praise_refused_sick":\s+n \+ " is too sick for praise/);
  });
});

describe("snack answer text waits for the pet to eat (sidebar.js)", () => {
  it("holds answered-call events when a snack is placed and releases them on every eat path", () => {
    assert.match(sidebarSource, /if \(snackPlaced && !REDUCED_MOTION\) \{\s*heldSnackAnswers = heldSnackAnswers\.concat\(events\.filter\(isAnsweredCall\)\);\s*events = events\.filter/);
    const eats = sidebarSource.split("releaseSnackAnswers();").length - 1;
    const consumed = sidebarSource.split('vscode.postMessage({ command: "snack_consumed" });').length - 1;
    assert.ok(consumed > 0);
    assert.equal(eats, consumed, "every snack_consumed path must release the held text");
  });

  it("logs the filtered events, not the raw state.events", () => {
    assert.ok(sidebarSource.includes("appendEvents(events, state.name, state);"));
    assert.ok(!sidebarSource.includes("appendEvents(state.events"));
  });
});

describe("pat reaction (vscode/media/sprites.js window.spritePat)", () => {
  const w = loadSpriteWindow();
  const pat = w.spritePat;
  const spriteTypes = Object.keys(w.SPRITE_ANIMAL_PALETTES ?? {}).length > 0
    ? Object.keys(w.SPRITE_ANIMAL_PALETTES)
    : ["classic", "sheep", "snake", "tim", "stu", "kangaroo", "dog", "cat", "dragon"];
  const box = { x: 40, y: 20, w: 32, h: 32 };

  it("has its own motion for every built-in pet", () => {
    for (const type of ["classic", "sheep", "snake", "tim", "stu", "kangaroo", "dog", "cat", "dragon"]) {
      assert.equal(typeof pat.MOTION[type], "function", type);
    }
  });

  it("starts and ends every motion at rest, with finite values in between", () => {
    for (const type of [...spriteTypes, "unknown"]) {
      for (const t of [0, 1]) {
        const m = pat.motion(type, t);
        assert.ok(Math.abs(m.dx) < 1e-6 && Math.abs(m.dy) < 1e-6 && Math.abs(m.rot) < 1e-6, `${type} t=${t}`);
        assert.ok(Math.abs(m.sx - 1) < 1e-6 && Math.abs(m.sy - 1) < 1e-6, `${type} t=${t}`);
      }
      const mid = pat.motion(type, 0.3);
      for (const v of [mid.dx, mid.dy, mid.sx, mid.sy, mid.rot]) { assert.ok(Number.isFinite(v), type); }
    }
  });

  it("moves each pet mid-pat", () => {
    for (const type of ["classic", "sheep", "snake", "tim", "kangaroo", "dog", "cat", "dragon"]) {
      const m = pat.motion(type, 0.3);
      const moved = Math.abs(m.dx) + Math.abs(m.dy) + Math.abs(m.sx - 1) + Math.abs(m.sy - 1) + Math.abs(m.rot);
      assert.ok(moved > 0.01, type);
    }
  });

  it("draws the patting hand and the human blush", () => {
    const { ctx, calls } = mockCtx();
    pat.drawHand(ctx, 0.25, box, false, 2);
    assert.ok((calls.fillRect ?? 0) >= 6);
    const blush = mockCtx();
    pat.drawBlush(blush.ctx, "tim", 0.5, box, 2);
    assert.equal(blush.calls.fillRect, 2);
    const none = mockCtx();
    pat.drawBlush(none.ctx, "dog", 0.5, box, 2);
    assert.equal(none.calls.fillRect ?? 0, 0);
  });

  it("draws the patting hand at half a prop-pixel per hand pixel", () => {
    for (const px of [2, 4, 5, 8]) {
      const rects: number[][] = [];
      const ctx = new Proxy({} as any, {
        get(t, k: string) { return k in t ? t[k] : k === "fillRect" ? (...a: number[]) => { rects.push(a); } : () => undefined; },
        set(t, k: string, v) { t[k] = v; return true; },
      });
      pat.drawHand(ctx, 0.25, box, false, px);
      const w = Math.max(...rects.map((r) => r[0] + r[2])) - Math.min(...rects.map((r) => r[0]));
      const h = Math.max(...rects.map((r) => r[1] + r[3])) - Math.min(...rects.map((r) => r[1]));
      assert.ok(Math.abs(w - 3.5 * px) <= 1, `width at px=${px}: ${w}`);    // was 7 * px
      assert.ok(Math.abs(h - 3.5 * px) <= 1, `height at px=${px}: ${h}`);   // was 7 * px
      for (const r of rects) { assert.ok(r[2] >= 1 && r[3] >= 1 && Number.isInteger(r[0]) && Number.isInteger(r[1])); }
    }
  });

  it("spawns hearts for every pet, prr for the cat and smoke for the dragon, within the cap", () => {
    const particles: any[] = [];
    pat.spawn(particles, "dog", box, false, 1, () => 0);
    assert.deepEqual(particles.map((p) => p.kind), ["heart"]);
    const cat: any[] = [];
    pat.spawn(cat, "cat", box, false, 1, () => 0);
    assert.ok(cat.some((p) => p.kind === "prr"));
    const dragon: any[] = [];
    pat.spawn(dragon, "dragon", box, true, 1, () => 0);
    assert.ok(dragon.some((p) => p.kind === "puff"));
    const many: any[] = [];
    for (let i = 0; i < 100; i++) { pat.spawn(many, "cat", box, false, 1, () => 0); }
    assert.ok(many.length <= 24);
    const { ctx, calls } = mockCtx();
    w.spriteMood.drawParticles(ctx, [...cat, ...dragon], 2);
    assert.ok((calls.fillRect ?? 0) + (calls.fillText ?? 0) >= 3);
  });
});

describe("clean, scold and kick reactions (vscode/media/sprites.js window.spriteCare)", () => {
  const w = loadSpriteWindow();
  const care = w.spriteCare;
  const pets = ["classic", "sheep", "snake", "tim", "stu", "kangaroo", "dog", "cat", "dragon"];
  const box = { x: 40, y: 20, w: 32, h: 32 };
  const rest = (m: any) => Math.abs(m.dx) < 1e-6 && Math.abs(m.dy) < 1e-6 && Math.abs(m.rot) < 1e-6 &&
    Math.abs(m.sx - 1) < 1e-6 && Math.abs(m.sy - 1) < 1e-6 && !m.flip;
  const moved = (m: any) => Math.abs(m.dx) + Math.abs(m.dy) + Math.abs(m.sx - 1) + Math.abs(m.sy - 1) +
    Math.abs(m.rot) + (m.flip ? 1 : 0);

  it("gives every built-in pet its own Clean and Scold reaction", () => {
    for (const type of pets) {
      assert.equal(typeof care.CLEAN_MOTION[type], "function", type);
      assert.equal(typeof care.SCOLD_MOTION[type], "function", type);
    }
  });

  it("starts and ends at rest, stays finite, and falls back to Classic for other species", () => {
    for (const type of [...pets, "rat", "unknown"]) {
      for (const fn of [care.cleanMotion, care.scoldMotion]) {
        assert.ok(rest(fn(type, 0)) && rest(fn(type, 1)), type);
        for (const t of [0.2, 0.55, 0.7, 0.85]) {
          const m = fn(type, t);
          for (const v of [m.dx, m.dy, m.sx, m.sy, m.rot]) { assert.ok(Number.isFinite(v), `${type} ${t}`); }
        }
      }
    }
    assert.deepEqual(care.cleanMotion("rat", 0.8), care.cleanMotion("classic", 0.8));
    assert.deepEqual(care.scoldMotion("unknown", 0.75), care.scoldMotion("classic", 0.75));
  });

  it("holds still while the broom sweeps, then every pet reacts", () => {
    for (const type of pets) {
      assert.ok(rest(care.cleanMotion(type, 0.3)), type);
      assert.ok(moved(care.cleanMotion(type, 0.78)) > 0.01, type);
      assert.ok(moved(care.scoldMotion(type, 0.75)) > 0.01, type);
    }
  });

  it("turns the cat, sheep, Skippy, Tim and Stu away while they sulk", () => {
    for (const type of ["cat", "sheep", "kangaroo", "tim", "stu"]) {
      assert.equal(care.scoldMotion(type, 0.85).flip, true, type);
    }
    for (const type of ["dog", "snake", "dragon", "classic"]) {
      assert.equal(care.scoldMotion(type, 0.85).flip, false, type);
    }
  });

  it("sweeps the broom across the floor and stops once the sweep ends", () => {
    const a = care.cleanToolPos(0.05, 300, true), b = care.cleanToolPos(0.55, 300, true);
    assert.ok(a && b && a.x < b.x);
    const r = care.cleanToolPos(0.05, 300, false);
    assert.ok(r && r.x > 150);
    assert.equal(care.cleanToolPos(0.7, 300, true), null);
    assert.equal(care.cleanTool("stu"), "vac");
    assert.equal(care.cleanTool("dog"), "broom");
    for (const tool of ["broom", "vac"]) {
      const { ctx, calls } = mockCtx();
      care.drawCleanTool(ctx, tool, care.cleanToolPos(0.3, 300, true), 120, 2);
      assert.ok((calls.fillRect ?? 0) >= 5, tool);
    }
  });

  it("turns each poop to sparkles once as the broom reaches it", () => {
    const memo: any = { pooXs: [100, 200], pooY: 100, floorY: 120, done: {} };
    const particles: any[] = [];
    care.spawnClean(particles, "dog", box, false, 0.016, () => 0.9, 0.2, memo, { x: 101, alpha: 1, stroke: 0 });
    assert.equal(particles.filter((p) => p.kind === "sparkle").length, 4);
    care.spawnClean(particles, "dog", box, false, 0.016, () => 0.9, 0.21, memo, { x: 102, alpha: 1, stroke: 0 });
    assert.equal(particles.filter((p) => p.kind === "sparkle").length, 4);
    assert.deepEqual(memo.done, { 0: true });
  });

  it("shakes water off the dog and blows one smoke ring for the dragon", () => {
    const dog: any[] = [];
    care.spawnClean(dog, "dog", box, false, 1, () => 0, 0.8, { done: {} }, null);
    assert.ok(dog.some((p) => p.kind === "drop"));
    const dragon: any[] = [];
    const memo: any = { done: {} };
    for (const t of [0.75, 0.8, 0.9]) { care.spawnClean(dragon, "dragon", box, false, 0.016, () => 0, t, memo, null); }
    assert.equal(dragon.filter((p) => p.kind === "ring").length, 1);
  });

  it("scold: one sweat drop and one word per scold, with the dog's dots and the snake's hiss", () => {
    for (const [type, word] of [["cat", "hmph"], ["dog", "..."], ["snake", "sss"]]) {
      const particles: any[] = [];
      const memo: any = {};
      for (const t of [0.3, 0.6, 0.7, 0.9]) { care.spawnScold(particles, type, box, false, 0.016, () => 0.99, t, memo); }
      assert.equal(particles.filter((p) => p.kind === "sweat").length, 1, type);
      assert.deepEqual(particles.filter((p) => p.kind === "word").map((p) => p.text), [word]);
    }
    const { ctx, calls } = mockCtx();
    care.drawScoldHand(ctx, 0.2, box, false, 4);
    assert.equal(calls.fillRect, 4);   // cuff, fist, raised finger, knuckles
    const after = mockCtx();
    care.drawScoldHand(after.ctx, 0.6, box, false, 4);
    assert.equal(after.calls.fillRect ?? 0, 0);
    const parts = mockCtx();
    w.spriteMood.drawParticles(parts.ctx, [
      { kind: "sweat", x: 1, y: 1, age: 0, life: 1 }, { kind: "word", text: "hmph", x: 1, y: 1, age: 0, life: 1 },
      { kind: "drop", x: 1, y: 1, age: 0, life: 1 }, { kind: "ring", x: 9, y: 9, age: 0, life: 1 },
    ], 2);
    assert.ok((parts.calls.fillRect ?? 0) >= 4 && parts.calls.fillText === 1 && parts.calls.arc === 1);
  });

  it("only Classic (and pets drawn as classic) kicks a ball; the kick rests at both ends", () => {
    assert.equal(care.playKicks("classic", "adult"), true);
    assert.equal(care.playKicks("rat", "adult"), true);
    for (const type of ["dog", "cat", "sheep", "snake", "kangaroo", "dragon", "tim", "stu"]) {
      assert.equal(care.playKicks(type, "adult"), false, type);
    }
    assert.ok(rest(care.kickMotion(0)) && rest(care.kickMotion(1)));
    assert.ok(moved(care.kickMotion(0.45)) > 0.01);
    const rolling = care.kickBallPos(0.2, box, false, 300);
    const atFeet = care.kickBallPos(0.45, box, false, 300);
    const flying = care.kickBallPos(0.7, box, false, 300);
    assert.ok(rolling.x > atFeet.x && flying.x > atFeet.x && flying.y < atFeet.y);
    assert.ok(care.kickBallPos(0.7, box, true, 300).x < box.x);
    const { ctx, calls } = mockCtx();
    care.drawKickBall(ctx, atFeet, 2);
    assert.equal(calls.fillRect, 4);
  });
});

describe("naming the pet after it hatches (sidebar.js / sidebar.html)", () => {
  const html = fs.readFileSync(path.join(media, "sidebar.html"), "utf8");

  it("has no name box on the setup screen and a naming prompt instead", () => {
    assert.ok(!html.includes('id="pet-name"'));
    assert.match(html, /id="naming-overlay"/);
    assert.match(html, /id="naming-input"[^>]*maxlength="16"/);
  });

  it("asks only for a hatched, unnamed, living pet, and posts rename", () => {
    const start = sidebarSource.indexOf("  function needsNaming(state)");
    const end = sidebarSource.indexOf("  function setNamingOverlay", start);
    assert.ok(start >= 0 && end > start);
    const ctx = vm.createContext({});
    vm.runInContext(sidebarSource.slice(start, end), ctx);
    const needs = (s: unknown): boolean => vm.runInContext("needsNaming", ctx)(s);
    assert.equal(needs({ alive: true, stage: "baby", nameChosen: false }), true);
    assert.equal(needs({ alive: true, stage: "egg", nameChosen: false }), false);
    assert.equal(needs({ alive: true, stage: "baby", nameChosen: true }), false);
    assert.equal(needs({ alive: true, stage: "adult" }), false, "old saves without the flag are named");
    assert.equal(needs({ alive: false, stage: "baby", nameChosen: false }), false);
    assert.match(sidebarSource, /vscode\.postMessage\(\{ command: "rename", name:/);
    assert.match(sidebarSource, /REACTION_DURATIONS\.hatched \+ 300/);
    assert.match(sidebarSource, /updateNamingPrompt\(state\);/);
  });
});

describe("clean / scold / kick wiring in sidebar.js", () => {
  it("queues the reactions with their memo and draws the props and particles", () => {
    assert.match(sidebarSource, /cleaned:\s+1400/);
    assert.match(sidebarSource, /scolded:\s+1200/);
    assert.match(sidebarSource, /pushReaction\("cleaned", nowMs\);/);
    assert.match(sidebarSource, /_cleanR\.care = cleanMemo\(lastState, petX\)/);
    assert.match(sidebarSource, /window\.spriteCare\.playKicks\(state\.spriteType, state\.stage\) \? window\.spriteCare\.KICK_MS/);
    assert.match(sidebarSource, /case "cleaned":/);
    assert.match(sidebarSource, /window\.spriteCare\.scoldMotion\(state\.spriteType, t\)/);
    assert.match(sidebarSource, /window\.spriteCare\.drawCleanTool\(/);
    assert.match(sidebarSource, /window\.spriteCare\.drawScoldHand\(/);
    assert.match(sidebarSource, /window\.spriteCare\.drawKickBall\(/);
    assert.match(sidebarSource, /drawParticles\(spriteCtx, careParticles/);
    assert.match(sidebarSource, /careParticles = \[\];/);
  });
});

describe("AI-usage device (vscode/media/sprites.js window.spritePat)", () => {
  const w = loadSpriteWindow();
  const pat = w.spritePat;
  const box = { x: 40, y: 20, w: 32, h: 32 };

  it("gives every pet a phone, tablet or laptop", () => {
    for (const type of ["classic", "sheep", "snake", "tim", "stu", "kangaroo", "dog", "cat", "dragon", "unknown"]) {
      assert.ok(["phone", "tablet", "laptop"].includes(pat.device(type)), type);
    }
    assert.equal(pat.device("tim"), "laptop");
    assert.equal(pat.device("dog"), "tablet");
    assert.equal(pat.device("cat"), "phone");
  });

  it("draws each device, and nothing once faded out", () => {
    for (const device of ["phone", "tablet", "laptop"]) {
      const { ctx, calls } = mockCtx();
      pat.drawDevice(ctx, device, box, false, 2, 1, 1, 40);
      assert.ok((calls.fillRect ?? 0) >= 3, device);
    }
    const gone = mockCtx();
    pat.drawDevice(gone.ctx, "laptop", box, false, 2, 1, 0, 40);
    assert.equal(gone.calls.fillRect ?? 0, 0);
  });

  it("keeps every device a few prop-pixels clear of the pet on either side", () => {
    const px = 2;
    assert.ok(pat.DEVICE_GAP >= 3);
    for (const device of ["phone", "tablet", "laptop"]) {
      for (const facingLeft of [false, true]) {
        const rects: number[][] = [];
        const ctx = new Proxy({} as any, {
          get(t, k: string) { return k in t ? t[k] : k === "fillRect" ? (...a: number[]) => { rects.push(a); } : () => undefined; },
          set(t, k: string, v) { t[k] = v; return true; },
        });
        pat.drawDevice(ctx, device, box, facingLeft, px, 1, 1, 40);
        const left  = Math.min(...rects.map((r) => r[0]));
        const right = Math.max(...rects.map((r) => r[0] + r[2]));
        if (facingLeft) { assert.equal(box.x - right, pat.DEVICE_GAP * px, device + " (left)"); }
        else            { assert.equal(left - (box.x + box.w), pat.DEVICE_GAP * px, device + " (right)"); }
      }
    }
  });
});

describe("AI-usage bubble timing (sidebar.js)", () => {
  it("passes the bubble kind through and fades the device with the bubble", () => {
    assert.match(sidebarSource, /showBubble\(message\.text, message\.kind\)/);
    assert.match(sidebarSource, /activeBubble\.kind === "usage"[\s\S]{0,400}bubbleAlpha\(activeBubble, nowMs\)/);
    assert.match(sidebarSource, /var alpha = bubbleAlpha\(activeBubble, nowMs\);/);
  });

  it("bubbleAlpha holds for 6 s and fades over 0.5 s", () => {
    const fn = /function bubbleAlpha\(bubble, nowMs\) \{[\s\S]*?\n  \}/.exec(sidebarSource);
    assert.ok(fn, "bubbleAlpha not found");
    const bubbleAlpha = new Function(`${fn[0]}; return bubbleAlpha;`)();
    const b = { startMs: 0, fadeOutMs: 6000, fadeDurMs: 500 };
    assert.equal(bubbleAlpha(b, 5999), 1);
    assert.ok(Math.abs(bubbleAlpha(b, 6250) - 0.5) < 1e-9);
    assert.equal(bubbleAlpha(b, 6500), 0);
    assert.equal(bubbleAlpha({ startMs: 0, fadeOutMs: Infinity, fadeDurMs: 500 }, 1e9), 1);
    assert.equal(bubbleAlpha(null, 0), 0);
  });
});

describe("Play or Pat banner (sidebar.html)", () => {
  it("is gone from the play overlay", () => {
    const html = fs.readFileSync(path.join(media, "sidebar.html"), "utf8");
    assert.ok(!html.includes("Play or Pat"));
    assert.ok(!sidebarSource.includes("mgTitle"));
  });
});

describe("belly sag (vscode/media/sprites.js)", () => {
  /** Paint a stage's offscreen raster and return its [col,row] cells (wide rects expanded). */
  function cells(spriteType: string, stage: string, weight: number): number[][] {
    const out: number[][] = [];
    const window: Record<string, unknown> = {};
    const fakeCtx = new Proxy({} as Record<string, unknown>, {
      get(target, key: string) {
        if (key in target) { return target[key]; }
        if (key === "fillRect") {
          return (x: number, y: number, w: number) => { for (let i = 0; i < w; i++) { out.push([x + i, y]); } };
        }
        return () => undefined;
      },
      set(target, key: string, value) { target[key] = value; return true; },
    });
    const document = { createElement: () => ({ getContext: () => fakeCtx }) };
    const context = vm.createContext({ window, document });
    for (const file of ["spriteConstants.js", "sprites.generated.js", "sprites.js"]) {
      vm.runInContext(fs.readFileSync(path.join(media, file), "utf8").replace(/^﻿/, ""), context);
    }
    const w = window as Record<string, any>;
    const ctx = new Proxy({}, { get: () => () => undefined, set: () => true });
    w.renderSpriteGrid(ctx, { spriteType, stage, weight, mood: "neutral", alive: true }, 0, 0, true, -1, 0,
      w.SPRITE_STAGE_SCALES, w.spriteWeightWidthMult, w.spriteGetPalette,
      w.spriteHeightRatio, w.spriteQuadBellySag);
    return out;
  }

  it("never bridges the gap between the adult cat's legs (no line under the cat)", () => {
    const w = loadSpriteWindow();
    const legRowStart: number = w.SPRITE_GRID_META.cat.legRowStart;
    const bottom: string = w.GENERATED_SPRITE_DEFS.cat.adult[legRowStart - 1];
    const gap: number[] = [];
    const first = bottom.search(/[^0]/);
    const last = bottom.length - 1 - [...bottom].reverse().join("").search(/[^0]/);
    for (let c = first; c <= last; c++) { if (bottom[c] === "0") { gap.push(c); } }
    assert.ok(gap.length > 0, "the adult cat's bottom body row has a gap");
    const sagRow = cells("cat", "adult", 60).filter(([, r]) => r === legRowStart);
    assert.ok(sagRow.length > 0, "a heavy cat still gets a sag row");
    assert.deepEqual(sagRow.filter(([c]) => gap.includes(c)), []);
  });
});

describe("detected leg walk (vscode/media/sprites.js)", () => {
  /** Paint a dog stage's grid on legFrame; returns the offscreen [col,row] cells. */
  function dogCells(legFrame: number, stage = "adult"): number[][] {
    const cells: number[][] = [];
    const window: Record<string, unknown> = {};
    const fakeCtx = new Proxy({} as Record<string, unknown>, {
      get(target, key: string) {
        if (key in target) { return target[key]; }
        if (key === "fillRect") { return (x: number, y: number) => { cells.push([x, y]); }; }
        return () => undefined;
      },
      set(target, key: string, value) { target[key] = value; return true; },
    });
    const document = { createElement: () => ({ getContext: () => fakeCtx }) };
    const context = vm.createContext({ window, document });
    for (const file of ["spriteConstants.js", "sprites.generated.js", "sprites.js"]) {
      vm.runInContext(fs.readFileSync(path.join(media, file), "utf8").replace(/^﻿/, ""), context);
    }
    const w = window as Record<string, any>;
    const state = { spriteType: "dog", stage, weight: 50, mood: "neutral", alive: true };
    const ctx = new Proxy({}, { get: () => () => undefined, set: () => true });
    w.renderSpriteGrid(ctx, state, 0, 0, true, legFrame, 0,
      w.SPRITE_STAGE_SCALES, w.spriteWeightWidthMult, w.spriteGetPalette,
      w.spriteHeightRatio, w.spriteQuadBellySag);
    return cells;
  }

  for (const stage of ["adult", "teen"]) {
    it(`raises one diagonal group per frame and keeps the other on the floor (${stage})`, () => {
      const meta = loadSpriteWindow().SPRITE_GRID_META.dog;
      const legs: number[][] = meta.legs[stage];
      assert.ok(legs.length >= 2);
      const lift = Math.max(1, Math.round(meta.rows * 0.03));
      const bottoms = [0, 1].map((legFrame) => {
        const cells = dogCells(legFrame, stage);
        return legs.map(([s, e]) => Math.max(...cells.filter(([c]) => c >= s && c <= e).map(([, r]) => r)));
      });
      legs.forEach(([start, end, group], i) => {
        // group 1 is raised on frame 0, group 0 on frame 1
        const planted = bottoms[group === 1 ? 1 : 0][i];
        const raised  = bottoms[group === 1 ? 0 : 1][i];
        assert.equal(raised, planted - lift, `leg ${start}-${end} (group ${group}) lifts by ${lift} rows`);
      });
    });
  }

  it("steps the teen dog's legs in diagonal pairs, not front against back", () => {
    const legs: number[][] = loadSpriteWindow().SPRITE_GRID_META.dog.legs.teen;
    assert.equal(legs.length, 4);
    // the front pair and the back pair each mix both walk groups
    assert.notEqual(legs[0][2], legs[1][2]);
    assert.notEqual(legs[2][2], legs[3][2]);
  });
});

describe("Feature 17 — natural quadruped gait integration", () => {
  function renderer(size = "small") {
    const surfaces: number[][][] = [];
    const main: number[][] = [];
    const window: Record<string, any> = {};
    const makeContext = (cells: number[][]) => new Proxy({} as Record<string, any>, {
      get: (target, key: string) => key in target ? target[key]
        : key === "fillRect" ? (...args: number[]) => cells.push(args) : () => undefined,
      set: (target, key: string, value) => { target[key] = value; return true; },
    });
    const document = { body: { dataset: { petSize: size } }, createElement: () => {
      const cells: number[][] = [];
      surfaces.push(cells);
      return { getContext: () => makeContext(cells) };
    } };
    const context = vm.createContext({ window, document });
    for (const file of ["spriteConstants.js", "sprites.generated.js", "sprites.js"]) {
      vm.runInContext(fs.readFileSync(path.join(media, file), "utf8").replace(/^﻿/, ""), context);
    }
    return { window, surfaces, main, draw(type: string, stage: string, frame: any, extra = {}) {
      main.length = 0;
      window.renderSpriteGrid(makeContext(main), { spriteType: type, stage, weight: 50, alive: true,
        mood: "neutral", ...extra }, 0, 0, true, frame, 0, window.SPRITE_STAGE_SCALES,
      window.spriteWeightWidthMult, window.spriteGetPalette, window.spriteHeightRatio, window.spriteQuadBellySag);
      return JSON.parse(JSON.stringify(main.length ? main : surfaces.at(-1)));
    } };
  }

  it("advances by actual distance, independent of frame rate and direction", () => {
    const walk = loadSpriteWindow().spriteWalk;
    const one = walk.advance(0, 30, 100, false);
    let many = 0;
    for (let i = 0; i < 30; i++) many = walk.advance(many, 1, 100, false);
    assert.ok(Math.abs(one - many) < 1e-10);
    assert.equal(walk.advance(one, 0, 100, false), one);
    assert.equal(walk.advance(0, -30, 100, false), one);
    assert.equal(walk.frame("dog", one, false, false), -1);
    for (const type of ["classic", "tim", "stu", "snake", "kangaroo", "dragon", "rabbit"]) {
      assert.equal(walk.frame(type, one, false, true), null, type);
    }
  });

  it("eases ordinary walking starts, reversals and stops without frame-rate-dependent drift", () => {
    const walk = loadSpriteWindow().spriteWalk;
    const simulate = (target: number, count: number, initial = 0) => {
      let velocity = initial, distance = 0;
      for (let i = 0; i < count; i++) {
        const step = walk.ease(velocity, target, 0.3 / count, 30);
        velocity = step.velocity; distance += step.distance;
      }
      return { velocity, distance };
    };
    const first = walk.ease(0, 30, 0.03, 30);
    assert.ok(first.velocity > 0 && first.velocity < 30);
    assert.ok(first.distance > 0 && first.distance < 30 * 0.03);
    const coarse = simulate(30, 3), fine = simulate(30, 30);
    assert.equal(coarse.velocity, 30);
    assert.ok(Math.abs(coarse.distance - fine.distance) < 1e-10);
    const stop = simulate(0, 30, coarse.velocity);
    assert.equal(stop.velocity, 0, "finite stop, not endless exponentially shrinking drift");
    assert.ok(stop.distance > 0 && stop.distance <= 30 * 0.12);
    const reverse = walk.ease(30, -30, 0.03, 30);
    assert.ok(reverse.velocity > 0, "decelerate before changing direction");
    assert.equal(walk.ease(0, 30, 0, 30).distance, 0);
    assert.ok(sidebarSource.includes("petX += walkStep.distance"));
    assert.ok(sidebarSource.includes("var gaitSpeed = walkEaseUsed ? walkVelocity : petVx"));
    assert.ok(sidebarSource.includes("if (!walkEaseUsed || Math.abs(petX - gaitStartX) <= 0.001) { walkVelocity = 0; }"));
  });

  it("caps the contact dip at one displayed pixel and compensates from root to planted paw", () => {
    const walk = loadSpriteWindow().spriteWalk;
    for (const type of ["dog", "cat", "sheep"]) for (const stage of ["baby", "child", "teen", "adult", "senior"]) {
      const rig = walk.rig(type, stage);
      for (const scale of [0.2, 0.5, 1, 2, 4]) for (let frame = 0; frame < 8; frame++) {
        const body = walk.bodyOffset({ walk: frame }, rig, scale);
        assert.ok(body >= 0 && body <= 1);
        for (let i = 0; i < rig.length; i++) {
          const pose = walk.pose({ walk: frame }, i, rig, 128);
          const root = walk.pixelOffset(pose, pose.root, pose.root, 128);
          const foot = walk.pixelOffset(pose, pose.foot, pose.root, 128);
          assert.equal(Math.round(body * root.bodyWeight), body, "root follows the body");
          assert.equal(Math.round(body * foot.bodyWeight), 0, "body dip never moves the paw");
          if (pose.lift === 0) assert.equal(foot.y, 0, "support paw stays on its own source floor");
        }
      }
    }
    const rig = walk.rig("dog", "adult");
    assert.equal(walk.bodyOffset({ walk: 0 }, rig, 1), 1);
    assert.equal(walk.bodyOffset({ walk: 2 }, rig, 1), 0);
    assert.equal(walk.bodyOffset({ walk: 4 }, rig, 1), 1, "dip twice per paired cycle");
  });

  it("moves front/hind diagonal pairs together at both speeds across every stage", () => {
    const w = loadSpriteWindow();
    for (const type of ["dog", "cat", "sheep"]) for (const stage of ["baby", "child", "teen", "adult", "senior"]) {
      const rig = w.spriteWalk.rig(type, stage);
      const rows = w.SPRITE_GRID_META[type].rows;
      const group = (leg: any[]) => rig.length === 2 || ["front-far", "hind-near"].includes(leg[6]) ? 0 : 0.5;
      for (const trot of [false, true]) for (let frame = 0; frame < 8; frame++) {
        const raised = rig.map((leg: any[], i: number) => {
          const pose = w.spriteWalk.pose({ walk: frame, trot }, i, rig, rows);
          const root = w.spriteWalk.pixelOffset(pose, pose.root, pose.root, rows);
          const foot = w.spriteWalk.pixelOffset(pose, pose.foot, pose.root, rows);
          assert.equal(root.x, 0);
          assert.equal(root.y, 0, "shoulder/hip stays attached");
          assert.ok(Math.abs(foot.x) <= (rows === 32 ? 1 : 3), "restrained paw travel");
          assert.ok(-foot.y <= (rows === 32 ? 1 : 2), "restrained lift");
          const phase = (frame / 8 + group(leg)) % 1;
          assert.equal(foot.y < 0, phase > 0 && phase < 0.5, `${type}/${stage}/${leg[6]} coordinated foot timing`);
          return pose.lift > 0.1;
        });
        for (let a = 0; a < rig.length; a++) for (let b = a + 1; b < rig.length; b++) {
          if (group(rig[a]) === group(rig[b])) assert.equal(raised[a], raised[b], "paired front/hind move together");
          else if (frame % 4 !== 0) assert.notEqual(raised[a], raised[b], "opposite diagonal alternates");
        }
      }
    }
  });

  it("maps only visible limbs, raised feet and fallback grids explicitly", () => {
    const w = loadSpriteWindow();
    const counts: Record<string, number[]> = {
      dog: [4, 2, 4, 3, 4], cat: [3, 4, 2, 3, 3], sheep: [3, 3, 4, 4, 4],
    };
    for (const [type, expected] of Object.entries(counts)) {
      for (const [index, stage] of ["baby", "child", "teen", "adult", "senior"].entries()) {
        const rig = w.spriteWalk.rig(type, stage);
        assert.equal(rig.length, expected[index], `${type}/${stage}`);
        const grid = w.SPRITES[type][stage] || w.SPRITES[type].adult;
        for (const leg of rig) {
          assert.ok(leg[2] < leg[3]);
          assert.ok(grid.slice(leg[2], leg[3] + 1).some((row: number[]) => row.slice(leg[0], leg[1] + 1).some(Boolean)),
            `${type}/${stage}/${leg[6]} maps existing pixels, never a synthetic limb`);
        }
      }
    }
    assert.deepEqual(w.spriteWalk.rig("cat", "senior"), w.spriteWalk.rig("cat", "adult"));
    const childCat = w.spriteWalk.rig("cat", "child");
    assert.ok(childCat.every((leg: number[]) => leg[0] > 35 && leg[3] < 127),
      "exclude the child cat's stray bottom-row pixel; its actual feet are above it");
    assert.equal(w.spriteWalk.rig("dog", "egg"), null);
    assert.equal(w.spriteWalk.rig("classic", "adult"), null);
    const adultDog = w.spriteWalk.rig("dog", "adult");
    assert.equal(w.spriteWalk.legAt(adultDog, 127, 42), 1,
      "the near front paw angles left below the far leg; its toes keep the near-leg phase");
    assert.equal(w.spriteWalk.legAt(adultDog, 113, 140), -1, "tail pixels are not legs");
    assert.equal(w.spriteWalk.legAt(childCat, 127, 35), -1, "stray pixels are not legs");
  });

  it("sweeps planted paws backward with a small forward lift and no invented limbs", () => {
    const walk = loadSpriteWindow().spriteWalk;
    const rig = walk.rig("dog", "child"); // visible front/hind move together
    const stance = [4, 5, 6].map(frame => walk.pose({ walk: frame }, 0, rig, 128));
    assert.ok(stance[0].x < stance[1].x && stance[1].x < stance[2].x,
      "left-facing pet: planted paw travels right relative to the body");
    assert.ok(stance.every(pose => pose.lift === 0));
    const swing = walk.pose({ walk: 1 }, 0, rig, 128);
    assert.ok(swing.lift > 0 && swing.lift <= 2, "small lift, not an exaggerated high step");
    assert.equal(walk.pose({ walk: 1 }, 1, rig, 128).lift, swing.lift);
    const three = walk.rig("cat", "adult");
    assert.equal(new Set(three.map((leg: any[]) => leg[4])).size, 2);
    assert.equal(three[0][4], three[1][4], "front-near and hind-far stay paired");
    assert.notEqual(three[1][4], three[2][4], "remaining hind leg keeps the other diagonal phase");
  });

  for (const type of ["dog", "cat", "sheep"]) for (const stage of ["baby", "child", "teen", "adult", "senior"]) {
    it(`articulates ${type}/${stage} with a rigid tiny torso dip and no feet below the source floor`, () => {
      const r = renderer();
      const neutral: number[][] = r.draw(type, stage, -1);
      const meta = r.window.SPRITE_GRID_META[type];
      const raster = r.surfaces.length > 0;
      const height = Math.round(Math.round(96 * r.window.spritePetSizeMult(type, "small", stage) * r.window.SPRITE_STAGE_SCALES[stage]) * r.window.spriteHeightRatio(type));
      const cellH = Math.max(1, Math.round(height / meta.rows));
      // A rig may root its legs above legRowStart (the senior dog's mid-stride legs)
      const legTop = Math.min(meta.legRowStart, ...(r.window.spriteWalk.rig(type, stage) || []).map((leg: number[]) => leg[2]));
      const boundary = raster ? legTop : height - meta.rows * cellH + legTop * cellH;
      const torso = neutral.filter(([, y]) => y < boundary);
      let changed = false;
      for (let frame = 0; frame < 8; frame++) {
        const cells: number[][] = r.draw(type, stage, { walk: frame, trot: false });
        const frameData = { walk: frame };
        const scale = height / meta.rows;
        const body = r.window.spriteWalk.bodyOffset(frameData, r.window.spriteWalk.rig(type, stage), raster ? scale : cellH);
        const shift = raster ? Math.floor(body / scale) : body;
        assert.deepEqual(cells.slice(0, torso.length), torso.map(([x, y, w, h]) => [x, y + shift, w, h]),
          "torso shape/colours are preserved, only translated by the compensated dip");
        assert.ok(Math.max(...cells.map(([, y, , h]) => y + h)) <= Math.max(...neutral.map(([, y, , h]) => y + h)));
        changed ||= JSON.stringify(cells) !== JSON.stringify(neutral);
      }
      assert.ok(changed, "visible paw positions change across the stride");
    });
  }

  it("uses distinct bounded raster cache entries and keeps sleep/rest source poses", () => {
    const r = renderer();
    const a = r.draw("dog", "adult", { walk: 0, trot: false });
    const count = r.surfaces.length;
    r.draw("dog", "adult", { walk: 0, trot: false });
    assert.equal(r.surfaces.length, count);
    const b = r.draw("dog", "adult", { walk: 1, trot: false });
    assert.notDeepEqual(a, b);
    assert.equal(r.surfaces.length, count + 1);
    for (const flags of [{ sleeping: true }, { resting: true }, { alive: false }]) {
      const idle = renderer().draw("dog", "adult", -1, flags);
      const moving = renderer().draw("dog", "adult", { walk: 1, trot: true }, flags);
      assert.deepEqual(moving, idle);
    }
  });

  it("applies the same articulation in the large direct-pixel path and shared IDE assets", () => {
    const a = renderer("large");
    a.window.spritePetSizeMult = () => 2; // deliberately exercise the >=1 px/cell branch
    const neutral = a.draw("dog", "adult", -1);
    const moving = a.draw("dog", "adult", { walk: 1, trot: false });
    assert.equal(a.surfaces.length, 0, "large dog uses the direct-pixel path");
    assert.notDeepEqual(moving, neutral);
    assert.ok(sidebarSource.includes("petX - gaitStartX"));
    assert.ok(sidebarSource.includes("legFrame = -1;"));
    const gradle = fs.readFileSync(path.join(repoRoot, "pycharm/build.gradle.kts"), "utf8");
    assert.ok(gradle.includes("vscode/media"), "PyCharm consumes the same renderer");
    // Saving/loading a pet never persists ephemeral animation phases.
    const pet = deserialiseState(serialiseState({ ...createPet("Pixel", "codeling"), spriteType: "dog" }));
    assert.equal(pet.spriteType, "dog");
    assert.ok(!("walkPhase" in pet));
  });
});

describe("classic creature box (vscode/media/sprites.js)", () => {
  /** Draw classic at (x, y) and return every fillRect as [x, y, w, h]. */
  function classicRects(w: Record<string, any>, state: Record<string, unknown>, x: number, y: number, legFrame: number) {
    const rects: number[][] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get(target, key: string) {
        if (key in target) { return target[key]; }
        if (key === "fillRect") { return (...a: number[]) => { rects.push(a); }; }
        return () => undefined;
      },
      set(target, key: string, value) { target[key] = value; return true; },
    });
    w.renderSpriteGrid(ctx, state, x, y, false, legFrame, 0,
      w.SPRITE_STAGE_SCALES, w.spriteWeightWidthMult, w.spriteGetPalette,
      w.spriteHeightRatio, w.spriteQuadBellySag);
    return rects;
  }

  for (const stage of ["baby", "child", "teen", "adult", "senior"]) {
    it(`${stage}: draws inside its box, centred, with its feet on the box floor`, () => {
      const w = loadSpriteWindow();
      const state = { spriteType: "classic", stage, weight: 50, mood: "neutral", alive: true };
      const box = w.spriteClassicBox(state);
      const x = 100, y = 50;
      for (const legFrame of [0, 1]) {
        const rects = classicRects(w, state, x, y, legFrame);
        assert.ok(rects.length > 0);
        const top    = Math.min(...rects.map((r) => r[1]));
        const bottom = Math.max(...rects.map((r) => r[1] + r[3]));
        assert.equal(top, y, "the head sits at the top of the box — no empty band above");
        assert.equal(bottom, y + box.h, "the longest leg reaches the box floor");
        // Body (not the adult's 2px shoulder stubs) spans exactly the box width
        const body = rects.filter((r) => r[2] === box.w);
        assert.ok(body.length > 0);
        for (const r of body) { assert.equal(r[0], x); }
      }
    });
  }

  it("is a small box, not the 32×48 grid box", () => {
    const w = loadSpriteWindow();
    const box = w.spriteClassicBox({ spriteType: "classic", stage: "adult", weight: 50 });
    assert.deepEqual([box.w, box.h], [18, 27 + 5]);   // medium petSize: 24 × 1.0 × 0.75
  });

  it("treats species with no sprite art as classic", () => {
    const w = loadSpriteWindow();
    assert.equal(w.spriteDrawsAsClassic("classic", "adult"), true);
    assert.equal(w.spriteDrawsAsClassic("dog", "adult"), false);
    assert.equal(w.spriteDrawsAsClassic("no_such_pet", "adult"), true);
  });
});

describe("head gap above every pet (vscode/media/sidebar.js)", () => {
  it("lifts the status indicator and speech bubble a little above the head", () => {
    assert.match(sidebarSource, /function headGap\(state\) \{\s*return Math\.max\(2, Math\.round\(petPropWidth\(state\) \/ 16\)\);/);
    assert.match(sidebarSource, /var _petTopY  = Math\.round\(petY\) \+ walkBob - headGap\(lastState\);/);
    assert.match(sidebarSource, /var indicatorY = bodyY - 3 - headGap\(state\);/);
    assert.match(sidebarSource, /drawSpeechBubble\(staticX \+ Math\.round\(bWidth \/ 2\), staticY - headGap\(state\),/);
  });
});

describe("speech bubble vs emojis above the head (vscode/media/sidebar.js)", () => {
  it("lifts the bubble above the z's / hearts while sleeping or patted", () => {
    assert.match(sidebarSource, /drawSpeechBubble\(_petCx, _petTopY, nowMs,\s*emojiClearance\(drawState\.sleeping \|\| patting, moodPxSize\), Math\.round\(_bW \/ 2\)\)/);
    assert.match(sidebarSource, /var boxBottomY = petTopY - \(clearance \|\| 0\) - TAIL_H - 2;/);
  });

  it("sits beside the pet, not over it, when there's no room above (cat on its cat tree)", () => {
    assert.ok(sidebarSource.includes('} else if (boxY < 2 && petHalfW && (leftX >= 4 || rightX + boxW <= spriteCanvas.width - 4)) {'));
    assert.ok(sidebarSource.includes('side = leftX >= 4 ? "left" : "right";'));
    assert.ok(sidebarSource.includes("var leftX = Math.round(petCx - (petHalfW || 0) - TAIL_H - 2 - boxW);"));
  });

  it("keeps grid-sized props for the narrow classic creature", () => {
    assert.match(sidebarSource, /pxW: petPropWidth\(lastState\)/);
    const w = loadSpriteWindow();
    assert.equal(w.spriteMood.px({ x: 0, y: 0, w: 18, h: 32, pxW: 72 }), 5);
    assert.equal(w.spriteMood.px({ x: 0, y: 0, w: 72, h: 108 }), 5);
  });
});

describe("Tim's run and Stu's stickers replace the pat (sprites.js + sidebar.js)", () => {
  const w = loadSpriteWindow();
  const pat = w.spritePat;
  const box = { x: 40, y: 20, w: 32, h: 48 };

  it("Tim and Stu get no hand and no hearts; other pets keep both", () => {
    assert.equal(pat.usesHand("tim"), false);
    assert.equal(pat.usesHand("stu"), false);
    assert.equal(pat.usesHand("dog"), true);
    for (const type of ["tim", "stu"]) {
      const particles: any[] = [];
      for (let i = 0; i < 20; i++) { pat.spawn(particles, type, box, false, 0.05, Math.random, 0.6); }
      assert.ok(!particles.some((p) => p.kind === "heart"), type);
    }
  });

  it("Skippy's Bounce has no hand or hearts: three big hops with dust on each landing", () => {
    assert.equal(pat.usesHand("kangaroo"), false);
    assert.equal(pat.durationMs("kangaroo", 1400), 1800);
    let peak = 0;
    let crouched = false;
    for (let i = 0; i <= 300; i++) {
      const m = pat.motion("kangaroo", i / 300);
      peak = Math.max(peak, -m.dy);
      if (m.sy < 0.9) { crouched = true; }
    }
    assert.ok(peak >= 15, `hops only ${peak} px high`);
    assert.ok(crouched, "it should squash down before and after each hop");
    let tops = 0;
    for (let i = 1; i < 300; i++) {
      const [a, b, c] = [i - 1, i, i + 1].map((k) => -pat.motion("kangaroo", k / 300).dy);
      if (b > a && b >= c && b > 10) { tops++; }
    }
    assert.equal(tops, 3, "three hops");
    const midAir: any[] = [];
    for (let i = 0; i < 20; i++) { pat.spawn(midAir, "kangaroo", box, false, 0.05, Math.random, 0.5); }
    assert.ok(!midAir.some((p) => p.kind === "heart"), "no hearts");
    assert.ok(!midAir.some((p) => p.kind === "dust"), "no dust while in the air");
    const landing: any[] = [];
    pat.spawn(landing, "kangaroo", box, false, 1, () => 0, 0.3);
    assert.deepEqual(landing.map((p) => p.kind), ["dust"]);
  });

  it("Tim jogs a lap: out to the far end at half time and back, kicking up dust", () => {
    assert.equal(pat.runLap("tim", 0), 0);
    assert.ok(Math.abs(pat.runLap("tim", 0.5) - 1) < 1e-9);
    assert.ok(Math.abs(pat.runLap("tim", 1)) < 1e-9);
    assert.equal(pat.runLap("stu", 0.5), null);
    assert.ok(pat.durationMs("tim", 1400) > 1400);
    const dust: any[] = [];
    pat.spawn(dust, "tim", box, false, 1, () => 0, 0.3);
    assert.deepEqual(dust.map((p) => p.kind), ["dust"]);
    assert.ok(dust[0].x < box.x + box.w / 2, "dust trails behind a right-facing runner");
  });

  it("Stu opens a binder or a pack, and stickers burst out after the reveal", () => {
    assert.equal(pat.pickProp("stu", () => 0), "binder");
    assert.equal(pat.pickProp("stu", () => 0.99), "pack");
    assert.equal(pat.pickProp("tim", () => 0), null);
    const early: any[] = [];
    pat.spawn(early, "stu", box, false, 1, () => 0, 0.2);
    assert.equal(early.length, 0, "nothing before the binder opens / pack tears");
    const burst: any[] = [];
    pat.spawn(burst, "stu", box, false, 1, () => 0, 0.6);
    assert.deepEqual(burst.map((p) => p.kind), ["sticker"]);
    for (const variant of ["binder", "pack"]) {
      for (const t of [0.1, 0.5, 0.9]) {
        const { ctx, calls } = mockCtx();
        pat.drawProp(ctx, variant, t, box, 2);
        assert.ok((calls.fillRect ?? 0) >= 3, `${variant} t=${t}`);
      }
    }
    const { ctx, calls } = mockCtx();
    w.spriteMood.drawParticles(ctx, [...burst, { kind: "dust", x: 1, y: 1, age: 0, life: 1 }], 2);
    assert.ok((calls.fillRect ?? 0) >= 3);
  });

  it("sidebar.js runs Tim round the stage and draws Stu's prop instead of the hand", () => {
    assert.match(sidebarSource, /window\.spritePat\.runLap\(lastState\.spriteType, 0\) !== null/);
    assert.match(sidebarSource, /activeReaction\.runFromX = petX;/);
    assert.match(sidebarSource, /patting && window\.spritePat\.usesHand\(lastState\.spriteType\)/);
    assert.match(sidebarSource, /window\.spritePat\.drawProp\(spriteCtx, activeReaction\.prop/);
    assert.match(sidebarSource, /pushReaction\("patted", nowMs, window\.spritePat\.durationMs\(state\.spriteType/);
  });
});

// ---------------------------------------------------------------------------
// Integration: animation frame budget (speedups)
// ---------------------------------------------------------------------------
/** Evaluate sidebar.js's pure frame-scheduling helpers in isolation. */
function loadFrameHelpers(): { delay: (now: number, boost: number) => number; should: (...a: unknown[]) => boolean; idleMs: number; boostMs: number } {
  const pick = (re: RegExp): string => {
    const m = re.exec(sidebarSource);
    assert.ok(m, `missing ${re}`);
    return m![0];
  };
  const src = [
    pick(/var ANIM_IDLE_FRAME_MS\s*=[^;]+;/),
    pick(/var ANIM_BOOST_DURATION_MS\s*=[^;]+;/),
    pick(/function animFrameDelayMs\([\s\S]*?\n  \}/),
    pick(/function shouldAnimate\([\s\S]*?\n  \}/),
    "result = { delay: animFrameDelayMs, should: shouldAnimate, idleMs: ANIM_IDLE_FRAME_MS, boostMs: ANIM_BOOST_DURATION_MS };",
  ].join("\n");
  const ctx: Record<string, any> = {};
  vm.runInNewContext(src, ctx);
  return ctx.result;
}

describe("integration — animation frame budget", () => {
  const h = loadFrameHelpers();
  const alive = { alive: true };

  it("idles at 30 fps and runs at vsync (60 fps) while boosted", () => {
    assert.ok(Math.abs(h.idleMs - 1000 / 30) < 0.01);
    assert.equal(h.delay(1_000, 0), h.idleMs);
    assert.equal(h.delay(1_000, 1_000 + h.boostMs), 0);
  });

  it("drops back to 30 fps once the boost window ends", () => {
    const boostUntil = 1_000 + h.boostMs;
    assert.equal(h.delay(boostUntil - 1, boostUntil), 0);
    assert.equal(h.delay(boostUntil, boostUntil), h.idleMs);
  });

  it("boost window is a few seconds", () => {
    assert.ok(h.boostMs >= 2_000 && h.boostMs <= 5_000);
  });

  it("animates only for a live pet on the game screen in a visible panel", () => {
    assert.equal(h.should(alive, "game", false, true), true);
    assert.equal(h.should(alive, "game", true, true), false, "document hidden");
    assert.equal(h.should(alive, "game", false, false), false, "host panel hidden");
    assert.equal(h.should(alive, "setup", false, true), false);
    assert.equal(h.should(alive, "dead", false, true), false);
    assert.equal(h.should({ alive: false }, "game", false, true), false);
    assert.equal(h.should(null, "game", false, true), false);
  });

  it("loop reschedules itself only while active and restarts on state, screen and visibility changes", () => {
    assert.match(sidebarSource, /function animationLoop\(nowMs\) \{\s*animRunning = false;\s*if \(!animActive\(\)\) \{ lastFrameMs = 0; return; \}\s*scheduleAnimFrame\(animFrameDelayMs\(nowMs, animBoostUntilMs\)\);/);
    assert.ok(!/requestAnimationFrame\(animationLoop\);\s*\n\s*if \(!lastState/.test(sidebarSource), "old unconditional rAF loop is gone");
    assert.match(sidebarSource, /lastState = state;\s*ensureAnimLoop\(\);/);
    assert.match(sidebarSource, /if \(name === "game"\)\s*\{ resizeCanvas\(\); ensureAnimLoop\(\); \}/);
    assert.match(sidebarSource, /document\.addEventListener\("visibilitychange", ensureAnimLoop\)/);
    assert.match(sidebarSource, /message\.type === "panelVisibility"\) \{\s*panelVisible = message\.visible !== false;\s*ensureAnimLoop\(\);/);
  });

  it("reactions, bubbles and user input boost to 60 fps", () => {
    assert.match(sidebarSource, /boostAnim\(nowMs \+ dur\);/);
    assert.match(sidebarSource, /fadeDurMs:\s*BUBBLE_FADE_MS,[^\n]*\n\s*\};\s*boostAnim\(\);/);
    assert.match(sidebarSource, /\["pointerdown", "keydown", "wheel"\]\.forEach/);
  });

  it("hosts tell the webview when the panel is hidden", () => {
    const vscodeHost = fs.readFileSync(path.join(repoRoot, "vscode/src/sidebarProvider.ts"), "utf8");
    assert.match(vscodeHost, /postMessage\(\{ type: "panelVisibility", visible: host\.visible \}\)/);
    const kt = (f: string) => fs.readFileSync(path.join(repoRoot, "pycharm/src/main/kotlin/com/codotchi", f), "utf8");
    assert.match(kt("CodotchiToolWindow.kt"), /panel\.setPanelVisible\(tw\.isVisible\)/);
    assert.match(kt("CodotchiBrowserPanel.kt"), /"type":"panelVisibility","visible":\$visible/);
  });
});

describe("pet size multipliers (vscode/media/spriteConstants.js)", () => {
  it("enlarges Stu while keeping Tim, Cat, Dog and other species unchanged", () => {
    const w = loadSpriteWindow();
    const table = (t: string) => ["small", "medium", "large"].map((s) => w.spritePetSizeMult(t, s));
    assert.deepEqual(table("tim"), [0.375, 0.5625, 0.75]);
    assert.deepEqual(table("stu"), [0.5, 0.75, 1.0]);
    assert.deepEqual(table("cat"), [0.5, 0.75, 1.0]);
    assert.deepEqual(table("dog"), [0.5, 0.75, 1.0]);
    assert.deepEqual(table("classic"), [0.5625, 0.75, 1.0]);
    assert.deepEqual(table("kangaroo"), [0.5625, 0.75, 1.0]);
    assert.deepEqual(table("sheep"), [0.75, 1.0, 1.5]);
    assert.equal(w.spritePetSizeMult("cat", "bogus"), 0.75, "an unknown size reads as medium");
  });

  it("the sidebar layout box uses the same table as the renderer", () => {
    assert.ok(sidebarSource.includes("return window.spritePetSizeMult(spriteType, ps, stage);"));
    assert.ok(!sidebarSource.includes("1.28 : 0.85"), "no separate cat/dog multiplier left in sidebar.js");
  });

  it("makes adult/senior Stu and Tim the same size and larger than teen at every preset", () => {
    const w = loadSpriteWindow();
    for (const size of ["small", "medium", "large"]) {
      for (const species of ["stu", "tim"]) {
        const base = w.spritePetSizeMult(species, size);
        for (const stage of ["egg", "baby", "child", "teen", "adult", "senior"]) {
          assert.equal(w.spritePetSizeMult(species, size, stage), base * (stage === "adult" || stage === "senior" ? 0.9 : 1));
          for (const other of ["cat", "dog", "classic"]) {
            assert.equal(w.spritePetSizeMult(other, size, stage), w.spritePetSizeMult(other, size));
          }
        }
        const adult = w.spritePetSizeMult(species, size, "adult") * w.SPRITE_STAGE_SCALES.adult;
        const teen = w.spritePetSizeMult(species, size, "teen") * w.SPRITE_STAGE_SCALES.teen;
        assert.ok(adult > teen);
        assert.equal(adult, w.spritePetSizeMult(species, size, "senior") * w.SPRITE_STAGE_SCALES.senior);
      }
    }
    assert.equal(w.spritePetSizeMult("stu", "bogus", "adult"), 0.75 * 0.9);
  });

  it("draws mature Stu/Tim larger than teen with equal adult/senior sizes and no cell-rounding jumps", () => {
    const cases = ["small", "medium", "large"].flatMap(size => ["stu", "tim"].map(species => ({ size, species })));
    for (const { size, species } of cases) {
      const window: Record<string, any> = {};
      const noop = new Proxy({} as Record<string, unknown>, {
        get: (target, key: string) => key in target ? target[key] : () => undefined,
        set(target, key: string, value) { target[key] = value; return true; },
      });
      const document = { body: { dataset: { petSize: size } }, createElement: () => ({ getContext: () => noop }) };
      const context = vm.createContext({ window, document });
      for (const file of ["spriteConstants.js", "sprites.generated.js", "sprites.js"]) {
        vm.runInContext(fs.readFileSync(path.join(media, file), "utf8"), context);
      }
      function draw(stage: string) {
        const rects: number[][] = [];
        let raster: number[] | null = null;
        const ctx = new Proxy({} as Record<string, unknown>, {
          get(target, key: string) {
            if (key in target) { return target[key]; }
            if (key === "fillRect") { return (x: number, y: number, w: number, h: number) => rects.push([x, y, w, h]); }
            if (key === "drawImage") {
              return (_img: unknown, x: number, y: number, w: number, h: number) => { raster = [w, h]; rects.push([x, y, w, h]); };
            }
            return () => undefined;
          },
          set(target, key: string, value) { target[key] = value; return true; },
        });
        window.renderSpriteGrid(ctx, { spriteType: species, stage, weight: 50, mood: "neutral", alive: true },
          0, 0, false, -1, 0, window.SPRITE_STAGE_SCALES, window.spriteWeightWidthMult,
          window.spriteGetPalette, window.spriteHeightRatio, window.spriteQuadBellySag);
        assert.ok(rects.length > 0, "sprite was drawn");
        return {
          width: Math.max(...rects.map(r => r[0] + r[2])) - Math.min(...rects.map(r => r[0])),
          height: Math.max(...rects.map(r => r[1] + r[3])) - Math.min(...rects.map(r => r[1])),
          raster,
        };
      }
      const teen = draw("teen");
      const adult = draw("adult");
      const senior = draw("senior");
      const adultW = Math.round(96 * window.spritePetSizeMult(species, size, "adult"));
      assert.ok(adult.width > teen.width, `${species}/${size}: drawn adult wider than teen`);
      assert.ok(adult.height > teen.height, `${species}/${size}: drawn adult taller than teen`);
      assert.deepEqual(adult.raster, [adultW, Math.round(adultW * window.spriteHeightRatio(species))], "exact layout size, no whole-cell inflation");
      assert.deepEqual(senior.raster, adult.raster, "adult and senior drawn at the same dimensions");
    }
  });

  for (const spriteType of ["cat", "dog", "stu"]) {
    it(`a medium adult ${spriteType} is drawn exactly the sidebar's box width`, () => {
      const window: Record<string, unknown> = {};
      const offscreen = new Proxy({} as Record<string, unknown>, {
        get: (target, key: string) => (key in target ? target[key] : () => undefined),
        set(target, key: string, value) { target[key] = value; return true; },
      });
      const document = { createElement: () => ({ getContext: () => offscreen }) };
      const context = vm.createContext({ window, document });
      for (const file of ["spriteConstants.js", "sprites.generated.js", "sprites.js"]) {
        vm.runInContext(fs.readFileSync(path.join(media, file), "utf8").replace(/^﻿/, ""), context);
      }
      const w = window as Record<string, any>;
      let drawnW = -1;
      const ctx = new Proxy({} as Record<string, unknown>, {
        get(target, key: string) {
          if (key in target) { return target[key]; }
          if (key === "drawImage") { return (_img: unknown, _x: number, _y: number, dw: number) => { drawnW = dw; }; }
          return () => undefined;
        },
        set(target, key: string, value) { target[key] = value; return true; },
      });
      const state = { spriteType, stage: "adult", weight: 50, mood: "neutral", alive: true };
      w.renderSpriteGrid(ctx, state, 0, 0, false, 0, 0,
        w.SPRITE_STAGE_SCALES, w.spriteWeightWidthMult, w.spriteGetPalette,
        w.spriteHeightRatio, w.spriteQuadBellySag);
      // sidebar.js: Math.round(BASE_SIZE (96) * petSizeMultiplier * stageScale)
      assert.equal(drawnW, Math.round(96 * w.spritePetSizeMult(spriteType, "medium", "adult") * w.SPRITE_STAGE_SCALES.adult));
    });
  }
});

describe("cat farewell (a cat moves on instead of dying)", () => {
  it("picks one of two lines from spawnedAt, the same every time", () => {
    const w = loadSpriteWindow();
    assert.equal(w.catFarewell("Mog", 1000), "Mog has gone back to its original owners and moved on.");
    assert.equal(w.catFarewell("Mog", 1001), "Mog has gone off hunting and moved on.");
    assert.equal(w.catFarewell("Mog", 1001), w.catFarewell("Mog", 1001));
  });

  it("the sidebar uses it for a cat's death bubble, log and game-over title", () => {
    assert.ok(sidebarSource.includes('(code === "died" || code === "died_of_old_age") && state && state.spriteType === "cat"'));
    assert.ok(sidebarSource.includes('state.name + " has moved on."'));
    assert.ok(sidebarSource.includes("A cat moves on: trot off the way it faces and fade, no halo"));
  });
});

describe("senior cat lying on the floor (restRow)", () => {
  /** Draw a lying senior cat; returns the y translates, the clip count and the box height. */
  function drawLying(): { translates: number[]; clips: number; bodyHeight: number } {
    const window: Record<string, unknown> = {};
    const offscreen = new Proxy({} as Record<string, unknown>, {
      get: (target, key: string) => (key in target ? target[key] : () => undefined),
      set(target, key: string, value) { target[key] = value; return true; },
    });
    const document = { createElement: () => ({ getContext: () => offscreen }) };
    const context = vm.createContext({ window, document });
    for (const file of ["spriteConstants.js", "sprites.generated.js", "sprites.js"]) {
      vm.runInContext(fs.readFileSync(path.join(media, file), "utf8").replace(/^﻿/, ""), context);
    }
    const w = window as Record<string, any>;
    const translates: number[] = [];
    let clips = 0, bodyHeight = 0;
    const ctx = new Proxy({} as Record<string, unknown>, {
      get(target, key: string) {
        if (key in target) { return target[key]; }
        if (key === "translate") { return (_x: number, y: number) => { translates.push(y); }; }
        if (key === "clip") { return () => { clips++; }; }
        if (key === "drawImage") { return (_i: unknown, _x: number, _y: number, _w: number, h: number) => { bodyHeight = h; }; }
        return () => undefined;
      },
      set(target, key: string, value) { target[key] = value; return true; },
    });
    const state = { spriteType: "cat", stage: "senior", weight: 50, mood: "neutral", alive: true, resting: true };
    w.renderSpriteGrid(ctx, state, 0, 0, false, 0, 0,
      w.SPRITE_STAGE_SCALES, w.spriteWeightWidthMult, w.spriteGetPalette,
      w.spriteHeightRatio, w.spriteQuadBellySag);
    return { translates, clips, bodyHeight };
  }

  it("rests on its belly (row 78): the last nearly full row, legs and tail below it", () => {
    const w = loadSpriteWindow();
    assert.equal(w.SPRITE_GRID_META.cat.restRow.senior_lying, 78);
    const grid: string[] = w.GENERATED_SPRITE_DEFS.cat.senior_lying;
    const filled = (r: number) => (grid[r].match(/[^0]/g) || []).length;
    const widest = Math.max(...grid.map((_, r) => filled(r)));
    assert.ok(filled(78) >= 0.9 * widest, "row 78 is still the body");
    assert.ok(filled(86) < 0.6 * widest, "below it the body splits into legs and tail");
  });

  it("drops the belly onto the floor and draws the legs and tail through the stage (no clip)", () => {
    const { translates, clips, bodyHeight } = drawLying();
    assert.equal(clips, 0, "nothing is cut off");
    assert.ok(bodyHeight > 0);
    assert.ok(translates.includes(Math.round(49 * bodyHeight / 128)), "shifted down by the 49 rows below the belly");
  });
});

// ---------------------------------------------------------------------------
// Visiting friend wanders on its own (sidebar.js wanderGuest)
// ---------------------------------------------------------------------------
describe("visitor wanders on its own (sidebar.js)", () => {
  function loadWander(): { step: (homeX: number, w: number, W: number, petCx: number, now: number) => { x: number; facingLeft: boolean }; anim: any; meetMs: number } {
    const pick = (re: RegExp): string => {
      const m = re.exec(sidebarSource);
      assert.ok(m, `missing ${re}`);
      return m![0];
    };
    const src = [
      pick(/var GUEST_MEET_MS\s*=[^;]+;/),
      pick(/var GUEST_MEET_GAP_MIN_MS\s*=[^;]+;/),
      pick(/var GUEST_MEET_GAP_MAX_MS\s*=[^;]+;/),
      "var guestAnim = { key: 'Pixel|dog', startMs: 0, onRight: true, wander: null };",
      pick(/function wanderGuest\([\s\S]*?\n  \}/),
      "result = { step: wanderGuest, get anim() { return guestAnim; }, meetMs: GUEST_MEET_MS };",
    ].join("\n");
    const ctx: Record<string, any> = { Math };
    vm.runInNewContext(src, ctx);
    return ctx.result;
  }

  it("moves around the stage and stays inside it", () => {
    const h = loadWander();
    const xs = new Set<number>();
    for (let t = 0; t < 5000; t += 50) {
      const s = h.step(150, 40, 200, 30, t);
      assert.ok(s.x >= 4 && s.x <= 200 - 40 - 4, `x ${s.x} on the stage`);
      xs.add(s.x);
    }
    assert.ok(xs.size > 5, "it walks rather than standing still");
  });

  it("walks up to the pet and the two face each other", () => {
    const h = loadWander();
    const petCx = 60;
    let met: { x: number; facingLeft: boolean } | null = null;
    for (let t = 0; t < 40000 && !met; t += 50) {
      const s = h.step(150, 40, 200, petCx, t);
      if (h.anim.wander.meetUntilMs > 0) { met = s; }
    }
    assert.ok(met, "a meeting happens");
    assert.ok(met!.x + 20 > petCx, "the visitor stands beside the pet, on its own side");
    assert.equal(met!.facingLeft, true, "a visitor right of the pet faces left, towards it");
  });
});

describe("integration — partner visits and exclusive guest handoffs (sidebar.js)", () => {
  const partner = { name: "Pixel", spriteType: "cat", petType: "codeling" };
  const friend = { name: "Rex", spriteType: "dog", petType: "codeling" };
  const married = { name: "Owner", alive: true, stage: "adult", sleeping: false, partner, visit: null, friend };

  function loadGuests(random = 0.5) {
    const pick = (re: RegExp): string => {
      const m = re.exec(sidebarSource);
      assert.ok(m, `missing ${re}`);
      return m![0];
    };
    const constants = ["GUEST_SLIDE_MS", "GUEST_WAVE_MS", "KISS_MS", "GUEST_MEET_MS",
      "GUEST_MEET_GAP_MIN_MS", "GUEST_MEET_GAP_MAX_MS", "PARTNER_STAY_MIN_MS", "PARTNER_STAY_MAX_MS",
      "PARTNER_AWAY_MIN_MS", "PARTNER_AWAY_MAX_MS", "FOLLOW_START_PX", "FOLLOW_FACE_PET_MS", "FOLLOW_TURN_MS"];
    const functions = ["socialGuestKey", "socialGuest", "guestState", "drawGuest", "wanderGuest",
      "followPet", "resetFollow", "gameCheerBob", "drawLeavingGuest", "drawKiss"];
    const drawn: { name: string; x: number; frame: number; facingLeft: boolean }[] = [];
    const hearts: string[] = [];
    const math = Object.create(Math);
    math.random = () => random;
    const ctx: Record<string, any> = {
      Math: math, REDUCED_MOTION: false, socialEnabled: true, stageGame: null,
      friendGame: false, minigame: false, gameCheer: null, COMPANION_CHEER_MS: 1400,
      guestAnim: { key: "", startMs: 0 }, lastGuestDraw: null, guestLeaving: null,
      kissStartMs: 0, partnerPresence: null, lastState: married,
      spriteCanvas: { width: 200, height: 120 }, BASE_SIZE: 40, STAGE_SCALES: { adult: 1 },
      petSizeMultiplier: () => 1, effectiveBWidth: (_s: unknown, size: number) => size,
      petBoxHeight: () => 40, inMinigame: () => ctx.minigame, pushReaction: () => {},
      drawBody: (gs: { name: string }, x: number, _y: number, facingLeft: boolean, frame: number) => {
        drawn.push({ name: gs.name, x, facingLeft, frame });
      },
      spriteCtx: { save() {}, restore() {}, fillText(text: string) { hearts.push(text); } },
    };
    vm.runInNewContext([
      ...constants.map(name => pick(new RegExp(`var ${name}\\s*=[^;]+;`))),
      ...functions.map(name => pick(new RegExp(`function ${name}\\([\\s\\S]*?\\n  \\}`))),
    ].join("\n"), ctx);
    return {
      ctx, hearts,
      step(state: Record<string, unknown>, now: number) {
        drawn.length = 0;
        ctx.lastState = state;
        const box = ctx.drawGuest(state, 60, now, 40);
        ctx.drawLeavingGuest(now);
        assert.ok(drawn.length <= 1, "at most one guest is drawn, including a departing guest");
        return { box, drawn: [...drawn] };
      },
      marry(now: number) {
        ctx.nowMs = now;
        ctx.events = ["married"];
        vm.runInNewContext(pick(/if \(socialEnabled && events\.indexOf\("married"\)[\s\S]*?\n    \}/), ctx);
      },
    };
  }

  it("a partner slides in, then wanders and meets the pet rather than standing still", () => {
    const h = loadGuests();
    const xs = new Set<number>();
    let met = false;
    for (let t = 1000; t < 30000; t += 50) {
      const frame = h.step(married, t);
      if (t >= 2000) { xs.add(frame.box.x); }
      if (h.ctx.guestAnim.wander?.meetUntilMs > t) {
        met = true;
        assert.equal(frame.drawn[0].facingLeft, true, "partner to the right faces the pet");
      }
    }
    assert.ok(xs.size > 10, "partner walks around after entering");
    assert.ok(met, "partner uses the visitor's face-to-face meeting behaviour");
  });

  it("a partner waves, leaves, stays away, and returns with a fresh entrance", () => {
    const h = loadGuests();
    const before = JSON.stringify(married);
    h.step(married, 1000);
    h.step(married, 2000);
    const leaving = h.step(married, 61000);
    assert.equal(leaving.box, null);
    assert.equal(leaving.drawn[0].name, partner.name);
    assert.equal(h.step(married, 62600).drawn.length, 0);
    assert.equal(h.step(married, 100999).box, null);
    const back = h.step(married, 101000);
    assert.ok(back.box.x > 200, "new entrance starts offscreen");
    assert.ok(h.step(married, 101900).box.x < 200);
    assert.equal(JSON.stringify(married), before, "the presence schedule never changes saved pet state");
  });

  it("a friend waits for the partner to exit before entering the single guest slot", () => {
    const h = loadGuests();
    const visiting = { ...married, visit: {} };
    h.step(married, 1000);
    h.step(married, 2000);
    const leaving = h.step(visiting, 3000);
    assert.equal(leaving.box, null);
    assert.equal(leaving.drawn[0].name, partner.name);
    assert.equal(h.step(visiting, 4600).drawn.length, 0);
    const arriving = h.step(visiting, 4650);
    assert.ok(arriving.box);
    assert.equal(arriving.drawn[0].name, friend.name);
  });

  it("after a visit the friend exits alone, then the partner returns after a short absence", () => {
    const h = loadGuests();
    const visiting = { ...married, visit: {} };
    h.step(visiting, 1000);
    h.step(visiting, 2000);
    const leaving = h.step(married, 3000);
    assert.equal(leaving.box, null);
    assert.equal(leaving.drawn[0].name, friend.name);
    assert.equal(h.step(married, 4600).drawn.length, 0);
    assert.equal(h.step(married, 42999).box, null);
    assert.equal(h.step(married, 43000).drawn[0].name, partner.name);
  });

  it("does not show a queued visitor that has left before the outgoing guest finishes", () => {
    const h = loadGuests();
    h.step(married, 1000);
    h.step({ ...married, visit: {} }, 3000);
    assert.equal(h.step(married, 3100).box, null);
    assert.equal(h.step(married, 4600).drawn.length, 0);
    assert.equal(h.step(married, 4700).drawn.length, 0);
  });

  it("an unmarried visitor still gets a goodbye even without a visit-ended event", () => {
    const h = loadGuests();
    h.step({ ...married, partner: null, visit: {} }, 1000);
    assert.equal(h.step({ ...married, partner: null }, 2000).drawn[0].name, friend.name);
    assert.equal(h.step({ ...married, partner: null }, 3600).drawn.length, 0);
  });

  it("reduced motion keeps the partner static and switches guests without exit animation", () => {
    const h = loadGuests();
    h.ctx.REDUCED_MOTION = true;
    const first = h.step(married, 1000).drawn[0];
    for (const t of [61000, 101000, 900000]) {
      assert.deepEqual(h.step(married, t).drawn[0], first);
    }
    assert.equal(h.step({ ...married, visit: {} }, 900100).drawn[0].name, friend.name);
    assert.equal(h.step(married, 900200).drawn[0].name, partner.name);
    assert.equal(h.ctx.guestLeaving, null);
  });

  it("sleep, death, egg, stage games and disabled social clear guests including pending exits", () => {
    for (const guard of ["sleep", "death", "egg", "game", "disabled"]) {
      const h = loadGuests();
      h.step(married, 1000);
      h.step({ ...married, visit: {} }, 2000);
      const state = { ...married };
      if (guard === "sleep") { state.sleeping = true; }
      if (guard === "death") { state.alive = false; }
      if (guard === "egg") { state.stage = "egg"; }
      if (guard === "game") { h.ctx.stageGame = {}; }
      if (guard === "disabled") { h.ctx.socialEnabled = false; }
      assert.equal(h.step(state, 2100).drawn.length, 0, guard);
      assert.equal(h.ctx.guestLeaving, null, guard);
      assert.equal(h.ctx.partnerPresence, null, guard);
      h.ctx.stageGame = null;
      h.ctx.socialEnabled = true;
      assert.equal(h.step(married, 2200).drawn[0].name, partner.name, "fresh entrance after hiding");
    }
  });

  it("a game keeps the partner around past its departure time and uses followPet", () => {
    const h = loadGuests();
    h.step(married, 1000);
    h.step(married, 2000);
    h.ctx.friendGame = true;
    h.ctx.minigame = true;
    assert.ok(h.step(married, 61000).box);
    assert.ok(h.ctx.guestAnim.wander.followSide, "guest follows the pet during a game together");
    h.ctx.friendGame = false;
    assert.equal(h.step(married, 61100).box, null, "can leave once the game ends");
  });

  it("marriage resets an old absence and keeps the new partner for the wedding hearts", () => {
    const h = loadGuests();
    const spouseVisiting = { ...married, friend: partner, visit: {} };
    h.step(spouseVisiting, 1000);
    h.marry(1500);
    h.step(spouseVisiting, 1500);
    assert.ok(h.step(married, 2000).box, "ending the wedding visit does not send the spouse away");
    h.ctx.drawKiss(60, 50, { x: 150, y: 68, w: 40 }, 2000);
    assert.equal(h.hearts.length, 3);
    h.step(married, 70000);
    assert.ok(h.ctx.partnerPresence.away);
    h.marry(70100);
    h.step(married, 70100);
    assert.equal(h.ctx.partnerPresence.away, false, "new marriage starts a full stay");
  });

  it("never draws wedding hearts towards an unrelated visiting friend", () => {
    const h = loadGuests();
    const frame = h.step({ ...married, visit: {} }, 1000);
    h.marry(1100);
    h.ctx.drawKiss(60, 50, frame.box, 1200);
    assert.equal(h.hearts.length, 0);
  });

  it("randomised stays and absences use the agreed ranges", () => {
    for (const random of [0, 0.99999]) {
      const h = loadGuests(random);
      h.step(married, 1000);
      const stay = h.ctx.partnerPresence.untilMs - 1000;
      assert.ok(stay >= 30000 && stay <= 90000);
      h.step(married, 1000 + stay);
      const away = h.ctx.partnerPresence.untilMs - 1000 - stay;
      assert.ok(away >= 20000 && away <= 60000);
    }
  });
});

describe("item catalogue in the webview (sidebar.js ITEM_INFO)", () => {
  it("renders the inventory and floor decorations when Friends is off", () => {
    const html = fs.readFileSync(path.join(media, "sidebar.html"), "utf8");
    assert.match(html, /<section id="inventory-panel"[^>]*>\s*<div id="items-bar"/);
    assert.ok(html.indexOf('id="inventory-panel"') > html.indexOf("<!-- /#action-area -->"), "Shop & Items sits below the actions");
    assert.match(html, /<section id="inventory-panel" class="inventory-panel hidden"/, "Shop & Items starts collapsed");
    assert.match(sidebarSource, /renderSocial\(state\);\s*renderItems\(state\);/);
    assert.match(sidebarSource, /var placed = state && state\.alive && state\.trainer \? \(state\.trainer\.placedItems/);
  });
  it("matches ITEM_CATALOG in gameEngine.ts and Items.kt", () => {
    const ts = fs.readFileSync(path.join(repoRoot, "packages/core/src/gameEngine.ts"), "utf8");
    const kt = fs.readFileSync(path.join(repoRoot, "pycharm/src/main/kotlin/com/codotchi/engine/Items.kt"), "utf8");
    const tsItems = [...ts.matchAll(/\{ id: "(\w+)",\s*kind: "(\w+)",\s*emoji: "([^"]+)", name: "([^"]+)" \}/g)];
    assert.equal(tsItems.length, 12);
    for (const [, id, kind, emoji, name] of tsItems) {
      assert.ok(sidebarSource.includes(`${id}: ["${emoji}", "${name}", "${kind}"]`), `sidebar.js ${id}`);
      assert.ok(kt.includes(`ItemDef("${id}",`) && kt.includes(`"${kind}",`) && kt.includes(`"${emoji}", "${name}")`), `Items.kt ${id}`);
    }
  });
});

describe("Action bar groups (sidebar.html)", () => {
  const html = fs.readFileSync(path.join(media, "sidebar.html"), "utf8");
  const groups: Record<string, string[]> = {
    feed: ["btn-feed-meal", "btn-feed-snack"],
    care: ["btn-clean", "btn-medicine"],
    discipline: ["btn-praise", "btn-scold"],
  };
  for (const [group, ids] of Object.entries(groups)) {
    it(`puts ${ids.join(" and ")} under ${group}`, () => {
      assert.match(html, new RegExp(`id="btn-group-${group}" data-group="${group}"`));
      const menu = new RegExp(`<div id="group-${group}" class="action-submenu hidden"[^>]*>([\\s\\S]*?)</div>`).exec(html);
      assert.ok(menu, `group-${group} submenu`);
      for (const id of ids) { assert.ok(menu![1].includes(`id="${id}"`), `${id} in ${group}`); }
    });
  }
  it("keeps Play and Sleep as top-level buttons", () => {
    const grid = /<div class="btn-grid"[\s\S]*?<div id="group-feed"/.exec(html)![0];
    assert.ok(grid.includes('id="btn-play"') && grid.includes('id="btn-sleep-wake"'));
  });
  it("greys a group out only when both options are disabled", () => {
    assert.match(sidebarSource, /button\.disabled = Array\.prototype\.every\.call\(options/);
    assert.match(sidebarSource, /updateActionGroups\(\);/);
  });
});

describe("Play together runs a minigame against the friend (sidebar.js)", () => {
  it("routes the minigame result to friend_play while friendGame is set, and pauses the visit first", () => {
    const fn = /function sendPlayResult\([\s\S]*?\n  \}/.exec(sidebarSource)![0];
    const posted: unknown[] = [];
    const ctx: Record<string, any> = { vscode: { postMessage: (m: unknown) => posted.push(m) }, friendGame: true };
    vm.runInNewContext(fn + "\nsendPlayResult('left_right', 'win'); sendPlayResult('coin_flip', 'lose');", ctx);
    assert.deepEqual(JSON.parse(JSON.stringify(posted)), [
      { command: "friend_play", game: "left_right", result: "win" },
      { command: "play", game: "coin_flip", result: "lose" },
    ]);
    assert.ok(sidebarSource.includes('vscode.postMessage({ command: "friend_play_start" })'));
  });
});

describe("evolution reveal", () => {
  // Runs the reveal block from sidebar.js with stub DOM and render hooks.
  const start = sidebarSource.indexOf("  // ── Evolution reveal");
  const end = sidebarSource.indexOf("  // ── Speech bubble", start);

  function setup(lastState: object | null) {
    const el = () => ({ classList: { hidden: true, toggle(_: string, on: boolean) { this.hidden = on; } },
      textContent: "", inert: false, focus() {}, addEventListener(_: string, fn: () => void) { this.onclick = fn; },
      onclick: null as null | (() => void) });
    const els: Record<string, ReturnType<typeof el>> = {
      "evolution-overlay": el(), "evolution-prompt-title": el(), "btn-evolve": el(), "game-screen": el() };
    const rendered: Array<Record<string, unknown>> = [];
    const context = vm.createContext({
      document: { getElementById: (id: string) => els[id] },
      currentScreen: "game", lastState, latestHighScore: null,
      renderState: (s: Record<string, unknown>) => { rendered.push(s); },
    });
    vm.runInContext(sidebarSource.slice(start, end) + "\nthis.hold = holdForEvolutionReveal;", context);
    return { context, els, rendered, hold: context.hold as (s: object, m: number) => Record<string, unknown> };
  }

  const child = { alive: true, name: "Pixel", stage: "child", character: "c1", sprite: "child_happy", spawnedAt: 1 };
  const teen = { ...child, stage: "teen", character: "t1", sprite: "teen_happy", events: ["evolved_to_teen", "pooped"] };

  it("holds a stage change: old look, no evolved event, overlay up and the game screen inert", () => {
    assert.ok(start >= 0 && end > start);
    const { els, hold } = setup(child);
    const shown = hold(teen, 0);
    assert.equal(shown.stage, "child");
    assert.equal(shown.character, "c1");
    assert.equal(JSON.stringify(shown.events), "[\"pooped\"]");
    assert.equal(els["evolution-overlay"].classList.hidden, false);
    assert.equal(els["game-screen"].inert, true);
    assert.equal(els["evolution-prompt-title"].textContent, "✨ Pixel is evolving!");
    // Later ticks keep the old look until the click
    assert.equal(hold({ ...teen, events: [] }, 0).stage, "child");
  });

  it("clicking plays the evolution on the latest state and frees the buttons", () => {
    const { els, hold, rendered } = setup(child);
    hold(teen, 0);
    hold({ ...teen, events: [], hunger: 42 }, 2);
    els["evolution-overlay"].onclick!();
    assert.equal(rendered.length, 1);
    assert.equal(rendered[0].stage, "teen");
    assert.equal(rendered[0].hunger, 42);
    assert.equal(JSON.stringify(rendered[0].events), "[\"evolved_to_teen\"]");
    assert.equal(els["evolution-overlay"].classList.hidden, true);
    assert.equal(els["game-screen"].inert, false);
  });

  it("never holds the egg hatching", () => {
    const { els, hold } = setup({ ...child, stage: "egg" });
    const shown = hold({ ...child, stage: "baby", events: ["evolved_to_baby"] }, 0);
    assert.equal(shown.stage, "baby");
    assert.deepEqual(shown.events, ["evolved_to_baby"]);
    assert.equal(els["evolution-overlay"].classList.hidden, true);
  });

  it("a death or a new pet drops the waiting reveal", () => {
    const { els, hold } = setup(child);
    hold(teen, 0);
    hold({ ...teen, alive: false, events: [] }, 0);
    assert.equal(els["evolution-overlay"].classList.hidden, true);
    const again = setup(child);
    again.hold(teen, 0);
    const egg = { alive: true, name: "Nova", stage: "egg", spawnedAt: 2, events: [] };
    assert.equal(again.hold(egg, 0).stage, "egg");
    assert.equal(again.els["evolution-overlay"].classList.hidden, true);
  });

  it("hides the pet type and animal from the info line while it is an egg", () => {
    assert.ok(sidebarSource.includes('const spriteLabel = isEgg ? "" :'));
    assert.ok(sidebarSource.includes('(isEgg ? "???" : typeLabelCap)'));
  });
});

describe("Play dropdown after a game", () => {
  it("OK on the result reopens the Play dropdown when the game came from it", () => {
    const ok = sidebarSource.slice(sidebarSource.indexOf('getElementById("btn-mg-ok")'));
    const handler = ok.slice(0, ok.indexOf("});"));
    assert.ok(handler.includes("var reopen = playMenuAfterGame"));
    assert.ok(handler.includes('setActionGroup("play")'));
    assert.ok(handler.includes("!lastState.sick"));
    const pick = sidebarSource.slice(sidebarSource.indexOf('mgSelect.addEventListener("click"'));
    assert.ok(pick.slice(0, pick.indexOf("}, true);")).includes("playMenuAfterGame = true"));
  });
});