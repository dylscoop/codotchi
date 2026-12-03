/**
 * phoneLinkPublisher.ts
 *
 * "Link with the phone app" (codotchi.phoneLink.enabled, off by default): after
 * the pet is saved, write it to this IDE's file in the user's secret sync gist
 * (core phoneLink.ts) so the Codotchi phone app can show it and sync with it.
 * Each entry carries `playedAt` (when the user last acted on the pet here),
 * which Sync uses to pick the copy played with last.
 *
 * Safety: this only reads the pet it's handed and writes to GitHub. It never
 * reads anything back (that's the Sync button, phoneSync.ts), never changes or
 * blocks a save, and failures are swallowed (one "sign in again" notice on a
 * revoked token).
 *
 * Throttled to one write per SYNC_PUBLISH_INTERVAL_MS, with a trailing write so
 * the latest pet is always sent; `flush()` sends a pending pet straight away
 * (the window lost focus). Kept free of `vscode` so it can be unit-tested.
 */

import {
  buildSyncEntry,
  publishSyncEntry,
  SYNC_PUBLISH_INTERVAL_MS,
  type FetchFn,
  type SyncHost,
  type LinkFailure,
} from "./phoneLink";

export interface PhoneLinkPublisherDeps {
  host: SyncHost;
  fetch: FetchFn;
  /** The GitHub token (gist scope), or undefined when not signed in. Never prompts. */
  getToken(): Promise<string | undefined>;
  loadGistId(): string | null;
  saveGistId(id: string): void;
  /** The token was rejected: ask the user to sign in again (called once until a write works). */
  onAuthFailure(): void;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  userAgent?: string;
}

export class PhoneLinkPublisher {
  private pending: { pet: Record<string, unknown>; savedAt: number; playedAt?: number } | null = null;
  private lastWriteAt = Number.NEGATIVE_INFINITY;
  private timer: unknown = undefined;
  private writing: Promise<void> = Promise.resolve();
  private authNoticeShown = false;
  private readonly now: () => number;

  /** What happened on the last write, for tests and the status line. */
  lastResult: { ok: true } | { ok: false; reason: LinkFailure | "no_session" } | null = null;

  constructor(private readonly deps: PhoneLinkPublisherDeps) {
    this.now = deps.now ?? Date.now;
  }

  /** The pet was saved (serialised PetState). Writes now, or once the interval is up. */
  onSaved(pet: Record<string, unknown>, savedAt: number, playedAt?: number): void {
    this.pending = { pet, savedAt, playedAt };
    const wait = this.lastWriteAt + SYNC_PUBLISH_INTERVAL_MS - this.now();
    if (wait <= 0) { void this.write(); return; }
    if (this.timer === undefined) {
      this.timer = (this.deps.setTimer ?? setTimeout)(() => { this.timer = undefined; void this.write(); }, wait);
    }
  }

  /** Send a pending pet now (window lost focus, or linking was just turned on). */
  flush(): Promise<void> {
    this.cancelTimer();
    return this.write();
  }

  /** Linking turned off: drop anything unsent. */
  stop(): void {
    this.cancelTimer();
    this.pending = null;
  }

  private cancelTimer(): void {
    if (this.timer !== undefined) { (this.deps.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>)))(this.timer); this.timer = undefined; }
  }

  private write(): Promise<void> {
    // One write at a time; each takes whatever is pending when it starts.
    this.writing = this.writing.then(async () => {
      const item = this.pending;
      if (item === null) { return; }
      this.pending = null;
      this.lastWriteAt = this.now();
      try {
        const token = await this.deps.getToken();
        if (!token) { this.lastResult = { ok: false, reason: "no_session" }; return; }
        const r = await publishSyncEntry(
          { fetch: this.deps.fetch, token, userAgent: this.deps.userAgent ?? "Codotchi-IDE" },
          buildSyncEntry(this.deps.host, item.pet, item.savedAt, item.playedAt),
          this.deps.loadGistId(),
        );
        if (r.ok) {
          this.lastResult = { ok: true };
          this.authNoticeShown = false;
          if (r.gistId !== this.deps.loadGistId()) { this.deps.saveGistId(r.gistId); }
          return;
        }
        this.lastResult = { ok: false, reason: r.reason };
        if (r.reason === "auth" && !this.authNoticeShown) { this.authNoticeShown = true; this.deps.onAuthFailure(); }
      } catch {
        this.lastResult = { ok: false, reason: "network" };
      }
    });
    return this.writing;
  }
}
