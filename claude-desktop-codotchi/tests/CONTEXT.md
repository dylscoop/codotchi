# claude-desktop-codotchi/tests/

Node test-runner smoke tests for the Desktop MCP tool handlers.

## Files

- `tools.test.mjs` — exercises `tools.ts` handlers and `state.ts` against `out-test/` with APPDATA/HOME pointed at a temp folder.

## Notes for agents

- Run `npm test` from `claude-desktop-codotchi/`: sync-core, then `tsc -p tsconfig.test.json` into `out-test/` (generated, gitignored), then `node --test`.
