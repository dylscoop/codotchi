# codotchi — JetBrains plugin

<img src="https://raw.githubusercontent.com/dylscoop/codotchi/main/Scout.png" width="240" alt="Scout the kelpie, the Codotchi mascot, in an autumn scene" />

Grow and raise your personal virtual pet as a JetBrains plugin while you code.

<img src="https://raw.githubusercontent.com/dylscoop/codotchi/ea58419b356a4d15bd277d6538083e1ccae9242a/dragon_adult_1x.png" height="64" alt="Dragon sprite" />
<img src="https://raw.githubusercontent.com/dylscoop/codotchi/ea58419b356a4d15bd277d6538083e1ccae9242a/kangaroo_adult_1x.png" height="64" alt="Kangaroo sprite" />

## Quick start

1. Install [Codotchi from the JetBrains Marketplace](https://plugins.jetbrains.com/plugin/33203-codotchi) and restart the IDE.
2. Open **View → Tool Windows → Codotchi**.
3. Pick a pet type and click **Hatch!** Once the egg hatches and you can see what it is, give your pet a name.
4. Use **Feed**, **Play**, **Sleep**, and **Clean** to care for your pet.

## Overview

Raise a virtual pet inspired by [Tamagotchi](https://en.wikipedia.org/wiki/Tamagotchi).
Your pet lives beside your code, reacts to your work, and evolves with care.

See the [version history](https://github.com/dylscoop/codotchi/blob/main/developer_notes/VERSIONS.md) for recent gameplay
changes and balance details.

## Pet Types

| Type        | Tendency                                    |
| ----------- | ------------------------------------------- |
| Codeling    | Balanced across all stats                   |
| Bytebug     | High energy, hunger decays faster           |
| Pixelpup    | High happiness, but happiness decays faster |
| Shellscript | Slow evolver, high base health              |

Each pet animal has its own sprite set

## Mini-games

| Game | What it does |
| --- | --- |
| **Left / Right** | Pick the door hiding your pet. |
| **Higher or Lower** | Guess whether the next number will be higher or lower. |
| **Coin Flip** | Call Heads or Tails before the flip. |

## Integrations

Looking for the **Claude Code** or **OpenCode** terminal integrations?
Visit [github.com/dylscoop/codotchi](https://github.com/dylscoop/codotchi) to download the plugins — your pet's state is shared across VS Code, PyCharm, and the terminal.

## Features

Open **Shop & Items** below the actions to spend Scoop Coins earned from mini-game wins, answered calls, coding, commits, daily challenges and trainer levels. Under **Items**, click a toy or decoration to put it on the stage or away again; your pet plays with the toys now and then. Toys and decorations wear out over time and break; replace a broken one in the shop. Purchased toys, decorations and hats stay with your trainer when you hatch another pet. Open **Hats** in the shop to wear or remove one.

- **Tool window** — Keep your animated pet beside your code.
- **Evolution** — Watch your pet grow from egg to senior.
- **Idle protection** — Your pet is looked after while you are away.
- **Seasonal scenes** — Follow the season and time of day, or pick a fixed background.
- **Leaderboard** — Opt in with GitHub to share your scores.
- **Saved progress** — Resume where you left off.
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

For manual installation, see the [root install guide](https://github.com/dylscoop/codotchi#jetbrains).

## Actions

| Action | What it does |
| --- | --- |
| **Feed** | Choose **Meal** for a full meal or **Snack** for a treat. |
| **Play** | Play mini-games, pat your pet, or check Today's Token Cost. |
| **Care** | **Clean** up after your pet, or give **Medicine** when it's sick. |
| **Discipline** | **Praise** good behaviour or **Scold** bad behaviour. |
| **Sleep** | Put your pet to bed, or wake it up. |
| **Shop & Items** | Opens below the actions: spend Scoop Coins in the shop and use your items. |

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

- **The browser didn't open:** go to <https://github.com/login/device> yourself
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

## More

<details>
<summary><b>Levels & Achievements</b></summary>

You and your pet earn levels as you code and care for it, and you can unlock
achievements and take on daily challenges. On by default; to hide them, turn off
**Settings → Tools → Codotchi → Levels, achievements and daily challenges**.

</details>

<details>
<summary><b>Show your pet on your phone (beta)</b></summary>

A beta feature for the Codotchi phone app beta, off by default. Turn on
**Settings → Tools → Codotchi → (Beta) Link this pet with the Codotchi
phone app** and sign in with GitHub to have your pet written to a
secret gist on your GitHub account (at most every 2 minutes), where the phone
app can show it. Press **Sync with phone** under your pet to keep it in step
with the phone: whichever copy you played with last wins. **Auto-sync**
(**(Beta) Auto-sync with the phone**, on by default) does the same by itself when the IDE
starts, when its window comes to the front and every 2 minutes, and only acts
when the phone's copy was played with later. The IDE asks the first time it
takes the phone's copy and keeps a backup of your save, and a leaderboard pet
never takes it. Turn it off to stop, and delete the gist on GitHub at any time.

</details>

---

> "Grow your best pet by writing your best code."

---

## Known issues

- **Updating needs a restart.** Installing a new version of Codotchi asks you to restart PyCharm. Your pet and settings are kept.

---

## Support

**GitHub:** [github.com/dylscoop/codotchi](https://github.com/dylscoop/codotchi)

### Codotchi Sprites

Want to see a new sprite in the game? Send a drawn sprite or request one to be added — a passcode will be given every time one gets implemented.

[Open a sprite request on GitHub Issues](https://github.com/dylscoop/codotchi/issues)
