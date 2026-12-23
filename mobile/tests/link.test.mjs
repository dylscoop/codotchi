// "IDE pets": sign-in, reading the sync gist and view-only safety (step 4a);
// "Bring to phone" and the phone's own gist file (step 4b).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  PhoneLink, PhonePublisher, MobileHost, LINK_KEY, parseLinkStore, idePetViews, timeAgo,
  SAVE_KEY, BACKUP_INDEX_KEY, MAX_BACKUPS, runPhoneSync,
} from "../build/mobileHost.mjs";

const DESC = "Codotchi pet sync (written by the Codotchi IDE plugins; safe to delete)";

function memoryStore(init = {}) {
  const map = new Map(Object.entries(init));
  return { map, get: async (k) => map.get(k) ?? null, set: async (k, v) => { map.set(k, v); } };
}

const parseBody = (b) => { try { return b === undefined ? undefined : JSON.parse(b); } catch { return b; } };
const reply = (status, data) => ({ ok: status < 300, status, json: async () => data, text: async () => JSON.stringify(data) });

/** Fake GitHub: device flow + a gists API. Records every call. */
function fakeGitHub({ gists = [], polls = ["authorization_pending", "token"], status } = {}) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    const method = init.method ?? "GET";
    calls.push({ url, method, body: parseBody(init.body) });
    if (url === "https://github.com/login/device/code") {
      return reply(200, { device_code: "dev", user_code: "ABCD-1234", verification_uri: "https://github.com/login/device", interval: 5, expires_in: 900 });
    }
    if (url === "https://github.com/login/oauth/access_token") {
      const next = polls.shift();
      return reply(200, next === "token" ? { access_token: "tok" } : { error: next });
    }
    if (status) { return reply(status, {}); }
    const path = url.replace("https://api.github.com", "");
    if (method === "POST" && path === "/gists") { return reply(201, { id: "new" }); }
    if (path.startsWith("/gists?")) { return reply(200, gists.map((g) => ({ id: g.id, description: g.description }))); }
    const g = gists.find((x) => path === `/gists/${x.id}`);
    if (!g) { return reply(404, {}); }
    if (method === "PATCH") { return reply(200, { id: g.id }); }
    return reply(200, { id: g.id, files: Object.fromEntries(Object.entries(g.files).map(([n, c]) => [n, { content: c }])) });
  };
  return { fetch, calls };
}

const NOW = 2_000_000_000_000;
const idePet = { name: "Byte", stage: "adult", ageDays: 12, alive: true, hunger: 90, happiness: 80, energy: 70, health: 100, petType: "codeling" };
const entry = (host, savedAt, pet = idePet) => JSON.stringify({ schema: 1, host, savedAt, pet });

describe("PhoneLink", () => {
  it("signs in with the device flow and keeps the token apart from the pet save", async () => {
    const store = memoryStore({ [SAVE_KEY]: "phone pet" });
    const gh = fakeGitHub();
    const waits = [];
    const link = new PhoneLink({ fetch: gh.fetch, store, now: () => NOW, sleep: async (ms) => { waits.push(ms); } });
    assert.equal(await link.isSignedIn(), false);
    assert.deepEqual(await link.loadPets(), { kind: "signed_out" });

    let shown = null;
    const r = await link.signIn((code) => { shown = code.userCode; });
    assert.deepEqual(r, { ok: true });
    assert.equal(shown, "ABCD-1234");
    assert.deepEqual(waits, [5_000, 5_000]);
    assert.deepEqual(parseLinkStore(store.map.get(LINK_KEY)), { token: "tok", gistId: null, linkedHost: null });
    assert.equal(store.map.get(SAVE_KEY), "phone pet", "the phone pet is untouched");

    await link.signOut();
    assert.equal(await link.isSignedIn(), false);
  });

  it("asks for the leaderboard's scopes too, and signing in again keeps the linked IDE pet", async () => {
    const store = memoryStore({ [LINK_KEY]: JSON.stringify({ token: "old", gistId: "g1", linkedHost: "pycharm" }) });
    const gh = fakeGitHub();
    let signedIn = 0;
    const link = new PhoneLink({ fetch: gh.fetch, store, now: () => NOW, sleep: async () => {}, onSignedIn: () => { signedIn++; } });
    assert.deepEqual(await link.signIn(() => {}), { ok: true });
    const ask = gh.calls.find((c) => c.url === "https://github.com/login/device/code");
    assert.match(ask.body, /scope=gist%20read%3Auser%20public_repo/);
    assert.deepEqual(parseLinkStore(store.map.get(LINK_KEY)), { token: "tok", gistId: null, linkedHost: "pycharm" });
    assert.equal(signedIn, 1);
  });

  it("reports a cancelled sign-in", async () => {
    const link = new PhoneLink({ fetch: fakeGitHub({ polls: ["access_denied"] }).fetch, store: memoryStore(), now: () => NOW, sleep: async () => {} });
    const r = await link.signIn(() => {});
    assert.equal(r.ok, false);
    assert.match(r.message, /cancelled/);
  });

  it("says when no IDE has linked yet", async () => {
    const store = memoryStore({ [LINK_KEY]: JSON.stringify({ token: "tok", gistId: null }) });
    const link = new PhoneLink({ fetch: fakeGitHub().fetch, store, now: () => NOW });
    assert.deepEqual(await link.loadPets(), { kind: "no_gist" });
  });

  it("shows both IDE pets as last saved, and only ever reads", async () => {
    const store = memoryStore({ [LINK_KEY]: JSON.stringify({ token: "tok", gistId: null }), [SAVE_KEY]: "phone pet" });
    const gh = fakeGitHub({ gists: [{ id: "s", description: DESC, files: {
      "codotchi-vscode.json": entry("vscode", NOW - 60_000),
      "codotchi-pycharm.json": entry("pycharm", NOW - 3 * 3_600_000, { ...idePet, name: "Kot" }),
    } }] });
    const link = new PhoneLink({ fetch: gh.fetch, store, now: () => NOW });
    const r = await link.loadPets();
    assert.equal(r.kind, "pets");
    assert.deepEqual(r.pets.map((p) => [p.hostName, p.name]), [["VS Code", "Byte"], ["PyCharm", "Kot"]]);
    assert.equal(r.pets[1].hunger, 90, "as PyCharm saved it");
    assert.equal(r.pets[1].savedAt, NOW - 3 * 3_600_000);
    assert.equal(parseLinkStore(store.map.get(LINK_KEY)).gistId, "s", "the gist is remembered");
    assert.ok(gh.calls.every((c) => c.method === "GET"), "view-only: no writes to GitHub");
    assert.equal(store.map.get(SAVE_KEY), "phone pet");
  });

  it("signs out on a revoked token", async () => {
    const store = memoryStore({ [LINK_KEY]: JSON.stringify({ token: "old", gistId: "s" }) });
    const link = new PhoneLink({ fetch: fakeGitHub({ status: 401 }).fetch, store, now: () => NOW });
    const r = await link.loadPets();
    assert.equal(r.kind, "error");
    assert.equal(r.signedOut, true);
    assert.equal(await link.isSignedIn(), false);
  });
});

describe("IDE pet views", () => {
  it("rounds stats and formats times", () => {
    const views = idePetViews([{ host: "vscode", savedAt: NOW, pet: { ...idePet, hunger: 89.6 } }]);
    assert.equal(views[0].hunger, 90);
    assert.equal(timeAgo(NOW - 30_000, NOW), "just now");
    assert.equal(timeAgo(NOW - 5 * 60_000, NOW), "5 min ago");
    assert.equal(timeAgo(NOW - 3 * 3_600_000, NOW), "3 h ago");
    assert.equal(timeAgo(NOW - 72 * 3_600_000, NOW), "3 days ago");
  });
});

describe("the phone's own gist file (step 4b)", () => {
  const signedIn = (gistId = null) => memoryStore({ [LINK_KEY]: JSON.stringify({ token: "tok", gistId }) });
  const PHONE_PET = { name: "Pocket", alive: true };

  it("never lists the phone's own file as an IDE pet", async () => {
    const gh = fakeGitHub({ gists: [{ id: "s", description: DESC, files: {
      "codotchi-vscode.json": entry("vscode", NOW),
      "codotchi-phone.json": entry("phone", NOW, PHONE_PET),
    } }] });
    const r = await new PhoneLink({ fetch: gh.fetch, store: signedIn(), now: () => NOW }).loadPets();
    assert.deepEqual(r.pets.map((p) => p.name), ["Byte"]);
    const onlyPhone = fakeGitHub({ gists: [{ id: "s", description: DESC, files: { "codotchi-phone.json": entry("phone", NOW, PHONE_PET) } }] });
    assert.deepEqual(await new PhoneLink({ fetch: onlyPhone.fetch, store: signedIn(), now: () => NOW }).loadPets(), { kind: "no_gist" });
  });

  it("writes only codotchi-phone.json, and nothing when signed out", async () => {
    const gh = fakeGitHub({ gists: [{ id: "s", description: DESC, files: { "codotchi-vscode.json": entry("vscode", NOW) } }] });
    assert.equal(await new PhoneLink({ fetch: gh.fetch, store: memoryStore() }).publishPhonePet(PHONE_PET, NOW), "signed_out");
    assert.equal(gh.calls.length, 0);

    const store = signedIn();
    assert.equal(await new PhoneLink({ fetch: gh.fetch, store }).publishPhonePet(PHONE_PET, NOW), "published");
    const writes = gh.calls.filter((c) => c.method !== "GET");
    assert.equal(writes.length, 1);
    assert.equal(writes[0].method, "PATCH");
    assert.deepEqual(Object.keys(writes[0].body.files), ["codotchi-phone.json"], "never an IDE file");
    assert.deepEqual(JSON.parse(writes[0].body.files["codotchi-phone.json"].content), { schema: 1, host: "phone", savedAt: NOW, pet: PHONE_PET });
    assert.equal(parseLinkStore(store.map.get(LINK_KEY)).gistId, "s");
  });

  it("creates a secret gist when there's none, and signs out on a revoked token", async () => {
    const gh = fakeGitHub();
    const store = signedIn();
    assert.equal(await new PhoneLink({ fetch: gh.fetch, store }).publishPhonePet(PHONE_PET, NOW), "published");
    const post = gh.calls.find((c) => c.method === "POST");
    assert.equal(post.body.public, false);
    assert.equal(post.body.description, DESC);
    assert.equal(parseLinkStore(store.map.get(LINK_KEY)).gistId, "new");

    const revoked = signedIn("s");
    assert.equal(await new PhoneLink({ fetch: fakeGitHub({ status: 401 }).fetch, store: revoked }).publishPhonePet(PHONE_PET, NOW), "signed_out");
    assert.equal(parseLinkStore(revoked.map.get(LINK_KEY)), null);
  });

  it("PhonePublisher sends at most every 2 minutes, the last change last, and at once on flush", async () => {
    let now = 0;
    const sent = [];
    const timers = [];
    const pub = new PhonePublisher({
      publish: async (pet, savedAt) => { sent.push([pet.n, savedAt]); },
      now: () => now,
      setTimer: (fn, ms) => { const t = { fn, at: now + ms }; timers.push(t); return t; },
      clearTimer: (t) => { timers.splice(timers.indexOf(t), 1); },
    });
    pub.saved({ n: 1 }, 1);
    await pub.flush();
    assert.deepEqual(sent, [[1, 1]], "the first save goes at once");
    now = 30_000; pub.saved({ n: 2 }, now);
    now = 60_000; pub.saved({ n: 3 }, now);
    pub.saved(null, now);
    assert.equal(sent.length, 1, "throttled");
    assert.equal(timers.length, 1);
    assert.equal(timers[0].at, 120_000);
    now = 120_000; timers.shift().fn();
    await pub.flush();
    assert.deepEqual(sent.at(-1), [3, 60_000], "only the latest pending pet");
    now = 130_000; pub.saved({ n: 4 }, now);
    await pub.flush();
    assert.deepEqual(sent.at(-1), [4, 130_000], "flush (app closing) skips the wait");
    assert.equal(timers.length, 0);
  });
});

describe("Bring to phone (MobileHost.adoptPet)", () => {
  async function hostWithPet(name, now) {
    const store = memoryStore();
    const host = new MobileHost({ store, post: () => {}, now: () => now.t, newId: () => "w" });
    await host.start();
    await host.handleMessage({ command: "new_game", name });
    return { store, host };
  }
  async function idePetJson(name) {
    const { store } = await hostWithPet(name, { t: NOW - 3_600_000 });
    return JSON.parse(store.map.get(SAVE_KEY)).pet;
  }

  it("logs where a synced copy came from", async () => {
    const ide = await idePetJson("Byte");
    const { host } = await hostWithPet("Pocket", { t: NOW });
    assert.equal(await host.adoptPet(ide, NOW - 60_000, NOW - 60_000, "pycharm"), true);
    assert.ok(host.pet.events.includes("synced_from_pycharm"), host.pet.events.join(","));
  });

  it("backs up the phone save, then makes a copy that keeps its leaderboard status, caught up from the IDE save", async () => {
    const ide = { ...(await idePetJson("Byte")), stage: "baby", hunger: 90, leaderboardIneligible: "" };
    const ideCopy = JSON.stringify(ide);
    const now = { t: NOW };
    const { store, host } = await hostWithPet("Pocket", now);
    const before = store.map.get(SAVE_KEY);

    assert.equal(await host.adoptPet(ide, NOW - 3 * 3_600_000), true);
    assert.equal(host.pet.name, "Byte");
    assert.equal(host.pet.leaderboardIneligible, "", "a leaderboard pet stays on the leaderboard track");
    assert.ok(host.pet.hunger < 90 && host.pet.hunger >= 20, "the phone offline rule from the IDE's save time");
    assert.equal(JSON.stringify(ide), ideCopy, "the IDE pet object is untouched");
    assert.ok(!host.pet.events.some((e) => e.startsWith("synced_from_")), "no sync line without a host");

    const keys = JSON.parse(store.map.get(BACKUP_INDEX_KEY));
    assert.equal(keys.length, 1);
    assert.equal(JSON.parse(store.map.get(keys[0])).pet.name, "Pocket");
    assert.equal(JSON.parse(store.map.get(keys[0])).schema, JSON.parse(before).schema);
    assert.equal(JSON.parse(store.map.get(SAVE_KEY)).pet.name, "Byte", "saved");
  });

  it("keeps only the newest backups and refuses a dead pet", async () => {
    const ide = await idePetJson("Byte");
    const now = { t: NOW };
    const { store, host } = await hostWithPet("Pocket", now);
    for (let i = 0; i < MAX_BACKUPS + 2; i++) { now.t += 1_000; await host.adoptPet(ide, now.t); }
    const keys = await host.backupKeys();
    assert.equal(keys.length, MAX_BACKUPS);
    assert.equal(store.map.get("codotchi.save.backup." + (NOW + 1_000)), "", "the oldest is emptied");
    assert.equal(await host.adoptPet({ ...ide, alive: false }, now.t), false);
    assert.equal(await host.adoptPet("nonsense", now.t), false);
    assert.equal((await host.backupKeys()).length, MAX_BACKUPS, "no backup for a refused copy");
  });
});

describe("Sync with the linked IDE pet (step 3)", () => {
  const pet = { ...idePet, spriteType: "cat", spawnedAt: 1000, leaderboardIneligible: "deathless" };
  const gist = (files) => ({ id: "g1", description: DESC, files });
  const ideEntry = (playedAt, other = {}) => JSON.stringify({ schema: 1, host: "vscode", savedAt: NOW - 60_000, pet: { ...pet, ...other }, playedAt });
  /** A linked, signed-in phone; records what the sync did. */
  async function setup(files, { local = { pet, savedAt: NOW, playedAt: NOW - 30_000 }, confirm = true, linked = "vscode", auto = false } = {}) {
    const store = memoryStore({ [LINK_KEY]: JSON.stringify({ token: "tok", gistId: "g1", linkedHost: linked }) });
    const gh = fakeGitHub({ gists: [gist(files)] });
    const link = new PhoneLink({ fetch: gh.fetch, store, now: () => NOW });
    const did = { adopted: null, sent: 0, asked: 0 };
    const result = await runPhoneSync({
      link,
      local: () => local,
      phonePetName: () => "Byte",
      adopt: async (p, savedAt, playedAt, from) => { did.adopted = { p, savedAt, playedAt, from }; return true; },
      sendNow: async () => { did.sent++; },
      confirmReplace: async () => { did.asked++; return confirm; },
    }, auto);
    return { result, did, gh };
  }

  it("takes the IDE's copy when it was played with later", async () => {
    const { result, did, gh } = await setup({ "codotchi-vscode.json": ideEntry(NOW - 10_000) });
    assert.equal(result.kind, "done");
    assert.equal(result.changed, true);
    assert.equal(did.adopted.playedAt, NOW - 10_000, "the copy keeps the IDE's played-at");
    assert.equal(did.adopted.from, "vscode", "the log says where it came from");
    assert.equal(did.sent, 0);
    assert.ok(gh.calls.every((c) => c.method === "GET"), "the IDE's file is never written");
  });

  it("sends the phone's copy when it's newer, and says to sync in the IDE", async () => {
    const { result, did } = await setup({ "codotchi-vscode.json": ideEntry(NOW - 90_000) });
    assert.equal(did.adopted, null);
    assert.equal(did.sent, 1);
    assert.match(result.message, /Press Sync in VS Code/);
  });

  it("sends a newer phone copy for a leaderboard IDE pet too", async () => {
    const { result, did } = await setup({ "codotchi-vscode.json": ideEntry(NOW - 90_000, { leaderboardIneligible: null }) });
    assert.equal(did.sent, 1);
    assert.match(result.message, /Press Sync in VS Code/);
  });

  it("asks before bringing over a different pet", async () => {
    const other = { "codotchi-vscode.json": ideEntry(NOW - 90_000, { spawnedAt: 2000 }) };
    const no = await setup(other, { confirm: false });
    assert.equal(no.did.asked, 1);
    assert.equal(no.did.adopted, null);
    const yes = await setup(other);
    assert.equal(yes.did.adopted.p.spawnedAt, 2000);
  });

  it("needs a linked IDE pet, and says when that IDE hasn't shared one", async () => {
    assert.equal((await setup({}, { linked: null })).result.kind, "not_linked");
    const none = await setup({ "codotchi-pycharm.json": ideEntry(NOW) });
    assert.match(none.result.message, /VS Code hasn't shared its pet yet/);
    assert.equal(none.did.sent, 0);
  });

  it("remembers the linked IDE pet across gist id updates", async () => {
    const store = memoryStore({ [LINK_KEY]: JSON.stringify({ token: "tok", gistId: null, linkedHost: null }) });
    const gh = fakeGitHub({ gists: [gist({ "codotchi-vscode.json": ideEntry(NOW) })] });
    const link = new PhoneLink({ fetch: gh.fetch, store, now: () => NOW });
    await link.setLinkedHost("pycharm");
    await link.loadPets();
    assert.deepEqual(parseLinkStore(store.map.get(LINK_KEY)), { token: "tok", gistId: "g1", linkedHost: "pycharm" });
    assert.equal(await link.linkedHost(), "pycharm");
  });

  it("auto-sync takes a newer IDE copy and says so", async () => {
    const { result, did } = await setup({ "codotchi-vscode.json": ideEntry(NOW - 10_000) }, { auto: true });
    assert.equal(result.changed, true);
    assert.equal(did.adopted.playedAt, NOW - 10_000);
    assert.equal(result.message, "Byte was updated from VS Code.");
  });

  it("auto-sync is quiet otherwise: never asks, never sends", async () => {
    const newer = await setup({ "codotchi-vscode.json": ideEntry(NOW - 90_000) }, { auto: true });
    assert.deepEqual([newer.result.changed, newer.result.message, newer.did.sent], [false, "", 0]);
    const other = await setup({ "codotchi-vscode.json": ideEntry(NOW - 10_000, { spawnedAt: 2000 }) }, { auto: true });
    assert.equal(other.did.asked, 0, "a different pet is never brought over by itself");
    assert.equal(other.did.adopted, null);
    const none = await setup({}, { auto: true });
    assert.equal(none.result.message, "");
    const board = await setup({ "codotchi-vscode.json": ideEntry(NOW - 90_000, { leaderboardIneligible: null }) }, { auto: true });
    assert.deepEqual([board.result.message, board.did.sent], ["", 0]);
  });

  it("records when the phone pet was played with, and keeps the IDE's on a copy", async () => {
    const now = { t: NOW };
    const store = memoryStore();
    const host = new MobileHost({ store, post: () => undefined, now: () => now.t, newId: () => "w" });
    await host.start();
    await host.handleMessage({ command: "new_game", petType: "codeling", name: "Pip" });
    now.t += 5_000;
    await host.handleMessage({ command: "feed", foodType: "meal" });
    assert.equal(host.lastPlayedAt, now.t);
    assert.equal(JSON.parse(store.map.get(SAVE_KEY)).playedAt, now.t, "saved with the pet");
    await host.adoptPet({ ...pet, alive: true }, NOW - 60_000, NOW - 50_000);
    assert.equal(host.lastPlayedAt, NOW - 50_000);
  });
});
