# .claude/skills/

Project agent skills, one folder per skill with a `SKILL.md`. This is the only place to edit skills: `node scripts/sync-core.mjs` mirrors every file here into `.opencode/skills/`, and CI fails on drift.

## Subdirectories

- `shared-base/` — share one base across every host; hosts are thin adapters. Apply before any feature, fix or new host, and before the parity skills.
- `ide-parity/` — mirror any functional VS Code change to PyCharm (and back) unless told one IDE only.
- `opencode-claude-parity/` — keep OpenCode, Claude Code and Claude Desktop copies of shared files in step.
- `pycharm-docs-parity/` — mirror prose between `pycharm/README.md` and the `plugin.xml` description in the same commit.
- `doc-sync/` — update the relevant markdown docs (BUGFIXES, FEATURES, VERSIONS) whenever a bug is fixed or a feature added.
- `release-checklist/` — pre-commit checklist: rebuild artifacts with the right version, update docs, keep README prose in sync with constants.
- `release-management/` — archive old artifacts, copy current ones to `releases/`, keep three versions; artifacts never committed.
- `mobile-beta-release/` — cut a mobile beta (version `1.1.<build>`), once, at the end of the work: trigger the `mobile-android` build, which publishes a private draft release, then archive old beta APKs to the main checkout's `mobile/archive/apk/` and delete those releases (at most 3, all drafts).
- `release-ai-usage-codotchi/` — release the OpenCode and Claude Code plugins to the `ai_usage_codotchi` repo with zips and a GitHub release.
- `install-claude-codotchi/` — rebuild and reinstall the claude-codotchi plugin after changes under its `src/`, `scripts/` or `.claude-plugin/`.
- `git-workflow/` — never push or merge to `main` directly; ask for a branch name first; commit after each todo.
- `integration-testing/` — write integration tests for every new feature before committing.
- `update-leaderboard-branch/` — merge `main` into the `leaderboard` branch and push after a `leaderboard/index.html` change.
- `sprite-sketching/` — sprite design conversation and sketch workflow before any pixel data (no frontmatter `description`).
- `sprite-drawing/` — pixel-art rules: legs touch the bottom, body joins legs, classic is locked, confirm ambiguous changes.
- `sprite-import/` — bulk image import via `sprites/<species>/` and `scripts/import_sprites_bulk.js`, background removal, metadata, passcodes.
- `grill-with-docs/` — stress-test a plan against the docs and update CONTEXT.md/ADRs inline; holds `ADR-FORMAT.md` and `CONTEXT-FORMAT.md` templates.
- `caveman/` — ultra-compressed reply mode to cut tokens, triggered by "caveman mode" or `/caveman`.

## Notes for agents

- Edit `.claude/skills/`, never `.opencode/skills/`; then run `node scripts/sync-core.mjs` (this CONTEXT.md is mirrored too).
- `sprite-sketching/SKILL.md` lacks YAML frontmatter, so the skill list shows it with no useful description; worth adding one.
