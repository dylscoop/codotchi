// GENERATED from packages/core/src/leaderboardClient.ts by scripts/sync-core.mjs — do not edit here.
// Edit packages/core/src/leaderboardClient.ts, then run: node scripts/sync-core.mjs
/**
 * leaderboardClient.ts — what a host sends to the GitHub leaderboard, with no
 * host APIs: the signed score, live and delete issues, the live rank, and the
 * issue POST itself (fetch is passed in). VS Code (sidebarProvider.ts) and the
 * phone app (mobile/src/leaderboard.ts) both use it; PyCharm mirrors it in
 * Kotlin. The workflows in .github/workflows read these issues, so their
 * titles and JSON bodies must not change shape.
 */

import type { PetState } from "./gameEngine.js";
import { signSubmission } from "./integrity.js";

export const LEADERBOARD_REPO_OWNER = "dylscoop";
export const LEADERBOARD_REPO_NAME = "codotchi";
export const LEADERBOARD_PAGES_URL = `https://${LEADERBOARD_REPO_OWNER}.github.io/${LEADERBOARD_REPO_NAME}/leaderboard/`;
export const LEADERBOARD_ISSUES_URL = `https://api.github.com/repos/${LEADERBOARD_REPO_OWNER}/${LEADERBOARD_REPO_NAME}/issues`;
export const LEADERBOARD_SCORES_JSON_URL =
  `https://raw.githubusercontent.com/${LEADERBOARD_REPO_OWNER}/${LEADERBOARD_REPO_NAME}/leaderboard/leaderboard/scores.json`;
export const LEADERBOARD_LIVE_JSON_URL =
  `https://raw.githubusercontent.com/${LEADERBOARD_REPO_OWNER}/${LEADERBOARD_REPO_NAME}/leaderboard/leaderboard/live.json`;
/** GitHub scopes the leaderboard needs: the user's login, and opening issues. */
export const LEADERBOARD_GITHUB_SCOPES = ["read:user", "public_repo"];
/** Live entries older than this don't count towards the rank (as leaderboard/index.html). */
export const LIVE_STALE_MS = 7 * 24 * 60 * 60 * 1000;
/** The live rank is fetched at most this often. */
export const RANK_CACHE_TTL_MS = 5 * 60 * 1000;

export interface LeaderboardIssue { title: string; body: string }

/** The signed [Leaderboard] issue for a dead pet. The workflow rejects any issue whose signature doesn't match. */
export function buildScoreIssue(state: PetState, username: string, clientVersion: string, now: number = Date.now()): LeaderboardIssue {
  const diedAt = state.diedAt || now;
  const scoreData = {
    schemaVersion: 2,
    githubUsername: username,
    petName:        state.name,
    ageDays:        state.ageDays,
    stage:          state.stage,
    petType:        state.petType,
    spawnedAt:      state.spawnedAt,
    diedAt,
    clientVersion,
    sig: signSubmission({
      kind: "score", githubUsername: username, petName: state.name, ageDays: state.ageDays,
      stage: state.stage, petType: state.petType, spawnedAt: state.spawnedAt, at: diedAt,
      petRunId: "", clientVersion,
    }),
  };
  return {
    title: `[Leaderboard] ${state.name} (${state.petType}) lived ${state.ageDays}d — @${username}`,
    body:  `Leaderboard submission.\n\n\`\`\`json\n${JSON.stringify(scoreData, null, 2)}\n\`\`\``,
  };
}

/**
 * The signed [Live] issue for a living pet. The process-leaderboard-live
 * workflow upserts it into live.json, then closes the issue.
 *
 * @param petRunId - This install's id (VS Code's machineId, the phone's writer id).
 */
export function buildLiveIssue(state: PetState, username: string, petRunId: string, clientVersion: string,
                               updatedAt: number = Date.now()): LeaderboardIssue {
  const entry = {
    schemaVersion: 2,
    username,
    petName:   state.name,
    petRunId,
    spawnedAt: state.spawnedAt,
    ageDays:   state.ageDays,
    stage:     state.stage,
    petType:   state.petType,
    updatedAt,
    clientVersion,
    sig: signSubmission({
      kind: "live", githubUsername: username, petName: state.name, ageDays: state.ageDays,
      stage: state.stage, petType: state.petType, spawnedAt: state.spawnedAt, at: updatedAt,
      petRunId, clientVersion,
    }),
  };
  return {
    title: `[Live] ${username} — ${state.name} (${state.ageDays}d ${state.stage})`,
    body:  JSON.stringify(entry),
  };
}

/** A [Leaderboard Delete] issue: delete a finished entry, or withdraw a run that went deathless. */
export function buildDeleteIssue(state: PetState, username: string, withdraw: boolean): LeaderboardIssue {
  const deleteData = {
    schemaVersion: 1,
    githubUsername: username,
    petRunId: state.spawnedAt,
    ...(withdraw ? { withdraw: true } : { petName: state.name }),
  };
  return {
    title: `[Leaderboard Delete] ${withdraw ? "Withdraw pet run" : state.name} — @${username}`,
    body:  `Leaderboard deletion request.\n\n\`\`\`json\n${JSON.stringify(deleteData, null, 2)}\n\`\`\``,
  };
}

const STAGE_ORDER: Record<string, number> = { egg: 0, baby: 1, child: 2, teen: 3, adult: 4, senior: 5 };

/**
 * This pet's place among the finished scores and the fresh live entries
 * (later stage first, then older). This pet's own live entry is left out and
 * counted as itself.
 *
 * @param scoresJson - scores.json: an array, or `{ scores: [...] }`.
 * @param liveJson - live.json: an array (anything else counts as none).
 */
export function computeLiveRank(scoresJson: unknown, liveJson: unknown, ageDays: number, stage: string,
                                spawnedAt: number, now: number): { rank: number; total: number } {
  type Entry = { ageDays?: number; stage?: string; updatedAt?: number; spawnedAt?: number };
  const scores: Entry[] = Array.isArray(scoresJson) ? scoresJson as Entry[]
    : Array.isArray((scoresJson as { scores?: unknown } | null)?.scores) ? (scoresJson as { scores: Entry[] }).scores : [];
  const live: Entry[] = Array.isArray(liveJson) ? liveJson as Entry[] : [];
  const freshLive = live
    .filter((e) => e.updatedAt && (now - e.updatedAt) < LIVE_STALE_MS)
    .filter((e) => e.spawnedAt !== spawnedAt)
    .map((e) => ({ ageDays: e.ageDays ?? 0, stage: e.stage }));
  const combined = scores.concat(freshLive);
  const mine = STAGE_ORDER[stage] ?? 0;
  const rank = combined.filter((s) => {
    const theirs = STAGE_ORDER[s.stage ?? ""] ?? 0;
    if (theirs !== mine) { return theirs > mine; }
    return (s.ageDays ?? 0) > ageDays;
  }).length + 1;
  return { rank, total: combined.length + 1 };
}

/** Minimal fetch for the issue POST (the global fetch, or a host's). */
export type LeaderboardFetch = (url: string, init: { method: string; headers: Record<string, string>; body: string }) =>
  Promise<{ ok: boolean; status: number; headers?: { get(name: string): string | null }; text(): Promise<string> }>;

export type PostIssueResult =
  | { ok: true }
  /** 401, a 403 that isn't a rate limit, or a 404 (a token without the public_repo scope). */
  | { ok: false; reason: "auth"; status: number }
  | { ok: false; reason: "http"; status: number; detail: string }
  | { ok: false; reason: "network" };

/** Open a leaderboard issue as the signed-in user. */
export async function postLeaderboardIssue(fetchFn: LeaderboardFetch, token: string, userAgent: string,
                                           issue: LeaderboardIssue): Promise<PostIssueResult> {
  let res: Awaited<ReturnType<LeaderboardFetch>>;
  try {
    res = await fetchFn(LEADERBOARD_ISSUES_URL, {
      method: "POST",
      headers: {
        "Authorization": `token ${token}`,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": userAgent,
      },
      body: JSON.stringify({ title: issue.title, body: issue.body }),
    });
  } catch {
    return { ok: false, reason: "network" };
  }
  if (res.status === 201) { return { ok: true }; }
  if (res.status === 401 || res.status === 404 || (res.status === 403 && !isRateLimited(res))) {
    return { ok: false, reason: "auth", status: res.status };
  }
  const detail = await res.text().catch(() => "");
  return { ok: false, reason: "http", status: res.status, detail: detail.slice(0, 120) };
}

function isRateLimited(res: { headers?: { get(name: string): string | null } }): boolean {
  return res.headers?.get("x-ratelimit-remaining") === "0" || !!res.headers?.get("retry-after");
}
