/**
 * The shared command router (packages/core/src/commandRouter.ts) and the
 * stateUpdate builder (stateView.ts) that every webview host uses.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { createPet, isDeathlessPet, markDeathless, PetState, TrainerProgress } from "../../src/gameEngine";
import { routeCommand, RouterDeps, SLEEP_BLOCKED, PAUSE_BLOCKED, RouteResult } from "../../src/commandRouter";
import { buildStateUpdate, buildNoGameUpdate, IDE_HOST_FEATURES } from "../../src/stateView";
import { Afterlife, EMPTY_AFTERLIFE } from "../../src/afterlife";

function deps(over: Partial<RouterDeps> = {}): RouterDeps & { saved: Afterlife[] } {
  const saved: Afterlife[] = [];
  let store: Afterlife = EMPTY_AFTERLIFE;
  return {
    bossAccess: () => "off",
    characterPasscode: () => "",
    loadTrainer: () => null,
    afterlife: { load: () => store, save: (a) => { store = a; saved.push(a); } },
    saved,
    ...over,
  };
}

function hatched(): PetState {
  return { ...createPet("Testy", "codeling"), stage: "baby", alive: true };
}

function nextOf(r: RouteResult): PetState {
  assert.equal(r.kind, "state");
  return (r as { next: PetState }).next;
}

describe("routeCommand", () => {
  it("ignores pet commands when there is no pet", () => {
    assert.deepEqual(routeCommand(null, { command: "feed" }, deps()), { kind: "ignored" });
    assert.deepEqual(routeCommand(null, { command: "submit_leaderboard" }, deps()), { kind: "ignored" });
  });

  it("hands reset_high_score to the host even with no pet", () => {
    assert.deepEqual(routeCommand(null, { command: "reset_high_score" }, deps()), { kind: "host", state: null });
  });

  it("blocks care actions while asleep and everything listed while paused", () => {
    const asleep = { ...hatched(), sleeping: true };
    for (const command of SLEEP_BLOCKED) {
      assert.equal(routeCommand(asleep, { command }, deps()).kind, "ignored", command);
    }
    const paused = { ...hatched(), paused: true };
    for (const command of PAUSE_BLOCKED.filter((c) => c !== "reset_high_score")) {
      assert.equal(routeCommand(paused, { command }, deps()).kind, "ignored", command);
    }
    assert.equal(routeCommand(paused, { command: "pause" }, deps()).kind, "state");
  });

  it("routes care actions to the engine", () => {
    const pet = { ...hatched(), hunger: 50 };
    assert.ok(nextOf(routeCommand(pet, { command: "feed" }, deps())).hunger > 50);
    assert.equal(nextOf(routeCommand(pet, { command: "pause" }, deps())).paused, true);
  });

  it("routes purchase and item use through the shared shop", () => {
    const pet = hatched();
    const funded = { ...pet, hunger: 50, trainer: { ...pet.trainer, scoopCoins: 30 } };
    const purchased = nextOf(routeCommand(funded, { command: "buy_item", itemId: "gourmet_meal" }, deps()));
    assert.equal(purchased.trainer.scoopCoins, 0);
    const fed = nextOf(routeCommand(purchased, { command: "use_item", itemId: "gourmet_meal" }, deps()));
    assert.equal(fed.hunger, 75);
  });

  it("names the hatched pet with rename, even while asleep, and ignores a rename with no name", () => {
    const unnamed = { ...hatched(), nameChosen: false, sleeping: true };
    const named = nextOf(routeCommand(unnamed, { command: "rename", name: "Biscuit" }, deps()));
    assert.equal(named.name, "Biscuit");
    assert.equal(named.nameChosen, true);
    assert.equal(routeCommand(unnamed, { command: "rename" }, deps()).kind, "ignored");
    const egg = nextOf(routeCommand(null, { command: "new_game" }, deps()));
    assert.equal(egg.nameChosen, false);
  });

  it("hatches a deathless pet unless leaderboard mode is chosen, and settles the afterlife", () => {
    const d = deps();
    const fresh = nextOf(routeCommand(null, { command: "new_game", name: " Pip ", petType: "codeling" }, d));
    assert.equal(fresh.name, "Pip");
    assert.ok(isDeathlessPet(fresh));
    assert.equal(d.saved.length, 1);
    const mortal = nextOf(routeCommand(null, { command: "new_game", leaderboardMode: true }, deps()));
    assert.equal(mortal.name, "Codotchi");
    assert.ok(!isDeathlessPet(mortal));
  });

  it("uses the host's trainer for a brand-new pet", () => {
    let asked = 0;
    const d = deps({ loadTrainer: () => { asked++; return null as TrainerProgress | null; } });
    routeCommand(null, { command: "new_game" }, d);
    assert.equal(asked, 1);
  });

  it("asks the host to withdraw from the leaderboard when a pet goes deathless", () => {
    const mortal = { ...hatched(), leaderboardIneligible: "" as const };
    const r = routeCommand(mortal, { command: "make_deathless" }, deps());
    assert.equal(r.kind, "state");
    assert.equal((r as { withdrawLeaderboard?: boolean }).withdrawLeaderboard, true);
    assert.equal(routeCommand(markDeathless(mortal), { command: "make_deathless" }, deps()).kind, "ignored");
  });

  it("cremates into the host's afterlife store", () => {
    const d = deps();
    const dead = { ...hatched(), alive: false };
    const next = nextOf(routeCommand(dead, { command: "afterlife_cremate" }, d));
    assert.deepEqual(next.events, []);
    assert.equal(d.saved.at(-1)?.cremated.length, 1);
    assert.equal(routeCommand(null, { command: "afterlife_clear" }, deps()).kind, "no_game");
  });

  it("passes host-only commands back to the host with the pet", () => {
    const pet = hatched();
    for (const command of ["submit_leaderboard", "token_cost", "toggle_live_subscribe", "open_leaderboard_url"]) {
      assert.deepEqual(routeCommand(pet, { command }, deps()), { kind: "host", state: pet }, command);
    }
    assert.equal(routeCommand(pet, { command: "user_activity" }, deps()).kind, "ignored");
  });
});

describe("webview host features", () => {
  const media = path.join(__dirname, "../../../media");
  const html = fs.readFileSync(path.join(media, "sidebar.html"), "utf8");

  it("tags the leaderboard controls and the token cost button", () => {
    for (const id of ["setup-leaderboard-mode", "btn-submit-leaderboard", "btn-live-subscribe", "btn-sign-in-leaderboard"]) {
      assert.ok(html.includes(`id="${id}"`), id);
    }
    assert.match(html, /<div data-host-feature="leaderboard" id="leaderboard-section"/);
    assert.match(html, /<label data-host-feature="leaderboard" class="deathless-option" for="setup-leaderboard-mode">/);
    assert.match(html, /<button data-host-feature="tokenCost" class="action-btn mg-game-btn" id="btn-mg-cost">/);
  });

  it("hides tagged controls only when the host turns the feature off", () => {
    const css = fs.readFileSync(path.join(media, "sidebar.css"), "utf8");
    assert.match(css, /body\.no-leaderboard \[data-host-feature="leaderboard"\],\s*body\.no-token-cost \[data-host-feature="tokenCost"\] \{\s*display: none !important;/);
    const js = fs.readFileSync(path.join(media, "sidebar.js"), "utf8");
    assert.ok(js.includes('document.body.classList.toggle("no-leaderboard", hostFeatures.leaderboard === false);'));
    assert.ok(js.includes('document.body.classList.toggle("no-token-cost", hostFeatures.tokenCost === false);'));
  });

  it("is sent by buildStateUpdate, defaulting to every feature on", () => {
    const off = { tokenCost: false, leaderboard: false, codingAchievements: false };
    const base = {
      highScore: null, devMode: false, unlockedCharacter: null, defaultPetName: "Codotchi",
      levelsEnabled: false, bossAccess: "off" as const, socialEnabled: false,
      afterlife: EMPTY_AFTERLIFE, afterlifeName: "Afterlife",
    };
    assert.deepEqual(buildStateUpdate(hatched(), { ...base, hostFeatures: off }).hostFeatures, off);
    assert.deepEqual(buildNoGameUpdate({ highScore: null, afterlife: EMPTY_AFTERLIFE, afterlifeName: "a" }).hostFeatures,
      IDE_HOST_FEATURES);
  });
});

describe("buildStateUpdate", () => {
  const base = {
    highScore: null, devMode: false, unlockedCharacter: null, defaultPetName: "Codotchi",
    levelsEnabled: false, bossAccess: "off" as const, socialEnabled: false,
    afterlife: EMPTY_AFTERLIFE, afterlifeName: "Afterlife",
  };

  it("hides the leaderboard on hosts that don't provide one", () => {
    const msg = buildStateUpdate(hatched(), base);
    assert.equal(msg.type, "stateUpdate");
    assert.equal(msg.leaderboardAvailable, false);
    assert.equal(msg.liveSubscribed, false);
    assert.deepEqual(msg.hostFeatures, IDE_HOST_FEATURES);
  });

  it("only shows a live rank while subscribed and alive", () => {
    const lb = {
      keyAvailable: true, liveSubscribed: true, liveLastPushedAt: 5, liveRank: 3, liveTotalScores: 10,
      githubUsername: "someone", authExpired: false, withdrawalPending: false,
    };
    assert.equal(buildStateUpdate(hatched(), { ...base, leaderboard: lb }).liveRank, 3);
    assert.equal(buildStateUpdate({ ...hatched(), alive: false }, { ...base, leaderboard: lb }).liveRank, null);
    assert.equal(buildStateUpdate(hatched(), { ...base, leaderboard: { ...lb, liveSubscribed: false } }).liveRank, null);
  });

  it("builds the new-game screen message without optional fields unless given", () => {
    const msg = buildNoGameUpdate({ highScore: null, afterlife: EMPTY_AFTERLIFE, afterlifeName: "Afterlife" });
    assert.deepEqual(msg.state, { needs_new_game: true });
    assert.ok(!("defaultPetName" in msg));
    assert.equal(buildNoGameUpdate({ highScore: null, afterlife: EMPTY_AFTERLIFE, afterlifeName: "x", defaultPetName: "Stu" })
      .defaultPetName, "Stu");
  });
});
