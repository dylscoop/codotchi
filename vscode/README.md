# codotchi — VS Code extension

<img src="https://raw.githubusercontent.com/dylscoop/codotchi/main/Scout.png" width="240" alt="Scout the kelpie, the Codotchi mascot, in an autumn scene" />

Grow and raise your personal virtual pet as a VS Code extension while you code.

<img src="https://raw.githubusercontent.com/dylscoop/codotchi/ea58419b356a4d15bd277d6538083e1ccae9242a/dragon_adult_1x.png" height="64" alt="Dragon sprite" />
<img src="https://raw.githubusercontent.com/dylscoop/codotchi/ea58419b356a4d15bd277d6538083e1ccae9242a/kangaroo_adult_1x.png" height="64" alt="Kangaroo sprite" />

## Quick start

1. Install [Codotchi from the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=dylscoop.codotchi).
2. Click the Codotchi activity bar icon or run **Codotchi: Open Pet Panel**.
3. Pick a pet type and click **Hatch!** Once the egg hatches and you can see what it is, give your pet a name.
4. Use **Feed**, **Play**, **Sleep**, and **Clean** to care for your pet.

## Overview

Raise a virtual pet inspired by [Tamagotchi](https://en.wikipedia.org/wiki/Tamagotchi).
Your pet lives beside your code, reacts to your work, and evolves with care.

See the [version history](https://github.com/dylscoop/codotchi/blob/main/developer_notes/VERSIONS.md) for recent gameplay
changes and balance details.

## Pet Types

| Type        | Tendency                                   |
| ----------- | ------------------------------------------ |
| Codeling    | Balanced across all stats                  |
| Bytebug     | High energy, hunger decays faster          |
| Pixelpup    | High happiness, but happiness decays faster|
| Shellscript | Slow evolver, high base health             |

Each pet animal has its own sprite set.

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

- **Sidebar or editor tab** — Keep your animated pet beside your code.
- **Evolution** — Watch your pet grow from egg to senior.
- **Idle protection** — Your pet is looked after while you are away.
- **Seasonal scenes** — Follow the season and time of day, or pick a fixed background.
- **Leaderboard** — Opt in with GitHub to share your scores.
- **Saved progress** — Resume where you left off.

## Customise your pet

Open **Settings → Extensions → Codotchi** to change your pet's size, the stage,
the background, alerts and which token costs to show. Less common options, such
as AI mode, idle detection, levels and the status bar, are under **Advanced**.

## Deathless mode

New pets hatch in **Deathless mode**. Health stays at 1 or above, so neglect
won't kill them. They can still get sick or die of old age, and they don't count
toward the leaderboard or high score.

Select **Leaderboard mode** in the hatch menu if you want your new pet to count.
In that mode, your pet will die if its health reaches 0. To preselect it for
future hatches, turn on **Leaderboard Mode by Default** in Codotchi settings.
Signing in and sharing scores are separate. **Make current pet Deathless** in
the pet menu permanently switches that pet and requests removal of its live
and all-time leaderboard entries. If needed, use **Retry leaderboard removal**
with the GitHub account that posted the pet.

## Leaderboard

Sign in with GitHub to put your pet on the public
[leaderboard](https://dylscoop.github.io/codotchi/leaderboard/). Only pets
hatched in **Leaderboard mode** count. Turn on **live push** under your pet to
show its progress while it's alive, and submit it from the game over screen
when it dies. VS Code asks you to sign in to GitHub the first time.

## Using Cursor?

Run **Codotchi: Open Pet in Editor Tab** and drag the tab into a right-hand
editor group. You can also move **Your Pet** into the Explorer.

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
VS Code prompts you to sign in to GitHub when needed.
Choose which sources to show in **Settings → Extensions → Codotchi**.

## More

<details>
<summary><b>Levels & Achievements</b></summary>

You and your pet earn levels as you code and care for it, and you can unlock
achievements and take on daily challenges. On by default; to hide them, turn off
**Levels** under **Settings → Extensions → Codotchi → Advanced**.

</details>

<details>
<summary><b>Show your pet on your phone (private beta)</b></summary>

The Codotchi phone app is in private testing and isn't available yet. The phone
link settings are under **Settings → Extensions → Codotchi → Developer**, and
they work without developer mode.

</details>

---

> "Grow your best pet by writing your best code."

---

## Support

**GitHub:** [github.com/dylscoop/codotchi](https://github.com/dylscoop/codotchi)

Something not working? [Raise a GitHub issue](https://github.com/dylscoop/codotchi/issues).

### Codotchi Sprites

Want to see a new sprite in the game? Send a drawn sprite or request one to be added — a passcode will be given every time one gets implemented.

[Open a sprite request on GitHub Issues](https://github.com/dylscoop/codotchi/issues)
