import { describe, it } from "node:test";
import * as assert from "node:assert/strict";
import { PhoneLinkPublisher } from "../../src/phoneLinkPublisher";
import { SYNC_PUBLISH_INTERVAL_MS, type FetchFn } from "../../src/phoneLink";

function setup(opts: { status?: number; token?: string | undefined } = {}) {
  const clock = { now: 1_000_000 };
  const timers: { fn: () => void; at: number }[] = [];
  const writes: { method: string; body: { files: Record<string, { content: string }> } }[] = [];
  let gistId: string | null = null;
  let authNotices = 0;
  const fetch: FetchFn = async (url, init) => {
    const method = init?.method ?? "GET";
    if (opts.status) { return { ok: false, status: opts.status, json: async () => ({}), text: async () => "" }; }
    if (method === "GET") { return { ok: true, status: 200, json: async () => [], text: async () => "" }; }
    writes.push({ method, body: JSON.parse(init!.body!) });
    return { ok: true, status: 200, json: async () => ({ id: "g1" }), text: async () => "" };
  };
  const pub = new PhoneLinkPublisher({
    host: "vscode",
    fetch,
    getToken: async () => ("token" in opts ? opts.token : "tok"),
    loadGistId: () => gistId,
    saveGistId: (id) => { gistId = id; },
    onAuthFailure: () => { authNotices++; },
    now: () => clock.now,
    setTimer: (fn, ms) => { const t = { fn, at: clock.now + ms }; timers.push(t); return t; },
    clearTimer: (t) => { timers.splice(timers.indexOf(t as never), 1); },
  });
  const runTimers = async () => { while (timers.length) { timers.shift()!.fn(); } await pub.flush(); };
  return { pub, clock, timers, writes, runTimers, gist: () => gistId, authNotices: () => authNotices };
}

const pet = (hunger: number) => ({ name: "Pip", hunger });
const sent = (w: { body: { files: Record<string, { content: string }> } }) =>
  JSON.parse(Object.values(w.body.files)[0].content);

describe("PhoneLinkPublisher", () => {
  it("writes the first save straight away and remembers the gist", async () => {
    const s = setup();
    s.pub.onSaved(pet(80), 1);
    await s.pub.flush();
    assert.equal(s.writes.length, 1);
    assert.equal(s.writes[0].method, "POST");
    assert.equal(s.gist(), "g1");
    assert.equal(sent(s.writes[0]).pet.hunger, 80);
  });

  it("throttles to one write per interval, sending the latest pet at the end", async () => {
    const s = setup();
    s.pub.onSaved(pet(80), 1);
    await s.pub.flush();
    s.clock.now += 10_000;
    s.pub.onSaved(pet(70), 2);
    s.pub.onSaved(pet(60), 3);
    assert.equal(s.timers.length, 1, "one trailing write");
    assert.equal(s.timers[0].at, 1_000_000 + SYNC_PUBLISH_INTERVAL_MS);
    await s.runTimers();
    assert.equal(s.writes.length, 2);
    assert.equal(s.writes[1].method, "PATCH", "later writes patch the known gist");
    assert.equal(sent(s.writes[1]).pet.hunger, 60);
    assert.equal(sent(s.writes[1]).savedAt, 3);
  });

  it("does nothing without a sign-in, and stop() drops unsent pets", async () => {
    const s = setup({ token: undefined });
    s.pub.onSaved(pet(80), 1);
    await s.pub.flush();
    assert.equal(s.writes.length, 0);
    assert.deepEqual(s.pub.lastResult, { ok: false, reason: "no_session" });

    const t = setup();
    t.pub.onSaved(pet(80), 1); await t.pub.flush();
    t.pub.onSaved(pet(70), 2);
    t.pub.stop();
    await t.pub.flush();
    assert.equal(t.writes.length, 1);
  });

  it("asks to sign in again once on a revoked token, and never throws", async () => {
    const s = setup({ status: 401 });
    s.pub.onSaved(pet(80), 1); await s.pub.flush();
    s.clock.now += SYNC_PUBLISH_INTERVAL_MS;
    s.pub.onSaved(pet(70), 2); await s.pub.flush();
    assert.equal(s.authNotices(), 1);
    assert.deepEqual(s.pub.lastResult, { ok: false, reason: "auth" });
  });

  it("leaves the pet object it was given untouched", async () => {
    const s = setup();
    const p = pet(80);
    const copy = JSON.stringify(p);
    s.pub.onSaved(p, 1); await s.pub.flush();
    assert.equal(JSON.stringify(p), copy);
  });
});
