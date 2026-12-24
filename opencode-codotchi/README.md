# opencode-codotchi

A virtual Tamagotchi-style pet that lives inside [OpenCode](https://opencode.ai).
Raises your codotchi in the terminal alongside your coding session.

## Features

- **Tick loop** — pet advances every 6 s via a background timer
- **Event hooks** — reacts to `file.edited` (coding reward), `session.idle` (idle), `server.connected` (greeting)
- **`/codotchi` slash command** — 10 actions: `status`, `feed`, `snack`, `play`, `pat`, `sleep`, `wake`, `clean`, `medicine`, `new_game`
- **ASCII art renderer** — sourced full-body cat, dog, kangaroo, sheep, snake and winged-dragon silhouettes; ANSI-coloured speech bubbles, status bars and toasts. Eggs, Classic and people keep their existing art. Species silhouettes/signatures are preserved across moods/stages; stage labels and status convey the pet's condition.
- **Attention calls** — when your pet (OpenCode's own or a linked IDE pet) wants a pat, a game, a snack or meal, or has a gift for you, it says so in a speech bubble. Answer with the matching `/codotchi` action.
- **Daily cost & token tracking** — the pet reports today's LLM spend and average
  tokens per message, and changes tone by cost: normal ($0–$30), warning
  ($30–$50) and shouting ($50+). Adjust with `warnthreshold` / `shoutthreshold`.
- **Cross-IDE shared state** — auto-detects and links to the correct VS Code state file, including per-workspace state (`codotchi.perWorkspacePet`). Picks whichever `state.json` under `…/codotchi/vscode/` was written most recently at startup.

## Install

The terminal pets use ASCII art by the artists credited in
[ASCII art credits](ASCII_ART_CREDITS.md).

Pick **one** option. Full guide (update, uninstall, troubleshooting, IDE cost
sync): [main README](https://github.com/dylscoop/codotchi#opencode).

### Option A — npm (recommended)

Add the package to `~/.config/opencode/opencode.json`
(`$XDG_CONFIG_HOME/opencode/opencode.json` if set):

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["opencode-codotchi"]
}
```

On OpenCode 1.x the key is `"plugin"` (singular) instead of `"plugins"`.

Restart OpenCode. The plugin registers the `codotchi` tool and the
`/codotchi` slash command itself, so no files need copying.

### Option B — Release zip

Download the latest `opencode-codotchi-<version>.zip` from the
[Releases page](https://github.com/dylscoop/codotchi/releases/latest), extract
it, then run `node bin/install.js --install` inside the extracted folder.
(`npx opencode-codotchi --install` does the same straight from npm.)

### Option C — From source

```bash
cd opencode-codotchi
npm install
node bin/install.js --install
```

### What the installer does (options B and C)

1. Copies `commands/codotchi.md` → `~/.config/opencode/commands/codotchi.md`.
2. Copies the single bundled plugin `dist-plugin/codotchi.js` →
   `~/.config/opencode/plugins/codotchi/index.js` (plus `tui.tsx` for the
   sidebar) on OpenCode 2, or `plugins/codotchi.js` on 1.x, and removes leftover `.ts` files
   from older versions.
3. Adds `@opencode-ai/plugin` to `~/.config/opencode/package.json`; OpenCode
   installs it via bun on next startup.

`~/.config` means `$XDG_CONFIG_HOME` when that variable is set. Don't combine
option A with B/C, or the plugin loads twice.

### Open OpenCode

Open any project in OpenCode and run `/codotchi` — your pet's stats appear.

## Usage

```text
/codotchi              — show status
/codotchi feed         — give a meal
/codotchi snack        — give a snack
/codotchi play         — play with your pet
/codotchi pat          — gently pat your pet
/codotchi sleep        — put your pet to sleep (only below 40 energy)
/codotchi wake         — wake your pet up
/codotchi clean        — clean up droppings
/codotchi medicine     — give medicine to cure sickness
/codotchi show         — enable ASCII art display
/codotchi hide         — disable ASCII art display
/codotchi rename <name>           — rename the OpenCode pet
/codotchi warnthreshold <usd>     — daily cost for the warning tone (default 30)
/codotchi shoutthreshold <usd>    — daily cost for the shouting tone (default 50)
/codotchi new_game name=<name> petType=<type>  — start a fresh pet
```

Care actions (`feed`, `snack`, `play`, `pat`, `sleep`/`wake`, `clean`,
`medicine`), `rename` and `new_game` act on the OpenCode pet only. They have no
effect on VS Code or PyCharm pets — look after those in the IDE sidebar.

Pet types: `codeling` (default), `bytebug`, `pixelpup`, `shellscript`

## Cross-IDE compatibility

The plugin shares pet state with the VS Code extension and PyCharm plugin via a
cross-platform JSON file. Open your pet in any IDE and it will be in the same
state.

## Building from source

To compile the TypeScript source (produces `dist/`):

```bash
cd opencode-codotchi
npm install
npm run build
```

To rebuild the distributable zip:

```bash
cd opencode-codotchi
node scripts/package.js
```

## Part of the codotchi project

This package is part of the [codotchi](https://github.com/dylscoop/codotchi) monorepo.
See the root README for VS Code and PyCharm installation instructions.

---

## Support

**GitHub:** [github.com/dylscoop/codotchi](https://github.com/dylscoop/codotchi)

### Codotchi Sprites

Want to see a new sprite in the game? Send a drawn sprite or request one to be added — a passcode will be given every time one gets implemented.

[Open a sprite request on GitHub Issues](https://github.com/dylscoop/codotchi/issues)
