# Changelog

## [3.0.0] - Unreleased

Codotchi 3.0.0: the public launch. Includes every 2.45.x change below.

- Attention calls read more naturally and no longer tell you which button to press.
- Terminal plugins: the pet sits in a row above the prompt instead of printing into the chat.

## [2.45.3] - Unreleased

- Tidier settings: the common ones stay at the top, and less common ones (AI mode, idle detection, levels, status bar and more) are under **Advanced**.
- Removed the **Background style** (legacy look) and **Background animations** settings. **Reduced motion** still makes the background still.
- PyCharm: removed the **Text colour** setting.
- VS Code: removed the leaderboard notice setting; the notice still only shows once.

## [2.45.2] - Unreleased

- The **Play** dropdown closes on its own when your pet is too tired (or sick) to play.
- **Pat** and **Today's Token Cost** wait 2 seconds before they can be used again, so they can't be spammed.

## [2.45.1] - Unreleased

- PyCharm: updating Codotchi still needs a restart. It's listed under Known issues in the PyCharm README.
- The **Play** dropdown stays open after a game, so you can pick another one straight away.
- **Pat** and **Today's Token Cost** in the Play dropdown no longer close it.
- **Shop & Items** no longer has an arrow.

## [2.45.0] - Unreleased

- **Hatch!** now asks before replacing a pet that's still alive, and so does the **Codotchi: New Game** command.
- When your pet brings you a gift, it sometimes finds a toy (1 in 20) or, rarely, a decoration (1 in 100) and puts it in your bag.
- The terminal plugins (OpenCode, Claude Code, Claude Desktop) now credit the ASCII artists whose work draws the pets.
- PyCharm: the Codotchi settings page no longer freezes while it checks your GitHub sign-in.
- PyCharm: Codotchi now cleans up its background tasks when unloaded. Updating still needs a restart (see Known issues in the PyCharm README).

## [2.44.2] - Unreleased

- Decorations on the stage now show all the time, not only while a snack is out.
- **Play** is now the long button and opens a dropdown of games, like Feed, Care and Discipline. Sleep moved to Play's old spot, and the dropdown arrows are gone.
- The shop's care tab is now **Vitamins**, and medicine is no longer sold.
- Your Scoop Coin total shows only in the shop, not next to your trainer level.
- **Shop & Items** has a bag icon after its name.
- Levels, achievements and daily challenges are now on by default. Turn them off in the settings if you prefer.

## [2.44.1] - 2026-12-22

- Tidier actions: **Feed** opens Meal and Snack, **Care** opens Clean and Medicine, and **Discipline** opens Praise and Scold. The shop and your items now live in a collapsible **Shop & Items** section below the actions.
- Toys and decorations go on the stage: click one under **Items** to put it out or away. Your pet plays with the toys now and then. They wear out over time and break; a broken one stays in your items until you replace it in the shop. Decorations already on the floor move to the stage.
- Scoop Coins are now earned differently: harder mini-games pay more, Pat and the tired (Sleep) call no longer pay, and levelling up your trainer pays a bonus.
- New **Southern hemisphere** setting: the background seasons flip, so December is summer, with a summer Christmas tree. A kangaroo always uses southern seasons.

## [2.44.0] - 2026-12-22

- Earn Scoop Coins and spend them in the Codotchi Shop on food, care items, toys and decorations.
- Use inventory items and place decorations without enabling the Friends preview.
- Buy and wear five hats: baseball cap, beanie, bow, party hat and crown.

## [2.43.1] - 2026-12-17

- New **Live leaderboard updates** setting: choose how often a subscribed pet's
  progress is sent to the leaderboard: every 10, 30 (default) or 60 minutes.
  It was every 15 minutes before.

## [2.43.0] - Unreleased

- Every pet reacts to being cleaned up after and scolded in its own way: a
  broom sweeps the mess away before your pet's happy reaction, and a scolding
  ends in a sulk.
- Classic kicks a ball after a game.
- Eggs can't be fed, and their needs stay full until they hatch.
- You name your pet once the egg hatches and you can see what it is, instead
  of before hatching.

## [2.40.2] - Unreleased

- New mascot, Scout, and a simpler README: pet types and mini-games first,
  fewer features, plain action descriptions, and Levels & Achievements as a
  short beta note under More.
- The sidebar leaderboard rank now counts every live pet, including pets that
  share an installation ID.
- A pet revived by Claude Desktop's dev mode can no longer be submitted to the
  leaderboard.

## [2.40.0] - Unreleased

- New pets hatch Deathless by default. Opt into Leaderboard mode at hatch or
  preselect it in Codotchi settings. Existing pets keep their mode.
- Removed the Deathless banner. Switching a current pet to Deathless now
  requests removal of that run from the public leaderboard.
- Added a quick start and a dedicated Deathless mode section, shortened the
  public documentation, and refreshed the header sprites.
- Removed the dev-mode Boss Battle preview from the public README.

## [2.39.2] - Unreleased

- Stu gains 10 hunger per meal and 2 per snack. Normal food hunger, all weight
  gains and food allowances stay unchanged.
- Every successful Praise resets consecutive snacks, even without an attention
  call or break nap. It does not refill food or cure existing sickness.
- Deep idle protects hunger, happiness and energy even for healthy pets.
  Already-low stats stop decaying without being automatically restored.
  Regular idle and offline decay are unchanged.

## [2.39.1] - Unreleased

- Meals add 5 weight and snacks add 3; every mini-game costs 5 weight and
  25 energy. A full normal allowance is 3 meals and 7 snacks.
- Stu keeps 5/8 weight loss for standard/vigorous games, gains 4 weight per
  meal and 2 per snack, and has allowances of 10 meals and 15 snacks.
- Both allowances refill only when normal sleep finishes at 100 energy.
  Starting sleep, waking early, break naps and refreshing/restarting do not
  refill them. Elapsed normal sleep can finish while the application is closed.
- Enforce at most three snacks on the floor, including for Stu.

## [2.39.0] - Unreleased

- Add a tiny, step-synchronised contact dip to the body, with leg compensation
  that keeps supporting paws grounded. Ease ordinary floor wandering starts,
  braking and turns; keep safety/scripted stops immediate. No head/tail wobble.
- Reduce exaggerated paw travel/lift and move front/hind legs together in
  alternating diagonal pairs at both speeds. Two visible legs move together.
  Map visible legs per species/stage, including raised paws, rather than guessing
  from the bottom image row. No hidden limbs or source-sprite edits.
- Dogs, cats and sheep walk with small forward/backward paw movement and
  coordinated diagonal pairs. The gait follows distance travelled
  and keeps leg roots anchored, without changing the base sprite images.
- The shared CLI renderer uses the selected sourced rotation-pet silhouettes.
  Classic and people art stay unchanged. Software-redistribution permissions for
  the sourced art must be resolved before publishing the CLI/Desktop packages.

## [2.38.4] - 2026-11-20

- **Stugotchi and Timagotchi had a rework.**

## [2.38.3] - 2026-11-20

- **Stugotchi had a rework.**

- **Sleep only when tired.** Manual sleep is available below 40 energy. The button stays clickable at 40 or above and shows "Name is not tired enough to sleep yet" instead of greying out. Waking and automatic break naps are unchanged.

## [2.38.2] - 2026-11-19

- Attention-based calls now always allow 10 active minutes to answer; need-based calls still allow 1 active minute. Removed the response-time setting.
- Old-age deaths now show `Care score: N`, with no tier or explanation. Deathless pets retain normal senior old-age chances.

## [2.38.0] - 2026-11-13

### Added

- **Stugotchi had a rework.**

### Fixed

- **Your pet's save can't go backwards any more.** If two copies of the IDE are open (for example two PyCharm installs), the one with an older copy of your pet can no longer overwrite the newer save. It picks up the newer pet instead.
- **Saves survive a crash or forced restart.** The save file is written to a temporary file and swapped in, so a crash mid-save can't leave it broken. The last 3 saves are kept as backups (`state.json.bak1`-`bak3`, refreshed at most every 10 minutes) and used if the save file is ever missing or damaged.

## [2.37.0] - 2026-11-12

### Added

- **Pets age a little every day.** The first time Codotchi runs on a new day, your pet gains a day of age, rounded down to a whole day (8.5 days becomes 9). This happens even if the pet was idle, asleep or the IDE was closed. It only counts once, however many days you were away. The pet then says "*Name* aged a day whilst you were gone".
- **New dog art for the teen, adult and senior stages.** The teen is a borzoi, the adult a kelpie and the senior a German shepherd. They are drawn with up to 24 colours instead of 3, so their fur keeps its shading. Every stage faces the right way.

## [2.35.2] - 2026-11-09

### Fixed

- **A deathless pet stays deathless for life.** The health floor now follows the pet, not just the setting. A pet that has ever been deathless can no longer die from sickness or neglect after the setting is turned off. Only a senior can still pass away, randomly, of old age.

## [2.35.1] - 2026-11-09

### Changed

- **The Afterlife keeps every pet you cremate.** The death screen now has a single **⚱ Cremate** button (Bury is gone). Each cremated pet is listed in your Afterlife with its name, age and how long it lived in real time. A pet you don't cremate is cremated when you hatch the next one. Click **Edit** in the Afterlife to remove a pet, or **Clear Afterlife** to empty it.

### Fixed

- **No more line under the adult and senior cat.** A well-fed pet's sagging belly no longer draws a pale line across the gap between the cat's legs.

## [2.35.0] - 2026-11-06

### Added

- **Deathless mode.** Tick **♾ Deathless** when you hatch a new pet, or turn on **Deathless** at the top of the settings. Your pet's health never drops below 1, so it can't die from neglect or sickness. It still gets sick and can still pass away of old age. A pet that has ever been deathless can't go on the leaderboard and doesn't count towards your high score, even if you turn deathless off later.
- **The Afterlife.** When a pet dies you can **Bury** it in your Afterlife or **Cremate** it. Buried pets are listed with their age, stage and cause of death; cremated pets add to an urn count. A pet you don't choose for is cremated when you hatch the next one. Open it with **View Afterlife** on the Menu screen, and give it your own name with the **Afterlife name** setting. It's kept locally in each IDE.

## [2.34.4] - 2026-11-06

### Fixed

- **The speech bubble no longer covers the cat on its cat tree.** When there's no room above the pet's head, such as a cat up on the perch in a short panel, the bubble now sits beside the pet with its tail pointing at it, instead of on top of it.

## [2.34.3] - 2026-11-04

### Added

- **Your pet in an editor tab.** Run **Codotchi: Open Pet in Editor Tab** (or click ↗ on the pet panel) to open your pet in a tab beside your code. Drag it into its own editor group to keep it on screen. The tab and the sidebar stay in sync, and the tab comes back after a reload. This is the best home for your pet in Cursor, which keeps its right-hand sidebar for its own agent.

## [2.34.2] - 2026-11-02

### Changed

- **The catnap is on the cat tree.** A cat's break message and speech bubble now say it has curled up on the cat tree, where it actually naps, instead of in a sunbeam.

## [2.34.1] - 2026-11-02

### Changed

- **Cats take their break on the cat tree.** When a cat of any age goes on its 5-minute break nap, it walks over to its cat tree, climbs up and naps on the perch, then hops down when the break is over. Opened during the break, it's already up there. Without a cat tree (the legacy background) it naps on the floor as before. Normal sleep stays on the floor.
- **The senior cat lounges.** It spends most of its time lying down, getting up now and then for a short stroll. It eases down and back up instead of switching pose in a single frame. Being fed, patted, praised or played with no longer flops it over: it stays in whatever pose it was in. In Laser Pointer it stands watching the dot, jumps for it, and lies down as it lands. A senior cat also climbs the cat tree more often and naps up there for a while.
- **A cat moves on instead of dying.** When a cat runs out of health or reaches the end of its life, it has gone back to its original owners or gone off hunting. It trots off the stage instead of floating up under a halo, and the game over screen says it has moved on.

### Fixed

- **No more teleporting on Sleep.** A pet that falls asleep while it's up off the floor (on the cat tree, climbing or mid-hop) now settles down to the ground instead of jumping there.
- **The lying senior cat no longer floats.** Its body lies on the ground, with its front legs and tail running down through the stage. On the cat tree it lies on the perch, with its legs and tail hanging over the edge.
- **Tim, Stu, the cat and the dog are smaller.** They were too big for the stage. Each is now one size smaller at every pet size setting: Large is the old Medium, Medium is the old Small, and Small is smaller again. The cat and dog are also laid out at the size they are drawn, so their floor and reaction positions line up.

## [2.34.0] - 2026-11-02

### Added

- **The senior cat lies down.** A senior cat lies down whenever it rests: standing still, asleep, or up on the cat tree, which seniors can now climb too. It gets up and walks like the adult.

### Changed

- **New cat art.** The cat has new art for every stage, all facing the same way and centred on the stage. The terminal pets' ASCII art is centred too.

### Fixed

- **OpenCode announces an IDE pet's evolution once.** OpenCode used to repeat the "I evolved" toast for a VS Code or PyCharm pet on every reload. It now only announces it once the IDE has saved the new stage.

## [2.33.7] - 2026-11-02

### Changed

- **Autumn weather is calmer.** Thunderstorms and the V of geese now turn up half as often, and morning fog less than a third as often.

### Fixed

- **A sick pet can't go on a break.** Praise is greyed out while the pet is sick, like Feed, Snack and Play, so a "take a break" call can't send a sick pet off on its 5-minute nap instead of getting medicine.

## [2.33.6] - 2026-11-02

### Fixed

- **The dog walks properly.** A happy dog, for example after a pat, used to rock back and forth while walking instead of stepping. It now only wags its tail while standing still. The teen dog's four legs also step in diagonal pairs like the other dogs.

## [2.33.5] - 2026-10-30

### Added

- **The cat plays Laser Pointer.** Every cat plays **Laser Pointer** instead of Left / Right: a big, pulsing red laser dot (with a faint beam from the top of the stage) darts back and forth and you press **Pounce!** when it's right under the cat. Three tries, first to two catches wins, and the dot gets quicker each try. Rewards are the same as Left / Right.
- **The cat brings you presents.** When the cat has a gift for you it trots off the stage, comes back with a mouse or a bird in its mouth and drops it at your feet. Sometimes it's smug about it ("You're welcome."), sometimes proud ("I am a mighty hunter."), and praising it gets a reply.
- **The cat has a cat tree.** With the scenic background, the cat's edge tree is replaced by a cat tree. An energetic cat climbs it now and then, sits on the top perch for a while and hops back down.
- **Cat voice.** The cat demands chin scratches, says "Hmph. Fine." when ignored, craves tuna or a saucer of milk, and takes a catnap in a sunbeam for its break.

## [2.33.4] - 2026-10-30

### Fixed

- **PyCharm notifications hide after 10 seconds.** Attention calls, achievements, rescue and critical-stat popups used to stay on screen until you closed them. They now hide after 10 seconds, like in VS Code, and stay in the Notifications sidebar until the call is answered or expires.

## [2.33.3] - 2026-10-29

### Added

- **Autumn weather.** Now and then a thunderstorm rolls in: the sky darkens, heavy rain blows sideways, leaves whip off the trees and lightning flashes across the scene. Some dawns and mornings bring drifting fog, and on a rare day a V of geese flies south.

## [2.33.2] - 2026-10-29

### Changed

- **Skippy actually goes on smoko.** On its 5-minute break the kangaroo hops off the stage instead of lying down for a nap, and hops back in when the break's over. Its speech bubble stays behind: "Gone for smoko 🚬" or "Off to Bunnings for a snag 🌭".

## [2.33.1] - 2026-10-29

### Added

- **Skippy the kangaroo boxes.** Every kangaroo plays **Boxing** instead of Left / Right: another kangaroo hops onto the stage and the two square up. Each round pick **Jab** (lands half the time) or **Dodge** (wins if the other roo jabs). First to two rounds wins the bout. Rewards are the same as Left / Right.
- **Bounce is a real bounce.** Patting the kangaroo no longer shows the patting hand and hearts: it does three big hops and kicks up dust on each landing.
- **Skippy talks Aussie.** New Bounce lines ("Good on ya, mate!", "She'll be right."), a gift that's either a beer or some Tim Tams (praise the Tim Tams and it tells you they're better than Penguins), "Skippy's keen as for a bounce!" calls, and its 5-minute break is smoko: off to get a Bunnings snag.

### Changed

- **Attention-call notifications hide after 10 seconds** instead of staying on screen until you answer. The call is still active: answer it from the sidebar or status bar.

## [2.32.2] - 2026-10-29

### Changed

- **No more leaderboard emails.** Codotchi updates the leaderboard by opening GitHub issues from your account, and GitHub emailed you every time one was closed (every live push). The leaderboard now deletes each issue after processing it instead of closing it, so there is nothing to email about.
- **Attention-call notifications close themselves** once you answer the call, it expires or another call replaces it. They now appear as progress notifications (the only kind VS Code can close from code), so they no longer have an "Open Codotchi" button.

## [2.32.1] - 2026-10-26

### Changed

- **Fetch and Tug-of-War play out on the pet's stage** with your actual dog:
  - **Fetch**: throw the ball Left or Right and it flies off that side of the stage. The dog picks a side and runs off after it. Right side, and it trots back with the ball; wrong side, and it comes back empty-handed. One throw decides the game, and the dog trots instead of dashing.
  - **Tug-of-War**: the dog holds a rope that runs to your side of the stage. Each round it either pulls or rests. **Hold** when it pulls and **Pull** when it rests to drag it towards you. The game is scored for the dog: when it wins, your pet gets the winner's happiness.

- The dog's gift on the floor is now a tennis ball instead of a gift box.
- The dog's bone-chewing break adds 5 weight, and the log no longer says it "fell asleep" on its break.

### Fixed

- An old attention-call message could pop up in the pet's speech bubble partway through Fetch. Queued call bubbles are now dropped once the call is answered or has expired, and when a dog game starts.

## [2.32.0] - 2026-10-26

### Added

- **Dog actions** - every dog now has its own games and habits:
  - **Fetch** replaces Coin Flip: throw the ball Short or Long and guess which bush the dog is waiting behind. Three throws, win with two catches. On a miss it runs over and fetches the ball anyway.
  - **Tug-of-War** replaces Left / Right: Pull when it eases off, ease off when it pulls. Three rounds, win two. Higher or Lower stays the same.
  - Snacks are biscuit bones and meals are a meaty bone.
  - The dog's gift is a ball: "brought you a ball and wants to play fetch! 🎾". Accepting it (Praise) starts a game of Fetch.
  - New pat bubbles ("*tail wags intensify*", "Much code. Very wow.", "Who's a good boy?") and a "*sad whimper*… fine." when a call goes unanswered.
  - A happy dog wags its tail, and an energetic one sometimes chases it.
  - The 5-minute break is a bone chew instead of a nap: the dog stays awake gnawing a big bone that gets smaller as the break runs down. Same timer and rules as the nap.

## [2.30.1] - 2026-10-21

### Changed

- **Lighter on your laptop** - the pet animation now runs at 30 fps (60 fps for a few seconds whenever you interact or the pet reacts) and stops completely while the Codotchi panel is hidden, on the menu screens or after the pet dies. Previously it redrew at your screen's refresh rate all the time.
- **OpenCode** - idle windows write the companion pet's save file every 30 s instead of every 3 s, and only refresh the sidebar when something on it changes.

## [2.29.0] — 2026-10-14

### Added

- **Levels are in beta and off by default** - turn them on with `codotchi.enableLevels` (PyCharm: Settings → Tools → Codotchi; OpenCode / Claude Code: `"levelsEnabled": true` in `codotchi-config.json`; Claude Desktop: `CODOTCHI_LEVELS=true`). Progress is tracked while they're off.
- **XP, levels and achievements** - coding, committing, answering your pet's calls and winning mini-games earn XP. Care buttons only earn XP when they answer a call. You have a **trainer level** that you keep when a pet dies, and each pet has its own **pet level**. Both show under the pet with an XP bar. Code activity, commits, calls and mini-game wins are capped per hour and per day, so XP can't be farmed.
- **Achievement paths** - click the level line to see achievements split into 🧑‍💻 Coder and 🐾 Keeper tabs (trainer-level milestones in both), each with a progress bar and a "How:" hint. Detective, First Blood, Exterminator and Champion are shown as *Coming soon*. Caretaker is now **On Call** (answer 100 calls).
- **Daily challenges** - three a day per pet (one Coder, one Keeper, one wildcard), reset at local midnight. 25 XP each plus 25 for all three. Finishing all three on consecutive weekdays builds a 🔥 streak; weekends don't break it, and it's lost when the pet dies.
- Unlocks, level-ups and finished challenges get a notification, a speech bubble and (for level-ups) a little hop.

### Fixed

- **OpenCode spend was under-reported for GitHub Copilot Claude models** - OpenCode prices Copilot cache writes at $0, so a heavy day could show ~$34 instead of ~$80. The OpenCode plugin now works out each reply's cost from its tokens at [GitHub's published Copilot rates](https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing). Rates can be overridden with `"pricing"` in `codotchi-config.json`.

## [2.28.0] — 2026-10-13

- Removed the sponsor section from the extension page.

## [2.27.4] — 2026-10-09

### Fixed

- **Break reminder** — the 30-minute timer no longer restarts when you go idle or ignore the reminder. It only restarts once you actually take the break (praise the call). An ignored reminder comes back every few minutes.

## [2.27.3] — 2026-10-07

### Fixed

- **Leaderboard death time** — a pet's death time is now saved when it dies. Reopening the IDE no longer re-submits a dead pet with a later death time, which made it look like it had lived for weeks.

## [2.27.2] — 2026-10-07

### Changed

- **Tim and Stu** — toasts, gift messages, the info line under the pet and the status bar tooltip now call them Timagotchi and Stugotchi.

### Fixed

- **Push live progress** — pets hatched before 2.27 can push live progress and go on the leaderboard again. When a pet can't be submitted, the button now says why instead of doing nothing.
- **Notifications** — a pet's call (a craving, a pat, a poop) no longer pops up two or three times when you toggle or push live progress.

## [2.27.1] — 2026-10-07

### Changed

- **Tim and Stu** — Tim now asks to go for a run instead of a pat, and actually jogs a lap of the stage. Stu asks to collect stickers and opens a sticker binder or a fresh pack. When they crave a snack they say what they want: a tea for Tim, a pint or some salmon for Stu. Stu also plays a round of Blackjack instead of Coin Flip.
- **Break reminder** — the reminder now just says it's time for a break.

### Fixed

- **Tim and Stu off-centre** — both were drawn left of centre and jumped sideways every time they turned around.
- **Stu's snacks** — with three snacks already on the floor, a fourth was silently lost instead of being thrown away with a message in the log.

## [2.27.0] — 2026-10-07

### Changed

- **Fair leaderboard** — only scores sent by the Codotchi plugin are accepted now; hand-written GitHub issues are turned away. A pet whose save file was edited outside Codotchi can't be submitted or pushed live. The sidebar greys out the buttons and says why. Pets hatched before this version can't be submitted either, but your next one can. Older scores stay on the board marked *legacy*.

## [2.26.3] — 2026-10-05

### Fixed

- **Leaderboard rank** — the Claude Code status line, PyCharm and OpenCode now show the same rank and pet count as the leaderboard page. They were counting live pets that hadn't pushed for up to 30 days (the page hides them after 48 hours), guessing how much older those pets had grown, and sometimes counting your own pet twice. VS Code already matched the page; it now also recognises your own pet when another IDE pushed it.

## [2.26.2] — 2026-10-05

### Fixed

- **Status bar ⚠** — the warning now clears when you answer the call. In AI mode, two open windows (for example VS Code and VSCodium) each kept their own copy of the pet, and the copy that hadn't been answered came back. Now only one window keeps the pet going and the others follow it. Whichever window you use takes over.

## [2.26.1] — 2026-10-02

### Fixed

- **Sunrise** — the scenic sunrise now lasts the whole dawn stage: the sky turns orange by 7:30, stays that way until 9:00, then turns golden and finishes at 10:00, just like the legacy background.

## [2.26.0] — 2026-10-02

### Changed

- **Sickness** — a sick pet won't eat, snack or play: Feed, Snack and Play are greyed out until it's cured, and the Medicine button counts the doses left.
- **Break naps** — the nap now lasts 5 minutes and can't be cut short; the Sleep button shows the minutes left. Energy recharges during the nap while every other stat stays frozen, and your pet keeps aging.

### Added

- **Status bar ⚠** — a ⚠ appears next to your pet in the status bar while it has an attention call, and the tooltip says what it wants. `codotchi.statusBarEnabled` hides the status bar item.

## [2.25.5] — 2026-10-02

### Changed

- **Sunrise** — mornings now start with a warm sunrise that mirrors the sunset, and the scenic sky follows the same times of day as the legacy background: dawn 7–10, morning 10–13, afternoon 13–16, sunset 16–19, dusk 19–22 and night from 22. The sun rises at 7 and sets at 7 pm.
- **Snacks and poos** — bigger and outlined, so they stand out on every background.
- **Autumn** — a single pumpkin, off to the side, so the middle of the stage stays clear.

## [2.25.4] — 2026-10-01

### Changed

- **Break naps** — when you praise your pet to answer a break reminder, it naps for 3 minutes. During the nap its stats are frozen (no hunger, happiness or energy changes) but it keeps aging, and it wakes up on its own when the time is up. Waking it yourself ends the nap early.
- **Meals** — a meal now fills 15 hunger instead of 20.
- **Legacy background** — `codotchi.backgroundStyle`: set it to Legacy to bring back the original look from before 2.25 (a flat time-of-day tint, a ground strip and a few seasonal props). Scenic stays the default, and both follow your Background season choice.
- **Settings** — the main settings are now under **Codotchi › General**.
- **Preview screenshot** — the README and marketplace listing now show a cat Codotchi in the winter scene.

## [2.25.1] — 2026-10-01

### Added

- **Seasonal scenes** — the background is redrawn as pixel art with trees and props for each season: blossom trees, tulips and daisies in spring; leafy trees, sunflowers, a picnic blanket and a beach ball in summer; orange and half-bare trees, falling leaves, pumpkins and toadstools in autumn; and a snowman, a snowy pine with fairy lights and icicles in winter.
- **Weather and visitors** — now and then a spring shower passes (followed by a rainbow), snow falls in winter, and birds, butterflies, bees or fireflies drift by.
- **Background opacity** — `codotchi.backgroundOpacity`: Subtle, Medium (default, lightly softened) or Vivid, so your pet stands out against the scene. Vivid is full strength.
- **Background animations** — `codotchi.backgroundAnimations`: turn off the moving clouds, lights, weather and critters for a still scene (reduced motion does this too).

### Changed

- **Brighter mornings** — mornings are a soft pastel sky instead of a dusky blue, and the sky now blends smoothly through the day, with a gentle gradient so your pet stays easy to see. From 4 pm the sky warms into golden hour and sunset. The sun climbs and sets in an arc, and stars twinkle at night.

## [2.24.3] — 2026-10-01

### Fixed

- **Patting hand** — the hand that pats your pet is half the size, so it no longer towers over small pets.
- **Room above the head** — every pet now has a little space between its head and the sleep / sick indicator and speech bubble above it.
- **AI usage device** — the phone, tablet or laptop sits a little further from your pet so it no longer overlaps it.

### Changed

- **Meals** — your pet takes twice as long to eat a meal, staying at its bowl for a second bite.
- **Fewer attention calls** — the random calls (cleaning, misbehaviour, gifts, play, pats and cravings) come about half as often at every Attention Call Rate setting. Calls for real needs like hunger or sickness are unchanged.

## [2.24.2] — 2026-10-01

### Added

- **Break reminders** — after 30 minutes of coding, your pet reminds you to take a break. Praise it to answer: it's happier for it and naps while you rest. Skipping it does no harm, and stepping away from the IDE counts as a break.

### Fixed

- **Classic pet** — now centred where it stands, with no empty space above it. It walks right up to both walls, and its speech bubble, z's and hearts sit right above its head.
- **Speech bubble** — while your pet sleeps or is being patted, the bubble sits above the floating z's and hearts so you can see both.

## [2.24.1] — 2026-10-01

### Changed

- **Lighter download** — the pet art is stored more compactly, so the extension is smaller and the roo is quicker to draw. The roo is drawn from a smaller grid, so its outline may look very slightly different.

## [2.24.0] — 2026-10-01

### Added

- **Pat animations** — patting your pet now shows a hand patting its head and floating hearts, and every pet reacts its own way: the dog wags and hops, the cat arches and purrs, the sheep puffs up its fleece, the snake coils and sways, the kangaroos hop, the dragon loops with puffs of smoke, Tim and Stu lean in and blush, and the classic pet squishes.
- **AI usage on a device** — when you ask for Today's Token Cost, your pet pulls out a phone, tablet or laptop (depending on the pet) with a little live chart. It fades away together with the speech bubble.

### Changed

- **Play menu** — the "Play or Pat" heading at the top of the menu is gone.

## [2.23.0] — 2026-10-01

### Added

- **Desktop alerts** — when hunger, happiness or energy hits 0, or health drops below 25, you get a desktop notification, even with the IDE minimised. It repeats every 15 minutes while the stat stays low. Turn it off with `codotchi.osNotifications`.

### Changed

- **Tidier settings** — settings are grouped: general options first, then AI mode, display (stage height, token cost sources, background, font size), idle timers and the leaderboard.

### Fixed

- **Sleeping pet** — the blanket and pillow that showed as a blue and a white box are gone; a sleeping pet just dozes.
- **Eating** — your pet now stops to eat its meal, so the bowl stays put instead of sliding along with it. Snacks no longer show a plate.
- **PyCharm desktop alerts** — now show as a real Windows / macOS / Linux notification, not only inside the IDE. The notification button now reads "Open Codotchi".

## [2.22.2] — 2026-10-01

### Changed

- **Pixel-art mini-games** — Left / Right now has wooden doors that swing open to show your pet, Higher or Lower shows its number on a scoreboard card, and Coin Flip tosses a spinning coin. Everything matches the pet's pixel style.

### Fixed

- **Snack messages** — "You satisfied … craving" and the pet's thank-you bubble now appear once the pet has eaten the snack, not when you drop it.
- **Left / Right doors** — the door outlines and the face behind the door now show in the right colours.
- **Stepping away** — a pet that is starving, miserable or exhausted now holds steady while you're away, instead of sliding further and losing health the moment you come back.

## [2.22.1] — 2026-10-01

### Added

- **Moods you can see** — a happy pet sparkles and bounces, a sad pet droops and sheds a tear, a sleeping pet tucks in under a blanket with drifting z's, and an eating pet chomps from a bowl (or a snack plate) with crumbs flying. The pet artwork itself is unchanged.

### Changed

- **Stage heights** — the stage height options are now Compact 150 px, Normal 180 px (the default), Tall 210 px and Extra tall 240 px. Your chosen option keeps its name.

## [2.22.0] — 2026-09-30

### Added

- **Hatching egg** — as it gets close to hatching, the egg rocks harder, cracks, and then bursts open to reveal your baby pet.
- **Farewell animation** — when a pet dies it floats gently upwards under a halo before the game-over screen appears.
- **Claude Code status line** — when your pet needs something (food, medicine, a pat, a game…), the Claude Code status line now shows it with a ⚠ and the command that answers it.

## [2.21.3] — 2026-09-30

### Fixed

- **No more invisible pets** — a pet whose creature has no artwork yet (rat, ox, tiger, rabbit, horse, monkey, rooster, pig) is now drawn as the classic Codotchi instead of nothing. New pets no longer hatch as rooster or tiger in Claude Code, OpenCode or Claude Desktop.
- **Medicine description** — the help text now says three doses cure sickness and that medicine doesn't restore health.
- **Claude Code / OpenCode sheep** — sheep pets get their own face and emoji; kangaroo, Roo, Tim and Stu get one too.

### Changed

- **Smaller download** — archived sprite files are no longer packaged into the extension.

## [2.21.2] — 2026-09-30

### Added

- **Stage height setting** — choose Compact, Normal, Tall or Extra tall for the pet stage (`codotchi.stageHeight`). PyCharm's pixel box is now the same dropdown.
- **Whim speech** — when you answer a play, pat or craving call, your pet thanks you with one of several new lines (in the IDEs, OpenCode and Claude Code).

### Fixed

- **Settings descriptions** — the idle threshold now states the right idle decay rate, and the pet size options no longer list outdated pixel grids.

## [2.21.1] — 2026-09-30

### Changed

- **More time to answer calls** — the Needy, Standard and Chilled response windows are now 4, 10 and 20 minutes (were 2, 5 and 10).
- **Fewer random calls** — every call rate setting now spawns random calls about 1.5× less often. Medium and Slow are still 1.5× and 2× slower than Fast.

## [2.21.0] — 2026-09-30

### Fixed

- **"Threw the snack away" with several windows open** — when more than one IDE window was open, the other windows said your pet threw the snack away after it ate it. They now stay quiet.
- **Attention call expiry now matches the setting** — Needy, Standard and Chilled calls now last 2, 5 and 10 minutes as labelled. Before, they expired in half that time.
- **Time away no longer builds up calls** — time spent away doesn't make calls more likely when you come back, and misbehaviour and gift calls no longer appear while you're away.

## [2.20.18] — 2026-09-29

### Added

- **Little whims** — every now and then your pet just wants to play a game, get a pat, or have a meal or a snack, even when it isn't hungry or sad. Answer in time and it's happy; ignore it and its health suffers. The Attention Call Rate and Expiry settings apply to these too.
- Terminal plugins: `/codotchi play` and `/codotchi snack` (Claude Code, OpenCode), and play / snack tools in Claude Desktop.

### Fixed

- **Same call rate in VS Code and PyCharm** — after a call, the pet now waits 5 minutes of active time before repeating it in both IDEs. Previously VS Code repeated calls about twice as often, and time spent away counted towards the wait.
- **Answered call after a mini-game** — finishing a mini-game to answer a call now shows the "answered" message, which was previously lost.

## [2.20.17] — 2026-09-28

### Changed

- **Safe while you're away** — your pet no longer loses health while you're idle or away from the IDE, and a senior pet can't die of old age while you're gone. It still gets hungry and bored (slowly), so there's something to do when you're back.
- **More forgiving mess** — your pet tolerates more droppings before getting sick, and only gets sick if they're left for a while, so cleaning up in time prevents it. Ignoring a "clean up" call counts as a care mistake rather than always making the pet sick.

## [2.20.16] — 2026-09-25

### Fixed

- **Pet stuck walking right** — narrowing the sidebar while a snack was on the floor could leave the snack out of reach, so the pet pushed against the right wall forever. Snacks now stay inside the visible area.

## [2.20.15] — 2026-09-25

### Fixed

- **GitHub leaderboard sign-in re-prompts when it expires** — if GitHub rejects your saved sign-in, codotchi asks VS Code for a fresh one (Submit / Delete / Sign in) instead of failing with `GitHub API error: 401`. Background live pushes show a one-off **Sign in** notification, and the sidebar shows **Sign in to GitHub again**. Sign-in errors are now shown with a **Retry** button instead of being swallowed.
- **Copilot quota** — the Today’s Token Cost bubble now says when the Copilot GitHub sign-in has expired.

## [2.21.0] — 2026-08-10

### Added

- **Leaderboard pet-name confirmation** — clicking "Submit to Leaderboard" now prompts you to type your pet's name before submitting, preventing automated or accidental submissions.
- **Stage-first leaderboard ranking** — the public leaderboard and in-sidebar rank now sort by stage (senior → egg) first, then by ageDays within each stage.

### Changed

- **Live ages shown as-submitted** — live leaderboard entries now display the age at the time of the last push from the IDE, with no extrapolation based on elapsed time.

### Security

- **Stage-age consistency validation** — the server now rejects submissions where the reported stage and ageDays are physically inconsistent (e.g. `stage: "egg"` with `ageDays: 500`).
- **Timestamp sanity checks** — `spawnedAt` and `diedAt` in the future or older than 3 years are rejected.

## [2.20.5] — 2026-08-06

### Fixed

- **Live leaderboard upsert** — live score pushes now use a stable per-IDE-installation ID (`vscode.env.machineId` / `PermanentInstallationID`) instead of `spawnedAt`, so repeat pushes correctly replace the previous entry rather than accumulating duplicates.
- **PyCharm death submission** — leaderboard submissions from PyCharm now POST directly to the GitHub API from the IDE; the browser URL (which users could edit before submitting) is no longer used.
- **Live entry cleanup** — when a user submits their death score or requests a deletion, their live entry in `live.json` is now automatically removed by the GitHub Actions workflow.

## [2.20.4] — 2026-08-05

### Added

- **Leaderboard sign-in button** — a "Sign in to GitHub" button and signed-in status label now appear in the sidebar when your pet is alive, making it clear whether you're authenticated for leaderboard pushes.
- **Sign in to GitHub (Leaderboard)** section added to PyCharm Settings > Tools > Codotchi with sign-in and sign-out buttons.

### Fixed

- **Live leaderboard pet uniqueness** — multiple pets from the same GitHub account (VS Code + PyCharm, or two windows) are now tracked as separate entries in `live.json` instead of overwriting each other.
- **Real-time live rank** — live leaderboard rank now extrapolates current age from the last push timestamp, so scores stay accurate between syncs. Push interval also reduced from 60 min to 15 min.

## [2.15.2] — 2026-07-08

### Changed

- Enabled `codotchi.aiMode` by default so AI agent edits (document changes, cursor movement, tab switches) no longer keep the idle timer perpetually reset — pets now decay naturally when you're idle, regardless of agent activity.

## [2.15.1] — 2026-06-26

### Changed

- Reworked the dog sprite with a new beige/tan palette and resized grid to match the cat sprite.
- Scaled down cat and dog renders at medium size (0.85x, was 1.0x).

## [2.15.0] — 2026-06-25

### Removed

- Trimmed the pet rotation to cat, dog, snake, sheep, classic, kangaroo, and dragon (removed rooster and tiger).

## [2.14.1] — 2026-06-25

### Changed

- Updated sprite showcase in README to feature dog, dragon, and kangaroo.

## [2.14.0]

### Added

- Dragon sprite added to the pet rotation — a fiery new companion you can hatch.
