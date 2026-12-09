# claude-desktop-codotchi/scripts/

Build and packaging scripts for the Claude Desktop MCP server.

## Files

- `build.mjs` — cleans `dist/`, typechecks with `tsc --noEmit`, esbuild-bundles `src/server.ts` → self-contained `dist/server.mjs` (`npm run build`).
- `bundle-mcpb.mjs` — zips `manifest.json`, `icon.png` and `dist/` into `codotchi-desktop.mcpb` with adm-zip (`npm run bundle`; build first).

## Notes for agents

- Uses adm-zip, not PowerShell `Compress-Archive`, so zip entries get forward slashes; don't swap it out.
