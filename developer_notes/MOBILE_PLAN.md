# Codotchi mobile: plan

> Status: **draft**. Milestone estimates will be revised after the Capacitor
> spike. Governed by the `shared-base` skill: the mobile app is a thin host
> adapter, so game rules, state shape and rendering stay in the shared base.

## Context

A standalone Android and iOS app with Tamagotchi-style play, a home-screen
widget and local notifications. It can optionally link to the IDE pet, but it
works fully on its own. Coding rewards and coding features are left out of the
app.

**Verdict: moderately hard, but much less than a rewrite.** The game engine and
the webview UI are already portable. The new work is in four places:

- a small shared-base refactor (Phase 0)
- a Capacitor host
- snapshot widgets
- Gist sync

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Platforms | **Android + iOS** in v1 | Both from one codebase |
| Stack | **Capacitor + the TS core engine running in the page + the `vscode/media/` webview** | The least work where engine and graphics share one base. The same code runs on both platforms. PyCharm already proves the `acquireVsCodeApi`-shim pattern (`CodotchiBrowserPanel.kt`). |
| Widgets | **Snapshot only.** The app writes stats plus a PNG of the sprite (`canvas.toDataURL`) to the App Group or SharedPreferences. Widget buttons **deep-link into the app**, which does the action. | Keeps a single engine. No Swift mini-engine and no Kotlin widget engine. |
| v1 scope | App, widget, local notifications, IDE sync | |
| Deferred | Photo → custom sprite | It needs native subject cut-out, and the quality risk needs its own prototype |
| Leaderboard | **Off on mobile; builds ship no leaderboard key** | `LEADERBOARD_KEY` in `integrity.ts` would be trivially extractable from an app bundle |
| Boss battles | Off | |

Rejected:

- **Native Kotlin + WebView:** it reuses PyCharm's Kotlin engine, but iOS would
  then need KMP or a Swift host.
- **Flutter, React Native or Compose:** each means rewriting about 5.5k lines of
  `sidebar.js` plus the sprite renderers.
- **PWA only:** it has no real home-screen widget, and iOS notifications are weak.

Note: PyCharm keeps its own Kotlin engine (`pycharm/.../engine/*.kt`). Mobile is
the second host running `gameEngine.ts`, after VS Code. The OpenCode, Claude
Code and Claude Desktop plugins also run it, but without the webview.

## What already ports cleanly

| Asset | Why it's portable |
|---|---|
| `packages/core/src/gameEngine.ts` | Pure TS with no imports. It has `GameConfig`, so mobile is one more preset, not a fork. `applyOfflineDecay`, `tick`, the care actions, minigames, friends and items all work as they are. |
| Social / friends / gifts | Simulated on the device, so no server is needed |
| `vscode/media/` (`sidebar.*`, `sprites*.js`, `backgroundArt.js`, `minigameArt.js`) | Canvas-drawn webview. Its only links to the host are `acquireVsCodeApi()` and `postMessage({command})`. There are no Node or VS Code globals and no files from outside `media/`. |
| `scripts/lib/spriteImport.js` | Pure JS, for the later photo-sprite phase |

## What gets cut or changed for mobile

- **Coding inputs** (code and commit activity, IDE idle thresholds, token cost,
  Copilot/Claude usage, AI-mode XP) go behind `MOBILE_GAME_CONFIG`. The webview
  hides the UI through the `hostFeatures` flags.
- **"Idle"** means the app is closed. On resume, catch-up decay runs through the
  shared `loadWithCatchUp()`.
- **Leaderboard and boss battles** are off.

## Phase 0: shared-base prep (about 3.5 days for the must-dos)

Without this, mobile would copy about 280 lines of command routing, four helper
files, and a Node-only crypto import. All of it is behaviour-neutral for the
existing hosts.

| # | Refactor | Estimate |
|---|---|---|
| P3 | Make core browser-safe: split the crypto-free `leaderboardBlockedReason` and the other flags out of `integrity.ts` (which imports Node `crypto`) into `integrityFlags.ts`. `safeStateFile.ts` stays Node-only. | 0.5–1 d |
| P2 | Move `afterlife.ts`, `cravingItem.ts`, `giftItem.ts` and `customCharacters.ts` from `vscode/src/` into `packages/core/src/`, and add them to `sync-core.mjs` `TARGETS`. | 0.5 d |
| P1 | `commandRouter.ts` (`routeCommand(state, msg, deps)` returns `{ next, effects }`) and `buildStateUpdate()` in core, extracted from `sidebarProvider.ts` `handleWebviewMessage` / `postState` / `postNoGame`. VS Code switches over to them. | 1.5 d |
| P4 | `hostFeatures` flags in `stateUpdate` (`tokenCost`, `leaderboard`, `codingAchievements`), a `.ide-only` class in the webview, and fallbacks for the missing `--vscode-*` CSS tokens. | 1 d |
| N1 | Shared `vscode/media/hostShim.js` (from `CodotchiBrowserPanel.kt`) | 0.5 d |
| N2 | `attentionMessage()` and `attentionNotification` in core, which gives the notification text | 0.5 d |
| N3 | `buildGameConfig(settings)`, a `MOBILE_GAME_CONFIG` preset, and `loadWithCatchUp()` replacing five duplicated load/decay call sites | 0.5 d |

## v1 phases

### 1. Standalone app shell (about 2 weeks)

- New `mobile/` Capacitor package. Add it to `sync-core.mjs` `TARGETS`, and copy
  `vscode/media/` into `www/` at build, like PyCharm's `processResources`.
- `mobile/src/host.ts` is only an adapter:
  - transport through `hostShim.js`
  - `routeCommand` and `buildStateUpdate` from core
  - persistence through Capacitor Preferences/Filesystem
  - `loadWithCatchUp` on resume
  - `tick` on a timer while the app is in the foreground
- Fill or strip the `{{cspSource}}` placeholders in `sidebar.html`.
- A touch and layout pass on `sidebar.css` for phone widths.

### 2. Local notifications (about 1 week)

- When the app goes to the background, simulate forward with the engine and
  pre-schedule the attention notifications. Background JS can't be relied on,
  especially on iOS.
- The text comes from the shared `attentionMessage()`.

### 3. Snapshot widgets (about 2–3 weeks)

- On save and on going to the background, the app writes a snapshot of stats,
  mood, a sprite PNG and `savedAt` to shared storage.
- **iOS:** a WidgetKit timeline. Before going to the background, the app
  simulates forward and hands over about 24 future entries, so decay still
  shows. Buttons are deep links.
- **Android:** a Glance widget that reads the snapshot. Buttons are deep links.
- Limits: no animation, and iOS refresh is budgeted (about 40–70 a day).

### 4. Link with the IDE (about 2 weeks)

- A private GitHub Gist, using the OAuth device flow on mobile. GitHub auth
  already exists in `githubAuth.ts` and `GitHubAuth.kt`.
- Conflicts: extend the tick-lease idea. The device the user last acted on holds
  the lease, and the others follow plus apply catch-up decay. Push on save
  (debounced), pull on resume or focus.
- The phone ignores fields it doesn't use. The `deserialise*` defaults already
  tolerate this.
- The app is fully usable without ever linking.

### 5. Store release

- Apple Developer ($99/yr) and Google Play ($25).
- A privacy policy.
- iOS builds through a cloud Mac CI (for example, Codemagic), because the dev box
  is Windows.

### Later: custom sprites from pet photos

- A native subject cut-out step (iOS Vision `VNGenerateForegroundInstanceMaskRequest`,
  Android ML Kit Subject Segmentation), then `spriteImport.js` ported to
  `OffscreenCanvas`, then the 48×32 / 32×48 grid, giving a DEFS entry stored with
  the pet. Add a preview screen with sliders for colour count and crop.
- **Risk:** small grids from real photos may look muddy, so prototype this first.
  The fallback is a larger grid or the "high-detail" `colors` mode.

## Key risks

1. iOS widget refresh budget, and widgets that can only show snapshots.
2. Background limits on notification timing. Mitigation: pre-schedule by
   simulating forward.
3. No Mac in the toolchain, so iOS goes through cloud CI.
4. Sync conflicts between the phone and the IDE.
5. Photo → sprite quality (deferred).

## Verification (per phase)

- **Phase 0:**
  - `node scripts/sync-core.mjs --check`, the core and vscode tests, and
    `tsc --noEmit`
  - a browser esbuild bundle of core with no `crypto` or `fs`
  - the VS Code vsix behaves the same in VSCodium
- **App:**
  - `npx cap run android`
  - kill the app, wait, reopen, and check the decay
  - check that notifications fire
- **Widgets:** add them to the emulator/simulator home screen, tap the buttons,
  and check that the app opens with the action applied.
- **Sync:** act on the phone, then confirm the VSCodium pet updates, and the
  reverse.

## First implementation scope

1. Phase 0 (P1–P4, then N1–N3).
2. **Spike** in `mobile/`: the Capacitor Android project loads the webview through
   the shared shim and runs the core router in the page, with persistence and
   catch-up decay on resume. iOS goes through CI once the shell works.
3. Record the spike's findings here, then refine the milestones.

## Spike findings (2026-11-30, branch `feat/mobile-spike`)

**Status:**

- Phase 0 is done: P1–P4 in #8090, and N1 (`vscode/media/hostShim.js`) and N3
  (`buildGameConfig`, `MOBILE_GAME_CONFIG`, `catchUp`) on this branch.
- N2 (notification text in core) moves into phase 2.

**What worked:**

- **Webview:** it ran unchanged. `mobile/scripts/build.mjs` fills
  `sidebar.html` the way PyCharm does, and the only CSS added is a
  `body.mobile-host` block (safe area, no double-tap zoom).
- **The 390 px layout** already works: two-column action buttons, full-width
  stage.
- **Host adapter:** `mobile/src/mobileHost.ts` is about 200 lines, with no game
  logic. Everything else comes from core through `sync-core.mjs`.
- **The browser check** (headless Chrome at 390×844):
  - hatch, feed, reload and save all worked
  - a faked 3 h gap caught up (hunger 90 → 65)
  - the leaderboard and token cost were hidden
  - there were no console errors
- **Bundle:** `www/host.js` is about 160 KB, and the build fails on any Node
  built-in. No leaderboard key ships.

**Decisions made during the spike:**

- **Beta:** no local Android SDK. GitHub Actions builds a debug APK, signed with
  a committed debug-only key, and publishes it as the `mobile-beta`
  prerelease. See `mobile/BETA_TESTING.md`.
- **Deathless:** every mobile pet is deathless (`new_game` hatches deathless
  without the leaderboard opt-in), so the high score never updates on mobile.
  Revisit this if mobile gets its own best-run record.
- **Defaults:** settings use the VS Code defaults for now. There's no settings
  screen yet.

**Gaps for the next milestones:**

- an app icon and splash screen (still the Capacitor defaults)
- a settings screen
- the Android back button (it exits the app)
- the status-bar colour
- a long gap in the background only catches up on resume. Notifications
  (phase 2) need forward simulation, as planned.

**Revised estimates:** the shell took far less than the two weeks estimated,
because the webview needed almost no changes. Phase 1 polish (icon, settings,
back button) is about 3–4 days. Phases 2–5 are unchanged.

No CHANGELOG entries until it's published.
