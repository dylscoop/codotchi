# claude-codotchi/tests/

Node built-in test runner suites for the Claude Code plugin.

## Subdirectories

- `unit/` — script and compiled-engine unit tests (see unit/CONTEXT.md)
- `integration/` — child-process tests of `action.mjs` / `statusline.mjs` (see integration/CONTEXT.md)
- `mod/` — `register.test.tsx`, tests of the hooks module run by `claude plugin test .` (not by `npm test`).

## Notes for agents

- Run `npm run build && npm test` from `claude-codotchi/`; `npm test` lists every file explicitly, so register new test files there.
- Tests point APPDATA/HOME at temp dirs; never touch real user state.
