# developer_notes/leaderboard/

Operator notes for the public leaderboard (data lives on the `leaderboard` branch, page in `/leaderboard/`).

## Files

- `ADMIN.md` — owner runbook: delete a score via the admin workflow or self-delete, hand-edit `live.json`, rotate the `LEADERBOARD_HMAC_KEY` signing key, and set the issue clean-up token.

## Notes for agents

- Update `ADMIN.md` when a leaderboard workflow, repo secret or admin step changes; the design rationale belongs in `../adr/2026-10-07-leaderboard-integrity.md`.
- Workflows live in `.github/workflows/` (see .github/workflows/CONTEXT.md).
