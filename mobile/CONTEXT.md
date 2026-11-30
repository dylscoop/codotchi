# mobile/

The Codotchi phone app (Capacitor 8; Android beta now, iOS later). It's a **thin
host**: the game engine, router and `stateUpdate` builder come from
`packages/core`, and the UI is the `vscode/media/` webview. See
`developer_notes/MOBILE_PLAN.md` and `.claude/skills/shared-base/SKILL.md`.

## Files

- `src/mobileHost.ts` — the adapter (`MobileHost`): storage through a `KeyValueStore`, `catchUp` on start and resume, the foreground ticker with `MOBILE_GAME_CONFIG`, `routeCommand`, and `buildStateUpdate` with `MOBILE_HOST_FEATURES` (no leaderboard, token cost or coding achievements). No Capacitor imports, so it can be tested in Node.
- `src/main.ts` — page entry: Capacitor Preferences as the store, `App` `appStateChange` → `pause` or `resume`, and `window.__codotchiSend` → `handleMessage`.
- `src/gameEngine.ts`, `commandRouter.ts`, `stateView.ts`, `afterlife.ts`, `cravingItem.ts`, `giftItem.ts`, `customCharacters.ts`, `integrityFlags.ts` — **GENERATED** by `scripts/sync-core.mjs`; edit `packages/core/src/` instead. `integrity.ts` is deliberately absent, so no leaderboard key ships.
- `scripts/build.mjs` — copies `MEDIA_FILES` from `vscode/media/` into `www/`, builds `www/index.html` from `sidebar.html` (no CSP, default settings, `hostShim.js` first, `host.js` last, `body.mobile-host`), and bundles `www/host.js` (browser) and `build/mobileHost.mjs` (tests). It fails on any Node built-in import.
- `scripts/serve.mjs` — static server for `www/` on <http://localhost:8100>.
- `tests/build.test.mjs`, `tests/host.test.mjs` — `npm test` (builds first): checks the built HTML and bundle, and runs `MobileHost` with a fake store and clock.
- `capacitor.config.ts` — appId `io.github.dylscoop.codotchi`, `webDir: www`.
- `BETA_TESTING.md` — how to install the CI-built beta APK on an Android phone.
- `README.md` — developer quick start.

## Subdirectories

- `android/` — the Gradle project from `npx cap add android` (committed). `app/build.gradle` signs debug builds with the committed **debug-only** `app/beta-debug.keystore`, and `versionCode` comes from `CODOTCHI_VERSION_CODE`. `app/src/main/assets/public/` is filled by `npx cap sync` and gitignored.
- Not tracked: `www/`, `build/`, `node_modules/`.

## Notes for agents

- Never add game logic here. If the adapter needs something that isn't host-specific, put it in `packages/core/src/` and add `"mobile"` to its `TARGETS` entry.
- A new file in `vscode/media/` that the app needs must be added to `MEDIA_FILES` in `scripts/build.mjs` (and to PyCharm's include list).
- CI: `.github/workflows/mobile-android.yml` builds the APK and moves the `mobile-beta` prerelease; `tests.yml` runs `npm test` here.
