# developer_notes/vscode/

Feature specifications with per-item status cells. Despite the folder name they describe game behaviour shared by every host.

## Files

- `FEATURES.md` — main feature spec (stats, life cycle, care, minigames, movement, settings reference §12, custom characters). Update status cells and effect text whenever a feature changes.
- `FEATURES_2.md` — Tamagotchi parity-gap features (potty training, pause, sound, marriage, shop). Open rows and its §4 implementation order are superseded by the triage.

## Notes for agents

- Priorities for every open row in both files live in `../FEATURES_SEPTEMBER_2026.md` §4 (triage 2026-09-30); `FEATURES.md` §15 "Suggested Implementation Order" is superseded by it.
- `[-]` marks items dropped in that triage; do not implement them without asking.
- The `doc-sync` skill points at "section 11 (Settings Reference)"; the heading is actually §12.
