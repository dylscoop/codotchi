// The phone's GitHub leaderboard (leaderboard.ts) and the save seal (mobileHost.ts).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MobileHost, SAVE_KEY, PhoneLeaderboard, LEADERBOARD_KEY_STORE, LIVE_PUSH_INTERVAL_MS,
  LEADERBOARD_ISSUES_URL, LEADERBOARD_PAGES_URL, computeLiveRank, signSubmission, leaderboardKeyAvailable,
} from "../build/mobileHost.mjs";

function memoryStore(init = {}) {
  const map = new Map(Object.entries(init));
  return { map, get: async (k) => (map.has(k) ? map.get(k) : null), set: async (k, v) => { map.set(k, v); } };
}

const reply = (status, data) => ({
  ok: status < 300, status, headers: { get: () => null },
  json: async () => data, text: async () => JSON.stringify(data),
});

/** Fake GitHub: GET /user, the issue POST and the two JSON files. */
function fakeGitHub({ user = 200, issue = 201, scores = [], live = [] } = {}) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push({ url, method: init.method ?? "GET", body: init.body ? JSON.parse(init.body) : undefined, headers: init.headers });
    if (url === "https://api.github.com/user") { return reply(user, { login: "Octo" }); }
    if (url === LEADERBOARD_ISSUES_URL) { return reply(issue, {}); }
    if (url.includes("/scores.json")) { return reply(200, scores); }
    if (url.includes("/live.json")) { return reply(200, live); }
    return reply(404, {});
  };
  return { fetch, calls, issues: () => calls.filter((c) => c.url === LEADERBOARD_ISSUES_URL) };
}

const pet = (over = {}) => ({
  name: "Pip", petType: "codeling", stage: "child", ageDays: 9, spawnedAt: 1_700_000_000_000, alive: true,
  diedAt: 0, devModeEverUsed: false, leaderboardIneligible: "", deathless: false, ...over,
});

function makeBoard({ gh = fakeGitHub(), token = "tok", now = { t: 2_000_000_000_000 }, name = true, yes = true, store = memoryStore() } = {}) {
  const posted = [];
  const did = { signIn: 0, refresh: 0, toasts: [], opened: [] };
  const board = new PhoneLeaderboard({
    store,
    fetch: gh.fetch,
    token: async () => token,
    startSignIn: () => { did.signIn++; },
    post: (m) => posted.push(m),
    refresh: () => { did.refresh++; },
    confirm: async () => yes,
    confirmName: async () => name,
    toast: (t) => did.toasts.push(t),
    openUrl: (u) => did.opened.push(u),
    devMode: () => false,
    petRunId: () => "phone-1",
    clientVersion: "1.2.4",
    now: () => now.t,
  });
  return { board, gh, posted, did, now, store };
}

describe("PhoneLeaderboard", () => {
  it("is off the live board until subscribed, and remembers it", async () => {
    const { board, store } = makeBoard();
    await board.load();
    assert.equal(board.view(pet()).liveSubscribed, false);
    await board.toggleSubscribe(null);
    assert.equal(JSON.parse(store.map.get(LEADERBOARD_KEY_STORE)).liveSubscribed, true);
    const again = makeBoard({ store });
    await again.board.load();
    assert.equal(again.board.subscribed, true);
  });

  it("subscribing pushes a signed live entry at once, then every 30 minutes", async () => {
    const { board, gh, now } = makeBoard();
    await board.load();
    await board.toggleSubscribe(pet());
    assert.equal(gh.issues().length, 1);
    const live = gh.issues()[0].body;
    assert.match(live.title, /^\[Live\] Octo — Pip \(9d child\)$/);
    const entry = JSON.parse(live.body);
    assert.equal(entry.petRunId, "phone-1");
    assert.equal(entry.clientVersion, "1.2.4");
    assert.equal(entry.username, "Octo");
    assert.equal(entry.sig, signSubmission({
      kind: "live", githubUsername: "Octo", petName: "Pip", ageDays: 9, stage: "child", petType: "codeling",
      spawnedAt: entry.spawnedAt, at: entry.updatedAt, petRunId: "phone-1", clientVersion: "1.2.4",
    }));
    assert.equal(gh.issues()[0].headers["User-Agent"], "Codotchi-Mobile");
    assert.equal(board.view(pet()).githubUsername, "Octo");

    await board.pushLive(pet());
    assert.equal(gh.issues().length, 1, "not due yet");
    now.t += LIVE_PUSH_INTERVAL_MS;
    await board.pushLive(pet());
    assert.equal(gh.issues().length, 2);
  });

  it("never pushes a deathless pet", async () => {
    const { board, gh } = makeBoard();
    await board.load();
    await board.toggleSubscribe(pet({ leaderboardIneligible: "deathless", deathless: true }));
    assert.equal(gh.issues().length, 0);
  });

  it("a sign-in that can't open issues (from before the leaderboard: 404) asks to sign in again", async () => {
    const { board, did } = makeBoard({ gh: fakeGitHub({ issue: 404 }) });
    await board.load();
    await board.toggleSubscribe(pet());
    const v = board.view(pet());
    assert.equal(v.authExpired, true);
    assert.equal(v.githubUsername, null);
    assert.match(did.toasts[0], /Sign in to GitHub again/);
  });

  it("Sign in with no token starts the GitHub sign-in", async () => {
    const { board, did, posted } = makeBoard({ token: null });
    await board.load();
    await board.signIn();
    assert.equal(did.signIn, 1);
    assert.deepEqual(posted.at(-1), { type: "leaderboard_sign_in_result", username: null });
  });

  it("submits a dead pet only after its name is typed", async () => {
    const dead = pet({ alive: false, diedAt: 1_800_000_000_000, ageDays: 30, stage: "adult" });
    const no = makeBoard({ name: false });
    await no.board.load();
    await no.board.submit(dead);
    assert.equal(no.gh.issues().length, 0);
    assert.equal(no.posted.at(-1).status, "cancelled");

    const yes = makeBoard();
    await yes.board.load();
    await yes.board.submit(dead);
    assert.equal(yes.posted.at(-1).status, "success");
    const issue = yes.gh.issues()[0].body;
    assert.match(issue.title, /^\[Leaderboard\] Pip \(codeling\) lived 30d — @Octo$/);
    const data = JSON.parse(issue.body.match(/```json\n([\s\S]*)\n```/)[1]);
    assert.equal(data.diedAt, 1_800_000_000_000);
    assert.equal(data.clientVersion, "1.2.4");
  });

  it("offers to submit a live-board pet when it dies", async () => {
    const { board, gh, did } = makeBoard();
    await board.load();
    await board.offerSubmit(pet({ alive: false }));
    assert.equal(gh.issues().length, 0, "not on the live board: no offer");
    await board.toggleSubscribe(null);
    await board.offerSubmit(pet({ alive: false }));
    assert.equal(gh.issues().length, 1);
    assert.match(did.toasts.at(-1), /was submitted/);
  });

  it("withdraws a run that went deathless, and keeps it pending until it's sent", async () => {
    const deathless = pet({ leaderboardIneligible: "deathless", deathless: true });
    const off = makeBoard({ gh: fakeGitHub({ issue: 500 }) });
    await off.board.load();
    await off.board.withdraw(deathless);
    assert.equal(off.board.view(deathless).withdrawalPending, true);
    assert.equal(off.posted.at(-1).status, "error");

    const on = makeBoard({ store: off.store });
    await on.board.load();
    assert.equal(on.board.handle("retry_leaderboard_withdrawal", deathless), true);
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    const issue = on.gh.issues()[0].body;
    assert.match(issue.title, /^\[Leaderboard Delete\] Withdraw pet run — @Octo$/);
    assert.match(issue.body, /"withdraw": true/);
    assert.equal(on.board.view(deathless).withdrawalPending, false);
  });

  it("opens the leaderboard page", () => {
    const { board, did } = makeBoard();
    assert.equal(board.handle("open_leaderboard_url", null), true);
    assert.deepEqual(did.opened, [LEADERBOARD_PAGES_URL]);
    assert.equal(board.handle("feed", null), false);
  });

  it("ranks by stage, then age, counting fresh live entries but not this pet's own", () => {
    const now = 2_000_000_000_000;
    const scores = { scores: [{ ageDays: 40, stage: "adult" }, { ageDays: 5, stage: "child" }, { ageDays: 50, stage: "child" }] };
    const live = [
      { ageDays: 99, stage: "senior", updatedAt: now - 1000, spawnedAt: 1 },
      { ageDays: 99, stage: "senior", updatedAt: now - 8 * 86_400_000, spawnedAt: 2 },
      { ageDays: 99, stage: "senior", updatedAt: now - 1000, spawnedAt: 42 },
    ];
    assert.deepEqual(computeLiveRank(scores, live, 9, "child", 42, now), { rank: 4, total: 5 });
  });
});

describe("the phone save's leaderboard seal", () => {
  async function hatchedHost(store) {
    const host = new MobileHost({ store, post: () => {}, now: () => 1_000_000, newId: () => "d" });
    await host.start();
    await host.handleMessage({ command: "new_game", name: "Pip", petType: "codeling", leaderboardMode: true });
    host.stopTicker();
    return host;
  }
  const reopen = async (store) => {
    const h = new MobileHost({ store, post: () => {}, now: () => 1_000_000, newId: () => "d" });
    await h.start();
    h.stopTicker();
    return h;
  };

  it("seals every save, and a matching seal keeps the pet eligible", async () => {
    const store = memoryStore();
    await hatchedHost(store);
    const file = JSON.parse(store.map.get(SAVE_KEY));
    assert.match(file.seal, /^[0-9a-f]{64}$/);
    assert.equal((await reopen(store)).pet.leaderboardIneligible, "");
  });

  it("an edited save is marked tampered; an old save without a seal is only unverified", async () => {
    const store = memoryStore();
    await hatchedHost(store);
    const file = JSON.parse(store.map.get(SAVE_KEY));
    if (leaderboardKeyAvailable()) {
      store.map.set(SAVE_KEY, JSON.stringify({ ...file, pet: { ...file.pet, ageDays: 999, dayTimer: 999 } }));
      assert.equal((await reopen(store)).pet.leaderboardIneligible, "tampered");
    }
    const { seal, ...old } = file;
    store.map.set(SAVE_KEY, JSON.stringify(old));
    assert.equal((await reopen(store)).pet.leaderboardIneligible, "unverified");
  });

  it("routes the leaderboard commands and shows the leaderboard view", async () => {
    const seen = [];
    const store = memoryStore();
    const host = new MobileHost({
      store, post: (m) => seen.push(m), now: () => 1_000_000, newId: () => "d",
      leaderboard: {
        view: () => ({ keyAvailable: true, liveSubscribed: true, liveLastPushedAt: 5, liveRank: 3, liveTotalScores: 10,
          githubUsername: "Octo", authExpired: false, withdrawalPending: false }),
        handle: (command) => { seen.push({ handled: command }); return command.endsWith("leaderboard"); },
        withdraw: async () => {},
        offerSubmit: async () => {},
      },
    });
    await host.start();
    await host.handleMessage({ command: "new_game", name: "Pip", petType: "codeling", leaderboardMode: true });
    host.stopTicker();
    await host.handleMessage({ command: "sign_in_leaderboard" });
    assert.ok(seen.some((m) => m.handled === "sign_in_leaderboard"));
    const update = seen.filter((m) => m.type === "stateUpdate").at(-1);
    assert.equal(update.leaderboardGithubUsername, "Octo");
    assert.equal(update.liveRank, 3);
  });
});
