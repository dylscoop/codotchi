# developer_notes/adr/

Architecture decision records, one dated file per decision. Add a new ADR here for any decision that changes structure, trust model or CI behaviour.

## Files

- `2026-03-11-architecture.md` — original vscode_gotchi architecture; amendment A1 drops the Python subprocess for all-TypeScript. Historical: predates PyCharm, packages/core and the plugin hosts.
- `2026-10-07-leaderboard-integrity.md` — HMAC-signed leaderboard submissions, server-side validation, and the post-2.27.2 amendment that accepts unsigned legacy clients as `verified:false`.
- `2026-10-29-no-jobs-run-emails.md` — why each issue-triggered leaderboard workflow has an always-running `route` job (avoids "No jobs were run" emails).

## Notes for agents

- The current engineering rule (shared base, thin hosts) lives in `.claude/skills/shared-base/SKILL.md`, not in the 2026-03-11 ADR; read that ADR only for history.
- The `grill-with-docs` skill has an ADR template (`.claude/skills/grill-with-docs/ADR-FORMAT.md`).
