# opencode-codotchi/scripts/

Build, codegen and packaging scripts for the OpenCode plugin (CommonJS, run from `opencode-codotchi/`).

## Files

- `bundle-plugin.js` — bundles `src/index.ts` and helpers into one ESM file `dist-plugin/codotchi.js` (`@opencode-ai/*` external) so OpenCode loads a single plugin export.
- `gen-command-template.js` — regenerates `src/commandTemplate.ts` from `commands/codotchi.md`; runs in `prebundle`.
- `package.js` — builds `opencode-codotchi-X.Y.Z.zip` (bin, commands, dist-plugin, bundle script, src reference).

## Notes for agents

- bun is not installed on this machine: bundle with `npx --yes -p bun -c "node scripts/bundle-plugin.js"` from `opencode-codotchi/`.
- `dist-plugin/` and the zip are generated and gitignored.
