# opencode-codotchi/tests/unit/

TypeScript unit tests. Most compile via `tsconfig.test.json` to `out-test/` and run under `node --test`; the plugin-contract test runs under bun.

## Files

- `asciiArt.test.ts` — `src/asciiArt.ts` speech-bubble regression and speech coverage; mirrors claude-codotchi's.
- `commandTemplate.test.ts` — `src/commandTemplate.ts` stays identical to `commands/codotchi.md`.
- `ioThrottle.test.ts` — `shouldPersistTick`, `PulseGate`, and their use in `index.ts` source.
- `pluginContract.test.ts` — bun test: every export of bundled `dist-plugin/codotchi.js` is a callable plugin (OpenCode loader contract).
- `pricing.test.ts` — `src/pricing.ts` cost recomputation at Copilot rates.
- `statePath.test.ts` — `resolveVSCodeStatePath()` with temp APPDATA/HOME.
- `usageBackfill.test.ts` — `src/usageBackfill.ts` cost/token summing.

## Notes for agents

- `npm run test:node` runs the node tests (listed explicitly in `package.json`; add new files there).
- `npm run test:plugin` needs bun: use `npx --yes -p bun -c "npm run test:plugin"`.
