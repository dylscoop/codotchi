# claude-codotchi/scripts/

Runtime `.mjs` entry points Claude Code invokes (hooks, statusline, slash command) plus build/package helpers. Hand-written; they import the compiled engine from `../dist/`.

## Files

- `action.mjs` — `/codotchi` CLI handler: `node action.mjs <action> [value]` → prints art/status or confirmations → uses `state.mjs`, `whimSpeech.mjs`, `dist/`.
- `state.mjs` — state/config persistence in `$CLAUDE_PLUGIN_DATA` (fallback `~/.codotchi/claude/`), transcript usage scan, live rank, IDE state-path resolution → exports `loadStateFile`, `saveStateFile`, `computeLiveRank`, `loadIDEStateFile`.
- `statusline.mjs` — statusline renderer (every 1 s): advances pet, prints full ASCII or moving-emoji mode; `--json` gives the view the hooks module draws, `--segment` one short emoji + call + rank line for a status line of your own → uses `state.mjs`, `emoji.mjs`, `dist/`.
- `hook-session-start.mjs` — SessionStart hook: spawns pet if missing, daily age bump; prints nothing into the transcript.
- `hook-post-tool.mjs` — PostToolUse hook: throttled `applyCodeActivity` reward; prints nothing into the transcript.
- `hook-stop.mjs` — Stop hook: final tick using IDE idle flags, counts the message; prints nothing into the transcript.
- `emoji.mjs` — Claude-Code-only emoji statusline mode → exports `pickPetEmoji`, `renderMovingEmojiLine`, `currentFrameIndex`.
- `whimSpeech.mjs` — random line when a play/pat/craving call is answered → exports `WHIM_ANSWER_SPEECH`, `whimSpeech`; mirrored in `vscode/media/sidebar.js` and OpenCode `index.ts`.
- `build.js` — runs `npx tsc` to compile `src/` into `dist/`.
- `package.js` — builds `claude-codotchi-X.Y.Z.zip` (dist, scripts, commands, hooks, manifest, settings, install scripts).

## Notes for agents

- Scripts load `dist/gameEngine.js` / `dist/asciiArt.js`; after a `packages/core` change run `npm run build` or they use stale logic.
- OpenCode equivalents of each script live in `opencode-codotchi/src/index.ts`; keep parity.
