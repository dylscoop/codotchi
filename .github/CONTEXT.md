# .github/

GitHub configuration: CI and leaderboard workflows, their helper scripts, Copilot/agent instructions and funding links.

## Files

- `agents.md` — agent rules: plan/build limits, branch and push discipline, dual-IDE parity, build commands, validation workflow, definition of done.
- `copilot-instructions.md` — Copilot overview. Stale: describes a VS Code-only project with `src/gameEngine.ts` and links `docs/adr/` (now `developer_notes/adr/`); defers to `agents.md`.
- `FUNDING.yml` — GitHub Sponsor button: Buy Me a Coffee and Liberapay (`dylscoop`).

## Subdirectories

- `workflows/` — tests and leaderboard Actions (see workflows/CONTEXT.md)
- `scripts/` — leaderboard validation helpers (see scripts/CONTEXT.md)
- `instructions/` — path-scoped Copilot instructions (see instructions/CONTEXT.md)

## Notes for agents

- Current architecture rule: `.claude/skills/shared-base/SKILL.md` (hosts are thin adapters; shared logic in `packages/core` and `vscode/media`). It overrides the older picture in `copilot-instructions.md`.
- Branch rules: `git-workflow` skill and `agents.md` — never commit or push to `main`.
