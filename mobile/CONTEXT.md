# mobile/

The Codotchi phone app (Capacitor 8; Android beta now, iOS later). It's a **thin
host**: the game engine, router and `stateUpdate` builder come from
`packages/core`, and the UI is the `vscode/media/` webview. See
`developer_notes/MOBILE_PLAN.md` and `.claude/skills/shared-base/SKILL.md`.

## Files

- `src/mobileHost.ts` — the adapter (`MobileHost`). Every operation runs through one queue; storage is read only on cold start, and resume catches up in memory. Saves one versioned `SaveFile` under `codotchi.save` (`schema`, `savedAt`, `writerId`, pet, trainer, afterlife, high score) after actions, on pause and every 30 s of ticking. Also the phone offline rule (core `catchUpOffline`) on start and resume, ageing the pet only when `isLinked()` says the phone isn't linked to an IDE, the `onBackground` / `onForeground` hooks for notifications, the foreground ticker with `MOBILE_GAME_CONFIG`, `routeCommand`, and `buildStateUpdate` with `MOBILE_HOST_FEATURES` (no leaderboard, token cost or coding achievements). No Capacitor imports, so it can be tested in Node.
- `src/settings.ts` — `MobileSettings` (the IDE `codotchi.*` settings: display, gameplay, character passcode, developer), `parseSettings`, and what they do via core (`gameConfigFor` → `buildGameConfig`, `devModeOn` → `isDevModeActive`, `bossAccessForSettings`, `displayAttributes`). Stored in Preferences `codotchi.settings`, with a localStorage copy for `boot.ts`.
- `src/settingsPanel.ts` — the Settings screen (host-owned UI using the webview's styles); "Settings" links are added under Menu and on the setup screen. Display changes reload the page on Done; others apply at once through `MobileHost.refresh()`.
- `src/boot.ts` — runs before `sidebar.js`: applies the saved display settings to `<body>` and the canvases (sidebar.js reads them once at load).
- `src/notifications.ts` — `planNotifications`: what to schedule on the way to the background, following the Notifications settings: a friendly nudge when a stat first reaches `WANT_STAT_THRESHOLD` (50, not in the first hour), one alert when a stat reaches the floor (20), and check-ins after 1, 2 and 3 days, capped by `capPerDay` at two in any 24 hours. Times come from core `offlineTimesToReach`. `main.ts` hands it to `@capacitor/local-notifications` and cancels it on resume.
- `src/link.ts` — "IDE pets" (link steps 4a and 4b): `PhoneLink` signs in with the GitHub device flow (gist scope), reads the IDE pets from the sync gist (core `phoneLink.ts`; IDE files are only ever read), and `publishPhonePet` writes only `codotchi-phone.json`. `PhonePublisher` throttles that to every 2 min after saves, plus at once on pause. The token and gist id are kept under Preferences `codotchi.link`, apart from the pet save. `idePetViews` shows each IDE pet as last saved (no catch-up), with its raw JSON for "Bring to phone".
- `src/linkPanel.ts` — the IDE pets screen (signed out, the device code, pet cards with **Bring to phone** and a confirm screen → `MobileHost.adoptPet`, which backs up the save to `codotchi.save.backup.<time>` first, keeps 3, and makes a deathless copy); "IDE pets" links sit under Menu and the afterlife next to Settings.
- `src/widget.ts` — the widget snapshot (v2: just the pet). `buildWidgetSnapshot` holds six pose PNGs (`POSE`: walk right/left on two leg frames, stand right/left) and the walk loop `widgetFrames` (right across, pause, back, pause; one standing frame when `widgetRoams` is false: asleep, paused, egg, reduced motion). It walks slower when sick or tired. `widgetLookKey` lets the app skip pushes that wouldn't change the widget. `widgetStatus` is the widget's accessibility text.
- `src/widgetArt.ts` — draws the poses with the stage's own renderer (`window.renderSpriteGrid`), cropped to one shared box and scaled to at most 128 px (`WidgetArtist` caches them by `widgetPoseKey`), plus the scaled `#sprite-canvas` picture used for an egg or a dead pet.
- `src/testEntry.ts` — what the Node tests import (bundled to `build/mobileHost.mjs`).
- `src/main.ts` — page entry: Capacitor Preferences as the store, `App` `appStateChange` → `pause` or `resume`, `window.__codotchiSend` → `handleMessage`, Android Back → Settings, then `window.__codotchiHandleBack()` (in `sidebar.js`), minimising the app when nothing is open; after each save, the widget snapshot goes to the native `CodotchiWidget` plugin when the widget would look different.
- `src/phoneLink.ts`, `src/gameEngine.ts`, `commandRouter.ts`, `stateView.ts`, `stageHeight.ts`, `afterlife.ts`, `cravingItem.ts`, `giftItem.ts`, `customCharacters.ts`, `integrityFlags.ts` — **GENERATED** by `scripts/sync-core.mjs`; edit `packages/core/src/` instead. `integrity.ts` is deliberately absent, so no leaderboard key ships.
- `scripts/build.mjs` — copies `MEDIA_FILES` from `vscode/media/` into `www/`, builds `www/index.html` from `sidebar.html` (no CSP, default settings, `hostShim.js` first, `host.js` last, `body.mobile-host`), and bundles `www/host.js` (browser) and `build/mobileHost.mjs` (tests). It fails on any Node built-in import.
- `scripts/serve.mjs` — static server for `www/` on <http://localhost:8100>.
- `tests/build.test.mjs`, `tests/host.test.mjs`, `tests/settings.test.mjs`, `tests/notifications.test.mjs`, `tests/link.test.mjs` — `npm test` (builds first): checks the built HTML and bundle, and runs `MobileHost` with a fake store and clock.
- `capacitor.config.ts` — appId `io.github.dylscoop.codotchi`, `webDir: www`, `SystemBars` style `DARK` (light bar icons on the always-dark app); `CapacitorHttp` is enabled so `fetch` is native (github.com's device-flow endpoints have no CORS).
- `BETA_TESTING.md` — how to install the CI-built beta APK on an Android phone.
- `README.md` — developer quick start.

## Subdirectories

- `android/` — the Gradle project from `npx cap add android` (committed). `app/build.gradle` signs debug builds with the committed **debug-only** `app/beta-debug.keystore`, and `versionCode` comes from `CODOTCHI_VERSION_CODE`. The launcher icon and splash are the Codotchi egg: `res/drawable/ic_codotchi_foreground.xml` (vector, Android 8+), with legacy `mipmap-*/ic_launcher*.png` rendered from the same shape. The home-screen widget is `CodotchiWidgetProvider.java` (plays the snapshot's walk loop in a `ViewFlipper`: one `res/layout/codotchi_widget_frame.xml` per frame, placed by setting the row's `weightSum`, all frames sharing the six pose bitmaps; a tap opens the app), `CodotchiWidgetPlugin.java` (JS → stores the snapshot, redraws; registered in `MainActivity`), `res/layout/codotchi_widget.xml` and `res/xml/codotchi_widget_info.xml`. `res/drawable/ic_stat_codotchi.xml` is the notification status-bar icon (set in `capacitor.config.ts`). `app/src/main/assets/public/` is filled by `npx cap sync` and gitignored.
- Not tracked: `www/`, `build/`, `node_modules/`.

## Notes for agents

- Never add game logic here. If the adapter needs something that isn't host-specific, put it in `packages/core/src/` and add `"mobile"` to its `TARGETS` entry.
- A new file in `vscode/media/` that the app needs must be added to `MEDIA_FILES` in `scripts/build.mjs` (and to PyCharm's include list).
- CI: `.github/workflows/mobile-android.yml` builds the APK on every matching push and publishes it (from `main`, `feat/mobile-*` or a manual run) to a draft release (tag `mobile-beta-next`, created only if published). The public `mobile-beta` prerelease is a frozen snapshot of build 8, because the repo has immutable releases on; `tests.yml` runs `npm test` here.
