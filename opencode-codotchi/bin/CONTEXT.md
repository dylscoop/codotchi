# opencode-codotchi/bin/

npm `bin` entry for installing the plugin into a user's OpenCode config.

## Files

- `install.js` — `node bin/install.js --install` (or `npx opencode-codotchi --install`): builds `dist-plugin/codotchi.js` if missing, copies it (plus `tui/tui.tsx` on OpenCode 2) and `commands/codotchi.md` into `~/.config/opencode/`, adds `@opencode-ai/plugin` to its `package.json`.

## Notes for agents

- Writes to the real user config dir (`$XDG_CONFIG_HOME` if set); don't run it in automated checks.
- Don't combine with the npm `"plugin": [...]` install or the plugin loads twice.
