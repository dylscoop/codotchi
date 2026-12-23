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
| Leaderboard | **On (2026-12-23, was off).** The APK build injects the key from the `LEADERBOARD_HMAC_KEY` secret; follow-up 16 | The owner chose it: the key can be copied out of an APK, but the IDE plugins hold the same key in readable JavaScript, so the exposure is about the same |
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

## Follow-ups (noted 2026-12-02)

The next ideas for the app, in plain words. **To plan** means talk it through
before building; **later** means it's parked.

1. **One IDE pet per phone, with a pairing code** (to plan). Linking shares a
   verification code between the IDE pet and the phone, so a phone syncs with
   just one IDE pet instead of picking from a list. This shapes step 4c
   (two-way). **Update 2026-12-03:** Sync shipped with "pick the IDE pet
   once, then remember it" (Link this pet) standing in for the code; the
   pairing code is still to plan. Note: the IDE's phone-link setting is only in test builds from
   this branch until the next IDE release, so the Marketplace IDEs can't link
   yet.
2. **Fewer, simpler settings on the phone** (to plan). Keep only what a phone
   player needs, use the IDE's settings when the phone is linked, and make the
   wording much less technical.
3. **Phone pacing** (done 2026-12-02, see below). On the phone the pet idles
   and ages slowly, and only sends a nudge for attention very occasionally.
   **To chat about:** ageing a *linked* pet while the phone app is open. The
   decision so far: yes, at IDE pace and never faster, but the IDE then has to
   get the update, which needs two-way sync (step 4c) and follow-up 1.
   **Update 2026-12-03:** the Sync button (step 4c) now exists, so this is
   unblocked: the linked pet should age at IDE pace while the app is open.
   **Update 2026-12-08:** done. An open app already ticks a linked pet at game
   pace (never faster), a closed one doesn't age, and auto-sync carries the
   result to the IDE. A host test now covers it.
4. **Button revamp** (done 2026-12-17, branch `feat/mobile-touch-ui`). Rethink how the action buttons
   work. Built as a touch layer over the shared webview
   (`vscode/media/touchUi.js`, mobile only, gated by `hostFeatures.touchUi`):
   an in-game phone menu (Food, Play, Care, Stats, Camera, Items, Friends,
   Sync, Menu, IDE pets, Settings) replaces the button grid; rub to pat; a
   food stash to drag the meal or a snack onto the stage; a sponge, a pill
   and a lamp cord for care; swipes for minigames; a thought bubble instead
   of stat bars (Stats in the phone, or Settings → Touch → Show stat bars);
   haptics, sounds and a shareable photo. Settings → Touch → Classic buttons
   brings back the IDE layout. Every control proxies a hidden IDE button, so
   no game rule is duplicated and the engine is unchanged. Needs a device
   check (gesture feel, haptics, the share sheet). **Next ideas:** decor
   items dragged into the room and kept in place; a photo album app built
   from Camera shots; a widget tap that opens straight to the food stash
   when hungry; a daily care-streak calendar; shake to wake or play; a
   taller stage by default in the touch layout.
5. **Widget: just the pet** (done 2026-12-02 on Android, see below). The
   widget shows the pet roaming around, with no action buttons, and can be
   resized between a small and a large size. This replaces the
   stats-and-buttons widget.
6. **Notifications** (done 2026-12-02, see below). Goes with 3: rare,
   friendly attention nudges rather than stat alerts.
7. **Levels, then an in-game store** (later). Grow the levels system so it can
   back an in-game store.
8. **Better start menus and first-run friendliness** (reminder: plan this in
   due course).
9. **Leaderboard sign-in** (later; the phone has its own since follow-up 16). Keep the shared leaderboard on GitHub, but
   make signing in easier, and later add Google sign-in and account creation.
10. **Manage leaderboard pets from both the phone and the IDE** (done
    2026-12-08). The view-only guard is removed. Rule, chosen by the user
    (revised 2026-12-09): a synced copy keeps the pet's leaderboard status on
    the phone and back; nothing makes it deathless, and the IDE takes it
    with the normal Sync confirm. Needs a device check (follow-up 11).
11. **Device check for Sync and the widget** (to do). Beta 1.1.28, the branch
    VSIX (in VSCodium) and the PyCharm zip are built but untried on a real
    phone and IDE: link a pet, feed on the phone, Sync on both sides; check
    the take/send/different/leaderboard messages, the first-time confirm and
    the `.before-phone-sync` backup. Check the widget at 2×2, 4×2 and 4×1
    with each background, size, walk and speed setting.
12. **Widget: winter icicles float in tall widgets** (small fix). The stage is
    fitted to the widget by padding the sky above the scene, so the winter
    scene's icicles (drawn from the top edge) end up mid-sky on tall widgets.
    Draw them at the padded top, or pad with the scene's top rows instead.
    **Update 2026-12-08:** fixed in `fitStage`: the top band stays at the top
    and the extra sky goes below it (needs a look on a device in winter).
13. **PyCharm: Sync button lags the setting** (done 2026-12-03 with auto-sync). After turning the
    phone-link setting on, **Sync with phone** shows only on the next game
    tick; push a state update when the setting changes (VS Code already does).
14. **Stray `mobile-beta-next` draft** (tidy-up). `main` still has the old
    workflow that builds on push into a `mobile-beta-next` draft (build 26).
    Once this branch's manual-only workflow merges, archive and delete it with
    the mobile-beta-release skill. **Update 2026-12-03:** archived
    (`codotchi-beta-26.apk`) and deleted with beta 1.1.30. A push to `main`
    can still recreate it until this branch's workflow merges.
15. **Touch UI v2** (built 2026-12-22, branch `docs/mobile-touch-feedback`;
    needs a device check). Feedback on the touch layer (follow-up 4):
    - The phone's actions use the IDE's groups: **Feed, Play, Care,
      Discipline**, the same as the IDE.
    - Picking a group shows its tools in a **tray under the stage**, and the
      tray stays open, so you can drag food or scrub over and over without
      reopening the phone.
    - **IDE pets** moves into **Menu**.
    - New **Bag** and **Shop** icons: drag an item out of the bag onto the
      stage.
    - The **event log** moves to the bottom of the screen (shown by default),
      and the age line (age, stage, type, class) stays under the stage. Show
      the log and Show stat bars are in Settings → Touch only, not the phone.
    - **Play** works again: since 2.44.1 the IDE's Play button opens a
      dropdown inside the hidden button grid, so the phone opens the game
      list through a new `__codotchiUi.openGames()` hook.
    - **Ageing on the phone** (2026-12-22): one game day per 15 minutes open
      and awake (the IDE's pace), going to sleep adds a day (at most once per
      5 minutes, divided by the pet type's ageing multiplier; the cooldown is
      saved), and a closed app is deep idle: stats fall slowly to the floor
      and the pet doesn't age.
    - **Medicine** (2026-12-22): one dose cures on the phone (core
      `PHONE_MEDICINE_DOSES_TO_CURE`, passed to the router and the badge
      through `HostFeatures.medicineDosesToCure`; the IDEs still need 3).
      Drag the pill from the Care tray onto the pet, or from the stage: while
      the pet is sick the pill waits there until it's cured.

    Built in `touchUi.js`: the phone grid is Feed, Play, Care, Discipline,
    Bag, Shop, Stats, Camera, Log (only when the log is off the screen),
    Friends, Sync, Menu, Settings (`showLog` is a new Touch setting).
    Feed, Care, Discipline and Bag open in the tray, which stays until its ✕,
    Back, a minigame or leaving the game screen; a greyed-out group still
    opens so each tile says why. Bag tiles mirror the IDE's `#items-list`
    buttons, so a drop on the stage uses the item or puts a toy or decoration
    on the stage or away. Shop borrows the IDE shop panel. Menu has Main menu
    and IDE pets. **Next ideas:** drop a decoration where you let go (the
    engine places it now), and keep bag tiles in a fixed order (placed items
    move to the end today).

16. **The leaderboard on the phone** (built 2026-12-23, branch
    `docs/mobile-touch-feedback`; needs a device check). The owner asked for the
    full leaderboard, as in the IDE, with the key in the app.
    - Core: `hmac.ts` is HMAC-SHA256 in plain TypeScript (checked against Node
      `crypto`), so `integrity.ts` runs in the app. `leaderboardClient.ts` builds
      the signed score, live and delete issues and the live rank; VS Code uses it
      too.
    - Phone: `mobile/src/leaderboard.ts` (`PhoneLeaderboard`) signs in with the
      phone's GitHub sign-in, now asking for `gist read:user public_repo`
      (`PHONE_SIGN_IN_SCOPE`). An older gist-only token gets a 404 when it opens
      an issue, which asks to sign in again (the linked IDE pet is kept). The live
      board is pushed every 30 minutes while the app is open (`petRunId` is the
      save's `writerId`), a dying live-board pet is offered for submission, and
      going deathless withdraws the run. Saves are sealed (`seal` in the save);
      saves from before are "unverified", which can still be submitted.
    - UI: Leaderboard mode on the new-game screen, a Leaderboard app in the phone
      (sign-in, live board, rank), and Submit and Delete on the death screen.
    - Build: `mobile-android.yml` passes `secrets.LEADERBOARD_HMAC_KEY` to the
      build, and `build.mjs` puts the APK version into `clientVersion`.
    - **Watch:** phone ageing differs from the IDE (a day for going to sleep, at
      most every 5 minutes; no ageing while closed), so phone pets may climb the
      board at a different pace.

**Already planned elsewhere:**

- Step 4c, two-way sync (§4 below): built as the Sync button on 2026-12-03;
  what's left is in follow-ups 1, 3 and 10.
- iOS and the store release: Play and Apple accounts, a privacy policy, a
  release signing key and a version-number scheme (§5, review item 5).
- Custom sprites from pet photos (§Later): the uploader needs real work, or a source of good no-background images.
- High-score recording on the phone, and what a phone write means for a
  leaderboard IDE pet (review items 2 and 3).
- From `FUTURE_IDEAS.md` (was `FEATURES_SEPTEMBER_2026.md`): several pets with a switcher, visiting
  and browsing other players' live pets, language packs (en-SCO, en-AU, moo),
  and importing sprites inside the IDE.
- 3.0.0: the demo videos.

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

### 4. Link with the IDE

**Ground rule: linking must never harm an existing IDE pet.** It is opt-in on
every device, it ships in steps, and each step can be turned off without
changing any pet. The app stays fully usable without ever linking.

**Transport:** one **secret** GitHub Gist on the user's own account, found by
its description (`SYNC_GIST_DESCRIPTION`). Each IDE writes **only its own
file** (`codotchi-vscode.json`, `codotchi-pycharm.json`), so two IDEs can't
overwrite each other. A file holds a `SyncEntry`: `{ schema, host, savedAt,
pet }`, where `pet` is the same serialised `PetState` JSON as the IDE's state
file. The token only has the `gist` scope.

**Shared code:** `packages/core/src/phoneLink.ts` (synced to `vscode` and
`mobile`) is a fetch-injected, browser-safe client:
- `buildSyncEntry` / `parseSyncEntry`
- `findSyncGist`, `publishSyncEntry` (PATCH its own file, else find, else
  create a secret gist), `readSyncEntries` (GET only)
- the device flow: `requestDeviceCode` / `pollDeviceToken`, using the existing
  OAuth app (`CODOTCHI_GITHUB_CLIENT_ID`, the one PyCharm's sign-in uses)

PyCharm gets a small Kotlin port, as with the other Kotlin mirrors.

#### Step 4a: read-only (built; needs a device check)

The IDEs publish and the phone views. Nothing is ever read back into an IDE,
so IDE pets can't change.

1. **Core:** `phoneLink.ts` with unit tests (fake GitHub). **Done.**
2. **VS Code:** **Done** (`vscode/src/phoneLinkPublisher.ts`).
   - setting `codotchi.phoneLink.enabled`, default `false`
   - when it's turned on, ask for a GitHub session with the `gist` scope
     (`vscode.authentication`)
   - `vscode/src/phoneLinkPublisher.ts`: after a successful `saveState`,
     publish at most every `SYNC_PUBLISH_INTERVAL_MS` (2 min), with a trailing
     publish so the last change is sent, and once when the window loses focus
   - remember the gist id in `globalState`
   - failures are silent, apart from one "sign in again" notice on `auth`
   - it never blocks or changes a save
   - tests: throttling, and that a failure never touches the state
3. **PyCharm (ide-parity):** **Done** (`PhoneLink.kt`, `PhoneLinkService.kt`).
   - the same setting in `CodotchiSettings` / `CodotchiConfigurable`
   - a device-flow sign-in with the `gist` scope, with the token kept in
     PasswordSafe, apart from the leaderboard token
   - `PhoneLink.kt` (pure) ports `publishSyncEntry` and the 2-minute
     throttle; `PhoneLinkService.kt` holds the token and is hooked after
     each persistence save and on focus loss
4. **Phone:** **Done** (`mobile/src/link.ts`, `linkPanel.ts`).
   - an **IDE pets** link under the Menu and the afterlife (next to
     Settings) → "Sign in with GitHub" (device flow: shows the code and opens
     github.com/login/device)
   - the token is kept in Preferences, with **Sign out** to forget it
   - `CapacitorHttp` is enabled so the github.com device-flow calls work
     (github.com has no CORS)
   - the **IDE pets** screen lists each entry: name, stage, age and the four
     stats **as the IDE last saved them**, plus "In VS Code, last seen 5 min
     ago". No catch-up: the IDE closed-laptop rule takes its full loss within
     minutes, so it would show an open IDE's pet far worse than it is
   - it's view-only: there are no buttons that act on the pet
   - it refreshes on open and on resume
   - tests: `mobile/tests/link.test.mjs` with a fake fetch (signed out,
     signed in with no gist yet, two pets, a revoked token)
5. **Docs:** **Done.**
   - `BETA_TESTING.md`: how to link, and a test to try first with a
     throwaway IDE pet
   - the VS Code and PyCharm READMEs (pycharm-docs-parity), `CONTEXT.md`
     files, and this plan
6. **Verify:**
   - core, vscode, mobile and PyCharm tests
   - the vsix in VSCodium with a test GitHub account or a throwaway pet:
     turn it on, check that the gist appears as secret and holds only
     `codotchi-vscode.json`
   - the phone beta shows the pet
   - turn it off: no more writes, and the pet is unchanged

#### Step 4b: adopt an IDE pet on the phone (built 2026-12-02; needs a device check)

- **"Bring to phone"** (a button on each live IDE pet card, then a confirm
  screen) copies an IDE pet into the phone as the phone pet:
  `MobileHost.adoptPet`. The phone save is **backed up first**
  (`codotchi.save.backup.<time>`, listed in `codotchi.save.backups`, newest
  `MAX_BACKUPS` = 3 kept; older ones are emptied, as the store has no
  delete). The replaced pet is not sent to the afterlife. The copy gets
  its leaderboard status (only an already-deathless pet stays deathless) and is caught up with the
  phone offline rule from the IDE's `savedAt`. The IDE pet is untouched.
- While signed in, the phone publishes its own file, `codotchi-phone.json`
  (core `SyncHost` `"phone"`), the same way: `PhonePublisher` in
  `mobile/src/link.ts` sends at most every `SYNC_PUBLISH_INTERVAL_MS` after
  saves, with a trailing send, and at once on pause. The IDE pets screen
  lists only `IDE_SYNC_HOSTS`. The IDEs still never read the gist.
- Tests: `mobile/tests/link.test.mjs` (only the phone file is written, a
  secret gist is created when missing, the throttle, backups, deathless copy,
  refusing a dead or unreadable pet).

#### Step 4c: two-way

**Built 2026-12-03 as a Sync button** (the user's choices: newer copy wins,
pick the IDE pet once; leaderboard pets became two-way on 2026-12-08, see below):

- Each gist entry has an optional `playedAt`: when the user last changed the
  pet from the UI on that host (VS Code globalState `phoneLinkPlayedAt`,
  PyCharm `codotchi.phoneLink.playedAt`, the phone's save file). Ticks don't
  count. Older entries fall back to `savedAt`.
- Core `decideSync` (`phoneLink.ts`, ported to `PhoneSync.kt`): same pet =
  same `spawnedAt` and species; the copy with the later played-at wins.
  Outcomes `none`, `different`, `take`, `send`;
  `syncResultText` is the shared wording.
- The shared webview shows **Sync with …** under the pet when the host sends a
  `syncLabel`; it posts `sync_link`.
- **Phone:** the IDE pet is linked once (`linkedHost` in `codotchi.link`;
  Bring to phone links it too). `runPhoneSync` takes a newer IDE copy
  (adoptPet: backup, catch-up) or sends its own; a different pet
  needs a confirm.
- **IDEs:** Sync reads only the phone's file. `take`: confirm the first
  time, copy the state file to `.before-phone-sync`, deserialise, apply the
  IDE's offline decay from the phone's `savedAt`, replace through the normal
  save path, then publish. Otherwise publish now.
- **Auto-sync (built 2026-12-03):** the Gist is the hub, the local saves a
  cache. Each side runs the same Sync quietly: the IDEs at start-up, on
  window focus (at most every `SYNC_PULL_MIN_GAP_MS`, 15 s) and every
  `SYNC_PULL_INTERVAL_MS` (2 min) while in front; the phone after the cold
  start, on resume and every 2 min while open. It acts only on `take`, never
  asks about a different pet, and the IDE's first take asks with a non-modal
  prompt (once per phone copy) instead of a modal. Settings:
  `codotchi.phoneLink.autoSync`, PyCharm `phoneLinkAutoSync`, phone
  `autoSync`, all on by default. PyCharm now pushes a state update when the
  phone-link setting changes (follow-up 13).
- Still to do: ageing a linked pet at IDE pace while the phone app is open,
  managing leaderboard pets from both sides (the user wants this later), and
  the pairing code (follow-up 1), which Sync's "pick once" stands in for.

The original sketch, for reference:

- A pet is owned by one device at a time, extending the tick lease. The device
  the user last acted on holds the lease; the others follow and apply catch-up.
- Push on save (debounced), pull on resume or focus.
- `isStaleAgainst` and the lease move to browser-safe core (review item 3).
- **Before any IDE file is overwritten:** a backup next to its state file, and
  a confirm dialog the first time.
- **Leaderboard pets sync both ways (2026-12-08, revised 2026-12-09).** The
  old view-only guard is gone. A synced copy keeps the pet's leaderboard
  status: the phone copy isn't marked deathless, and an IDE taking it
  doesn't withdraw the pet. The usual one-time "first take" confirm applies.
  Phone-hatched pets are still deathless (hatch rule), so they stay so.
- The phone ignores fields it doesn't use. The `deserialise*` defaults already
  tolerate this.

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
- **Note (2026-12-02):** the uploader needs a lot of work to give good
  results. Either make it really good at cutting out the subject, or find a
  way to host or use a good image that already has no background.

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
  a committed debug-only key, and (originally) published it as the `mobile-beta`
  prerelease. See `mobile/BETA_TESTING.md`.
- **Deathless:** every mobile pet is deathless (`new_game` hatches deathless
  without the leaderboard opt-in), so the high score never updates on mobile.
  Revisit this if mobile gets its own best-run record.
- **Defaults:** settings use the VS Code defaults for now. There's no settings
  screen yet.

**Done since the spike:**

- the egg app icon and splash
- the Android Back button (closes the open screen, minimises from the pet
  screen)
- a **Settings** screen that mirrors the IDE `codotchi.*` settings, including a
  Developer section (passcode 1234)
- 48 px touch targets
- the **Android home-screen widget** (phase 3, Android half). It's a
  snapshot-only widget, as planned: stage picture, stats and status.
  **Feed**, **Pat** and **Clean** deep-link into the app.
- **Phase 2, notifications** (decided 2026-11-30: idle-speed decay; notify on
  low stats and a daily check-in):
  - **The phone offline rule** is core `projectOffline` / `catchUpOffline`.
    While closed, hunger, happiness and energy fall at the IDE idle rate
    (`OFFLINE_IDLE_POINTS_PER_HOUR`, 10 an hour before pet-type multipliers),
    never below `IDLE_STAT_FLOOR` (20). There is no ageing and no poop.
    (Superseded 2026-12-02 by phone pacing, below: half that rate, and slow
    ageing for a phone-only pet.) A
    sleeping pet finishes its sleep, and a break nap stays frozen. The IDEs
    keep `applyOfflineDecay`.
  - **Notifications:** core `offlineLowStatTimes` gives when each stat reaches
    `LOW_STAT_THRESHOLD` (30), from the same curve as catch-up, and core has
    the text (`lowStatNotification`, `checkInNotification`). `mobile/src/notifications.ts`
    plans one per stat plus a check-in 24 h after leaving. `main.ts` schedules
    them with `@capacitor/local-notifications` on pause (`MobileHost`
    `onBackground`) and cancels them on resume (`onForeground`). Both can be
    turned off in Settings → Notifications.

**Done 2026-12-02:**

- **Status bar:** `SystemBars` style `DARK` in `capacitor.config.ts`, so the
  status-bar and gesture-bar icons are light on the always-dark app (the page
  draws under the bars with `viewport-fit=cover`), and `backgroundColor`
  `#1e1e1e` so the webview isn't white before the first paint.
- **Widget: just the pet** (follow-up 5). It replaces the stats-and-buttons
  widget, its 30-minute "est." timeline and the `widget/feed|pat|clean`
  action URLs.
  - The app draws six small poses with the stage's own renderer
    (`mobile/src/widgetArt.ts`): walking right and left on two leg frames,
    and standing right and left. It sends them with a walk loop
    (`widgetFrames` in `widget.ts`): across, pause, back, pause.
  - `CodotchiWidgetProvider` plays the loop in a `ViewFlipper`, so the
    launcher animates it with no app code running. Each frame places the
    pet by setting its row's `weightSum`, and every frame shares the six
    bitmaps. That keeps an update far below Android's ~1 MB widget limit,
    which full pre-drawn frames would break.
  - A sleeping, paused or unhatched pet stands still, as does any pet with
    Reduced motion on. A sick or tired pet walks slower. An egg or a dead
    pet shows the stage picture.
  - It resizes from 2 × 2 (small) to 4 × 2 and up (large). The app only
    pushes when the look changes.
  - **Scenery and Widget settings** (2026-12-02, snapshot v3). The pet walks
    over the app's own scenery (`backgroundArt.js`, the app's Background,
    style and strength settings), drawn still for each part of the day
    (`SCENE_TIMES`: sunrise, morning, afternoon, sunset, dusk, night). The
    snapshot maps each hour to a picture, and a half-hourly widget update
    (Android's shortest) swaps it as the day goes on; it's the only reason
    for the periodic update.
  - **The app's stage, not a zoomed crop.** The scenery is drawn at the app
    stage's own shape (`#sprite-canvas`), and the snapshot carries
    `stageAspect` and `petHeight` (the poses' height, with the app's 12 px
    floor gap under the feet, over the stage height). The provider renders
    each widget for its own size (`OPTION_APPWIDGET_MIN_WIDTH`/`MAX_HEIGHT`,
    redrawn on resize): `fitStage` fits the whole stage to the widget's width
    with the ground at the bottom, adding sky above in a tall widget or
    trimming it in a wide one (RGB_565, at most 150k pixels, no smoothing),
    and the walking strip's `weightSum` makes the pet the same size against
    the stage as in the app. Settings → **Widget**: Background (Scenery,
    Dark, See-through), Pet size (Smaller, As in the app, Bigger), Walk
    about, Walking speed.
  - iOS: WidgetKit can't flip frames like this. It will need a static pose,
    or a timeline of poses (review item 1).

- **Phone pacing and nudges** (follow-ups 3 and 6; decided 2026-12-02):
  - While closed, stats fall at **half** the IDE idle rate
    (`PHONE_OFFLINE_RATE_FACTOR`, so `OFFLINE_IDLE_POINTS_PER_HOUR` is 5),
    still never below 20.
  - **Ageing** (revised 2026-12-22, follow-up 15): a closed app is deep
    idle, so no pet ages while closed (it was 2 game days a real day for a
    phone-only pet). `catchUpOffline` marks the calendar-day bump
    (`applyDailyAgeBump`) as done, so a day away adds nothing. While the app
    is open the pet ages at the IDE's pace, one game day per 15 minutes awake
    (12 asleep), times the pet type's multiplier. Going to sleep with the
    app open adds a day (core `addPhoneSleepDay`, event `aged_by_sleep`)
    at most once per `phoneSleepDayCooldownMs` (5 minutes over the ageing
    multiplier); `MobileHost` keeps `sleepDayAt` in the save so a restart
    doesn't reset it. A break nap doesn't count.
  - **Nudges** (`mobile/src/notifications.ts`): one friendly nudge in the
    pet's voice (core `wantNotification`) when a stat first reaches
    `WANT_STAT_THRESHOLD` (50), not in the first hour; one plain alert when a
    stat reaches the floor (`lowStatNotification`); check-ins after 1, 2 and 3
    days. `capPerDay` keeps the earliest, at most two in any 24 hours. The
    old per-stat alerts at 30 are gone (their ids are still cancelled), and a
    paused pet gets nothing.

**Gaps for the next milestones:**

- iOS widgets need a Mac CI.
- notifications are inexact on Android 12+ without the exact-alarm
  permission. That's fine for "getting low"; leave it unless testers complain.

**Revised estimates:** the shell took far less than the two weeks estimated,
because the webview needed almost no changes. Phase 1 is done. Phase 3
(widgets) is done for Android; iOS waits for the store-release CI. Phase 2
(notifications) is done for Android. Next is phase 4 (linking). Linking will be opt-in and read-only first, with backups before any
overwrite. (Leaderboard pets became two-way on 2026-12-08: see step 4c.)

## Architecture (as built)

```text
  vscode/media/ (webview: sidebar.html/js/css, sprites, art) ──copy──┐
                                                                     ▼
  WebView page   hostShim.js ─▶ sidebar.js ─▶ acquireVsCodeApi().postMessage
                                    ▲                    │
                     window.postMessage(stateUpdate)     ▼ window.__codotchiSend
                                    │            main.ts (Capacitor glue: Preferences,
                                    │             appStateChange, backButton)
                                    │                    │
                                    └──── MobileHost (one operation queue) ◀──┘
                                           routeCommand · buildStateUpdate · tick
                                           catchUp · MOBILE_GAME_CONFIG
                                                 ▲ synced copies (sync-core.mjs)
                                           packages/core/src
```

- **One engine, one UI.** `mobile/src` holds only `mobileHost.ts` (storage,
  timers, transport) and `main.ts` (Capacitor glue). Everything else is a
  synced copy of core, or the copied webview.
- **Storage:** one `SaveFile` document (`schema`, `savedAt`, `writerId`, pet,
  trainer, afterlife, high score). It's read once at cold start, and written
  after every action, on pause, and every 30 s while ticking.
- **Lifecycle:** every operation goes through one promise queue. Resume catches
  up in memory from the pause save, and never reloads from storage.
- **CI:** `mobile-android.yml` tests, builds and signs with the beta key. It
  publishes from `main`, `feat/mobile-*` or a manual run.

## Architecture review (2026-11-30)

An independent review of the spike. These items were **fixed straight away**:

- **Resume reloaded storage over the in-memory pet.** A tap during the reload
  could be lost. It's now in-memory catch-up behind one operation queue.
- **Four keys written every 3 s.** It's now one versioned `SaveFile`, saved
  on actions, on pause and every 30 s. It has a `writerId` for sync.
- **CI published from any branch,** and builds could race each other. It's now
  limited to `main`, `feat/mobile-*` and manual runs, with one build at a
  time.
- **Smaller fixes:**
  - catch-up events such as `auto_woke_up` are now shown
  - `reset_high_score` no longer replays the pet's events
  - the viewport and body class are now covered by a test

**Open: decide before phase 2:**

1. **Offline rules for a phone. (Done:** idle-speed decay, core
   `projectOffline`. See "Done since the spike".**)** `applyOfflineDecay` is the IDE's
   closed-laptop model:
   - loss is capped at 60%
   - stats never drop below 20
   - no poop, no attention calls
   - no ageing

   On a phone the app is closed most of the time, so the pet would barely
   change. It would also give notifications nothing to fire on. Decide the
   mobile offline rules, then add a deterministic
   `projectOffline(state, fromMs, toMs, config)` to core. It would return the
   end state plus a timeline of threshold crossings. `catchUp`, notification
   scheduling and the iOS widget timeline would all use it, so they can't
   disagree.
2. **Move to core:**
   - notification text (N2, `attentionMessage`)
   - the pure part of `vscode/src/criticalStatNotifier.ts`
   - high-score recording (`extension.ts` `handleStateUpdate`). A pet synced
     from the IDE can be mortal.
3. **Sync format and seals.**
   - Move `isStaleAgainst` (Node-only `safeStateFile.ts`) and the tick lease
     (`vscode/src/tickLease.ts`) into browser-safe core.
   - Decide what an unsealed phone write does to an IDE pet's leaderboard
     eligibility. Today `verifySeal` marks it unverified.
4. **Platform hooks.** Add optional `onSaved(snapshot)` /
   `scheduleNotifications(timeline)` deps to `MobileHost` for widgets and
   notifications. iOS App Group storage probably needs a small custom plugin.
5. **Release versioning.** `versionCode` comes from the CI run number, which is
   fine for the beta. Play Store releases need their own scheme and a release
   key from CI secrets.

No CHANGELOG entries until it's published.
