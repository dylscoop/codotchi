# developer_notes/

Internal developer documentation: changelog, bug log, game-mechanics reference, feature backlog, sprite references and the mobile plan. Not shipped to users.

## Files

- `VERSIONS.md` — changelog from v2.30 on, newest first; the top entry is the current (often unreleased) version. Add a row for every code change in a release cycle.
- `BUGFIXES.md` — bug log from BUGFIX-201 on, oldest first (append at the bottom). Add a `BUGFIX-NNN` section for each fix, numbered after the last one.
- `DEV_NOTES.md` — game-mechanics reference: passcodes, evolution timing, care score, death and Deathless, decay, idle states, poop, message protocol, attention-call formula, phrases. Update when a constant or rule changes.
- `RELEASE_PLAN.md` — the live plan: release train to 3.0.0 (one release at a time), each release's work items, the Scoop Coin tables, the 3.0 gate and the marketing drafts.
- `FUTURE_IDEAS.md` — every open idea not in the release plan, with the full design detail copied from the archived September 2026 backlog (language packs, multiple pets, new species, debug reactions, Bug Boss, achievements).
- `MOBILE_PLAN.md` — plan for the Capacitor Android/iOS app: decisions, shared-base prep (Phase 0), v1 phases, risks, spike findings. Governed by the `shared-base` skill.
- `SPRITES.md` — huge sprite reference: grid sizes, pools, palettes, growth rules, per-animal grids. Read the Overview and grep; most zodiac grids are archived reference only.
- `SPRITE_IMPORT.md` — bulk sprite pipeline guide: `sprites/<species>/` + `sprite.json` to `vscode/media/sprites.generated.js`, formats, single-image CLI, gotchas.
- `SPONSOR.md` — Buy Me a Coffee / Liberapay links and sprite-request note, moved out of the READMEs; do not add back to READMEs without asking.

## Subdirectories

- `adr/` — architecture decision records (see adr/CONTEXT.md)
- `history/` — archived changelog/bug-log halves and retired docs (see history/CONTEXT.md)
- `leaderboard/` — leaderboard admin runbook (see leaderboard/CONTEXT.md)
- `sprites/` — per-species sprite design sheets (see sprites/CONTEXT.md)
- `vscode/` — main feature spec `FEATURES.md` (see vscode/CONTEXT.md)

## Notes for agents

- Which doc to update when: the `doc-sync` skill (bug fix → `BUGFIXES.md`; feature → `vscode/FEATURES.md`; any change or constant → `VERSIONS.md`) and the `release-checklist` skill.
- No new `VERSIONS.md` entries for dev-mode previews until the user publishes.
- Older history is split off: v0.1.0–v2.29.0 in `history/VERSIONS-pre-2.30.md`, BUGFIX-001–200 in `history/BUGFIXES-001-200.md`. Never append there.
- For priorities, `RELEASE_PLAN.md` overrides the open rows and implementation-order lists in `vscode/FEATURES.md`. When an idea from `FUTURE_IDEAS.md` is scheduled, move it into `RELEASE_PLAN.md`.
- Stale sections: `DEV_NOTES.md` "Release Notes" (a v0.5.1 stub) and the trailing "Bug Fixes & Renderer Changes" block in `SPRITES.md` (v1.0.2 renderer bugs).
- `SPRITES.md` and `VERSIONS.md` are large; grep for `^##` headings instead of reading whole.
