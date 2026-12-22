// GENERATED from packages/core/src/stateView.ts by scripts/sync-core.mjs — do not edit here.
// Edit packages/core/src/stateView.ts, then run: node scripts/sync-core.mjs
/**
 * stateView.ts — the `stateUpdate` message every webview host sends.
 *
 * The webview (vscode/media/sidebar.js) renders whatever this builds, so each
 * host passes its own settings and storage in and gets the same message shape
 * back. Leaderboard fields are only filled in by hosts that support it.
 */

import {
  type PetState,
  type HighScore,
  type BossAccess,
  oldAgeCareScore,
  dailiesView,
  isDeathlessPet,
  SHOP_CATALOG,
} from "./gameEngine.js";
import { cravingItemFor } from "./cravingItem.js";
import { giftFor } from "./giftItem.js";
import { type Afterlife, afterlifeView } from "./afterlife.js";
import { leaderboardBlockedReasonFor } from "./integrityFlags.js";

/** Which optional, host-dependent parts of the webview to show. */
export interface HostFeatures {
  /** "Today's Token Cost" button (reads local AI-usage files). */
  tokenCost: boolean;
  /** Leaderboard sign-in, submit, live rank and withdraw. */
  leaderboard: boolean;
  /** Coding-themed achievements, dailies and hints. */
  codingAchievements: boolean;
  /** The phone's touch layout (touchUi.js): no button grid, an in-game phone menu, gestures. */
  touchUi?: boolean;
  /** Medicine doses that cure sickness, for the doses-left badge. Absent: 3. */
  medicineDosesToCure?: number;
}

/** Every feature on: the IDE hosts. */
export const IDE_HOST_FEATURES: HostFeatures = { tokenCost: true, leaderboard: true, codingAchievements: true };

/** Leaderboard state the host tracks (GitHub sign-in, live rank, withdrawals). */
export interface LeaderboardView {
  keyAvailable: boolean;
  liveSubscribed: boolean;
  liveLastPushedAt: number;
  liveRank: number | null;
  liveTotalScores: number | null;
  githubUsername: string | null;
  authExpired: boolean;
  withdrawalPending: boolean;
}

export interface StateUpdateOptions {
  highScore: HighScore | null;
  devMode: boolean;
  unlockedCharacter: string | null;
  defaultPetName: string;
  levelsEnabled: boolean;
  bossAccess: BossAccess;
  socialEnabled: boolean;
  afterlife: Afterlife;
  /** The user's chosen name for the afterlife. */
  afterlifeName: unknown;
  /** Omit on hosts without a leaderboard: the webview then hides it. */
  leaderboard?: LeaderboardView;
  /** Omit to show everything (the IDE default). */
  hostFeatures?: HostFeatures;
  /**
   * The Sync button's label ("Sync with phone", "Sync with IDE"), shown under
   * the pet while the phone link is on. Omit to hide the button. A tap sends
   * the `sync_link` command, which the host handles.
   */
  syncLabel?: string;
}

/** The stateUpdate message for a live (or dead, not yet replaced) pet. */
export function buildStateUpdate(state: PetState, o: StateUpdateOptions): Record<string, unknown> {
  const lb = o.leaderboard;
  return {
    type: "stateUpdate",
    state: { ...state, oldAgeCareScore: oldAgeCareScore(state) },
    dailies: dailiesView(state),
    levelsEnabled: o.levelsEnabled,
    bossAccess: o.bossAccess,
    socialEnabled: o.socialEnabled,
    shopCatalog: SHOP_CATALOG,
    mealsGivenThisCycle: state.mealsGivenThisCycle,
    highScore: o.highScore,
    devMode: o.devMode,
    unlockedCharacter: o.unlockedCharacter,
    defaultPetName: o.defaultPetName,
    cravingItem: cravingItemFor(state),
    gift: giftFor(state),
    leaderboardAvailable: lb !== undefined,
    leaderboardBlockedReason: leaderboardBlockedReasonFor(state, o.devMode, lb?.keyAvailable ?? false),
    liveRank: lb && lb.liveSubscribed && state.alive ? lb.liveRank : null,
    liveTotalScores: lb && lb.liveSubscribed && state.alive ? lb.liveTotalScores : null,
    liveSubscribed: lb?.liveSubscribed ?? false,
    liveLastPushedAt: lb?.liveLastPushedAt ?? 0,
    leaderboardGithubUsername: lb?.githubUsername ?? null,
    leaderboardAuthExpired: lb?.authExpired ?? false,
    deathless: isDeathlessPet(state),
    leaderboardWithdrawalPending: lb?.withdrawalPending ?? false,
    afterlife: afterlifeView(o.afterlife, state, o.afterlifeName),
    hostFeatures: o.hostFeatures ?? IDE_HOST_FEATURES,
    syncLabel: o.syncLabel ?? "",
  };
}

export interface NoGameOptions {
  highScore: HighScore | null;
  afterlife: Afterlife;
  afterlifeName: unknown;
  /** Pre-fills the setup screen (custom character passcode). */
  unlockedCharacter?: string | null;
  defaultPetName?: string;
  hostFeatures?: HostFeatures;
}

/** The stateUpdate message when there is no pet (shows the new-game screen). */
export function buildNoGameUpdate(o: NoGameOptions): Record<string, unknown> {
  return {
    type: "stateUpdate",
    state: { needs_new_game: true },
    mealsGivenThisCycle: 0,
    highScore: o.highScore,
    devMode: false,
    ...(o.unlockedCharacter !== undefined ? { unlockedCharacter: o.unlockedCharacter } : {}),
    ...(o.defaultPetName !== undefined ? { defaultPetName: o.defaultPetName } : {}),
    afterlife: afterlifeView(o.afterlife, null, o.afterlifeName),
    hostFeatures: o.hostFeatures ?? IDE_HOST_FEATURES,
  };
}
