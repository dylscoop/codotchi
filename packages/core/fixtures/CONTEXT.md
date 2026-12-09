# packages/core/fixtures/

`integrity-vector.json` is a known-answer vector (test key, sample state, expected seal and signature) that pins the leaderboard seal/signature format across `src/integrity.ts`, PyCharm `Integrity.kt` and `.github/scripts/leaderboard-validate.mjs`. Read by `vscode/tests/unit/integrity.test.ts` and PyCharm `IntegrityTest.kt`; regenerate only when `SEAL_VERSION` or `SIGNATURE_VERSION` changes.
