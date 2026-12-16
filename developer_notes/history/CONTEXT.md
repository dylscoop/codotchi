# developer_notes/history/

Archive of split-off changelog and bug-log entries plus retired planning docs. Read-only: new entries go in the live docs one level up.

## Files

- `VERSIONS-pre-2.30.md` — changelog v0.1.0 to v2.29.0, newest first, moved out of `../VERSIONS.md`. Search here for when an older change shipped.
- `BUGFIXES-001-200.md` — BUGFIX-001 to BUGFIX-200 (to about v2.30), oldest first, moved out of `../BUGFIXES.md`. Cite these numbers; never reuse them.
- `DESIGN.md` — retired original design (TypeScript + Python engine, four pet types); superseded by the 2026-03-11 ADR and amendment A1. Historical only.
- `BUILD_LOG.md` — retired early build narrative and commit history for vscode_gotchi; paths like `src/gameEngine.ts` predate the `vscode/` folder. Historical only.
- `FEATURES_SEPTEMBER_2026.md` — September 2026 backlog and the 2026-09-30 triage, archived 2026-12-16; superseded by `../RELEASE_PLAN.md` and `../FUTURE_IDEAS.md`. Bug write-ups BUG-S01–S08 live here.
- `FEATURES_2.md` — Tamagotchi parity-gap features, archived 2026-12-16 from `../vscode/`; open rows moved to `../FUTURE_IDEAS.md` / `../RELEASE_PLAN.md`.
- `PLAN-crossproject-daily-cost.md` — implemented plan for OpenCode cross-project daily cost via direct SQLite query (BUGFIX-132/133/161). Kept for the reasoning.

## Notes for agents

- Do not append here. New versions go in `../VERSIONS.md` and new bugs in `../BUGFIXES.md`, numbered after the last BUGFIX there.
- Nothing in this folder describes current behaviour; check code or the live docs before trusting it.
