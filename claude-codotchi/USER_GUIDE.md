# Codotchi for Claude Code — User Guide

A Tamagotchi-style virtual pet that lives inside **Claude Code**. Your pet
sits in a row above the prompt (terminal and the desktop app's Code tab), can also
appear in the statusline, reacts to your coding activity, and can be cared
for via the `/codotchi` slash command.

## The pet above the prompt

The plugin draws your pet's ASCII art in a row of its own directly above the
message box, with its speech bubble to the right. It stays there for the whole
session, updates every few seconds, and never covers Claude's output: the
transcript is a few rows shorter instead.

- Works in the terminal (fullscreen and classic layouts) and in the desktop
  app's Code tab.
- On a narrow or short window it drops the bubble, then shows only its name.
- With pets in both VS Code and PyCharm, they take turns, switching every 2
  minutes (the same as OpenCode). The status line segment follows the same pet.
- Collapse the row with ctrl+x ctrl+a (or its `[-]`) when you need the space.
- `/codotchi off` hides it; `/codotchi on` brings it back.

This needs a Claude Code version that supports plugin hooks modules. It is not
shown in the desktop app's Chat tab, in VS Code or on the web.

v2.39.0 uses sourced full-body artwork for the six rotation animals, including
the coiled snake and upright winged dragon. Classic and people are unchanged.
The sourced silhouette and artist signature stay the same across stages/moods;
the stage label, speech and status describe the pet's state instead.
See [artwork credits and outstanding redistribution permissions](ASCII_ART_CREDITS.md).
These development packages must not be published until that review is resolved.

---

## Prerequisites

- **Node.js 18+** on your PATH (required to run the plugin scripts)
- **Claude Code** CLI installed and up to date

Verify Node.js is available:

```bash
node --version   # must show v18.0.0 or higher
```

---

## Installation

### Option A — Local install (from this repository)

Use this if you have the repo cloned locally.

In a Claude Code session, run:

```
/plugin marketplace add C:\personal_repos\codotchi
/plugin install claude-codotchi
```

Or on macOS / Linux:

```
/plugin marketplace add /path/to/codotchi
/plugin install claude-codotchi
```

### Option B — From GitHub (once merged to main)

```
/plugin marketplace add dylscoop/codotchi
/plugin install claude-codotchi
```

### What happens during install

Claude Code copies the `claude-codotchi/` directory to its plugin cache,
activates the statusline script, registers the event hooks, and makes the
`/codotchi` slash command available.

---

## What you get

| Feature | Description |
|---------|-------------|
| **Statusline pet** | Multiline ANSI ASCII art renders in the statusline and refreshes every second |
| **Statusline emoji mode** | Optional compact one-line display — your pet's name and a single emoji matching it, shuffling across the statusline about once per second |
| **Coding rewards** | Every file write / edit boosts your pet's happiness and discipline (throttled to once per 10 s) |
| **Session hooks** | Pet state updates on session start, after edits and when Claude stops; nothing is printed into the transcript |
| **Slash command** | `/codotchi <action>` for all care actions |
| **Daily cost tracking** | Pet speech bubble colour reflects today's Claude API spend, with hourly rate |
| **Attention calls** | When the pet needs something (food, medicine, a pat, a game…) the statusline shows it with a ⚠ |

---

## Actions — `/codotchi`

| Action | Description |
|--------|-------------|
| `/codotchi` or `/codotchi status` | Show the pet's ASCII art and speech bubble |
| `/codotchi feed` | Hunger +15, weight +5; 3 meals until full normal sleep. Stu: +10 hunger, +4 weight, 10 meals. |
| `/codotchi snack` | Hunger +5, weight +3; 7 snacks until full normal sleep. Stu: +2 hunger, +2 weight, 15 snacks. Too many in a row makes the pet sick. |
| `/codotchi pat` | Pat the pet — gentle happiness boost |
| `/codotchi play` | Play with the pet — answers its "play with me" calls |
| `/codotchi sleep` | Put the pet to sleep only below 40 energy — energy regenerates 3× faster while sleeping |
| `/codotchi wake` | Wake the pet up |
| `/codotchi clean` | Remove droppings — improves mood and cleanliness |
| `/codotchi medicine` | Give medicine — takes 3 doses to cure sickness |
| `/codotchi on` | Enable ASCII art above the prompt and in the statusline (default: on) |
| `/codotchi off` | Disable ASCII art — hides the pet above the prompt; the statusline shows plain text stats instead |
| `/codotchi emoji <emoji>` | Switch the statusline to compact mode and pin it to `<emoji>` |
| `/codotchi emoji auto` | Switch to compact mode, auto-matching the emoji to your pet's creature |
| `/codotchi emoji off` | Switch back to the full ASCII pet |
| `/codotchi rename <name>` | Rename your Claude Code pet |
| `/codotchi warnthreshold <amount>` | Set the daily USD spend at which the pet speaks in a warning tone (default: $30) |
| `/codotchi shoutthreshold <amount>` | Set the daily USD spend at which the pet shouts in ALL CAPS (default: $50) |
| `/codotchi help` | Show this action list |

---

## Statusline emoji mode

By default codotchi shows a multi-line ASCII pet in the statusline. You can
switch to a compact **moving emoji** that mirrors the creature currently shown
in your VS Code / PyCharm pet instead:

```
/codotchi emoji auto      # emoji auto-matches your pet's creature (🐱 🐉 🐶 …)
/codotchi emoji 🐸        # or pin a specific emoji of your choice
```

Switch back to the full ASCII pet any time:

```
/codotchi emoji off
```

The line shows the pet's name followed by the emoji shuffling back and forth
across the statusline about **once per second** — this is the Claude Code
statusline's refresh floor (it captures your script's stdout as plain text,
so images and smooth animation aren't possible there). No `/statusline`
configuration is needed; the plugin registers its own statusline
automatically with `refreshInterval: 1` so the shuffle is visible.

---

## Attention calls

Now and then your pet asks for something: food, medicine, sleep, a clean-up,
a pat, a game, or a meal or snack it's craving. It may also have a gift for
you, suggest a break, or act up. While a call is active, the row above the
prompt shows it (e.g. `⚠ has a gift`), and so does the statusline in every
mode:

| Mode | What you see |
|------|--------------|
| Full ASCII (default) | The speech bubble shows the request (e.g. "I want a pat! (/codotchi pat)"), with ⚠ before the pet's name |
| Emoji | `Pixel ⚠ wants a pat  🐶` |
| Plain (`/codotchi off`) | An extra line: `⚠ Pixel wants a pat (/codotchi pat)`, or `⚠ Pixel has a gift` |

Run the command shown to answer the call. A gift, a break or misbehaviour is
only announced here; answer it in the IDE if you use one. A call that isn't
answered in time counts as a care mistake.

---

## Using your own status line

If you have your own `statusLine` in `~/.claude/settings.json`, it replaces
the plugin's. You can still add a short pet segment to it: run

```
node <plugin folder>/scripts/statusline.mjs --segment
```

with the status line's JSON on stdin. It prints one line, such as
`Pixel   🐶   ⚠ has a gift 🏆 #3/42`: the pet's emoji bouncing over a few
columns (`COLUMNS` sets how many, default 12), any attention call and its
leaderboard rank. The segment keeps the same width as the emoji moves.

---

## Daily cost tracking

The pet's speech bubble colour reflects how much you've spent on Claude API
calls today (your local calendar day, from midnight):

| Spend | Bubble colour | Tone |
|-------|--------------|------|
| Below warn threshold | Green | Cheerful |
| Warn → shout threshold | Yellow | Concerned |
| Above shout threshold | Red | ALL CAPS alarm |

The speech bubble also appends a **hourly rate** (e.g. `$1.20/hr`) based on spend in the past 60 minutes, so you can spot runaway sessions at a glance.

Default thresholds: **$30 warn / $50 shout**. Change them any time:

```
/codotchi warnthreshold 20
/codotchi shoutthreshold 40
```

---

## Pet state location

State is stored in a persistent data directory that survives plugin updates:

| Platform | Path |
|----------|------|
| Windows | `%CLAUDE_PLUGIN_DATA%\codotchi-state.json` |
| macOS / Linux | `$CLAUDE_PLUGIN_DATA/codotchi-state.json` |
| Outside Claude Code (testing) | `~/.codotchi/claude/codotchi-state.json` |

Additional files in the same directory:
- `codotchi-daily.json` — legacy daily cost accumulator (no longer written; today's usage is re-read from your Claude Code transcripts)
- `codotchi-config.json` — thresholds and display toggle

---

## Uninstalling

```
/plugin disable claude-codotchi
```

To remove entirely:

```
/plugin uninstall claude-codotchi
```

---

## Building from source

If you want to modify the plugin or rebuild after pulling changes:

```bash
cd claude-codotchi
npm install          # one-time: installs TypeScript compiler
node scripts/build.js  # compiles src/ → dist/
```

The `dist/` directory must exist before any scripts run. The compiled files
(`gameEngine.js`, `asciiArt.js`) are shared by the statusline, hooks, and
action scripts.

---

## Troubleshooting

### Pet won't appear in the statusline

1. Check that `dist/` exists in the plugin directory:
   ```bash
   ls claude-codotchi/dist/
   # must show gameEngine.js and asciiArt.js
   ```
2. If missing, rebuild: `cd claude-codotchi && node scripts/build.js`
3. Check Node.js is on PATH: `node --version`
4. Restart Claude Code after rebuilding.

### Plugin not found during install

Ensure `marketplace.json` is at the **repo root** (`.claude-plugin/marketplace.json`),
not inside `claude-codotchi/`. Run:

```bash
ls .claude-plugin/
# must show marketplace.json
```

### `/codotchi` command not available

The slash command requires the plugin to be installed and enabled. Run
`/plugin list` to confirm `claude-codotchi` appears as enabled.

### Pet state looks wrong after updating the plugin

State files are backward-compatible. If you see unexpected behaviour, delete
the state file to start fresh:

```bash
# Windows
del "%CLAUDE_PLUGIN_DATA%\codotchi-state.json"

# macOS / Linux
rm "$CLAUDE_PLUGIN_DATA/codotchi-state.json"
```
