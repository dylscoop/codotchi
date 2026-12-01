// "IDE pets" (link step 4a): sign-in, reading the sync gist, and view-only safety.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PhoneLink, LINK_KEY, parseLinkStore, idePetViews, timeAgo, SAVE_KEY } from "../build/mobileHost.mjs";

const DESC = "Codotchi pet sync (written by the Codotchi IDE plugins; safe to delete)";

function memoryStore(init = {}) {
  const map = new Map(Object.entries(init));
  return { map, get: async (k) => map.get(k) ?? null, set: async (k, v) => { map.set(k, v); } };
}

const reply = (status, data) => ({ ok: status < 300, status, json: async () => data, text: async () => JSON.stringify(data) });

/** Fake GitHub: device flow + a gists API. Records every call. */
function fakeGitHub({ gists = [], polls = ["authorization_pending", "token"], status } = {}) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    const method = init.method ?? "GET";
    calls.push({ url, method });
    if (url === "https://github.com/login/device/code") {
      return reply(200, { device_code: "dev", user_code: "ABCD-1234", verification_uri: "https://github.com/login/device", interval: 5, expires_in: 900 });
    }
    if (url === "https://github.com/login/oauth/access_token") {
      const next = polls.shift();
      return reply(200, next === "token" ? { access_token: "tok" } : { error: next });
    }
    if (status) { return reply(status, {}); }
    const path = url.replace("https://api.github.com", "");
    if (path.startsWith("/gists?")) { return reply(200, gists.map((g) => ({ id: g.id, description: g.description }))); }
    const g = gists.find((x) => path === `/gists/${x.id}`);
    if (!g) { return reply(404, {}); }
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
    assert.deepEqual(parseLinkStore(store.map.get(LINK_KEY)), { token: "tok", gistId: null });
    assert.equal(store.map.get(SAVE_KEY), "phone pet", "the phone pet is untouched");

    await link.signOut();
    assert.equal(await link.isSignedIn(), false);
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
