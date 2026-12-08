// GENERATED from packages/core/src/phoneLink.ts by scripts/sync-core.mjs — do not edit here.
// Edit packages/core/src/phoneLink.ts, then run: node scripts/sync-core.mjs
/**
 * phoneLink.ts: linking the IDE pets with the phone app through a secret
 * GitHub Gist on the user's own account.
 *
 * Step 1 is read-only for the phone:
 *  - each IDE (when the user turns "Link with the phone app" on) writes its
 *    own file in the gist: `codotchi-vscode.json`, `codotchi-pycharm.json`.
 *    It only ever writes its own file, and never reads anything back, so the
 *    IDE pet can't be changed by the link.
 *  - the phone signs in with GitHub (device flow) and reads those files to show
 *    the IDE pets, view-only.
 *
 * Step 2 ("bring to phone"): the phone can copy an IDE pet into itself as a
 * new local pet (the IDE pet is untouched), and it writes its own pet to its
 * own file, `codotchi-phone.json`, the same way.
 *
 * Step 3 (Sync, a button on each side): the phone links one IDE pet, and a
 * Sync on either side compares the two copies of that pet (`decideSync`). The
 * copy played with last wins: the other side takes it (after a backup), or
 * sends its own so the other side can take it on its next Sync. Each host
 * still only ever writes its own file; a host only replaces its pet through
 * Sync, pressed or automatic (auto-sync runs Sync quietly on start-up, on
 * focus or resume, and every SYNC_PULL_INTERVAL_MS, and acts only on "take";
 * the first take asks). A leaderboard (not deathless) IDE pet syncs both ways
 * too, but every phone pet is deathless, so taking the phone's copy turns the
 * IDE pet deathless and withdraws it from the leaderboard: the IDE always asks
 * first (`leaderboardTakeAskText`), even for an auto-sync.
 *
 * Browser-safe: no Node imports, fetch is injected. The phone needs native
 * HTTP for the device-flow endpoints (github.com has no CORS); api.github.com
 * is fine from anywhere.
 */

/** The OAuth app the PyCharm plugin's GitHub sign-in already uses (device flow enabled). */
export const CODOTCHI_GITHUB_CLIENT_ID = "Ov23lilG4ngpe3lHdC88";

/** Only gists: the token can't touch repositories or the profile. */
export const PHONE_LINK_SCOPE = "gist";

/** How the gist is found again: by this description. */
export const SYNC_GIST_DESCRIPTION = "Codotchi pet sync (written by the Codotchi IDE plugins; safe to delete)";

export const SYNC_SCHEMA = 1;

export type SyncHost = "vscode" | "pycharm" | "phone";

/** Each host writes only its own file, so no two can overwrite each other. */
export const SYNC_FILES: Record<SyncHost, string> = {
  vscode: "codotchi-vscode.json",
  pycharm: "codotchi-pycharm.json",
  phone: "codotchi-phone.json",
};

export const SYNC_HOST_NAMES: Record<SyncHost, string> = { vscode: "VS Code", pycharm: "PyCharm", phone: "the phone app" };

/** The hosts whose pets the phone lists as "IDE pets". */
export const IDE_SYNC_HOSTS: readonly SyncHost[] = ["vscode", "pycharm"];

/** A host writes at most this often (plus once when the window loses focus or the app closes). */
export const SYNC_PUBLISH_INTERVAL_MS = 2 * 60_000;

/**
 * Auto-sync: while the link is on, each side quietly runs Sync on start-up,
 * when it comes back to the front (window focus, app resume), and at most this
 * often while it's in the front. It only acts on "take".
 */
export const SYNC_PULL_INTERVAL_MS = 2 * 60_000;

/** A focus or resume auto-sync is skipped if one ran less than this long ago. */
export const SYNC_PULL_MIN_GAP_MS = 15_000;

/** Is an auto-sync due? `lastRunMs` is 0 before the first one. */
export function autoSyncDue(nowMs: number, lastRunMs: number, gapMs: number): boolean {
  return lastRunMs <= 0 || nowMs - lastRunMs >= gapMs;
}

/** One IDE's pet, as written to its gist file. */
export interface SyncEntry {
  schema: number;
  host: SyncHost;
  /** When the IDE saved this pet (ms): the phone catches up from here. */
  savedAt: number;
  /** The serialised PetState (the same JSON as the IDE's state file). */
  pet: Record<string, unknown>;
  /**
   * When the user last did something with this pet on this host (ms): Sync's
   * "played with last". Missing in entries from older builds (savedAt is used).
   */
  playedAt?: number;
}

export function buildSyncEntry(host: SyncHost, pet: Record<string, unknown>, savedAt: number, playedAt?: number): SyncEntry {
  return playedAt !== undefined && Number.isFinite(playedAt)
    ? { schema: SYNC_SCHEMA, host, savedAt, pet, playedAt }
    : { schema: SYNC_SCHEMA, host, savedAt, pet };
}

/** Parse a gist file's content, or null if it isn't a usable entry. */
export function parseSyncEntry(text: string | null | undefined): SyncEntry | null {
  if (typeof text !== "string") { return null; }
  let d: unknown;
  try { d = JSON.parse(text); } catch { return null; }
  if (typeof d !== "object" || d === null) { return null; }
  const e = d as Partial<SyncEntry>;
  if (e.schema !== SYNC_SCHEMA) { return null; }
  if (typeof e.host !== "string" || !Object.prototype.hasOwnProperty.call(SYNC_FILES, e.host)) { return null; }
  if (typeof e.savedAt !== "number" || !Number.isFinite(e.savedAt)) { return null; }
  if (typeof e.pet !== "object" || e.pet === null) { return null; }
  return buildSyncEntry(e.host, e.pet, e.savedAt, typeof e.playedAt === "number" ? e.playedAt : undefined);
}

// ── Sync: the copy played with last wins

/** When a copy was last played with: its playedAt, else when it was saved. */
export function syncPlayedAt(entry: { savedAt: number; playedAt?: number }): number {
  return typeof entry.playedAt === "number" && Number.isFinite(entry.playedAt) ? entry.playedAt : entry.savedAt;
}

/** Two serialised pets are the same pet when they hatched at the same moment as the same species. */
export function isSameSyncPet(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  return typeof a.spawnedAt === "number" && a.spawnedAt > 0 && a.spawnedAt === b.spawnedAt
    && typeof a.spriteType === "string" && a.spriteType === b.spriteType;
}

/** A serialised pet that's on the leaderboard track (not deathless): taking the phone's copy ends that. */
export function isLeaderboardSyncPet(pet: Record<string, unknown>): boolean {
  return pet.leaderboardIneligible !== "deathless";
}

/**
 * What a Sync does on this host:
 *  - "none": the other side has no pet in the gist yet; send ours.
 *  - "different": the other side has a different pet; nothing is replaced.
 *  - "take": the other copy was played with later; replace ours with it.
 *  - "send": ours is the same age or newer; send it for the other side.
 */
export type SyncDecision = "none" | "different" | "take" | "send";

export interface SyncSide { pet: Record<string, unknown> | null; savedAt: number; playedAt?: number }

/**
 * Decide a Sync. A host with no pet takes the other one only through "Bring to
 * phone", not Sync, so that's "different".
 */
export function decideSync(local: SyncSide, remote: SyncEntry | null): SyncDecision {
  if (remote === null) { return "none"; }
  if (local.pet === null || !isSameSyncPet(local.pet, remote.pet)) { return "different"; }
  if (syncPlayedAt(remote) <= syncPlayedAt(local)) { return "send"; }
  return "take";
}

/**
 * What a Sync tells the user (every host uses this wording; PyCharm's
 * PhoneSync.kt copies it). `petName` is this host's pet, `other` the other
 * side ("the phone", "VS Code", "PyCharm"), `side` where the Sync ran.
 */
export function syncResultText(d: SyncDecision, petName: string, other: string, side: "ide" | "phone"): string {
  switch (d) {
    case "none":
      return `${capitalise(other)} hasn't shared a pet yet. ${petName} was sent, so you can sync it from there.`;
    case "different":
      return side === "ide"
        ? `The phone has a different pet. On the phone, open IDE pets and bring ${petName} over first.`
        : `Your phone pet isn't the one you linked. Bring it over from IDE pets first.`;
    case "take":
      return `${petName} is up to date with ${other}.`;
    case "send":
      return `${petName} here is the newest, and it's been sent. Press Sync in ${other} to bring it there.`;
  }
}

/** What an auto-sync says after it took the other side's newer copy. */
export function syncAutoText(petName: string, other: string): string {
  return `${petName} was updated from ${other}.`;
}

/**
 * Asked before an IDE takes the phone's copy of a leaderboard pet (every time,
 * auto-sync included): the copy is deathless, so the pet leaves the leaderboard.
 */
export function leaderboardTakeAskText(petName: string, ide: string): string {
  return `The phone has a newer ${petName}. Phone pets can't die, so using that copy takes ${petName} off the leaderboard for good. Replace ${petName} in ${ide} with it? A backup of your save is kept.`;
}

/** The first auto-sync that would replace the pet asks first (later ones don't). */
export function syncAutoAskText(petName: string, other: string): string {
  return `${capitalise(other)} has a newer ${petName}. Use that copy here? A backup of this one is kept.`;
}

const capitalise = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

// ── GitHub API

export type FetchFn = (url: string, init?: {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}) => Promise<{ ok: boolean; status: number; json(): Promise<unknown>; text(): Promise<string> }>;

export interface GistApi {
  fetch: FetchFn;
  token: string;
  /** e.g. "Codotchi-VSCode". */
  userAgent: string;
}

export type LinkFailure = "auth" | "network" | "api";
export type LinkResult<T> = ({ ok: true } & T) | { ok: false; reason: LinkFailure; status?: number };

const API = "https://api.github.com";

async function call(api: GistApi, method: string, path: string, body?: unknown):
  Promise<{ ok: true; data: unknown } | { ok: false; reason: LinkFailure; status?: number }> {
  let res: Awaited<ReturnType<FetchFn>>;
  try {
    res = await api.fetch(API + path, {
      method,
      headers: {
        "Authorization": `Bearer ${api.token}`,
        "Accept": "application/vnd.github+json",
        "User-Agent": api.userAgent,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    return { ok: false, reason: "network" };
  }
  if (res.status === 401) { return { ok: false, reason: "auth", status: 401 }; }
  if (!res.ok) { return { ok: false, reason: "api", status: res.status }; }
  try { return { ok: true, data: await res.json() }; } catch { return { ok: false, reason: "api", status: res.status }; }
}

interface GistSummary { id?: unknown; description?: unknown; files?: Record<string, { content?: unknown; truncated?: unknown; raw_url?: unknown }> }

/** Look through the user's gists (newest first, up to 300) for the sync gist. */
export async function findSyncGist(api: GistApi): Promise<LinkResult<{ gistId: string | null }>> {
  for (let page = 1; page <= 3; page++) {
    const r = await call(api, "GET", `/gists?per_page=100&page=${page}`);
    if (!r.ok) { return r; }
    const list = Array.isArray(r.data) ? (r.data as GistSummary[]) : [];
    const hit = list.find((g) => g.description === SYNC_GIST_DESCRIPTION && typeof g.id === "string");
    if (hit) { return { ok: true, gistId: hit.id as string }; }
    if (list.length < 100) { break; }
  }
  return { ok: true, gistId: null };
}

/**
 * Write one IDE's entry: PATCH its own file in the known gist, else find the
 * gist, else create it (secret). Returns the gist id to remember.
 */
export async function publishSyncEntry(api: GistApi, entry: SyncEntry, knownGistId: string | null):
  Promise<LinkResult<{ gistId: string }>> {
  const files = { [SYNC_FILES[entry.host]]: { content: JSON.stringify(entry) } };
  let gistId = knownGistId;
  if (gistId !== null) {
    const r = await call(api, "PATCH", `/gists/${gistId}`, { files });
    if (r.ok) { return { ok: true, gistId }; }
    if (r.status !== 404) { return r; }
    gistId = null; // deleted by the user: find or make a new one
  }
  const found = await findSyncGist(api);
  if (!found.ok) { return found; }
  if (found.gistId !== null) {
    const r = await call(api, "PATCH", `/gists/${found.gistId}`, { files });
    return r.ok ? { ok: true, gistId: found.gistId } : r;
  }
  const created = await call(api, "POST", "/gists", { description: SYNC_GIST_DESCRIPTION, public: false, files });
  if (!created.ok) { return created; }
  const id = (created.data as GistSummary).id;
  return typeof id === "string" ? { ok: true, gistId: id } : { ok: false, reason: "api" };
}

/** Read every entry (IDEs and phone) from the sync gist. `gistId: null` means nothing has written one yet. */
export async function readSyncEntries(api: GistApi, knownGistId: string | null):
  Promise<LinkResult<{ gistId: string | null; entries: SyncEntry[] }>> {
  let gistId = knownGistId;
  if (gistId === null) {
    const found = await findSyncGist(api);
    if (!found.ok) { return found; }
    if (found.gistId === null) { return { ok: true, gistId: null, entries: [] }; }
    gistId = found.gistId;
  }
  const r = await call(api, "GET", `/gists/${gistId}`);
  if (!r.ok) {
    return r.status === 404 && knownGistId !== null ? readSyncEntries(api, null) : r;
  }
  const files = (r.data as GistSummary).files ?? {};
  const entries: SyncEntry[] = [];
  for (const host of Object.keys(SYNC_FILES) as SyncHost[]) {
    const f = files[SYNC_FILES[host]];
    if (!f) { continue; }
    let content = typeof f.content === "string" ? f.content : null;
    // GitHub truncates file content over 1 MB in this response.
    if ((f.truncated === true || content === null) && typeof f.raw_url === "string") {
      try {
        const raw = await api.fetch(f.raw_url, { headers: { "Authorization": `Bearer ${api.token}`, "User-Agent": api.userAgent } });
        content = raw.ok ? await raw.text() : null;
      } catch { content = null; }
    }
    const entry = parseSyncEntry(content);
    if (entry !== null && entry.host === host) { entries.push(entry); }
  }
  return { ok: true, gistId, entries };
}

// ── GitHub device flow (the phone signs in with a code typed at github.com/login/device)

export interface DeviceCode {
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  /** Seconds between polls. */
  interval: number;
  /** Seconds until the code expires. */
  expiresIn: number;
}

const FORM = { "Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded" };

export async function requestDeviceCode(fetchFn: FetchFn, clientId = CODOTCHI_GITHUB_CLIENT_ID, scope = PHONE_LINK_SCOPE):
  Promise<LinkResult<{ code: DeviceCode }>> {
  let res: Awaited<ReturnType<FetchFn>>;
  try {
    res = await fetchFn("https://github.com/login/device/code", {
      method: "POST", headers: FORM,
      body: `client_id=${encodeURIComponent(clientId)}&scope=${encodeURIComponent(scope)}`,
    });
  } catch { return { ok: false, reason: "network" }; }
  if (!res.ok) { return { ok: false, reason: "api", status: res.status }; }
  const d = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (typeof d.device_code !== "string" || typeof d.user_code !== "string") { return { ok: false, reason: "api" }; }
  return {
    ok: true,
    code: {
      deviceCode: d.device_code,
      userCode: d.user_code,
      verificationUri: typeof d.verification_uri === "string" ? d.verification_uri : "https://github.com/login/device",
      interval: typeof d.interval === "number" ? d.interval : 5,
      expiresIn: typeof d.expires_in === "number" ? d.expires_in : 900,
    },
  };
}

export type DevicePoll =
  | { status: "token"; token: string }
  | { status: "pending" }
  | { status: "slow_down"; interval: number }
  | { status: "failed"; error: string };

/** One poll of the device flow; the caller waits `interval` seconds between polls. */
export async function pollDeviceToken(fetchFn: FetchFn, deviceCode: string, clientId = CODOTCHI_GITHUB_CLIENT_ID): Promise<DevicePoll> {
  let res: Awaited<ReturnType<FetchFn>>;
  try {
    res = await fetchFn("https://github.com/login/oauth/access_token", {
      method: "POST", headers: FORM,
      body: `client_id=${encodeURIComponent(clientId)}&device_code=${encodeURIComponent(deviceCode)}` +
        "&grant_type=urn:ietf:params:oauth:grant-type:device_code",
    });
  } catch { return { status: "pending" }; } // a network blip: try again next interval
  const d = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (typeof d.access_token === "string" && d.access_token) { return { status: "token", token: d.access_token }; }
  switch (d.error) {
    case "authorization_pending": return { status: "pending" };
    case "slow_down": return { status: "slow_down", interval: typeof d.interval === "number" ? d.interval : 10 };
    default: return { status: "failed", error: typeof d.error === "string" ? d.error : `http_${res.status}` };
  }
}

/** User-facing text for a device-flow failure (same wording as PyCharm's describeDeviceFlowError). */
export function describeDeviceFlowError(error: string): string {
  switch (error) {
    case "access_denied": return "GitHub sign-in was cancelled.";
    case "expired_token": return "The sign-in code expired. Try again.";
    default: return `GitHub sign-in failed (${error}). Try again.`;
  }
}
