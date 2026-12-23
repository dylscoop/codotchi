# Codotchi mobile: beta testing on your Android phone

> **Beta.** This is an early test build of the Codotchi mobile app. It's signed
> with a debug-only key and isn't on the Play Store. Expect rough edges, and
> expect your save to be wiped at some point before the real release.

Each beta is a **draft** release titled "Codotchi mobile beta <version> (draft)"
at <https://github.com/dylscoop/codotchi/releases>. Only repo admins can see
drafts, so **sign in to GitHub in your phone's browser** first. There are at
most three; older APKs are archived off GitHub. You never need Android Studio
or a cable to test it. There's no public beta.

## What's in the beta

- The full Tamagotchi-style game from the IDE sidebar: hatch, feed, snack, play
  the minigames, sleep, clean, medicine, praise and scold, items, and the
  afterlife.
- Your pet is saved on the phone, and it keeps going while the app is closed:
  hunger, happiness and energy drop by about 5 points an hour, never below 20.
  It only ages while the app is open: a day every 15 minutes, and putting it
  to sleep adds a day (at most once every 5 minutes). It doesn't poop while
  closed, and a sleeping pet finishes its sleep. (The IDEs keep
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
  **Codotchi Beta**. It shows your pet walking left and right over the same
  scenery as the app, which follows the time of day. It shows the app's whole
  stage with the pet at the same size, like in the app. Drag its edges to make
  it small (2 × 2) or large (4 × 2 or more). Tap it to open the app. A
  sleeping pet stays still, and a sick or tired one walks slower. Change its
  background, pet size and walking in Settings → **Widget**.
- **IDE pets**: see your VS Code and PyCharm pets on the phone, and **bring a
  copy** of one to the phone. See [Linking your IDE pets](#linking-your-ide-pets)
  below.
- The status bar and gesture bar icons stay light on the dark app, whatever
  your phone's theme.

Not in the beta yet: playing with the *same* pet on the IDE and the phone (a
copy brought to the phone goes its own way).
There's no token cost or coding achievements on mobile by design. The
leaderboard is there: hatch with Leaderboard mode on, then use the phone's
Leaderboard app.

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
2. Find the newest **Codotchi mobile beta <version> (draft)**. Under **Assets**,
   tap **`codotchi-beta-<version>.apk`** to download it. If the site shows the
   mobile layout without assets, tap **Desktop site** in the browser menu.
3. Open the download (from the notification or your Downloads app) and tap
   **Install**. If it's an update, tap **Update**.
4. Open **Codotchi Beta** from your app drawer.

Updates install over the previous beta and keep your pet, because every beta
APK is signed with the same key. Each beta has a version like **1.2.0**: the
last number goes up with each beta. You'll find it in the release title and
under **Settings → Apps → Codotchi Beta**. Earlier betas were `1.1.<build>`
(up to 1.1.39) and, up to build 24, `0.1.0-beta.<build>`.

## What changed in each build

See [CHANGELOG.md](CHANGELOG.md): every APK build, newest first, with what
changed and where to get it.

## Make a new beta

- **Ask Claude** for a mobile beta: the `mobile-beta-release` skill pushes the
  branch, runs the build once, and tidies the old releases.
- **By hand:** open **Actions → mobile-android → Run workflow** on GitHub and
  pick the branch.

Pushes don't build an APK; the build only runs when a beta is asked for, at
the end of a piece of work, so there are few rebuilds. The mobile tests still
run on every pull request (`tests.yml`).

## Why drafts

The repo's tag ruleset doesn't let the Actions bot create tags, a release needs
a tag to be public, and **immutable releases** would lock a published APK for
good. A draft avoids all three, and only you can see it. The old public
`mobile-beta` prerelease (build 8) was removed on 2026-12-02; its APK is in the
archive.

## Linking your IDE pets

The phone can show your IDE pets, bring a copy of one over, and **sync** it
both ways, by itself (**auto-sync**) or with the **Sync** button. Neither side
ever takes a leaderboard pet's phone copy.

> **The IDE setting isn't in the Marketplace builds yet.** It comes with the
> next IDE release. Until then, install the test builds made from this branch
> (`codotchi-<version>.vsix` into VSCodium or VS Code, and the PyCharm plugin
> zip). If you can't find the setting below, you're on a Marketplace build.

1. In the IDE, turn on the link:
   - **VS Code:** Settings → search `codotchi.phoneLink.enabled` → tick it,
     and allow the GitHub sign-in it asks for.
     It's in the **Developer** settings, and doesn't need developer mode.
   - **PyCharm:** Settings → Tools → Codotchi → open **Developer settings** →
     tick **(Beta, in private testing) Link this pet with the Codotchi phone
     app**, then enter the code it shows on GitHub.
   The IDE then writes its pet to a **secret gist** on your GitHub account
   ("Codotchi pet sync"), at most every 2 minutes and when the window loses
   focus. Each IDE writes only its own file in it.
2. On the phone: the phone → Menu → **IDE pets** → **Sign in with GitHub**. Copy the code,
   tap **Open GitHub**, enter it, then come back to the app. Use the same
   GitHub account as the IDE.
3. Your IDE pets appear with their stats as last saved and "last seen" times.
   **Refresh** reloads them; they also reload when you come back to the app.
4. **Bring to phone** (optional) under a pet copies it to the phone as your
   phone pet. Your current phone pet is **backed up on the phone first** (the
   last 3 backups are kept) and isn't sent to the afterlife. The copy is
   deathless like every phone pet, and it catches up from when the IDE last
   saved it. The IDE pet stays exactly as it is. It also **links** that IDE pet.
5. **Sync.** Link one IDE pet (**Link this pet**, or Bring to phone), and a
   **Sync with VS Code** (or PyCharm) button appears under your pet. Sync keeps
   whichever copy you **played with last**:
   - the IDE's copy is newer: the phone takes it (your phone pet is backed up
     first);
   - the phone's copy is newer: the phone sends it, and the IDE takes it on
     its next auto-sync (or press **Sync with phone** under the pet there).
     The IDE asks the first time, and keeps a backup of its save
     (`<state file>.before-phone-sync`);
   - a **leaderboard** IDE pet never takes the phone's copy: those changes stay
     on the phone (managing leaderboard pets on both is a later step).

While signed in, the phone also writes its own pet to its own file in the gist
(`codotchi-phone.json`), at most every 2 minutes and when you leave the app.
**Auto-sync** (on by default) runs Sync quietly: in the IDE when it starts,
when its window comes to the front and every 2 minutes while it's in front;
on the phone when the app opens or comes back and every 2 minutes while it's
open. It only acts when the other copy was played with later, and never asks
about a different pet. So after feeding on the phone, close the app and switch
to the IDE: the pet updates within seconds. Turn it off in VS Code with
`codotchi.phoneLink.autoSync`, in PyCharm with **(Beta) Auto-sync with the
phone**, and on the phone under Settings → IDE link → **Auto-sync**.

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
- [ ] In Settings → **Widget**, try each background (Scenery, Dark,
      See-through), pet size and speed, and turn Walk about off: the widget
      changes straight away. Check the scenery's sky matches the time of day
      an hour or so later.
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
