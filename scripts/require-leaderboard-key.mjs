#!/usr/bin/env node
/**
 * require-leaderboard-key.mjs — refuse to package a release build without the
 * leaderboard key.
 *
 * A key-less build can't sign submissions ("This build of Codotchi can't submit
 * to the leaderboard"), and older key-less builds marked genuine pets
 * "tampered". Every packaging step runs this check against the file that
 * actually ships, so a build made where .leaderboard-key is missing (e.g. a git
 * worktree) fails loudly instead of being installed or published.
 *
 * Usage:
 *   node scripts/require-leaderboard-key.mjs <generated key source> [<shipped file> ...]
 *
 * The key source is a generated leaderboardKey.ts. Each shipped file (compiled
 * JS, bundle) must contain the key, which catches a stale bundle built before
 * the key was in place. Set CODOTCHI_ALLOW_KEYLESS_BUILD=1 to package a
 * key-less build on purpose.
 */

import fs from "fs";
import path from "path";

const [keySource, ...shipped] = process.argv.slice(2);
if (!keySource) {
  console.error("usage: require-leaderboard-key.mjs <leaderboardKey.ts> [<shipped file> ...]");
  process.exit(2);
}

if (process.env.CODOTCHI_ALLOW_KEYLESS_BUILD === "1") {
  console.warn("require-leaderboard-key: CODOTCHI_ALLOW_KEYLESS_BUILD=1, packaging without checking the key.");
  process.exit(0);
}

function fail(message) {
  console.error(`✗ ${message}`);
  console.error("  Put the key in the main checkout's .leaderboard-key (or set CODOTCHI_LEADERBOARD_KEY),");
  console.error("  run `node scripts/sync-core.mjs`, rebuild, then package again.");
  console.error("  Set CODOTCHI_ALLOW_KEYLESS_BUILD=1 only for a build that must not reach players.");
  process.exit(1);
}

let key = "";
try {
  const match = fs.readFileSync(keySource, "utf8").match(/LEADERBOARD_KEY: string = ("(?:[^"\\]|\\.)*")/);
  key = match ? JSON.parse(match[1]) : "";
} catch {
  fail(`${path.normalize(keySource)} is missing.`);
}
if (!key) { fail(`${path.normalize(keySource)} has no leaderboard key — this build can't submit.`); }

for (const file of shipped) {
  let text;
  try { text = fs.readFileSync(file, "utf8"); } catch { fail(`${path.normalize(file)} is missing.`); }
  if (!text.includes(key)) { fail(`${path.normalize(file)} was built without the leaderboard key (stale build?).`); }
}

console.log("require-leaderboard-key: leaderboard key present.");
