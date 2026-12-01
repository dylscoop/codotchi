/**
 * link.ts: "Link with your IDE", step 4a (read-only). The phone signs in with
 * GitHub (device flow, gist scope only) and shows the IDE pets that VS Code
 * and PyCharm write to the user's secret sync gist (core phoneLink.ts).
 *
 * View-only by design: this file only ever GETs from GitHub, never writes a
 * gist, and never touches the phone's own pet or save.
 *
 * No DOM and no Capacitor, so the Node tests run it with a fake fetch.
 */

import {
  type FetchFn,
  type DeviceCode,
  type SyncHost,
  readSyncEntries,
  requestDeviceCode,
  pollDeviceToken,
  describeDeviceFlowError,
  SYNC_HOST_NAMES,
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
}

/**
 * The IDE pets exactly as each IDE last saved them (shown with "last seen").
 * Not caught up: the IDE closed-laptop rule takes its full loss within minutes,
 * so it would show an open IDE's pet far worse than it is.
 */
export function idePetViews(entries: { host: SyncHost; savedAt: number; pet: Record<string, unknown> }[]): IdePetView[] {
  const out: IdePetView[] = [];
  for (const e of entries) {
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
    if (r.gistId === null || r.entries.length === 0) { return { kind: "no_gist" }; }
    return { kind: "pets", pets: idePetViews(r.entries) };
  }
}
