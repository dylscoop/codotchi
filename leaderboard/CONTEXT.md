# leaderboard/

Static GitHub Pages leaderboard. Pages serves the `leaderboard` branch, where CI writes the data files; `main` holds the page and an empty seed.

## Files

- `index.html` — the whole leaderboard page (inline JS/CSS); fetches `scores.json` and `live.json` from the same folder, hides live entries older than 7 days, and shows each tab 10 rows per page (Prev/Next pager; ranks are overall).
- `scores.json` — on `main`, just the empty seed `{"scores":[]}`. Real scores live only on the `leaderboard` branch.

## Notes for agents

- Scores are written by `.github/workflows/process-leaderboard*.yml`: clients open `[Leaderboard]`, `[Live]` or `[Leaderboard Delete]` issues; the workflows validate them and commit `scores.json`, `live.json` and `withdrawn.json` to the `leaderboard` branch only.
- After an `index.html` change lands on `main`, run the `update-leaderboard-branch` skill (merge main into `leaderboard`; take main for code, keep the branch's data files).
- Never commit real score data to `main`. Admin steps: `developer_notes/leaderboard/ADMIN.md`; trust model: `developer_notes/adr/2026-10-07-leaderboard-integrity.md`.
