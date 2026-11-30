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

Raise a virtual pet inspired by [Tamagotchi](https://en.wikipedia.org/wiki/Tamagotchi).
Your pet lives beside your code, reacts to your work, and evolves with care.

See the [version history](../developer_notes/VERSIONS.md) for recent gameplay
changes and balance details.

## Preview

<img src="https://raw.githubusercontent.com/dylscoop/codotchi/main/Cat_example.png" width="400" alt="A cat Codotchi in a winter scene — Codotchi in action" />

## Integrations

Looking for the **Claude Code** or **OpenCode** terminal integrations?
Visit [github.com/dylscoop/codotchi](https://github.com/dylscoop/codotchi) to download the plugins — your pet's state is shared across VS Code, PyCharm, and the terminal.

## Features

- **Tool window** — Keep your animated pet beside your code.
- **Care and evolution** — Feed, play with, and care for your pet from egg to senior.
- **Animated moods** — Watch your pet eat, sleep, and react to your care and coding.
- **Pet customisation** — Choose a name and a pet type with its own stat tendencies.
- **Alerts and whims** — Get notified when stats run low or your pet wants attention.
- **Sickness and recovery** — Keep the panel clean and use medicine when your pet is sick.
- **Idle protection** — Stats decay more slowly while you are away, and idle time does not drain health.
- **Seasonal scenes** — Follow the season and time of day, or pick a fixed background.
- **Break reminders** — Praise your pet when it asks for a break to start a short nap.
- **Shared pet** — Keep the same pet in your IDE, OpenCode, Claude Code, and Claude Desktop.
- **Today's Token Cost** — See Claude Code and OpenCode spending and your Copilot quota.
- **Leaderboard** — Opt in with GitHub to share eligible live and all-time scores.
- **Status bar** — See your pet and its attention calls without opening the panel.
- **Saved progress** — Resume where you left off, with capped offline decay.
- **Settings** — Adjust appearance, alerts, and idle behaviour in Settings → Tools → Codotchi.

## Deathless mode

New pets hatch in **Deathless mode**. Health stays at 1 or above, so neglect
won't kill them. They can still get sick or die of old age, and they don't count
toward the leaderboard or high score.

Select **Leaderboard mode** in the hatch menu if you want your new pet to count.
In that mode, your pet will die if its health reaches 0. To preselect it for
future hatches, turn on **Leaderboard mode by default** in Codotchi settings.
Signing in and sharing scores are separate. **Make current pet Deathless** in
the pet menu permanently switches that pet and requests removal of its live
and all-time leaderboard entries. If needed, use **Retry leaderboard removal**
with the GitHub account that posted the pet.

## Requirements

- JetBrains IDE version **2024.1 or later** (IntelliJ IDEA, PyCharm, WebStorm,
  GoLand, Rider, etc.)
- JCEF must be enabled in your IDE (it is on by default in 2024.1+)

> **If the Codotchi panel appears blank:** your IDE may be running on a
> JetBrains Runtime without JCEF. Open **Help → Find Action** (Shift+Ctrl+A /
> ⇧⌘A), search for **"Choose Boot Java Runtime for the IDE"**, select a runtime
> with **JCEF** in its name, and restart the IDE.

For manual installation, see the [root install guide](../README.md#jetbrains).

## Actions

| Action | What it does |
| --- | --- |
| **Feed** | Give a meal to restore Hunger. |
| **Snack** | Restore a little Hunger and Happiness. Too many in a row can cause sickness. |
| **Play** | Open mini-games, Pat, and Today's Token Cost. Games use energy. |
| **Pat** | Boost Happiness at the cost of energy. |
| **Sleep** | Rest below 40 energy. Wake manually or wait for full energy. |
| **Clean** | Clear droppings before they make your pet sick. |
| **Medicine** | Cure sickness in three doses. Medicine does not restore Health. |
| **Praise** | Raise Discipline and reset the consecutive-snack streak. |
| **Scold** | Correct bad behaviour and raise Discipline. |

Feed, Snack, and Play are unavailable while sick. Meal and snack allowances
refill when normal sleep reaches 100 energy. Waking early and break naps do
not refill them.

## Today's Token Cost

Open Play → Today’s Token Cost to see Claude Code and OpenCode spending since
local midnight, average tokens per message, and
Claude Code spending over the last hour.

Copilot shows the percentage of premium requests remaining.
Use Tools → Codotchi: Sign in to GitHub (Copilot Quota) to connect your account.
Choose which sources to show in **Settings → Tools → Codotchi**.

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

| Game | What it does |
| --- | --- |
| **Left / Right** | Pick the door hiding your pet. |
| **Higher or Lower** | Guess whether the next number will be higher or lower. |
| **Coin Flip** | Call Heads or Tails before the flip. |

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
