---
description: Interact with your codotchi virtual pet
---
Run the codotchi action specified by $ARGUMENTS and display the result.

Valid actions: `status` `feed` `snack` `pat` `play` `sleep` `wake` `clean` `medicine` `friend` `playfriend` `gift [item]` `goodbye` `petcat` `items` `use <item>` `shop` `buy <item>` `accept` `decline` `on` `off` `emoji <emoji|auto|off>` `rename <name>` `warnthreshold <amount>` `shoutthreshold <amount>` `orangethreshold <amount>` `redthreshold <amount>` `levels` `speechinterval <seconds|off>` `help`

If $ARGUMENTS is blank, run `!node "${CLAUDE_PLUGIN_ROOT}/scripts/action.mjs"` to get the pet's current art and stats, wrap that output verbatim in a fenced code block (\`\`\`), then output the following action list below it:

```
Actions:
- /codotchi status       — Show pet art and full stats
- /codotchi feed         — Give a meal (max 3 per wake cycle)
- /codotchi snack        — Give a snack (too many in a row makes the pet sick)
- /codotchi pat          — Pat the pet for a happiness boost
- /codotchi play         — Play with the pet (answers "play with me" calls)
- /codotchi sleep        — Put the pet to sleep only below 40 energy (3× faster energy regen)
- /codotchi wake         — Wake the pet up
- /codotchi clean        — Remove droppings
- /codotchi medicine     — Give medicine (3 doses to cure sickness)
- /codotchi shop         — See items, prices and your Scoop Coin balance
- /codotchi buy <item>   — Buy a shop item by ID
- /codotchi items        — See items in your inventory
- /codotchi use <item>   — Use an item by ID
- /codotchi on           — Show the ASCII pet beside the prompt and in the statusline
- /codotchi off          — Hide the pet beside the prompt; plain text stats in the statusline
- /codotchi emoji <emoji> — Switch statusline to a moving emoji, pinned to <emoji>
- /codotchi emoji auto   — Switch statusline to a moving emoji matching your pet
- /codotchi emoji off    — Switch statusline back to the full ASCII pet
- /codotchi rename <name> — Rename your pet
- /codotchi levels               — Show current 🟢/🟠/🔴 usage thresholds
- /codotchi orangethreshold <n>  — Set 🟠 orange threshold in USD (default: $30)
- /codotchi redthreshold <n>     — Set 🔴 red threshold in USD (default: $50)
- /codotchi speechinterval <s>   — Pet speaks every <s> seconds during coding (or "off")
- /codotchi warnthreshold <n>    — Alias for orangethreshold
- /codotchi shoutthreshold <n>   — Alias for redthreshold
- /codotchi help         — Show this action list
```

If $ARGUMENTS is `status`, run `!node "${CLAUDE_PLUGIN_ROOT}/scripts/action.mjs" status`, wrap the output verbatim in a fenced code block (\`\`\`), and show it alone (no action list).

If $ARGUMENTS is `help`, output only the action list above — do NOT run the script.

Otherwise, run:
```
!node "${CLAUDE_PLUGIN_ROOT}/scripts/action.mjs" $ARGUMENTS
```

Wrap the result verbatim in a single fenced code block (\`\`\`) — no extra commentary. The script output is already markdown-safe plain text; the fence exists only to preserve its whitespace alignment, so do not re-wrap or reformat it.
