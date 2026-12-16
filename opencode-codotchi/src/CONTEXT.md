# opencode-codotchi/src/

OpenCode server-plugin sources, bundled into `dist-plugin/codotchi.js`. Host files are hand-written; engine, art, integrity and save files are generated copies of `packages/core`.

## Files

- `index.ts` — plugin entry (`export default codotchi`): loads/watches IDE pets, tick loop, event hooks, `codotchi` tool, usage tracking, `CODOTCHI_RPC` for the TUI.
- `commandTemplate.ts` — GENERATED from `commands/codotchi.md` by `scripts/gen-command-template.js`; `/codotchi` registered via config hook. Do not edit.
- `statePathResolver.ts` — finds newest VS Code `state.json` (incl. per-workspace hashes), config dirs → exports `resolveVSCodeStatePath`, `getIDEBase`, `getOpenCodeConfigDir`.
- `usageBackfill.ts` — pure cost/token totals from OpenCode messages or the OpenCode DB → exports `sumCompletedAssistantUsage`, `queryDailyUsageFromDb`.
- `pricing.ts` — per-model token rates (GitHub Copilot pricing, plus `claude-agent/<family>` rates for Claude Agent / $0 Anthropic messages matched by family) → exports `DEFAULT_PRICING`, `buildPricingTable`, `claudeFamilyRates`, `messageCost`.
- `ioThrottle.ts` — limits per-tick disk writes/refreshes across windows → exports `shouldPersistTick`, `PulseGate`.
- `v2Events.ts` — maps OpenCode V2 events to V1 shapes → exports `translateV2Event`, `summariseNotification`.
- `gameEngine.ts` — GENERATED from `packages/core/src/gameEngine.ts` by `scripts/sync-core.mjs`. Do not edit here.
- `asciiArt.ts` — GENERATED from `packages/core/src/asciiArt.ts`. Do not edit here.
- `integrity.ts` — GENERATED from `packages/core/src/integrity.ts`; state-file HMAC seal. Do not edit here.
- `integrityFlags.ts` — GENERATED from `packages/core/src/integrityFlags.ts`. Do not edit here.
- `safeStateFile.ts` — GENERATED from `packages/core/src/safeStateFile.ts`; atomic, no-rollback saves. Do not edit here.

## Notes for agents

- `leaderboardKey.ts` (gitignored) is written by sync-core; never commit it.
- Edit generated files in `packages/core/src/`, then `node scripts/sync-core.mjs`.
- `CODOTCHI_RPC` in `index.ts` must match the definition in `../tui/tui.tsx`.
