/**
 * Deathless mode (health floor 1, old-age death still possible, off the
 * leaderboard) and the local Afterlife (Bury / Cremate).
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { createContext, runInContext } from "node:vm";
import {
  createPet,
  tick,
  deserialiseState,
  serialiseState,
  isDeathlessPet,
  markDeathless,
  rollOldAgeDeath,
  DEFAULT_GAME_CONFIG,
  GameConfig,
  PetState,
} from "../../src/gameEngine";
import { leaderboardBlockedReason, sealState, verifySeal } from "../../src/integrity";
import {
  EMPTY_AFTERLIFE,
  afterlifePending,
  afterlifeView,
  clearAfterlife,
  cremate,
  removeAfterlifeEntry,
  parseAfterlife,
  settleBeforeNewPet,
} from "../../src/afterlife";

const KEY = "test-key";
const NO_CALLS: GameConfig = { ...DEFAULT_GAME_CONFIG, attentionCallsEnabled: false };
const DEATHLESS: GameConfig = { ...NO_CALLS, deathless: true };

function makePet(overrides: Partial<PetState> = {}): PetState {
  return { ...createPet("Pixel", "codeling"), ...overrides };
}

/** A pet one damage tick away from death: starving, miserable, sick, health 1. */
function dyingPet(): PetState {
  return makePet({ stage: "adult", hunger: 100, happiness: 0, energy: 0, health: 0.5, sick: true, hungerZeroTicks: 1000 });
}

function roundTrip(s: PetState): PetState {
  return deserialiseState(JSON.parse(JSON.stringify(serialiseState(s))));
}

describe("deathless mode — engine", () => {
  it("a normal pet still dies from neglect", () => {
    let s = dyingPet();
    for (let i = 0; i < 50 && s.alive; i++) { s = tick(s, false, false, NO_CALLS); }
    assert.equal(s.alive, false);
  });

  it("floors health at 1 so neglect can't kill the pet", () => {
    let s = dyingPet();
    for (let i = 0; i < 500; i++) { s = tick(s, false, false, DEATHLESS); }
    assert.equal(s.alive, true);
    assert.ok(s.health >= 1);
  });

  it("a deathless pet stays deathless for life, even with the setting off", () => {
    let s = markDeathless(dyingPet());
    for (let i = 0; i < 500; i++) { s = tick(s, false, false, NO_CALLS); }
    assert.equal(s.alive, true);
    assert.ok(s.health >= 1);
    assert.equal(s.sick, true);
  });

  it("the pet can still get sick", () => {
    let s = dyingPet();
    for (let i = 0; i < 20; i++) { s = tick(s, false, false, DEATHLESS); }
    assert.equal(s.sick, true);
  });

  it("the pet can still die of old age", () => {
    const realRandom = Math.random;
    Math.random = () => 0; // every old-age roll hits
    try {
      let s = markDeathless(makePet({ stage: "senior", ageDays: 400, dayTimer: 400.99 }));
      for (let i = 0; i < 20000 && s.alive; i++) { s = tick(s, false, false, NO_CALLS); }
      assert.equal(s.alive, false);
      assert.ok(s.recentEventLog.includes("died_of_old_age"));
    } finally {
      Math.random = realRandom;
    }
  });

  it("any tick in deathless mode marks the pet for life", () => {
    let s = tick(makePet(), false, false, DEATHLESS);
    assert.equal(isDeathlessPet(s), true);
    s = tick(s, false, false, NO_CALLS);
    assert.equal(isDeathlessPet(s), true);
  });

  it("the mark survives a save/load round trip", () => {
    assert.equal(isDeathlessPet(roundTrip(markDeathless(makePet()))), true);
  });

  it("markDeathless keeps a tampered mark", () => {
    const tampered = makePet({ leaderboardIneligible: "tampered" });
    assert.equal(markDeathless(tampered), tampered);
  });
});

describe("deathless mode — leaderboard", () => {
  it("blocks a deathless pet", () => {
    assert.match(leaderboardBlockedReason(markDeathless(makePet()), false, KEY) ?? "", /deathless/);
  });

  it("the seal still verifies for a deathless pet", () => {
    const s = roundTrip(markDeathless(makePet()));
    assert.equal(verifySeal(s, sealState(s, KEY), KEY).leaderboardIneligible, "deathless");
  });

  it("a missing seal doesn't clear the deathless mark", () => {
    assert.equal(verifySeal(markDeathless(makePet()), undefined, KEY).leaderboardIneligible, "deathless");
  });
});

describe("afterlife", () => {
  const dead = (overrides: Partial<PetState> = {}): PetState =>
    makePet({ alive: false, spawnedAt: 1000, diedAt: 5000, ageDays: 12, recentEventLog: ["died"], ...overrides });

  it("a living pet isn't pending", () => {
    assert.equal(afterlifePending(EMPTY_AFTERLIFE, makePet({ spawnedAt: 1000 })), false);
  });

  it("a dead pet is pending until cremated", () => {
    assert.equal(afterlifePending(EMPTY_AFTERLIFE, dead()), true);
  });

  it("cremating records name, age and time alive, newest first", () => {
    const a1 = cremate(EMPTY_AFTERLIFE, dead({ name: "One" }));
    const a2 = cremate(a1, dead({ name: "Two", spawnedAt: 2000, diedAt: 9000 }));
    assert.deepEqual(a2.cremated.map((e) => e.name), ["Two", "One"]);
    assert.equal(a2.cremated[0].ageDays, 12);
    assert.equal(a2.cremated[0].diedAt - a2.cremated[0].spawnedAt, 7000);
    assert.equal(a2.cremated[0].cause, "neglect");
    assert.equal(afterlifePending(a2, dead({ spawnedAt: 2000 })), false);
  });

  it("records old-age deaths and the deathless marker", () => {
    const a = cremate(EMPTY_AFTERLIFE, markDeathless(dead({ recentEventLog: ["died_of_old_age"] })));
    assert.equal(a.cremated[0].cause, "old_age");
    assert.equal(a.cremated[0].deathless, true);
  });

  it("a pet can't be cremated twice", () => {
    const a = cremate(EMPTY_AFTERLIFE, dead());
    assert.equal(cremate(a, dead()), a);
  });

  it("an uncremated pet is cremated when a new pet hatches", () => {
    const a = settleBeforeNewPet(EMPTY_AFTERLIFE, dead());
    assert.equal(a.cremated.length, 1);
    assert.equal(settleBeforeNewPet(a, dead()), a);
    assert.equal(settleBeforeNewPet(a, makePet({ spawnedAt: 9 })), a);
    assert.equal(settleBeforeNewPet(a, null), a);
  });

  it("removes one entry by spawnedAt", () => {
    const a = cremate(cremate(EMPTY_AFTERLIFE, dead({ name: "One" })), dead({ name: "Two", spawnedAt: 2000 }));
    assert.deepEqual(removeAfterlifeEntry(a, 1000).cremated.map((e) => e.name), ["Two"]);
    assert.equal(removeAfterlifeEntry(a, 42), a);
  });

  it("clearing empties the list but the last pet still can't be cremated again", () => {
    const a = clearAfterlife(cremate(EMPTY_AFTERLIFE, dead()));
    assert.equal(a.cremated.length, 0);
    assert.equal(cremate(a, dead()), a);
  });

  it("parseAfterlife tolerates missing, corrupt or old (2.35.0) data", () => {
    assert.deepEqual(parseAfterlife(undefined), EMPTY_AFTERLIFE);
    assert.deepEqual(parseAfterlife({ buried: [], cremated: 3 }), EMPTY_AFTERLIFE);
    const ok = cremate(EMPTY_AFTERLIFE, dead());
    assert.deepEqual(parseAfterlife(JSON.parse(JSON.stringify(ok))), ok);
  });

  it("afterlifeView reports pending for the dead pet", () => {
    assert.equal(afterlifeView(EMPTY_AFTERLIFE, dead()).pending, true);
    assert.equal(afterlifeView(EMPTY_AFTERLIFE, null).pending, false);
  });

  it("uses the user's afterlife name, falling back to Afterlife", () => {
    assert.equal(afterlifeView(EMPTY_AFTERLIFE, null, "  Pet Heaven ").name, "Pet Heaven");
    assert.equal(afterlifeView(EMPTY_AFTERLIFE, null, "   ").name, "Afterlife");
    assert.equal(afterlifeView(EMPTY_AFTERLIFE, null, undefined).name, "Afterlife");
    assert.equal(afterlifeView(EMPTY_AFTERLIFE, null, "x".repeat(50)).name.length, 32);
  });
});

describe("hatch mode and the pet menu", () => {
  const root = path.join(__dirname, "../../..");
  const read = (p: string) => fs.readFileSync(path.join(root, p), "utf8");

  it("response-time settings are absent in both IDEs", () => {
    const pkg = JSON.parse(read("package.json"));
    for (const section of pkg.contributes.configuration) {
      assert.ok(!("codotchi.attentionCallExpiry" in section.properties));
    }
    for (const file of ["CodotchiSettings.kt", "CodotchiConfigurable.kt", "CodotchiPlugin.kt"]) {
      assert.ok(!read(`../pycharm/src/main/kotlin/com/codotchi/${file}`).includes("attentionCallExpiry"));
    }
  });

  it("old-age guards and care-based chances are identical for deathless pets", () => {
    for (const stage of ["adult", "senior"]) {
      for (const ageDays of [364, 365, 730, 1825, 2000]) {
        for (const neglected of [false, true]) {
          const pet = makePet({ stage, ageDays, wasSickToday: true, happiness: neglected ? 0 : 100,
            discipline: neglected ? 0 : 100, weight: neglected ? 99 : 40,
            lifetimeCareMistakes: neglected ? 20 : 0 });
          const deathless = markDeathless(pet);
          for (const random of [0, 0.0009, 0.001, 0.005, 0.01, 0.025, 0.05, 0.075, 0.10, 0.999]) {
            const normalResult = rollOldAgeDeath(pet, random);
            const deathlessResult = rollOldAgeDeath(deathless, random);
            assert.equal(deathlessResult.alive, normalResult.alive);
            if (stage !== "senior" || ageDays < 365) { assert.equal(deathlessResult.alive, true); }
          }
        }
      }
    }
  });

  it("defaults new pets to Leaderboard mode at the top of both IDEs' settings", () => {
    const pkg = JSON.parse(read("package.json"));
    const general = pkg.contributes.configuration.find((section: { title: string }) => section.title === "General");
    assert.equal(Object.keys(general.properties)[0], "codotchi.leaderboardModeByDefault");
    assert.equal(general.properties["codotchi.leaderboardModeByDefault"].default, true);
    assert.match(read("../pycharm/src/main/kotlin/com/codotchi/CodotchiSettings.kt"), /var leaderboardModeByDefault: Boolean = true/);
    assert.match(read("../pycharm/src/main/kotlin/com/codotchi/CodotchiConfigurable.kt"), /addFull\(panel, leaderboardDefaultCheckbox\)\s+addLabeled\(panel, "Afterlife name:/);
  });

  it("uses the setting on entry but submits the user's actual hatch choice", () => {
    const js = read("media/sidebar.js");
    const slice = (from: string, to: string) => js.slice(js.indexOf(from), js.indexOf(to, js.indexOf(from)));
    for (const preference of [false, true]) {
      const callbacks = new Map<string, () => void>();
      const messages: { command: string; leaderboardMode: boolean }[] = [];
      const element = (id: string) => ({
        checked: false,
        addEventListener: (event: string, fn: () => void) => callbacks.set(`${id}:${event}`, fn),
        classList: { toggle() {}, add() {}, remove() {} },
      });
      const checkbox = element("setup-leaderboard-mode");
      const context = createContext({
        document: { body: { dataset: { leaderboardModeByDefault: String(preference) } },
          getElementById: (id: string) => id === "setup-leaderboard-mode" ? checkbox : element(id) },
        currentScreen: "game", setupScreen: element("setup"), gameScreen: element("game"), deadScreen: element("dead"),
        lastState: null, latestHighScore: null, hasActiveGame: false, pendingNewGame: false, btnContinue: null,
        renderSetupHighScore() {}, renderHeirOption() {}, heirAvailable: () => false,
        petNameInput: { value: "Pixel" }, setupDefaultName: "Codotchi", selectedPetType: "codeling",
        startBtn: element("start"), vscode: { postMessage: (msg: typeof messages[number]) => messages.push(msg) },
      });
      runInContext(slice("const setupLeaderboardMode", "const afterlifeChoice"), context);
      runInContext(slice("function showScreen(name)", "var mgPanels"), context);
      runInContext(slice("// Hatching replaces a pet", "// ── Social buttons"), context);
      runInContext('showScreen("setup")', context);
      assert.equal(checkbox.checked, preference);
      checkbox.checked = !preference;
      callbacks.get("setup-leaderboard-mode:change")!();
      runInContext('showScreen("setup")', context);
      callbacks.get("start:click")!();
      assert.equal(messages[0].command, "new_game");
      assert.equal(messages[0].leaderboardMode, !preference);
      runInContext('showScreen("dead"); showScreen("setup")', context);
      assert.equal(checkbox.checked, preference);
    }
  });

  it("asks before Hatch replaces a pet that is still alive", () => {
    const js = read("media/sidebar.js");
    const slice = (from: string, to: string) => js.slice(js.indexOf(from), js.indexOf(to, js.indexOf(from)));
    const callbacks = new Map<string, () => void>();
    const hidden = new Map<string, boolean>();
    const messages: { command: string }[] = [];
    const element = (id: string) => ({
      checked: false, textContent: "",
      addEventListener: (event: string, fn: () => void) => callbacks.set(`${id}:${event}`, fn),
      classList: { add: () => hidden.set(id, true), remove: () => hidden.set(id, false), toggle() {} },
    });
    const context = createContext({
      document: { getElementById: (id: string) => element(id) },
      lastState: { alive: true, name: "Pip" }, heirAvailable: () => false, pendingNewGame: false,
      petNameInput: { value: "" }, setupDefaultName: "Codotchi", selectedPetType: "codeling",
      setupLeaderboardMode: { checked: false }, setupHeir: null,
      startBtn: element("start-btn"), vscode: { postMessage: (msg: { command: string }) => messages.push(msg) },
    });
    runInContext(slice("// Hatching replaces a pet", "// ── Social buttons"), context);
    callbacks.get("start-btn:click")!();
    assert.equal(messages.length, 0, "no new game before confirming");
    assert.equal(hidden.get("hatch-confirm"), false);
    callbacks.get("btn-hatch-cancel:click")!();
    assert.equal(messages.length, 0);
    callbacks.get("start-btn:click")!();
    callbacks.get("btn-hatch-yes:click")!();
    assert.equal(messages[0].command, "new_game");
    // A dead pet (or none) hatches straight away
    context.lastState = { alive: false, name: "Pip" };
    callbacks.get("start-btn:click")!();
    assert.equal(messages.length, 2);
  });

  it("converts the current pet through a separate confirmation, not Continue", () => {
    const html = read("media/sidebar.html");
    assert.ok(html.includes("id=\"deathless-confirm\"") && html.includes("id=\"btn-deathless-yes\""));
    assert.ok(!html.includes("deathless-banner"));
    assert.ok(html.includes("will die if its health reaches 0 at any point"));
    const js = read("media/sidebar.js");
    const onContinue = js.slice(js.indexOf("btnContinue.addEventListener"), js.indexOf("btnMakeDeathless.addEventListener"));
    assert.doesNotMatch(onContinue, /deathlessConfirm|setupLeaderboardMode/);
    assert.match(js, /btnMakeDeathless\.addEventListener[\s\S]{0,450}deathlessConfirm\.classList\.remove\("hidden"\)/);
    assert.ok(js.includes("and remove this pet from the leaderboard?"));
    assert.ok(/btnDeathlessYes[\s\S]{0,300}command: "make_deathless"/.test(js));
  });

  it("both hosts mark the living pet on make_deathless and report the pet's own mark", () => {
    const router = read("../packages/core/src/commandRouter.ts");
    assert.ok(/case "make_deathless":[\s\S]{0,200}markDeathless\(pet\)/.test(router));
    assert.match(router, /withdrawLeaderboard: true/);
    const ts = read("src/sidebarProvider.ts");
    assert.match(ts, /this\.onStateUpdate\(result\.next\);\s+if \(result\.withdrawLeaderboard\) \{ void this\.withdrawLeaderboard\(result\.next, false\); \}/);
    assert.ok(read("../packages/core/src/stateView.ts").includes("deathless: isDeathlessPet(state)"));
    const kt = read("../pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt");
    assert.ok(/"make_deathless" -> \{[\s\S]{0,200}markDeathless\(state\)/.test(kt));
    assert.match(kt, /withdrawLeaderboardAsync\(nextState, interactive = false\)/);
    assert.ok(read("../pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt").includes("\"deathless\":${isDeathlessPet(state)}"));
  });

  it("both hosts require explicit opt-in before leaving the new pet mortal", () => {
    assert.match(read("../packages/core/src/commandRouter.ts"), /return message\.leaderboardMode === true \? hatched : markDeathless\(hatched\)/);
    assert.match(read("../pycharm/src/main/kotlin/com/codotchi/CodotchiPlugin.kt"), /nextState = if \(message\["leaderboardMode"\] == true\) hatched else markDeathless\(hatched\)/);
  });
});
