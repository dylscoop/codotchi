/**
 * leaderboard.ts — the GitHub leaderboard on the phone, as the IDEs have it:
 * sign in, put a living pet on the live board (pushed every
 * LIVE_PUSH_INTERVAL_MS while the app is open), see its rank, submit a dead
 * pet's score, delete a finished entry, and withdraw a run that went
 * deathless. The issues come from core leaderboardClient.ts, signed with the
 * key the build injects (integrity.ts), so they match VS Code's.
 *
 * It uses the phone's GitHub sign-in (link.ts PhoneLink, which asks for
 * PHONE_SIGN_IN_SCOPE). A token from before the leaderboard (gist only) gets a
 * 404 when it opens an issue: that's "sign in again", not an error.
 *
 * No Capacitor imports: storage, fetch, dialogs and the clock are passed in,
 * so it can be tested in Node.
 */

import type { PetState } from "./gameEngine.js";
import type { LeaderboardView } from "./stateView.js";
import { leaderboardBlockedReason, leaderboardKeyAvailable } from "./integrity.js";
import { isDeathlessPet } from "./gameEngine.js";
import {
  LEADERBOARD_PAGES_URL, LEADERBOARD_SCORES_JSON_URL, LEADERBOARD_LIVE_JSON_URL, RANK_CACHE_TTL_MS,
  buildScoreIssue, buildLiveIssue, buildDeleteIssue, computeLiveRank, postLeaderboardIssue,
  type LeaderboardFetch, type LeaderboardIssue,
} from "./leaderboardClient.js";

/** Preferences key for the leaderboard state (apart from the pet save). */
export const LEADERBOARD_KEY_STORE = "codotchi.leaderboard";
/** How often a subscribed living pet is pushed to the live board while the app is open. */
export const LIVE_PUSH_INTERVAL_MS = 30 * 60_000;
const USER_AGENT = "Codotchi-Mobile";

interface Saved {
  username: string | null;
  liveSubscribed: boolean;
  lastPushedAt: number;
  authExpired: boolean;
  /** spawnedAt of runs whose withdrawal still has to be sent. */
  withdrawals: number[];
}

const EMPTY: Saved = { username: null, liveSubscribed: false, lastPushedAt: 0, authExpired: false, withdrawals: [] };

/** The fetch the leaderboard needs: issue POSTs, GET /user and the two JSON files. */
export type PhoneLeaderboardFetch = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string; cache?: "no-store" }) =>
  Promise<{ ok: boolean; status: number; headers?: { get(name: string): string | null }; json(): Promise<unknown>; text(): Promise<string> }>;

export interface PhoneLeaderboardDeps {
  store: { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void> };
  fetch: PhoneLeaderboardFetch;
  /** The phone's GitHub token (PhoneLink), or null when signed out. */
  token(): Promise<string | null>;
  /** Start GitHub sign-in (the IDE pets screen); it calls signedIn() when done. */
  startSignIn(): void;
  /** Post a message to the webview (sidebar.js handles the leaderboard_* results). */
  post(message: Record<string, unknown>): void;
  /** Re-send the state so the webview shows new rank or sign-in details. */
  refresh(): void;
  /** Ask a yes/no question. */
  confirm(text: string): Promise<boolean>;
  /** Ask the user to type the pet's name; true when it matches. */
  confirmName(petName: string): Promise<boolean>;
  toast(text: string): void;
  openUrl(url: string): void;
  devMode(): boolean;
  /** This install's id (the save's writerId): the live entry's petRunId. */
  petRunId(): string;
  /** The app's version, X.Y.Z (the workflows reject anything else). */
  clientVersion: string;
  now(): number;
}

type User = { ok: true; token: string; username: string } | { ok: false; reason: "no_session" | "auth" | "network" | "api" };

export class PhoneLeaderboard {
  private saved: Saved = { ...EMPTY };
  private rank: { rank: number; total: number; at: number } | null = null;
  private readonly inFlight = new Set<number>();

  constructor(private readonly deps: PhoneLeaderboardDeps) {}

  async load(): Promise<void> {
    try {
      const raw = JSON.parse((await this.deps.store.get(LEADERBOARD_KEY_STORE)) ?? "{}") as Partial<Saved>;
      this.saved = {
        username: typeof raw.username === "string" ? raw.username : null,
        liveSubscribed: raw.liveSubscribed === true,
        lastPushedAt: typeof raw.lastPushedAt === "number" ? raw.lastPushedAt : 0,
        authExpired: raw.authExpired === true,
        withdrawals: Array.isArray(raw.withdrawals) ? raw.withdrawals.filter((n): n is number => typeof n === "number") : [],
      };
    } catch { this.saved = { ...EMPTY }; }
  }

  private async persist(): Promise<void> {
    await this.deps.store.set(LEADERBOARD_KEY_STORE, JSON.stringify(this.saved));
  }

  get subscribed(): boolean { return this.saved.liveSubscribed; }

  /** The leaderboard part of the stateUpdate (stateView.ts LeaderboardView). */
  view(state: PetState): LeaderboardView {
    const liveSubscribed = !isDeathlessPet(state) && this.saved.liveSubscribed;
    if (liveSubscribed && state.alive) { void this.fetchRank(state); }
    return {
      keyAvailable: leaderboardKeyAvailable(),
      liveSubscribed,
      liveLastPushedAt: this.saved.lastPushedAt,
      liveRank: this.rank?.rank ?? null,
      liveTotalScores: this.rank?.total ?? null,
      githubUsername: this.saved.username,
      authExpired: this.saved.authExpired,
      withdrawalPending: isDeathlessPet(state) && this.saved.withdrawals.includes(state.spawnedAt),
    };
  }

  /** The GitHub login for the phone's token. */
  private async user(): Promise<User> {
    const token = await this.deps.token();
    if (!token) { return { ok: false, reason: "no_session" }; }
    try {
      const res = await this.deps.fetch("https://api.github.com/user", {
        headers: { "Authorization": `token ${token}`, "Accept": "application/json", "User-Agent": USER_AGENT },
        cache: "no-store",
      });
      if (res.status === 401 || res.status === 403) { return { ok: false, reason: "auth" }; }
      if (!res.ok) { return { ok: false, reason: "api" }; }
      const login = String(((await res.json()) as { login?: unknown }).login ?? "");
      return login ? { ok: true, token, username: login } : { ok: false, reason: "api" };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  private async signedInAs(username: string): Promise<void> {
    this.saved.username = username;
    this.saved.authExpired = false;
    await this.persist();
  }

  private async expired(): Promise<void> {
    this.saved.username = null;
    this.saved.authExpired = true;
    await this.persist();
    this.deps.refresh();
  }

  private describe(u: Extract<User, { ok: false }>): string {
    switch (u.reason) {
      case "no_session": return "Sign in with GitHub first.";
      case "auth": return "Your GitHub sign-in has expired. Sign in again.";
      case "network": return "Couldn't reach GitHub. Check your connection.";
      default: return "GitHub didn't answer properly. Try again later.";
    }
  }

  /** Open an issue; a 401/403/404 means the sign-in can't open issues (expired, or from before the leaderboard). */
  private async post(token: string, issue: LeaderboardIssue): Promise<string | null> {
    const r = await postLeaderboardIssue(this.deps.fetch as unknown as LeaderboardFetch, token, USER_AGENT, issue);
    if (r.ok) { return null; }
    if (r.reason === "auth") { await this.expired(); return "Sign in to GitHub again to use the leaderboard."; }
    if (r.reason === "network") { return "Couldn't reach GitHub. Check your connection."; }
    return `GitHub refused it (HTTP ${r.status}). Try again later.`;
  }

  /** The Sign in button: sign in on the IDE pets screen if needed, then resolve the login. */
  async signIn(): Promise<void> {
    const u = await this.user();
    if (u.ok) {
      await this.signedInAs(u.username);
      this.deps.post({ type: "leaderboard_sign_in_result", username: u.username });
      this.deps.refresh();
      return;
    }
    if (u.reason === "network" || u.reason === "api") {
      this.deps.post({ type: "leaderboard_sign_in_result", username: null, error: this.describe(u) });
      return;
    }
    this.deps.post({ type: "leaderboard_sign_in_result", username: null });
    this.deps.startSignIn();
  }

  /** PhoneLink finished a sign-in: pick up the login without asking again. */
  async signedIn(): Promise<void> {
    const u = await this.user();
    if (u.ok) { await this.signedInAs(u.username); this.deps.refresh(); }
  }

  /** The live board toggle. Subscribing pushes the pet at once. */
  async toggleSubscribe(state: PetState | null): Promise<void> {
    this.saved.liveSubscribed = !this.saved.liveSubscribed;
    await this.persist();
    if (this.saved.liveSubscribed && state !== null && state.alive) { await this.pushLive(state, true); }
    this.deps.refresh();
  }

  /** Push a living pet to the live board when it's due (or now, with `force`). */
  async pushLive(state: PetState, force = false): Promise<void> {
    if (!this.saved.liveSubscribed || !state.alive || isDeathlessPet(state)) { return; }
    if (!force && this.deps.now() - this.saved.lastPushedAt < LIVE_PUSH_INTERVAL_MS - 5_000) { return; }
    if (leaderboardBlockedReason(state, this.deps.devMode()) !== null) { return; }
    const u = await this.user();
    if (!u.ok) {
      if (u.reason === "auth") { await this.expired(); }
      if (force && u.reason === "no_session") { this.deps.startSignIn(); }
      return;
    }
    await this.signedInAs(u.username);
    const failed = await this.post(u.token, buildLiveIssue(state, u.username, this.deps.petRunId(), this.deps.clientVersion, this.deps.now()));
    if (failed === null) {
      this.saved.lastPushedAt = this.deps.now();
      await this.persist();
      this.deps.refresh();
    } else if (force) {
      this.deps.toast(failed);
    }
  }

  private async fetchRank(state: PetState): Promise<void> {
    const now = this.deps.now();
    if (this.rank && now - this.rank.at < RANK_CACHE_TTL_MS) { return; }
    this.rank = { rank: this.rank?.rank ?? 0, total: this.rank?.total ?? 0, at: now };   // one fetch at a time
    try {
      const headers = { "Accept": "application/json", "User-Agent": USER_AGENT };
      const [scores, live] = await Promise.all([
        this.deps.fetch(`${LEADERBOARD_SCORES_JSON_URL}?t=${now}`, { headers, cache: "no-store" }),
        this.deps.fetch(`${LEADERBOARD_LIVE_JSON_URL}?t=${now}`, { headers, cache: "no-store" }).catch(() => null),
      ]);
      if (!scores.ok) { this.rank = null; return; }
      const liveJson: unknown = live?.ok ? await live.json().catch(() => []) : [];
      this.rank = { ...computeLiveRank(await scores.json(), liveJson, state.ageDays, state.stage, state.spawnedAt, now), at: now };
      this.deps.refresh();
    } catch {
      this.rank = null;
    }
  }

  /** Submit to Leaderboard on the death screen: type the pet's name to confirm. */
  async submit(state: PetState | null): Promise<void> {
    const result = (status: string, message?: string): void => { this.deps.post({ type: "leaderboard_submit_result", status, message }); };
    if (state === null || state.alive) { result("error", "No finished run to submit."); return; }
    const blocked = leaderboardBlockedReason(state, this.deps.devMode());
    if (blocked !== null) { result("error", blocked); return; }
    const u = await this.user();
    if (!u.ok) {
      if (u.reason === "no_session") { result("cancelled"); this.deps.startSignIn(); return; }
      if (u.reason === "auth") { await this.expired(); }
      result("error", this.describe(u));
      return;
    }
    await this.signedInAs(u.username);
    if (!(await this.deps.confirmName(state.name))) { result("cancelled"); return; }
    const failed = await this.post(u.token, buildScoreIssue(state, u.username, this.deps.clientVersion, this.deps.now()));
    if (failed === null) { result("success"); } else { result("error", failed); }
  }

  /** A pet on the live board died: offer to submit it (nothing is sent without a yes). */
  async offerSubmit(state: PetState): Promise<void> {
    if (!this.saved.liveSubscribed || state.alive) { return; }
    if (leaderboardBlockedReason(state, this.deps.devMode()) !== null) { return; }
    if (!(await this.deps.confirm(`${state.name} has died. Submit this run to the Codotchi leaderboard?`))) { return; }
    const u = await this.user();
    if (!u.ok) {
      if (u.reason === "auth") { await this.expired(); }
      this.deps.toast("Couldn't submit. Sign in and use Submit to Leaderboard on this screen.");
      return;
    }
    const failed = await this.post(u.token, buildScoreIssue(state, u.username, this.deps.clientVersion, this.deps.now()));
    this.deps.toast(failed ?? `${state.name} was submitted. It will appear on the leaderboard in a few minutes.`);
  }

  /** Delete my entry, on the death screen. */
  async deleteEntry(state: PetState | null): Promise<void> {
    const result = (status: string, message?: string): void => { this.deps.post({ type: "leaderboard_delete_result", status, message }); };
    if (state === null || state.alive) { result("error", "No finished run to delete."); return; }
    const u = await this.user();
    if (!u.ok) {
      if (u.reason === "no_session") { result("cancelled"); this.deps.startSignIn(); return; }
      if (u.reason === "auth") { await this.expired(); }
      result("error", this.describe(u));
      return;
    }
    await this.signedInAs(u.username);
    const failed = await this.post(u.token, buildDeleteIssue(state, u.username, false));
    if (failed === null) { result("success"); } else { result("error", failed); }
  }

  /** The pet just went deathless: take its run off the live board (retried from its button). */
  async withdraw(state: PetState): Promise<void> {
    if (this.inFlight.has(state.spawnedAt)) { return; }
    this.inFlight.add(state.spawnedAt);
    const report = (status: string, message: string): void => {
      this.deps.post({ type: "leaderboard_withdrawal_result", spawnedAt: state.spawnedAt, status, message });
    };
    try {
      if (!this.saved.withdrawals.includes(state.spawnedAt)) { this.saved.withdrawals.push(state.spawnedAt); await this.persist(); }
      report("pending", "Requesting leaderboard removal…");
      const u = await this.user();
      if (!u.ok) {
        if (u.reason === "auth") { await this.expired(); }
        report("error", u.reason === "no_session" ? "If this pet was listed, sign in with the GitHub account that posted it and retry." : this.describe(u));
        return;
      }
      const failed = await this.post(u.token, buildDeleteIssue(state, u.username, true));
      if (failed !== null) { report("error", failed); return; }
      this.saved.withdrawals = this.saved.withdrawals.filter((n) => n !== state.spawnedAt);
      await this.persist();
      report("success", "Removal requested. The leaderboard may take a moment to update.");
    } finally {
      this.inFlight.delete(state.spawnedAt);
      this.deps.refresh();
    }
  }

  isWithdrawalPending(state: PetState): boolean {
    return isDeathlessPet(state) && this.saved.withdrawals.includes(state.spawnedAt);
  }

  openPage(): void { this.deps.openUrl(LEADERBOARD_PAGES_URL); }

  /** A webview command for the leaderboard; false when it isn't one. */
  handle(command: string, state: PetState | null): boolean {
    switch (command) {
      case "sign_in_leaderboard": void this.signIn(); return true;
      case "toggle_live_subscribe": void this.toggleSubscribe(state); return true;
      case "submit_leaderboard": void this.submit(state); return true;
      case "delete_leaderboard_entry": void this.deleteEntry(state); return true;
      case "open_leaderboard_url": this.openPage(); return true;
      case "retry_leaderboard_withdrawal":
        if (state !== null && this.isWithdrawalPending(state)) { void this.withdraw(state); }
        return true;
      default: return false;
    }
  }
}
