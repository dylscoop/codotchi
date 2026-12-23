# Codotchi: public release plan to 3.0.0

The live plan for what ships next, one release at a time. Written
2026-12-16. It replaces the triage in the archived
`history/FEATURES_SEPTEMBER_2026.md` §4. Everything open that is **not** here
is in [`FUTURE_IDEAS.md`](FUTURE_IDEAS.md).

The mobile app is planned in [`MOBILE_PLAN.md`](MOBILE_PLAN.md) and built in a
separate repo; it is out of scope here.

Status legend: `[x]` done, `[~]` in progress, `[ ]` not started.

---

## Release train

| Release | Status | Contents |
|---|---|---|
| **2.43.x** | `[x]` | IDE builds published as [2.43.1](https://github.com/dylscoop/codotchi/releases/tag/v2.43.1): care animations, faster hatching and live leaderboard controls |
| **2.44.x** | `[x]` | Scoop Coins, shop, public inventory and five hats (2.44.0–2.44.1 merged; 2.44.2 small edits) |
| **2.45.0** | `[~]` | Cleanup: snake and sheep out of the random pool, ASCII art credits, PyCharm settings freeze and update without restart |
| **2.46.0** | `[ ]` | Friends made public, plus the first friend follow-ups |
| **2.47.0** | `[ ]` | Sound effects with mute, and art for the secret characters |
| **3.0.0** | `[ ]` | Demo videos, launch screenshot, ASCII art credits, final README and listing pass |

Rules for every release:

- Its own feature branch (ask the user for the name), one commit per finished
  item, a PR to `main` (rebase or squash, never a merge commit).
- The `release-checklist`, `release-management`, `doc-sync` and
  `integration-testing` skills.
- Shared logic goes in `packages/core` (`shared-base`), mirrored to Kotlin
  (`ide-parity`) and the terminal plugins (`opencode-claude-parity`).
- Each release goes out before the next one starts.

---

## 2.43.0: clean, play and scold animations

Today only **Pat** has proper per-pet animations (`window.spritePat` in
`vscode/media/sprites.js`). Play is the same jump and spin for every pet,
Scold is the same 10 px flinch, and Clean has no animation (the poop just
disappears).

| Item | Status | Notes |
|---|---|---|
| `window.spriteCare` Clean | `[x]` | Shared routine: a broom sweeps across, the mess turns to sparkles, the pet shakes happily. New `cleaned` reaction |
| Play: Classic kicks a ball | `[x]` | Every pet keeps the after-game jump and spin (user's choice, 2026-12-16); only Classic gets a new move: a ball rolls in and it kicks it off-stage |
| `window.spriteCare` Scold | `[x]` | Shared routine: a wagging-finger hand (drawn like the pat hand), then a sulk: sweat drop, "hmph", head down. Replaces the flinch |
| Per-pet flair (Clean, Scold) | `[x]` | Approved storyboard, below |
| Answered calls | `[x]` | Answering a poop or misbehaviour call plays the same animation |
| Egg rules | `[x]` | While it's an egg: no meals and no snacks (engine refuses, buttons disabled, terminal commands say so); hunger, happiness and energy stay at 100 (no decay), so the baby hatches with full stats; no food cravings while an egg. Core engine + Kotlin mirror + webview + terminal plugins |
| Name the pet after it hatches | `[x]` | Since v2.42.0 the egg hides its animal, so the name is asked once the baby appears instead of on the setup screen. The setup name box goes; a naming prompt shows after the hatch animation, with the current default (custom-character default name or "Codotchi") prefilled. All hosts: webview + `rename` through the router; terminal plugins keep `/codotchi rename` |
| Reduced motion | `[x]` | Reduced motion draws a still pet with no reactions at all, as for Pat |
| Tests | `[x]` | Motion per species, particle kinds and durations, like the `spritePat` tests |

Approved storyboard (2026-12-16). Clean (~1.4 s): a broom sweeps three
strokes across the floor, the poops turn to sparkles, then the pet's own
reaction. Scold (~1.2 s): a wagging-finger hand over the head, then the
pet's sulk with a sweat drop and a grey "hmph".

| Pet | Clean | Scold |
|---|---|---|
| Cat | Licks a paw | Turns its back, tail flick |
| Dog | Full-body shake-off with droplets | Ducks low, "…" |
| Snake | Proud stretch up out of its coil | Hisses ("sss") and shrinks into a coil |
| Sheep | Fleece fluffs out | Stamps, grumpy puff, turns away |
| Classic (and any other species) | Happy squish bounce | Deflates |
| Skippy (kangaroo) | One big proud hop | Leans back and turns away |
| Dragon | Blows a smoke ring | Sulky smoke, sinks lower |
| Tim | Proud stretch | Blushes and looks away |
| Stu | Little hand-vac instead of the broom | Blushes and looks away |

- Motion, props and particles only: **no sprite pixel changes**, so the
  sprite-drawing rules are untouched. Each per-pet routine is storyboarded
  for the user before it is coded.
- The animations live in the shared webview, so VS Code, PyCharm and the
  mobile app all get them.

---

## 2.44.0: Scoop Coin and the Codotchi shop

Scoop Coin sits **alongside** XP and levels (both are kept). Coins belong to
the trainer, like XP: they carry over to the next pet and survive death. They
never affect leaderboard eligibility.

### Earning

| Source | Scoop Coins | Daily cap | XP (for comparison) |
|---|---|---|---|
| Answer an attention call (not the exhaustion call, and not by Pat) | 5 | 50 | 10 (100/day) |
| Win Coin Flip / Fetch / Blackjack | 3 | 30 (shared by all games) | 10 (50/day) |
| Win Left/Right (and its variants) | 5 | 30 (shared) | 10 (50/day) |
| Win Higher or Lower | 7 | 30 (shared) | 10 (50/day) |
| Win a Boss Battle | 5 | 30 (shared) | boss XP |
| Lose a mini-game | 1 | 5 | 0 |
| Pat | 0 | — | care XP |
| Trainer level up | 5 per level, +20 on every 5th level | none | — |
| Coding activity | 1 per reward | 20 | 2 (40/day) |
| Commit | 5 | 30 | 15 (90/day) |
| Each daily challenge | 10 | 30 | 25 |
| All three dailies (bonus) | 15 | 15 | 25 |
| Pet evolves | 25 | none | 30 |
| Achievement unlocked | 25 | none | 50 |
| Friend visit or Play together (from 2.46) | 3 | 15 | none |

A typical IDE day is about 100–130 coins, with a hard ceiling of about 230. A
phone day without coding is about 60–90.

### Prices

Shop items are a boost on top of the free actions, never a replacement.

| Tab | Item | Price | Effect |
|---|---|---|---|
| Food and snacks | Treat snack | 15 | Snack-level hunger, extra happiness, doesn't count toward over-snacking |
| | Gourmet meal | 30 | About 25 hunger (Feed gives 15) |
| Medicine and care | Vitamin | 25 | Small health boost; not sold while sick |
| | Quick cure | 60 | Cures in one dose |
| | Energy drink | 35 | Some energy back; once per game day |
| Toys | The existing toy items | 50–80 | Put on the stage from Items (max 3); the pet plays with them now and then. Breaks after 5–15 game days on the stage or 2 real days, whichever is first; replace it in the shop |
| Decorations | The existing decor items | 100–200 | Put on the stage from Items (max 2); kept between pets. Breaks after 50–80 game days on the stage or 1–2 real weeks |
| Hats | Cap, beanie, bow, party hat, crown | 250–600 | Worn on the pet; owned forever |

A day buys a couple of consumables, a toy takes about a day, and a hat about
2–5 days.

### Work items

| Item | Status | Notes |
|---|---|---|
| `trainer.scoopCoins` + daily cap buckets | `[x]` | Core `gameEngine.ts` and Kotlin `Progression.kt`; schema 3, existing trainers start at 0 |
| Items for everyone | `[x]` | Bag, item use and floor decorations work with Friends off; mini-game item drops stay |
| Shop screen | `[x]` | Food, care, toys, decor and hats with balance, purchase confirmation and durable ownership. |
| Hats | `[x]` | Cap, beanie, bow, party hat and crown; trainer-owned and drawn over per-stage head anchors in the shared renderer. |
| Router | `[x]` | `buy_item` and `wear_hat` are wired up. |
| Terminal | `[x]` | `/codotchi shop`, `/codotchi buy <item>`, coins in `status`; Claude Desktop tools to match |
| Tests | `[x]` | Earning caps, insufficient coins, item and wallet persistence, migration, Kotlin equivalents, and hat ownership and rendering. |
| Cleanup after playtesting | `[x]` | Grouped Feed / Care / Discipline buttons and a collapsible Shop & Items section; per-game coin rates, no coins for Pat or the exhaustion call, level-up coins; stage toys and decorations with wear, breaking and replacement (old floor decor migrates to the trainer) |

Release status: merged to `main` as v2.44.0 and v2.44.1.

---

## Next steps (PyCharm)

- `[ ]` **Update without restarting: known issue (v2.45.1).** In July
  `idea.log` said "not unload-safe because class loader cannot be unloaded".
  v2.45.0 cleans up the likely holders (phone-link tasks cancelled in
  `CodotchiPlugin.dispose`, watcher threads close their `WatchService` and
  are joined), but installing 2.45.1 over a running 2.45.0 still asked for a
  restart, and the log gave no reason (no "not unload-safe" line). It was
  listed under Known issues in the PyCharm README until 2.45.3. Next time:
  add `#com.intellij.ide.plugins` under Help → Diagnostic Tools → Debug Log
  Settings, reinstall, cancel the restart and read `idea.log`. Suspects:
  PyCharm always restarting for an enabled plugin, the JCEF web view, or low
  memory (many LowMemoryWatcher signals before the install).
- `[x]` **Settings page freeze (v2.45.0).** The sign-in status check, Sign
  out and turning on the phone link read or write `PasswordSafe` on a
  background thread now, and update the label when done.

---

## 2.45.0: cleanup

| Item | Status | Notes |
|---|---|---|
| Snake and sheep out of the random pool | `[x]` | `ROTATION_ANIMALS` is cat, dog, classic, kangaroo, dragon; snake and sheep (`LOCKED_ANIMALS`) only come from the `dylscoop` passcode pool |
| ASCII art credits | `[x]` | See the 3.0.0 gate |
| PyCharm settings freeze, update without restart | `[x]` / `[~]` | See Next steps (PyCharm) above |

---

## 2.46.0: friends made public

The friends preview (v2.36.0–v2.37.1: CPU friends, gifts, Play together,
marriage, matchmaker) is behind `codotchi.devModeSocial`.

| Item | Status | Notes |
|---|---|---|
| Public setting | `[ ]` | Swap `codotchi.devModeSocial` for `codotchi.friends.enabled` (PyCharm to match); restore README, `plugin.xml` and user-guide sections |
| First follow-ups | `[ ]` | Agree the list with the user at the start of the release. Candidates: friend greeting reactions, shared meal (uses shop food), friendship-level unlocks, friend album, souvenirs (rare items you can't buy) |

The rest (sleepover, home visits, competing, rivalry, offspring redesign,
real-user visits) stays in [`FUTURE_IDEAS.md`](FUTURE_IDEAS.md).

---

## 2.47.0: sound and secret characters

| Item | Status | Notes |
|---|---|---|
| Sound effects | `[ ]` | Short synthesised sounds (WebAudio, so no asset licensing) for hatch, evolve, death, feed, play win/lose, sleep/wake and attention calls |
| Mute | `[ ]` | `codotchi.soundEnabled` setting (default off) plus a mute toggle in the panel; Reduced motion also mutes; PyCharm to match |
| Secret character art | `[ ]` | Dedicated art for the secret characters (today they reuse other sprites), hidden in the evolution preview. Follows the sprite-sketching flow: adult first, user confirms each step |

---

## 3.0.0 gate

- [x] **2.43.x:** [2.43.1 IDE release published](https://github.com/dylscoop/codotchi/releases/tag/v2.43.1).
- [x] **2.44.x:** Scoop Coins, shop and hats merged to `main` (v2.44.0, v2.44.1).
- [ ] **2.45.0:** Cleanup release (snake/sheep, credits, PyCharm fixes); publish.
- [ ] **2.46.0:** Make Friends public, agree on the first follow-ups, and publish.
- [ ] **2.47.0:** Ship sound with mute and dedicated secret-character art.
- [x] **ASCII art (v2.45.0):** the six sourced pieces are credited in
      `ASCII_ART_CREDITS.md`, shipped only in the terminal packages (OpenCode,
      Claude Code, Claude Desktop) and the `ai_usage_codotchi` repo and
      release notes. The "do not publish" notices are gone.
- [ ] **Demo videos**, 10–15 s each, recorded by the user: hatching,
      answering a whim, the token-cost bubble, seasons, Deathless /
      Afterlife, the shop and a hat. Embedded in the READMEs as GIF/MP4.
- [ ] **Launch screenshot**, captured by the user: the pet in the IDE
      sidebar, ideally showing the new animations, the shop and a hat.
- [ ] **Launch docs and listings:** update the READMEs and marketplace listings
      with the demos, screenshot and current feature set.
- [ ] **Publish 3.0.0:** align versions across all five plugins, update the
      changelog and `plugin.xml`, verify the installers, and publish on GitHub.

---

## Marketing drafts

Copied unchanged from the archived September 2026 backlog (§5). Update them
for 3.0.0 before posting.

Suggested visuals: `dragon_adult_1x.png`, `dog_adult_1x.png`,
`kangaroo_adult_1x.png` and `example_skippy.png` from the repo root, plus a
short screen recording of the pet reacting to a save or commit and the
"Today's Token Cost" readout.

### 5.1 LinkedIn

> I built a Tamagotchi that lives in my IDE. 🥚➡️🐉
>
> codotchi is a pixel-art virtual pet for developers. It hatches from an egg,
> grows through five life stages, and evolves based on how well you look after
> it. Feed it, play mini-games, put it to bed, clean up after it… and it
> reacts to your real work: saves and commits make it happier.
>
> The part I'm most pleased with: it keeps an eye on your AI spend. Your pet
> shows today's Claude Code / OpenCode token cost and GitHub Copilot quota, so
> you get a gentle nudge before a long agent session gets expensive.
>
> It runs in:
> 🔹 VS Code
> 🔹 JetBrains IDEs (PyCharm, IntelliJ…)
> 🔹 Claude Code
> 🔹 OpenCode
> 🔹 Claude Desktop
>
> There's a public leaderboard too. Submit your pet when it dies, or push live
> progress while it's still going.
>
> It's free and open source: github.com/dylscoop/codotchi
> Coming soon: bulk sprites for all the zodiac animals, Scottish and Aussie
> language packs, and visiting your friends' codotchis.
>
> What would you want your coding pet to react to? 👇
>
> #DeveloperTools #VSCode #JetBrains #ClaudeCode #AI #OpenSource #IndieDev #PixelArt

### 5.2 Instagram — launch post

> Meet your new coding buddy 🐣💻
>
> codotchi is a Tamagotchi that lives in your IDE. Feed it, play with it and
> keep it clean, and it levels up every time you save or commit ✨
>
> 🐉 Dragons, dogs, cats, kangaroos and more
> 🎮 Built-in mini-games
> 💸 Tracks your AI token spend
> 🏆 Public leaderboard
>
> Free for VS Code, JetBrains, Claude Code, OpenCode and Claude Desktop.
> Link in bio 🔗
>
> #codinglife #programmer #developer #tamagotchi #pixelart #vscode #indiedev #techtok #100daysofcode #devlife

**Suggested carousel:** 1) egg → 2) baby → 3) adult dragon → 4) the sidebar
mid-mini-game → 5) the leaderboard page.

### 5.3 Instagram — feature teaser (language packs)

> Your codotchi's picking up an accent 🏴󠁧󠁢󠁳󠁣󠁴󠁿🇦🇺
>
> "Skippy's lookin' awfy peely-wally" 🤒
> "Strewth, that's heaps of tokens!" 💸
>
> Scottish and Aussie language packs are coming soon. Which accent should
> be next? 👇
>
> #codotchi #pixelart #developer #scotland #australia #codinghumour #indiedev

### 5.4 X / Threads (short)

> I made a Tamagotchi for your IDE 🥚 It evolves when you code, gets sick if
> you ignore it, and tells you how much Claude has cost you today 💸
> VS Code · JetBrains · Claude Code · OpenCode · Claude Desktop
> github.com/dylscoop/codotchi
