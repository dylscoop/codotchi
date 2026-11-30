# opencode-codotchi/commands/

File-based OpenCode slash-command definition, copied into `~/.config/opencode/commands/` by the installer.

## Files

- `codotchi.md` — `/codotchi` prompt: table mapping the `show` argument to `codotchi` tool actions and output rules → source for `src/commandTemplate.ts`.

## Notes for agents

- After editing, run `node scripts/gen-command-template.js` (also runs on `npm run bundle`) to regenerate `src/commandTemplate.ts`; `commandTemplate.test.ts` fails if they differ.
- Counterpart: `claude-codotchi/commands/codotchi.md`; new actions go in both (`.claude/skills/opencode-claude-parity/SKILL.md`).
