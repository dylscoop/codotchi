/**
 * tools.test.mjs — smoke tests for the Claude Desktop MCP tool handlers.
 *
 * Runs against src/ compiled by tsconfig.test.json into out-test/, with
 * APPDATA / HOME pointed at a temp folder so the real IDE state is never
 * touched.
 *
 * Run with: npm test (from claude-desktop-codotchi/)
 */

import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ge = await import("../out-test/gameEngine.js");
const tools = await import("../out-test/tools.js");
const { resolveIDEStatePath, readConfig, SOURCE } = await import("../out-test/state.js");

const saved = {};
let tmp;

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "codotchi-desktop-test-"));
  for (const k of ["APPDATA", "HOME", "USERPROFILE", "CODOTCHI_PET_NAME", "CODOTCHI_PET_TYPE", "CODOTCHI_DEV_MODE", "CODOTCHI_LEVELS"]) {
    saved[k] = process.env[k];
  }
  process.env.APPDATA = tmp;
  process.env.HOME = tmp;
  process.env.USERPROFILE = tmp;
  process.env.CODOTCHI_PET_NAME = "Desky";
  delete process.env.CODOTCHI_PET_TYPE;
  delete process.env.CODOTCHI_DEV_MODE;
  delete process.env.CODOTCHI_LEVELS;
});

afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  fs.rmSync(tmp, { recursive: true, force: true });
});

/** Write an IDE state file (the shared { state, savedAt } format). */
function writeState(relPath, state, savedAt = Date.now()) {
  const base = process.platform === "win32" ? tmp : path.join(tmp, ".config");
  const p = path.join(base, "codotchi", ...relPath);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify({ state: ge.serialiseState(state), savedAt }));
  return p;
}

function adultPet(overrides = {}) {
  return { ...ge.createPet("Desky", "codeling"), stage: "adult", ...overrides };
}

describe("claude-desktop tools", () => {
  it("old-age death adds only the care score line, including on reload", () => {
    const senior = adultPet({ stage: "senior", ageDays: 365, wasSickToday: true });
    const dead = ge.rollOldAgeDeath(senior, 0);
    writeState(["vscode", "state.json"], dead);
    const out = tools.show(readConfig());
    assert.equal(out.asciiArt, "Desky is no longer with us. Start a new chat to hatch a fresh pet.\nCare score: 50");
    writeState(["vscode", "state.json"], { ...dead, recentEventLog: ["died"] });
    assert.ok(!tools.show(readConfig()).asciiArt.includes("Care score"));
  });

  it("show() hatches a leaderboard pet on first run", () => {
    const out = tools.show(readConfig());
    assert.equal(out.source, SOURCE);
    assert.equal(out.state.name, "Desky");
    assert.ok(out.asciiArt.includes("Desky"), out.asciiArt);
    assert.ok(out.asciiArt.includes("Claude Desktop"), out.asciiArt);
    assert.ok(!/\x1b\[/.test(out.asciiArt), "asciiArt must have no ANSI codes");
    assert.ok(fs.existsSync(resolveIDEStatePath()));
    assert.equal(tools.show(readConfig()).state.leaderboardIneligible, "");
  });

  it("feed() raises hunger and saves the pet back", () => {
    writeState(["vscode", "state.json"], adultPet({ hunger: 10 }));
    const out = tools.feed(readConfig());
    assert.ok(out.state.hunger > 10, `hunger ${out.state.hunger}`);
    const stored = JSON.parse(fs.readFileSync(resolveIDEStatePath(), "utf8"));
    assert.equal(stored.state.hunger, out.state.hunger);
    assert.notEqual(stored.state.leaderboardIneligible, "deathless");
  });

  it("Stu receives +10 meal and +2 snack hunger across tool loads, with unchanged weights", () => {
    writeState(["vscode", "state.json"], adultPet({ spriteType: "stu", hunger: 20, weight: 10 }));
    const cfg = readConfig();
    assert.equal(Math.round(tools.feed(cfg).state.hunger), 30);
    const out = tools.snack(cfg);
    assert.equal(Math.round(out.state.hunger), 32);
    assert.equal(out.state.weight, 16);
    assert.equal(out.state.mealsGivenThisCycle, 1);
    assert.equal(out.state.snacksGivenThisCycle, 1);
  });

  it("meal allowance survives repeated tool loads, show, sleep and early wake", () => {
    writeState(["vscode", "state.json"], adultPet({ weight: 10, energy: 20, snacksGivenThisCycle: 7 }));
    const cfg = readConfig();
    for (let i = 1; i <= 3; i++) {
      assert.equal(tools.feed(cfg).state.mealsGivenThisCycle, i);
      assert.equal(tools.show(cfg).state.mealsGivenThisCycle, i);
    }
    for (const fn of ["sleepToggle", "sleepToggle", "show"]) {
      const out = tools[fn](cfg);
      assert.equal(out.state.mealsGivenThisCycle, 3);
      assert.equal(out.state.snacksGivenThisCycle, 7);
    }
    const out = tools.feed(cfg);
    assert.ok(out.state.events.includes("meal_refused"));
    assert.equal(out.state.weight, 25);
    assert.ok(out.asciiArt.replace(/[\s\\/|]+/g, " ").includes("Meal allowance used up"));
  });

  it("a full elapsed normal sleep replenishes both allowances for a tool-driven pet", () => {
    writeState(["vscode", "state.json"], adultPet({ sleeping: true, energy: 20,
      mealsGivenThisCycle: 3, snacksGivenThisCycle: 7 }), Date.now() - 90_000);
    const out = tools.show(readConfig());
    assert.equal(out.state.energy, 100);
    assert.equal(out.state.sleeping, false);
    assert.equal(out.state.mealsGivenThisCycle, 0);
    assert.equal(out.state.snacksGivenThisCycle, 0);
    assert.ok(tools.feed(readConfig()).state.events.includes("fed_meal"));
  });

  it("feed(), snack() and play() are refused while sick (BUG-S04)", () => {
    for (const [fn, phrase] of [["feed", "Too sick to eat"], ["snack", "Too sick for a snack"], ["playAction", "Too sick to play"]]) {
      writeState(["vscode", "state.json"], adultPet({ sick: true, hunger: 20, happiness: 40 }));
      const out = tools[fn](readConfig());
      assert.equal(Math.round(out.state.hunger), 20, fn);
      assert.equal(Math.round(out.state.happiness), 40, fn);
      assert.ok(out.asciiArt.replace(/[\s\\/]+/g, " ").includes(phrase), `${fn}: ${out.asciiArt}`);
    }
  });

  it("sleepToggle() requires energy below 40 and still wakes a recharged pet", () => {
    for (const energy of [39, 40, 100]) {
      writeState(["vscode", "state.json"], adultPet({ energy, consecutiveSnacks: 2 }));
      const out = tools.sleepToggle(readConfig());
      assert.equal(out.state.sleeping, energy < 40);
      assert.equal(out.state.consecutiveSnacks, energy < 40 ? 0 : 2);
      const stored = JSON.parse(fs.readFileSync(resolveIDEStatePath(), "utf8"));
      assert.equal(stored.state.sleeping, energy < 40);
      if (energy >= 40) {
        assert.ok(out.asciiArt.replace(/[\s\\/|]+/g, " ").includes("Desky is not tired enough to sleep yet"), out.asciiArt);
      }
    }
    writeState(["vscode", "state.json"], adultPet({ sleeping: true, energy: 80 }));
    assert.equal(tools.sleepToggle(readConfig()).state.sleeping, false);
  });

  it("sleepToggle() can't wake the pet during a break nap", () => {
    writeState(["vscode", "state.json"], adultPet({ sleeping: true, breakNapTicksRemaining: 50 }));
    const out = tools.sleepToggle(readConfig());
    assert.equal(out.state.sleeping, true);
    assert.equal(out.state.breakNapTicksRemaining, 50);
    assert.ok(out.asciiArt.replace(/[\s\\/]+/g, " ").includes("break nap"), out.asciiArt);
  });

  it("clean() removes droppings", () => {
    writeState(["vscode", "state.json"], adultPet({ poops: 3 }));
    assert.equal(tools.clean(readConfig()).state.poops, 0);
  });

  it("hides levels when CODOTCHI_LEVELS is false", () => {
    process.env.CODOTCHI_LEVELS = "false";
    writeState(["vscode", "state.json"], adultPet());
    const out = tools.activity(readConfig());
    assert.equal(out.state.petXp, ge.XP_AMOUNTS.code);
    assert.ok(!out.asciiArt.includes("Trainer Lv"), out.asciiArt);
    assert.ok(!out.asciiArt.includes("Achievement unlocked"), out.asciiArt);
  });

  it("shows levels and announces achievement unlocks", () => {
    process.env.CODOTCHI_LEVELS = "true";
    writeState(["vscode", "state.json"], adultPet());
    const out = tools.activity(readConfig());
    assert.equal(out.state.petXp, ge.XP_AMOUNTS.code);
    const unlockable = ge.ACHIEVEMENTS.filter((a) => !a.comingSoon).length;
    assert.ok(out.asciiArt.includes(`Pet Lv 1 · Trainer Lv 2 · 🏆 1/${unlockable}`), out.asciiArt);
    assert.equal(out.asciiArt.split("\n").filter((l) => /^(⬜|✅) /.test(l)).length, 3, out.asciiArt);
    assert.ok(out.asciiArt.includes("Achievement unlocked: 👋 Hello World"), out.asciiArt);
    const stored = JSON.parse(fs.readFileSync(resolveIDEStatePath(), "utf8"));
    assert.deepEqual(stored.state.trainer.achievements, ["hello_world"]);
  });

  it("uses the most recently saved pet across VS Code and PyCharm", () => {
    const older = writeState(["vscode", "state.json"], adultPet({ name: "Old" }));
    const newer = writeState(["pycharm", "state.json"], adultPet({ name: "New" }));
    const t = Date.now() / 1000;
    fs.utimesSync(older, t - 60, t - 60);
    fs.utimesSync(newer, t, t);
    assert.equal(resolveIDEStatePath(), newer);
    assert.equal(tools.show(readConfig()).state.name, "New");
  });
  it("plays with a visiting friend and accepts a proposal (social, v2.36.0)", () => {
    const friend = { name: "Pixel", spriteType: "dog", petType: "bytebug", friendship: 40, visits: 2 };
    writeState(["vscode", "state.json"], adultPet({ friend, visit: { ticksLeft: 30, played: false, gifted: false } }));
    const played = tools.socialAction(readConfig(), "playfriend");
    assert.equal(played.state.friend.friendship, 50);
    assert.ok(played.asciiArt.includes("played together"), played.asciiArt);
    assert.ok(played.asciiArt.includes("Friend: Pixel"), played.asciiArt);

    writeState(["vscode", "state.json"], adultPet({ friend, proposal: { from: "friend", name: "Pixel", spriteType: "dog", petType: "bytebug" } }));
    const married = tools.socialAction(readConfig(), "accept");
    assert.equal(married.state.partner.name, "Pixel");
    assert.equal(married.state.heirEgg, null);
    assert.ok(tools.show(readConfig()).asciiArt.includes("Married to Pixel"));
  });

  it("does not save a refused social action", () => {
    writeState(["vscode", "state.json"], adultPet());
    const out = tools.socialAction(readConfig(), "gift");
    assert.ok(out.asciiArt.includes("No friend is visiting"), out.asciiArt);
  });

  it("bars a pet revived by dev mode from the leaderboard", () => {
    const dead = { alive: false, health: 0, devModeEverUsed: false };
    const revived = tools.applyDevMode(dead, { devMode: true });
    assert.equal(revived.alive, true);
    assert.equal(revived.health, 1);
    assert.equal(revived.devModeEverUsed, true);
    assert.equal(tools.applyDevMode(dead, { devMode: false }), dead);
    const healthy = { alive: true, health: 50, devModeEverUsed: false };
    assert.equal(tools.applyDevMode(healthy, { devMode: true }), healthy);
  });
});
