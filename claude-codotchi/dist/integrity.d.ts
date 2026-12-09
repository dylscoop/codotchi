/**
 * integrity.ts — leaderboard integrity: the state-file seal and signed submissions.
 *
 * Every writer of the shared pet state file seals the fields that decide a
 * leaderboard score (age, identity, life-critical stats). A file whose seal
 * doesn't match was edited by hand, so the pet is marked "tampered" and can no
 * longer be submitted. Leaderboard issues carry an HMAC signature the GitHub
 * workflow checks, so hand-written issues are rejected.
 *
 * The key is injected at build time into leaderboardKey.ts (gitignored) by
 * scripts/sync-core.mjs from CODOTCHI_LEADERBOARD_KEY or the repo-root
 * .leaderboard-key file. With no key, sealing still works (so play is
 * unaffected) but the build can't submit to the leaderboard.
 *
 * The canonical strings must stay byte-identical to pycharm's Integrity.kt and
 * the workflows in .github/workflows — packages/core/fixtures/integrity-vector.json
 * pins all of them.
 */
import { type PetState } from "./gameEngine.js";
import { leaderboardBlockedReasonFor } from "./integrityFlags.js";
export { leaderboardBlockedReasonFor };
/** Bumped whenever the sealed field list changes. */
export declare const SEAL_VERSION = "codotchi-seal-v1";
/** Bumped whenever the signed submission fields change (matches schemaVersion 2). */
export declare const SIGNATURE_VERSION = "codotchi-lb-v2";
/** True when this build has a leaderboard key and so can submit. */
export declare function leaderboardKeyAvailable(key?: string): boolean;
/**
 * The canonical text covered by the state seal: identity, age and the stats
 * that keep a pet alive. One field per line, integers only.
 */
export declare function sealPayload(state: PetState): string;
/** Seal for a pet state (hex HMAC-SHA256). */
export declare function sealState(state: PetState, key?: string): string;
/**
 * Seal a serialised state exactly as a reader will see it after
 * deserialising, so load-time defaults and migrations never break the seal.
 * Every writer of the shared state file stores this as the top-level `seal`.
 */
export declare function sealSerialisedState(serialised: Record<string, unknown>, key?: string): string;
/**
 * Check a loaded state against its stored seal and return the state to use.
 * A missing seal (save from before seals existed) marks the pet "unverified";
 * a wrong seal marks it "tampered". Either mark is permanent. The pet keeps
 * playing — it just can't be submitted.
 *
 * @param state - The deserialised state.
 * @param seal  - The `seal` field read from the file, if any.
 */
export declare function verifySeal(state: PetState, seal: unknown, key?: string): PetState;
/** Why this pet can't be submitted right now, or null when it can. */
export declare function leaderboardBlockedReason(state: PetState, devModeActive: boolean, key?: string): string | null;
/** Fields covered by a leaderboard submission signature. */
export interface SignedSubmission {
    /** "score" for a death submission, "live" for a live update. */
    readonly kind: "score" | "live";
    readonly githubUsername: string;
    readonly petName: string;
    readonly ageDays: number;
    readonly stage: string;
    readonly petType: string;
    readonly spawnedAt: number;
    /** diedAt for "score", updatedAt for "live". */
    readonly at: number;
    readonly petRunId: string;
    readonly clientVersion: string;
}
/** Canonical text covered by a submission signature. The username is lower-cased. */
export declare function submissionPayload(s: SignedSubmission): string;
/** Signature (hex HMAC-SHA256) for a leaderboard submission. */
export declare function signSubmission(s: SignedSubmission, key?: string): string;
//# sourceMappingURL=integrity.d.ts.map