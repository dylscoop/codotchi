/**
 * usageBackfill.test.ts
 *
 * Unit tests for src/usageBackfill.ts — the pure helper that sums cost and
 * token usage from raw OpenCode message arrays.
 *
 * Run with:
 *   npm run test:node
 *   (from opencode-codotchi/)
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { sumCompletedAssistantUsage, buildDailyUsageQueries, queryDailyUsageFromDb, defaultOpencodeDbPath, type RawMessageEntry } from "../../src/usageBackfill";

/** Minimal bun-style expect() over node:assert, so the existing assertions run under node:test. */
function expect(actual: number) {
  return {
    toBe: (expected: number) => assert.equal(actual, expected),
    toBeCloseTo: (expected: number, digits = 2) =>
      assert.ok(Math.abs(actual - expected) < Math.pow(10, -digits) / 2, `expected ${actual} to be close to ${expected}`),
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeAssistant(overrides: {
  cost?: number;
  tokens?: { input?: number; output?: number; reasoning?: number; cache?: { read?: number; write?: number } };
  completed?: number;
}): RawMessageEntry {
  return {
    info: {
      role: "assistant",
      cost: overrides.cost ?? 0,
      tokens: {
        input:     overrides.tokens?.input     ?? 0,
        output:    overrides.tokens?.output    ?? 0,
        reasoning: overrides.tokens?.reasoning ?? 0,
        cache: {
          read:  overrides.tokens?.cache?.read  ?? 0,
          write: overrides.tokens?.cache?.write ?? 0,
        },
      },
      time: { completed: overrides.completed ?? Date.now() },
    },
  };
}

function makeUser(): RawMessageEntry {
  return {
    info: {
      role: "user",
      time: { created: Date.now() } as RawMessageEntry["info"]["time"],
    },
  };
}

function makeIncomplete(): RawMessageEntry {
  // assistant message with no time.completed (in-progress / partial stream)
  return {
    info: {
      role: "assistant",
      cost: 5.00,
      tokens: { input: 1000, output: 500 },
      time: { completed: undefined },
    },
  };
}

// ---------------------------------------------------------------------------
// Suite 1 — Empty / trivial inputs
// ---------------------------------------------------------------------------

describe("sumCompletedAssistantUsage — empty / trivial", () => {
  it("returns zeros for an empty array", () => {
    const result = sumCompletedAssistantUsage([]);
    expect(result.costUSD).toBe(0);
    expect(result.tokens).toBe(0);
  });

  it("returns zeros when only user messages are present", () => {
    const result = sumCompletedAssistantUsage([makeUser(), makeUser()]);
    expect(result.costUSD).toBe(0);
    expect(result.tokens).toBe(0);
  });

  it("returns zeros when only incomplete assistant messages are present", () => {
    const result = sumCompletedAssistantUsage([makeIncomplete()]);
    expect(result.costUSD).toBe(0);
    expect(result.tokens).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Suite 2 — Cost accumulation
// ---------------------------------------------------------------------------

describe("sumCompletedAssistantUsage — cost accumulation", () => {
  it("counts cost from a single completed assistant message", () => {
    const result = sumCompletedAssistantUsage([makeAssistant({ cost: 1.23 })]);
    expect(result.costUSD).toBeCloseTo(1.23, 6);
  });

  it("sums cost across multiple completed assistant messages", () => {
    const result = sumCompletedAssistantUsage([
      makeAssistant({ cost: 1.00 }),
      makeAssistant({ cost: 0.50 }),
      makeAssistant({ cost: 2.25 }),
    ]);
    expect(result.costUSD).toBeCloseTo(3.75, 6);
  });

  it("treats missing cost as 0 (GitHub Copilot free tier)", () => {
    const msg: RawMessageEntry = {
      info: {
        role: "assistant",
        // cost field absent
        tokens: { input: 500, output: 200 },
        time: { completed: Date.now() },
      },
    };
    const result = sumCompletedAssistantUsage([msg]);
    expect(result.costUSD).toBe(0);
    expect(result.tokens).toBe(700);
  });

  it("treats NaN cost as 0", () => {
    const msg: RawMessageEntry = {
      info: {
        role: "assistant",
        cost: NaN,
        tokens: { input: 100 },
        time: { completed: Date.now() },
      },
    };
    const result = sumCompletedAssistantUsage([msg]);
    expect(result.costUSD).toBe(0);
    expect(result.tokens).toBe(100);
  });

  it("handles cost=0 explicitly (subscription / free model)", () => {
    const result = sumCompletedAssistantUsage([makeAssistant({ cost: 0, tokens: { input: 300, output: 150 } })]);
    expect(result.costUSD).toBe(0);
    expect(result.tokens).toBe(450);
  });
});

// ---------------------------------------------------------------------------
// Suite 3 — Token accumulation
// ---------------------------------------------------------------------------

describe("sumCompletedAssistantUsage — token accumulation", () => {
  it("sums input + output tokens", () => {
    const result = sumCompletedAssistantUsage([makeAssistant({ tokens: { input: 1000, output: 500 } })]);
    expect(result.tokens).toBe(1500);
  });

  it("includes reasoning tokens", () => {
    const result = sumCompletedAssistantUsage([makeAssistant({ tokens: { input: 100, output: 50, reasoning: 200 } })]);
    expect(result.tokens).toBe(350);
  });

  it("includes cache read and write tokens", () => {
    const result = sumCompletedAssistantUsage([
      makeAssistant({ tokens: { input: 0, output: 0, cache: { read: 400, write: 100 } } }),
    ]);
    expect(result.tokens).toBe(500);
  });

  it("sums all five token fields together", () => {
    const result = sumCompletedAssistantUsage([
      makeAssistant({ tokens: { input: 100, output: 200, reasoning: 50, cache: { read: 30, write: 20 } } }),
    ]);
    expect(result.tokens).toBe(400);
  });

  it("treats missing token fields as 0", () => {
    const msg: RawMessageEntry = {
      info: {
        role: "assistant",
        cost: 0,
        // tokens field absent
        time: { completed: Date.now() },
      },
    };
    const result = sumCompletedAssistantUsage([msg]);
    expect(result.tokens).toBe(0);
  });

  it("accumulates tokens across multiple messages", () => {
    const result = sumCompletedAssistantUsage([
      makeAssistant({ tokens: { input: 100, output: 200 } }),
      makeAssistant({ tokens: { input: 300, output: 100, reasoning: 50 } }),
    ]);
    expect(result.tokens).toBe(750);
  });
});

// ---------------------------------------------------------------------------
// Suite 3b — Message count (used for tokens-per-message averaging)
// ---------------------------------------------------------------------------

describe("sumCompletedAssistantUsage — message count", () => {
  it("returns messages=0 for an empty array", () => {
    const result = sumCompletedAssistantUsage([]);
    expect(result.messages).toBe(0);
  });

  it("counts a single completed assistant message as messages=1", () => {
    const result = sumCompletedAssistantUsage([makeAssistant({ cost: 1.23 })]);
    expect(result.messages).toBe(1);
  });

  it("counts multiple completed assistant messages", () => {
    const result = sumCompletedAssistantUsage([
      makeAssistant({ tokens: { input: 100, output: 200 } }),
      makeAssistant({ tokens: { input: 300, output: 100, reasoning: 50 } }),
      makeAssistant({ tokens: { input: 50, output: 25 } }),
    ]);
    expect(result.messages).toBe(3);
  });

  it("does not count user messages toward messages", () => {
    const result = sumCompletedAssistantUsage([makeUser(), makeUser()]);
    expect(result.messages).toBe(0);
  });

  it("does not count incomplete (in-progress) assistant messages", () => {
    const result = sumCompletedAssistantUsage([makeIncomplete()]);
    expect(result.messages).toBe(0);
  });

  it("messages count stays in lockstep with tokens — enables tokens/message averaging", () => {
    const result = sumCompletedAssistantUsage([
      makeAssistant({ tokens: { input: 1000, output: 500 } }), // 1500
      makeAssistant({ tokens: { input: 2000, output: 1000 } }), // 3000
    ]);
    expect(result.tokens).toBe(4500);
    expect(result.messages).toBe(2);
    expect(result.tokens / result.messages).toBe(2250);
  });
});

// ---------------------------------------------------------------------------
// Suite 4 — Filtering rules
// ---------------------------------------------------------------------------

describe("sumCompletedAssistantUsage — filtering rules", () => {
  it("excludes incomplete assistant messages (no time.completed)", () => {
    const result = sumCompletedAssistantUsage([makeIncomplete()]);
    expect(result.costUSD).toBe(0);
    expect(result.tokens).toBe(0);
    expect(result.messages).toBe(0);
  });

  it("excludes assistant messages with time.completed = 0 (falsy)", () => {
    const msg: RawMessageEntry = {
      info: {
        role: "assistant",
        cost: 2.00,
        tokens: { input: 500 },
        time: { completed: 0 },
      },
    };
    const result = sumCompletedAssistantUsage([msg]);
    expect(result.costUSD).toBe(0);
    expect(result.tokens).toBe(0);
    expect(result.messages).toBe(0);
  });

  it("excludes messages with role='user' even when cost is present", () => {
    const msg: RawMessageEntry = {
      info: {
        role: "user",
        cost: 99,
        tokens: { input: 999 },
        time: { completed: Date.now() },
      },
    };
    const result = sumCompletedAssistantUsage([msg]);
    expect(result.costUSD).toBe(0);
    expect(result.tokens).toBe(0);
    expect(result.messages).toBe(0);
  });

  it("handles mixed message types — only counts completed assistant messages", () => {
    const result = sumCompletedAssistantUsage([
      makeUser(),
      makeIncomplete(),
      makeAssistant({ cost: 1.00, tokens: { input: 200, output: 100 } }),
      makeUser(),
      makeAssistant({ cost: 0.50, tokens: { input: 50, output: 25 } }),
    ]);
    expect(result.costUSD).toBeCloseTo(1.50, 6);
    expect(result.tokens).toBe(375);
    expect(result.messages).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Suite 5 — Integration: backfill guard logic
// ---------------------------------------------------------------------------

describe("sumCompletedAssistantUsage — backfill guard integration", () => {
  it("produces more tokens than the sidecar when historical sessions exist", () => {
    const sidecarsTokens = 500; // what the sidecar had from previous run
    const historicalMessages = [
      makeAssistant({ tokens: { input: 300, output: 200 } }),  // 500
      makeAssistant({ tokens: { input: 100, output: 100 } }),  // 200 — total 700
    ];
    const backfilled = sumCompletedAssistantUsage(historicalMessages);
    // Guard: only overwrite if backfilled > sidecar
    const finalTokens = backfilled.tokens > sidecarsTokens ? backfilled.tokens : sidecarsTokens;
    expect(finalTokens).toBe(700);
  });

  it("keeps sidecar value when live events already exceed the API total", () => {
    // This simulates the race where live events have already accumulated more
    // than what the API returns (e.g. current message is mid-flight).
    const liveAccumulatedTokens = 1000;
    const historicalMessages = [
      makeAssistant({ tokens: { input: 300, output: 200 } }),  // 500 — less than live
    ];
    const backfilled = sumCompletedAssistantUsage(historicalMessages);
    const finalTokens = backfilled.tokens > liveAccumulatedTokens ? backfilled.tokens : liveAccumulatedTokens;
    expect(finalTokens).toBe(1000); // sidecar wins
  });

  it("real-world GitHub Copilot scenario: cost=0 but tokens accumulate", () => {
    // Copilot is subscription-based — cost is always 0, but tokens are real
    const messages = [
      makeAssistant({ cost: 0, tokens: { input: 1200, output: 800 } }),
      makeAssistant({ cost: 0, tokens: { input: 900,  output: 600, reasoning: 100 } }),
      makeUser(),
      makeIncomplete(), // should not be counted
    ];
    const result = sumCompletedAssistantUsage(messages);
    expect(result.costUSD).toBe(0);
    expect(result.tokens).toBe(3600); // 2000 + 1600
  });
});

describe("sumCompletedAssistantUsage — sinceMs day filter (BUGFIX-161)", () => {
  const midnight = new Date(2026, 8, 24).getTime();

  it("counts every completed message when sinceMs is omitted", () => {
    const messages = [
      makeAssistant({ cost: 0.10, tokens: { input: 100 }, completed: midnight - 60_000 }),
      makeAssistant({ cost: 0.20, tokens: { input: 200 }, completed: midnight + 60_000 }),
    ];
    const result = sumCompletedAssistantUsage(messages);
    expect(result.messages).toBe(2);
    expect(result.tokens).toBe(300);
  });

  it("excludes messages completed before sinceMs (session spanning midnight)", () => {
    const messages = [
      makeAssistant({ cost: 0.10, tokens: { input: 100 }, completed: midnight - 60_000 }),
      makeAssistant({ cost: 0.20, tokens: { input: 200 }, completed: midnight + 60_000 }),
    ];
    const result = sumCompletedAssistantUsage(messages, midnight);
    expect(result.messages).toBe(1);
    expect(result.tokens).toBe(200);
    expect(result.costUSD).toBeCloseTo(0.20, 6);
  });

  it("includes a message completed exactly at sinceMs", () => {
    const result = sumCompletedAssistantUsage([makeAssistant({ tokens: { input: 50 }, completed: midnight })], midnight);
    expect(result.messages).toBe(1);
  });
});

describe("buildDailyUsageQueries � OpenCode 2 database", () => {
  it("first query sums both OpenCode 1 `message` and OpenCode 2 `session_message`", () => {
    const [both, v2Only, v1Only] = buildDailyUsageQueries(1_700_000_000_000);
    assert.match(both, /FROM message\b/);
    assert.match(both, /FROM session_message\b/);
    assert.match(both, /UNION ALL/);
    assert.match(both, /type = 'assistant'/);
    assert.match(both, />= 1700000000000/);
    assert.doesNotMatch(v2Only, /FROM message\b/);
    assert.doesNotMatch(v1Only, /session_message/);
  });

  it("prefilters on the indexed time_created column (one day before midnight)", () => {
    const [both] = buildDailyUsageQueries(1_700_000_000_000);
    assert.match(both, /time_created >= 1699913600000/);
  });
});

describe("queryDailyUsageFromDb — direct SQLite read", () => {
  const midnight = new Date(2026, 9, 13).getTime();

  function makeDb(withV1: boolean): string {
    const { DatabaseSync } = require("node:sqlite");
    const fs = require("fs"), os = require("os"), path = require("path");
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "codotchi-db-")), "opencode.db");
    const db = new DatabaseSync(file);
    db.exec("CREATE TABLE session_message (id TEXT, session_id TEXT, type TEXT, seq INT, time_created INT, time_updated INT, data TEXT)");
    const add = (type: string, created: number, completed: number | null, cost: number) =>
      db.prepare("INSERT INTO session_message VALUES (?, 's', ?, 0, ?, ?, ?)").run(String(Math.random()), type, created, created,
        JSON.stringify({ cost, tokens: { input: 10, output: 5 }, time: completed === null ? { created } : { created, completed } }));
    add("assistant", midnight + 1000, midnight + 2000, 1.5);
    add("assistant", midnight + 3000, midnight + 4000, 2.25);
    add("assistant", midnight - 5000, midnight + 100, 0.25);      // crosses midnight — counts
    add("assistant", midnight - 9000, midnight - 1000, 9);        // yesterday — excluded
    add("assistant", midnight + 6000, null, 7);                   // still streaming — excluded
    add("user", midnight + 500, null, 0);
    if (withV1) {
      db.exec("CREATE TABLE message (id TEXT, session_id TEXT, time_created INT, time_updated INT, data TEXT)");
      db.prepare("INSERT INTO message VALUES ('m', 's', ?, ?, ?)").run(midnight + 10, midnight + 10,
        JSON.stringify({ role: "assistant", cost: 1, tokens: { input: 1 }, time: { completed: midnight + 20 } }));
    }
    db.close();
    return file;
  }

  it("sums today's completed assistant messages from an OpenCode 2-only database", async () => {
    const totals = await queryDailyUsageFromDb(makeDb(false), midnight);
    assert.deepEqual(totals, { costUSD: 4, tokens: 45, messages: 3 });
  });

  it("includes OpenCode 1 `message` rows when that table exists", async () => {
    const totals = await queryDailyUsageFromDb(makeDb(true), midnight);
    assert.deepEqual(totals, { costUSD: 5, tokens: 46, messages: 4 });
  });

  it("returns undefined for a missing database file", async () => {
    assert.equal(await queryDailyUsageFromDb("/no/such/dir/opencode.db", midnight), undefined);
  });

  it("recomputes priced models from tokens, including cache writes", async () => {
    const { DatabaseSync } = require("node:sqlite");
    const fs = require("fs"), os = require("os"), path = require("path");
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "codotchi-db-")), "opencode.db");
    const db = new DatabaseSync(file);
    db.exec("CREATE TABLE session_message (id TEXT, session_id TEXT, type TEXT, seq INT, time_created INT, time_updated INT, data TEXT)");
    const add = (model: object, cost: number, tokens: object) =>
      db.prepare("INSERT INTO session_message VALUES (?, 's', 'assistant', 0, ?, ?, ?)").run(String(Math.random()), midnight + 1, midnight + 1,
        JSON.stringify({ model, cost, tokens, time: { created: midnight + 1, completed: midnight + 2 } }));
    const opus = { id: "claude-opus-5.5", providerID: "github-copilot" };
    add(opus, 0.2, { input: 0, output: 0, cache: { read: 1_000_000, write: 1_000_000 } });  // 0.2 + 5
    add(opus, 20,  { output: 1_000_000 });                                                  // 20
    add({ id: "other", providerID: "x" }, 1.25, { input: 7 });                              // stored cost kept
    db.close();
    assert.deepEqual(await queryDailyUsageFromDb(file, midnight), { costUSD: 26.45, tokens: 3_000_007, messages: 3 });
  });

  it("prices Claude Agent messages that OpenCode stores at $0", async () => {
    const { DatabaseSync } = require("node:sqlite");
    const fs = require("fs"), os = require("os"), path = require("path");
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "codotchi-db-")), "opencode.db");
    const db = new DatabaseSync(file);
    db.exec("CREATE TABLE session_message (id TEXT, session_id TEXT, type TEXT, seq INT, time_created INT, time_updated INT, data TEXT)");
    const add = (model: object, tokens: object) =>
      db.prepare("INSERT INTO session_message VALUES (?, 's', 'assistant', 0, ?, ?, ?)").run(String(Math.random()), midnight + 1, midnight + 1,
        JSON.stringify({ model, cost: 0, tokens, time: { created: midnight + 1, completed: midnight + 2 } }));
    add({ id: "opus", providerID: "claude-agent", variant: "default" }, { output: 1_000_000 });        // 20
    add({ id: "opus", providerID: "claude-agent", variant: "high" },    { cache: { read: 1_000_000 } }); // 0.2
    add({ id: "sonnet[1m]", providerID: "claude-agent" },               { input: 1_000_000 });           // 2
    db.close();
    assert.deepEqual(await queryDailyUsageFromDb(file, midnight), { costUSD: 22.2, tokens: 3_000_000, messages: 3 });
  });
});

describe("defaultOpencodeDbPath", () => {
  it("uses XDG_DATA_HOME when set, else ~/.local/share", () => {
    assert.equal(defaultOpencodeDbPath({ XDG_DATA_HOME: "/x" }, "/h"), "/x/opencode/opencode.db");
    assert.equal(defaultOpencodeDbPath({}, "/h"), "/h/.local/share/opencode/opencode.db");
  });
});
