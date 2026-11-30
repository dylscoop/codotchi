# codotchi — VS Code extension

<img src="https://raw.githubusercontent.com/dylscoop/codotchi/main/dog_adult_1x.png" height="64" alt="Dog sprite" />
<img src="https://raw.githubusercontent.com/dylscoop/codotchi/main/dragon_adult_1x.png" height="64" alt="Dragon sprite" />
<img src="https://raw.githubusercontent.com/dylscoop/codotchi/main/kangaroo_adult_1x.png" height="64" alt="Kangaroo sprite" />

Grow and raise your personal virtual pet as a VS Code extension while you code.

## Quick start

1. Install [Codotchi from the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=dylscoop.codotchi).
2. Click the Codotchi activity bar icon or run **Codotchi: Open Pet Panel**.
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

- **Sidebar or editor tab** — Keep your animated pet beside your code.
- **The Afterlife** — Remember past pets from the pet menu.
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
- **Settings** — Adjust appearance, alerts, and idle behaviour in Settings → Extensions → Codotchi.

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

## Using Cursor?

Run **Codotchi: Open Pet in Editor Tab** and drag the tab into a right-hand
editor group. You can also move **Your Pet** into the Explorer.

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
VS Code prompts you to sign in to GitHub when needed.
Choose which sources to show in **Settings → Extensions → Codotchi**.

## Levels & Achievements (beta)

**Off by default while in beta.** Turn it on with the `codotchi.enableLevels`
setting. Your progress is tracked even while it's off, so turning it on later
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

| Type        | Tendency                                   |
| ----------- | ------------------------------------------ |
| Codeling    | Balanced across all stats                  |
| Bytebug     | High energy, hunger decays faster          |
| Pixelpup    | High happiness, but happiness decays faster|
| Shellscript | Slow evolver, high base health             |

Each pet animal has its own sprite set

---

> "Grow your best pet by writing your best code."

---

## Support

**GitHub:** [github.com/dylscoop/codotchi](https://github.com/dylscoop/codotchi)

### Codotchi Sprites

Want to see a new sprite in the game? Send a drawn sprite or request one to be added — a passcode will be given every time one gets implemented.

[Open a sprite request on GitHub Issues](https://github.com/dylscoop/codotchi/issues)
