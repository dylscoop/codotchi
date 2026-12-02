# Codotchi mobile: beta testing on your Android phone

> **Beta.** This is an early test build of the Codotchi mobile app. It's signed
> with a debug-only key and isn't on the Play Store. Expect rough edges, and
> expect your save to be wiped at some point before the real release.

Every push that changes the app (`mobile/`, `packages/core/`, `vscode/media/`)
makes GitHub build a fresh APK and attach it to a release. You never need
Android Studio or a cable to test it.

- **Latest build:** a **draft** release titled "Codotchi mobile beta (draft)"
  at <https://github.com/dylscoop/codotchi/releases>. Only repo admins can see
  drafts, so **sign in to GitHub in your phone's browser** first.
- **Public snapshot:** the `mobile-beta` prerelease holds **build 8** (IDE pets
  and notifications) and never changes. Anyone can download it without
  signing in: <https://github.com/dylscoop/codotchi/releases/download/mobile-beta/codotchi-beta.apk>

## What's in the beta

- The full Tamagotchi-style game from the IDE sidebar: hatch, feed, snack, play
  the minigames, sleep, clean, medicine, praise and scold, items, and the
  afterlife.
- Your pet is saved on the phone, and it keeps going while the app is closed:
  hunger, happiness and energy drop by about 5 points an hour, never below 20.
  It ages slowly (2 game days a day), and faster while you play. If you're
  signed in to the IDE link, it doesn't age while closed at all. It doesn't
  poop while closed, and a sleeping pet finishes its sleep. (The IDEs keep
  their own closed-laptop rule.)
- **Notifications** while the app is closed, never more than two a day: a
  friendly nudge from your pet when it wants something, one alert if it gets
  very hungry, bored or tired, and a check-in after each of the first three
  days away. Android 13+ asks for permission the first time. Turn them off in
  Settings → Notifications. They're worked out when you leave the app, so they
  can be a few minutes late if the phone is saving battery.
- Every pet is **deathless**: it can get sick or die of old age, but not from
  neglect.
- **Settings** (the Settings link under Menu): display, gameplay, the character
  passcode and **Developer mode**. Turn Developer mode on and enter passcode
  `1234` for faster ageing (the multiplier), a health floor, and the Friends and
  Boss Battle previews, as in the IDEs.
- A **home-screen widget**: long-press the home screen → **Widgets** →
  **Codotchi Beta**. It shows just your pet, walking left and right. Drag its
  edges to make it small (2 × 2) or large (4 × 2 or more). Tap it to open the
  app. A sleeping pet stays still, and a sick or tired one walks slower.
- **IDE pets**: see your VS Code and PyCharm pets on the phone, and **bring a
  copy** of one to the phone. See [Linking your IDE pets](#linking-your-ide-pets)
  below.
- The status bar and gesture bar icons stay light on the dark app, whatever
  your phone's theme.

Not in the beta yet: playing with the *same* pet on the IDE and the phone (a
copy brought to the phone goes its own way).
There's no leaderboard, token cost or coding achievements on mobile by design.

## One-time setup

1. **Enable installing from your browser.** On the phone, open **Settings →
   Apps → Special app access → Install unknown apps**. Pick the browser you'll
   download with (for example Chrome) and turn on **Allow from this source**.
   The exact menu names vary by phone maker. Searching Settings for "unknown
   apps" finds it.
2. **Allow Play Protect to install it.** When you install it for the first
   time, Play Protect may warn about an unrecognised developer. Tap **More
   details → Install anyway**. It's expected for a debug-signed beta.

## Install or update the beta

1. On the phone, sign in at <https://github.com>, then open
   <https://github.com/dylscoop/codotchi/releases>.
2. Find **Codotchi mobile beta (draft)**. Under **Assets**, tap
   **`codotchi-beta.apk`** to download it. If the site shows the mobile layout
   without assets, tap **Desktop site** in the browser menu. (For build 8
   without signing in, use the public snapshot link above.)
3. Open the download (from the notification or your Downloads app) and tap
   **Install**. If it's an update, tap **Update**.
4. Open **Codotchi Beta** from your app drawer.

Updates install over the previous beta and keep your pet, because every beta
APK is signed with the same key. The release notes show the build number. The
app's version is `0.1.0-beta.<build>` (see **Settings → Apps → Codotchi Beta**).

## Trigger a new build yourself

- **Automatic:** push a commit that touches `mobile/`, `packages/core/`,
  `vscode/media/` or `scripts/sync-core.mjs` to `main` or a `feat/mobile-*`
  branch. Other branches build too, but only keep the APK as a workflow
  artifact.
- **By hand:** open **Actions → mobile-android → Run workflow** on GitHub, and
  pick the branch.

Each run also keeps the APK as a workflow artifact (`codotchi-beta-<build>`) for
90 days. That's handy for going back to an older build. Artifacts download as a
zip, so the release link is easier on a phone.

Note: the release always holds the **most recent** published build.

## Public beta link

The repo's tag ruleset doesn't let the Actions bot create tags, and a release
needs a tag to be public. The repo also has **immutable releases** on: once a
release is published, its APK can never be replaced and its tag is permanent.

So the public `mobile-beta` prerelease (published 2026-12-01) is a fixed
snapshot of build 8, and CI puts every newer build on the draft. To make a
newer build public, an admin publishes the draft, which creates the permanent
`mobile-beta-next` tag. After that, rename the draft's tag in the workflow
(for example `mobile-beta-2`), or the next build will fail.

## Linking your IDE pets

The phone can show your IDE pets and bring a copy of one over. It only ever
reads the IDE pets, so nothing you do on the phone can change an IDE pet.

> **The IDE setting isn't in the Marketplace builds yet.** It comes with the
> next IDE release. Until then, install the test builds made from this branch
> (`codotchi-<version>.vsix` into VSCodium or VS Code, and the PyCharm plugin
> zip). If you can't find the setting below, you're on a Marketplace build.

1. In the IDE, turn on the link:
   - **VS Code:** Settings → search `codotchi.phoneLink.enabled` → tick it,
     and allow the GitHub sign-in it asks for.
   - **PyCharm:** Settings → Tools → Codotchi → tick **(Beta) Show this pet in
     the Codotchi phone app**, then enter the code it shows on GitHub.
   The IDE then writes its pet to a **secret gist** on your GitHub account
   ("Codotchi pet sync"), at most every 2 minutes and when the window loses
   focus. Each IDE writes only its own file in it.
2. On the phone: Menu → **IDE pets** → **Sign in with GitHub**. Copy the code,
   tap **Open GitHub**, enter it, then come back to the app. Use the same
   GitHub account as the IDE.
3. Your IDE pets appear with their stats as last saved and "last seen" times.
   **Refresh** reloads them; they also reload when you come back to the app.
4. **Bring to phone** (optional) under a pet copies it to the phone as your
   phone pet. Your current phone pet is **backed up on the phone first** (the
   last 3 backups are kept) and isn't sent to the afterlife. The copy is
   deathless like every phone pet, and it catches up from when the IDE last
   saved it. The IDE pet stays exactly as it is.

While signed in, the phone also writes its own pet to its own file in the gist
(`codotchi-phone.json`), at most every 2 minutes and when you leave the app.
The IDEs never read it.

To stop: untick the setting in the IDE (no more writes), and **Sign out of
GitHub** on the phone (no more phone writes). The gist can be deleted on GitHub at any time.

## What to test

- [ ] Hatch a pet, then feed, play a minigame, clean and put it to sleep.
- [ ] Swipe the app away (close it fully), reopen it, and check the pet is still
      there.
- [ ] Close the app for a few hours, reopen it, and check hunger, happiness
      and energy have dropped by about 5 an hour (never below 20).
- [ ] Note the pet's age, leave the app closed overnight, and check it's about
      2 days older (not signed in to the IDE link) or the same (signed in).
- [ ] Allow notifications, feed the pet to full, leave the app, and check a
      friendly nudge arrives after several hours, and never more than two in
      a day. Tapping one opens the app, and reopening the app clears any that
      are still due.
- [ ] Rotate the phone, try the afterlife, and check nothing overlaps the notch
      or the gesture bar.
- [ ] Press the Android back button in a minigame, the menu or Settings: it
      should go back a screen, and only leave the app from the main pet screen.
- [ ] Change display settings (text size, pet size, background), tap **Done**:
      the screen redraws with your pet intact.
- [ ] Turn on Developer mode with passcode `1234` and check the pet ages faster.
- [ ] Add the widget and check the pet walks across and back. Resize it to
      small and to large: the pet still walks and isn't cut off. Tap it: the
      app opens. Put the pet to sleep in the app, leave, and check the widget
      pet stands still and looks asleep.
- [ ] With your phone in **light** mode, check the status bar icons (clock,
      battery) are still readable at the top of the app.
- [ ] IDE pets: first try it with a throwaway IDE pet if you can. Turn the link
      on in one IDE, sign in on the phone, and check the pet shows with the
      right name and stats. Check on GitHub that the gist is **secret** and
      only has the IDE's own file. Turn the link off and check the IDE pet is
      unchanged.
- [ ] Bring to phone: tap **Bring to phone** on an IDE pet and confirm. The
      app shows that pet; the IDE pet is unchanged. Leave the app and check
      the gist now also has `codotchi-phone.json`, and that the IDE files
      weren't changed by the phone (their history on GitHub).
- [ ] Note anything that's hard to tap or doesn't fit the screen.

## Try it in a desktop browser instead

No phone needed. Run this from the repo:

```bash
cd mobile
npm install
npm run build
npm run serve        # http://localhost:8100
```

Open the page in Chrome and press **Ctrl+Shift+M** for a phone-sized view. The
save lives in the browser's localStorage under `CapacitorStorage.codotchi.*`. To
fake time away, close the tab, edit `savedAt` in `CapacitorStorage.codotchi.save`,
then open the page again (a reload saves the open pet over your edit first).

## Uninstall

Long-press **Codotchi Beta → App info → Uninstall**. This deletes the save.

## Troubleshooting

| Problem | Fix |
|---|---|
| "App not installed" when updating | An APK signed with a different key is installed (for example, one you built yourself). Uninstall Codotchi Beta, then install again. |
| Nothing happens when you tap the APK | Step 1 of the setup isn't done for the app that opened the file. Allow that app too, or open the file from the Files app. |
| The release has no APK | The build failed or is still running. Check the latest **mobile-android** run under **Actions**. |
| Blank white screen | Report it with the build number. Running `npx cap run android` from a computer with Android Studio shows the WebView console. |
