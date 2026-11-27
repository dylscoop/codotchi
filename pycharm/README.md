# codotchi — JetBrains plugin

<img src="https://raw.githubusercontent.com/dylscoop/codotchi/main/dog_adult_1x.png" height="64" alt="Dog sprite" />
<img src="https://raw.githubusercontent.com/dylscoop/codotchi/main/dragon_adult_1x.png" height="64" alt="Dragon sprite" />
<img src="https://raw.githubusercontent.com/dylscoop/codotchi/main/kangaroo_adult_1x.png" height="64" alt="Kangaroo sprite" />

Grow and raise your personal virtual pet as a JetBrains plugin while you code.

## Quick start

1. Install [Codotchi from the JetBrains Marketplace](https://plugins.jetbrains.com/plugin/33203-codotchi) and restart the IDE.
2. Open **View → Tool Windows → Codotchi**.
3. Name your pet, pick a pet type, and click **Hatch!**
4. Use **Feed**, **Play**, **Sleep**, and **Clean** to care for your pet.

## Overview

codotchi is a JetBrains plugin that lets you raise a digital pet inspired
by the original [Tamagotchi](https://en.wikipedia.org/wiki/Tamagotchi). Your pet
lives in a tool window panel, reacts to your coding activity, and needs regular
care to survive and evolve into its final form. Any support and feedback is much
appreciated — see the [Support](#support) section below!

Your pet is drawn from one of **7 sprite sets**, with more to be added in the future,
assigned to you at random when you start a new game.

v2.39.0: dogs, cats and sheep use small eight-pose, distance-driven steps with
anchored roots. Front/hind legs move together in alternating diagonal pairs at
both speeds; two-leg drawings move their visible front/hind together. Visible
legs are mapped per stage, including raised paws; no hidden legs are added.
Sprite Preview uses the same gait.
An up-to-one-pixel body dip is compensated down the legs so supporting paws
stay grounded. Ordinary floor wandering accelerates/brakes gently; sleep,
lying and scripted movement retain their existing immediate handling.
This is the same shared renderer as VS Code. Other species
keep their existing locomotion; reduced motion shows a neutral standing pose.

### Food and game balance (v2.39.2)

Normal pets get **3 meals (+5 weight each)** and **7 snacks (+3 each)** per
completed normal sleep. Stu gets **10 meals (+4 each)** and **15 snacks (+2
each)**. All normal games cost **25 energy and 5 weight**; Stu keeps **5 weight
for standard games / 8 for vigorous games**. The full food allowance adds
**36 / 70 weight**, versus **20 / 32** burned using 100 energy (normal / Stu),
before passive loss, pooping and clamping.

Meals/snacks restore **15/5 hunger** normally and **10/2 for Stu**. Every
successful Praise resets the snack streak, including ordinary Praise without a
call or nap. Meals, games, pats and sleep also reset it. Interrupt the streak
before the third snack is eaten (fifth for Stu); resetting does not cure an
already-sick pet or refill either allowance. Praise remains refused while sick.

Both allowances refill only when normal sleep reaches **100 energy**, including
elapsed normal sleep while closed. Starting sleep, waking early, break naps,
refreshing and restarting alone never refill them. Usage is stored in the pet's
shared save. No more than **three snacks on the floor**, including for Stu.

### Deep-idle safety (v2.39.2)

Deep idle protects hunger, happiness and energy even when your pet is healthy.
Already-low stats stop decaying without being automatically restored. Regular
idle and offline decay are unchanged.

## Preview

<img src="https://raw.githubusercontent.com/dylscoop/codotchi/main/Cat_example.png" width="400" alt="A cat Codotchi in a winter scene — Codotchi in action" />

## Integrations

Looking for the **Claude Code** or **OpenCode** terminal integrations?
Visit [github.com/dylscoop/codotchi](https://github.com/dylscoop/codotchi) to download the plugins — your pet's state is shared across VS Code, PyCharm, and the terminal.

## Features

- **Tool window pet panel** — pixel art pet with animated sprites, stat bars,
  and action buttons rendered in a JCEF webview
- **Classic Tamagotchi mechanics** — hunger, happiness, discipline, energy,
  health, weight, and age stats, all decaying in real time
- **Full care system** — feed meals and snacks, play mini-games, put pet to
  sleep, clean droppings, give medicine, scold and praise
- **Life cycle & evolution** — egg → baby → child → teen → adult → senior,
  with the final character determined by how well you cared for your pet
- **Moods you can see** — a happy pet sparkles, a sad pet sheds a tear, a
  sleeping pet dozes with drifting z's, and a pet stops to eat its meal from a bowl
- **Pet customisation** — name your pet and choose a pet type on first launch
- **Desktop alerts** — when hunger, happiness or energy hits 0, or health drops
  below 25, you get a desktop notification, even with the IDE minimised. It repeats every
  15 minutes while the stat stays low; turn it off in Settings
- **Calls tidy up after themselves** — when your pet calls for attention, the
  popup hides after 10 seconds, and the notification closes by itself once you
  answer the call or it expires
- **Sickness & death** — neglect your pet and it gets sick; leave it untreated
  and it dies. A sick pet won't eat, snack, play or take a break until it's
  had its medicine — the Medicine button counts the doses left. A cat doesn't
  die: it goes back to its original owners or off hunting, and moves on
- **Safe while you are away** — when you step away from the IDE your pet gets
  hungry and bored more slowly and never loses health, so it is waiting for you
  when you come back
- **Seasons and time of day** — your pet lives in a pixel-art scene that follows
  the real month and clock: blossom trees and spring showers with a rainbow,
  sunflowers and fireflies in summer, falling leaves and pumpkins in autumn (with
  the odd thunderstorm, morning fog and geese flying south), and a
  snowman, fairy lights and snowfall in winter. The sky moves from a warm sunrise through a
  bright morning to sunset and starry night. Pick a fixed season or a plain
  background in Settings, soften the scene so your pet stands out, or keep it
  still. Prefer the original look? Set Background style to Legacy
- **Little whims** — now and then your pet just wants to play a game, get a
  pat, or have a meal or a snack, even when it isn't hungry or sad. Answer in
  time and it's happy; ignore it and its health suffers
- **Break reminders** — after 30 minutes of coding, your pet reminds you to
  take a break. Praise it to answer: it's happier for it and naps for 5
  minutes while you rest (stats frozen except energy, which recharges, and it
  keeps aging). You can't wake it early — it wakes up on its own.
  Skipping it does no harm, but the reminder keeps coming back every few minutes until you actually take the break (idle time pauses the timer, it doesn't reset it)
- **Terminal & Claude integrations** — your pet lives in Claude Code, OpenCode
  and Claude Desktop too, with shared state across every host
- **Today's Token Cost** — see how much Claude Code / OpenCode has cost you
  today, plus your GitHub Copilot premium quota
- **Public leaderboard** — sign in with GitHub to submit your pet when it
  dies, or push live progress while it's still going
- **Status bar integration** — pet name and stage always visible in the IDE
  status bar, with a ⚠ while your pet wants something (hover to see what).
  Turn it off in Settings
- **Persistent state** — pet survives IDE restarts; offline time is accounted
  for with capped stat decay
- **Configurable** — customise font size, pet size, stage height, colours, idle thresholds,
  attention call behaviour, and more via **Settings → Tools → Codotchi**.
  Developer-mode settings sit in a collapsed **Developer settings** section

## Requirements

- JetBrains IDE version **2024.1 or later** (IntelliJ IDEA, PyCharm, WebStorm,
  GoLand, Rider, etc.)
- JCEF must be enabled in your IDE (it is on by default in 2024.1+)

> **If the Codotchi panel appears blank:** your IDE may be running on a
> JetBrains Runtime without JCEF. Open **Help → Find Action** (Shift+Ctrl+A /
> ⇧⌘A), search for **"Choose Boot Java Runtime for the IDE"**, select a runtime
> with **JCEF** in its name, and restart the IDE.

## Installation

Install **[Codotchi from the JetBrains Marketplace](https://plugins.jetbrains.com/plugin/33203-codotchi)**,
or go to **Settings → Plugins → Marketplace** and search for **Codotchi**.

See the [GitHub repository](https://github.com/dylscoop/codotchi) for manual
installation, pre-built releases, and the OpenCode integration download.

## Using the plugin

Once installed and the IDE has restarted:

1. Click **Codotchi** in the right-hand tool window bar, or go to
   **View → Tool Windows → Codotchi**.

2. On first launch the **New Codotchi** setup screen appears:
   - Enter a name (up to 16 characters).
   - Choose a **pet type** — each has different stat decay rates.
   - Click **Hatch!**

3. Your pet now lives in the tool window. Care for it using the action buttons:
   **Feed**, **Snack**, **Play**, **Pat**, **Sleep**, **Clean**, **Medicine**,
   **Praise**, and **Scold**.

4. Your pet's state is saved automatically and restored the next time the IDE
   opens. Stat decay while the IDE is closed is capped so a long break
   won't instantly kill your pet.

5. Your pet's name and current life stage are always visible in the **status
   bar** at the bottom of the IDE window.

## Actions

| Action | What it does |
| ------ | ------------ |
| **Feed** | Gives your pet a full meal. Restores a large chunk of hunger. Overfeeding has no effect. Not available while your pet is sick. |
| **Snack** | Gives a small treat. Boosts happiness instead of hunger, but adds more weight. Eating too many snacks in a row will make your pet sick. Not available while your pet is sick. |
| **Play** | Opens the mini-game picker. Choose Left / Right, Higher or Lower, Coin Flip or Boss Battle. Winning boosts happiness; losing applies a small penalty. Costs energy — your pet can't play if exhausted or sick. Also contains **Today's Token Cost** — see below. |
| **Pat** | Gives your pet a gentle pat. A hand pats its head, hearts float up and each pet reacts in its own way. Boosts happiness. Costs energy. Accessed via the Play menu (same overlay as the mini-games). Cannot be used while your pet is sleeping or exhausted. |
| **Sleep** | Puts your pet to sleep only below 40 energy. At 40 or above the button stays clickable and shows "Name is not tired enough to sleep yet" (using your pet's name). Energy slowly regenerates while it sleeps and your pet cannot take any other actions. Wake it manually or wait for full energy. Automatic break naps are unchanged; the button shows the minutes left and your pet wakes on its own. |
| **Clean** | Clears all droppings from the screen. Leaving too many uncleaned for too long will make your pet sick. |
| **Medicine** | Treats sickness. Three doses cure it (the button shows how many are left); medicine does not restore health. Use it as soon as your pet falls ill, because sickness drains health until it is cured. |
| **Praise** | Rewards good behaviour. Raises the discipline stat, which contributes to a better care score and a higher-tier evolution. |
| **Scold** | Corrects bad behaviour. Also raises discipline. Use it when your pet misbehaves rather than at random, as it has no direct stat benefit beyond discipline. |

> **Tip:** keep all four stat bars (Hunger, Happy, Energy, Health) out of the
> red to maximise your care score, which determines which character your pet
> evolves into at each life stage.

## Today's Token Cost

The **Play** menu also includes a non-game option: **Today's Token Cost**.
Clicking it makes your pet pull out a phone, tablet or laptop and shows a
speech bubble with your combined AI usage for the day, drawn from **Claude Code**, **OpenCode**, and/or **GitHub Copilot**:

- **Today** — total cost (USD) across Claude Code/OpenCode since local midnight
- **Last 1h** — cost in the past hour (Claude Code only; OpenCode does not
  persist per-hour data to disk)
- **Avg** — average tokens per message today
- **Copilot** — your GitHub Copilot premium-request quota, shown as a
  **percentage remaining** (not a dollar figure). Run
  **Tools → Codotchi: Sign in to GitHub (Copilot Quota)** once to authorize
  via GitHub's device-code sign-in flow — no personal access token or admin
  access needed. **Tools → Codotchi: Sign out (Copilot Quota)** forgets it.

Which sources feed the bubble is configurable via three checkboxes in
**Settings → Tools → Codotchi** — pick any combination (e.g. just Copilot,
just Claude + OpenCode, or all three).

Costs energy and boosts happiness, same as a Pat.

## Leaderboard

Click **Sign in to GitHub (Leaderboard)** in the pet panel to link your GitHub
account. The plugin uses GitHub's device-code sign-in: a browser page opens and
a notification shows the code to enter. With **live push** turned on, your
pet's progress is synced to the public
[leaderboard](https://dylscoop.github.io/codotchi/leaderboard/) while it's
alive. When it dies, click **Submit to Leaderboard** on the game over screen.

Only scores sent by the plugin itself are accepted. A pet that ever ran in dev
mode, or whose save file was edited outside Codotchi, can't be submitted or
pushed live, and the panel says why.

If GitHub rejects the saved sign-in (for example, because you revoked the app
at github.com/settings/applications), the plugin forgets the old token. It then
shows **Sign in to GitHub again** in the panel, and a notification with a
**Sign in** action if live push was running in the background. Submitting a
score starts a fresh sign-in automatically and retries the submission once.

The plugin sends leaderboard updates by opening GitHub issues in the Codotchi
repo. Once the leaderboard has processed an issue it deletes it instead of
closing it, so GitHub doesn't email you about it.

### GitHub sign-in help

You sign in once. You don't need a personal access token, your own GitHub app,
or any changes to your GitHub settings.

1. Click **Sign in to GitHub (Leaderboard)**, either in the pet panel or in
   **Settings → Tools → Codotchi**.
2. A browser opens at github.com/login/device, and a PyCharm notification shows
   an 8-character code.
3. Enter the code, sign in to GitHub if asked, and click **Authorize**. Codotchi
   only asks for the `public_repo` permission, which it needs to submit
   leaderboard entries.
4. Go back to PyCharm. It picks up the sign-in on its own within a few seconds.

If it doesn't work:

- **The browser didn't open:** go to https://github.com/login/device yourself
  and enter the code from the notification.
- **The code expired:** codes last about 15 minutes. Click **Try again** on the
  notification, or click the sign-in button again.
- **You cancelled the GitHub page:** sign in again and click **Authorize** this
  time.
- **"Could not start GitHub sign-in (HTTP 4xx…)":** the problem is on Codotchi's
  side, not yours.
  [Open an issue](https://github.com/dylscoop/codotchi/issues/new) and include
  the full error text.
- **"Network error during GitHub sign-in":** PyCharm needs to reach github.com.
  If you're behind a corporate proxy, set it up under
  **Settings → Appearance & Behavior → System Settings → HTTP Proxy**.
- **You were signed out unexpectedly:** you probably revoked Codotchi at
  github.com/settings/applications. Sign in again.

## Levels & Achievements (beta)

**Off by default while in beta.** Turn it on with **Settings → Tools → Codotchi →
Levels, achievements and daily challenges (beta)**. Your progress is tracked even while it's off, so turning it on later
shows everything you've earned.

Coding, committing, answering your pet's calls and winning mini-games all earn
XP. Feeding, playing, cleaning and the other care buttons only earn XP when
they answer a call from your pet. You have a **trainer level** that stays with
you when a pet dies, and each pet has its own **pet level**. Both show under
the pet with an XP bar.

| Source | XP | Cap per hour | Cap per day |
|--------|----|--------------|-------------|
| Answering a call | 10 | - | 100 |
| Mini-game win | 10 | 20 | 50 |
| Code activity | 2 | 10 | 40 |
| Commit | 15 | 30 | 90 |
| Evolution | 30 | - | - |
| Achievement unlock | 50 | - | - |

Click the level line to open the achievements panel. Achievements are split
into two paths, **🧑‍💻 Coder** and **🐾 Keeper**, with trainer-level milestones
shared by both. Each one shows a progress bar and a "How:" line explaining what
counts towards it. A few (Detective, First
Blood, Exterminator) are greyed out as *Coming soon*.

### Daily challenges

Each pet gets three challenges a day: one Coder, one Keeper and one wildcard.
They reset at local midnight. Each pays 25 XP, plus 25 more for finishing all
three. Finishing all three on consecutive weekdays builds a 🔥 streak; weekends
don't break it (or add to it), and the streak is lost when the pet dies.

## Mini-games

Clicking **Play** opens the game picker (requires energy). Three games are
available:

| Game | How to win |
|------|-----------|
| **Left / Right** | The pet hides behind one of two doors. Pick the correct door each round to win. |
| **Higher or Lower** | A number is shown. Guess whether the next number will be higher or lower. Get enough correct to win. |
| **Coin Flip** | Call Heads or Tails, then watch the coin spin. A single flip decides the outcome. |
| **Boss Battle** | **Dev-mode preview:** only shown with developer mode and the Boss Battle developer setting on; a second setting makes it always available for testing. A mind-game against a coding boss. A boss appears when your pet reaches level 3 (Syntax Wraith), 5 (NullPointer Demon), 10 (StackOverflow Behemoth) and every 5 levels after that; the button only shows while one is waiting, with the count. Losing keeps the boss for a retry. Each round you and the boss secretly pick a stance, then both are revealed: **Attack** beats **Patch** (a big hit), **Patch** beats **Guard** (a free heal), **Guard** beats **Attack** (block and reflect). Every boss has its own habits and changes them when enraged below 40% HP; watch its last 5 stances to learn them, because spamming one stance gets punished. Two wins in a row power up the next one. Each Patch heals less than the last, and from round 12 overtime damages both sides, so every fight ends. Your pet's level sets its strength; health, energy, discipline and happiness each add or remove up to 20%. A win gives 40 XP (capped at 40 an hour and 80 a day), counts as a mini-game win and unlocks **Champion**. |

## Pet Types

| Type        | Tendency                                    |
| ----------- | ------------------------------------------- |
| Codeling    | Balanced across all stats                   |
| Bytebug     | High energy, hunger decays faster           |
| Pixelpup    | High happiness, but happiness decays faster |
| Shellscript | Slow evolver, high base health              |

Each pet animal has its own sprite set

---

> "Grow your best pet by writing your best code."

---

## Support

**GitHub:** [github.com/dylscoop/codotchi](https://github.com/dylscoop/codotchi)

### Codotchi Sprites

Want to see a new sprite in the game? Send a drawn sprite or request one to be added — a passcode will be given every time one gets implemented.

[Open a sprite request on GitHub Issues](https://github.com/dylscoop/codotchi/issues)
