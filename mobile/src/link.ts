/**
 * link.ts: "Link with your IDE". The phone signs in with GitHub (device flow,
 * gist scope only) and shows the IDE pets that VS Code and PyCharm write to
 * the user's secret sync gist (core phoneLink.ts).
 *
 * Step 4a, view-only: the IDE files are only ever read (GET), never written.
 * Step 4b: "Bring to phone" copies an IDE pet into the phone (MobileHost
 * adoptPet, after a backup), and while signed in the phone writes its own pet
 * to its own file, `codotchi-phone.json` (PhonePublisher). Nothing here ever
 * writes an IDE's file.
 *
 * No DOM and no Capacitor, so the Node tests run it with a fake fetch.
 */

import {
  type FetchFn,
  type DeviceCode,
  type SyncHost,
  readSyncEntries,
  publishSyncEntry,
  buildSyncEntry,
  requestDeviceCode,
  pollDeviceToken,
  describeDeviceFlowError,
  SYNC_HOST_NAMES,
  IDE_SYNC_HOSTS,
  SYNC_PUBLISH_INTERVAL_MS,
} from "./phoneLink.js";
import { deserialiseState } from "./gameEngine.js";
import type { KeyValueStore } from "./mobileHost.js";

/** Preferences key for the GitHub token and the gist id. Separate from the pet save. */
export const LINK_KEY = "codotchi.link";

export interface LinkStore { token: string; gistId: string | null }

export function parseLinkStore(raw: string | null): LinkStore | null {
  if (raw === null) { return null; }
  try {
    const d = JSON.parse(raw) as Partial<LinkStore>;
    if (typeof d.token !== "string" || !d.token) { return null; }
    return { token: d.token, gistId: typeof d.gistId === "string" ? d.gistId : null };
  } catch { return null; }
}

/** What the IDE pets screen shows for one pet. */
export interface IdePetView {
  host: SyncHost;
  hostName: string;
  name: string;
  stage: string;
  ageDays: number;
  alive: boolean;
  sick: boolean;
  sleeping: boolean;
  hunger: number;
  happiness: number;
  energy: number;
  health: number;
  /** When the IDE last wrote it. */
  savedAt: number;
  /** The serialised pet as the IDE wrote it, for "Bring to phone". */
  pet: Record<string, unknown>;
}

/**
 * The IDE pets exactly as each IDE last saved them (shown with "last seen").
 * Not caught up: the IDE closed-laptop rule takes its full loss within minutes,
 * so it would show an open IDE's pet far worse than it is.
 */
export function idePetViews(entries: { host: SyncHost; savedAt: number; pet: Record<string, unknown> }[]): IdePetView[] {
  const out: IdePetView[] = [];
  for (const e of entries) {
    if (!IDE_SYNC_HOSTS.includes(e.host)) { continue; } // the phone's own file
    let pet;
    try { pet = deserialiseState(e.pet); } catch { continue; }
    out.push({
      host: e.host,
      hostName: SYNC_HOST_NAMES[e.host],
      name: pet.name,
      stage: pet.stage,
      ageDays: pet.ageDays,
      alive: pet.alive,
      sick: pet.sick,
      sleeping: pet.sleeping,
      hunger: Math.round(pet.hunger),
      happiness: Math.round(pet.happiness),
      energy: Math.round(pet.energy),
      health: Math.round(pet.health),
      savedAt: e.savedAt,
      pet: e.pet,
    });
  }
  return out;
}

/** "just now", "5 min ago", "3 h ago", "2 days ago". */
export function timeAgo(thenMs: number, nowMs: number): string {
  const min = Math.max(0, Math.floor((nowMs - thenMs) / 60_000));
  if (min < 1) { return "just now"; }
  if (min < 60) { return `${min} min ago`; }
  const h = Math.round(min / 60);
  if (h < 48) { return `${h} h ago`; }
  return `${Math.round(h / 24)} days ago`;
}

export type PetsResult =
  | { kind: "signed_out" }
  | { kind: "no_gist" }
  | { kind: "pets"; pets: IdePetView[] }
  | { kind: "error"; message: string; signedOut: boolean };

export interface PhoneLinkDeps {
  fetch: FetchFn;
  store: KeyValueStore;
  now?: () => number;
  /** Waits between device-flow polls (a fake in tests). */
  sleep?: (ms: number) => Promise<void>;
}

export class PhoneLink {
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private signInRun = 0;

  constructor(private readonly deps: PhoneLinkDeps) {
    this.now = deps.now ?? Date.now;
    this.sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  async isSignedIn(): Promise<boolean> {
    return parseLinkStore(await this.deps.store.get(LINK_KEY)) !== null;
  }

  /** Forget the token (it stays valid on GitHub until revoked there). */
  async signOut(): Promise<void> {
    this.signInRun++;
    await this.deps.store.set(LINK_KEY, "");
  }

  /** Stop a sign-in that's waiting for the code to be entered. */
  cancelSignIn(): void { this.signInRun++; }

  /**
   * Device flow: `onCode` gets the code to show; resolves when the user has
   * entered it at GitHub (true), or on failure/cancel with a message.
   */
  async signIn(onCode: (code: DeviceCode) => void): Promise<{ ok: true } | { ok: false; message: string | null }> {
    const run = ++this.signInRun;
    const start = await requestDeviceCode(this.deps.fetch);
    if (!start.ok) {
      return { ok: false, message: start.reason === "network" ? "Couldn't reach GitHub. Check your connection." : "GitHub sign-in isn't available right now. Try again later." };
    }
    onCode(start.code);
    let interval = start.code.interval;
    const deadline = this.now() + start.code.expiresIn * 1_000;
    while (this.now() < deadline) {
      await this.sleep(interval * 1_000);
      if (run !== this.signInRun) { return { ok: false, message: null }; }
      const poll = await pollDeviceToken(this.deps.fetch, start.code.deviceCode);
      if (run !== this.signInRun) { return { ok: false, message: null }; }
      switch (poll.status) {
        case "token":
          await this.deps.store.set(LINK_KEY, JSON.stringify({ token: poll.token, gistId: null } satisfies LinkStore));
          return { ok: true };
        case "pending": break;
        case "slow_down": interval = poll.interval; break;
        case "failed": return { ok: false, message: describeDeviceFlowError(poll.error) };
      }
    }
    return { ok: false, message: describeDeviceFlowError("expired_token") };
  }

  /** Read the IDE pets from the sync gist (GET only). */
  async loadPets(): Promise<PetsResult> {
    const link = parseLinkStore(await this.deps.store.get(LINK_KEY));
    if (link === null) { return { kind: "signed_out" }; }
    const r = await readSyncEntries({ fetch: this.deps.fetch, token: link.token, userAgent: "Codotchi-Mobile" }, link.gistId);
    if (!r.ok) {
      if (r.reason === "auth") {
        await this.deps.store.set(LINK_KEY, "");
        return { kind: "error", message: "Your GitHub sign-in has expired. Sign in again.", signedOut: true };
      }
      return { kind: "error", message: r.reason === "network" ? "Couldn't reach GitHub. Check your connection." : "GitHub didn't answer properly. Try again later.", signedOut: false };
    }
    if (r.gistId !== link.gistId) {
      await this.deps.store.set(LINK_KEY, JSON.stringify({ token: link.token, gistId: r.gistId } satisfies LinkStore));
    }
    const pets = idePetViews(r.entries);
    if (pets.length === 0) { return { kind: "no_gist" }; }
    return { kind: "pets", pets };
  }

  /**
   * Write the phone's pet to `codotchi-phone.json` (only that file; creates the
   * secret gist if there isn't one). Does nothing when signed out. A revoked
   * token signs the phone out; any other failure is left for the next try.
   */
  async publishPhonePet(pet: Record<string, unknown>, savedAt: number): Promise<"published" | "signed_out" | "failed"> {
    const link = parseLinkStore(await this.deps.store.get(LINK_KEY));
    if (link === null) { return "signed_out"; }
    const r = await publishSyncEntry(
      { fetch: this.deps.fetch, token: link.token, userAgent: "Codotchi-Mobile" },
      buildSyncEntry("phone", pet, savedAt),
      link.gistId,
    );
    if (!r.ok) {
      if (r.reason === "auth") { await this.deps.store.set(LINK_KEY, ""); return "signed_out"; }
      return "failed";
    }
    if (r.gistId !== link.gistId) {
      // Re-read: a sign-out while this was in flight must stay signed out.
      const now = parseLinkStore(await this.deps.store.get(LINK_KEY));
      if (now !== null && now.token === link.token) {
        await this.deps.store.set(LINK_KEY, JSON.stringify({ token: link.token, gistId: r.gistId } satisfies LinkStore));
      }
    }
    return "published";
  }
}

export interface PhonePublisherDeps {
  publish(pet: Record<string, unknown>, savedAt: number): Promise<unknown>;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

/**
 * Sends the phone's pet to the gist at most every SYNC_PUBLISH_INTERVAL_MS
 * after saves, with a trailing send so the last change goes out, and at once
 * when the app goes to the background (`flush`). One send at a time.
 */
export class PhonePublisher {
  private pending: { pet: Record<string, unknown>; savedAt: number } | null = null;
  private lastSentAt = -Infinity;
  private timer: unknown = null;
  private inFlight: Promise<void> = Promise.resolve();
  private readonly now: () => number;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;

  constructor(private readonly deps: PhonePublisherDeps) {
    this.now = deps.now ?? Date.now;
    this.setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = deps.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
  }

  /** The app saved this pet (serialised). */
  saved(pet: Record<string, unknown> | null, savedAt: number): void {
    if (pet === null) { return; }
    this.pending = { pet, savedAt };
    const wait = this.lastSentAt + SYNC_PUBLISH_INTERVAL_MS - this.now();
    if (wait <= 0) { void this.flush(); return; }
    if (this.timer === null) {
      this.timer = this.setTimer(() => { this.timer = null; void this.flush(); }, wait);
    }
  }

  /** Send what's waiting now (on pause, or when the interval is up). */
  flush(): Promise<void> {
    if (this.timer !== null) { this.clearTimer(this.timer); this.timer = null; }
    const next = this.pending;
    if (next === null) { return this.inFlight; }
    this.pending = null;
    this.lastSentAt = this.now();
    this.inFlight = this.inFlight.then(() => this.deps.publish(next.pet, next.savedAt)).then(() => undefined, () => undefined);
    return this.inFlight;
  }
}
