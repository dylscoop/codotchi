# Codotchi mobile: beta changelog

Every Android APK build, newest first. The build number is the
`mobile-android` workflow run number. From build 25 the version is
**1.1.<build>** (e.g. 1.1.25), in the release title, the APK name and
Settings → Apps → Codotchi Beta; builds up to 24 were `0.1.0-beta.<build>`.
From build 40 the version is **1.2.<patch>**, where the patch counts from 0
(build 40 is 1.2.0).
From build 25, only a requested beta builds an APK (pushes don't), so each
new entry is a beta.

- **Where to get a build:**
  - **Draft:** a draft release on GitHub, visible only to you. At most three
    are kept (see `BETA_TESTING.md`).
  - **Archived:** an older APK in the main checkout's `mobile/archive/apk/`.
  - **Artifact:** a workflow artifact (`codotchi-beta-<build>`), kept for 90
    days. Only builds up to 24 have these.
  - **Replaced:** published on the old single release, then overwritten by a
    later build.
- Failed builds made no APK. They're listed so the numbers have no gaps.
- The `mobile-beta-release` skill adds an entry here for each new beta.

## 1.2.3: one dose of medicine
- 2026-12-22 · `docs/mobile-touch-feedback` · `27171d9` · **Draft** (build 43)
- **Medicine:** one dose cures a sick pet.
- **The pill waits on the stage** while your pet is sick: drag it onto your
  pet. You can also drag it from Medicine in the Care tray.
- A sponge or pill dropped away from your pet goes back on the stage to try
  again.

## 1.2.2: Play fixed, and ageing only while open
- 2026-12-22 · `docs/mobile-touch-feedback` · `f137697` · **Draft** (build 42)
- **Play works again:** tap Play in the phone to pick a game.
- **The age line** (age, stage, type and class) stays under the stage.
- **The log** shows by default, at the bottom of the screen. Show the log
  and Show stat bars are in Settings → Touch only; the Log app appears only
  when the log is hidden.
- **Ageing:** your pet only ages while the app is open, a day every 15
  minutes awake. Putting it to sleep adds a day, at most once every 5
  minutes (sooner for faster-ageing types). While the app is closed it
  doesn't age, and its stats fall slowly but never below 20.

## 1.2.1: a tray under the stage, Bag and Shop
- 2026-12-22 · `docs/mobile-touch-feedback` · `d2c5052` · **Draft** (build 41)
- **Phone actions match the IDE:** Feed, Play, Care and Discipline (Praise
  and Scold now live in Discipline).
- **Tray under the stage:** Feed, Care, Discipline and Bag open below your
  pet and stay open, so you can feed or scrub again without reopening the
  phone. Close it with ✕ or Back.
- **Bag and Shop:** drag an item from the Bag onto the stage to use it, or to
  put a toy or decoration out (drag again to put it away). The Shop opens
  inside the phone.
- **Menu** now holds Main menu and IDE pets.
- **Log:** the event log is off the stage by default; read it in the Log
  app, or turn on "Show log" at the top of the phone ("Show stats" sits next
  to it).
- **From the IDE versions:** Scoop Coins, the Codotchi Shop and hats; toys
  and decorations on the stage that wear out; southern-hemisphere seasons;
  levels, achievements and daily challenges on by default.

## 1.2.0: a touch-first phone layout
- 2026-12-17 · `feat/mobile-touch-ui` · `46a2e20` · **Archived** (`codotchi-beta-1.2.0.apk`)
- **New touch layout:** no button grid and no stat bars. Tap the phone icon
  in the corner for an app menu: Food, Play, Care, Stats, Camera, Items,
  Friends, Menu, IDE pets and Settings.
- **Rub the pet to pat it.** Tap it to make it hop and look at you; poke it
  too much and it gets cross.
- **Food stash:** drag the meal onto the stage, or drop a snack where you
  want it and the pet walks over to eat it.
- **Care by touch:** scrub poop away with a sponge, drag the pill onto the
  pet, pull the lamp cord for sleep and wake.
- **Needs:** a thought bubble over the pet and a badge on the phone icon show
  what it wants. Tap the bubble to open the app that helps. The Stats app
  shows the bars and can keep them on screen.
- **Minigames:** swipe on the stage as well as tapping the buttons.
- **Vibration, sounds and a Camera app** that shares a picture of your pet.
- **Settings → Touch:** show stat bars, vibration, sounds, and Classic
  buttons to bring back the old layout.
- **From the IDE 2.43.0 update:** care animations, new egg rules and faster
  hatching.
- **Sync:** pets newly made in the IDE now show up in the phone's IDE pets
  list, and Sync no longer says both copies are newest.
- The version moves to 1.2.0. It still installs over 1.1.x and keeps your
  pet.

## 1.1.39: leaderboard pets keep their status
- 2026-12-16 · `fix/mobile-device-check` · `6d01303` · **Archived** (`codotchi-beta-1.1.39.apk`)
- **Sync:** a leaderboard pet keeps its leaderboard status when it syncs
  between the phone and the IDE. Nothing makes it deathless, and the IDE no
  longer asks to swap it.
- Otherwise the same app as 1.1.37.

## 1.1.38: no beta
- 2026-12-09 · push build on `leaderboard`; it made no APK.

## 1.1.37: leaderboard pets sync both ways
- 2026-12-09 · `feat/mobile-pacing` · `adc4589` · **Archived** (`codotchi-beta-1.1.37.apk`)
- **Sync:** a leaderboard pet now syncs both ways. Play it on the phone and
  your IDE can take that copy, and the pet stays on the leaderboard.
- **Widget:** in winter, the icicles stay at the top of tall widgets instead
  of floating in the sky.

## 1.1.36: a smoother widget
- 2026-12-07 · `feat/mobile-pacing` · `2f19e1e` · **Archived** (`codotchi-beta-1.1.36.apk`)
- **Widget:** the pet glides across in small steps instead of jumping.
- **Widget:** an egg (or a pet that can't walk) shows one stage filling the
  widget, not a smaller stage on top of the scenery.
- In winter a cat's cat tree stands in the middle of the stage and the
  Christmas tree stays; Stugotchi's cat tree no longer covers the snowman.
- Stugotchi can have 5 snacks on the floor at once (everyone else still 3).
- Senior dogs walk with legs swinging from the shoulder and hip.

## 1.1.31 to 1.1.35: no beta
- 2026-12-03 to 2026-12-07 · push builds on `fix/winter-cat-tree-centre`
  (31 to 33), `main` (34, cancelled) and `v2.42.1` (35); they made no APK
  release.

## 1.1.30: Auto-sync with your IDE
- 2026-12-03 · `feat/mobile-pacing` · `03ab664` · **Archived** (`codotchi-beta-1.1.30.apk`)
- **Auto-sync:** with an IDE pet linked, the phone checks for a newer copy
  by itself when the app opens, when you come back to it, and every 2
  minutes while it's open. It takes the IDE's copy only when you played with
  it there more recently (your phone pet is backed up first) and says so;
  otherwise nothing pops up.
- The matching IDE test builds do the same, so a change on the phone reaches
  VS Code or PyCharm within seconds of switching. The IDE asks the first time.
- New setting: Settings → IDE link → **Auto-sync** (on by default).

## 1.1.29: no beta
- 2026-12-03 · `fix/winter-cat-tree-centre` · `7400da5` · a push build on
  another branch; it made no APK release.

## 1.1.28: Sync with your IDE
- 2026-12-03 · `feat/mobile-pacing` · `a9192cb` · **Archived** (`codotchi-beta-1.1.28.apk`)
- **Sync with your IDE:** link one IDE pet (IDE pets → Link this pet, or
  Bring to phone), and a "Sync with VS Code" (or PyCharm) button appears
  under your pet. Sync keeps whichever copy you played with last: the phone
  takes a newer IDE copy (your phone pet is backed up first), or sends its
  own so you can press "Sync with phone" in the IDE.
- Needs the matching IDE test build for the IDE's Sync button.
- **Leaderboard pets** stay view-only: changes made on the phone stay on the
  phone.

## 1.1.27: the widget shows the app's stage
- 2026-12-02 · `feat/mobile-pacing` · `da9639e` · **Archived** (`codotchi-beta-1.1.27.apk`)
- **Widget:** shows the app's whole stage instead of a zoomed-in crop, with
  your pet the same size as in the app, standing on the ground. A taller
  widget shows more sky; it redraws when you resize it.
- **Widget pet size:** Smaller, As in the app, or Bigger.
- **Up to date with IDE 2.42.0:** click to evolve, evolution waits while your
  pet is unwell, and the secret egg animal.
- **Version numbers:** betas are now 1.1.<build>, and an APK is only built
  when a beta is asked for.

## Build 26: `main` after IDE 2.42.0
- 2026-12-02 · `main` · `d51bb63` · **Archived** (`codotchi-beta-26.apk`)
- Built by `main`'s old workflow, which still builds on every push until
  this branch is merged. It has the IDE 2.42.0 changes but none of the
  phone pacing or widget changes since build 17.

## Build 25: same as build 24
- 2026-12-02 · `feat/mobile-pacing` · `c46d20f` · artifact only
- Only this changelog changed.

## Build 24: the widget's scenery is back, with Widget settings
- 2026-12-02 · `feat/mobile-pacing` · `93f7799` · **Archived** (`codotchi-beta-24.apk`)
- **Widget scenery:** your pet walks over the same scenery as the app again
  (sky, trees, ground and season), and the sky follows the time of day.
- **Widget settings:** Settings → Widget: background (Scenery, Dark or
  See-through), pet size, walk about on or off, and walking speed. Changes
  show on the widget straight away.
- **IDE link in Settings:** says whether the phone is linked, with a button
  to the IDE pets screen to sign in.

## Build 23: same as build 24
- 2026-12-02 · `feat/mobile-pacing` · `93f7799` · artifact only
- The automatic push build of build 24's commit.

## Build 22: same as build 20
- 2026-12-02 · `feat/mobile-pacing` · `7e9a751` · artifact only
- Only this changelog was added. The app is the same as build 20.

## Build 21: not a mobile build
- 2026-12-02 · `feat/evolution-reveal` · `9b9d699` · artifact only
- An IDE branch whose webview change triggered the workflow. Not a beta.

## Build 20: private draft releases
- 2026-12-02 · `feat/mobile-pacing` · `87b21be` · **Archived** (`codotchi-beta-20.apk`)
- **The app is the same as build 18.**
- From now on, each beta is a private draft release, made only when asked
  for. At most three are kept; older APKs are archived.

## Build 19: same as build 20
- 2026-12-02 · `feat/mobile-pacing` · `87b21be` · artifact only
- The automatic push build of build 20's commit.

## Build 18: phone pacing and friendly nudges
- 2026-12-02 · `feat/mobile-pacing` · `5b2ebe0` · **Archived** (`codotchi-beta-18.apk`)
- **Slower while closed:** hunger, happiness and energy fall half as fast
  while the app is closed.
- **Ageing while closed:** a phone-only pet now grows up slowly while the app
  is closed. A pet on a phone signed in to the IDE link doesn't age while
  closed (the IDE owns its age). While you play, it ages as fast as before.
- **Notifications:** gentler and rarer. You get a friendly nudge from your pet
  when it wants something, and one alert if it gets very hungry, bored or
  tired. There are check-ins after the first few days away, never more than
  two notifications a day. The old "getting low" alert for each stat is gone.
- **Settings:** the Notifications options are reworded to match.
- Includes build 17's widget.

## Build 17: the widget is just the pet
- 2026-12-02 · `feat/mobile-spike` · `ad3f281` · Replaced
- **Widget:** the home-screen widget now shows only your pet, walking left
  and right. Tap it to open the app. Resize it from small to large. A
  sleeping, paused or unhatched pet stands still, and a sick or tired one
  walks slower.
- **Removed:** the widget's stats, its Feed/Pat/Clean buttons and its "est."
  estimates.

## Build 16: same as build 15
- 2026-12-02 · `mobile-beta-2` · `7e08cdb` · artifact only
- A push of build 15's commit under another ref.

## Build 15: merged to main
- 2026-12-02 · `main` · `7e08cdb` (#8349) · Replaced
- **The app is the same as build 14.** This is the mobile spike merged into
  `main`.

## Build 14: up to date with IDE 2.41.1
- 2026-12-02 · `feat/mobile-spike` · `bfa7e7d` · Replaced
- Rebuilt on top of IDE release 2.41.1. Nothing changes on the phone (the
  leaderboard is off there).

## Build 13: up to date with IDE 2.41.0
- 2026-12-02 · `feat/mobile-spike` · `5415cdc` · Replaced
- Rebuilt on top of IDE release 2.41.0. **Game rule:** a senior pet can only
  die of old age after a day on which it was sick.

## Build 12: Bring to phone, and a cleaner look
- 2026-12-02 · `feat/mobile-spike` · `d0fc421` · Replaced
- **Bring to phone:** copy one of your IDE pets onto the phone. Your phone pet
  is backed up first, and the IDE pet is never changed. While signed in, the
  phone shares its own pet in the sync gist.
- **Widget:** while the app is closed, it shows estimated stats, marked
  "est.". (Replaced in build 17.)
- **Look:** the status-bar and gesture-bar icons stay light on the dark app,
  and there's no white flash at start-up.

## Build 11: betas move to a draft release
- 2026-12-02 · `feat/mobile-spike` · `05b97de` · Replaced
- **The app is the same as build 8.** New builds go to a draft release; the
  public release stays on build 8.

## Build 10: failed
- 2026-12-02 · `feat/mobile-spike` · `53eedc8`
- A docs-only change. Its publish step failed, because the public release
  could no longer be changed.

## Build 9: same as build 8
- 2026-12-01 · tag `mobile-beta` · `01b77a6` · artifact only
- Built when the public `mobile-beta` release was made.

## Build 8: IDE pets
- 2026-12-01 · `feat/mobile-spike` · `01b77a6` · **Archived** (`codotchi-beta-8.apk`)
- This was the public beta until 2026-12-02.
- **IDE pets:** sign in with GitHub and see your VS Code and PyCharm pets on
  the phone, with their stats and when they were last seen. It's view-only.
  It needs the IDE's new phone-link setting.

## Build 7: notifications
- 2026-11-30 · `feat/mobile-spike` · `42a1ac7` · Replaced
- **While closed:** hunger, happiness and energy keep falling while the app is
  closed (never to zero), and a sleeping pet finishes its sleep.
- **Notifications:** when a stat gets low, and a check-in after a day away.
  Both can be turned off in Settings.

## Build 6: widget text fix
- 2026-11-30 · `feat/mobile-spike` · `2f5fc2e` · Replaced
- Fixes build 5's failure (a bad character in the widget's description).

## Build 5: failed
- 2026-11-30 · `feat/mobile-spike` · `cb0184e`
- **Settings:** a Settings screen with display and gameplay options,
  Developer mode, and bigger buttons.
- **Widget:** the first home-screen widget, with stats and Feed, Pat and
  Clean buttons.
- First shipped in build 6.

## Build 4: Back button, icon, safer saves
- 2026-11-30 · `feat/mobile-spike` · `bd98073` · Replaced
- **Back button:** Android Back closes the open screen before leaving the app.
- **Icon:** a Codotchi egg launcher icon and splash screen.
- **Saves:** safer. One save file, and reopening the app no longer reloads
  from storage.

## Build 3: first installable beta

- 2026-11-30 · `feat/mobile-spike` · `8f9c1be` · Replaced
- **The full game** from the IDE sidebar on Android: hatch, feed, play the
  minigames, sleep, clean, medicine, items and the afterlife. The pet is
  saved on the phone.

## Builds 1 and 2: failed

- 2026-11-30 · `feat/mobile-spike` · `689facf`, `efe8e35`
- **Build 1:** the Android build failed (the version code was computed too
  late). Build 2 fixed that.
- **Build 2:** it built, but the repo's tag rules stopped CI from making the
  release. From build 3, CI uploads to a release an admin made.
