# .claude-plugin/

Claude Code marketplace manifest that lets the repo root be added with `/plugin marketplace add <repo>`.

## Files

- `marketplace.json` — `codotchi-marketplace`: lists one plugin, `claude-codotchi`, sourced from `./claude-codotchi`, with description and version.

## Notes for agents

- The plugin's real manifest is `claude-codotchi/.claude-plugin/plugin.json`; edit plugin metadata there.
- The `version` here (2.18.0 at time of writing) lags `plugin.json`; Claude plugin versions should match the main X.Y.Z, so update both when bumping.
