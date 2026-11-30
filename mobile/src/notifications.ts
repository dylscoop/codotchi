/**
 * notifications.ts: which local notifications to schedule when the app goes to
 * the background. Background JS can't be relied on, so everything is worked
 * out up front from the shared offline rule (core `offlineLowStatTimes`, the
 * same curve resume catches up with). Resuming cancels them all.
 *
 * Pure, so the Node tests run it; main.ts hands the plan to
 * @capacitor/local-notifications.
 */

import {
  type PetState,
  type OfflineStat,
  OFFLINE_STATS,
  offlineLowStatTimes,
  lowStatNotification,
  checkInNotification,
} from "./gameEngine.js";
import type { MobileSettings } from "./settings.js";

export interface PlannedNotification {
  /** Stable per kind, so a new plan replaces the old one. */
  id: number;
  atMs: number;
  title: string;
  body: string;
}

/** Notification ids: one per stat, and the check-in. */
export const NOTIFICATION_IDS: Record<OfflineStat | "checkIn", number> = {
  hunger: 101, happiness: 102, energy: 103, checkIn: 110,
};

/** The check-in comes this long after the app was last left. */
export const CHECK_IN_AFTER_MS = 24 * 60 * 60 * 1_000;

/** Don't bother with a notification due within this long of leaving. */
export const MIN_LEAD_MS = 60_000;

/** What to schedule for this pet, saved (and left) at `savedAt`. */
export function planNotifications(pet: PetState | null, savedAt: number, settings: MobileSettings): PlannedNotification[] {
  if (pet === null || !pet.alive) { return []; }
  const out: PlannedNotification[] = [];
  if (settings.notifyLowStats) {
    const times = offlineLowStatTimes(pet);
    for (const stat of OFFLINE_STATS) {
      const seconds = times[stat];
      if (seconds === undefined || seconds * 1_000 < MIN_LEAD_MS) { continue; }
      out.push({ id: NOTIFICATION_IDS[stat], atMs: Math.round(savedAt + seconds * 1_000), ...lowStatNotification(pet.name, stat) });
    }
  }
  if (settings.notifyCheckIn) {
    out.push({ id: NOTIFICATION_IDS.checkIn, atMs: savedAt + CHECK_IN_AFTER_MS, ...checkInNotification(pet.name) });
  }
  return out.sort((a, b) => a.atMs - b.atMs);
}
