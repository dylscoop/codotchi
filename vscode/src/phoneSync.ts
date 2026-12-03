/**
 * phoneSync.ts
 *
 * The "Sync with phone" button (shown while codotchi.phoneLink.enabled is on).
 * Reads the phone's file in the user's sync gist and decides, with core
 * decideSync, which copy of the pet wins: the one played with last. The
 * caller (extension.ts) does what the decision says: take the phone's copy
 * (after a confirm and a backup), or send this IDE's copy.
 *
 * A leaderboard (not deathless) pet never takes the phone's copy. Kept free of
 * `vscode` so it can be unit-tested with a fake fetch.
 */

import {
  readSyncEntries,
  decideSync,
  type FetchFn,
  type SyncDecision,
  type SyncEntry,
  type SyncSide,
} from "./phoneLink";

export interface PhoneSyncDeps {
  fetch: FetchFn;
  /** The GitHub token (gist scope), or undefined when not signed in. */
  getToken(): Promise<string | undefined>;
  loadGistId(): string | null;
  saveGistId(id: string): void;
  userAgent?: string;
}

export type PhoneSyncCheck =
  | { ok: true; decision: SyncDecision; phone: SyncEntry | null }
  | { ok: false; reason: "no_session" | "auth" | "network" | "api" };

/**
 * Compare this IDE's pet with the phone's copy.
 *
 * @param local   - This IDE's pet (serialised), when it was saved and last played with.
 * @param mayTake - False for a leaderboard pet: it never takes the phone's copy.
 */
export async function checkPhoneSync(deps: PhoneSyncDeps, local: SyncSide, mayTake: boolean): Promise<PhoneSyncCheck> {
  const token = await deps.getToken();
  if (!token) { return { ok: false, reason: "no_session" }; }
  const r = await readSyncEntries({ fetch: deps.fetch, token, userAgent: deps.userAgent ?? "Codotchi-IDE" }, deps.loadGistId());
  if (!r.ok) { return { ok: false, reason: r.reason }; }
  if (r.gistId !== null && r.gistId !== deps.loadGistId()) { deps.saveGistId(r.gistId); }
  const phone = r.entries.find((e) => e.host === "phone") ?? null;
  return { ok: true, decision: decideSync(local, phone, mayTake), phone };
}

/** What to tell the user when the gist couldn't be read. */
export function phoneSyncErrorText(reason: "no_session" | "auth" | "network" | "api"): string {
  switch (reason) {
    case "no_session": return "Sign in to GitHub to sync with the phone.";
    case "auth": return "Your GitHub sign-in for the phone link has expired. Sign in again to sync.";
    case "network": return "Couldn't reach GitHub. Check your connection.";
    case "api": return "GitHub didn't answer properly. Try again later.";
  }
}
