/**
 * hook-stop.mjs — Stop hook for claude-codotchi.
 *
 * Fires when the Claude Code session ends or the agent stops.
 * Advances pet state one final time and counts the message. Prints nothing
 * into the transcript: the pet is drawn above the prompt by hooks/register.tsx.
 *
 * Output JSON: { continue: true }
 */

import { fileURLToPath, pathToFileURL } from "url";
import path from "path";
import fs from "fs";
import { loadStateFile, saveStateFile, idleFlagsForFile } from "./state.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, "..", "dist");

async function main() {
  let hookInput = {};
  try {
    const raw = fs.readFileSync("/dev/stdin", "utf8").trim();
    if (raw) hookInput = JSON.parse(raw);
  } catch {}

  const ge = await import(pathToFileURL(path.join(distDir, "gameEngine.js")).href);

  const now = Date.now();
  const sessionId = hookInput.session_id ?? process.env.CLAUDE_CODE_SESSION_ID;
  let file = loadStateFile();
  if (!file || !file.state) {
    process.stdout.write(JSON.stringify({ continue: true }) + "\n");
    return;
  }

  let state = ge.deserialiseState(file.state);

  // Advance a few ticks for the session end.
  const gameConfig = ge.LOCAL_PET_GAME_CONFIG ?? ge.DEFAULT_GAME_CONFIG;
  const elapsedMs = now - (file.savedAt ?? now);
  const elapsedTicks = Math.min(
    Math.floor(elapsedMs / ((ge.TICK_INTERVAL_SECONDS ?? 3) * 1000)),
    20 // cap to avoid runaway decay on long sessions
  );
  // Honour the IDE's idle flag for an IDE-anchored pet (BUG-S02).
  const { isIdle, isDeepIdle } = idleFlagsForFile(file);
  for (let i = 0; i < elapsedTicks; i++) {
    const result = ge.tick(state, isIdle, isDeepIdle, gameConfig);
    state = result.state ?? result;
  }

  // Increment message count.
  file.totalMessages = (file.totalMessages ?? 0) + 1;

  file.state = ge.serialiseState(state);
  file.savedAt = now;
  saveStateFile(file);

  process.stdout.write(
    JSON.stringify({ continue: true }) + "\n"
  );
}

main().catch(() => {
  process.stdout.write(JSON.stringify({ continue: true }) + "\n");
});
