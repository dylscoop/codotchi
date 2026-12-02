/**
 * notifications.ts: which local notifications to schedule when the app goes to
 * the background. Background JS can't be relied on, so everything is worked
 * out up front from the shared offline rule (core `offlineTimesToReach`, the
 * same curve resume catches up with). Resuming cancels them all.
 *
 * The phone nudges rarely, and kindly:
 *  - one friendly nudge, in the pet's voice, when a stat first drops to
 *    WANT_STAT_THRESHOLD (what it wants most);
 *  - one plain alert when a stat reaches the idle floor;
 *  - a check-in after each of the first few days away;
 *  - never more than MAX_PER_DAY in any 24 hours (earliest first).
 *
 * Pure, so the Node tests run it; main.ts hands the plan to
 * @capacitor/local-notifications.
 */

import {
  type PetState,
  type OfflineStat,
  IDLE_STAT_FLOOR,
  WANT_STAT_THRESHOLD,
  offlineTimesToReach,
  wantNotification,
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

/** Notification ids: the nudge, the floor alert, and one per check-in day. */
export const NOTIFICATION_IDS = {
  want: 101, low: 102, checkIn1: 110, checkIn2: 111, checkIn3: 112,
} as const;

/** Every id this or an older build may have scheduled (103 was the old energy alert); resume cancels them all. */
export const ALL_NOTIFICATION_IDS: readonly number[] = [...Object.values(NOTIFICATION_IDS), 103];

const DAY_MS = 24 * 60 * 60 * 1_000;

/** Check-ins after this many days away (one notification each). */
export const CHECK_IN_DAYS = [1, 2, 3] as const;
const CHECK_IN_IDS = [NOTIFICATION_IDS.checkIn1, NOTIFICATION_IDS.checkIn2, NOTIFICATION_IDS.checkIn3];

/** At most this many notifications in any 24 hours. */
export const MAX_PER_DAY = 2;

/** No nudge in the first hour after leaving: the user has only just looked. */
export const MIN_NUDGE_LEAD_MS = 60 * 60_000;

/** Don't bother with an alert due within this long of leaving. */
export const MIN_LEAD_MS = 60_000;

/** The first stat to reach `level`, and when (ms after leaving), or null. */
function firstToReach(pet: PetState, level: number): { stat: OfflineStat; ms: number } | null {
  let best: { stat: OfflineStat; ms: number } | null = null;
  for (const [stat, seconds] of Object.entries(offlineTimesToReach(pet, level)) as Array<[OfflineStat, number]>) {
    if (best === null || seconds * 1_000 < best.ms) { best = { stat, ms: seconds * 1_000 }; }
  }
  return best;
}

/** Keep the earliest notifications, dropping any that would make more than MAX_PER_DAY in 24 hours. */
export function capPerDay(planned: PlannedNotification[]): PlannedNotification[] {
  const kept: PlannedNotification[] = [];
  for (const n of [...planned].sort((a, b) => a.atMs - b.atMs)) {
    if (kept.filter((k) => n.atMs - k.atMs < DAY_MS).length < MAX_PER_DAY) { kept.push(n); }
  }
  return kept;
}

/** What to schedule for this pet, saved (and left) at `savedAt`. */
export function planNotifications(pet: PetState | null, savedAt: number, settings: MobileSettings): PlannedNotification[] {
  if (pet === null || !pet.alive || pet.paused) { return []; }
  const out: PlannedNotification[] = [];
  if (settings.notifyLowStats) {
    const want = firstToReach(pet, WANT_STAT_THRESHOLD);
    if (want !== null && want.ms >= MIN_NUDGE_LEAD_MS) {
      out.push({ id: NOTIFICATION_IDS.want, atMs: Math.round(savedAt + want.ms), ...wantNotification(pet.name, want.stat) });
    }
    const low = firstToReach(pet, IDLE_STAT_FLOOR);
    if (low !== null && low.ms >= MIN_LEAD_MS) {
      out.push({ id: NOTIFICATION_IDS.low, atMs: Math.round(savedAt + low.ms), ...lowStatNotification(pet.name, low.stat) });
    }
  }
  if (settings.notifyCheckIn) {
    CHECK_IN_DAYS.forEach((days, i) => {
      out.push({ id: CHECK_IN_IDS[i], atMs: savedAt + days * DAY_MS, ...checkInNotification(pet.name, days) });
    });
  }
  return capPerDay(out);
}
