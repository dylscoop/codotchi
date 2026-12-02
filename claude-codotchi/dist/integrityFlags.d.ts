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
export declare function leaderboardBlockedReasonFor(state: PetState, devModeActive: boolean, keyAvailable: boolean): string | null;
//# sourceMappingURL=integrityFlags.d.ts.map