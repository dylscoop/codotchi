import { describe, it } from "node:test";
import * as assert from "node:assert/strict";
import {
  buildSyncEntry, parseSyncEntry, publishSyncEntry, readSyncEntries, findSyncGist,
  requestDeviceCode, pollDeviceToken, SYNC_GIST_DESCRIPTION, SYNC_FILES, type FetchFn, type GistApi,
  decideSync, syncPlayedAt, isSameSyncPet, syncResultText,
  autoSyncDue, syncAutoText, syncAutoAskText, SYNC_PULL_INTERVAL_MS, SYNC_PULL_MIN_GAP_MS,
} from "../../src/phoneLink";
import { checkPhoneSync } from "../../src/phoneSync";

interface Call { url: string; method: string; body?: unknown }

/** A fake GitHub: a list of gists held in memory. */
function fakeGitHub(opts: { status?: number; gists?: { id: string; description: string; files: Record<string, string> }[] } = {}) {
  const gists = opts.gists ?? [];
  const calls: Call[] = [];
  const reply = (status: number, data: unknown) => ({ ok: status < 300, status, json: async () => data, text: async () => JSON.stringify(data) });
  const fetch: FetchFn = async (url, init) => {
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(init.body) : undefined;
    calls.push({ url, method, body });
    if (opts.status) { return reply(opts.status, {}); }
    const path = url.replace("https://api.github.com", "");
    if (method === "GET" && path.startsWith("/gists?")) {
      return reply(200, gists.map((g) => ({ id: g.id, description: g.description, files: {} })));
    }
    const m = path.match(/^\/gists\/(\w+)$/);
    if (m) {
      const g = gists.find((x) => x.id === m[1]);
      if (!g) { return reply(404, {}); }
      if (method === "PATCH") {
        for (const [name, f] of Object.entries(body.files as Record<string, { content: string }>)) { g.files[name] = f.content; }
        return reply(200, {});
      }
      return reply(200, { id: g.id, files: Object.fromEntries(Object.entries(g.files).map(([n, c]) => [n, { content: c }])) });
    }
    if (method === "POST" && path === "/gists") {
      const g = { id: `g${gists.length + 1}`, description: body.description, files: {} as Record<string, string> };
      for (const [name, f] of Object.entries(body.files as Record<string, { content: string }>)) { g.files[name] = f.content; }
      gists.push(g);
      return reply(201, { id: g.id });
    }
    return reply(500, {});
  };
  return { fetch, calls, gists };
}

const api = (fetch: FetchFn): GistApi => ({ fetch, token: "t", userAgent: "test" });
const pet = { name: "Pip", hunger: 80 };

describe("sync entries", () => {
  it("round-trip, and reject anything else", () => {
    const e = buildSyncEntry("vscode", pet, 123);
    assert.deepEqual(parseSyncEntry(JSON.stringify(e)), e);
    assert.equal(parseSyncEntry("not json"), null);
    assert.equal(parseSyncEntry(JSON.stringify({ ...e, schema: 2 })), null);
    assert.equal(parseSyncEntry(JSON.stringify({ ...e, host: "emacs" })), null);
    assert.equal(parseSyncEntry(JSON.stringify({ ...e, pet: null })), null);
    assert.equal(parseSyncEntry(null), null);
  });
});

describe("publishSyncEntry", () => {
  it("creates one secret gist, then only patches its own file", async () => {
    const gh = fakeGitHub();
    const first = await publishSyncEntry(api(gh.fetch), buildSyncEntry("vscode", pet, 1), null);
    assert.deepEqual(first, { ok: true, gistId: "g1" });
    const post = gh.calls.find((c) => c.method === "POST")!;
    assert.equal((post.body as { public: boolean }).public, false);
    assert.equal((post.body as { description: string }).description, SYNC_GIST_DESCRIPTION);

    // PyCharm finds the same gist and adds its file, leaving VS Code's alone.
    const second = await publishSyncEntry(api(gh.fetch), buildSyncEntry("pycharm", pet, 2), null);
    assert.deepEqual(second, { ok: true, gistId: "g1" });
    assert.equal(gh.gists.length, 1);
    assert.deepEqual(Object.keys(gh.gists[0].files).sort(), [SYNC_FILES.pycharm, SYNC_FILES.vscode]);
    const patch = gh.calls.filter((c) => c.method === "PATCH").at(-1)!;
    assert.deepEqual(Object.keys((patch.body as { files: object }).files), [SYNC_FILES.pycharm]);
  });

  it("starts again if the known gist was deleted", async () => {
    const gh = fakeGitHub();
    const r = await publishSyncEntry(api(gh.fetch), buildSyncEntry("vscode", pet, 1), "gone");
    assert.deepEqual(r, { ok: true, gistId: "g1" });
  });

  it("reports a revoked token as auth", async () => {
    const r = await publishSyncEntry(api(fakeGitHub({ status: 401 }).fetch), buildSyncEntry("vscode", pet, 1), "g1");
    assert.deepEqual(r, { ok: false, reason: "auth", status: 401 });
  });
});

describe("readSyncEntries", () => {
  it("reads every IDE's entry and skips broken files", async () => {
    const gh = fakeGitHub({ gists: [
      { id: "other", description: "my notes", files: {} },
      { id: "sync", description: SYNC_GIST_DESCRIPTION, files: {
        [SYNC_FILES.vscode]: JSON.stringify(buildSyncEntry("vscode", pet, 5)),
        [SYNC_FILES.pycharm]: "{broken",
      } },
    ] });
    const r = await readSyncEntries(api(gh.fetch), null);
    assert.ok(r.ok);
    assert.equal(r.gistId, "sync");
    assert.equal(r.entries.length, 1);
    assert.equal(r.entries[0].savedAt, 5);
    assert.ok(gh.calls.every((c) => c.method === "GET"), "reading never writes");
  });

  it("skips the HTTP cache, so a pet that was just sent shows up", async () => {
    const gh = fakeGitHub({ gists: [{ id: "sync", description: SYNC_GIST_DESCRIPTION, files: {} }] });
    const seen: unknown[] = [];
    const spy: FetchFn = (url, init) => { seen.push(init?.cache); return gh.fetch(url, init); };
    await readSyncEntries(api(spy), "sync");
    assert.ok(seen.length > 0);
    assert.ok(seen.every((c) => c === "no-store"), "GitHub answers gist reads with max-age=60");
  });

  it("says when no IDE has linked yet", async () => {
    const r = await readSyncEntries(api(fakeGitHub().fetch), null);
    assert.deepEqual(r, { ok: true, gistId: null, entries: [] });
    assert.deepEqual(await findSyncGist(api(fakeGitHub().fetch)), { ok: true, gistId: null });
  });

  it("reports a network failure", async () => {
    const r = await readSyncEntries(api(async () => { throw new Error("offline"); }), "x");
    assert.deepEqual(r, { ok: false, reason: "network" });
  });
});

describe("Sync: the copy played with last wins", () => {
  const pet = { name: "Pip", spriteType: "cat", spawnedAt: 1000, leaderboardIneligible: "deathless" };
  const local = { pet, savedAt: 5_000, playedAt: 4_000 };
  const phone = (playedAt?: number, other: Record<string, unknown> = {}) =>
    buildSyncEntry("phone", { ...pet, ...other }, 9_000, playedAt);

  it("carries playedAt in the entry, and falls back to savedAt", () => {
    const e = parseSyncEntry(JSON.stringify(phone(7_000)));
    assert.equal(e?.playedAt, 7_000);
    assert.equal(syncPlayedAt(e!), 7_000);
    const old = parseSyncEntry(JSON.stringify(buildSyncEntry("phone", pet, 9_000)));
    assert.equal(old?.playedAt, undefined);
    assert.equal(syncPlayedAt(old!), 9_000);
    assert.equal("playedAt" in buildSyncEntry("vscode", pet, 1, Number.NaN), false);
  });

  it("takes the newer copy, sends the older, whatever kind of pet it is", () => {
    assert.equal(decideSync(local, null), "none");
    assert.equal(decideSync(local, phone(6_000)), "take");
    assert.equal(decideSync(local, phone(3_000)), "send");
    assert.equal(decideSync(local, phone(4_000)), "send", "a tie keeps this copy");
    assert.equal(decideSync(local, phone(6_000, { spawnedAt: 2000 })), "different");
    assert.equal(decideSync(local, phone(6_000, { spriteType: "dog" })), "different");
    assert.equal(decideSync({ pet: null, savedAt: 0 }, phone(6_000)), "different");
  });

  it("knows the same pet", () => {
    assert.equal(isSameSyncPet(pet, { ...pet, hunger: 3 }), true);
    assert.equal(isSameSyncPet({ ...pet, spawnedAt: 0 }, { ...pet, spawnedAt: 0 }), false, "no birth time, no match");
  });

  it("words each outcome", () => {
    assert.match(syncResultText("take", "Pip", "the phone", "ide"), /Pip is up to date with the phone/);
    assert.match(syncResultText("send", "Pip", "VS Code", "phone"), /Press Sync in VS Code/);
    assert.match(syncResultText("none", "Pip", "the phone", "ide"), /^The phone hasn't shared a pet yet/);
    assert.match(syncResultText("different", "Pip", "the phone", "ide"), /bring Pip over first/);
  });

  it("auto-sync: due at once, then after its gap", () => {
    assert.equal(autoSyncDue(1_000, 0, SYNC_PULL_INTERVAL_MS), true, "the first run is always due");
    assert.equal(autoSyncDue(10_000, 1_000, SYNC_PULL_MIN_GAP_MS), false, "a focus 9 s later is skipped");
    assert.equal(autoSyncDue(16_000, 1_000, SYNC_PULL_MIN_GAP_MS), true);
    assert.equal(autoSyncDue(1_000 + SYNC_PULL_INTERVAL_MS - 1, 1_000, SYNC_PULL_INTERVAL_MS), false);
    assert.equal(autoSyncDue(1_000 + SYNC_PULL_INTERVAL_MS, 1_000, SYNC_PULL_INTERVAL_MS), true);
  });

  it("words the auto-sync take and its first-time question", () => {
    assert.equal(syncAutoText("Stugotchi", "the phone"), "Stugotchi was updated from the phone.");
    assert.equal(syncAutoAskText("Pip", "the phone"), "The phone has a newer Pip. Use that copy here? A backup of this one is kept.");
  });

  it("checkPhoneSync reads the phone's file only", async () => {
    const gh = fakeGitHub({ gists: [{ id: "g1", description: SYNC_GIST_DESCRIPTION, files: {
      [SYNC_FILES.phone]: JSON.stringify(phone(6_000)),
      [SYNC_FILES.vscode]: JSON.stringify(buildSyncEntry("vscode", pet, 1, 99_999)),
    } }] });
    let saved: string | null = null;
    const r = await checkPhoneSync({ fetch: gh.fetch, getToken: async () => "t", loadGistId: () => null, saveGistId: (id) => { saved = id; } }, local);
    assert.deepEqual(r.ok && r.decision, "take");
    assert.equal(saved, "g1");
    assert.ok(gh.calls.every((c) => c.method === "GET"), "a sync check never writes");
    const none = await checkPhoneSync({ fetch: gh.fetch, getToken: async () => undefined, loadGistId: () => "g1", saveGistId: () => undefined }, local);
    assert.deepEqual(none, { ok: false, reason: "no_session" });
  });
});

describe("device flow", () => {
  const json = (status: number, data: unknown) => async () => ({ ok: status < 300, status, json: async () => data, text: async () => "" });

  it("asks for a code with the gist scope only", async () => {
    let body = "";
    const r = await requestDeviceCode(async (_u, init) => {
      body = init?.body ?? "";
      return { ok: true, status: 200, json: async () => ({ device_code: "d", user_code: "ABCD-1234", verification_uri: "https://github.com/login/device", interval: 5, expires_in: 900 }), text: async () => "" };
    });
    assert.ok(r.ok);
    assert.equal(r.code.userCode, "ABCD-1234");
    assert.match(body, /scope=gist$/);
  });

  it("maps poll replies", async () => {
    assert.deepEqual(await pollDeviceToken(json(200, { access_token: "tok" }), "d"), { status: "token", token: "tok" });
    assert.deepEqual(await pollDeviceToken(json(200, { error: "authorization_pending" }), "d"), { status: "pending" });
    assert.deepEqual(await pollDeviceToken(json(200, { error: "slow_down", interval: 10 }), "d"), { status: "slow_down", interval: 10 });
    assert.deepEqual(await pollDeviceToken(json(200, { error: "access_denied" }), "d"), { status: "failed", error: "access_denied" });
  });
});
