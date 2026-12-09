# claude-codotchi/.claude-plugin/

Claude Code plugin manifest for claude-codotchi.

## Files

- `plugin.json` — plugin name, displayName, version, author, keywords and `docs: USER_GUIDE.md` → read by Claude Code `/plugin install`.

## Notes for agents

- `version` must match `claude-codotchi/package.json` and the vscode/pycharm X.Y.Z; bump both files together (see `.claude/skills/install-claude-codotchi/SKILL.md`).
- The repo-root `.claude-plugin/marketplace.json` lists this plugin with its own `version` field; keep it in step too.
