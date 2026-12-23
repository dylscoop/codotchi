# packages/core/src/

The only place to edit the TypeScript shared by every Codotchi host. `node scripts/sync-core.mjs` copies each file (with a "GENERATED — do not edit" header) into the host `src/` folders listed in its `TARGETS` table.

## Files

- `gameEngine.ts` — pure, immutable pet engine (~4.6k lines): `PetState`, constants, `createPet`, `tick`, actions, social, dailies → copied to vscode, opencode, claude, claude-desktop.
- `asciiArt.ts` — terminal renderer: `getArt`, `buildSpeechBubble`, `buildStatusBlock`, contextual speech, ANSI helpers → copied to the three terminal plugins only.
- `integrity.ts` — state-file seal and HMAC-signed leaderboard submissions (`sealState`, `verifySeal`, `signSubmission`); HMAC from `hmac.ts`, so no Node built-ins → vscode, opencode, claude, claude-desktop, mobile.
- `hmac.ts` — HMAC-SHA256 in plain TypeScript (`hmacSha256Hex`, `constantTimeEquals`), pinned against Node `crypto` by the integrity vectors.
- `leaderboardClient.ts` — the leaderboard's URLs and scopes, the signed score/live/delete issues, `computeLiveRank` and `postLeaderboardIssue` → vscode (`sidebarProvider.ts`), mobile (`leaderboard.ts`).
- `integrityFlags.ts` — crypto-free `leaderboardBlockedReasonFor`, split out so browser hosts (mobile) avoid Node built-ins → vscode, opencode, claude-desktop.
- `safeStateFile.ts` — `safeWriteStateFile`, atomic write, rotating backups, stale-overwrite guard for `state.json` → vscode, opencode.
- `commandRouter.ts` — `routeCommand`: webview button message → engine call, with sleep/pause blocks and afterlife store deps → vscode.
- `stateView.ts` — `buildStateUpdate` / `buildNoGameUpdate`: the webview `stateUpdate` message; `HostFeatures` / `IDE_HOST_FEATURES` flags (optional `touchUi`: the phone's touch layout) → vscode.
- `afterlife.ts` — local Afterlife of cremated pets (`cremate`, `afterlifeView`, `settleBeforeNewPet`); mirrored by hand in PyCharm `Afterlife.kt` → vscode.
- `customCharacters.ts` — `CUSTOM_CHARACTERS` registry and passcode/spriteType lookups; also mirrored in `vscode/media/customCharacters.js` and PyCharm → vscode.
- `cravingItem.ts` — `cravingItemFor`: memoised snack a custom character craves, so toast/status/webview agree → vscode.
- `giftItem.ts` — `giftFor`: memoised gift a custom character brings on a gift call → vscode.
- `attentionNotification.ts` — `attentionCallTypeForEvent`, `shouldDismissAttention`: when attention toasts close → vscode.

## Notes for agents

- After editing, run `node scripts/sync-core.mjs` (host build/test scripts also run it); CI runs `--check`.
- Adding a file or a new host target means editing `TARGETS` in `scripts/sync-core.mjs`.
- Files import each other as `./gameEngine.js` (ESM style) so they compile under every host's toolchain.
- PyCharm's engine is Kotlin and is kept in parity by hand (`ide-parity` skill); the rule for what belongs here is `.claude/skills/shared-base/SKILL.md`.
