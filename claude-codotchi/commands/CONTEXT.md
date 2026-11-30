# claude-codotchi/commands/

Slash-command definitions Claude Code loads from the plugin.

## Files

- `codotchi.md` — `/codotchi` prompt: runs `scripts/action.mjs` with `$ARGUMENTS`, lists every valid action and help text → counterpart of `opencode-codotchi/commands/codotchi.md`.

## Notes for agents

- New action: update this file, `scripts/action.mjs`, and the OpenCode `commands/codotchi.md` + `src/index.ts` (see `.claude/skills/opencode-claude-parity/SKILL.md`).
