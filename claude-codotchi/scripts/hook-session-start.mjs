/**
 * hook-session-start.mjs — SessionStart hook for claude-codotchi.
 *
 * Spawns the pet if no state exists and applies the daily age bump. Prints
 * nothing into the transcript: the pet is drawn above the prompt by
 * hooks/register.tsx.
 *
 * Output JSON: { continue: true }
 */

import { fileURLToPath, pathToFileURL } from "url";
import path from "path";
import fs from "fs";
import { loadStateFile, saveStateFile, loadConfig } from "./state.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, "..", "dist");

async function main() {
  // Read hook stdin (ignored — SessionStart carries no meaningful payload for us).
  let hookInput = {};
  try {
    const raw = fs.readFileSync("/dev/stdin", "utf8").trim();
    if (raw) hookInput = JSON.parse(raw);
  } catch {}

  const ge = await import(pathToFileURL(path.join(distDir, "gameEngine.js")).href);

  const cfg = loadConfig();
  const now = Date.now();
  const sessionId = hookInput.session_id ?? process.env.CLAUDE_CODE_SESSION_ID;
  let file = loadStateFile();
  let state;

  if (!file || !file.state) {
    // First run — create a new local pet.
    state = ge.createPet ? ge.createPet("Copilot", "codeling") : null;
    if (!state) {
      process.stdout.write(JSON.stringify({ continue: true }) + "\n");
      return;
    }
    file = {
      state: ge.serialiseState(state),
      savedAt: now,
      terminalEnabled: cfg.terminalEnabled,
      createdDate: new Date().toISOString().slice(0, 10),
      totalMessages: 0,
    };
    saveStateFile(file);
  } else {
    state = ge.deserialiseState(file.state);
    // Daily age bump on the first session of a new day (IDE-anchored pets are bumped by their IDE).
    if (!file._anchor && ge.applyDailyAgeBump) {
      const bumped = ge.applyDailyAgeBump(state, now);
      if (bumped !== state) {
        state = bumped;
        file.state = ge.serialiseState(state);
        saveStateFile(file);
      }
    }
  }

  // The pet is drawn above the prompt by the hooks module (hooks/register.tsx),
  // so nothing is printed into the transcript.
  process.stdout.write(JSON.stringify({ continue: true }) + "\n");
}

main().catch(() => {
  process.stdout.write(JSON.stringify({ continue: true }) + "\n");
});
