import { describe, it } from "node:test";
import * as assert from "node:assert/strict";
import {
  buildSyncEntry, parseSyncEntry, publishSyncEntry, readSyncEntries, findSyncGist,
  requestDeviceCode, pollDeviceToken, SYNC_GIST_DESCRIPTION, SYNC_FILES, type FetchFn, type GistApi,
} from "../../src/phoneLink";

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
