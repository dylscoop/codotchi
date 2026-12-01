// GENERATED from packages/core/src/integrityFlags.ts by scripts/sync-core.mjs — do not edit here.
// Edit packages/core/src/integrityFlags.ts, then run: node scripts/sync-core.mjs
/**
 * integrityFlags.ts — leaderboard eligibility rules with no crypto.
 *
 * Split out of integrity.ts (which needs Node's `crypto` for HMAC) so hosts
 * that run the core in a browser, such as the mobile app, can show why a pet
 * can't go on the leaderboard without bundling Node built-ins.
 */

import type { PetState } from "./gameEngine.js";

/**
 * Why this pet can't be submitted right now, or null when it can.
 *
 * @param keyAvailable - Whether this build has a leaderboard key at all.
 */
export function leaderboardBlockedReasonFor(state: PetState, devModeActive: boolean,
                                            keyAvailable: boolean): string | null {
  if (!keyAvailable) {
    return "This build of Codotchi can't submit to the leaderboard.";
  }
  if (devModeActive || state.devModeEverUsed) {
    return "This pet has lived in dev mode, so it can't go on the leaderboard.";
  }
  if (state.leaderboardIneligible === "tampered") {
    return "This pet's save file was edited outside Codotchi, so it can't go on the leaderboard.";
  }
  if (state.leaderboardIneligible === "deathless") {
    return "This pet has lived in deathless mode, so it can't go on the leaderboard.";
  }
  // "unverified" (a save from before seals existed) is still allowed: those pets
  // were hatched by a real client before 2.27, and every submission is signed.
  return null;
}
