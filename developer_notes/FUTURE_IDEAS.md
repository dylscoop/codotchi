# Codotchi: future ideas

Every open idea that is **not** in the [release plan](RELEASE_PLAN.md). Pick
from here when planning a release after 3.0.0, and move the item into
`RELEASE_PLAN.md` when it is scheduled.

Written 2026-12-16 from the archived backlog docs
(`history/FEATURES_SEPTEMBER_2026.md` and `history/FEATURES_2.md`). The
design sections in part 2 are copied over unchanged, so their section
numbers (§2.3, §2.4 …) and cross-references are the old ones from
`history/FEATURES_SEPTEMBER_2026.md`; "FEATURES.md" means
`vscode/FEATURES.md` and "FEATURES_2.md" means `history/FEATURES_2.md`.

Status legend: `[x]` done, `[~]` partly done, `[ ]` not started, `[S]`
controlled by a setting.

---

## 1. Open items at a glance

### 1.1 Tamagotchi polish

| Idea | Notes |
|---|---|
| Sleep polish | Night-mode canvas while sleeping; `codotchi.autoWake` setting (auto-wake at 100 energy is already in the engine, the setting isn't exposed); refuse to sleep again right after waking. FEATURES.md §6.2, FEATURES_2.md §1.4 |
| Lights Off button | Force the pet to sleep before it would on its own (FEATURES_2.md §1.4) |
| PAUSED banner | The title-bar icon and disabled buttons show pause today; no banner on the canvas (FEATURES_2.md §1.5) |
| Visible `careMistakes` count | Hidden by default; dev mode or a setting could show it in the info line (FEATURES_2.md §1.2) |
| Slower decay at night | Hunger decays a little slower at night (FEATURES_2.md §3.2) |
| Seasonal and holiday characters | Special evolution paths on calendar dates, e.g. Christmas, Halloween (FEATURES.md §14) |

### 1.2 Mini-games and rewards

| Idea | Notes |
|---|---|
| Catch the Bug | New mini-game (FEATURES.md §4.3); difficulty setting `codotchi.catchTheBugDifficulty` |
| Pattern Memory (Simon) | FEATURES.md §4.2; `simonFlashDurationMs` setting |
| Type Sprint | FEATURES.md §4.5; word length and timeout settings |
| Save streaks | 5 saves / 30 min: happiness +10; 10 saves / 1 h: happiness +15, weight −1 (FEATURES.md §8) |
| Test-pass reward | Happiness +5, energy −5 when a test task passes (FEATURES.md §8) |
| Debug-session reactions | §2.7 below |
| Live Bug Boss | §2.8 below |
| Boss Battle: imported art, terminal `/codotchi battle` | §2.9 below |
| Achievement extension | §2.10.1 below |
| Level on the leaderboard | §2.10 below |
| Ideas from the competitor survey not yet taken | XP for deleting lines, Pomodoro sprints, prestige resets, a shareable stats card / yearly "Wrapped", TODO comments as quests, a burnout state (see the note before §2.7) |

### 1.3 Settings wiring

Planned settings that don't exist yet (FEATURES.md §12 lists them with the
old `gotchi.*` prefix; the real prefix is `codotchi.*`):

- `codingRewards` on/off and `codingRewardThrottleSeconds`
- `offlineDecayMaxFraction` (the 0.60 cap is hardcoded)
- `tickIntervalSeconds`
- mini-game timings: `leftRightTimeoutMs`, `simonFlashDurationMs`,
  `catchTheBugDifficulty`, `typeSprintWordLength`, `typeSprintTimeoutMs`
- drop `alwaysShowGamePicker` (the picker always shows now)
- then fix the FEATURES.md §12 table

### 1.4 Content and platform

| Idea | Notes |
|---|---|
| Language packs (`en.json`, `en-SCO`, `en-AU`, `moo`, community packs) | §2.3 below, with the drafted en-AU and moo text |
| Several pets per user, visiting other players' pets | §2.4 Phases A and B below |
| Friends: ideas not picked for 2.46.0, offspring redesign | §2.4 Phase C below |
| Dinosaurs, mythical creatures, the crow thief | §2.5 below |
| Real art for the archived zodiac species | Rat, ox, tiger, rabbit, horse, monkey, rooster, pig. Design notes in `developer_notes/sprites/*.md` |
| Terminal heads and emoji for new species | A `SPRITE_HEAD` in the `asciiArt.ts` copies and an emoji in `emoji.mjs` for each species added by the bulk importer |
| In-IDE "Import sprites from folder…" (dev mode) | A button in the Sprite Preview panel (VS Code `showOpenDialog`, PyCharm `FileChooser`) writing a user sprite pack to globalStorage, because installed extension media is read-only; needs CSP and loader changes |
| Generate sprite registration from `sprite.json` | `customCharacters.ts` / `.js` / `.kt`, the `SpriteType` union and `ROTATION_ANIMALS` |
| Export / import a pet as JSON | For sharing or backup (FEATURES.md §11) |
| Extension-pack pet types | A contribution point so third-party packs can add sprite types (FEATURES.md §14) |
| Shop extras after 2.44.0 | Accessories beyond hats, background skins, colour palettes (FEATURES_2.md §2.5) |

### 1.5 Clean-up

| Idea | Notes |
|---|---|
| One usage scanner and pricing table | `MODEL_PRICING` and the transcript scan exist in `state.mjs`, `sidebarProvider.ts` and `CodotchiPlugin.kt` |
| Split `sidebarProvider.ts` | Move usage parsing into `usageScanner.ts`; break up the `handleWebviewMessage` switch |
| Tidy the repo root | Move `dog_adult_1x.png`, `dragon_adult_1x.png`, `kangaroo_adult_1x.png`, `example_skippy.png`, `bmc_qr.png` to `docs/images/` and update the README URLs that point at them (published listings link to some of them, so check first) |

### 1.6 Won't do

Dropped in the 2026-09-30 triage. Don't build these without asking.

- Sprite tooling fixes (BUG-S07): the bulk sprite pipeline replaced them.
- Potty training (FEATURES_2.md §1.1, FEATURES.md §14).
- Counting a snack fed while hungry as a care mistake (FEATURES_2.md §1.2).

---

## 2. Design detail (copied from the September 2026 backlog)

### 2.3 Language Packs — Scottish, Australian and Cow

Expands the FEATURES.md §14 "Language packs" row.

| Feature | Status | Notes |
|---------|--------|-------|
| Pull user-facing strings out into `lang/en.json` | `[ ]` | String IDs with `__Name__` placeholders (same pattern as `customCharacters.js`) |
| `en-SCO` pack (Scottish English) | `[ ]` | Keys it doesn't define fall back to `en` |
| `en-AU` pack (Australian English) | `[ ]` | Keys it doesn't define fall back to `en` |
| `[S]` `codotchi.languagePack` setting (`en` / `en-SCO` / `en-AU` / `moo`) | `[ ]` | VS Code setting + PyCharm settings page |
| `/codotchi lang <pack>` command | `[ ]` | Claude Code and OpenCode plugins; saved in plugin state |
| Community packs loadable at runtime | `[ ]` | Phase 2: drop a JSON file into the codotchi state folder |

**Where the strings live today** (none localised):

- Webview: `humaniseEvent()`, `_sleepTexts`, `_praiseTexts`, `_scoldTexts`,
  and bubble text in `vscode/media/sidebar.js`. There is a copy in
  `pycharm/src/main/resources/webview/sidebar.js`.
- Terminal: `buildContextualSpeech`, `TODO_COMPLETE_PHRASES` and
  `SESSION_DIFF_PHRASES` in `asciiArt.ts` (claude, opencode and desktop
  copies); inline phrases in `opencode-codotchi/src/index.ts`;
  `claude-codotchi/scripts/action.mjs` command responses; `MOOD_MESSAGES` in
  `claude-desktop-codotchi/src/tools.ts`.
- IDE notifications: `vscode/src/extension.ts`, `CodotchiPlugin.kt`.
- Reference catalogue: `DEV_NOTES.md` "Pet Phrases Reference".

**Sample phrases:**

| Key | en | en-SCO | en-AU |
|-----|----|--------|-------|
| `hungry` | `__Name__ is hungry.` | `__Name__'s starvin'. Gie us a piece!` | `__Name__'s starvin', mate. Chuck us a snag?` |
| `happy` | `__Name__ is happy!` | `__Name__'s pure buzzin'!` | `__Name__'s stoked!` |
| `sick` | `__Name__ feels unwell.` | `__Name__'s lookin' awfy peely-wally.` | `__Name__'s feelin' crook.` |
| `sleep` | `__Name__ fell asleep.` | `__Name__'s away for a wee kip.` | `__Name__'s havin' a nap this arvo.` |
| `praise` | `Good job!` | `Braw, that!` | `Good on ya!` |
| `scold` | `__Name__ was scolded.` | `__Name__'s been gettin' a row.` | `__Name__ copped an earful.` |
| `poop` | `__Name__ made a mess.` | `__Name__'s made a right midden.` | `__Name__'s left a mess, fair dinkum.` |
| `cost_high` | `That's a lot of tokens today.` | `Haud on, that's a lot o' tokens!` | `Strewth, that's heaps of tokens!` |

#### Full `en-AU` pack (proposed, v2.33.1)

Skippy the kangaroo already speaks this voice (v2.33.1: Boxing, Bounce, the
beer / Tim Tams gift and smoko; see `customCharacters.ts`). The pack below
gives every pet the same voice. It's pitched at Skippy's level, light slang that
stays readable, and leaves mini-game rules and results plain. `__Name__` is the
pet's name. Keys follow the event codes in `humaniseEvent()` and the
attention-call notifications.

| Group | Key | en-AU |
|-------|-----|-------|
| Care | `fed_meal` | `__Name__ smashed a feed.` |
| Care | `fed_snack` | `__Name__ had a bikkie.` |
| Care | `hungry` | `__Name__'s starvin', mate. Chuck us a snag?` |
| Care | `happy` | `__Name__'s stoked!` |
| Care | `sad` | `__Name__'s a bit flat.` |
| Care | `sick` | `__Name__'s feelin' crook.` |
| Care | `medicine` | `__Name__ took its medicine. Back on deck soon.` |
| Care | `sleep` | `__Name__'s havin' a kip.` |
| Care | `wake` | `__Name__'s up and at 'em.` |
| Care | `poop` | `__Name__'s left a mess, fair dinkum.` |
| Care | `clean` | `All cleaned up. Too easy.` |
| Care | `praise` | `Good on ya!` |
| Care | `scold` | `__Name__ copped an earful.` |
| Care | `exhausted` | `__Name__'s absolutely knackered.` |
| Care | `died` | `Hooroo, __Name__. Catch ya later.` |
| Calls | `attention_call_hunger` | `__Name__ reckons it's time for a feed!` |
| Calls | `attention_call_unhappiness` | `__Name__'s feelin' a bit flat. Give 'em a hand?` |
| Calls | `attention_call_gift` | `__Name__ brought you a little something!` |
| Calls | `attention_call_play` | `__Name__'s keen as for a game!` |
| Calls | `attention_call_pat` | `__Name__ reckons it's time for a pat!` |
| Calls | `attention_call_break` | `Smoko time! You've been coding for 30 minutes.` |
| Calls | `attention_call_expired` (bubble) | `Yeah, nah… fair enough.` |
| Break | `break_started` | `__Name__'s on smoko (5 min).` |
| Break | `break_nap_no_wake` | `Oi! __Name__'s on smoko!` |
| Break | `break_nap_over` | `Smoko's over. Back to it, __Name__!` |
| Break | Sleep button | `Smoko 3m` |
| Cost | `cost_low` | `Barely touched the tokens today. Too easy.` |
| Cost | `cost_high` | `Strewth, that's heaps of tokens!` |
| Coding | `todo_complete` | `Ripper! One off the list.` |
| Coding | `session_diff` | `Crikey, that's a fair few changes.` |
| Coding | `commit` | `Committed. She'll be right.` |
| Mini-games | `minigame_*_win` | `__Name__ won! Good on ya.` |
| Mini-games | `minigame_*_lose` | `__Name__ copped it. Have another crack?` |
| Mini-games | Boxing (kangaroo) | Unchanged from Skippy: `Righto, gloves up!` / `You wouldn't, would ya?`; round results plain (`Your jab landed first.`) |

**Design notes:**

- The `stu` (Scottish) and `kangaroo` (Australian) custom characters already
  have voice overrides (`patBubbles`, `patToasts`, `gifts` / `giftMessage`,
  `patCall`, `breakNap`). A character's own lines win over the pack.
  Unlocking these characters could suggest the matching pack.
- One `en.json` should be the source for all hosts. A build step copies it into
  each plugin, as with the shared core in §3.

#### Novelty pack — `moo` (cow puns)

A joke pack where the pet talks in cow and dairy puns. It uses the same
string IDs as `en`, and any key it doesn't define falls back to `en`. Unlike
the regional packs, it mostly swaps in **new lines for coding-activity
triggers** that today have little or no speech, so it also needs a few new
string keys.

| Feature | Status | Notes |
|---------|--------|-------|
| `moo` pack file (`lang/moo.json`) | `[ ]` | Loaded like `en-SCO` / `en-AU`; missing keys fall back to `en` |
| New trigger keys: `coding_active`, `long_session`, `many_messages`, `ignored_call` | `[ ]` | Added to `en.json` too, so every pack can use them; see the table below |
| Several variants per key, picked at random | `[ ]` | e.g. `"coding_active": ["…", "…"]`; avoids repeating the same pun every time |
| Pair with a cow / ox sprite | `[ ]` | The ox is one of the species still waiting for real art (§2.2); picking `moo` could suggest it, as `stu` / `roo` suggest their packs |

**Phrases:**

| Key | Trigger | `moo` |
|-----|---------|-------|
| `coding_active` | Saves / edits (`applyCodeActivity`), throttled | `Mooooving the code, I see?` |
| `long_session` | Long unbroken coding session or high message count | `Boss making you work? How dairy.` |
| `many_messages` | Lots of AI messages today (Claude Code / OpenCode `messageCount`) | `You're really milking this, eh?` |
| `praise` | Praise button | `Good job, take the wee calf.` |
| `scold` | Scold button | `You and I will have beef soon.` |
| `ignored_call` | An attention call expires unanswered | `Udderly ignored. Again.` |
| `hungry` | Hunger attention call | `__Name__ could really go for some grass-fed code.` |
| `happy` | High happiness | `__Name__ is in a good mooood!` |
| `sick` | Becomes sick | `__Name__ is feeling a bit mooo-dy… and unwell.` |
| `sleep` | Falls asleep | `__Name__ is off to the moooon for a nap.` |
| `poop` | Poop appears | `__Name__ left a cow pat. Classic.` |
| `cost_high` | Daily cost over the warn threshold | `That token bill is no bull.` |
| `commit` | Commit activity | `Commit? That's legen-dairy.` / `Grazing the standards, one commit at a time.` |
| `laughed` | New laugh reaction, e.g. after winning a mini-game or being patted while happy | `Very bullish attitude.` / `Udderly ridiculous.` |
| `buttering_up` | After `played` / `fed_meal` / `fed_snack` | `Buttering me up, are you?` |
| `session_start` | Claude Code / OpenCode session start | `Grab the bull by the horns, pal.` |

**Design notes:**

- `moo` is a novelty pack, not a locale, so its ID should never look like a
  BCP-47 tag. That keeps it out of any future "match the OS language" logic.
- Throttle `coding_active` well above the existing code-activity throttle,
  so the pun lands occasionally rather than on every save.
- The Claude Code / OpenCode speech bubble already has a slot for
  message-count lines (`buildContextualSpeech`), so `many_messages` and
  `long_session` fit there without new UI.

---

### 2.4 Multiple Pets and Talking to Other People's Codotchis

Expands the FEATURES.md §14 "Multiple simultaneous pets" row and builds on
FEATURES_2.md §2.

#### Phase A — several pets per user

| Feature | Status | Notes |
|---------|--------|-------|
| `pets: PetState[]` + `activePetId` in saved state | `[ ]` | Needs a `schemaVersion` and a migration (FEATURES.md §11) |
| Pet switcher in sidebar (tabs or arrows) | `[ ]` | Inactive pets tick at the idle decay rate |
| Adopt / release a pet | `[ ]` | Maximum of 3 pets, to keep ticking cheap |
| Pets interact on the same canvas | `[ ]` | Idle wandering together; occasional play/emote reactions |
| Terminal plugins show the active pet | `[ ]` | `/codotchi switch <name>` |

#### Phase B — visit and talk to other people's pets

| Feature | Status | Notes |
|---------|--------|-------|
| Browse live pets | `[ ]` | Reads the leaderboard `live.json` snapshots already pushed hourly through the GitHub-issue + Actions pipeline; add `spriteType` / `stage` to the snapshot if they're missing |
| Visit a pet | `[ ]` | The visitor pet appears on your canvas for a short time |
| Send a preset emote / phrase | `[ ]` | Preset list only (wave, gift, play, "nice code!"), with no free text, so no moderation is needed |
| Message delivery | `[ ]` | v1: a `[Visit]` GitHub issue, turned into `visits.json` on the `leaderboard` branch and polled by the recipient. Later: a small relay service |
| `[S]` `codotchi.social.enabled` (default `false`) | `[ ]` | Opt-in; uses the existing leaderboard GitHub sign-in |
| Block / mute a user | `[ ]` | Stored locally |

**Phase C — Connection-era mechanics:** friendship meter, gift exchange,
matchmaker, marriage and offspring, and the generation counter.

**Done offline in v2.36.0** (branch `feat/v2.36.0-social-offline`): the
friend is a CPU pet, so Phase C shipped before Phase B. One friend slot per
pet; the same friend keeps visiting. Real-user visits (Phase B) can reuse the
same engine mechanics later.

| Feature | Status | Notes |
|---------|--------|-------|
| CPU friend visits | `[x]` | Child stage and up, awake, active ticks only: at least `VISIT_MIN_GAP_TICKS` (1200, ~1 h) apart, then 0.1%/tick; a visit lasts `VISIT_TICKS` (60, 3 min) and ends if the pet falls asleep. 30% bring the pet a gift (+10 happiness). Drawn beside the pet, sliding in from the far edge |
| Friendship meter | `[x]` | 0–100 on `PetState.friend`; six levels (Acquaintance 0, Buddy 15, Friend 35, Good Friend 55, Best Friend 75, Partner 90). +2 per visit, +10 Play together, +15 Give gift (once each per visit), +5 for a received gift; −1 per game-day boundary without a visit |
| Gift exchange | `[x]` | Pet → friend: **🎁 Give gift** (an item from the bag since v2.37.1; was 5 hunger). Friend → pet: event `friend_gift_received`, not an attention call (no new call type) |
| Marriage | `[x]` | At Partner level an adult / senior gets a `proposal` on the next visit; **💍 Accept** or **Not yet** (300-tick cooldown). Accepting sets `partner` (drawn beside the pet while awake); hearts float. No heir egg for now (see the next row) |
| Matchmaker | `[x]` | Unmarried senior, `MATCHMAKER_SENIOR_DAYS` (3) game-days after `seniorSinceDay`: a generated CPU match proposes |
| Heir egg & generation counter | `[~]` | **Disabled 2026-11-11, backlog until redesigned:** marriage no longer lays an egg (`acceptProposal` leaves `heirEgg` null). `hatchHeir` and the `heirEgg` / `generation` save fields stay in code for the redesign; the webview hides the heir option, the egg on the floor and the Dynasty achievement (`HEIRS_ENABLED = false` in `sidebar.js`). Original design: the egg waits on the floor; when the pet dies the hatch screen offers it (`new_game { heir: true }` → `hatchHeir`, generation + 1, the egg's sprite / type). Used up either way. "Gen N" in the info line from generation 2; Afterlife entries keep `generation` / `partnerName` |
| Achievements | `[x]` | First Friend, Best Buds, Tied the Knot on the Keeper path. Dynasty (2 heirs) is hidden until offspring returns |
| Terminal plugins | `[x]` | `/codotchi friend`, `playfriend`, `gift`, `accept`, `decline`; Claude Desktop `codotchi_friend` etc. |
| Setting | `[x]` | Dev-mode preview until release: `codotchi.devModeSocial` (VS Code) / **Friends, marriage & generations (preview)** (PyCharm Developer section), default off. Claude Desktop tools need `CODOTCHI_DEV_SOCIAL=1` |
| Public release | `[ ]` | Swap the dev flag for a public setting, restore the README / plugin.xml / user-guide entries |
| Generation on the leaderboard | `[ ]` | Needs a submission schema and validator change |
| Retire a living pet early to hatch the heir | `[ ]` | Not in v2.36.0 |

**Review of v2.36.0 (2026-11-11): a good start, but needs work.** The
mechanics work, but the visits feel thin. These follow-ups are for later
merges:

| Follow-up | Status | Notes |
|-----------|--------|-------|
| Play together is a real game | `[x]` | v2.37.1: **🤝 Play together** opens the minigame picker against the friend (Left/Right, Higher/Lower, Coin Flip and the species variants). Friendship +12 for a win, +10 a draw, +6 a loss; a loss gives half the happiness. The visit timer pauses for up to 20 ticks while the game runs. Terminal `playfriend` stays an instant play (counts as a draw) |
| Gifts are actual items | `[x]` | v2.37.1: 12 items (food / toy / decor) in a 12-slot bag. A friend's gift is a random item, drawn over its head and dropped. **🎁 Give gift** picks an owned item (friendship 12 / 15 / 20 by kind). Items are used from the items bar or `/codotchi use <item>`: food feeds, toys cheer up, decorations go on the floor (up to 3). Also found every 4 minigame wins and with each achievement. Not yet: passive decor bonuses, items outside the social preview |
| Different friends visit | `[x]` | v2.37.1: up to 3 friends (`friend` + `otherFriends`). A visit is from someone new 25% of the time while a slot is free, otherwise an old friend weighted by friendship. Friends not visiting lose 1 friendship per game day; at 0 friendship and 5 game days without a visit they drift away (never the partner) |
| Say goodbye | `[x]` | v2.37.1: **👋 Goodbye** (`sayGoodbyeToFriend`, `/codotchi goodbye`, `codotchi_goodbye`) ends the visit early; the visitor waves (hops) and slides back out. Any visit ending now slides out the same way |
| Offspring redesign | `[ ]` | The heir egg / generations mechanic, taken out of v2.36.0 for a redesign. Code and save fields are kept (see the Heir egg row above) |
| Visitor wanders on its own | `[x]` | v2.37.1: after sliding in, the visitor paces at its own speed with its own direction flips and pauses; every 12–25 s it walks over and the two pets stop and face each other for 2 s (`wanderGuest` in `sidebar.js`) |

**Suggested further interactions, based on Tamagotchi Connection:**

| Idea | Status | Notes |
|------|--------|-------|
| Visit the friend's home | `[ ]` | Your pet goes to the friend's house instead, with a different background. Mirrors the V3 / V4 "visit" vs "play" choice |
| Fighting or competing | `[ ]` | A friendly race or tug-of-war between the two pets. The loser can sulk (a small happiness hit). Connection pets could quarrel as well as play |
| Shared meal | `[ ]` | Feed both pets at once: + hunger for yours, + friendship. Can't be used while sick (consistent with BUG-S04) |
| Friend greeting reactions | `[ ]` | Mood-based arrival: bow, wave, heart, or a frown if friendship has decayed. Based on Connection's greeting animations |
| Friend's caretaker messages | `[ ]` | The visitor carries a short canned message ("Keep coding!") in a speech bubble (§7.3) |
| Friendship-level unlocks | `[ ]` | Higher levels unlock new joint actions (Buddy: play; Friend: gifts; Good Friend: sleepover). Makes the meter mean something before Partner |
| Sleepover | `[ ]` | At Good Friend and above, the friend can stay when your pet sleeps and leaves in the morning |
| Friend gets sick or sad | `[ ]` | Sometimes the friend arrives unhappy and your pet can cheer it up (pat or give a gift) for bonus friendship |
| Friend list / album | `[ ]` | A screen listing every friend met: species, highest level reached, last visit. Like Connection's friend list |
| Souvenir from a visit | `[ ]` | A rare keepsake item from a long friendship, shown in a collection; feeds into achievements (§2.10.1) |
| Rivalry / jealousy with a partner | `[ ]` | A married pet shows jealousy if a friend visits too often. Optional flavour |

---

### 2.5 New Sprites — Dinosaurs and Mythical Creatures

New species beyond the zodiac set. They depend on the bulk sprite pipeline
(§2.2): each species is a `sprites/<species>/` folder with five stage images
and a `sprite.json`.

| Feature | Status | Notes |
|---------|--------|-------|
| **Dinosaurs:** t-rex, triceratops, stegosaurus, brontosaurus, pterodactyl | `[ ]` | Egg stage could be a fossil egg; the t-rex is `upright` |
| **Mythical:** unicorn, phoenix, griffin, kraken, kitsune, yeti | `[ ]` | The phoenix could be reborn as an egg when it dies, instead of the game-over screen (ties in with the FEATURES.md generation counter) |
| **Regional mythical tie-ins:** Nessie (Scottish), bunyip (Australian) | `[ ]` | Suggest `en-SCO` / `en-AU` when hatched, as `stu` / `roo` do (§2.3) |
| **Crow / magpie — the shiny-thing thief** | `[ ]` | Every so often it swoops across the canvas and steals a floor item (a snack, the gift box, a poop, the coin from coin flip) or a small decorative "shiny". It drops each item in its **nest stash**, a small inset panel in the corner of the canvas that shows a `hoardCount`. Clicking the nest gives the items back. It can only steal from its own webview canvas, not the editor. Reuses the dragon flight path; emoji 🐦‍⬛ |
| Flying movement for winged species | `[ ]` | Pterodactyl, phoenix and griffin reuse the dragon flight path in `sidebar.js` instead of walking |
| Aquatic movement for the kraken / Nessie | `[ ]` | Bob along the bottom of the canvas; needs a new movement branch |
| How to get them | `[ ]` | Decide per species: in `ROTATION_ANIMALS`, passcode unlock, or a special evolution (e.g. `secret_best` care rolls a mythical adult) |
| Terminal heads and emoji | `[ ]` | `SPRITE_HEAD` in the `asciiArt.ts` copies and `emoji.mjs` (🦖 🦕 🦄 🐉 🦅 🐙 🦊) |
| Pet-type flavour | `[ ]` | Optional per-species modifiers, e.g. dinosaurs get hungry faster, and the phoenix recovers from sickness while sleeping more often |

**Design notes:**

- Add these only after §2.2 lands and BUG-S03's fallback is fixed. Otherwise
  every new species has the invisible-sprite problem.
- §2.2 estimates about 1 MB of source for every 8 species, and this adds 13
  more. That is another reason to generate `sprites.generated.js`.

---

> **Competitor research (2026-10-02).** §2.7–2.10 come from a survey of about
> 20 pet extensions on the VS Code Marketplace, Open VSX and GitHub.
>
> - **vscode-pets:** pets only, no coding reactions.
> - **Codachi:** typing XP and evolution.
> - **Coding Pet:** XP for saves and opening files.
> - **PetCode:** mood follows the error count; hides during debugging.
> - **VS Code Pet:** reacts to test and build results.
> - **Tamago Pet:** dungeon with a dragon boss, quests and achievements.
> - **DevGotchi:** a Bug Boss whose HP is the live error count, plus classes,
>   a shop, streaks, prestige and a "Wrapped" recap.
> - **Dev Legend:** RPG skills, and XP for fixed errors and commits.
> - **NoCodeQuest:** diagnostics become monsters; TODO comments become quests.
> - **Agent Quest:** XP from AI-agent sessions.
> - **Code Tamagotchi:** commits feed the pet; deleting lines gives XP.
> - **Coding Achievements:** achievements only, no pet.
>
> Ideas noted but not taken this round:
>
> - mood that follows the error count (§2.8 covers it lightly)
> - test and build pass/fail reactions (already in triage as "Test-pass reward")
> - XP for deleting lines when refactoring
> - Pomodoro focus sprints with an XP multiplier
> - prestige resets
> - shareable stats card and a yearly "Wrapped"
> - TODO/FIXME comments as quests
> - a burnout state

### 2.7 Debug-Session Reactions

PetCode hides during debugging and Coding Achievements counts debug sessions.
Today codotchi reacts only to saves and commits.

| Feature | Status | Notes |
|---------|--------|-------|
| Reaction when a debug session starts | `[ ]` | Detective-hat or magnifying-glass prop, plus a "Let's find it!" bubble. New event `debug_started` |
| Reaction when a breakpoint is hit | `[ ]` | "Found something?" bubble and a peek animation. Event `debug_paused`, throttled |
| Reaction when the session ends | `[ ]` | Relieved / celebrate reaction. Event `debug_ended` |
| XP for a debug session | `[ ]` | Only for sessions of at least 30 s (§2.10) |
| VS Code hooks | `[ ]` | `debug.onDidStartDebugSession`, `onDidTerminateDebugSession`, and a `DebugAdapterTracker` for `stopped` events |
| PyCharm hooks | `[ ]` | `XDebuggerManager.TOPIC` → `XDebuggerManagerListener`, and `XDebugSessionListener.sessionPaused` |
| Webview | `[ ]` | New `REACTION_DURATIONS` entries in `sidebar.js` and `humaniseEvent` text |
| Mirror to the TypeScript engines + Kotlin | `[ ]` | ide-parity. Terminal plugins have no debugger, so they only need the new events not to break |

**Design notes:**

- Throttle `debug_paused`, because stepping through code fires many stops.
- Count debug activity as non-idle, so the pet doesn't doze off mid-session.
- Don't draw the detective prop while the pet is sleeping. Defer it until the
  pet wakes.

---

### 2.8 Live Bug Boss

Based on DevGotchi's Bug Boss. NoCodeQuest also turns diagnostics into
monsters. The editor's own error count becomes a boss fight.

| Feature | Status | Notes |
|---------|--------|-------|
| Spawn on errors | `[ ]` | Spawns when the error-severity count reaches `codotchi.bugBoss.threshold` (default 3) |
| HP = live error count | `[ ]` | Each fixed error plays a hit animation; new errors heal the boss |
| Tiers by HP | `[ ]` | Syntax Wraith → NullPointer Demon → StackOverflow Behemoth; bigger sprite and angrier speech at each tier |
| Defeat | `[ ]` | When the count reaches 0: event `boss_defeated`, happiness boost, XP (§2.10), kill count +1 |
| Boss art + HP bar beside the pet | `[ ]` | New `bossArt.js`, pixel grids like `minigameArt.js`; shared with §2.9 |
| VS Code error source | `[ ]` | `languages.onDidChangeDiagnostics`, debounced, counting `DiagnosticSeverity.Error` |
| PyCharm error source | `[ ]` | Highlighting / problems API (`WolfTheProblemSolver` or a `DaemonCodeAnalyzer` listener). PyCharm only analyses open files, so both IDEs count open files only, for parity |
| `[S]` `codotchi.bugBoss.enabled` / `codotchi.bugBoss.threshold` | `[ ]` | VS Code `package.json` + PyCharm settings page |
| Merge Conflict Kraken (later) | `[ ]` | HP = number of files with unresolved conflicts |

**Design notes:**

- **Anti-farming.** Pay out only if the boss lived at least N seconds. Add a
  cooldown between spawns and cap the HP that counts towards the reward.
  Closing a file makes its errors disappear; that must not count as a kill.
- **Where the boss state lives.** Recommendation: keep the live boss on the
  host and out of the save file. Persist only kill counts and XP. A boss can
  then never be stale after a restart.
- The pet's mood can follow the boss tier (worried → scared). That covers
  the "mood follows the error count" idea from PetCode in a light form.

---

### 2.9 Boss Battle Mini-game

Inspired by Tamago Pet's dungeon boss. Unlike the Bug Boss, this is a game in
the mini-game picker and isn't tied to the code.

| Feature | Status | Notes |
|---------|--------|-------|
| Add to the mini-game picker | `[x]` | v2.30.0: "Boss Battle" button in `sidebar.html`, wired in `sidebar.js`; a dev-mode preview behind `codotchi.devModeBossBattle` (+ `devModeBossBattleAlways` for testing) |
| Turn-based fight | `[x]` | v2.30.0: a hidden-stance mind-game. Each round pet and boss secretly pick Attack / Guard / Patch (Attack > Patch > Guard > Attack), revealed together. Bosses follow learnable habit tables, change them when enraged below 40% HP and punish stance spamming; nothing is forecast. Combo, Patch fatigue and overtime from round 12 make every fight end. Rules in `bossArt.js`, seeded RNG for tests |
| Boss by level | `[x]` | Unlocked at pet levels 3 (Syntax Wraith), 5 (NullPointer Demon), 10 (StackOverflow Behemoth), then every 5; queued in `PetState.pendingBosses` (host-checked), a loss keeps the boss; the picker button is hidden until one is waiting; bosses gain HP and attack per pet level |
| Pet stats scale the fight | `[x]` | Level sets the base; health → HP, energy → Attack, discipline → Guard's reflect, happiness → Patch, each ×0.8–×1.2 |
| Rewards | `[x]` | `applyMinigameResult(…, "boss_battle", …)`: happiness +10 win / −5 lose on top of play(); a win awards `boss_battle` XP (40, capped 40/h and 80/day), counts as a mini-game win and unlocks Champion |
| Energy cost | `[x]` | Same `play()` check as the other mini-games; answers the `play` call |
| Art | `[~]` | Placeholder 16×16 pixel sprites, HP bars and hit flash in `bossArt.js`; imported art to follow, shared with §2.8 |
| Terminal variant | `[ ]` | Maybe later: `/codotchi battle` |

**Design notes:**

- Pet stats scale the fight: low energy means weaker attacks, and high
  discipline means a stronger Guard reflect.
- Keep a fight under a minute, like the other games.

---

### 2.10 XP, Levels and Achievements

Seen in Codachi, Coding Pet, DevGotchi, Dev Legend and Coding Achievements.
Codotchi has no progression layer apart from life stages.

| Feature | Status | Notes |
|---------|--------|-------|
| XP sources | `[~]` | v2.29.0: call answered 10 (100/day), mini-game win 10 (20/h, 50/day), code activity 2 (10/h, 40/day), commit 15 (30/h, 90/day), evolution 30 and achievement unlock 50 (uncapped). Feed / snack / play / pat / clean / medicine / sleep / scold / praise pay nothing unless they answer a call; every call type (break and misbehaviour included) pays the same. `debug` / `boss_kill` / `boss_battle` sources exist in `awardXp` for §2.7–2.9 but nothing calls them yet |
| Level curve + level badge | `[x]` | v2.29.0: `round(50 × level^1.5)` XP per level. Level line ("Trainer Lv · Pet Lv · 🏆 n/16 · 🔥 streak") and XP bar under the info line; `trainer_level_up` / `pet_level_up` events and a `level_up` hop reaction |
| Achievements (~15–20) | `[x]` | v2.29.0: 20 in `ACHIEVEMENTS`, split into 🧑‍💻 Coder and 🐾 Keeper tabs with shared trainer-level milestones and a progress bar each. Caretaker became **On Call** (answer 100 calls). Detective, First Blood, Exterminator and Champion are greyed out as "Coming soon" (`comingSoon`) until §2.7–2.9 ship |
| Daily challenges + streak | `[x]` | v2.29.0: per pet (`PetState.dailies`). 3 a day from `DAILY_CHALLENGES`: one Coder, one Keeper, one from a separate wildcard pool; picks seeded (FNV-1a) from the local date + pet name + `spawnedAt`, reset at local midnight. 25 XP each + 25 for all three, outside the caps, once a day. Streak = consecutive weekdays with all three done; weekends neither break nor extend it (assumption, to confirm); lost when the pet dies. Shown in a Today section in the achievements panel, the terminal status block and Claude Desktop |
| Unlock feedback | `[x]` | v2.29.0: IDE notification, speech bubble and log line for unlocks, level-ups and finished challenges; click the level line for the panel |
| Persistence + migration | `[x]` | v2.29.0: `schemaVersion: 1`. Trainer progress lives in `PetState.trainer` and carries into the next pet via `createPet(..., trainer)`; VS Code also keeps it under `codotchi.trainer` because New Game clears the state. Missing `dailies` / hourly buckets load as defaults |
| Kotlin mirror | `[x]` | v2.29.0: `engine/Progression.kt`; TS tests check the Kotlin and webview achievement tables, the Kotlin challenge table and a shared seeded-pick fixture |
| Terminal plugins | `[x]` | v2.29.0: `/codotchi status` shows levels, trainer XP, the latest 3 unlocks and today's challenges; Claude Desktop shows a level line, today's challenges and unlock messages |
| Beta toggle | `[x]` | v2.29.0: off by default everywhere (`codotchi.enableLevels`, PyCharm settings checkbox, `levelsEnabled` in the terminal plugins' `codotchi-config.json`, `CODOTCHI_LEVELS` for Claude Desktop). XP, counters and dailies keep being tracked while off |
| Level on the leaderboard (optional) | `[ ]` | Not in v2.29.0 |

**Design notes:**

- **Lifetime "trainer" progression.** XP, level and achievements belong to
  the player and survive pet death. Life stage and care stay per pet. Losing a
  pet then doesn't wipe progress, which fits the death → new egg loop.
- **Anti-farming.** Cap the XP per day or per save (as Dev Legend does) so
  repeated saves can't be farmed.
- Build this first: §2.7–2.9 all pay out XP.

### 2.10.1 Achievement extension

Docs only for now: follow-ups to §2.10, not scheduled.

| Achievement | Path | Unlock | Notes |
|-------------|------|--------|-------|
| Pair Programmer | Coder | Get code-activity rewards from both AI-written and hand-written code | Needs a `source: "ai" \| "manual"` flag on code activity (the AI plugins report "ai", IDE saves "manual") and per-source counters |
| Frugal | Coder | Finish a day under your token-cost budget | Builds on the token-cost view; needs a daily cost snapshot |
| Streak 7 | Trainer | Reach a 7-day daily-challenge streak | Reads `dailies.streak`; the streak is per pet, the achievement is per trainer |
| Streak 30 | Trainer | Reach a 30-day daily-challenge streak | As above |
| Dedicated | Trainer | Finish all three daily challenges on 50 days | New lifetime counter bumped on `daily_challenges_all_done` |
| Quick Response | Keeper | Answer a call within 30 seconds of it appearing | Needs the call's start time (or `attentionCallActiveTicks`) at answer time |
| Spotless | Keeper | Keep zero poops on the floor for a whole day | Needs a per-day "poop seen" flag |
| Clean Record | Keeper | Raise a pet to adult with no care mistakes | Reads `lifetimeCareMistakes` on evolution |
| Arcade | Keeper | Win every mini-game at least once | Needs per-game win counters (`minigameWins_<game>`) |
