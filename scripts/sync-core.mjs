#!/usr/bin/env node
/**
 * sync-core.mjs — copy the shared TypeScript core into every plugin, and mirror
 * .claude/skills/ into .opencode/skills/.
 *
 * packages/core/src/ is the only place to edit the files listed in TARGETS.
 * This script writes a copy (with a "do not edit" header) into each plugin's
 * src/ so every plugin keeps its own tsc / bun / esbuild setup unchanged.
 *
 * Usage:
 *   node scripts/sync-core.mjs          write the copies
 *   node scripts/sync-core.mjs --check  exit 1 if any copy is out of date
 *
 * Each plugin's package.json runs this automatically before build/test.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { execFileSync } from "child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const coreDir = path.join(root, "packages", "core", "src");

/** core file -> plugin src/ folders that get a copy */
// mobile/ runs in a browser page: never give it safeStateFile.ts (fs).
// integrity.ts has no Node built-ins (hmac.ts), so the phone seals and signs too.
const TARGETS = {
  "gameEngine.ts": ["vscode", "opencode-codotchi", "claude-codotchi", "claude-desktop-codotchi", "mobile"],
  "asciiArt.ts":   ["opencode-codotchi", "claude-codotchi", "claude-desktop-codotchi"],
  "integrity.ts":  ["vscode", "opencode-codotchi", "claude-desktop-codotchi", "claude-codotchi", "mobile"],
  "hmac.ts":       ["vscode", "opencode-codotchi", "claude-desktop-codotchi", "claude-codotchi", "mobile"],
  "leaderboardClient.ts": ["vscode", "mobile"],
  "safeStateFile.ts": ["vscode", "opencode-codotchi"],
  "integrityFlags.ts": ["vscode", "opencode-codotchi", "claude-desktop-codotchi", "claude-codotchi", "mobile"],
  "afterlife.ts":        ["vscode", "mobile"],
  "cravingItem.ts":      ["vscode", "mobile"],
  "giftItem.ts":         ["vscode", "mobile"],
  "customCharacters.ts": ["vscode", "mobile"],
  "attentionNotification.ts": ["vscode"],
  "commandRouter.ts": ["vscode", "mobile"],
  "stateView.ts":     ["vscode", "mobile"],
  "stageHeight.ts":   ["vscode", "mobile"],
  "phoneLink.ts":     ["vscode", "mobile"],
};

/** Plugins that seal the shared state file and so need the leaderboard key. */
const KEY_TARGETS = TARGETS["integrity.ts"];

const check = process.argv.includes("--check");
const stale = [];

// Ship attribution and the permission-review warning beside every ASCII consumer.
for (const plugin of TARGETS["asciiArt.ts"]) {
  const expected = fs.readFileSync(path.join(coreDir, "..", "ASCII_ART_CREDITS.md"), "utf8");
  const dest = path.join(root, plugin, "ASCII_ART_CREDITS.md");
  if (!fs.existsSync(dest) || fs.readFileSync(dest, "utf8") !== expected) {
    if (check) stale.push(path.relative(root, dest));
    else fs.writeFileSync(dest, expected, "utf8");
  }
}

for (const [file, plugins] of Object.entries(TARGETS)) {
  const source = fs.readFileSync(path.join(coreDir, file), "utf8").replace(/\r\n/g, "\n");
  const header =
    `// GENERATED from packages/core/src/${file} by scripts/sync-core.mjs — do not edit here.\n` +
    `// Edit packages/core/src/${file}, then run: node scripts/sync-core.mjs\n`;
  const expected = header + source;

  for (const plugin of plugins) {
    const dest = path.join(root, plugin, "src", file);
    const current = fs.existsSync(dest) ? fs.readFileSync(dest, "utf8").replace(/\r\n/g, "\n") : null;
    if (current === expected) continue;
    if (check) {
      stale.push(path.relative(root, dest));
    } else {
      fs.writeFileSync(dest, expected, "utf8");
      console.log(`sync-core: wrote ${path.relative(root, dest)}`);
    }
  }
}

// Agent skills: .claude/skills/ is the only place to edit them. OpenCode reads
// the same skills from .opencode/skills/, which is a generated mirror.
{
  const srcDir = path.join(root, ".claude", "skills");
  const mirrorDir = path.join(root, ".opencode", "skills");
  const listFiles = (dir, rel = "") =>
    fs.existsSync(dir)
      ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
          e.isDirectory() ? listFiles(path.join(dir, e.name), path.join(rel, e.name)) : [path.join(rel, e.name)])
      : [];
  const read = (p) => fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");
  const wanted = new Set(listFiles(srcDir));
  for (const rel of wanted) {
    const dest = path.join(mirrorDir, rel);
    const expected = read(path.join(srcDir, rel));
    if (fs.existsSync(dest) && read(dest) === expected) continue;
    if (check) {
      stale.push(path.relative(root, dest));
    } else {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, expected, "utf8");
      console.log(`sync-core: wrote ${path.relative(root, dest)}`);
    }
  }
  for (const rel of listFiles(mirrorDir)) {
    if (wanted.has(rel)) continue;
    const dest = path.join(mirrorDir, rel);
    if (check) {
      stale.push(`${path.relative(root, dest)} (not in .claude/skills)`);
    } else {
      fs.rmSync(dest);
      console.log(`sync-core: removed ${path.relative(root, dest)}`);
    }
  }
  if (!check) {
    for (const e of fs.existsSync(mirrorDir) ? fs.readdirSync(mirrorDir, { withFileTypes: true }) : []) {
      const d = path.join(mirrorDir, e.name);
      if (e.isDirectory() && listFiles(d).length === 0) fs.rmSync(d, { recursive: true });
    }
  }
}

// The leaderboard HMAC key is never committed: it comes from the environment
// or the gitignored repo-root .leaderboard-key file and is written into each
// plugin's gitignored src/leaderboardKey.ts. No key = a build that can't submit.
if (!check) {
  const keyFile = findLeaderboardKeyFile();
  const key = (process.env.CODOTCHI_LEADERBOARD_KEY
    ?? (keyFile ? fs.readFileSync(keyFile, "utf8") : "")).trim();
  const keySource =
    "// GENERATED by scripts/sync-core.mjs from CODOTCHI_LEADERBOARD_KEY or .leaderboard-key — never commit.\n" +
    `export const LEADERBOARD_KEY: string = ${JSON.stringify(key)};\n`;
  for (const plugin of KEY_TARGETS) {
    const dest = path.join(root, plugin, "src", "leaderboardKey.ts");
    const current = fs.existsSync(dest) ? fs.readFileSync(dest, "utf8") : null;
    if (current !== keySource) {
      fs.writeFileSync(dest, keySource, "utf8");
      console.log(`sync-core: wrote ${path.relative(root, dest)} (${key ? "with" : "without"} leaderboard key)`);
    }
  }
}

/**
 * The repo-root .leaderboard-key, or the main checkout's when this is a git
 * worktree (worktrees don't get gitignored files). A key-less build seals with
 * the wrong key, so finding the real one matters.
 */
function findLeaderboardKeyFile() {
  const local = path.join(root, ".leaderboard-key");
  if (fs.existsSync(local)) { return local; }
  try {
    const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"],
      { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    const main = path.join(path.dirname(common), ".leaderboard-key");
    if (fs.existsSync(main)) { return main; }
  } catch { /* not a git checkout */ }
  return null;
}

if (check && stale.length > 0) {
  console.error("sync-core: these copies are out of date with packages/core/src or .claude/skills:");
  for (const f of stale) console.error(`  ${f}`);
  console.error("Run: node scripts/sync-core.mjs");
  process.exit(1);
}
