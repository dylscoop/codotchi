---
name: shared-base
description: Share one base across every Codotchi host (VS Code, PyCharm, OpenCode, Claude Code, Claude Desktop, mobile) instead of duplicating work. Apply before writing any feature, fix, new host or platform, and before any change that touches more than one host. Hosts are thin adapters; game rules, state shape, messages and rendering live in the shared base. Apply this before ide-parity and opencode-claude-parity, which only cover what can't be shared.
---

# Shared base: share first, mirror last

## Rule

Before writing code in a host folder, ask: **does this belong in (or already
exist in) a shared base?** If it isn't tied to one host's APIs, it goes in the
shared base and reaches the hosts through a sync step. Copying it into a second
host is never the first choice.

A **host** is a thin adapter. It owns only:

- message transport (VS Code `postMessage`, the PyCharm JCEF bridge, the mobile
  `__codotchiSend` adapter, both through `hostShim.js`)
- persistence I/O (files, `globalState`, Capacitor Preferences)
- platform APIs (notifications, status bar, widgets, settings UI, auth, URLs)

Game rules, state shape, command routing, `stateUpdate` building, text and
rendering **never** live in a host.

## Source-of-truth map

| Concern | Single source | How hosts get it |
|---|---|---|
| Engine, integrity, safe state file, ASCII art | `packages/core/src/` | `node scripts/sync-core.mjs` writes generated copies into each host's `src/`, as listed in `TARGETS`. Never edit a copy; CI runs `--check`. |
| Webview command routing | `packages/core/src/commandRouter.ts` (`routeCommand`) | Synced. The host handles only `{ kind: "host" }` results (leaderboard, token cost, high score). |
| `stateUpdate` / new-game messages | `packages/core/src/stateView.ts` (`buildStateUpdate`, `buildNoGameUpdate`) | Synced. The host passes settings and storage in. |
| Leaderboard rules with no crypto | `packages/core/src/integrityFlags.ts` | Synced. Browser-safe. `integrity.ts` (Node `crypto`) stays Node-only, and so does `safeStateFile.ts` (`fs`). |
| Pure helpers (afterlife, craving, gift, custom characters, attention calls) | `packages/core/src/*.ts` | Synced |
| Webview UI, sprites, art | `vscode/media/` | VS Code loads it directly. PyCharm and mobile each copy an **explicit list** at build (`processResources` in `pycharm/build.gradle.kts`, `MEDIA_FILES` in `mobile/scripts/build.mjs`), so add any new media file to both. |
| `acquireVsCodeApi` outside VS Code | `vscode/media/hostShim.js` | PyCharm and mobile load it before `sidebar.js` and set `window.__codotchiSend` |
| Settings → `GameConfig`, offline catch-up | `buildGameConfig`, `catchUp`, the `*_GAME_CONFIG` presets in `gameEngine.ts` | Synced. Hosts read their own settings and pass them in. |
| Agent skills | `.claude/skills/` | `sync-core.mjs` mirrors them into `.opencode/skills/` |

**Known mirrors (the only tolerated duplicates):**

- The PyCharm Kotlin engine and host (`pycharm/src/main/kotlin/com/codotchi/`)
  can't run TS. Keep them in step with `ide-parity`; the source-text parity
  tests in `vscode/tests/unit/` pin key expressions.
- `vscode/media/customCharacters.js` (webview) mirrors
  `packages/core/src/customCharacters.ts`, and `CustomCharacters.kt` mirrors
  both.

## Adding a host or platform

1. Add the host folder to `TARGETS` in `scripts/sync-core.mjs` for every core
   file it needs, and to the webview copy step if it shows the webview.
2. Write only the adapter: transport, storage, platform APIs.
3. Route commands with `routeCommand` and build messages with `buildStateUpdate`.
4. Turn off what the host can't do with runtime flags, not forks:
   - `hostFeatures` in `stateUpdate` hides webview controls tagged
     `data-host-feature`
   - a `GameConfig` preset changes engine behaviour
   - omitting `leaderboard` in `StateUpdateOptions` hides the leaderboard

## About to copy code between hosts?

Stop. Move it into `packages/core/src/` (or `vscode/media/` for UI), add it to
`TARGETS`, run the sync, and import it from both hosts. Only when that is truly
impossible (Kotlin) should you mirror it, and then you follow `ide-parity` or
`opencode-claude-parity` and add a parity test.

## Before committing

- [ ] `node scripts/sync-core.mjs --check` passes.
- [ ] No new file or function appears in two hosts with near-identical content.
- [ ] Host differences sit behind `hostFeatures`, `GameConfig` or deps passed into
      core functions, never behind a forked copy.
- [ ] Where a mirror remained, the parity skill was applied.
- [ ] If folders or sources of truth changed, refresh the affected `CONTEXT.md`
      files.
