# .github/scripts/

Node helpers run by the leaderboard workflows (checked out from the default branch).

## Files

- `leaderboard-validate.mjs` — validates `[Leaderboard]`/`[Live]` issue bodies: HMAC signature (`codotchi-lb-v2`), legacy unsigned clients, whitelisted fields; writes `/tmp/leaderboard-result.json`.
- `leaderboard-withdrawn.mjs` — prints `true`/`false`: is this run's `username:spawnedAt` hash in `leaderboard/withdrawn.json` at a given git ref.

## Notes for agents

- The signed payload must match `packages/core/src/integrity.ts` (`submissionPayload`) and PyCharm's `Integrity.kt` byte for byte; `packages/core/fixtures/integrity-vector.json` pins all three. Change all together.
- Never echo user-supplied issue text to `GITHUB_OUTPUT`.
