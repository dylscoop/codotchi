# .github/workflows/

GitHub Actions: one test workflow for `main`, the mobile beta build, and four leaderboard workflows that write data to the `leaderboard` branch.

## Files

- `tests.yml` — on push/PR to `main` and manual: `sync-core.mjs --check`, sprite import `--check` plus `validate_sprites.js`, `npm test` for five Node packages (incl. `mobile`) (fails on stale `claude-codotchi/dist`), PyCharm `gradlew unitTest unitTestCoverage` (JaCoCo; line and branch % in the job summary, HTML/XML/CSV report uploaded as the `pycharm-coverage` artifact).
- `mobile-android.yml` — manual only (no push trigger, to limit rebuilds): mobile tests, `cap sync`, `assembleDebug`, then a new draft release, `Codotchi mobile beta <version> (draft)`, where the version is `MOBILE_VERSION.<run number - MOBILE_PATCH_BASE>` (e.g. 1.2.0; builds up to 39 were 1.1.<run number>; admins only; the `mobile-beta-release` skill runs it once at the end of a piece of work and keeps at most 3). See `mobile/BETA_TESTING.md`.
- `process-leaderboard.yml` — on issue opened titled `[Leaderboard]`: validates via `leaderboard-validate.mjs score`, appends to `scores.json`, drops the pet from `live.json`, pushes to `leaderboard`, deletes the issue.
- `process-leaderboard-live.yml` — on issue opened titled `[Live]`: validates via `leaderboard-validate.mjs live`, upserts `live.json` on `leaderboard`, skips withdrawn runs, deletes the issue.
- `process-leaderboard-delete.yml` — on issue titled `[Leaderboard Delete]` (or legacy label): removes one run (`petRunId`) from `scores.json`/`live.json`; on withdraw, hashes it into `withdrawn.json`; deletes the issue.
- `delete-leaderboard-score.yml` — manual admin `workflow_dispatch`: removes a user's entries (optionally one `spawned_at`) from `scores.json` on the `leaderboard` branch.

## Notes for agents

- The three issue workflows keep an always-running `route` job so unmatched issues don't email "No jobs were run" (ADR `developer_notes/adr/2026-10-29-no-jobs-run-emails.md`). Keep it when editing.
- Issues are deleted, not closed, using secret `LEADERBOARD_ADMIN_TOKEN` (falls back to closing); signatures need `LEADERBOARD_HMAC_KEY`.
- Validators are checked out from the default branch into `tools/`, so validator changes take effect once merged to `main`.
- Several steps use inline Python on the runner; that is fine in CI even though local dev has no Python.
- `tests.yml` comment says `leaderboard-*.yml`; the files are actually `process-leaderboard*.yml` and `delete-leaderboard-score.yml`.
