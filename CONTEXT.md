# ./ (repo root)

Codotchi is a Tamagotchi-style virtual pet that lives in your tools: a VS Code
extension, a PyCharm/JetBrains plugin, and plugins for OpenCode, Claude Code and
Claude Desktop. A phone app (Capacitor, Android and iOS) is in progress in
`mobile/` (Android beta), planned in `developer_notes/MOBILE_PLAN.md`. The stack is TypeScript, plus Kotlin/Gradle for
PyCharm and a canvas webview in plain JS.

## The one rule: shared base

Hosts are thin adapters. Game rules, state shape, command routing, `stateUpdate`
messages and rendering live in one place and are synced or copied into each
host. Read `.claude/skills/shared-base/SKILL.md` before changing anything that
touches more than one host.

| Concern | Edit here | Never edit |
|---|---|---|
| Engine, integrity, router, state view, helpers | `packages/core/src/` | the `// GENERATED` copies in `*/src/` |
| Webview UI and sprites | `vscode/media/` | `pycharm/src/main/resources/webview/` and `mobile/www/` (generated at build) |
| Agent skills | `.claude/skills/` | `.opencode/skills/` (generated mirror) |
| PyCharm engine (Kotlin mirror) | `pycharm/.../engine/` | — mirror TS changes by hand (`ide-parity`) |

Run `node scripts/sync-core.mjs` after editing a source of truth. CI runs
`--check`.

## Files

- `README.md` — public project README: install per host, features, build from source, repo layout.
- `package.json` — workspace scripts: `test:rotation` (ASCII rotation-art tests across hosts), `lint:md` / `format:md` (markdownlint).
- `package-lock.json` — lockfile for the root dev dependency (markdownlint-cli2).
- `.markdownlint.jsonc` — markdown lint config; MD013, MD033, MD041 and MD024 are off.
- `.gitignore` — ignores build output, every `archive/` folder, `releases/`, generated webview and `leaderboardKey.ts`.
- `.gitattributes` — forces LF for `pycharm/gradlew` and `*.sh` (Linux CI).
- `Scout.png` — the README mascot and listing preview (Scout the kelpie). The READMEs and `plugin.xml` load it from `raw.githubusercontent.com/.../main/Scout.png`, so don't move or rename it.
- `bmc_qr.png` — Buy Me a Coffee QR code used by `developer_notes/SPONSOR.md`; same URL rule.

## Subdirectories

- `packages/core/` — shared TypeScript core, synced into hosts (see packages/core/CONTEXT.md)
- `vscode/` — VS Code extension and the single-source webview (see vscode/CONTEXT.md)
- `pycharm/` — JetBrains plugin in Kotlin with its own engine mirror (see pycharm/CONTEXT.md)
- `opencode-codotchi/` — OpenCode plugin, npm package and terminal TUI (see opencode-codotchi/CONTEXT.md)
- `claude-codotchi/` — Claude Code plugin with statusline, hooks and the `/codotchi` command (see claude-codotchi/CONTEXT.md)
- `mobile/` — Capacitor phone app: thin host over the core and the webview; Android beta APK built by CI (see mobile/CONTEXT.md)
- `claude-desktop-codotchi/` — Claude Desktop MCP server packaged as `.mcpb` (see claude-desktop-codotchi/CONTEXT.md)
- `.claude-plugin/` — Claude Code marketplace manifest (see .claude-plugin/CONTEXT.md)
- `scripts/` — repo tooling: core sync, sprite import and validation (see scripts/CONTEXT.md)
- `sprites/` — source images for the bulk sprite import (see sprites/CONTEXT.md)
- `leaderboard/` — GitHub Pages leaderboard (see leaderboard/CONTEXT.md)
- `developer_notes/` — changelog, bug log, feature specs, ADRs, sprite notes, mobile plan (see developer_notes/CONTEXT.md)
- `.github/` — CI workflows, agent instructions, funding (see .github/CONTEXT.md)
- `.claude/skills/` — project agent skills, the source for `.opencode/skills/` (see .claude/skills/CONTEXT.md)
- Not tracked: `archive/`, `releases/` (local release artifacts, see the `release-management` skill), `downloaded_sprites/`, `node_modules/`.

## Where to look for X

- **Game rule or stat change:** `packages/core/src/gameEngine.ts`, then mirror it in `pycharm/.../engine/` (`ide-parity`).
- **A new webview button or command:** `vscode/media/sidebar.*`, then `packages/core/src/commandRouter.ts`. Only host-only behaviour goes in `vscode/src/sidebarProvider.ts` or PyCharm's `CodotchiPlugin.kt`.
- **New sprite:** the `sprite-import` / `sprite-drawing` skills, `sprites/`, `scripts/import_sprites_bulk.js`, `vscode/media/sprites*.js`.
- **Release:** the `release-checklist` and `release-management` skills. Versions are noted in `developer_notes/VERSIONS.md`.
- **Tests:** `npm test` in `vscode/` and `mobile/`; `./gradlew unitTest --no-configuration-cache` in `pycharm/`; each plugin's own `npm test`.

## Notes for agents

- Work on a branch and never commit to `main` (`git-workflow` skill, `.github/agents.md`).
- Many files are CRLF. Python isn't installed on the dev box, so script in Node.
- Keep VS Code and PyCharm in feature parity unless told otherwise (`ide-parity`).
