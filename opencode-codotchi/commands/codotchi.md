---
description: Interact with your codotchi virtual pet
---
Map the `show` argument to a `codotchi` tool action using the table below, then follow the output rules.

| show | action to call | output rule |
|---|---|---|
| (blank) or `status` | `status` | Show the art block if present, then show hunger, happiness, energy, health, weight and the Scoop Coin balance when provided. No bar graph or commentary. |
| `show` | `on` | Output the tool result as plain text, exactly as returned — no code fences, no extra commentary. If the result is "ASCII art is already enabled." do not add anything else. |
| `hide` | `off` | Output the tool result as plain text, exactly as returned — no code fences, no extra commentary |
| `warnthreshold <amount>` | `warnthreshold` with value=amount | Output the tool result as plain text, exactly as returned |
| `shoutthreshold <amount>` | `shoutthreshold` with value=amount | Output the tool result as plain text, exactly as returned |
| `friend`, `playfriend`, `goodbye`, `items`, `shop`, `accept`, `decline` | same action | Output the tool result as plain text, exactly as returned — no code fences, no extra commentary |
| `gift [item]`, `use <item>`, `buy <item>` | `gift` / `use` / `buy` with name=item | Output the tool result as plain text, exactly as returned — no code fences, no extra commentary |
| `help` | (do not call tool) | Output a markdown bullet list of all valid `/codotchi` actions with one-line descriptions. Say that `feed`, `snack`, `play`, `pat`, `sleep`/`wake`, `clean`, `medicine`, `rename` and `new_game` act on the OpenCode pet only and have no effect on VS Code or PyCharm pets. Include: `warnthreshold <amount>` — set the daily USD cost at which the pet speaks in a warning tone (default 30 USD); `shoutthreshold <amount>` — set the daily USD cost at which the pet shouts in ALL CAPS (default 50 USD) |
| anything else | pass through verbatim (forward any `name`/`petType` args) | Output the tool result as plain text, exactly as returned — no code fences, no extra commentary |
