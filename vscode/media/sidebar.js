/**
 * sidebar.js — codotchi webview client
 *
 * Communicates with the extension host via the VS Code webview message API:
 *   - postMessage(cmd)  → sends a command to SidebarProvider
 *   - onmessage event   → receives { type: "stateUpdate", state } snapshots
 *
 * No external dependencies; vanilla JS only.
 */

/* global acquireVsCodeApi */

(function () {
  "use strict";

  const vscode = acquireVsCodeApi();

  // ── Constants ────────────────────────────────────────────────────────────

  /** Number of in-game days that equal one displayed year. */
  const GAME_DAYS_PER_YEAR = 365;

  /** Public leaderboard URL (GitHub Pages). */
  const LEADERBOARD_PAGES_URL = "https://dylscoop.github.io/codotchi/leaderboard/";

  /** Energy cost of the play action — must match PLAY_ENERGY_COST in gameEngine.ts. */
  var PLAY_ENERGY_COST = 25;

  /** Energy cost of the pat action — must match PAT_ENERGY_COST in gameEngine.ts. */
  var PAT_ENERGY_COST = 20;
  /** Must match SLEEP_ENERGY_THRESHOLD in the shared engine and Kotlin constants. */
  var SLEEP_ENERGY_THRESHOLD = 40;
  /** Pixel size of floor snacks (each grid cell is SNACK_SCALE × SNACK_SCALE px). */
  var SNACK_SCALE = 3;
  /** Half the width of a typical 5–6-column snack at SNACK_SCALE — the pet aims at item.x + this. */
  var SNACK_HALF_W = 8;
  /** Pixel size of poos on the floor. */
  var POO_SCALE = 3;

  /** Base movement speed in px/s per life stage (horizontal). */
  const STAGE_BASE_SPEED_PPS = {
    egg:    0,
    baby:   22,
    child:  35,
    teen:   30,
    adult:  28,
    senior: 15,
  };

  /** Mood multiplier applied to base speed. */
  const MOOD_MULTIPLIER = { happy: 1.5, neutral: 1.0, sad: 0.4 };

  /** Gravity in px/s² (downward). */
  const GRAVITY = 500;

  /** Happy hop vertical impulse in px/s (upward, so negative in canvas coords). */
  const HOP_IMPULSE = -175;

  /** Seconds between happy hops when the pet is on the floor. */
  const HOP_INTERVAL = 4.0;

  /**
   * The senior cat starts lying down this long before its laser pounce lands:
   * the in-game pose change (CAT_POSE_MS at 3× speed), so it's flat on touchdown.
   */
  const LASER_LAND_LIE_MS = 150;

  /** Floor bounce coefficient (velocity damping on ground contact). */
  const BOUNCE_COEFF = 0.25;

  /** Minimum vertical speed below which bouncing stops (px/s). */
  const BOUNCE_MIN = 2;

  /** Reaction animation durations in ms. */
  const REACTION_DURATIONS = {
    fed_meal:      1000,   // twice the snack — the pet lingers at its bowl
    fed_snack:     500,
    played:        700,
    fell_asleep:   600,
    woke_up:       400,
    scolded:       1200,   // finger wag, then the pet's sulk (window.spriteCare)
    cleaned:       1400,   // broom sweep, then the pet's reaction (window.spriteCare)
    praised:       600,
    evolved:       900,
    hatched:       900,
    poop_appeared: 700,
    became_sick:   600,
    healed:        500,
    died:          1200,
    patted:        1400,
    level_up:      1000,
  };

  /**
   * Achievement names for the webview. Must match ACHIEVEMENTS in
   * packages/core/src/gameEngine.ts (progression.test.ts checks this).
   * id: [emoji, name, description, counter, threshold, path, comingSoon?]
   */
  const ACHIEVEMENT_INFO = {
    hello_world:  ["👋", "Hello World",   "Write some code with your pet watching", "codeActivity",   1,    "coder"],
    save_100:     ["⌨️", "Busy Fingers",  "Get 100 code-activity rewards",          "codeActivity",   100,  "coder"],
    save_1000:    ["💾", "Ctrl+S Master", "Get 1,000 code-activity rewards",        "codeActivity",   1000, "coder"],
    first_commit: ["📌", "First Commit",  "Make a commit",                          "commits",        1,    "coder"],
    committed:    ["📚", "Committed",     "Make 100 commits",                       "commits",        100,  "coder"],
    night_owl:    ["🦉", "Night Owl",     "Commit between midnight and 5 am",       "nightCommits",   1,    "coder"],
    detective:    ["🔍", "Detective",     "Finish 10 debug sessions",               "debugSessions",  10,   "coder", true],
    first_blood:  ["⚔️", "First Blood",   "Defeat a Bug Boss",                      "bossKills",      1,    "coder", true],
    exterminator: ["🐛", "Exterminator",  "Defeat 10 Bug Bosses",                   "bossKills",      10,   "coder", true],
    on_call:      ["🤲", "On Call",       "Answer 100 calls from your pet",         "callsAnswered",  100,  "keeper"],
    snack_fiend:  ["🍪", "Snack Fiend",   "Hand out 50 snacks",                     "snacks",         50,   "keeper"],
    clean_freak:  ["🧹", "Clean Freak",   "Clean up 50 times",                      "cleans",         50,   "keeper"],
    nurse:        ["💊", "Nurse",         "Cure your pet 10 times",                 "cures",          10,   "keeper"],
    gamer:        ["🎮", "Gamer",         "Win 10 mini-games",                      "minigameWins",   10,   "keeper"],
    growing_up:   ["🌱", "Growing Up",    "See your pets evolve 3 times",           "evolutions",     3,    "keeper"],
    survivor:     ["🧓", "Survivor",      "Raise a pet to senior",                  "seniors",        1,    "keeper"],
    first_friend: ["🤝", "First Friend",  "Make a friend when another pet visits",  "friendsMade",    1,    "keeper"],
    best_buds:    ["💛", "Best Buds",     "Become Best Friends with a visitor",     "bestFriends",    1,    "keeper"],
    tied_the_knot: ["💍", "Tied the Knot", "Get your pet married",                  "marriages",      1,    "keeper"],
    dynasty:      ["👑", "Dynasty",       "Hatch two heirs (raise a third generation)", "heirs",      2,    "keeper"],
    champion:     ["🥊", "Champion",      "Win a Boss Battle",                      "bossBattleWins", 1,    "keeper"],
    level_5:      ["⭐", "Rising Star",   "Reach trainer level 5",                  "level",          5,    "trainer"],
    level_10:     ["🌟", "Veteran",       "Reach trainer level 10",                 "level",          10,   "trainer"],
    level_25:     ["🏆", "Legend",        "Reach trainer level 25",                 "level",          25,   "trainer"],
  };

  /**
   * How each achievement counter goes up, shown under every achievement.
   * Keys are the counters used in ACHIEVEMENT_INFO (progression.test.ts checks this).
   */
  const UNLOCK_HINTS = {
    codeActivity:   "Edit and save code with your pet open (one reward every few seconds at most)",
    commits:        "Make git commits in this workspace",
    nightCommits:   "Make a commit between midnight and 5 am (local time)",
    callsAnswered:  "When your pet calls (hungry, bored, poop, sick, break...), answer with the matching button",
    snacks:         "Hand out snacks and let your pet eat them",
    cleans:         "Clean up your pet's mess",
    cures:          "Give medicine until your sick pet is cured",
    minigameWins:   "Press Play and win a mini-game",
    evolutions:     "Keep a pet healthy until it evolves to its next stage",
    seniors:        "Keep a pet alive until it reaches the senior stage",
    level:          "Earn XP from coding, commits, answered calls and mini-games",
    debugSessions:  "Unlocks with debug-session tracking (coming soon)",
    bossKills:      "Unlocks with Bug Bosses (coming soon)",
    bossBattleWins: "Press Play and beat the boss in a Boss Battle",
    friendsMade:    "Keep coding with your pet awake; a friend pet drops by now and then (child stage and up)",
    bestFriends:    "Play together and swap gifts when your friend visits",
    marriages:      "Reach Partner friendship as an adult and accept the proposal, or say yes to the matchmaker",
    heirs:          "Hatch the heir egg a married pet leaves behind",
  };

  /** How to complete each daily challenge. Keys must match DAILY_CHALLENGES ids (progression.test.ts checks this). */
  const DAILY_HINTS = {
    code_10:          "Edit and save code with your pet open",
    code_25:          "Edit and save code with your pet open",
    commit_1:         "Make a git commit",
    commit_3:         "Make git commits",
    commit_5:         "Make git commits",
    calls_3:          "Answer your pet's calls with the matching button",
    calls_6:          "Answer your pet's calls with the matching button",
    snacks_3:         "Hand out snacks and let your pet eat them",
    clean_2:          "Clean up your pet's mess",
    care_10:          "Feed, play, pat, clean or give medicine",
    win_1:            "Press Play and win a mini-game",
    win_3:            "Press Play and win mini-games",
    commit_and_call:  "Make a git commit, and answer one of your pet's calls",
    code_and_win:     "Save code with your pet open, and win a mini-game",
    snack_and_commit: "Give a snack your pet eats, and make a git commit",
  };

  /** Levels, achievements and daily challenges are a beta feature, off unless the host enables them. */
  var levelsEnabled = false;

  /** Boss Battle is a dev-mode preview: "off", "queue" (needs an unlocked boss) or "always" (set by the host). */
  var bossAccess = "off";

  /** Friends, marriage and generations are a dev-mode preview (codotchi.devModeSocial), off unless the host enables them. */
  var socialEnabled = false;
  var SOCIAL_ACHIEVEMENT_IDS = ["first_friend", "best_buds", "tied_the_knot", "dynasty"];
  /** Offspring (heir egg, generations) is on the backlog until it is redesigned: no heir UI, no Dynasty row. */
  var HEIRS_ENABLED = false;

  /** Events that belong to the social preview. */
  function isSocialEvent(code) {
    return code.indexOf("friend_") === 0 || code.indexOf("proposal_") === 0 ||
      code === "matchmaker_arrived" || code === "married" || code === "best_friends" ||
      SOCIAL_ACHIEVEMENT_IDS.indexOf(code.slice("achievement_unlocked_".length)) !== -1 &&
        code.indexOf("achievement_unlocked_") === 0;
  }

  /** Events that only make sense when levels are enabled. */
  function isProgressionEvent(code) {
    return code === "trainer_level_up" || code === "pet_level_up" ||
      code === "daily_challenges_all_done" ||
      code.indexOf("achievement_unlocked_") === 0 || code.indexOf("daily_challenge_done_") === 0;
  }

  /** Level reached with `xp` total XP — same curve as levelProgress() in gameEngine.ts. */
  function levelProgress(xp) {
    var level = 1;
    var remaining = Math.max(0, Math.floor(xp || 0));
    var need = function (l) { return Math.round(50 * Math.pow(l, 1.5)); };
    while (remaining >= need(level)) { remaining -= need(level); level++; }
    return { level: level, intoLevel: remaining, needed: need(level) };
  }

  /** Speech bubbles stay up for BUBBLE_HOLD_MS, then fade over BUBBLE_FADE_MS. */
  const BUBBLE_HOLD_MS = 6000;
  const BUBBLE_FADE_MS = 500;
  /** How long the AI-usage device takes to come out. */
  const DEVICE_SLIDE_MS = 300;

  // ── Element references ──────────────────────────────────────────────────

  const setupScreen = document.getElementById("setup-screen");
  const gameScreen  = document.getElementById("game-screen");
  const deadScreen  = document.getElementById("dead-screen");

  const petNameInput = document.getElementById("pet-name");
  const startBtn     = document.getElementById("start-btn");
  const btnNewGame   = document.getElementById("btn-new-game");
  const btnSyncLink  = document.getElementById("btn-sync-link");
  const btnRestart   = document.getElementById("btn-restart");
  const btnContinue  = document.getElementById("btn-continue");

  const petNameDisplay = document.getElementById("pet-name-display");
  const moodLabel      = document.getElementById("mood-label");
  const infoLine       = document.getElementById("info-line");
  const socialPanel    = document.getElementById("social-panel");
  const socialLine     = document.getElementById("social-line");
  const visitActions   = document.getElementById("visit-actions");
  const proposalBar    = document.getElementById("proposal-bar");
  const proposalText   = document.getElementById("proposal-text");
  const heirOption     = document.getElementById("heir-option");
  const setupHeir      = document.getElementById("setup-heir");
  const heirLabel      = document.getElementById("heir-label");
  const heirHint       = document.getElementById("heir-hint");
  const deadHeir       = document.getElementById("dead-heir");
  const eventLog       = document.getElementById("event-log");
  const deadStats      = document.getElementById("dead-stats");
  const deadTime       = document.getElementById("dead-time");
  const deadEventLog   = document.getElementById("dead-event-log");
  const highScoreSection   = document.getElementById("high-score-section");
  const highScoreStats     = document.getElementById("high-score-stats");
  const leaderboardSection = document.getElementById("leaderboard-section");
  const btnSubmitLB        = document.getElementById("btn-submit-leaderboard");
  const leaderboardStatus  = document.getElementById("leaderboard-status");
  const lbDeleteSection    = document.getElementById("leaderboard-delete-section");
  const btnDeleteLB        = document.getElementById("btn-delete-leaderboard");
  const lbDeleteStatus     = document.getElementById("leaderboard-delete-status");
  const btnViewLB          = document.getElementById("btn-view-leaderboard");
  const rankDisplay        = document.getElementById("rank-display");
  const btnViewLBLive      = document.getElementById("btn-view-leaderboard-live");
  const btnLiveSubscribe      = document.getElementById("btn-live-subscribe");
  const livePushStatus        = document.getElementById("live-push-status");
  const btnSignInLeaderboard  = document.getElementById("btn-sign-in-leaderboard");
  const lbSignInStatus        = document.getElementById("lb-sign-in-status");
  const setupHighScore   = document.getElementById("setup-high-score");
  const setupHsStats     = document.getElementById("setup-hs-stats");
  const mealsLeftEl    = document.getElementById("meals-left");

  const devModeBanner    = document.getElementById("dev-mode-banner");
  const setupLeaderboardMode = document.getElementById("setup-leaderboard-mode");
  const btnMakeDeathless    = document.getElementById("btn-make-deathless");
  const btnRetryWithdrawal  = document.getElementById("btn-retry-withdrawal");
  const withdrawalStatus    = document.getElementById("leaderboard-withdrawal-status");
  const deathlessConfirm    = document.getElementById("deathless-confirm");
  const deathlessConfirmText = document.getElementById("deathless-confirm-text");
  const btnDeathlessYes     = document.getElementById("btn-deathless-yes");
  const btnDeathlessCancel  = document.getElementById("btn-deathless-cancel");
  /** Whether the current pet is deathless (from the host). */
  var petIsDeathless = false;
  let withdrawalPending = false;
  let leaderboardModeByDefault = document.body.dataset.leaderboardModeByDefault === "true";
  let hatchModeChanged = false;
  setupLeaderboardMode.addEventListener("change", function () { hatchModeChanged = true; });
  const afterlifeChoice     = document.getElementById("afterlife-choice");
  const afterlifeChoiceDone = document.getElementById("afterlife-choice-done");
  const btnAfterlifeEdit        = document.getElementById("btn-afterlife-edit");
  const afterlifeEditControls   = document.getElementById("afterlife-edit-controls");
  const btnAfterlifeClear       = document.getElementById("btn-afterlife-clear");
  const afterlifeClearConfirm   = document.getElementById("afterlife-clear-confirm");
  const btnAfterlifeClearYes    = document.getElementById("btn-afterlife-clear-yes");
  const btnAfterlifeClearCancel = document.getElementById("btn-afterlife-clear-cancel");
  const btnAfterlifeCremate = document.getElementById("btn-afterlife-cremate");
  const afterlifeSection    = document.getElementById("afterlife-section");
  const afterlifeUrns       = document.getElementById("afterlife-urns");
  const afterlifeList       = document.getElementById("afterlife-list");
  const afterlifeTitle      = document.getElementById("afterlife-title");
  const afterlifeEmpty      = document.getElementById("afterlife-empty");
  const btnViewAfterlife    = document.getElementById("btn-view-afterlife");
  let afterlifeOpen = false;
  let afterlifeEditing = false;
  let afterlifeName = "Afterlife";
  const btnResetHs       = document.getElementById("btn-reset-hs");
  const resetHsConfirm   = document.getElementById("reset-hs-confirm");
  const btnResetHsYes    = document.getElementById("btn-reset-hs-yes");
  const btnResetHsCancel = document.getElementById("btn-reset-hs-cancel");
  const snacksLeftEl   = document.getElementById("snacks-left");
  const medicineLeftEl = document.getElementById("medicine-left");
  /** Doses that cure (the host's HostFeatures.medicineDosesToCure; 3 in the IDEs). */
  var medicineDosesToCure = 3;

  const barHunger    = document.getElementById("bar-hunger");
  const barHappiness = document.getElementById("bar-happiness");
  const barEnergy    = document.getElementById("bar-energy");
  const barHealth    = document.getElementById("bar-health");

  const spriteCanvas = document.getElementById("sprite-canvas");
  const spriteCtx    = spriteCanvas.getContext("2d");

  // ── Reduced-motion detection ─────────────────────────────────────────────
  // Reads the data attribute injected by the host (from codotchi.reducedMotion
  // setting) OR the OS-level prefers-reduced-motion media query.

  const REDUCED_MOTION = document.body.dataset.reducedMotion === "true" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Background mode — injected by sidebarProvider.ts via data-background attribute.
  // Values: "plain" | "ordered" | "spring" | "summer" | "autumn" | "winter"
  const BG_MODE = (document.body && document.body.dataset && document.body.dataset.background) || "ordered";
  // codotchi.backgroundOpacity — how strongly the scene shows behind the pet (subtle / medium / vivid)
  const BG_OPACITY = (document.body && document.body.dataset && document.body.dataset.backgroundOpacity) || "medium";
  // codotchi.southernHemisphere — flip the real-month seasons (a kangaroo always uses southern seasons)
  const SOUTHERN_HEMISPHERE = !!(document.body && document.body.dataset && document.body.dataset.southernHemisphere === "true");

  /** Southern seasons for this pet: the setting, or always for a kangaroo. */
  function usesSouthernSeasons(state) {
    return SOUTHERN_HEMISPHERE || !!(state && state.spriteType === "kangaroo");
  }
  if (window.backgroundArt && window.backgroundArt.setSouthernHemisphere) {
    window.backgroundArt.setSouthernHemisphere(SOUTHERN_HEMISPHERE);
  }
  // Reduced motion draws a still background
  const BG_ANIMATE = !REDUCED_MOTION;

  // ── Animation state ──────────────────────────────────────────────────────

  let lastState     = null;   // most recent PetState snapshot
let lastDailies   = null;   // today's challenges + streak (dailiesView() from the host)
  let petX          = null;   // horizontal position (canvas pixels, left edge of body) — null = init on first frame
  let petY          = null;   // vertical position (null = init on first frame)
  let petVx         = 0;      // horizontal velocity px/s
  let petVy         = 0;      // vertical velocity px/s
  let petFacingLeft = false;
  let animTick      = 0;      // raw frame counter (drives leg animation period)
  let walkPhase     = 0;      // quadruped stride progress, driven by distance travelled
  let walkVelocity  = 0;      // eased ordinary wandering; never applied to scripted motion
  let lastFrameMs   = 0;      // performance.now() of previous rAF frame
  let animRunning   = false;  // a frame is scheduled (rAF or the 30 fps timeout)
  let animBoostUntilMs = 0;   // performance.now() until which frames run at 60 fps
  let panelVisible  = true;   // host-reported visibility (PyCharm tool window / VS Code view)
  let breathPhase   = 0;      // sleeping breath bob phase in radians
  let floatPhase    = 0;      // floating bob phase in radians (dragon only)
  let hopTimer      = HOP_INTERVAL; // seconds until next happy hop
  let lastPetBoxW   = 0;      // the pet's box on the last frame (canvas px), for __codotchiUi.petBounds
  let lastPetBoxH   = 0;
  let nextSnackX    = null;   // __codotchiUi.placeSnackAt: { x (canvas px), at (ms) } for the next placed snack
  let idleTimer     = 0;      // seconds until next wander direction/pause change
  // A pet with a lying pose (the senior cat): lounge/stroll spell, pose blend
  // (0 standing … 1 lying) and when it last came to a stop
  let catLounge        = false;
  let catLoungeUntilMs = 0;
  let lieBlend         = 0;
  let stillSinceMs     = -1;
  // Opened while asleep: a cat starts its nap already up on the cat tree
  let napStartPerched  = false;
  let reactionQueue = [];     // [{ type, startMs, durationMs, startX, startY }]
  let moodParticles = [];     // sparkles / tears / crumbs / z's (window.spriteMood)
  let patParticles  = [];     // hearts / prr / smoke during a pat (window.spritePat)
  let careParticles = [];     // dust, sparkles, sweat, "hmph" during a clean / scold (window.spriteCare)
  let lastMood      = null;   // mood drawn last frame — particles reset when it changes
  let lastMoodFrame = -1;     // flip-book frame drawn last frame
  let chompUntilMs  = 0;      // performance.now() until which a floor-snack chomp plays
  let snackChomp    = false;  // the current "eating" is a snack (plate) rather than a meal (bowl)
  let latestHighScore = null; // cached high score from last stateUpdate
  let leaderboardAvailable = false; // true when host supports leaderboard submission
  let leaderboardSubmitted = false; // true once user successfully submitted this death
  let leaderboardBlocked = null;    // why this pet can't go on the leaderboard (dev mode, edited save…), or null
  let currentScreen = "game"; // tracks which screen is visible
  let hasActiveGame = false;  // true once a real (non-needs_new_game) state is received
  let pendingNewGame = false; // set when Hatch! is clicked; bypasses setup-screen suppression
  let setupDefaultName = "Codotchi"; // default name for the setup screen name input; updated from stateUpdate
  let giftBoxX   = null;     // floor X of gift box while a "gift" attention call is active
  let snackItems = [];       // floor items: [{ x, type: "candy"|"bone" }]
  let currentCravingItem = null; // custom character's craved snack label ("a pint"), from the host
  let praiseClickedAt = 0;       // when this window last sent praise; only it starts Fetch on the dog's gift
  let currentGift = null;        // custom character's gift for this gift call ({ message, praiseBubble }), from the host
  let heldSnackAnswers     = []; // answered-call events waiting for the pet to eat a floor snack
  let releasedSnackAnswers = []; // ...and once eaten, shown with the next state update
  let activeBubble = null;   // speech bubble: { text, kind, startMs, fadeOutMs, fadeDurMs } or null
  let bubbleQueue  = [];     // pending attention-call text; at most 1 entry
  let pendingDeathTimer = null; // setTimeout id while the "died" reaction plays before the dead screen
  let petIsSleeping = false; // true while fell_asleep is active; suppresses all other bubbles
  let smokoSide     = 0;     // Skippy's smoko: -1 / 1 = the edge it hopped off by (0 = on stage)
  let smokoHopPhase = 0;     // hop bob phase (radians) while hopping off or back
  const SMOKO_HOP_PPS     = 90;    // hop speed (canvas px / s) off and back onto the stage
  const SLEEP_SETTLE_PPS  = 90;    // falling asleep off the floor (perch, climb, hop): settles down at this speed
  const SMOKO_HOP_BOOST_MS = 5000; // full frame rate while it hops
  // The cat's errand on the stage, or null: a gift run { kind: "gift", phase: "out"|"back"|"drop",
  // side, startMs, cancelled } or a cat-tree climb { kind: "climb", phase: "walk"|"up"|"perch", startMs }
  let catErrand = null;
  let giftFacesRight = false;      // the cat's dropped gift keeps the way it was carried

  // Speech when a whim attention call is answered — one line picked at random.
  // Mirrored in opencode-codotchi/src/index.ts and claude-codotchi/scripts/action.mjs.
  const WHIM_ANSWER_SPEECH = {
    play:    ["Yay, you played with me!", "That's just what I wanted!", "Again! Again!", "Best game ever!"],
    pat:     ["Ahh, that's the spot.", "I needed that, thank you!", "More pats, please!", "You always know what I need."],
    craving: ["Mmm, just what I was craving!", "You read my mind!", "That hit the spot!", "Exactly what I wanted, yum!"],
  };

  // ── Setup form state ────────────────────────────────────────────────────

  let selectedPetType = "codeling";

  // Wire up option-button groups
  document.querySelectorAll(".option-row").forEach(function (row) {
    row.querySelectorAll(".opt-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        row.querySelectorAll(".opt-btn").forEach(function (b) {
          b.classList.remove("selected");
        });
        btn.classList.add("selected");
        const value = btn.dataset["value"];
        selectedPetType = value;
      });
    });
  });

  // Hatching replaces a pet that is still alive, so ask first.
  const hatchConfirm     = document.getElementById("hatch-confirm");
  const hatchConfirmText = document.getElementById("hatch-confirm-text");

  function postNewGame() {
    // The pet is named after it hatches; the egg starts with the default name
    const name = (petNameInput && petNameInput.value.trim()) || setupDefaultName;
    pendingNewGame = true;
    vscode.postMessage({
      command: "new_game",
      name: name,
      petType: selectedPetType,
      leaderboardMode: setupLeaderboardMode.checked,
      heir: heirAvailable(lastState) && !!(setupHeir && setupHeir.checked),
    });
  }

  startBtn.addEventListener("click", function () {
    if (lastState && lastState.alive && !lastState.needs_new_game) {
      hatchConfirmText.textContent = "This replaces " + (lastState.name || "your pet") +
        ", who is still alive. Hatch a new egg anyway?";
      hatchConfirm.classList.remove("hidden");
      startBtn.classList.add("hidden");
      return;
    }
    postNewGame();
  });

  document.getElementById("btn-hatch-yes").addEventListener("click", function () {
    hatchConfirm.classList.add("hidden");
    startBtn.classList.remove("hidden");
    postNewGame();
  });

  document.getElementById("btn-hatch-cancel").addEventListener("click", function () {
    hatchConfirm.classList.add("hidden");
    startBtn.classList.remove("hidden");
  });

  // ── Social buttons (v2.36.0) ─────────────────────────────────────────────

  document.getElementById("btn-friend-play").addEventListener("click", function () {
    // Play together = a minigame with the friend: pick one, the result goes to friend_play
    if (!lastState || lastState.sick || lastState.energy < PAT_ENERGY_COST || !lastState.friend) {
      vscode.postMessage({ command: "friend_play" });   // let the host refuse it
      return;
    }
    friendGame = true;
    vscode.postMessage({ command: "friend_play_start" });
    var sel = document.getElementById("mg-select");
    sel.classList.add("friend-mode");
    var hint = document.getElementById("mg-friend-hint");
    if (hint) { hint.textContent = "🤝 Pick a game to play against " + lastState.friend.name + "!"; hint.classList.remove("hidden"); }
    setActionGroup(null);
    restoreMgSelect();
    showMgOverlay();
    showMgPanel("mg-select");
  });
  document.getElementById("btn-friend-gift").addEventListener("click", function () {
    // Pick which item to give from the items bar
    giftPicking = !giftPicking;
    itemsKey = "";
    if (giftPicking) { setInventoryOpen(true); }
    if (lastState) { renderItems(lastState); }
  });
  document.getElementById("btn-friend-goodbye").addEventListener("click", function () {
    vscode.postMessage({ command: "friend_goodbye" });
  });
  document.getElementById("btn-proposal-accept").addEventListener("click", function () {
    vscode.postMessage({ command: "accept_proposal" });
  });
  document.getElementById("btn-proposal-decline").addEventListener("click", function () {
    vscode.postMessage({ command: "decline_proposal" });
  });
  document.getElementById("btn-pet-companion").addEventListener("click", function () {
    hideMgOverlay();
    vscode.postMessage({ command: "pet_companion" });
  });

  /** "cat" -> "Cat": what the companion is called on screen. */
  function companionLabel(c) {
    return c.spriteType.charAt(0).toUpperCase() + c.spriteType.slice(1);
  }

  /** The companion's line (hunger / happiness) and the Pet button; hidden when the pet has no companion. */
  function renderCompanion(state) {
    var panel = document.getElementById("companion-panel");
    if (!panel) { return; }
    var c = state && state.alive && state.stage !== "egg" ? state.companion : null;
    panel.classList.toggle("hidden", !c);
    var btn = document.getElementById("btn-pet-companion");
    btn.classList.toggle("hidden", !c);
    if (!c) { return; }
    var label = companionLabel(c);
    var mood = c.hunger < 25 ? " · hungry!" : c.happiness < 25 ? " · sad" : "";
    document.getElementById("companion-line").textContent =
      "🐱 " + label + "  🍖 " + Math.round(c.hunger) + "  😊 " + Math.round(c.happiness) + mood;
    btn.textContent = "🐾 Pet " + label.toLowerCase();
    btn.disabled = !!state.sleeping;
    btn.disabled = !!state.sleeping || (c.petCooldownTicks || 0) > 0;
  }

  /** True when the (dead) pet left an heir egg that the hatch screen can offer. */
  function heirAvailable(state) {
    return !!(HEIRS_ENABLED && socialEnabled && state && !state.alive && state.heirEgg);
  }

  /** Show the heir option on the hatch screen, prefilled with the next generation's name. */
  function renderHeirOption(state) {
    if (!heirOption) { return; }
    var show = heirAvailable(state);
    heirOption.classList.toggle("hidden", !show);
    if (!show) { return; }
    var gen = (state.generation || 1) + 1;
    var partner = state.partner ? " & " + state.partner.name : "";
    heirLabel.textContent = "🥚 Hatch " + state.name + partner + "'s heir (Gen " + gen + ")";
    heirHint.textContent = "Ticked: the heir hatches with the family's look; the type buttons are ignored. " +
      "Unticked: a fresh egg starts a new family line, and the heir egg is lost.";
    if (petNameInput && (petNameInput.value === "" || petNameInput.value.toLowerCase() === "codotchi" ||
                         petNameInput.value === setupDefaultName)) {
      petNameInput.value = state.name + " II";
    }
  }

  /** Friend / partner / egg line, visit buttons and the proposal bar under the info line. */
  function renderSocial(state) {
    if (!socialPanel) { return; }
    if (!socialEnabled) { socialPanel.classList.add("hidden"); return; }
    var parts = [];
    if (state.partner) { parts.push("💍 " + state.partner.name); }
    if (state.friend && (!state.partner || state.partner.name !== state.friend.name)) {
      parts.push("🤝 " + state.friend.name + " · " + friendshipLevelName(state.friend.friendship) +
                 " " + friendshipHearts(state.friend.friendship));
    } else if (state.friend) {
      parts[0] += " " + friendshipHearts(state.friend.friendship);
    }
    if (HEIRS_ENABLED && state.heirEgg) { parts.push("🥚 heir egg waiting"); }
    var others = (state.otherFriends || []).filter(function (o) { return !state.partner || state.partner.name !== o.name; });
    if (others.length > 0) {
      parts.push("👥 " + others.map(function (o) { return o.name + " " + friendshipHearts(o.friendship); }).join(", "));
    }
    if (state.visit && state.friend) { parts.unshift("👋 " + state.friend.name + " is visiting!"); }
    var visiting = !!(state.alive && state.visit && state.friend && !state.sleeping);
    var proposing = !!(state.alive && state.proposal);
    socialPanel.classList.toggle("hidden", parts.length === 0 && !proposing);
    socialLine.textContent = parts.join("  |  ");
    socialLine.classList.toggle("hidden", parts.length === 0);
    visitActions.classList.toggle("hidden", !visiting);
    if (visiting) {
      document.getElementById("btn-friend-play").disabled = !!state.visit.played;
    }
    proposalBar.classList.toggle("hidden", !proposing);
    if (proposing) {
      proposalText.textContent = state.proposal.from === "matchmaker"
        ? "💌 The matchmaker brought " + state.proposal.name + " to meet " + state.name + ". Marry?"
        : "💍 " + state.proposal.name + " wants to marry " + state.name + "!";
    }
    if (visiting) {
      document.getElementById("btn-friend-gift").disabled = !!state.visit.gifted || (state.items || []).length === 0;
    }
  }

  /** Item catalogue for the webview; must match ITEM_CATALOG in packages/core/src/gameEngine.ts. */
  var ITEM_INFO = {
    apple: ["🍎", "apple", "food"], cookie: ["🍪", "cookie", "food"], cake: ["🍰", "slice of cake", "food"], fish: ["🐟", "fish", "food"],
    ball: ["⚽", "ball", "toy"], yarn: ["🧶", "ball of yarn", "toy"], kite: ["🪁", "kite", "toy"], teddy: ["🧸", "teddy bear", "toy"],
    plant: ["🪴", "potted plant", "decor"], flower: ["🌻", "sunflower", "decor"], lantern: ["🏮", "lantern", "decor"], star: ["⭐", "star lamp", "decor"],
  };
  /** Give gift was clicked: the next item clicked goes to the visiting friend. */
  var giftPicking = false;
  var itemsBar = document.getElementById("items-bar");
  var itemsHint = document.getElementById("items-hint");
  var itemsList = document.getElementById("items-list");
  var itemsKey = "";
  var shopCatalog = [];
  var shopKind = "food";
  var pendingPurchase = null;
  var shopKey = "";
  var shopButton = document.getElementById("btn-shop");
  var shopPanel = document.getElementById("shop-panel");
  var shopList = document.getElementById("shop-list");
  var shopStatus = document.getElementById("shop-status");
  var shopConfirm = document.getElementById("shop-confirm");
  var confirmButton = document.getElementById("btn-shop-confirm");
  var inventoryButton = document.getElementById("btn-inventory");
  var inventoryPanel = document.getElementById("inventory-panel");

  /** Open or close the Shop & Items section (it starts collapsed). */
  function setInventoryOpen(open) {
    inventoryPanel.classList.toggle("hidden", !open);
    inventoryButton.setAttribute("aria-expanded", String(open));
    if (open && lastState) { itemsKey = ""; renderItems(lastState); renderShop(lastState); }
  }
  inventoryButton.addEventListener("click", function () {
    setInventoryOpen(inventoryPanel.classList.contains("hidden"));
  });

  /** Feed, Care, Discipline and Play each open a dropdown; one at a time. */
  var actionGroups = Array.prototype.slice.call(document.querySelectorAll(".action-group"));
  var mgSelect = document.getElementById("mg-select");
  var playMenu = document.getElementById("group-play");
  /** A game started from the Play dropdown returns to it when you tap OK on the result. */
  var playMenuAfterGame = false;

  /** Put the game list back in the game panels (for Play together and the games themselves). */
  function restoreMgSelect() {
    var panels = document.getElementById("game-panels");
    if (mgSelect.parentNode !== panels) { panels.insertBefore(mgSelect, panels.firstChild); }
  }

  function setActionGroup(name) {
    actionGroups.forEach(function (button) {
      var group = button.getAttribute("data-group");
      var open = group === name;
      button.setAttribute("aria-expanded", String(open));
      document.getElementById("group-" + group).classList.toggle("hidden", !open);
    });
    if (name === "play") {
      playMenu.appendChild(mgSelect);
      mgSelect.classList.remove("hidden");
    }
  }
  actionGroups.forEach(function (button) {
    button.addEventListener("click", function () {
      var group = button.getAttribute("data-group");
      if (group === "play" && button.getAttribute("aria-expanded") !== "true") {
        if (lastState && lastState.sick) { return; }   // BUG-S04: no games while sick
        if (!lastState || lastState.energy < PAT_ENERGY_COST) {
          // Let the server handle the refusal gracefully
          vscode.postMessage({ command: "play" });
          return;
        }
      }
      setActionGroup(button.getAttribute("aria-expanded") === "true" ? null : group);
    });
  });
  // Picking a game from the Play dropdown opens the game panels as before;
  // Pat and Today's Token Cost act straight away and leave the dropdown open
  mgSelect.addEventListener("click", function (e) {
    var button = e.target.closest("button");
    if (mgSelect.parentNode !== playMenu || !button) { return; }
    if (button.id === "btn-mg-pat" || button.id === "btn-mg-cost") {
      e.stopPropagation();
      vscode.postMessage({ command: button.id === "btn-mg-pat" ? "pat" : "token_cost" });
      // A 2 s cooldown so they can't be spammed
      button.disabled = true;
      setTimeout(function () { button.disabled = false; }, 2000);
      return;
    }
    playMenuAfterGame = true;
    setActionGroup(null);
    restoreMgSelect();
    showMgOverlay();
    showMgPanel("mg-select");
  }, true);

  /** A group button is greyed out only when both of its options are (Play keeps its own rules). */
  function updateActionGroups() {
    actionGroups.forEach(function (button) {
      if (button.getAttribute("data-group") === "play") { return; }
      var options = document.querySelectorAll("#group-" + button.getAttribute("data-group") + " button");
      button.disabled = Array.prototype.every.call(options, function (option) { return option.disabled; });
    });
  }

  function setPendingPurchase(item) {
    pendingPurchase = item;
    shopConfirm.classList.toggle("hidden", !item);
    confirmButton.textContent = item ? "Buy " + item.name + " for " + item.price + " coins" : "Buy";
  }

  shopButton.addEventListener("click", function () {
    var open = !shopPanel.classList.toggle("hidden");
    shopButton.setAttribute("aria-expanded", String(open));
    setPendingPurchase(null);
    shopStatus.textContent = "";
    if (open && lastState) { renderShop(lastState); }
  });
  document.querySelectorAll("[data-shop-kind]").forEach(function (tab) {
    tab.addEventListener("click", function () {
      shopKind = tab.getAttribute("data-shop-kind");
      document.querySelectorAll("[data-shop-kind]").forEach(function (button) {
        button.setAttribute("aria-pressed", String(button === tab));
      });
      setPendingPurchase(null);
      shopStatus.textContent = "";
      if (lastState) { renderShop(lastState); }
    });
  });
  confirmButton.addEventListener("click", function () {
    if (!pendingPurchase) { return; }
    vscode.postMessage({ command: "buy_item", itemId: pendingPurchase.id });
    setPendingPurchase(null);
  });
  document.getElementById("btn-shop-cancel").addEventListener("click", function () { setPendingPurchase(null); });

  function renderShop(state) {
    inventoryButton.classList.toggle("hidden", !state.alive);
    if (!state.alive && !inventoryPanel.classList.contains("hidden")) { setInventoryOpen(false); }
    var available = state.alive && shopCatalog.length > 0;
    shopButton.classList.toggle("hidden", !available);
    if (!available) {
      shopPanel.classList.add("hidden");
      shopButton.setAttribute("aria-expanded", "false");
      setPendingPurchase(null);
      shopKey = "";
      return;
    }
    var trainer = state.trainer || {};
    var balance = trainer.scoopCoins || 0;
    shopButton.textContent = "Shop · " + balance + " Scoop Coins";
    if (shopPanel.classList.contains("hidden")) { return; }
    var owned = trainer.shopOwned || [];
    function cannotBuy(item) {
      return balance < item.price || owned.indexOf(item.id) !== -1 || state.paused || (item.id === "vitamin" && state.sick);
    }
    if (pendingPurchase && cannotBuy(pendingPurchase)) { setPendingPurchase(null); }
    (state.events || []).forEach(function (event) {
      if (event.indexOf("shop_") === 0 || event.indexOf("hat_") === 0) {
        shopStatus.textContent = humaniseEvent(event, state.name, state) || "";
      }
    });
    var broken = trainer.brokenItems || [];
    var key = [shopKind, balance, owned.join(","), broken.join(","), trainer.wornHat, state.stage, state.sick, state.paused].join("|");
    if (key === shopKey) { return; }
    shopKey = key;
    shopList.textContent = "";
    shopCatalog.filter(function (item) { return item.kind === shopKind; }).forEach(function (item) {
      var button = document.createElement("button");
      button.className = "action-btn";
      var isOwned = owned.indexOf(item.id) !== -1;
      var wearable = isOwned && item.kind === "hat";
      var worn = wearable && trainer.wornHat === item.id;
      button.disabled = wearable ? state.paused || state.stage === "egg" : cannotBuy(item);
      button.textContent = item.emoji + " " + item.name + " · " +
        (wearable ? (worn ? "Remove" : "Wear · Owned")
          : isOwned ? "Owned"
          : broken.indexOf(item.id) !== -1 ? "Replace · " + item.price + " coins"
          : item.price + " coins");
      button.addEventListener("click", function () {
        if (wearable) {
          setPendingPurchase(null);
          vscode.postMessage({ command: "wear_hat", itemId: worn ? "" : item.id });
        } else {
          setPendingPurchase(item);
        }
      });
      shopList.appendChild(button);
    });
  }

  /**
   * The pet's items as buttons, one per kind with a count: click to use it,
   * or, after Give gift, to hand it to the visiting friend.
   */
  function renderItems(state) {
    if (!itemsBar) { return; }
    var items = state.alive ? (state.items || []) : [];
    if (!socialEnabled || !state.visit || !state.friend || state.visit.gifted || state.sleeping) { giftPicking = false; }
    var owned = state.alive && !giftPicking && state.trainer ? (state.trainer.shopOwned || []) : [];
    var placed = state.trainer ? (state.trainer.placedItems || []) : [];
    var broken = state.alive && !giftPicking && state.trainer ? (state.trainer.brokenItems || []) : [];
    items = items.concat(owned.filter(function (id) { return ITEM_INFO[id] && ITEM_INFO[id][2] !== "hat" && items.indexOf(id) === -1; }));
    var shown = items.concat(broken.filter(function (id) { return ITEM_INFO[id] && items.indexOf(id) === -1; }));
    itemsBar.classList.toggle("hidden", shown.length === 0);
    if (shown.length === 0) { itemsKey = ""; return; }
    itemsHint.textContent = giftPicking
      ? "🎁 Pick a gift for " + state.friend.name + ":"
      : "🎒 Items (" + items.length + "): click food or care to use it, a toy or decoration to put it on the stage or away";
    var disabled = !!state.paused;
    var asleep = !!state.sleeping;
    var key = [shown.join(","), placed.join(","), giftPicking, disabled, asleep, state.stage].join("|");
    if (key === itemsKey) { return; }
    itemsKey = key;
    var counts = {};
    var order = [];
    items.forEach(function (id) {
      if (!ITEM_INFO[id]) { return; }
      if (!counts[id]) { counts[id] = 0; order.push(id); }
      counts[id]++;
    });
    itemsList.textContent = "";
    order.forEach(function (id) {
      var info = ITEM_INFO[id];
      var stageItem = info[2] === "toy" || info[2] === "decor";
      var onStage = placed.indexOf(id) !== -1;
      var btn = document.createElement("button");
      btn.className = "action-btn item-btn" + (onStage ? " on-stage" : "");
      btn.textContent = info[0] + (counts[id] > 1 ? " ×" + counts[id] : "");
      if (stageItem && !giftPicking) { btn.setAttribute("aria-pressed", String(onStage)); }
      btn.title = giftPicking ? "Give the " + info[1]
        : stageItem ? (onStage ? "Put the " + info[1] + " away" : "Put the " + info[1] + " on the stage")
        : (info[2] === "food" ? "Eat the " : "Use the ") + info[1];
      btn.disabled = disabled || (!stageItem && asleep) || (!giftPicking && info[2] === "food" && state.stage === "egg");
      btn.addEventListener("click", function () {
        if (giftPicking) {
          giftPicking = false;
          vscode.postMessage({ command: "friend_gift", itemId: id });
        } else {
          vscode.postMessage({ command: "use_item", itemId: id });
        }
      });
      itemsList.appendChild(btn);
    });
    broken.forEach(function (id) {
      if (!ITEM_INFO[id] || items.indexOf(id) !== -1) { return; }
      var btn = document.createElement("button");
      btn.className = "action-btn item-btn broken";
      btn.textContent = ITEM_INFO[id][0] + " 🔧";
      btn.title = "The " + ITEM_INFO[id][1] + " is broken. Replace it in the shop.";
      btn.disabled = true;
      itemsList.appendChild(btn);
    });
  }

  /** Friendship level names; must match FRIENDSHIP_LEVELS in packages/core/src/gameEngine.ts. */
  var FRIENDSHIP_LEVEL_NAMES = [[90, "Partner"], [75, "Best Friend"], [55, "Good Friend"], [35, "Friend"], [15, "Buddy"], [0, "Acquaintance"]];

  function friendshipLevelName(f) {
    for (var i = 0; i < FRIENDSHIP_LEVEL_NAMES.length; i++) {
      if (f >= FRIENDSHIP_LEVEL_NAMES[i][0]) { return FRIENDSHIP_LEVEL_NAMES[i][1]; }
    }
    return "Acquaintance";
  }

  /** Five hearts filled in 20-point steps. */
  function friendshipHearts(f) {
    var full = Math.max(0, Math.min(5, Math.round(f / 20)));
    return "♥".repeat(full) + "♡".repeat(5 - full);
  }

  // ── Action buttons ───────────────────────────────────────────────────────

  document.getElementById("btn-feed-meal").addEventListener("click", function () {
    vscode.postMessage({ command: "feed", feedType: "meal" });
  });

  /** Snacks allowed on the floor at once: 5 for Stugotchi, 3 for everyone else (engine maxFloorSnacks). */
  function floorSnackCap(state) {
    return state && state.spriteType === "stu" ? 5 : 3;
  }

  document.getElementById("btn-feed-snack").addEventListener("click", function () {
    if (snackItems.length >= floorSnackCap(lastState)) { return; }
    // Report the snacks really on the floor so the host refuses one too many ("threw the snack away")
    vscode.postMessage({ command: "feed", feedType: "snack", floorSnacks: snackItems.length });
  });

  document.getElementById("btn-sleep-wake").addEventListener("click", function () {
    // Read current sleeping state from the button's own data attribute,
    // set by renderState() after each state update.
    const isSleeping = document.getElementById("btn-sleep-wake").dataset["sleeping"] === "true";
    vscode.postMessage({ command: isSleeping ? "wake" : "sleep" });
  });

  document.getElementById("btn-clean").addEventListener("click", function () {
    vscode.postMessage({ command: "clean" });
  });

  document.getElementById("btn-medicine").addEventListener("click", function () {
    vscode.postMessage({ command: "medicine" });
  });

  document.getElementById("btn-praise").addEventListener("click", function () {
    praiseClickedAt = Date.now();
    vscode.postMessage({ command: "praise" });
  });

  document.getElementById("btn-scold").addEventListener("click", function () {
    vscode.postMessage({ command: "scold" });
  });

  (function () {
    var levelLine = document.getElementById("level-line");
    var panel     = document.getElementById("achievements-panel");
    if (!levelLine || !panel) { return; }
    levelLine.addEventListener("click", function () {
      var open = panel.classList.toggle("hidden") === false;
      levelLine.setAttribute("aria-expanded", open ? "true" : "false");
      if (open && lastState) { renderProgression(lastState); }
    });
    document.querySelectorAll(".ach-tab").forEach(function (b) {
      b.addEventListener("click", function () {
        achievementsTab = b.getAttribute("data-tab") || "coder";
        if (lastState) { renderProgression(lastState); }
      });
    });
  })();

  btnNewGame.addEventListener("click", function () {
    showScreen("setup");
  });

  // Sync with the phone / IDE: the host compares the two copies and keeps the
  // one played with last (core phoneLink.ts decideSync).
  if (btnSyncLink) {
    btnSyncLink.addEventListener("click", function () {
      vscode.postMessage({ command: "sync_link" });
    });
  }

  btnRestart.addEventListener("click", function () {
    showScreen("setup");
  });

  if (btnContinue) {
    btnContinue.addEventListener("click", function () {
      // After death, Continue returns to the dead-screen summary; otherwise
      // it returns to the live game screen.
      showScreen(lastState && !lastState.alive ? "dead" : "game");
    });
  }
  btnMakeDeathless.addEventListener("click", function () {
    if (!lastState || !lastState.alive || petIsDeathless) { return; }
    deathlessConfirmText.textContent = "Switch " + lastState.name + " to Deathless and remove this pet from the leaderboard? " +
      "This is permanent. Your pet can't die from neglect and won't count toward the high score.";
    deathlessConfirm.classList.remove("hidden");
  });
  if (btnDeathlessYes) {
    btnDeathlessYes.addEventListener("click", function () {
      if (deathlessConfirm) { deathlessConfirm.classList.add("hidden"); }
      vscode.postMessage({ command: "make_deathless" });
    });
  }
  btnRetryWithdrawal.addEventListener("click", function () {
    vscode.postMessage({ command: "retry_leaderboard_withdrawal" });
  });
  if (btnDeathlessCancel) {
    btnDeathlessCancel.addEventListener("click", function () {
      if (deathlessConfirm) { deathlessConfirm.classList.add("hidden"); }
    });
  }

  if (btnResetHs) {
    btnResetHs.addEventListener("click", function () {
      if (btnResetHs)     { btnResetHs.classList.add("hidden"); }
      if (resetHsConfirm) { resetHsConfirm.classList.remove("hidden"); }
    });
  }

  if (btnResetHsCancel) {
    btnResetHsCancel.addEventListener("click", function () {
      if (resetHsConfirm) { resetHsConfirm.classList.add("hidden"); }
      if (btnResetHs)     { btnResetHs.classList.remove("hidden"); }
    });
  }

  if (btnResetHsYes) {
    btnResetHsYes.addEventListener("click", function () {
      vscode.postMessage({ command: "reset_high_score" });
      if (resetHsConfirm) { resetHsConfirm.classList.add("hidden"); }
      if (setupHighScore) { setupHighScore.classList.add("hidden"); }
    });
  }

  if (btnSubmitLB) {
    btnSubmitLB.addEventListener("click", function () {
      btnSubmitLB.disabled = true;
      btnSubmitLB.textContent = "Submitting…";
      if (leaderboardStatus) { leaderboardStatus.classList.add("hidden"); }
      vscode.postMessage({ command: "submit_leaderboard" });
    });
  }

  if (btnDeleteLB) {
    btnDeleteLB.addEventListener("click", function () {
      btnDeleteLB.disabled = true;
      btnDeleteLB.textContent = "Requesting deletion…";
      if (lbDeleteStatus) { lbDeleteStatus.classList.add("hidden"); }
      vscode.postMessage({ command: "delete_leaderboard_entry" });
    });
  }

  if (btnViewLB) {
    btnViewLB.addEventListener("click", function (e) {
      e.preventDefault();
      vscode.postMessage({ command: "open_leaderboard_url" });
    });
  }

  if (btnViewLBLive) {
    btnViewLBLive.addEventListener("click", function (e) {
      e.preventDefault();
      vscode.postMessage({ command: "open_leaderboard_url" });
    });
  }

  // Sign-in in flight (stateUpdates must not reset the button mid-flow) and the
  // last sign-in error, kept visible until the next successful sign-in (BUG-S08).
  let lbSignInPending = false;
  let lbSignInError = null;

  if (btnSignInLeaderboard) {
    btnSignInLeaderboard.addEventListener("click", function () {
      lbSignInPending = true;
      vscode.postMessage({ command: "sign_in_leaderboard" });
      btnSignInLeaderboard.textContent = "Opening sign-in…";
      btnSignInLeaderboard.disabled = true;
    });
  }

  if (btnLiveSubscribe) {
    btnLiveSubscribe.addEventListener("click", function () {
      vscode.postMessage({ command: "toggle_live_subscribe" });
    });
  }

  /** Cremate the dead pet; the button hides until the host confirms. */
  if (btnAfterlifeCremate) {
    btnAfterlifeCremate.addEventListener("click", function () {
      if (afterlifeChoice) { afterlifeChoice.classList.add("hidden"); }
      vscode.postMessage({ command: "afterlife_cremate" });
    });
  }

  /** Show or hide the Afterlife panel (and its edit controls) on the Menu screen. */
  function syncAfterlifePanel() {
    if (!afterlifeOpen) { afterlifeEditing = false; }
    if (afterlifeSection) { afterlifeSection.classList.toggle("hidden", !afterlifeOpen); }
    if (btnViewAfterlife) {
      btnViewAfterlife.textContent = (afterlifeOpen ? "Hide " : "View ") + afterlifeName;
      btnViewAfterlife.setAttribute("aria-expanded", afterlifeOpen ? "true" : "false");
    }
    if (btnAfterlifeEdit) { btnAfterlifeEdit.textContent = afterlifeEditing ? "Done" : "Edit"; }
    if (afterlifeEditControls) { afterlifeEditControls.classList.toggle("hidden", !afterlifeEditing); }
    if (!afterlifeEditing && afterlifeClearConfirm) { afterlifeClearConfirm.classList.add("hidden"); }
    if (btnAfterlifeClear) { btnAfterlifeClear.classList.toggle("hidden", !!(afterlifeClearConfirm && !afterlifeClearConfirm.classList.contains("hidden"))); }
    if (afterlifeList) {
      afterlifeList.querySelectorAll(".afterlife-remove").forEach(function (b) {
        b.classList.toggle("hidden", !afterlifeEditing);
      });
    }
  }
  if (btnViewAfterlife) {
    btnViewAfterlife.addEventListener("click", function () {
      afterlifeOpen = !afterlifeOpen;
      syncAfterlifePanel();
    });
  }
  if (btnAfterlifeEdit) {
    btnAfterlifeEdit.addEventListener("click", function () {
      afterlifeEditing = !afterlifeEditing;
      syncAfterlifePanel();
    });
  }
  if (btnAfterlifeClear) {
    btnAfterlifeClear.addEventListener("click", function () {
      if (afterlifeClearConfirm) { afterlifeClearConfirm.classList.remove("hidden"); }
      syncAfterlifePanel();
    });
  }
  if (btnAfterlifeClearCancel) {
    btnAfterlifeClearCancel.addEventListener("click", function () {
      if (afterlifeClearConfirm) { afterlifeClearConfirm.classList.add("hidden"); }
      syncAfterlifePanel();
    });
  }
  if (btnAfterlifeClearYes) {
    btnAfterlifeClearYes.addEventListener("click", function () {
      if (afterlifeClearConfirm) { afterlifeClearConfirm.classList.add("hidden"); }
      afterlifeEditing = false;
      syncAfterlifePanel();
      vscode.postMessage({ command: "afterlife_clear" });
    });
  }

  /** "3d 4h" style real time between two timestamps. */
  function formatLived(ms) {
    var totalSec = Math.max(0, Math.floor(ms / 1000));
    var parts = [];
    var d = Math.floor(totalSec / 86400), h = Math.floor((totalSec % 86400) / 3600), m = Math.floor((totalSec % 3600) / 60);
    if (d > 0) { parts.push(d + "d"); }
    if (h > 0) { parts.push(h + "h"); }
    if (m > 0 && d === 0) { parts.push(m + "m"); }
    return parts.length ? parts.join(" ") : "< 1m";
  }

  /**
   * Render the Afterlife: the Cremate prompt on the death screen and the
   * cremated-pets list on the Menu screen.
   * @param {{name: string, cremated: Array, pending: boolean}|undefined} afterlife
   * @param {object|null} state
   */
  function renderAfterlife(afterlife, state) {
    if (!afterlife) { return; }
    var entries = Array.isArray(afterlife.cremated) ? afterlife.cremated : [];
    afterlifeName = afterlife.name || "Afterlife";
    if (afterlifeTitle) { afterlifeTitle.textContent = afterlifeName; }
    if (btnViewAfterlife) { btnViewAfterlife.classList.remove("hidden"); }
    var dead = state && state.alive === false;
    if (afterlifeChoice) { afterlifeChoice.classList.toggle("hidden", !(dead && afterlife.pending)); }
    if (afterlifeChoiceDone) {
      var decided = dead && !afterlife.pending;
      if (decided) { afterlifeChoiceDone.textContent = state.name + " was cremated and rests in your " + afterlifeName + ". ⚱"; }
      afterlifeChoiceDone.classList.toggle("hidden", !decided);
    }
    if (afterlifeEmpty) { afterlifeEmpty.classList.toggle("hidden", entries.length > 0); }
    if (afterlifeUrns) {
      afterlifeUrns.textContent = entries.length > 0 ? "⚱ " + entries.length + " cremated" : "";
    }
    if (btnAfterlifeEdit) { btnAfterlifeEdit.classList.toggle("hidden", entries.length === 0); }
    if (entries.length === 0) { afterlifeEditing = false; }
    if (afterlifeList) {
      afterlifeList.innerHTML = "";
      entries.forEach(function (e) {
        var li = document.createElement("li");
        var text = document.createElement("span");
        var when = new Date(e.diedAt).toLocaleDateString();
        text.textContent = "⚱ " + e.name + (e.deathless ? " ♾" : "") +
          (socialEnabled && (e.generation || 1) > 1 ? " (Gen " + e.generation + ")" : "") +
          (socialEnabled && e.partnerName ? " 💍 " + e.partnerName : "") + "  |  " + formatAge(e.ageDays) +
          "  |  lived " + formatLived(e.diedAt - e.spawnedAt) + "  |  " + when;
        text.title = e.stage + ", " + (e.cause === "old_age" ? "old age" : "neglect");
        li.appendChild(text);
        var remove = document.createElement("button");
        remove.className = "link-btn afterlife-remove hidden";
        remove.textContent = "✕";
        remove.title = "Remove " + e.name + " from your " + afterlifeName;
        remove.addEventListener("click", function () {
          vscode.postMessage({ command: "afterlife_remove", spawnedAt: e.spawnedAt });
        });
        li.appendChild(remove);
        afterlifeList.appendChild(li);
      });
    }
    syncAfterlifePanel();
  }

  // ── Screen management ────────────────────────────────────────────────────

  /**
   * Show one of "setup", "game", or "dead"; hide the others.
   * @param {"setup"|"game"|"dead"} name
   */
  function showScreen(name) {
    if (name === "setup" && currentScreen !== "setup") {
      hatchModeChanged = false;
      setupLeaderboardMode.checked = leaderboardModeByDefault;
      hatchConfirm.classList.add("hidden");
      startBtn.classList.remove("hidden");
    }
    currentScreen = name;
    setupScreen.classList.toggle("hidden", name !== "setup");
    gameScreen.classList.toggle("hidden",  name !== "game");
    deadScreen.classList.toggle("hidden",  name !== "dead");
    if (name === "game")  { resizeCanvas(); ensureAnimLoop(); }
    if (name === "setup") {
      renderDeathlessAction(lastState);
      renderSetupHighScore(latestHighScore);
      renderHeirOption(lastState);
      if (btnContinue) {
        btnContinue.classList.toggle("hidden", !hasActiveGame);
      }
    } else {
      deathlessConfirm.classList.add("hidden");
    }
  }

  function renderDeathlessAction(state) {
    const canSwitch = !!(state && state.alive && !petIsDeathless);
    btnMakeDeathless.classList.toggle("hidden", !canSwitch);
    btnRetryWithdrawal.classList.toggle("hidden", !(state && withdrawalPending));
    if (!canSwitch) { deathlessConfirm.classList.add("hidden"); }
  }

  // ── Mini-game panel helpers ───────────────────────────────────────────────

  var mgPanels = document.getElementById("game-panels");
  var btnGrid  = document.querySelector(".btn-grid");

  // Pixel-art overlay for the games (doors, number card, coin), drawn by
  // minigameArt.js on #mg-canvas above the pet. Without it the games still
  // work from the panel text alone.
  var mgCanvas = document.getElementById("mg-canvas");
  var mgCtx    = mgCanvas ? mgCanvas.getContext("2d") : null;
  var mgArt    = window.minigameArt;
  var cfAnimId = null;   // requestAnimationFrame id while the coin spins
  var bjTimer  = null;   // setTimeout id while the blackjack dealer plays
  var bossTimer = null;  // setTimeout id while a Boss Battle hit plays

  /**
   * Show and clear the overlay, sized to the sprite canvas so the art keeps
   * square pixels. Returns false if the canvas or art module is missing.
   */
  function mgBegin() {
    if (!mgCtx || !mgArt) { return false; }
    if (mgCanvas.width  !== spriteCanvas.width)  { mgCanvas.width  = spriteCanvas.width; }
    if (mgCanvas.height !== spriteCanvas.height) { mgCanvas.height = spriteCanvas.height; }
    mgCtx.imageSmoothingEnabled = false;
    mgCtx.clearRect(0, 0, mgCanvas.width, mgCanvas.height);
    mgCanvas.classList.remove("hidden");
    return true;
  }

  function mgClear() {
    if (cfAnimId !== null) { cancelAnimationFrame(cfAnimId); cfAnimId = null; }
    if (bjTimer !== null) { clearTimeout(bjTimer); bjTimer = null; }
    if (bossTimer !== null) { clearTimeout(bossTimer); bossTimer = null; }
    lrReveal = null;
    // A stage game's last step must not carry into the wander, or the pet
    // walks on in that direction facing the way the game left it (backwards)
    if (stageGame) { petVx = 0; }
    stageGame = null;
    if (mgCtx) { mgCtx.clearRect(0, 0, mgCanvas.width, mgCanvas.height); }
    if (mgCanvas) { mgCanvas.classList.add("hidden"); }
  }

  function showMgOverlay() {
    btnGrid.classList.add("hidden");
    mgPanels.classList.remove("hidden");
  }
  function hideMgOverlay() {
    playMenuAfterGame = false;
    mgPanels.classList.add("hidden");
    btnGrid.classList.remove("hidden");
    mgClear();
    endFriendGameMode();
  }

  /** Play together is a minigame against the visiting friend while this is true. */
  var friendGame = false;

  function endFriendGameMode() {
    friendGame = false;
    var sel = document.getElementById("mg-select");
    if (sel) { sel.classList.remove("friend-mode"); }
    var hint = document.getElementById("mg-friend-hint");
    if (hint) { hint.classList.add("hidden"); }
  }

  function showMgPanel(id) {
    var panels = mgPanels.querySelectorAll(".mg-panel");
    panels.forEach(function (p) { p.classList.add("hidden"); });
    document.getElementById(id).classList.remove("hidden");
  }

  function sendPlayResult(game, result) {
    if (friendGame) {
      // A game with the visiting friend: its result is the friendship play, not a normal play
      vscode.postMessage({ command: "friend_play", game: game, result: result });
      friendGame = false;
      return;
    }
    vscode.postMessage({ command: "play", game: game, result: result });
    // Do NOT call hideMgOverlay() here — the result panel stays open until the player taps OK.
  }

  // Wire up game-select buttons
  document.getElementById("btn-mg-lr").addEventListener("click", function () {
    // The dog plays Tug-of-War, the kangaroos box and the cat chases a laser instead of Left / Right
    if (playsDogGames(lastState)) { startTugGame(); }
    else if (playsBoxing(lastState)) { startBoxingGame(); }
    else if (playsLaser(lastState)) { startLaserGame(); }
    else { startLeftRightGame(); }
  });
  document.getElementById("btn-mg-hl").addEventListener("click", function () {
    startHigherLowerGame();
  });
  document.getElementById("btn-mg-cf").addEventListener("click", function () {
    // Stu plays one round of Blackjack and the dog plays Fetch instead of Coin Flip
    if (playsBlackjack(lastState)) { startBlackjackGame(); }
    else if (playsDogGames(lastState)) { startFetchGame(); }
    else { startCoinFlipGame(); }
  });
  document.getElementById("btn-mg-boss").addEventListener("click", function () {
    if (window.bossArt) { startBossBattle(); }
  });
  document.getElementById("btn-mg-pat").addEventListener("click", function () {
    hideMgOverlay();
    vscode.postMessage({ command: "pat" });
  });
  document.getElementById("btn-mg-cost").addEventListener("click", function () {
    hideMgOverlay();
    vscode.postMessage({ command: "token_cost" });
  });
  document.getElementById("btn-mg-cancel").addEventListener("click", function () {
    hideMgOverlay();
  });
  document.getElementById("btn-mg-ok").addEventListener("click", function () {
    var reopen = playMenuAfterGame;
    hideMgOverlay();
    // Leave the Play dropdown open after a game, unless the pet can't play now
    if (reopen && lastState && !lastState.sick && lastState.energy >= PAT_ENERGY_COST) {
      setActionGroup("play");
    }
  });

  /**
   * A hardware Back press (the mobile app calls this; IDE hosts never do).
   * Closes the innermost open thing and returns true, or returns false when
   * there's nothing to close, so the host can leave the app.
   */
  window.__codotchiHandleBack = function () {
    function shown(el) { return !!el && !el.classList.contains("hidden") && el.offsetParent !== null; }
    var cancels = ["btn-reset-hs-cancel", "btn-deathless-cancel", "btn-afterlife-clear-cancel"];
    for (var i = 0; i < cancels.length; i++) {
      var cancel = document.getElementById(cancels[i]);
      if (shown(cancel)) { cancel.click(); return true; }
    }
    if (!mgPanels.classList.contains("hidden")) {
      // Leave from the game menu or a result screen; mid-round, Back is ignored
      // so a half-played game isn't abandoned.
      if (shown(document.getElementById("mg-select")) || shown(document.getElementById("btn-mg-ok"))) {
        hideMgOverlay();
      }
      return true;
    }
    if (afterlifeOpen) {
      afterlifeOpen = false;
      afterlifeEditing = false;
      syncAfterlifePanel();
      return true;
    }
    if (currentScreen === "setup" && hasActiveGame && btnContinue) {
      btnContinue.click();
      return true;
    }
    return false;
  };

  /**
   * Hooks for the phone's touch layer (touchUi.js, mobile only). The IDE hosts
   * never load touchUi.js, so nothing calls these there.
   */
  window.__codotchiUi = {
    /** Post a command to the host, as the buttons do. */
    send: function (msg) { vscode.postMessage(msg); },
    /** The pet's box on #sprite-canvas (canvas pixels) on the last frame, or null. */
    petBounds: function () {
      if (!lastState || !lastState.alive || petX === null || petY === null || lastPetBoxW <= 0) { return null; }
      return { x: petX, y: petY, w: lastPetBoxW, h: lastPetBoxH };
    },
    /**
     * A cosmetic reaction to a touch (no game effect): "hop", "look" (turn to
     * face canvas x) or "grumpy" (a cross bubble).
     */
    react: function (kind, x) {
      if (!lastState || !lastState.alive || lastState.sleeping) { return; }
      if (kind === "hop") { hopTimer = 0; }
      else if (kind === "look" && petX !== null && typeof x === "number") { petFacingLeft = x < petX + lastPetBoxW / 2; }
      else if (kind === "grumpy") { showBubble("Hey! Stop poking me! 😠"); }
      ensureAnimLoop();
    },
    /** The next placed snack lands at canvas x (used within 3 s). */
    placeSnackAt: function (x) { nextSnackX = { x: x, at: Date.now() }; },
    /** Snacks on the floor and the cap, for the food stash. */
    floorSnacks: function () { return { count: snackItems.length, cap: floorSnackCap(lastState) }; },
    /** Poops on the stage, for the sponge. */
    poopCount: function () { return lastState ? (lastState.poops || 0) : 0; },
    /**
     * Open the game list straight away (the phone hides the Play dropdown),
     * with the Play button's rules: none while sick, and the host refuses a
     * pet too tired to play.
     */
    openGames: function () {
      if (!lastState || lastState.sick) { return; }
      if (lastState.energy < PAT_ENERGY_COST) { vscode.postMessage({ command: "play" }); return; }
      setActionGroup(null);
      restoreMgSelect();
      showMgOverlay();
      showMgPanel("mg-select");
    },
  };

  // ── Left / Right game ─────────────────────────────────────────────────────

  var lrRound, lrScore, lrPetSide, lrAnswered, lrTimerId, lrCountdown;
  var lrReveal = null;   // null while guessing, else { petSide, choice, won, open: "ajar"|"open" }
  var LR_AJAR_MS = 150;  // the pet's door shows ajar this long before swinging fully open

  document.getElementById("btn-lr-left").addEventListener("click",  function () { handleLRChoice("left"); });
  document.getElementById("btn-lr-right").addEventListener("click", function () { handleLRChoice("right"); });

  function startLeftRightGame() {
    lrRound    = 0;
    lrScore    = 0;
    lrAnswered = false;
    showMgPanel("mg-left-right");
    startLRRound();
  }

  function startLRRound() {
    lrAnswered  = false;
    lrReveal    = null;
    lrPetSide   = Math.random() < 0.5 ? "left" : "right";
    lrCountdown = 3;
    drawLRDoors();
    updateLRScore();
    document.getElementById("lr-countdown").textContent = lrCountdown;
    if (lrTimerId) { clearInterval(lrTimerId); }
    lrTimerId = setInterval(function () {
      lrCountdown -= 1;
      document.getElementById("lr-countdown").textContent = lrCountdown;
      if (lrCountdown > 0) { drawLRDoors(); }
      if (lrCountdown <= 0) {
        clearInterval(lrTimerId);
        resolveLRRound(null); // timeout — treat as wrong
      }
    }, 1000);
  }

  /**
   * Draw the doors and the countdown (or ✓ / ✗ once the round is decided).
   * While lrReveal is set the pet's door is open and the other is faded.
   */
  function drawLRDoors() {
    if (!mgBegin()) { return; }
    var W = mgCanvas.width;
    var H = mgCanvas.height;
    var palette = lastState ? window.spriteGetPalette(lastState.spriteType, lastState.stage) : null;
    mgArt.drawDoors(mgCtx, W, H, lrReveal, palette);
    mgArt.drawCountdown(mgCtx, W, H,
      lrReveal ? (lrReveal.won ? "✓" : "✗") : lrCountdown);
  }

  function updateLRScore() {
    var circles = "";
    for (var i = 0; i < 3; i++) {
      if (i < lrScore) {
        circles += "●";
      } else {
        circles += "○";
      }
    }
    document.getElementById("lr-score").textContent = "Round " + (lrRound + 1) + " / 3   " + circles;
  }

  function handleLRChoice(side) {
    if (lrAnswered) { return; }
    clearInterval(lrTimerId);
    resolveLRRound(side);
  }

  function resolveLRRound(side) {
    lrAnswered = true;
    var won = side !== null && side === lrPetSide;
    if (won) { lrScore++; }
    var reveal = { petSide: lrPetSide, choice: side, won: won, open: REDUCED_MOTION ? "open" : "ajar" };
    lrReveal = reveal;
    drawLRDoors();
    if (!REDUCED_MOTION) {
      setTimeout(function () {
        if (lrReveal !== reveal) { return; }   // next round started or game closed
        reveal.open = "open";
        drawLRDoors();
      }, LR_AJAR_MS);
    }
    document.getElementById("lr-countdown").textContent = won ? "✓" : "✗";
    setTimeout(function () {
      lrRound++;
      if (lrRound < 3) {
        startLRRound();
      } else {
        endLeftRightGame();
      }
    }, 1200);
  }

  function endLeftRightGame() {
    var result = lrScore >= 2 ? "win" : "lose";
    mgClear();   // the result panel shows no doors
    showMgPanel("mg-result");
    document.getElementById("mg-result-text").textContent =
      result === "win"
        ? "You won Left / Right! (" + lrScore + "/3 correct)"
        : "You lost Left / Right. (" + lrScore + "/3 correct)";
    sendPlayResult("left_right", result);
  }

  // ── Higher or Lower game ──────────────────────────────────────────────────

  var hlRound, hlCorrect, hlCurrentNum;

  /** Number card on the overlay; flash = null or { correct, dir: "up"|"down" }. */
  function drawHLCard(n, flash) {
    if (!mgBegin()) { return; }
    mgArt.drawNumberCard(mgCtx, mgCanvas.width, mgCanvas.height, n, flash);
  }

  document.getElementById("btn-hl-higher").addEventListener("click", function () { handleHLChoice("higher"); });
  document.getElementById("btn-hl-lower").addEventListener("click",  function () { handleHLChoice("lower"); });

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function startHigherLowerGame() {
    hlRound      = 0;
    hlCorrect    = 0;
    hlCurrentNum = randInt(1, 100);
    showMgPanel("mg-hl");
    showHLRound();
  }

  function showHLRound() {
    document.getElementById("hl-current").textContent = hlCurrentNum;
    drawHLCard(hlCurrentNum, null);
    document.getElementById("hl-score").textContent   =
      "Round " + (hlRound + 1) + " / 5   Correct: " + hlCorrect;
    document.getElementById("hl-feedback").textContent = "";
    document.getElementById("btn-hl-higher").disabled = false;
    document.getElementById("btn-hl-lower").disabled  = false;
  }

  function handleHLChoice(choice) {
    document.getElementById("btn-hl-higher").disabled = true;
    document.getElementById("btn-hl-lower").disabled  = true;

    var nextNum = hlCurrentNum;
    // Re-roll until different to avoid a tie
    while (nextNum === hlCurrentNum) {
      nextNum = randInt(1, 100);
    }

    var correct = (choice === "higher" && nextNum > hlCurrentNum) ||
                  (choice === "lower"  && nextNum < hlCurrentNum);
    if (correct) { hlCorrect++; }

    document.getElementById("hl-feedback").textContent = correct ? "✓ Correct!" : "✗ Wrong";
    document.getElementById("hl-current").textContent  = nextNum;
    drawHLCard(nextNum, { correct: correct, dir: nextNum > hlCurrentNum ? "up" : "down" });

    // Animate the pet: jump with joy on a correct answer
    if (correct) {
      spriteCanvas.classList.add("anim-jump");
      spriteCanvas.addEventListener("animationend", function onAnimEnd() {
        spriteCanvas.classList.remove("anim-jump");
        spriteCanvas.removeEventListener("animationend", onAnimEnd);
      });
    }

    setTimeout(function () {
      hlRound++;
      hlCurrentNum = nextNum;
      if (hlRound < 5) {
        showHLRound();
      } else {
        endHigherLowerGame();
      }
    }, 900);
  }

  function endHigherLowerGame() {
    var result = hlCorrect >= 4 ? "win" : "lose";
    mgClear();
    showMgPanel("mg-result");
    document.getElementById("mg-result-text").textContent =
      result === "win"
        ? "You won Higher or Lower! (" + hlCorrect + "/5 correct)"
        : "You lost Higher or Lower. (" + hlCorrect + "/5 correct)";
    sendPlayResult("higher_lower", result);
  }

  // ── Coin Flip game ─────────────────────────────────────────────────────────

  document.getElementById("btn-cf-heads").addEventListener("click", function () { handleCFChoice("heads"); });
  document.getElementById("btn-cf-tails").addEventListener("click", function () { handleCFChoice("tails"); });

  function startCoinFlipGame() {
    document.getElementById("cf-feedback").textContent = "";
    document.getElementById("btn-cf-heads").disabled = false;
    document.getElementById("btn-cf-tails").disabled = false;
    showMgPanel("mg-coin-flip");
    drawCoinAt(0, "heads", 0);
  }

  var CF_SPIN_MS = 800;

  /**
   * Coin on the overlay. lift 0..1 raises it along the toss arc; face is
   * "heads", "tails" or null (only drawn on face-on frames anyway).
   */
  function drawCoinAt(frame, face, lift) {
    if (!mgBegin()) { return; }
    var H  = mgCanvas.height;
    var px = mgArt.coinPx(H);
    var half = mgArt.COIN_SIZE * px / 2;
    var cy = Math.round(half + H * 0.22 - lift * H * 0.18);
    mgArt.drawCoin(mgCtx, Math.round(mgCanvas.width / 2), cy, px, frame, face);
  }

  /** Toss and spin the coin, landing on outcome, then call done(). */
  function playCoinSpin(outcome, done) {
    if (REDUCED_MOTION || !mgCtx || !mgArt) {
      drawCoinAt(0, outcome, 0);
      done();
      return;
    }
    var frames = mgArt.coinFrames(CF_SPIN_MS);
    var cycle  = mgArt.COIN_WIDTHS.length;
    var total  = frames.length * mgArt.COIN_FRAME_MS;
    var start  = null;
    function step(now) {
      if (start === null) { start = now; }
      var t = Math.min(1, (now - start) / total);
      var i = Math.min(frames.length - 1, Math.floor(t * frames.length));
      // Faces alternate each turn while spinning; the last frame shows the outcome
      var face = t >= 1 ? outcome : (Math.floor(i / cycle) % 2 === 0 ? "heads" : "tails");
      drawCoinAt(t >= 1 ? 0 : frames[i], face, Math.sin(Math.PI * t));
      if (t < 1) {
        cfAnimId = requestAnimationFrame(step);
      } else {
        cfAnimId = null;
        done();
      }
    }
    cfAnimId = requestAnimationFrame(step);
  }

  function handleCFChoice(choice) {
    document.getElementById("btn-cf-heads").disabled = true;
    document.getElementById("btn-cf-tails").disabled = true;

    var outcome = Math.random() < 0.5 ? "heads" : "tails";
    var won = outcome === choice;
    playCoinSpin(outcome, function () { showCFResult(outcome, won); });
  }

  function showCFResult(outcome, won) {
    document.getElementById("cf-feedback").textContent = won
      ? "\u2713 It's " + outcome + "! You win!"
      : "\u2717 It's " + outcome + ". Better luck next time.";

    if (won) {
      spriteCanvas.classList.add("anim-jump");
      spriteCanvas.addEventListener("animationend", function onAnimEnd() {
        spriteCanvas.classList.remove("anim-jump");
        spriteCanvas.removeEventListener("animationend", onAnimEnd);
      });
    }

    setTimeout(function () {
      endCoinFlipGame(won ? "win" : "lose");
    }, 900);
  }

  function endCoinFlipGame(result) {
    mgClear();
    showMgPanel("mg-result");
    document.getElementById("mg-result-text").textContent =
      result === "win"
        ? "You won Coin Flip!"
        : "You lost Coin Flip.";
    sendPlayResult("coin_flip", result);
  }

  // ── Boss Battle ───────────────────────────────────────────────────────────

  var BOSS_HIT_MS = 450;
  var bossArt = window.bossArt;
  var bossBattle = null;
  var bossRng = Math.random;

  function pendingBossesOf(state) {
    var queued = (state && Array.isArray(state.pendingBosses)) ? state.pendingBosses : [];
    if (bossAccess === "off") { return []; }
    // Dev "always" setting: with nothing queued, fight the tier's boss (the host doesn't store it).
    if (bossAccess === "always" && queued.length === 0 && bossArt) {
      return [bossArt.bossForLevel((state && state.petLevel) || 1).id];
    }
    return queued;
  }

  /** Show the picker button only while a boss is waiting (and the dev setting is on), with how many are. */
  function updateBossButton(state) {
    var btn = document.getElementById("btn-mg-boss");
    if (!btn || !bossArt) { return; }
    var pending = pendingBossesOf(state).length;
    btn.classList.toggle("hidden", pending === 0);
    btn.textContent = bossAccess === "always" ? "Boss Battle \u2694" : "Boss Battle \u2694 " + pending;
    btn.title = pending + " boss" + (pending === 1 ? "" : "es") + " waiting. Beat one to clear it; a loss keeps it for a retry.";
  }

  var BOSS_STANCE_GLYPHS = { attack: "\u2694", guard: "\u26e8", patch: "\u271a" };

  document.getElementById("btn-boss-attack").addEventListener("click", function () { handleBossAction("attack"); });
  document.getElementById("btn-boss-guard").addEventListener("click", function () { handleBossAction("guard"); });
  document.getElementById("btn-boss-patch").addEventListener("click", function () { handleBossAction("patch"); });

  function bossButtons(enabled) {
    document.getElementById("btn-boss-attack").disabled = !enabled;
    document.getElementById("btn-boss-guard").disabled = !enabled;
    document.getElementById("btn-boss-patch").disabled = !enabled;
  }

  /** Redraw the scene, the status line and the boss's stance history. */
  function drawBossScene(opts) {
    var b = bossBattle;
    var status = [];
    if (b.petStreak >= bossArt.COMBO_AT) { status.push("Combo \u00d7" + b.petStreak); }
    if (b.enraged) { status.push("Enraged"); }
    if (b.round >= bossArt.OVERTIME_ROUND) { status.push("Overtime"); }
    document.getElementById("boss-title").textContent = b.bossName;
    document.getElementById("boss-hp").textContent =
      "Boss " + b.bossHp + "/" + b.bossMaxHp + "  \u00b7  " +
      ((lastState && lastState.name) || "Pet") + " " + b.petHp + "/" + b.pet.maxHp +
      "  \u00b7  Round " + b.round +
      (status.length ? "  \u00b7  " + status.join("  \u00b7  ") : "");
    var hist = bossArt.bossHistory(b);
    document.getElementById("boss-history").textContent = hist.length
      ? "Boss's last stances: " + hist.map(function (s) { return BOSS_STANCE_GLYPHS[s] + " " + bossArt.STANCE_LABELS[s]; }).join(", ")
      : "Attack beats Patch, Patch beats Guard, Guard beats Attack.";
    if (!mgBegin()) { return; }
    bossArt.drawBattleScene(mgCtx, mgCanvas.width, mgCanvas.height, b, opts || {});
  }

  function startBossBattle() {
    var pending = pendingBossesOf(lastState);
    if (pending.length === 0) { return; }
    bossBattle = bossArt.createBattle(lastState, bossRng, pending[0]);
    document.getElementById("boss-log").textContent = "A wild " + bossBattle.bossName + " appears! Pick a stance.";
    showMgPanel("mg-boss");
    bossButtons(true);
    drawBossScene({});
  }

  function handleBossAction(stance) {
    if (!bossBattle || bossBattle.result) { return; }
    bossButtons(false);
    bossBattle = bossArt.battleTurn(bossBattle, stance, bossRng);
    document.getElementById("boss-log").textContent =
      bossArt.describeTurn(bossBattle, lastState && lastState.name);
    var c = bossBattle.last;
    var steps = [{ reveal: true }];
    if (c.toBoss > 0) { steps.push({ reveal: true, flash: "boss" }); }
    if (c.toPet > 0) { steps.push({ reveal: true, flash: "pet" }); }
    if (c.petHeal > 0) { steps.push({ reveal: true, sparkle: "pet" }); }
    if (c.bossHeal > 0) { steps.push({ reveal: true, sparkle: "boss" }); }
    if (c.overtime > 0) { steps.push({ reveal: true, flash: "pet" }); }
    playBossSteps(steps, function () {
      if (bossBattle.result) {
        bossTimer = setTimeout(function () { bossTimer = null; endBossBattle(bossBattle.result); }, 900);
      } else {
        bossButtons(true);
      }
    });
  }

  /** Show the reveal, then each hit or heal in turn, then call done(). */
  function playBossSteps(steps, done) {
    if (REDUCED_MOTION) { drawBossScene({ reveal: true }); done(); return; }
    var i = 0;
    function next() {
      if (i >= steps.length) { drawBossScene({ reveal: true }); bossTimer = null; done(); return; }
      var s = steps[i];
      drawBossScene({ reveal: s.reveal, flash: s.flash || null, sparkle: s.sparkle || null, frame: i % 2 });
      i++;
      bossTimer = setTimeout(next, BOSS_HIT_MS);
    }
    next();
  }

  function endBossBattle(result) {
    var name = bossBattle ? bossBattle.bossName : "the boss";
    mgClear();
    showMgPanel("mg-result");
    document.getElementById("mg-result-text").textContent =
      result === "win" ? "You defeated " + name + "!" : name + " won this time - it'll be waiting.";
    bossBattle = null;
    sendPlayResult("boss_battle", result);
  }

  if (!bossArt) { document.getElementById("btn-mg-boss").classList.add("hidden"); }

  // ── Blackjack (replaces Coin Flip for Stu) ────────────────────────────────

  var BJ_RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  var BJ_SUITS = ["♠", "♥", "♦", "♣"];
  var BJ_DEALER_STEP_MS = 600;
  var bjDeck = [], bjPlayer = [], bjDealer = [], bjHideHole = true;

  /** Whether this pet's Coin Flip button plays Blackjack instead. */
  function playsBlackjack(state) {
    return !!(state && state.spriteType === "stu" && customCharBySpriteType && customCharBySpriteType("stu"));
  }

  document.getElementById("btn-bj-hit").addEventListener("click", function () { handleBJHit(); });
  document.getElementById("btn-bj-stand").addEventListener("click", function () { handleBJStand(); });

  function bjButtons(enabled) {
    document.getElementById("btn-bj-hit").disabled = !enabled;
    document.getElementById("btn-bj-stand").disabled = !enabled;
  }

  /** Redraw the table and the screen-reader / text summary of both hands. */
  function drawBJ() {
    var you = mgArt ? mgArt.blackjackTotal(bjPlayer) : 0;
    var dealer = bjHideHole ? "?" : (mgArt ? mgArt.blackjackTotal(bjDealer) : 0);
    document.getElementById("bj-hands").textContent = "You " + you + " · Dealer " + dealer;
    if (!mgBegin()) { return; }
    mgArt.drawBlackjackTable(mgCtx, mgCanvas.width, mgCanvas.height, bjDealer, bjPlayer, bjHideHole);
  }

  function startBlackjackGame() {
    if (!mgArt) { startCoinFlipGame(); return; }
    bjDeck = [];
    for (var s = 0; s < BJ_SUITS.length; s++) {
      for (var r = 0; r < BJ_RANKS.length; r++) { bjDeck.push({ rank: BJ_RANKS[r], suit: BJ_SUITS[s] }); }
    }
    for (var i = bjDeck.length - 1; i > 0; i--) {             // Fisher–Yates shuffle
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = bjDeck[i]; bjDeck[i] = bjDeck[j]; bjDeck[j] = tmp;
    }
    bjPlayer = [bjDeck.pop(), bjDeck.pop()];
    bjDealer = [bjDeck.pop(), bjDeck.pop()];
    bjHideHole = true;
    document.getElementById("bj-feedback").textContent = "";
    showMgPanel("mg-blackjack");
    drawBJ();
    // A natural on either side ends the round straight away
    if (mgArt.blackjackTotal(bjPlayer) === 21 || mgArt.blackjackTotal(bjDealer) === 21) {
      bjButtons(false);
      bjHideHole = false;
      bjTimer = setTimeout(function () { bjTimer = null; drawBJ(); finishBlackjack(); }, BJ_DEALER_STEP_MS);
      return;
    }
    bjButtons(true);
  }

  function handleBJHit() {
    bjPlayer.push(bjDeck.pop());
    drawBJ();
    var total = mgArt.blackjackTotal(bjPlayer);
    if (total > 21) {
      bjButtons(false);
      bjHideHole = false;
      drawBJ();
      finishBlackjack();
    } else if (total === 21) {
      handleBJStand();
    }
  }

  /** Dealer reveals the hole card and draws to 17, one card per step. */
  function handleBJStand() {
    bjButtons(false);
    bjHideHole = false;
    drawBJ();
    function dealerStep() {
      bjTimer = null;
      if (mgArt.blackjackTotal(bjDealer) < 17) {
        bjDealer.push(bjDeck.pop());
        drawBJ();
        if (REDUCED_MOTION) { dealerStep(); } else { bjTimer = setTimeout(dealerStep, BJ_DEALER_STEP_MS); }
        return;
      }
      finishBlackjack();
    }
    if (REDUCED_MOTION) { dealerStep(); } else { bjTimer = setTimeout(dealerStep, BJ_DEALER_STEP_MS); }
  }

  function finishBlackjack() {
    var result = mgArt.blackjackOutcome(bjPlayer, bjDealer);
    var you = mgArt.blackjackTotal(bjPlayer), dealer = mgArt.blackjackTotal(bjDealer);
    document.getElementById("bj-feedback").textContent =
        result === "win"  ? "✓ " + (dealer > 21 ? "Dealer busts!" : you + " beats " + dealer + "!") + " You win!"
      : result === "push" ? "Push — " + you + " each."
      : "✗ " + (you > 21 ? "Bust!" : dealer + " beats " + you + ".") + " Dealer wins.";
    if (result === "win") {
      spriteCanvas.classList.add("anim-jump");
      spriteCanvas.addEventListener("animationend", function onAnimEnd() {
        spriteCanvas.classList.remove("anim-jump");
        spriteCanvas.removeEventListener("animationend", onAnimEnd);
      });
    }
    bjTimer = setTimeout(function () {
      bjTimer = null;
      endBlackjackGame(result);
    }, 1400);
  }

  function endBlackjackGame(result) {
    mgClear();
    showMgPanel("mg-result");
    document.getElementById("mg-result-text").textContent =
        result === "win"  ? "You won at Blackjack!"
      : result === "push" ? "Blackjack was a push."
      : "You lost at Blackjack.";
    sendPlayResult("blackjack", result);
  }

  // ── Dog games: Fetch (replaces Coin Flip) and Tug-of-War (replaces Left / Right) ──

  /** Whether this pet plays the dog's games instead of Coin Flip and Left / Right. */
  function playsDogGames(state) {
    return !!(state && state.spriteType === "dog");
  }

  // Both dog games play out on the pet's own stage: the animation loop moves
  // the dog with stageGamePose() and draws the ball or rope with drawStageGame().
  var stageGame = null;

  var fetchCaught;

  document.getElementById("btn-fetch-left").addEventListener("click",  function () { handleFetchThrow("left"); });
  document.getElementById("btn-fetch-right").addEventListener("click", function () { handleFetchThrow("right"); });

  function fetchButtons(enabled) {
    document.getElementById("btn-fetch-left").disabled  = !enabled;
    document.getElementById("btn-fetch-right").disabled = !enabled;
  }

  /** Drop old speech (an earlier attention call) so it doesn't pop up mid-game. */
  function clearStageBubbles() {
    bubbleQueue = [];
    if (activeBubble && !petIsSleeping) { activeBubble = null; }
  }

  function startFetchGame() {
    if (!mgArt) { startCoinFlipGame(); return; }
    mgClear();
    clearStageBubbles();
    showMgPanel("mg-fetch");
    document.getElementById("fetch-feedback").textContent = "";
    fetchButtons(true);
  }

  /** One throw: the dog guesses a side, and it's a win if it guessed right. */
  function handleFetchThrow(choice) {
    fetchButtons(false);
    var dogDir = Math.random() < 0.5 ? "left" : "right";
    fetchCaught = dogDir === choice;
    function finish() {
      document.getElementById("fetch-feedback").textContent = fetchCaught
        ? "\u2713 It ran the right way and caught it!"
        : "\u2717 It ran the wrong way and came back empty-handed.";
      bjTimer = setTimeout(function () { bjTimer = null; endFetchGame(); }, REDUCED_MOTION ? 900 : 800);
    }
    if (REDUCED_MOTION) { finish(); return; }
    document.getElementById("fetch-feedback").textContent = "Throwing " + choice + "...";
    // The plan is built on the next frame, where the stage size is known
    stageGame = { kind: "fetch", throwDir: choice, dogDir: dogDir, plan: null, startMs: 0, onDone: finish };
    boostAnim();
  }

  function endFetchGame() {
    var result = fetchCaught ? "win" : "lose";
    mgClear();
    showMgPanel("mg-result");
    document.getElementById("mg-result-text").textContent =
      result === "win" ? "You won Fetch!" : "You lost Fetch.";
    sendPlayResult("fetch", result);
  }

  var TUG_ROUNDS = 3;
  var TUG_MOVE_MS = 700;
  var tugRound, tugScore;

  document.getElementById("btn-tug-pull").addEventListener("click", function () { handleTugChoice("pull"); });
  document.getElementById("btn-tug-hold").addEventListener("click", function () { handleTugChoice("hold"); });

  function tugButtons(enabled) {
    document.getElementById("btn-tug-pull").disabled = !enabled;
    document.getElementById("btn-tug-hold").disabled = !enabled;
  }

  function updateTugScore() {
    document.getElementById("tug-score").textContent =
      "Round " + Math.min(tugRound + 1, TUG_ROUNDS) + " / " + TUG_ROUNDS + "   You: " + tugScore + "   Dog: " + (tugRound - tugScore);
  }

  function startTugGame() {
    if (!mgArt) { startLeftRightGame(); return; }
    mgClear();
    clearStageBubbles();
    tugRound = 0;
    tugScore = 0;
    stageGame = { kind: "tug", from: 0, to: 0, startMs: 0, dogPulls: false };
    boostAnim();
    document.getElementById("tug-feedback").textContent = "";
    showMgPanel("mg-tug");
    updateTugScore();
    tugButtons(true);
  }

  /** Hold beats a pull and Pull beats a rest. */
  function tugWon(choice, dogMove) {
    return (choice === "hold") === (dogMove === "pull");
  }

  function handleTugChoice(choice) {
    tugButtons(false);
    var dogMove = Math.random() < 0.5 ? "pull" : "rest";
    var won = tugWon(choice, dogMove);
    if (won) { tugScore++; }
    var marker = stageGame ? stageGame.to : 0;
    stageGame = { kind: "tug", from: marker, to: marker + (won ? 1 : -1),
                  startMs: performance.now(), dogPulls: dogMove === "pull" };
    boostAnim();
    document.getElementById("tug-feedback").textContent = dogMove === "pull"
      ? (won ? "\u2713 It pulled and you held on - you gained ground!" : "\u2717 It pulled too - it dragged the rope its way.")
      : (won ? "\u2713 It rested and you pulled - you gained ground!" : "\u2717 It rested and the rope slid its way.");
    bjTimer = setTimeout(function () {
      bjTimer = null;
      tugRound++;
      if (tugRound < TUG_ROUNDS) {
        document.getElementById("tug-feedback").textContent = "";
        updateTugScore();
        tugButtons(true);
      } else {
        endTugGame();
      }
    }, REDUCED_MOTION ? 900 : TUG_MOVE_MS + 900);
  }

  function endTugGame() {
    // Scored from the dog's side: the pet gets the winner's reward when it wins
    var dogRounds = TUG_ROUNDS - tugScore;
    var result = dogRounds >= 2 ? "win" : "lose";
    var name = (lastState && lastState.name) || "Your dog";
    mgClear();
    showMgPanel("mg-result");
    document.getElementById("mg-result-text").textContent =
      result === "win"
        ? name + " won Tug-of-War! \uD83D\uDC15 (" + dogRounds + "/" + TUG_ROUNDS + " rounds)"
        : "You won Tug-of-War (" + tugScore + "/" + TUG_ROUNDS + " rounds). " + name + " wants a rematch.";
    sendPlayResult("tug_of_war", result);
  }

  // ── Kangaroo game: Boxing (replaces Left / Right) ─────────────────────────
  // A second kangaroo hops onto the stage; first to two rounds wins the bout.

  /** Whether this pet boxes instead of playing Left / Right (Skippy the kangaroo). */
  function playsBoxing(state) {
    return !!(state && state.spriteType === "kangaroo");
  }

  var BOX_WINS_NEEDED = 2;
  var BOX_ROUNDS = 3;
  var boxRound, boxScore, boxOppScore;

  document.getElementById("btn-box-jab").addEventListener("click",   function () { handleBoxingChoice("jab"); });
  document.getElementById("btn-box-dodge").addEventListener("click", function () { handleBoxingChoice("dodge"); });

  function boxButtons(enabled) {
    document.getElementById("btn-box-jab").disabled   = !enabled;
    document.getElementById("btn-box-dodge").disabled = !enabled;
  }

  function updateBoxScore() {
    document.getElementById("box-score").textContent =
      "Round " + Math.min(boxRound + 1, BOX_ROUNDS) + " / " + BOX_ROUNDS + "   You: " + boxScore + "   Them: " + boxOppScore;
  }

  function startBoxingGame() {
    if (!mgArt) { startLeftRightGame(); return; }
    mgClear();
    clearStageBubbles();
    boxRound = 0;
    boxScore = 0;
    boxOppScore = 0;
    // The opponent is the same kind of kangaroo, awake and in its plain mood
    stageGame = { kind: "boxing", phase: "enter", startMs: performance.now(),
                  yourMove: null, oppMove: null, won: false,
                  oppState: Object.assign({}, lastState, { sleeping: false, displayMood: null }) };
    boostAnim(performance.now() + mgArt.BOX_ENTER_MS);
    document.getElementById("box-feedback").textContent = "Righto, gloves up!";
    showMgPanel("mg-boxing");
    updateBoxScore();
    boxButtons(false);
    bjTimer = setTimeout(function () {
      bjTimer = null;
      if (stageGame) { stageGame.phase = "guard"; }
      document.getElementById("box-feedback").textContent = "You wouldn't, would ya?";
      boxButtons(true);
    }, REDUCED_MOTION ? 0 : mgArt.BOX_ENTER_MS);
  }

  function boxingFeedback(choice, oppMove, won) {
    if (choice === "dodge") {
      return won ? "\u2713 You dodged their jab!"
                 : "\u2717 You both dodged - they were quicker.";
    }
    if (oppMove === "jab") {
      return won ? "\u2713 Your jab landed first."
                 : "\u2717 Their jab landed first.";
    }
    return won ? "\u2713 They tried to dodge, but your jab landed."
               : "\u2717 They dodged and countered.";
  }

  function handleBoxingChoice(choice) {
    boxButtons(false);
    var oppMove = Math.random() < 0.5 ? "jab" : "dodge";
    var won = mgArt.boxingRoundWon(choice, oppMove, Math.random);
    if (won) { boxScore++; } else { boxOppScore++; }
    if (stageGame) {
      stageGame.phase = "round";
      stageGame.startMs = performance.now();
      stageGame.yourMove = choice;
      stageGame.oppMove = oppMove;
      stageGame.won = won;
    }
    boostAnim(performance.now() + mgArt.BOX_MOVE_MS);
    document.getElementById("box-feedback").textContent = boxingFeedback(choice, oppMove, won);
    bjTimer = setTimeout(function () {
      bjTimer = null;
      boxRound++;
      if (boxScore < BOX_WINS_NEEDED && boxOppScore < BOX_WINS_NEEDED) {
        if (stageGame) { stageGame.phase = "guard"; }
        document.getElementById("box-feedback").textContent = "";
        updateBoxScore();
        boxButtons(true);
        return;
      }
      if (!stageGame || REDUCED_MOTION) { endBoxingGame(); return; }
      // The bout's over: the opponent hops back off before the result
      stageGame.phase = "exit";
      stageGame.startMs = performance.now();
      boostAnim(performance.now() + mgArt.BOX_EXIT_MS);
      bjTimer = setTimeout(function () { bjTimer = null; endBoxingGame(); }, mgArt.BOX_EXIT_MS);
    }, REDUCED_MOTION ? 900 : mgArt.BOX_MOVE_MS + 900);
  }

  function endBoxingGame() {
    var result = boxScore >= BOX_WINS_NEEDED ? "win" : "lose";
    var name = (lastState && lastState.name) || "Your kangaroo";
    var tally = boxScore + "-" + boxOppScore;
    mgClear();
    showMgPanel("mg-result");
    document.getElementById("mg-result-text").textContent =
      result === "win"
        ? name + " won the bout! \uD83E\uDD4A (" + tally + ")"
        : name + " copped it (" + tally + ").";
    sendPlayResult("boxing", result);
  }

  // ── Laser Pointer (the cat's Left / Right, played on the pet stage) ──────
  // A red dot sweeps along the floor; pounce when it's right under the cat.
  // Three tries, first to two catches; each try is quicker and tighter.

  function playsLaser(state) {
    return !!(state && state.spriteType === "cat");
  }

  var laserTry, laserCatches, laserMisses;
  // The cat plays from wherever it's standing: its x when the game starts, and its middle (set each frame)
  var laserHomeX = null, laserCatX = 0;

  document.getElementById("btn-laser-pounce").addEventListener("click", function () { handleLaserPounce(false); });

  function updateLaserScore() {
    document.getElementById("laser-score").textContent =
      "Try " + Math.min(laserTry + 1, mgArt.LASER_ROUNDS) + " / " + mgArt.LASER_ROUNDS +
      "   Caught: " + laserCatches + "   Missed: " + laserMisses;
  }

  function startLaserGame() {
    // The dot has to move, so reduced motion keeps the plain Left / Right
    if (!mgArt || REDUCED_MOTION) { startLeftRightGame(); return; }
    mgClear();
    clearStageBubbles();
    laserTry = 0;
    laserCatches = 0;
    laserMisses = 0;
    laserHomeX = petX;
    showMgPanel("mg-laser");
    document.getElementById("laser-feedback").textContent = "Pounce when the dot's right under your nose!";
    startLaserTry();
  }

  function startLaserTry() {
    var diff = mgArt.laserRound(laserTry, Math.random);
    stageGame = { kind: "laser", phase: "chase", startMs: performance.now(), speed: diff.speed, window: diff.window,
                  offset: Math.random() * Math.PI * 2, pounceMs: 0, dotAt: 0, caught: false };
    boostAnim(performance.now() + mgArt.LASER_ROUND_MS);
    document.getElementById("btn-laser-pounce").disabled = false;
    updateLaserScore();
    // Wait too long and the dot gets away
    bjTimer = setTimeout(function () { bjTimer = null; handleLaserPounce(true); }, mgArt.LASER_ROUND_MS);
  }

  function handleLaserPounce(tooSlow) {
    if (!stageGame || stageGame.kind !== "laser" || stageGame.phase !== "chase") { return; }
    if (bjTimer !== null) { clearTimeout(bjTimer); bjTimer = null; }
    document.getElementById("btn-laser-pounce").disabled = true;
    var now = performance.now();
    var W = spriteCanvas.width;
    var dotX = mgArt.laserDotX(now - stageGame.startMs, stageGame.speed, W, stageGame.offset);
    var caught = !tooSlow && mgArt.laserCaught(dotX, laserCatX, stageGame.window * W);
    if (caught) { laserCatches++; } else { laserMisses++; }
    stageGame.phase = "pounce";
    stageGame.pounceMs = now;
    stageGame.dotAt = dotX;
    stageGame.caught = caught;
    boostAnim(now + mgArt.LASER_POUNCE_MS + 1000);
    document.getElementById("laser-feedback").textContent =
      tooSlow ? "✗ The dot got bored and wandered off."
      : caught ? "✓ Got it! Under the paw."
      : "✗ Missed - it zipped away.";
    updateLaserScore();
    bjTimer = setTimeout(function () {
      bjTimer = null;
      laserTry++;
      if (laserCatches < mgArt.LASER_WINS_NEEDED && laserMisses <= mgArt.LASER_ROUNDS - mgArt.LASER_WINS_NEEDED) {
        document.getElementById("laser-feedback").textContent = "";
        startLaserTry();
        return;
      }
      endLaserGame();
    }, mgArt.LASER_POUNCE_MS + 900);
  }

  function endLaserGame() {
    var result = laserCatches >= mgArt.LASER_WINS_NEEDED ? "win" : "lose";
    var name = (lastState && lastState.name) || "Your cat";
    var tally = laserCatches + "-" + laserMisses;
    mgClear();
    showMgPanel("mg-result");
    document.getElementById("mg-result-text").textContent =
      result === "win"
        ? name + " caught the red dot! (" + tally + ")"
        : name + " lost the red dot (" + tally + "). It'll be back.";
    sendPlayResult("laser", result);
  }

  /** Where the laser dot is now: sweeping, under the paw, or zipping off after a miss. */
  function laserDotNow(game, nowMs) {
    var W = spriteCanvas.width;
    if (game.phase !== "pounce") { return mgArt.laserDotX(nowMs - game.startMs, game.speed, W, game.offset); }
    if (game.caught) { return game.dotAt; }
    return game.dotAt + (game.dotAt < laserCatX ? -1 : 1) * (nowMs - game.pounceMs) * 0.8;
  }

  // Where the kangaroo is actually drawn inside its sprite box ({left, right,
  // top, bottom}), so the boxers stand nose to nose and wear their gloves on
  // their paws whatever the stage. Measured once per stage, size and facing
  // from an offscreen render.
  var boxerBoundsCache = {};

  function boxerBounds(state, w, h, facingLeft) {
    var key = state.spriteType + "|" + state.stage + "|" + w + "|" + h + "|" + facingLeft;
    if (boxerBoundsCache[key]) { return boxerBoundsCache[key]; }
    var bounds = { left: 0, right: w, top: 0, bottom: h };
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    var ctx = c.getContext && c.getContext("2d");
    if (ctx && ctx.getImageData) {
      window.renderSpriteGrid(ctx, Object.assign({}, state, { sleeping: false, displayMood: null, resting: false }), 0, 0,
        facingLeft, 0, 0, STAGE_SCALES, weightWidthMultiplier, getPalette, spriteHeightRatio, quadrupedBellySagRows);
      var data = ctx.getImageData(0, 0, w, h).data;
      var l = w, r = -1, tp = h, bt = -1;
      for (var y = 0; y < h; y++) {
        for (var x = 0; x < w; x++) {
          if (data[(y * w + x) * 4 + 3] > 0) {
            if (x < l) { l = x; }
            if (x > r) { r = x; }
            if (y < tp) { tp = y; }
            if (y > bt) { bt = y; }
          }
        }
      }
      if (r >= l) { bounds = { left: l, right: r + 1, top: tp, bottom: bt + 1 }; }
    }
    boxerBoundsCache[key] = bounds;
    return bounds;
  }

  /** Boxing layout for this stage: both boxers' drawn bounds, pixel unit and home x. */
  function boxingLayout(W, w, h) {
    var petB = boxerBounds(lastState, w, h, false);
    var oppB = boxerBounds(lastState, w, h, true);
    var px = mgArt.boxingPx(petB);
    return { petB: petB, oppB: oppB, px: px, homes: mgArt.boxingHomes(W, petB, oppB, px) };
  }

  /** How far (0..1) the current Boxing phase has got. */
  function boxingPhaseT(game, nowMs) {
    if (REDUCED_MOTION || game.phase === "guard") { return 1; }
    var ms = game.phase === "enter" ? mgArt.BOX_ENTER_MS : game.phase === "exit" ? mgArt.BOX_EXIT_MS : mgArt.BOX_MOVE_MS;
    return Math.min(1, (nowMs - game.startMs) / ms);
  }

  /**
   * Where the dog stands during a stage game, for the animation loop.
   * Returns null when no game is moving it.
   */
  function stageGamePose(game, nowMs, bWidth, minX, maxX) {
    var W = spriteCanvas.width;
    if (game.kind === "laser") {
      // The cat crouches where it stands watching the dot, pounces, then pads back
      var lHome = Math.max(minX, Math.min(maxX, laserHomeX === null ? Math.round((W - bWidth) / 2) : laserHomeX));
      laserCatX = lHome + bWidth / 2;
      var lLeft = laserDotNow(game, nowMs) < laserCatX;
      if (game.phase !== "pounce") { return { x: lHome, left: lLeft, ball: false, moving: false, done: false }; }
      var lMs   = nowMs - game.pounceMs;
      var arc   = mgArt.laserPounceArc(lMs / mgArt.LASER_POUNCE_MS);
      var reach = (game.dotAt - laserCatX) * (game.caught ? 1 : 0.6);
      var back  = Math.max(0, Math.min(1, (lMs - mgArt.LASER_POUNCE_MS - 500) / 400));
      // Faces the dot for the pounce, then turns round to pad back to where it was
      var padBack = back > 0 && reach !== 0;
      return { x: Math.max(minX, Math.min(maxX, lHome + reach * arc.f * (1 - back))),
               left: padBack ? game.dotAt > laserCatX : game.dotAt < laserCatX,
               ball: false, moving: back > 0 && back < 1, done: false, dy: arc.dy * bWidth * 0.3 };
    }
    if (game.kind === "boxing") {
      // Your kangaroo squares up left of centre, nose to nose with the opponent
      var bl = boxingLayout(W, bWidth, petBoxHeight(lastState, bWidth));
      var bp = game.phase === "round" && !REDUCED_MOTION
        ? mgArt.boxingPose(game.yourMove, !game.won, boxingPhaseT(game, nowMs))
        : { dx: 0 };
      return { x: bl.homes.pet + bp.dx * bl.px, left: false, ball: false, moving: false, done: false };
    }
    if (game.kind === "fetch") {
      if (!game.plan) {
        game.startMs = nowMs;
        game.plan = mgArt.fetchPlan(Math.max(minX, Math.min(maxX, petX)), -bWidth - 8, W + 8,
                                    game.throwDir, game.dogDir, petFacingLeft);
      }
      var p = mgArt.planPose(game.plan, nowMs - game.startMs);
      if (p.done && game.onDone) { var cb = game.onDone; game.onDone = null; cb(); }
      return p;
    }
    var home = Math.round((W - bWidth) / 2);
    var step = Math.max(6, Math.round(W * 0.09));
    var t = REDUCED_MOTION ? 1 : Math.min(1, (nowMs - game.startMs) / TUG_MOVE_MS);
    var m = game.from + (game.to - game.from) * t;
    // A pulling dog leans back first, then the rope gives one way or the other
    var lean = (game.dogPulls && t < 1) ? Math.sin(t * Math.PI) * 3 : 0;
    return { x: Math.max(minX, Math.min(maxX, home - m * step + lean)), left: true,
             ball: false, moving: t < 1 && game.from !== game.to, done: false };
  }

  /** The thrown ball, the ball in the dog's mouth or the tug rope, drawn on the stage. */
  function drawStageGame(game, box, facingLeft, nowMs, floorY) {
    var px = Math.max(2, Math.round(box.w / 14));
    var ballW = mgArt.BALL_SIZE * px;
    var mouthY = Math.round(box.y + box.h * 0.45);
    if (game.kind === "fetch" && game.plan) {
      var ms = nowMs - game.startMs;
      var startX = game.plan.home + box.w / 2;
      var endX = game.throwDir === "left" ? -ballW - 4 : spriteCanvas.width + 4;
      var flight = mgArt.fetchBallPose(ms, startX, mouthY, endX, Math.max(20, floorY * 0.7));
      if (flight) { mgArt.drawBall(spriteCtx, Math.round(flight.x - ballW / 2), Math.round(flight.y), px); }
      var pose = mgArt.planPose(game.plan, ms);
      if (pose.ball) {
        var bx = facingLeft ? box.x - Math.round(ballW / 2) : box.x + box.w - Math.round(ballW / 2);
        mgArt.drawBall(spriteCtx, bx, mouthY, px);
      }
    } else if (game.kind === "tug") {
      var t = REDUCED_MOTION ? 1 : Math.min(1, (nowMs - game.startMs) / TUG_MOVE_MS);
      var m = game.from + (game.to - game.from) * t;
      mgArt.drawTugRope(spriteCtx, 0, box.x + px, mouthY, px, m);
    } else if (game.kind === "boxing") {
      drawBoxingStage(game, box, nowMs, floorY);
    } else if (game.kind === "laser") {
      // The dot on the floor (over the paw once caught), with a faint beam from
      // the pointer up at the top of the stage, and a POW for a catch
      var dpx  = Math.max(2, Math.round(box.w / 28));
      var dotX = laserDotNow(game, nowMs);
      var dotY = spriteCanvas.height - 12 - Math.round(mgArt.LASER_DOT_SIZE * dpx / 2) + dpx;
      mgArt.drawLaserDot(spriteCtx, dotX, dotY, dpx, nowMs, Math.round(spriteCanvas.width * 0.85));
      if (game.phase === "pounce" && game.caught && nowMs - game.pounceMs >= mgArt.LASER_POUNCE_MS) {
        mgArt.drawPow(spriteCtx, dotX, dotY - 5 * dpx, dpx);
      }
    }
  }

  /** The opponent kangaroo, both kangaroos' gloves and the POW on a landed punch. */
  function drawBoxingStage(game, box, nowMs, floorY) {
    var W = spriteCanvas.width;
    var bl = boxingLayout(W, box.w, box.h);
    var px = bl.px;
    var t = boxingPhaseT(game, nowMs);
    var inRound = game.phase === "round" && !REDUCED_MOTION;
    var op = mgArt.boxingOpponentPos(game.phase, t, bl.homes.opp, W + 8);
    var oppPose = inRound ? mgArt.boxingPose(game.oppMove, game.won, t) : { dx: 0, reach: 0 };
    var yourPose = inRound ? mgArt.boxingPose(game.yourMove, !game.won, t) : { reach: 0 };
    var oppX = Math.round(op.x - oppPose.dx * px);
    var oppY = Math.round(floorY + op.dy);
    drawBody(game.oppState, oppX, oppY, true, 0);

    var half = Math.round(mgArt.GLOVE_SIZE * px / 2);
    var yourPaw = mgArt.boxingPaw(bl.petB, false);
    var oppPaw  = mgArt.boxingPaw(bl.oppB, true);
    mgArt.drawBoxingGlove(spriteCtx, Math.round(box.x + yourPaw.x) - half + yourPose.reach * px,
                          Math.round(box.y + yourPaw.y) - half, px, mgArt.COLOURS.gloveBlue);
    mgArt.drawBoxingGlove(spriteCtx, Math.round(oppX + oppPaw.x) - half - oppPose.reach * px,
                          Math.round(oppY + oppPaw.y) - half, px, mgArt.COLOURS.gloveRed);
    // The round's loser takes the hit on the nose just after the exchange peaks
    if (inRound && t > 0.35 && t < 0.75) {
      var nose = game.won ? mgArt.boxingNose(bl.oppB, true) : mgArt.boxingNose(bl.petB, false);
      var nx = game.won ? oppX : box.x;
      var ny = game.won ? oppY : box.y;
      mgArt.drawPow(spriteCtx, Math.round(nx + nose.x), Math.round(ny + nose.y), px);
    }
  }

  // ── Canvas sizing ─────────────────────────────────────────────────────────

  // BASE_SIZE must match the value used in sprites.js renderSpriteGrid (96).
  // Using the same constant here ensures floorY, maxX, bWidth and all other
  // layout calculations agree with the actual pixel dimensions drawn on-canvas.
  var BASE_SIZE = 96;

  /**
   * Sync the canvas pixel buffer width to the container's CSS width.
   * Called on first render and whenever the sidebar is resized.
   */
  function resizeCanvas() {
    const container = spriteCanvas.parentElement;
    if (!container) { return; }
    const newWidth = Math.max(container.clientWidth, 64);
    if (spriteCanvas.width === newWidth) { return; }
    spriteCanvas.width = newWidth;
    // Do NOT reset petX here — the per-frame clamp (petX vs minX/maxX) already
    // keeps the pet in-bounds after a resize. Resetting to null recentres the
    // pet, which fired on every play/pat click because toggling the mini-game
    // overlay nudges the container width (e.g. scrollbar show/hide).
  }

  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(spriteCanvas.parentElement);
  }
  resizeCanvas();

  // ── Movement helpers ──────────────────────────────────────────────────────

  /**
   * Return the horizontal speed in px/s for the current state.
   * Returns 0 for sleeping, egg, or when a locking reaction is active.
   * @param {object} state
   * @returns {number}
   */
  function getSpeedPPS(state) {
    if (!state)              { return 0; }
    if (state.sleeping)      { return 0; }
    if (state.stage === "egg") { return 0; }
    if (state.sick)          { return (STAGE_BASE_SPEED_PPS[state.stage] || 0) * 0.05; }
    var base = STAGE_BASE_SPEED_PPS[state.stage] || 0;
    var mult = MOOD_MULTIPLIER[state.mood] || 1.0;
    return base * mult;
  }

  /**
   * Return the Y coordinate of the floor (top of the ground line area),
   * i.e. where the bottom of the pet's legs should sit.
   * @returns {number}
   */
  function getFloorY() {
    if (!lastState) { return spriteCanvas.height - 12; }
    var scale      = STAGE_SCALES[lastState.stage] || 0.5;
    var bSize      = Math.round(BASE_SIZE * petSizeMultiplier(lastState.spriteType, lastState.stage) * scale);
    var bWidth     = effectiveBWidth(lastState, bSize);
    var bHeight    = petBoxHeight(lastState, bWidth);
    // For overweight quadrupeds (not upright, not snake), belly-sag rows add to the effective height.
    var _gsType = lastState.spriteType || "classic";
    // Use SPRITE_GRID_META to detect non-quadruped types (v2 variable-grid aware).
    // Fall back to the hardcoded string check if SPRITE_GRID_META is unavailable.
    var _gsMeta = window.SPRITE_GRID_META && window.SPRITE_GRID_META[_gsType];
    var _gsRows = _gsMeta ? _gsMeta.rows : 32;
    var _gsIsQuad = _gsMeta
      ? (_gsMeta.rows <= _gsMeta.cols)   // quadrupeds are wider-than-tall grids
      : !(_gsType === "snake" || _gsType === "classic" || _gsType === "dragon" || _gsType === "tim" || _gsType === "stu");
    if (_gsIsQuad && _gsType !== "snake" && !window.spriteDrawsAsClassic(_gsType, lastState.stage)) {
      var sagCellH = Math.max(1, Math.round(bHeight / _gsRows));
      bHeight += quadrupedBellySagRows(lastState.weight || 50) * sagCellH;
    }
    return spriteCanvas.height - bHeight - 12;
  }

  /**
   * Push a reaction onto the queue.
   * @param {string} type
   * @param {number} nowMs  - performance.now() value
   * @param {number} [durationMs] - overrides REACTION_DURATIONS[type]
   */
  /** x of each of the (up to 3) floor poops on a stage W wide; drawEnvironment draws them here. */
  function pooFloorXs(W) {
    return [Math.round(W * 0.12), Math.round(W * 0.52), Math.round(W * 0.78)];
  }

  /**
   * Per-reaction memo for the Clean animation: where the poops were before the
   * clean (prevState still has them), the ground, and the side the broom
   * starts from (the side away from the pet).
   */
  function cleanMemo(prevState, petXNow) {
    var W = spriteCanvas.width, H = spriteCanvas.height;
    var n = Math.min((prevState && prevState.poops) || 0, 3);
    var xs = pooFloorXs(W).slice(0, n).map(function (x) { return x + 3 * POO_SCALE; });
    return { pooXs: xs, pooY: H - 12 - 7 * POO_SCALE, floorY: H - 12, done: {},
             fromLeft: petXNow === null || petXNow === undefined ? true : petXNow > W / 2 };
  }

  function pushReaction(type, nowMs, durationMs) {
    var dur = durationMs || REACTION_DURATIONS[type];
    if (!dur) { return; }
    reactionQueue.push({
      type:       type,
      startMs:    nowMs,
      durationMs: dur,
    });
    boostAnim(nowMs + dur);
  }

  // ── Evolution reveal ──────────────────────────────────────────────────────
  // When the pet grows into its next stage (every step except the egg
  // hatching), the sidebar keeps showing the old form, glowing, and covers
  // every control until the user clicks, so they get to watch it evolve.
  // The engine has already evolved the pet; only the display waits.

  var evolutionOverlay = document.getElementById("evolution-overlay");
  var evolutionPromptTitle = document.getElementById("evolution-prompt-title");
  var btnEvolve = document.getElementById("btn-evolve");
  var gameScreenEl = document.getElementById("game-screen");
  /** @type {{ look: object, to: string, state: object, mealsGiven: number } | null} */
  var evolutionReveal = null;

  /** Stage named by the first evolved_to_* event, or null. */
  function evolvedToStage(events) {
    for (var i = 0; i < events.length; i++) {
      if (events[i].indexOf("evolved_to_") === 0) { return events[i].slice("evolved_to_".length); }
    }
    return null;
  }

  function setEvolutionOverlay(show, name) {
    if (!evolutionOverlay) { return; }
    evolutionOverlay.classList.toggle("hidden", !show);
    if (gameScreenEl) { gameScreenEl.inert = show; }
    if (show) {
      if (evolutionPromptTitle) { evolutionPromptTitle.textContent = "✨ " + (name || "Your pet") + " is evolving!"; }
      if (btnEvolve) { btnEvolve.focus(); }
    }
  }

  /**
   * Hold an evolution for the reveal. Returns the state to render: while the
   * reveal waits, the new state wearing the old stage's look, minus the
   * evolved_to_* event (it plays when the user clicks).
   */
  function holdForEvolutionReveal(state, mealsGiven) {
    // A death or a different pet (new game) drops any waiting reveal
    if (!state || !state.alive ||
        (evolutionReveal && evolutionReveal.state.spawnedAt !== state.spawnedAt)) {
      if (evolutionReveal) { evolutionReveal = null; setEvolutionOverlay(false); }
      if (!state || !state.alive) { return state; }
    }
    var events = state.events || [];
    var to = evolvedToStage(events);
    if (!evolutionReveal && to && to !== "baby" && currentScreen === "game" &&
        lastState && lastState.alive && lastState.stage !== to) {
      evolutionReveal = {
        look: { stage: lastState.stage, character: lastState.character, sprite: lastState.sprite },
        to: to, state: state, mealsGiven: mealsGiven,
      };
      setEvolutionOverlay(true, state.name);
    }
    if (!evolutionReveal) { return state; }
    evolutionReveal.state = state;
    evolutionReveal.mealsGiven = mealsGiven;
    return Object.assign({}, state, evolutionReveal.look, {
      events: events.filter(function (e) { return e.indexOf("evolved_to_") !== 0; }),
    });
  }

  /** The user clicked: drop the old look and play the evolution. */
  function confirmEvolutionReveal() {
    if (!evolutionReveal) { return; }
    var r = evolutionReveal;
    evolutionReveal = null;
    setEvolutionOverlay(false);
    renderState(Object.assign({}, r.state, { events: ["evolved_to_" + r.to] }), r.mealsGiven, latestHighScore);
  }

  if (evolutionOverlay) {
    evolutionOverlay.addEventListener("click", confirmEvolutionReveal);
  }

  // ── Naming after hatch ──────────────────────────────────────────────────
  // The egg keeps its animal a secret, so the pet is named once it hatches:
  // while state.nameChosen is false (a new pet that has hatched) a prompt
  // covers the sidebar until the player names it. It waits for the hatch
  // animation to finish. Old saves count as named.

  var namingOverlay = document.getElementById("naming-overlay");
  var namingForm    = document.getElementById("naming-form");
  var namingInput   = document.getElementById("naming-input");
  var namingTitle   = document.getElementById("naming-title");
  /** spawnedAt of the pet the prompt is showing for (or waiting to show for), or null. */
  var namingFor     = null;
  var namingTimer   = null;

  /** True while this pet has hatched but hasn't been named yet. */
  function needsNaming(state) {
    return !!(state && state.alive && state.stage !== "egg" && state.nameChosen === false);
  }

  function setNamingOverlay(show, state) {
    if (!namingOverlay) { return; }
    namingOverlay.classList.toggle("hidden", !show);
    if (gameScreenEl) { gameScreenEl.inert = show || !!evolutionReveal; }
    if (!show) { return; }
    var cc = customCharBySpriteType ? customCharBySpriteType(state.spriteType) : null;
    var animal = (cc && cc.characterLabel) ? cc.characterLabel
      : (state.spriteType && state.spriteType !== "classic") ? state.spriteType : "";
    if (namingTitle) { namingTitle.textContent = animal ? "🐣 It's a " + animal.toLowerCase() + "!" : "🐣 Your egg hatched!"; }
    if (namingInput) { namingInput.value = state.name || ""; namingInput.focus(); namingInput.select(); }
  }

  /** Show, delay or hide the naming prompt for this state (called from renderState). */
  function updateNamingPrompt(state) {
    if (!needsNaming(state) || currentScreen !== "game") {
      if (namingTimer !== null) { clearTimeout(namingTimer); namingTimer = null; }
      if (namingFor !== null) { namingFor = null; setNamingOverlay(false); }
      return;
    }
    if (namingFor === state.spawnedAt) { return; }   // already showing / waiting
    namingFor = state.spawnedAt;
    var justHatched = (state.events || []).indexOf("evolved_to_baby") !== -1 && !REDUCED_MOTION;
    if (!justHatched) { setNamingOverlay(true, state); return; }
    namingTimer = setTimeout(function () {
      namingTimer = null;
      if (namingFor === state.spawnedAt && needsNaming(lastState)) { setNamingOverlay(true, lastState); }
    }, REACTION_DURATIONS.hatched + 300);
  }

  if (namingForm) {
    namingForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = namingInput ? namingInput.value.trim() : "";
      vscode.postMessage({ command: "rename", name: name || (lastState && lastState.name) || "" });
      setNamingOverlay(false);
      // namingFor stays set until the renamed state arrives, so it doesn't reopen
    });
  }

  // ── Speech bubble ─────────────────────────────────────────────────────────

  /**
   * Queue a speech bubble above the pet.
   * Calling this while a bubble is already showing replaces it immediately.
   * The bubble stays visible for 6 s then fades out over 0.5 s.
   * @param {string} text
   * @param {string} [kind] - "usage" for the AI-usage report (the pet holds a device)
   */
  function showBubble(text, kind) {
    var now = performance.now();
    activeBubble = {
      text:       text,
      kind:       kind || null,
      startMs:    now,
      fadeOutMs:  now + BUBBLE_HOLD_MS,   // begin fade after 6 s
      fadeDurMs:  BUBBLE_FADE_MS,         // fade-out duration in ms
    };
    boostAnim();
  }

  /**
   * Opacity of a bubble at nowMs: 1 while held, falling to 0 over the fade,
   * 0 once it has gone. Persistent bubbles (fadeOutMs = Infinity) stay at 1.
   */
  function bubbleAlpha(bubble, nowMs) {
    if (!bubble) { return 0; }
    if (bubble.fadeOutMs === Infinity) { return 1; }
    var elapsed   = nowMs - bubble.startMs;
    var fadeStart = bubble.fadeOutMs - bubble.startMs;
    if (elapsed >= fadeStart + bubble.fadeDurMs) { return 0; }
    if (elapsed > fadeStart) { return 1 - (elapsed - fadeStart) / bubble.fadeDurMs; }
    return 1;
  }

  // Queue an attention-call bubble instead of overriding the current one.
  // Only one pending entry is kept — ticking the same attention call many
  // times should not stack messages, so later text simply replaces earlier.
  function queueBubble(text) {
    if (!activeBubble) {
      showBubble(text);
    } else {
      bubbleQueue[0] = text;
    }
  }

  /**
   * Wrap text to fit inside maxWidth using the current canvas context font.
   * Returns an array of lines.
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} text
   * @param {number} maxWidth
   * @returns {string[]}
   */
  function wrapBubbleText(ctx, text, maxWidth) {
    var words = text.split(" ");
    var lines = [];
    var current = "";
    for (var i = 0; i < words.length; i++) {
      var test = current ? current + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = words[i];
      } else {
        current = test;
      }
    }
    if (current) { lines.push(current); }
    return lines;
  }

  /**
   * Draw the active speech bubble above the pet at (petCx, petTopY).
   * Call this from the animation loop after the pet body has been drawn.
   * Also used by drawStaticPet (reduced-motion mode).
   *
   * @param {number} petCx   — horizontal centre of the pet sprite (canvas px)
   * @param {number} petTopY — top edge of the pet sprite (canvas px)
   * @param {number} nowMs   — performance.now()
   * @param {number} [clearance] — extra gap above the head for z's / hearts (emojiClearance)
   * @param {number} [petHalfW]  — half the pet's width; lets the bubble sit beside a pet with no room above
   */
  function drawSpeechBubble(petCx, petTopY, nowMs, clearance, petHalfW) {
    if (!activeBubble) { return; }

    // Persistent bubbles (e.g. sleep) stay at full alpha and are never cleared here
    var alpha = bubbleAlpha(activeBubble, nowMs);
    if (alpha <= 0) {
      // Fully faded — clear and show any queued attention-call bubble
      activeBubble = null;
      if (bubbleQueue.length > 0) {
        var _q = bubbleQueue.shift();
        if (typeof _q === "string") { showBubble(_q); } else { showBubble(_q.text, _q.kind); }
      }
      return;
    }

    var PAD_X    = 8;
    var PAD_Y    = 6;
    var TAIL_H   = 6;   // triangle tail height
    var TAIL_W   = 8;   // half-width of the tail base
    var FONT     = "10px monospace";
    var MAX_W    = Math.min(spriteCanvas.width - 8, 160);
    var LINE_H   = 13;

    spriteCtx.save();
    spriteCtx.globalAlpha = alpha;
    spriteCtx.font = FONT;

    var lines = wrapBubbleText(spriteCtx, activeBubble.text, MAX_W - PAD_X * 2);

    var boxW = 0;
    for (var i = 0; i < lines.length; i++) {
      var lw = spriteCtx.measureText(lines[i]).width;
      if (lw > boxW) { boxW = lw; }
    }
    boxW += PAD_X * 2;
    var boxH = lines.length * LINE_H + PAD_Y * 2;

    // Position: centred on pet, above its head
    var boxX = Math.round(petCx - boxW / 2);
    // Clamp to canvas edges
    boxX = Math.max(4, Math.min(spriteCanvas.width - boxW - 4, boxX));

    // Lift above the z / heart band (clearance) so the emojis stay visible
    var boxBottomY = petTopY - (clearance || 0) - TAIL_H - 2;
    var boxY = boxBottomY - boxH;
    var flipped = false;
    var side = null;   // "left" / "right": bubble beside the pet, tail pointing sideways
    var headY = petTopY + 4;
    var leftX = Math.round(petCx - (petHalfW || 0) - TAIL_H - 2 - boxW);
    var rightX = Math.round(petCx + (petHalfW || 0) + TAIL_H + 2);
    if (boxY < 2 && petTopY - TAIL_H - 2 - boxH >= 2) {
      // Fits above the head but not above the emojis — pin to the top edge
      boxY = 2;
      boxBottomY = boxY + boxH;
    } else if (boxY < 2 && petHalfW && (leftX >= 4 || rightX + boxW <= spriteCanvas.width - 4)) {
      // No room above (e.g. a cat on its cat tree in a short stage): sit beside the pet,
      // preferring the left since the cat tree stands at the right edge
      side = leftX >= 4 ? "left" : "right";
      boxX = side === "left" ? leftX : rightX;
      boxY = Math.round(headY - boxH / 2);
      boxY = Math.max(2, Math.min(spriteCanvas.height - boxH - 2, boxY));
      boxBottomY = boxY + boxH;
    } else if (boxY < 2) {
      // If there's no room above, flip below (pet near top edge — rare)
      boxY = petTopY + 2 + TAIL_H;   // place below pet top instead
      boxBottomY = boxY + boxH;
      flipped = true;
    }

    // Tail tip X — clamped to stay within the box
    var tailTipX = Math.round(petCx);
    tailTipX = Math.max(boxX + TAIL_W + 2, Math.min(boxX + boxW - TAIL_W - 2, tailTipX));

    // Draw box
    spriteCtx.fillStyle = "#1a1a2e";
    spriteCtx.strokeStyle = "#888888";
    spriteCtx.lineWidth = 1;
    spriteCtx.beginPath();
    spriteCtx.roundRect(boxX, boxY, boxW, boxH, 4);
    spriteCtx.fill();
    spriteCtx.stroke();

    // Draw tail triangle
    spriteCtx.beginPath();
    if (side) {
      // Tail points sideways from the box edge facing the pet, at head height
      var edgeX = side === "left" ? boxX + boxW : boxX;
      var dir = side === "left" ? 1 : -1;
      var tailY = Math.max(boxY + TAIL_W + 2, Math.min(boxY + boxH - TAIL_W - 2, headY));
      spriteCtx.moveTo(edgeX, tailY - TAIL_W);
      spriteCtx.lineTo(edgeX, tailY + TAIL_W);
      spriteCtx.lineTo(edgeX + dir * TAIL_H, tailY);
    } else if (!flipped) {
      spriteCtx.moveTo(tailTipX - TAIL_W, boxBottomY);
      spriteCtx.lineTo(tailTipX + TAIL_W, boxBottomY);
      spriteCtx.lineTo(tailTipX, boxBottomY + TAIL_H);
    } else {
      // Tail points upward from the box top
      spriteCtx.moveTo(tailTipX - TAIL_W, boxY);
      spriteCtx.lineTo(tailTipX + TAIL_W, boxY);
      spriteCtx.lineTo(tailTipX, boxY - TAIL_H);
    }
    spriteCtx.closePath();
    spriteCtx.fillStyle = "#1a1a2e";
    spriteCtx.fill();
    // Stroke only the two outer edges of the tail (not the base shared with the box)
    spriteCtx.strokeStyle = "#888888";
    spriteCtx.lineWidth = 1;
    if (side) {
      spriteCtx.beginPath();
      spriteCtx.moveTo(edgeX, tailY - TAIL_W);
      spriteCtx.lineTo(edgeX + dir * TAIL_H, tailY);
      spriteCtx.lineTo(edgeX, tailY + TAIL_W);
      spriteCtx.stroke();
    } else if (!flipped) {
      spriteCtx.beginPath();
      spriteCtx.moveTo(tailTipX - TAIL_W, boxBottomY);
      spriteCtx.lineTo(tailTipX, boxBottomY + TAIL_H);
      spriteCtx.lineTo(tailTipX + TAIL_W, boxBottomY);
      spriteCtx.stroke();
    } else {
      spriteCtx.beginPath();
      spriteCtx.moveTo(tailTipX - TAIL_W, boxY);
      spriteCtx.lineTo(tailTipX, boxY - TAIL_H);
      spriteCtx.lineTo(tailTipX + TAIL_W, boxY);
      spriteCtx.stroke();
    }

    // Draw text
    spriteCtx.fillStyle = "#dddddd";
    spriteCtx.font = FONT;
    spriteCtx.textBaseline = "top";
    for (var j = 0; j < lines.length; j++) {
      spriteCtx.fillText(lines[j], boxX + PAD_X, boxY + PAD_Y + j * LINE_H);
    }

    spriteCtx.restore();
  }

  // ── Animation loop ────────────────────────────────────────────────────────

  var ANIM_IDLE_FRAME_MS   = 1000 / 30; // idle cap: 30 fps
  var ANIM_BOOST_DURATION_MS = 3000;    // 60 fps window after an interaction or reaction

  /**
   * Delay before the next frame: 0 = next vsync (60 fps while boosted),
   * otherwise the wait needed to hold the idle cap.
   * @param {number} nowMs        — performance.now() of the frame just drawn
   * @param {number} boostUntilMs — end of the current 60 fps window
   * @returns {number}
   */
  function animFrameDelayMs(nowMs, boostUntilMs) {
    if (nowMs < boostUntilMs) { return 0; }
    return ANIM_IDLE_FRAME_MS;
  }

  /**
   * Whether the loop should keep scheduling frames. Hidden panels, non-game
   * screens and dead pets draw nothing, so the loop stops instead of spinning.
   */
  function shouldAnimate(state, screen, docHidden, hostVisible) {
    return !!state && !!state.alive && screen === "game" && !docHidden && hostVisible;
  }

  function animActive() {
    return !REDUCED_MOTION && shouldAnimate(lastState, currentScreen, document.hidden, panelVisible);
  }

  function scheduleAnimFrame(delayMs) {
    animRunning = true;
    if (delayMs <= 0) {
      requestAnimationFrame(animationLoop);
    } else {
      setTimeout(function () { requestAnimationFrame(animationLoop); }, delayMs);
    }
  }

  /** Start the loop if it is stopped and there is something to draw. */
  function ensureAnimLoop() {
    if (animRunning || !animActive()) { return; }
    lastFrameMs = 0; // no catch-up jump after a pause
    scheduleAnimFrame(0);
  }

  /** Run at 60 fps for a few seconds (user input, reactions, bubbles). */
  function boostAnim(untilMs) {
    var until = performance.now() + ANIM_BOOST_DURATION_MS;
    if (typeof untilMs === "number" && untilMs > until) { until = untilMs; }
    if (until > animBoostUntilMs) { animBoostUntilMs = until; }
    ensureAnimLoop();
  }

  function animationLoop(nowMs) {
    animRunning = false;
    if (!animActive()) { lastFrameMs = 0; return; }
    scheduleAnimFrame(animFrameDelayMs(nowMs, animBoostUntilMs));

    var dt = lastFrameMs === 0 ? 0 : Math.min((nowMs - lastFrameMs) / 1000, 0.1);
    lastFrameMs = nowMs;

    // Dimension helpers
    var scale      = STAGE_SCALES[lastState.stage] || 0.5;
    var bSize      = Math.round(BASE_SIZE * petSizeMultiplier(lastState.spriteType, lastState.stage) * scale);
    var bWidth     = effectiveBWidth(lastState, bSize);
    var bHeight    = petBoxHeight(lastState, bWidth);
    // For overweight quadrupeds (not upright, not snake), belly-sag rows add to the effective height.
    var _sType = lastState.spriteType || "classic";
    var _isUprightOrSnake = (_sType === "snake" || _sType === "classic" || _sType === "dragon" || _sType === "tim" || _sType === "stu");
    if (!_isUprightOrSnake && !window.spriteDrawsAsClassic(_sType, lastState.stage)) {
      var sagCellH = Math.max(1, Math.round(bHeight / 32));
      bHeight += quadrupedBellySagRows(lastState.weight || 50) * sagCellH;
    }
    if (spriteCanvas.style.filter) { spriteCanvas.style.filter = ""; }
    var floorY     = spriteCanvas.height - bHeight - 12;
    var minX       = 4;
    var maxX       = spriteCanvas.width - bWidth - 4;
    lastPetBoxW    = bWidth;
    lastPetBoxH    = bHeight;

    // Keep floor snacks reachable after the sidebar is narrowed — otherwise the
    // pet chases an off-canvas snack against the right wall forever (BUGFIX-164).
    for (var sk = 0; sk < snackItems.length; sk++) {
      snackItems[sk].x = Math.max(minX, Math.min(maxX, snackItems[sk].x));
    }

    // Init X and Y on first frame — centre horizontally
    if (petY === null) { petY = floorY; }
    if (petX === null) { petX = Math.max(minX, Math.min(maxX, Math.floor(spriteCanvas.width / 2 - bWidth / 2))); }
    var gaitStartX = petX;
    var walkEaseUsed = false;

    // ── Reaction queue processing ─────────────────────────────────────────
    // Expire finished reactions; handle fell_asleep special case.
    for (var ri = reactionQueue.length - 1; ri >= 0; ri--) {
      var rxn = reactionQueue[ri];
      var elapsed = nowMs - rxn.startMs;
      if (elapsed >= rxn.durationMs) {
        reactionQueue.splice(ri, 1);
        // On fell_asleep end, stop movement in current position (still above the
        // floor, it keeps settling down in the sleeping branch)
        if (rxn.type === "fell_asleep") {
          petVx = 0;
          petVy = 0;
        }
      }
    }

    // Active reaction (first in queue, if any)
    var activeReaction = reactionQueue.length > 0 ? reactionQueue[0] : null;

    // An energetic dog sometimes chases its tail while it stands idle
    if (!activeReaction && !stageGame && wantsToChaseTail(lastState) && idleTimer > 0 && Math.random() < dt / TAIL_CHASE_EVERY_S) {
      pushReaction("tail_chase", nowMs, TAIL_CHASE_MS);
      activeReaction = reactionQueue[0];
    }

    // An energetic cat now and then climbs its cat tree and sits on the perch, if it fits under the sky
    // (a senior climbs up more often to nap there)
    if (!catErrand && !activeReaction && !stageGame && snackItems.length === 0 && wantsToClimb(lastState) &&
        Math.random() < dt / mgArt.catClimbTuning(lastState.stage).everyS) {
      var climbTree = catTreeNow(lastState);
      var climbB    = boxerBounds(lastState, bWidth, bHeight, false);
      if (climbTree && climbTree.y - climbB.bottom + climbB.top >= 0) {
        catErrand = { kind: "climb", phase: "walk", startMs: nowMs };
      }
    }
    // A cat (any stage) on its 5-minute break naps on its cat tree: it walks over,
    // climbs up and sleeps on the perch until the break is over. Already on its
    // break when the panel opens (or reduced motion): it's simply up there.
    if (lastState.sleeping && wantsNapClimb(lastState) && !(catErrand && catErrand.nap)) {
      if (catErrand && catErrand.kind === "climb") {
        catErrand.nap = true;   // dozed off on its way up or on the perch: stays up there
      } else {
        var napTree = catTreeNow(lastState);
        var napB    = boxerBounds(lastState, bWidth, bHeight, false);
        if (napTree && napTree.y - napB.bottom + napB.top >= 0) {
          catErrand = { kind: "climb", phase: (napStartPerched || REDUCED_MOTION) ? "perch" : "walk",
                        nap: true, startMs: nowMs };
        }
      }
    }
    napStartPerched = false;
    // ...and gets down for anything else: a pat, food, a game, sleep or its gift call
    // (a nap only ends when it wakes up — see the perch phase)
    if (catErrand && catErrand.kind === "climb" && !catErrand.nap &&
        (!wantsToClimb(lastState) || !catTreeNow(lastState) || stageGame || snackItems.length > 0 ||
         (activeReaction && activeReaction.type !== "tail_chase"))) {
      catErrand = null;
    }
    if (catErrand && catErrand.nap && (!catTreeNow(lastState) || stageGame)) {
      catErrand = null;
    }
    // On its way up for a nap it's still awake (walking, no z's) until it settles on the perch
    var napTrip = !!(catErrand && catErrand.nap && catErrand.phase !== "perch");
    // A gift run stops for sleep or a game, back on the stage
    if (catErrand && catErrand.kind === "gift" && (lastState.sleeping || stageGame || lastState.spriteType !== "cat")) {
      catErrand = null;
      petX = Math.max(minX, Math.min(maxX, petX));
    }

    animTick++;

    // ── Lying pose (the senior cat) ───────────────────────────────────────
    // It lounges most of the time between short strolls. It never hops, and
    // while it's lying (or still getting up) it doesn't wander or chase snacks.
    var canLie = window.spriteHasLyingPose(lastState);
    if (canLie) {
      var loungeNext   = mgArt.catLoungeStep(catLounge, catLoungeUntilMs, nowMs, Math.random);
      catLounge        = loungeNext.lounging;
      catLoungeUntilMs = loungeNext.untilMs;
    }
    var lounging = canLie && catLounge && !catErrand && !stageGame && snackItems.length === 0;
    var onPerch  = catErrand && catErrand.kind === "climb" && catErrand.phase === "perch";
    // Things that get it up: a game, an errand, a snack, or the end of a lounge
    // (a stroll waits for any reaction to finish first)
    // Laser Pointer: it stands watching the dot and for the leap, settles flat as
    // it lands (starting LASER_LAND_LIE_MS early so it's down on touchdown), then
    // gets up to pad back
    var laserPounceMs = stageGame && stageGame.kind === "laser" && stageGame.phase === "pounce"
                      ? nowMs - stageGame.pounceMs : -1;
    var laserPounce = laserPounceMs >= mgArt.LASER_POUNCE_MS - LASER_LAND_LIE_MS &&
                      laserPounceMs < mgArt.LASER_POUNCE_MS + 500;
    var mustStand = canLie && (napTrip || !lastState.sleeping) && !onPerch &&
      ((!!stageGame && !laserPounce) || !!catErrand || snackItems.length > 0 ||
       (!stageGame && !lounging && !activeReaction && !lastState.sick && getSpeedPPS(lastState) > 0));
    var pinned = canLie && (lounging || lieBlend > 0);

    // ── Movement ──────────────────────────────────────────────────────────
    var isDragon = (lastState.spriteType === "dragon");
    var sgPose = stageGame ? stageGamePose(stageGame, nowMs, bWidth, minX, maxX) : null;

    if (sgPose) {
      // Fetch, Tug-of-War, Boxing or Laser Pointer: the game moves the pet, even off the edge of the stage
      petVx = sgPose.moving ? (sgPose.x >= petX ? 60 : -60) : 0;
      petX  = sgPose.x;
      petFacingLeft = sgPose.left;
      petY  = floorY + Math.round(sgPose.dy || 0);   // the cat's pounce leaves the floor
      petVy = 0;

    } else if (activeReaction && (activeReaction.type === "fell_asleep" || activeReaction.type === "died") &&
               !(catErrand && catErrand.nap)) {
      // Stay put during the fell_asleep / died animation; off the floor (on the
      // perch, mid-climb or mid-hop) it settles down rather than snapping there
      petY  = mgArt.stepToward(petY, floorY, SLEEP_SETTLE_PPS * dt).x;
      petVx = 0;
      petVy = 0;

    } else if (activeReaction && activeReaction.type === "patted" && window.spritePat.runLap(lastState.spriteType, 0) !== null) {
      // Tim's "Go for a Run": jog a lap towards the roomier side and back
      if (activeReaction.runFromX === undefined) {
        var runDir  = (petX + bWidth / 2 < spriteCanvas.width / 2) ? 1 : -1;
        var runRoom = runDir > 0 ? maxX - petX : petX - minX;
        activeReaction.runFromX = petX;
        activeReaction.runDist  = runDir * Math.max(0, Math.min(runRoom, Math.max(bWidth * 1.5, spriteCanvas.width * 0.5)));
      }
      var runLap = window.spritePat.runLap(lastState.spriteType, (nowMs - activeReaction.startMs) / activeReaction.durationMs);
      var runX   = Math.max(minX, Math.min(maxX, activeReaction.runFromX + activeReaction.runDist * runLap));
      petVx = dt > 0 ? (runX - petX) / dt : 0;
      if (Math.abs(petVx) > 0.5) { petFacingLeft = petVx < 0; }
      petX  = runX;
      petY  = isDragon ? floorY - Math.round(bHeight * 0.12) : floorY;
      petVy = 0;

    } else if (activeReaction && (activeReaction.type === "fed_meal" || activeReaction.type === "tail_chase")) {
      // Eating a meal or chasing its tail: stay put (wander resumes once the reaction ends)
      petVx = 0;
      petVy = 0;
      petY  = isDragon ? floorY - Math.round(bHeight * 0.12) : floorY;

    } else if (lastState.stage === "egg") {
      // Egg: static at floor-centre (rocking handled in drawBody)
      petX  = Math.max(minX, Math.min(maxX, Math.floor(spriteCanvas.width / 2 - bWidth / 2)));
      petY  = floorY;
      petVx = 0;
      petVy = 0;

    } else if (catErrand) {
      // The cat's gift run or cat-tree climb, one phase after another (mgArt.catNextPhase)
      boostAnim();
      var ceB = boxerBounds(lastState, bWidth, bHeight, petFacingLeft);
      var ceTarget, ceStep, ceDone = false;
      if (catErrand.kind === "gift") {
        if (catErrand.side === 0) { catErrand.side = (petX + bWidth / 2 < spriteCanvas.width / 2) ? -1 : 1; }
        petY  = Math.min(floorY, petY + 240 * dt);   // off the perch first, if it was up there
        petVy = 0;
        if (catErrand.phase === "out") {
          ceTarget = catErrand.side < 0 ? -bWidth - 8 : spriteCanvas.width + 8;
        } else if (catErrand.phase === "back") {
          // Bring the gift's middle to the spot picked for it (or just back on stage if it's gone)
          var ceMouth = mgArt.catMouth(boxerBounds(lastState, bWidth, bHeight, catErrand.side > 0), catErrand.side > 0);
          ceTarget = (catErrand.cancelled || giftBoxX === null)
            ? (catErrand.side < 0 ? minX : maxX)
            : giftBoxX + mgArt.catGiftSize(currentGift && currentGift.kind).w * mgArt.CAT_GIFT_PX / 2 - ceMouth.x;
          ceTarget = Math.max(minX, Math.min(maxX, ceTarget));
        }
        if (catErrand.phase === "drop") {
          petVx  = 0;
          ceDone = nowMs - catErrand.startMs >= mgArt.CAT_DROP_MS;
        } else {
          ceStep = mgArt.stepToward(petX, ceTarget, mgArt.CAT_TROT_PPS * dt);
          petVx  = ceStep.arrived ? 0 : (ceTarget > petX ? mgArt.CAT_TROT_PPS : -mgArt.CAT_TROT_PPS);
          if (petVx !== 0) { petFacingLeft = petVx < 0; }
          petX   = ceStep.x;
          ceDone = ceStep.arrived;
        }
        if (ceDone && catErrand.phase === "drop") {
          // Leave it on the floor exactly where it was dropped
          giftBoxX = Math.max(0, carriedGiftBox(ceB, nowMs).x);
          giftFacesRight = !petFacingLeft;
        }
      } else {
        var ceTree = catTreeNow(lastState);
        var ceTreeX = Math.max(minX, Math.min(maxX, ceTree.x + ceTree.w / 2 - (ceB.left + ceB.right) / 2));
        petVy = 0;
        if (catErrand.phase === "walk") {
          var walkPps = Math.max(40, getSpeedPPS(lastState));
          // A lying senior gets to its feet before it sets off
          var ceRising = canLie && lieBlend > 0;
          ceStep = ceRising ? { x: petX, arrived: false } : mgArt.stepToward(petX, ceTreeX, walkPps * dt);
          petVx  = (ceRising || ceStep.arrived) ? 0 : (ceTreeX > petX ? walkPps : -walkPps);
          if (petVx !== 0) { petFacingLeft = petVx < 0; }
          petX   = ceStep.x;
          petY   = floorY;
          ceDone = ceStep.arrived;
        } else if (catErrand.phase === "up") {
          petVx  = 0;
          petX   = ceTreeX;
          ceStep = mgArt.stepToward(petY, ceTree.y - ceB.bottom, mgArt.CAT_CLIMB_PPS * dt);
          petY   = ceStep.x;
          ceDone = ceStep.arrived;
          if (ceDone) { petFacingLeft = ceTree.x + ceTree.w / 2 > spriteCanvas.width / 2; }   // look out over the stage
        } else {
          petVx  = 0;
          petX   = ceTreeX;
          petY   = ceTree.y - ceB.bottom;
          if (catErrand.nap) {
            // Napping up there: breathe, and hop down once it wakes
            if (lastState.sleeping) { breathPhase += 1.8 * dt; }
            ceDone = !lastState.sleeping;
          } else {
            ceDone = nowMs - catErrand.startMs >= mgArt.catClimbTuning(lastState.stage).perchMs;
          }
          if (ceDone) { petVy = HOP_IMPULSE * 0.5; }   // hop down; gravity takes it from here
        }
      }
      if (ceDone) {
        var nextPhase = mgArt.catNextPhase(catErrand.phase);
        // An unwanted gift run skips the drop once it's back on stage
        if (nextPhase === "drop" && catErrand.cancelled) { nextPhase = null; }
        if (nextPhase) { catErrand.phase = nextPhase; catErrand.startMs = nowMs; }
        else { catErrand = null; }
      }

    } else if (isOnSmoko(lastState) || smokoSide !== 0) {
      // Skippy's smoko: hop off the nearer edge for the break, then back in
      // from the same edge once it's over (the normal clamp would snap it back)
      var smokoAway = isOnSmoko(lastState);
      if (smokoSide === 0) {
        smokoSide = (petX + bWidth / 2 < spriteCanvas.width / 2) ? -1 : 1;
        try { localStorage.setItem("codotchi_smokoSide", String(smokoSide)); } catch (e) {}
        boostAnim(nowMs + SMOKO_HOP_BOOST_MS);
      }
      var smokoTarget = smokoAway
        ? (smokoSide < 0 ? -bWidth - 8 : spriteCanvas.width + 8)
        : (smokoSide < 0 ? minX : maxX);
      var smokoStep = SMOKO_HOP_PPS * dt;
      if (Math.abs(smokoTarget - petX) <= smokoStep) {
        petX  = smokoTarget;
        petVx = 0;
        smokoHopPhase = 0;
        if (!smokoAway) {
          smokoSide = 0;
          try { localStorage.removeItem("codotchi_smokoSide"); } catch (e) {}
        }
      } else {
        petVx = smokoTarget > petX ? SMOKO_HOP_PPS : -SMOKO_HOP_PPS;
        petX += petVx * dt;
        petFacingLeft = petVx < 0;
        smokoHopPhase += dt * 7;
      }
      petY  = floorY - Math.round(Math.abs(Math.sin(smokoHopPhase)) * bHeight * 0.15);
      petVy = 0;

    } else if (lastState.sleeping) {
      // Sleeping: breath bob only — all movement frozen (off the floor, it
      // settles down first rather than snapping there)
      breathPhase += 1.8 * dt;
      petVx = 0;
      petVy = 0;
      petY  = mgArt.stepToward(petY, isDragon ? floorY - Math.round(bHeight * 0.12) : floorY, SLEEP_SETTLE_PPS * dt).x;

    } else if (isDragon) {
      // ── Dragon: hover + gentle float bob, no gravity ─────────────────────
      floatPhase += 1.2 * dt;
      var floatOffset = Math.round(Math.sin(floatPhase) * 3);
      var hoverY = floorY - Math.round(bHeight * 0.12);  // float ~12% of body height above floor
      petY  = hoverY + floatOffset;
      petVy = 0;

      // Horizontal movement (same wander logic, no gravity/hop)
      var speed = getSpeedPPS(lastState);
      if (snackItems.length > 0 && speed > 0) {
        var closestSnack = snackItems[0];
        var closestDist  = Math.abs((petX + bWidth / 2) - (snackItems[0].x + SNACK_HALF_W));
        for (var si = 1; si < snackItems.length; si++) {
          var sd = Math.abs((petX + bWidth / 2) - (snackItems[si].x + SNACK_HALF_W));
          if (sd < closestDist) { closestDist = sd; closestSnack = snackItems[si]; }
        }
        if (closestDist < bWidth / 2 + 4) {
          snackItems.splice(snackItems.indexOf(closestSnack), 1);
          releaseSnackAnswers();
          idleTimer = 0.6;  // chomp pause (mood layer "eating")
          chompUntilMs = nowMs + 600;
          petVx     = 0;
          vscode.postMessage({ command: "snack_consumed" });
        } else {
          petVx         = (closestSnack.x + SNACK_HALF_W) > (petX + bWidth / 2) ? speed : -speed;
          petFacingLeft = petVx < 0;
          petX         += petVx * dt;
        }
      } else if (speed > 0 && idleTimer <= 0) {
        if (petVx === 0) {
          petVx         = Math.random() < 0.5 ? speed : -speed;
          petFacingLeft = petVx < 0;
        }
        petX += petVx * dt;
        if (petX >= maxX) { petX = maxX; petVx = -speed; petFacingLeft = true; }
        else if (petX <= minX) { petX = minX; petVx = speed; petFacingLeft = false; }
        if (Math.random() < 0.0015) { petVx = -petVx; petFacingLeft = !petFacingLeft; }
      } else if (idleTimer > 0) {
        idleTimer -= dt;
        if (idleTimer < 0) { idleTimer = 0; if (petVx === 0) { petVx = Math.random() < 0.5 ? speed : -speed; petFacingLeft = petVx < 0; } }
        petVx = 0;
      }
      petX = Math.max(minX, Math.min(maxX, petX));

    } else {
      // ── Normal movement (gravity + mood + wander/snack) ──────────────────
      var speed = getSpeedPPS(lastState);
      var onFloor = (petY >= floorY - 0.5);

      // Gravity
      petVy += GRAVITY * dt;
      petY  += petVy * dt;

      // Floor collision
      if (petY >= floorY) {
        petY = floorY;
        if (petVy > BOUNCE_MIN) {
          petVy = -petVy * BOUNCE_COEFF;
        } else {
          petVy = 0;
        }
        onFloor = true;
      }

      // Occasional hop — only when pet is resting on the floor (petVy >= 0 prevents
      // firing during a bounce while onFloor is briefly true but velocity is still upward)
      if (onFloor && petVy >= 0 && speed > 0 && !canLie) {
        hopTimer -= dt;
        if (hopTimer <= 0) {
          petVy    = HOP_IMPULSE;
          hopTimer = HOP_INTERVAL;
          onFloor  = false;
        }
      }

      // Horizontal movement: snack targeting OR wandering
      if (pinned) {
        petVx = 0;   // lying down, lounging, or still getting up
      } else if (snackItems.length > 0 && speed > 0) {
        // Snack targeting — use center-to-center distance (pet center vs snack center)
        var closestSnack = snackItems[0];
        var closestDist  = Math.abs((petX + bWidth / 2) - (snackItems[0].x + SNACK_HALF_W));
        for (var si = 1; si < snackItems.length; si++) {
          var sd = Math.abs((petX + bWidth / 2) - (snackItems[si].x + SNACK_HALF_W));
          if (sd < closestDist) { closestDist = sd; closestSnack = snackItems[si]; }
        }
        if (closestDist < bWidth / 2 + 4) {
          // Pet reached the snack
          snackItems.splice(snackItems.indexOf(closestSnack), 1);
          releaseSnackAnswers();
          idleTimer = 0.6;  // chomp pause (mood layer "eating")
          chompUntilMs = nowMs + 600;
          petVx     = 0;
          vscode.postMessage({ command: "snack_consumed" });
        } else {
          petVx         = (closestSnack.x + SNACK_HALF_W) > (petX + bWidth / 2) ? speed : -speed;
          petFacingLeft = petVx < 0;
          petX         += petVx * dt;
        }
      } else if (speed > 0 && idleTimer <= 0) {
        // Wander — pet always moves horizontally; never pauses
        if (petVx === 0) {
          petVx         = Math.random() < 0.5 ? speed : -speed;
          petFacingLeft = petVx < 0;
        }
        if (window.spriteWalk.supports(lastState.spriteType) && onFloor) {
          var walkStep = window.spriteWalk.ease(walkVelocity, petVx, dt, speed);
          walkVelocity = walkStep.velocity;
          walkEaseUsed = true;
          petX += walkStep.distance;
        } else {
          petX += petVx * dt;
        }

        if (petX >= maxX) {
          petX          = maxX;
          petVx         = -speed;
          petFacingLeft = true;
          walkVelocity = 0;
        } else if (petX <= minX) {
          petX          = minX;
          petVx         = speed;
          petFacingLeft = false;
          walkVelocity = 0;
        }

        // Occasional mid-walk direction flip (no pause)
        if (Math.random() < 0.0015) {
          petVx         = -petVx;
          petFacingLeft = !petFacingLeft;
        }
      } else if (idleTimer > 0) {
        idleTimer -= dt;
        if (idleTimer < 0) {
          idleTimer = 0;
          // Pick a fresh direction after the pause
          if (petVx === 0) {
            petVx         = Math.random() < 0.5 ? speed : -speed;
            petFacingLeft = petVx < 0;
          }
        }
        petVx = 0;  // zero velocity during pause (gravity still applies)
        if (window.spriteWalk.supports(lastState.spriteType) && onFloor) {
          var stopStep = window.spriteWalk.ease(walkVelocity, 0, dt, speed);
          walkVelocity = stopStep.velocity;
          walkEaseUsed = true;
          petX += stopStep.distance;
        }
      } else {
        // speed === 0 (sick near-zero drift already applied above via petVx)
        if (lastState.sick) {
          // Sick tremor: random tiny horizontal jitter
          petX += (Math.random() - 0.5) * 8 * dt;
          petX  = Math.max(minX, Math.min(maxX, petX));
        }
      }

      // Clamp X
      petX = Math.max(minX, Math.min(maxX, petX));
    }

    // Meeting the visiting friend: the pet stops and turns to face it
    var meeting = guestAnim.wander && guestAnim.wander.meetUntilMs > nowMs && !stageGame && !lastState.sleeping;
    if (meeting && petY >= floorY - 0.5) {
      idleTimer = Math.max(idleTimer, (guestAnim.wander.meetUntilMs - nowMs) / 1000);
      petVx = 0;
      walkEaseUsed = false;
      petFacingLeft = guestAnim.wander.x < petX;
    }

    // Pet cat: walk to the companion (the nearer side), then stand facing it while stroking it
    var onFloor = petY >= floorY - 0.5;
    if (companionPetting && (lastState.sleeping || stageGame || !lastState.companion)) { companionPetting = null; }
    if (companionPetting && companionBox && onFloor) {
      walkEaseUsed = false;
      var cbCx = companionBox.x + companionBox.w / 2;
      var petCxNow = petX + bWidth / 2;
      var standX = cbCx >= petCxNow ? companionBox.x - bWidth + Math.round(bWidth * 0.15)
                                    : companionBox.x + companionBox.w - Math.round(bWidth * 0.15);
      standX = Math.max(minX, Math.min(maxX, standX));
      if (companionPetting.phase === "walk") {
        var cpStep = 70 * dt;
        if (Math.abs(standX - petX) <= cpStep || nowMs - companionPetting.startMs > COMPANION_PET_WALK_MAX_MS) {
          companionPetting.phase = "pet";
          companionPetting.untilMs = nowMs + COMPANION_PET_MS;
        } else {
          petVx = standX > petX ? 70 : -70;
          petX += petVx * dt;
        }
      }
      if (companionPetting.phase === "pet") {
        petVx = 0;
        if (nowMs >= companionPetting.untilMs) { companionPetting = null; }
      }
      petFacingLeft = cbCx < petX + bWidth / 2;
      idleTimer = Math.max(idleTimer, 0.5);
    }

    // A pop-up minigame: the pet keeps wandering, with its companion (and a visiting friend) tagging along

    // ── Leg frame ────────────────────────────────────────────────────────
    // Safety/target-driven states stop immediately; no eased drift into sleep,
    // a lying pose, a snack target, a game or a scripted reaction.
    if (!walkEaseUsed || Math.abs(petX - gaitStartX) <= 0.001) { walkVelocity = 0; }
    var gaitSpeed = walkEaseUsed ? walkVelocity : petVx;
    if (walkEaseUsed && Math.abs(gaitSpeed) > 0.5) { petFacingLeft = gaitSpeed < 0; }
    // Dragon floats — it has no legs, so always pass legFrame -1 (upright/neutral).
    var walking  = !isDragon && (!lastState.sleeping || napTrip) && Math.abs(gaitSpeed) > 0.5 && petY >= floorY - 0.5;
    var running  = activeReaction && activeReaction.type === "patted" && window.spritePat.runLap(lastState.spriteType, 0) !== null;
    // Fell asleep up off the floor: still awake (no z's) while it settles down
    var settling = !!lastState.sleeping && !catErrand && !isDragon && petY < floorY - 0.5;
    var climbing = (catErrand && catErrand.kind === "climb" && catErrand.phase === "up") || settling;
    var legFrame = isDragon ? -1 : ((walking || climbing) ? Math.floor(animTick / (running ? 4 : climbing ? 6 : 10)) % 2 : 0);
    var walkBob  = (walking && legFrame === 1) ? -1 : 0;
    if (window.spriteWalk.supports(lastState.spriteType)) {
      // Real movement, not frame count: blocked/idle paws stop, faster travel
      // advances faster. Climbing keeps its existing two-frame animation.
      if (walking && !climbing && Math.abs(petX - gaitStartX) > 0.001) {
        var trotting = running || Math.abs(gaitSpeed) > (STAGE_BASE_SPEED_PPS[lastState.stage] || 28) * 1.25;
        walkPhase = window.spriteWalk.advance(walkPhase, petX - gaitStartX, bWidth, trotting);
        legFrame = window.spriteWalk.frame(lastState.spriteType, walkPhase, trotting, true);
      } else if (!climbing) {
        walkPhase = 0;
        legFrame = -1;
      }
      walkBob = 0; // renderer shifts the torso with planted-paw compensation
    }
    // At rest (standing still on the floor, sitting on the cat tree's perch, or
    // asleep) a pet with a lying pose (the senior cat) lies down — once it has
    // been still for a moment and no reaction is playing, easing over CAT_POSE_MS
    var perching = !!onPerch;
    var wantsLie = (!!lastState.sleeping && !napTrip) || perching || laserPounce ||
                   (!catErrand && !walking && petY >= floorY - 0.5);
    if (canLie) {
      if (!wantsLie || mustStand) { stillSinceMs = -1; }
      else if (stillSinceMs < 0)  { stillSinceMs = nowMs; }
      lieBlend = mgArt.catPoseStep(lieBlend, {
        wantsLie: wantsLie, mustStand: mustStand, reacting: !!activeReaction,
        stillMs: laserPounce ? mgArt.CAT_LIE_DELAY_MS : (stillSinceMs < 0 ? 0 : nowMs - stillSinceMs),
      }, dt * 1000 * (stageGame && stageGame.kind === "laser" ? 3 : 1));
    } else {
      lieBlend = 0;
    }
    lastState.resting = lieBlend >= 0.5;

    // ── Mood layer: props, body squash, particles (window.spriteMood) ─────
    var feeding = activeReaction && (activeReaction.type === "fed_meal" || activeReaction.type === "fed_snack");
    // The dog spends its break nap awake, gnawing a big bone
    var chewing = isChewingBone(lastState);
    // ...and Skippy is awake, off on smoko (no z's)
    var drawState = (chewing || isOnSmoko(lastState) || napTrip || settling) ? Object.assign({}, lastState, { sleeping: false }) : lastState;
    if (nowMs < chompUntilMs || chewing) { snackChomp = true; }
    else if (feeding) { snackChomp = (activeReaction.type === "fed_snack") || lastState.spriteType === "dog"; }
    // A senior lying settled on the cat tree's perch dozes off: z's, same colours
    var perchNap = canLie && onPerch && lieBlend >= 1 && nowMs - catErrand.startMs >= mgArt.CAT_PERCH_NAP_MS;
    var mood = window.spriteMood.current(perchNap ? Object.assign({}, drawState, { sleeping: true }) : drawState,
                                         activeReaction && activeReaction.type, nowMs < chompUntilMs || chewing);
    if (mood !== lastMood) { moodParticles.length = 0; lastMoodFrame = -1; }
    lastMood = mood;
    lastState.displayMood = mood;   // lets renderSpriteGrid pick optional per-mood grids
    var moodFrame = window.spriteMood.frame(mood, animTick);
    var moodBox   = { x: Math.round(petX), y: Math.round(petY) + walkBob, w: bWidth, h: bHeight,
                      pxW: petPropWidth(lastState) };
    window.spriteMood.spawn(moodParticles, mood, moodFrame, moodFrame !== lastMoodFrame, moodBox, petFacingLeft, dt);
    window.spriteMood.step(moodParticles, dt, floorY + bHeight);
    lastMoodFrame = moodFrame;
    var moodProps = mood && !isDragon;   // the dragon hovers, so no floor props
    var patting   = activeReaction && activeReaction.type === "patted";
    var patT      = patting ? Math.min(1, (nowMs - activeReaction.startMs) / activeReaction.durationMs) : 0;
    if (patting) {
      // Stu opens a sticker binder or a pack — picked once per action
      if (activeReaction.prop === undefined) { activeReaction.prop = window.spritePat.pickProp(lastState.spriteType); }
      window.spritePat.spawn(patParticles, lastState.spriteType, moodBox, petFacingLeft, dt, Math.random, patT);
    }
    window.spriteMood.step(patParticles, dt, floorY + bHeight);
    // Clean / Scold / Classic's kick (window.spriteCare)
    var careType = activeReaction && activeReaction.care !== undefined ? activeReaction.type : null;
    var careT    = activeReaction ? Math.min(1, (nowMs - activeReaction.startMs) / activeReaction.durationMs) : 0;
    var cleanPos = careType === "cleaned"
      ? window.spriteCare.cleanToolPos(careT, spriteCanvas.width, activeReaction.care.fromLeft) : null;
    if (careType === "cleaned") {
      window.spriteCare.spawnClean(careParticles, lastState.spriteType, moodBox, petFacingLeft, dt, Math.random,
                                   lastState.sleeping ? 0 : careT, activeReaction.care, cleanPos);
    } else if (careType === "scolded") {
      window.spriteCare.spawnScold(careParticles, lastState.spriteType, moodBox, petFacingLeft, dt, Math.random,
                                   careT, activeReaction.care);
    }
    window.spriteMood.step(careParticles, dt, floorY + bHeight);
    var kicking = activeReaction && activeReaction.type === "played" &&
                  window.spriteCare.playKicks(lastState.spriteType, lastState.stage);

    // ── Draw ──────────────────────────────────────────────────────────────
    drawEnvironment(lastState);
    drawHeirEgg(lastState);
    drawDecor(lastState);
    drawCompanionTree(lastState);
    if (moodProps) {
      window.spriteMood.drawProps(spriteCtx, mood, moodFrame, moodBox, petFacingLeft, snackChomp);
    }
    if (canLie && lieBlend > 0 && lieBlend < 1) {
      // Getting up / lying down: the standing pose sinks and fades as the lying
      // pose rises into place (and the other way round)
      spriteCtx.save();
      spriteCtx.globalAlpha = 1 - lieBlend;
      drawBodyWithReaction(Object.assign({}, drawState, { resting: false }), Math.round(petX), Math.round(petY),
                           petFacingLeft, 0, activeReaction, nowMs, 1 - 0.35 * lieBlend, false);
      spriteCtx.globalAlpha = lieBlend;
      drawBodyWithReaction(Object.assign({}, drawState, { resting: true }), Math.round(petX), Math.round(petY),
                           petFacingLeft, 0, activeReaction, nowMs, 0.8 + 0.2 * lieBlend, false);
      spriteCtx.restore();
    } else {
      // The lying pose is already flat, so it skips the mood squash
      var lying = drawState.resting && window.spriteHasLyingPose(drawState);
      drawBodyWithReaction(drawState, Math.round(petX), Math.round(petY) + walkBob, petFacingLeft, legFrame, activeReaction, nowMs,
                           lying ? 1 : window.spriteMood.scaleY(mood, moodFrame), walking);
    }
    if (evolutionReveal) {
      // About to evolve: the old form glows gold until the user clicks
      boostAnim();
      spriteCtx.save();
      spriteCtx.globalAlpha = REDUCED_MOTION ? 0.25 : 0.15 + 0.15 * Math.sin(nowMs / 250);
      spriteCtx.fillStyle = "#FFD600";
      spriteCtx.fillRect(Math.round(petX), Math.round(petY) + walkBob, bWidth, bHeight);
      spriteCtx.restore();
    }
    var guestBox = drawGuest(lastState, petX + bWidth / 2, nowMs, bWidth);
    drawCompanion(lastState, petX + bWidth / 2, guestBox, nowMs, bWidth);
    drawLeavingGuest(nowMs);
    if (chewing) { drawBreakBone(lastState, moodBox, petFacingLeft); }
    // The cat's mouse or bird, in its mouth on the way back
    if (catErrand && catErrand.kind === "gift" && !catErrand.cancelled && catErrand.phase !== "out") {
      var cgBox = carriedGiftBox(boxerBounds(lastState, bWidth, bHeight, petFacingLeft), nowMs);
      mgArt.drawCatGift(spriteCtx, cgBox.kind, cgBox.x, cgBox.y, mgArt.CAT_GIFT_PX, !petFacingLeft);
    }
    if (stageGame) { drawStageGame(stageGame, moodBox, petFacingLeft, nowMs, floorY); }
    var moodPxSize = window.spriteMood.px(moodBox);
    if (patting && window.spritePat.usesHand(lastState.spriteType)) {
      window.spritePat.drawHand(spriteCtx, patT, moodBox, petFacingLeft, moodPxSize);
    } else if (patting && activeReaction.prop) {
      window.spritePat.drawProp(spriteCtx, activeReaction.prop, patT, moodBox, moodPxSize);
    }
    if (careType === "cleaned") {
      // Sized to the poops (POO_SCALE), not the pet, so it's the same broom for everyone
      window.spriteCare.drawCleanTool(spriteCtx, window.spriteCare.cleanTool(lastState.spriteType), cleanPos,
                                      activeReaction.care.floorY, POO_SCALE);
    } else if (careType === "scolded") {
      window.spriteCare.drawScoldHand(spriteCtx, careT, moodBox, petFacingLeft, moodPxSize);
    }
    if (kicking) {
      window.spriteCare.drawKickBall(spriteCtx, window.spriteCare.kickBallPos(careT, moodBox, petFacingLeft,
                                     spriteCanvas.width), moodPxSize);
    }
    window.spriteMood.drawParticles(spriteCtx, moodParticles, moodPxSize);
    window.spriteMood.drawParticles(spriteCtx, patParticles, moodPxSize);
    window.spriteMood.drawParticles(spriteCtx, careParticles, moodPxSize);
    // AI-usage report: the pet holds a phone / tablet / laptop for as long as the bubble shows
    if (activeBubble && activeBubble.kind === "usage" && !lastState.sleeping) {
      window.spritePat.drawDevice(spriteCtx, window.spritePat.device(lastState.spriteType), moodBox, petFacingLeft,
                                  moodPxSize, (nowMs - activeBubble.startMs) / DEVICE_SLIDE_MS,
                                  bubbleAlpha(activeBubble, nowMs), animTick);
    }
    drawStatusIndicators(drawState, Math.round(petX), Math.round(petY) + walkBob);

    // ── Speech bubble ──────────────────────────────────────────────────────
    var _bScale   = STAGE_SCALES[lastState.stage] || 0.5;
    var _bSz      = Math.round(BASE_SIZE * petSizeMultiplier(lastState.spriteType, lastState.stage) * _bScale);
    var _bW       = effectiveBWidth(lastState, _bSz);
    var _petCx    = Math.round(petX) + Math.round(_bW / 2);
    var _petTopY  = Math.round(petY) + walkBob - headGap(lastState);
    drawKiss(_petCx, _petTopY, guestBox, nowMs);
    drawGiftDrop(guestBox, nowMs);
    if (activeBubble && activeBubble.kind === "companion" && companionBox) {
      // The companion's own lines (petted, hiss...) come from the companion
      drawSpeechBubble(Math.round(companionBox.x + companionBox.w / 2), companionBox.y, nowMs, 0,
                       Math.round(companionBox.w / 2));
    } else {
      drawSpeechBubble(_petCx, _petTopY, nowMs,
                       emojiClearance(drawState.sleeping || patting, moodPxSize), Math.round(_bW / 2));
    }
  }

  // ── Social on the canvas: visiting friend / partner, heir egg, kiss (v2.36.0) ──

  /** Events whose bubble is worth showing, most important first. */
  var SOCIAL_BUBBLE_EVENTS = ["married", "proposal_received", "matchmaker_arrived", "best_friends",
    "friend_gift_received", "friend_visit_started", "friend_played", "friend_gift_given",
    "friend_play_refused", "friend_gift_refused", "proposal_declined", "friend_waved_goodbye", "friend_visit_ended"];
  /** Companion events that get a bubble; always on (not gated by social features). */
  var COMPANION_BUBBLE_EVENTS = ["companion_hiss", "companion_curious", "companion_petted", "companion_pet_refused"];

  var GUEST_SLIDE_MS = 900;
  var GUEST_WAVE_MS = 700;
  var KISS_MS = 2600;
  var PARTNER_STAY_MIN_MS = 30000;
  var PARTNER_STAY_MAX_MS = 90000;
  var PARTNER_AWAY_MIN_MS = 20000;
  var PARTNER_AWAY_MAX_MS = 60000;
  var guestAnim = { key: "", startMs: 0 };
  var lastGuestDraw = null;
  var guestLeaving = null;
  var kissStartMs = 0;
  var partnerPresence = null;

  function socialGuestKey(who) {
    return who ? who.name + "|" + who.spriteType + "|" + who.petType : "";
  }

  /** One guest slot: friends take priority; a partner comes and goes between visits. */
  function socialGuest(state, nowMs) {
    if (!state || !state.alive || state.stage === "egg" || state.sleeping) {
      partnerPresence = null;
      return null;
    }
    var friend = state.visit && state.friend ? state.friend : null;
    if (!state.partner) { partnerPresence = null; return friend; }
    if (REDUCED_MOTION) { partnerPresence = null; return friend || state.partner; }
    var key = socialGuestKey(state.partner);
    if (!partnerPresence || partnerPresence.key !== key) {
      partnerPresence = { key: key, away: false, visiting: false,
        untilMs: nowMs + PARTNER_STAY_MIN_MS + Math.random() * (PARTNER_STAY_MAX_MS - PARTNER_STAY_MIN_MS) };
    }
    if (friend) { partnerPresence.visiting = true; return friend; }
    if (partnerPresence.visiting) {
      // Give a departing visitor the stage, then a short spell without a guest.
      partnerPresence.visiting = false;
      if (!kissStartMs || nowMs - kissStartMs >= KISS_MS) {
        partnerPresence.away = true;
        partnerPresence.untilMs = nowMs + PARTNER_AWAY_MIN_MS + Math.random() * (PARTNER_AWAY_MAX_MS - PARTNER_AWAY_MIN_MS);
      }
    }
    var busy = (kissStartMs && nowMs - kissStartMs < KISS_MS) || (friendGame && inMinigame());
    if (nowMs >= partnerPresence.untilMs && !busy) {
      partnerPresence.away = !partnerPresence.away;
      var minMs = partnerPresence.away ? PARTNER_AWAY_MIN_MS : PARTNER_STAY_MIN_MS;
      var maxMs = partnerPresence.away ? PARTNER_AWAY_MAX_MS : PARTNER_STAY_MAX_MS;
      partnerPresence.untilMs = nowMs + minMs + Math.random() * (maxMs - minMs);
    }
    return partnerPresence.away ? null : state.partner;
  }

  /** A drawable state for a guest: the pet's own stage (a child at least), standing, in the guest's look. */
  function guestState(state, who) {
    return Object.assign({}, state, {
      name: who.name, spriteType: who.spriteType, petType: who.petType,
      stage: state.stage === "baby" ? "child" : state.stage,
      sleeping: false, sick: false, resting: false, displayMood: null, weight: 40, poops: 0,
    });
  }

  /**
   * Playing together: tag along beside the pet on `side` (-1 left, 1 right), walking
   * after it as it moves. Keeps the wander state `g` in step. {x, facingLeft, frame}.
   */
  function followPet(g, w, W, petCx, halfPet, side, nowMs) {
    var tx = side < 0 ? petCx - halfPet - w + 2 : petCx + halfPet - 2;
    tx = Math.max(2, Math.min(W - w - 2, tx));
    var dt = Math.min(0.1, Math.max(0, (nowMs - (g.followLastMs || nowMs)) / 1000));
    g.followLastMs = nowMs;
    g.lastMs = nowMs;
    var dx = tx - g.x;
    // Hysteresis: set off once well away from the spot, keep going until right there
    if (!g.followMoving && Math.abs(dx) > FOLLOW_START_PX) { g.followMoving = true; }
    else if (g.followMoving && Math.abs(dx) <= 1.5) { g.followMoving = false; g.followStillSinceMs = nowMs; }
    if (g.followMoving) {
      g.x += Math.sign(dx) * Math.min(Math.abs(dx), 90 * dt);
      g.dir = dx < 0 ? -1 : 1;
    }
    g.pauseUntilMs = Math.max(g.pauseUntilMs || 0, nowMs + 300);
    g.meetUntilMs = 0;
    g.nextMeetMs = Math.max(g.nextMeetMs || 0, nowMs + 3000);
    // Face the way it walks; once settled a moment, turn to the pet. Never flip faster than FOLLOW_TURN_MS.
    var want = g.followMoving ? dx < 0
      : (nowMs - (g.followStillSinceMs || 0) >= FOLLOW_FACE_PET_MS ? petCx < g.x + w / 2 : g.followFacingLeft);
    if (g.followFacingLeft === undefined) { g.followFacingLeft = want; g.followTurnMs = nowMs; }
    if (want !== g.followFacingLeft && nowMs - (g.followTurnMs || 0) >= FOLLOW_TURN_MS) {
      g.followFacingLeft = want;
      g.followTurnMs = nowMs;
    }
    return { x: Math.round(g.x), facingLeft: !!g.followFacingLeft,
             frame: g.followMoving ? Math.floor(nowMs / 150) % 2 : 0 };
  }
  var FOLLOW_START_PX = 6;
  var FOLLOW_FACE_PET_MS = 500;
  var FOLLOW_TURN_MS = 300;

  /** Forget the follow state so the next game starts fresh. */
  function resetFollow(g) {
    if (!g) { return; }
    g.followSide = 0; g.followLastMs = 0; g.followMoving = false;
    g.followFacingLeft = undefined; g.followTurnMs = 0; g.followStillSinceMs = 0;
  }

  /** The last game result, for everyone on stage to react to: {won, startMs}, or null. */
  var gameCheer = null;

  /** Hop on a win: the y offset for a game reaction right now (0 when none or a loss). */
  function gameCheerBob(nowMs) {
    if (!gameCheer || nowMs - gameCheer.startMs >= COMPANION_CHEER_MS || !gameCheer.won) { return 0; }
    var ct = (nowMs - gameCheer.startMs) / COMPANION_CHEER_MS;
    return -Math.abs(Math.sin(ct * Math.PI * 3)) * 10;
  }

  /**
   * Slide in from the edge away from the pet, then wander independently and
   * sometimes walk over to meet the pet face to face for GUEST_MEET_MS.
   * Finish the previous guest's goodbye before letting the next one enter.
   * Hidden during stage games.
   * @returns {{x:number,y:number,w:number,h:number}|null} its box, or null when none
   */
  function drawGuest(state, petCx, nowMs, petW) {
    if (!state || !state.alive || state.stage === "egg" || state.sleeping || stageGame || !socialEnabled) {
      guestAnim = { key: "", startMs: 0 };
      lastGuestDraw = null;
      guestLeaving = null;
      partnerPresence = null;
      return null;
    }
    var who = socialGuest(state, nowMs);
    var key = socialGuestKey(who);
    if (REDUCED_MOTION) { guestLeaving = null; }
    if (guestAnim.key !== key) {
      if (lastGuestDraw && !REDUCED_MOTION) { guestLeaving = { startMs: nowMs, from: lastGuestDraw }; }
      lastGuestDraw = null;
      guestAnim = { key: "", startMs: 0 };
    }
    if (!who || guestLeaving) { return null; }
    var gs = guestState(state, who);
    var scale = STAGE_SCALES[gs.stage] || 0.5;
    var size = Math.round(BASE_SIZE * petSizeMultiplier(gs.spriteType, gs.stage) * scale);
    var w = effectiveBWidth(gs, size);
    var h = petBoxHeight(gs, w);
    var W = spriteCanvas.width;
    if (guestAnim.key !== key) {
      guestAnim = { key: key, startMs: nowMs, onRight: petCx < W / 2, wander: null };
    }
    var onRight = guestAnim.onRight;
    var homeX = onRight ? W - w - 6 : 6;
    var y = spriteCanvas.height - h - 12;
    var t = REDUCED_MOTION ? 1 : Math.min(1, (nowMs - guestAnim.startMs) / GUEST_SLIDE_MS);
    var x;
    var facingLeft = onRight;
    var frame = 0;
    if (t < 1) {
      var ease = 1 - Math.pow(1 - t, 3);
      var startX = onRight ? W + 4 : -w - 4;
      x = Math.round(startX + (homeX - startX) * ease);
      frame = Math.floor(nowMs / 150) % 2;
    } else if (!REDUCED_MOTION) {
      var gw = guestAnim.wander;
      var step;
      if (gw && friendGame && inMinigame()) {
        // A game together: the guest tags along beside the pet on its nearer side
        if (!gw.followSide) { gw.followSide = gw.x + w / 2 < petCx ? -1 : 1; }
        step = followPet(gw, w, W, petCx, (petW || w) / 2, gw.followSide, nowMs);
      } else {
        if (gw) { resetFollow(gw); }
        step = wanderGuest(homeX, w, W, petCx, nowMs);
      }
      x = step.x; facingLeft = step.facingLeft; frame = step.frame;
      if (friendGame) { y += gameCheerBob(nowMs); }
    } else {
      x = homeX;
    }
    drawBody(gs, x, y, facingLeft, frame);
    lastGuestDraw = { gs: gs, x: x, y: y, w: w, onRight: x + w / 2 >= W / 2 };
    return { x: x, y: y, w: w, h: h };
  }

  // ── Companion animal (Stugotchi's cat) ──────────────────────────────────

  /** Scale of the standalone cat sprite: adult/senior are 75% of their former 0.66 scale. */
  var COMPANION_SCALE = { egg: 0.5, baby: 0.5, child: 0.5, teen: 0.58, adult: 0.495, senior: 0.495 };
  var COMPANION_SAD = 25;
  var COMPANION_FLIP_MIN_MS = 4000;
  var COMPANION_FLIP_MAX_MS = 8000;
  var COMPANION_TURN_MS = 1000;
  var COMPANION_FACE_SETTLE_MS = 350;
  var companionAnim = { key: "", onRight: true, wander: null, metVisitor: "",
    flipMinMs: COMPANION_FLIP_MIN_MS, flipMaxMs: COMPANION_FLIP_MAX_MS };
  /** The companion's own food while the pet eats: {kind:"tuna"|"milk", startMs, durationMs}, or null. */
  var companionMeal = null;
  /** Pet cat: the pet walks over, then strokes it. {phase:"walk"|"pet", startMs, untilMs}, or null. */
  var companionPetting = null;
  var COMPANION_PET_MS = 2200;
  var COMPANION_PET_WALK_MAX_MS = 5000;
  /** The companion's reaction to a game result: {won:boolean, startMs}, or null. */
  var companionCheer = null;
  var COMPANION_CHEER_MS = 1400;
  /** Where the companion was drawn last frame ({x, y, w, h}), so the pet can walk to it. */
  var companionBox = null;

  /** True while a pop-up minigame (or the game picker) is open: the pet and its companion play side by side. */
  function inMinigame() {
    return !!(mgPanels && !mgPanels.classList.contains("hidden") && !stageGame);
  }
  var COMPANION_FOOD = {
    tuna: { px: [[0,3,3,3,3,0],[1,1,1,1,1,1],[1,2,2,2,2,1],[1,1,1,1,1,1]], colours: { 1: "#A8B0B8", 2: "#2F6FB5", 3: "#E8A0A0" } },
    milk: { px: [[0,2,2,2,2,2,0],[1,1,1,1,1,1,1],[0,1,1,1,1,1,0]], colours: { 1: "#7FA7C9", 2: "#FFFFFF" } },
  };

  /** Draw the companion's food on the floor, feet line `feetY`, centred on `cx`. */
  function drawCompanionFood(kind, cx, feetY) {
    var food = COMPANION_FOOD[kind];
    var s = 2;
    var fx = Math.round(cx - food.px[0].length * s / 2);
    var fy = feetY - food.px.length * s;
    drawGridOutline(food.px, fx, fy, s, "rgba(0,0,0,0.55)");
    food.px.forEach(function (row, ry) {
      row.forEach(function (cell, rx) {
        if (!cell) { return; }
        spriteCtx.fillStyle = food.colours[cell];
        spriteCtx.fillRect(fx + rx * s, fy + ry * s, s, s);
      });
    });
  }

  /** The companion's size on the stage: {w, h, fullW, fullH, f, cs}. */
  function companionSize(state) {
    var cs = companionState(state);
    var f = COMPANION_SCALE[cs.stage] || 0.5;
    var size = Math.round(BASE_SIZE * petSizeMultiplier(cs.spriteType, cs.stage) * (STAGE_SCALES[cs.stage] || 0.5));
    var fullW = effectiveBWidth(cs, size);
    var fullH = petBoxHeight(cs, fullW);
    return { cs: cs, f: f, fullW: fullW, fullH: fullH, w: Math.round(fullW * f), h: Math.round(fullH * f) };
  }

  /** Draw the companion's small cat tree; call before the pet so it stands behind everyone. */
  function drawCompanionTree(state) {
    if (!state || !state.companion || !state.alive || state.stage === "egg" || stageGame) { return; }
    if (!window.backgroundArt || !window.backgroundArt.drawCatTree) { return; }
    var sz = companionSize(state);
    window.backgroundArt.drawCatTree(spriteCtx, companionTreeBox(sz.w, sz.h), window.backgroundArt.darkness(new Date()));
  }

  /**
   * The companion's small cat tree: just left of the rightmost background tree
   * (the left edge when the scene has none), or mid-stage in winter so it stays
   * clear of the snowman; a perch wide enough for the companion and about twice
   * its height. {x, y, w, h, p}, y = top of the perch.
   */
  function companionTreeBox(catW, catH) {
    var p = 3;
    var w = Math.max(8 * p, Math.ceil((catW * 0.8) / p) * p);
    var h = Math.max(14 * p, Math.ceil((catH * 1.1) / p) * p);
    var x = 4;
    var bg = window.backgroundArt;
    if (bg && bg.layout && bg.getActiveSeason) {
      var season = bg.getActiveSeason(BG_MODE, new Date());
      if (season !== "plain") {
        var scene = bg.layout(season, spriteCanvas.width, spriteCanvas.height,
                              bg.isChristmas && bg.isChristmas(BG_MODE, new Date()));
        var trees = scene.trees || [];
        var edge = trees[trees.length - 1];
        if (scene.christmasTree) { x = Math.round((spriteCanvas.width - w) / 2); }
        else if (edge) { x = Math.max(4, Math.round(edge.x - w - 2 * p)); }
      }
    }
    return { x: x, y: spriteCanvas.height - 12 - h, w: w, h: h, p: p };
  }

  /** A drawable state for the companion: the pet's stage, its own look, sad when its happiness is low. */
  function companionState(state) {
    var c = state.companion;
    return Object.assign({}, state, {
      name: "", spriteType: c.spriteType,
      sick: false, resting: !!state.sleeping, weight: 40, poops: 0,
      happiness: c.happiness, hunger: c.hunger,
      displayMood: c.happiness < COMPANION_SAD || c.hunger < COMPANION_SAD ? "sad" : null,
    });
  }

  /**
   * Draw the companion, shrunk by COMPANION_SCALE, on the side away from the
   * visitor (or the pet). It wanders like a visitor and now and then walks
   * over to the pet, waiting its turn if the visitor is meeting the pet; when
   * a friend arrives it goes to meet the friend once. Sleeps when the pet sleeps.
   * Always on: does not depend on social features.
   * @returns {{x:number,y:number,w:number,h:number}|null} its box, or null when none
   */
  function drawCompanion(state, petCx, guestBox, nowMs, petW) {
    if (!state || !state.companion || !state.alive || state.stage === "egg" || stageGame) { companionBox = null; return null; }
    var sz = companionSize(state);
    var cs = sz.cs, f = sz.f, fullH = sz.fullH, w = sz.w, h = sz.h;
    var W = spriteCanvas.width;
    var key = cs.spriteType + "|" + (guestBox ? "guest" : "solo");
    if (companionAnim.key !== key) {
      var guestCx = guestBox ? guestBox.x + guestBox.w / 2 : null;
      var onRight = guestCx !== null ? guestCx < W / 2 : petCx < W / 2;
      var keepX = companionAnim.wander ? companionAnim.wander.x : null;
      companionAnim = { key: key, onRight: onRight, wander: null, metVisitor: companionAnim.metVisitor,
        flipMinMs: COMPANION_FLIP_MIN_MS, flipMaxMs: COMPANION_FLIP_MAX_MS,
        facingLeft: companionAnim.facingLeft, turnMs: companionAnim.turnMs };
      if (keepX !== null) {
        wanderGuest(keepX, w, W, petCx, nowMs, companionAnim);
        companionAnim.wander.nextMeetMs = nowMs + GUEST_MEET_GAP_MIN_MS;
      }
    }
    var homeX = companionAnim.onRight ? W - w - 6 : 6;
    var y = spriteCanvas.height - h - 12;
    var x = homeX;
    var facingLeft = companionAnim.onRight;
    var frame = 0;
    var tree = companionTreeBox(w, h);
    var canLie = !!(window.spriteHasLyingPose && window.spriteHasLyingPose(cs));
    var loungeOk = false;
    var eating = companionMeal && nowMs - companionMeal.startMs < companionMeal.durationMs ? companionMeal : null;
    if (!eating) { companionMeal = null; }
    if (state.sleeping) {
      // Sleeps right where it is: up on the perch if it was there, else on the floor
      var slClimb = companionAnim.climb;
      if (slClimb && (slClimb.phase === "perch" || slClimb.phase === "up")) {
        slClimb.phase = "perch";
        slClimb.untilMs = Math.max(slClimb.untilMs, nowMs + 4000);   // stay up a moment after waking
        x = companionPerchX(tree, w); y = companionPerchY(tree, h); facingLeft = false;
      } else {
        companionAnim.climb = null;
        if (companionAnim.wander) { x = Math.round(companionAnim.wander.x); facingLeft = companionAnim.wander.dir < 0; }
      }
    } else if (!REDUCED_MOTION) {
      if (!companionAnim.wander) {
        wanderGuest(homeX, w, W, petCx, nowMs, companionAnim);
        companionAnim.wander.nextMeetMs = nowMs + GUEST_MEET_GAP_MIN_MS;   // after the visitor's first meet
      }
      var cw = companionAnim.wander;
      var visitorKey = guestBox && state.visit && state.friend ? state.friend.name : "";
      var target = petCx;
      if (visitorKey && companionAnim.metVisitor !== visitorKey) {
        // A friend just arrived: go and meet them once
        target = guestBox.x + guestBox.w / 2;
        if (cw.meetUntilMs === 0 && cw.nextMeetMs > nowMs) { cw.nextMeetMs = nowMs; }
        if (cw.meetUntilMs > 0) { companionAnim.metVisitor = visitorKey; }
      } else if (cw.meetUntilMs === 0 && nowMs >= cw.nextMeetMs &&
                 guestAnim.wander && guestAnim.wander.meetUntilMs > nowMs - 1500) {
        cw.nextMeetMs = nowMs + 4000;   // the visitor is with the pet: wait a turn
      }
      var step = wanderGuest(homeX, w, W, target, nowMs, companionAnim);
      x = step.x; facingLeft = step.facingLeft; frame = step.frame;
      var halfPet = (petW || w * 2) / 2;
      if (companionPetting) {
        // Pet cat: hold still and face the pet as it comes over
        cw.pauseUntilMs = Math.max(cw.pauseUntilMs, nowMs + 300);
        x = cw.x; frame = 0;
        facingLeft = petCx < x + w / 2;
      } else if (inMinigame()) {
        // Playing together: tag along beside the pet; the side is fixed for the whole game
        // (opposite a visiting friend's side, else whichever is nearer at the start)
        if (!cw.followSide) {
          var gwSide = guestAnim.wander && guestAnim.wander.followSide;
          cw.followSide = gwSide ? -gwSide
            : guestBox ? (guestBox.x + guestBox.w / 2 < petCx ? 1 : -1)
            : (cw.x + w / 2 < petCx ? -1 : 1);
        }
        var fs = followPet(cw, w, W, petCx, halfPet, cw.followSide, nowMs);
        x = fs.x; facingLeft = fs.facingLeft; frame = fs.frame;
      } else {
        resetFollow(cw);
      }
      // Now and then it climbs its cat tree and sits on the perch for a while
      var climbBusy = !!(companionPetting || inMinigame() || eating ||
                         (visitorKey && companionAnim.metVisitor !== visitorKey));
      var cl = companionClimbStep(cw, tree, w, h, y, nowMs, climbBusy);
      if (cl) { x = cl.x; y = cl.y; facingLeft = cl.facingLeft; frame = cl.frame; }
      // A senior lounges most of the time between short strolls, like the cat character
      if (canLie) {
        var ln = mgArt.catLoungeStep(!!companionAnim.lounging, companionAnim.loungeUntilMs || 0, nowMs, Math.random);
        companionAnim.lounging = ln.lounging;
        companionAnim.loungeUntilMs = ln.untilMs;
        var clPhase = companionAnim.climb && companionAnim.climb.phase;
        loungeOk = companionAnim.lounging && !climbBusy && (!clPhase || clPhase === "perch");
        if (loungeOk && !cl) {
          cw.pauseUntilMs = Math.max(cw.pauseUntilMs, nowMs + 300);
          x = Math.round(cw.x); frame = 0;
        }
      }
      if (eating) {
        // Stop where it is while it eats (the wander resumes afterwards)
        cw.pauseUntilMs = Math.max(cw.pauseUntilMs, companionMeal.startMs + companionMeal.durationMs);
        frame = 0;
      }
    }
    facingLeft = companionFacingStep(companionAnim, facingLeft, nowMs, !!state.sleeping);
    var bob = 0;
    if (eating && !state.sleeping) {
      var et = (nowMs - eating.startMs) / eating.durationMs;
      bob = -Math.abs(Math.sin(et * Math.PI * (eating.kind === "tuna" ? 2 : 1))) * 6;
      drawCompanionFood(eating.kind, facingLeft ? x - 4 : x + w + 4, spriteCanvas.height - 12);
    }
    var petPhase = companionPetting && companionPetting.phase === "pet" && !state.sleeping;
    if (petPhase) { bob = -Math.abs(Math.sin(nowMs / 250)) * 3; }
    var cheerSad = false;
    if (companionCheer && nowMs - companionCheer.startMs < COMPANION_CHEER_MS && !state.sleeping) {
      var ct = (nowMs - companionCheer.startMs) / COMPANION_CHEER_MS;
      if (companionCheer.won) { bob = -Math.abs(Math.sin(ct * Math.PI * 3)) * 10; }
      else { cheerSad = true; }
    } else if (companionCheer) {
      companionCheer = null;
    }
    if (cheerSad) { cs = Object.assign({}, cs, { displayMood: "sad" }); }
    // Lying pose (senior): asleep, settled on the perch, or lounging; eases over like the cat character
    var lie = 0;
    if (canLie) {
      var pc = companionAnim.climb;
      var hopping = !!(pc && (pc.phase === "up" || pc.phase === "down" || pc.phase === "walk"));
      var moved = companionAnim.lastX !== undefined && Math.abs(x - companionAnim.lastX) > 0.5;
      if (moved || frame !== 0 || hopping) { companionAnim.stillSinceMs = -1; }
      else if (!(companionAnim.stillSinceMs >= 0)) { companionAnim.stillSinceMs = nowMs; }
      var wantsLie = !!state.sleeping || !!(pc && pc.phase === "perch") || loungeOk;
      var poseDt = companionAnim.poseLastMs ? Math.min(100, nowMs - companionAnim.poseLastMs) : 0;
      companionAnim.poseLastMs = nowMs;
      companionAnim.lie = REDUCED_MOTION ? (wantsLie ? 1 : 0) : mgArt.catPoseStep(companionAnim.lie || 0, {
        wantsLie: wantsLie,
        mustStand: hopping || frame !== 0 || (inMinigame() && !state.sleeping),
        reacting: !!(petPhase || eating || companionCheer),
        stillMs: state.sleeping ? mgArt.CAT_LIE_DELAY_MS : (companionAnim.stillSinceMs < 0 ? 0 : nowMs - companionAnim.stillSinceMs),
      }, poseDt);
      lie = companionAnim.lie;
    }
    companionAnim.lastX = x;
    spriteCtx.save();
    spriteCtx.translate(x, y + h + bob);
    spriteCtx.scale(f, f);
    if (lie > 0 && lie < 1) {
      spriteCtx.globalAlpha = 1 - lie;
      drawBody(Object.assign({}, cs, { resting: false }), 0, -fullH, facingLeft, frame);
      spriteCtx.globalAlpha = lie;
      drawBody(Object.assign({}, cs, { resting: true }), 0, -fullH, facingLeft, frame);
    } else {
      drawBody(lie >= 1 ? Object.assign({}, cs, { resting: true }) : cs, 0, -fullH, facingLeft, frame);
    }
    spriteCtx.restore();
    if (petPhase) {
      spriteCtx.save();
      spriteCtx.font = "12px sans-serif";
      spriteCtx.textAlign = "center";
      spriteCtx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(nowMs / 300));
      spriteCtx.fillText("💕", x + w / 2, y - 4 + bob - (nowMs / 60) % 8);
      spriteCtx.restore();
    }
    companionBox = { x: x, y: y + bob, w: w, h: h };
    return companionBox;
  }

  /** Keep one facing across wander, meetings, games and climbing; ignore brief target jitter. */
  function companionFacingStep(anim, wanted, nowMs, sleeping) {
    if (anim.facingLeft === undefined) {
      anim.facingLeft = wanted;
      anim.turnMs = nowMs;
    }
    if (sleeping || wanted === anim.facingLeft) {
      anim.pendingFacing = undefined;
      return anim.facingLeft;
    }
    if (anim.pendingFacing !== wanted) {
      anim.pendingFacing = wanted;
      anim.pendingSinceMs = nowMs;
    }
    if (nowMs - anim.turnMs >= COMPANION_TURN_MS &&
        nowMs - anim.pendingSinceMs >= COMPANION_FACE_SETTLE_MS) {
      anim.facingLeft = wanted;
      anim.turnMs = nowMs;
      anim.pendingFacing = undefined;
    }
    return anim.facingLeft;
  }

  /** Climbs: walk over, hop up, sit a while on the perch, hop down. */
  var COMPANION_CLIMB_GAP_MIN_MS = 25000;
  var COMPANION_CLIMB_GAP_MAX_MS = 45000;
  var COMPANION_PERCH_MIN_MS = 10000;
  var COMPANION_PERCH_MAX_MS = 18000;
  var COMPANION_HOP_MS = 450;
  var COMPANION_CLIMB_WALK_PPS = 35;

  function companionPerchX(tree, w) { return tree.x + Math.round((tree.w - w) / 2); }
  function companionPerchY(tree, h) { return tree.y - h + Math.round(h * 0.08); }

  /**
   * One frame of the companion's cat-tree climb (companionAnim.climb). Starts one
   * every COMPANION_CLIMB_GAP_* when not busy; `busy` (petting, a game, eating,
   * meeting a visitor) calls it down. {x, y, facingLeft, frame} while climbing, else null.
   */
  function companionClimbStep(cw, tree, w, h, floorY, nowMs, busy) {
    var a = companionAnim;
    if (!a.climbNextMs) { a.climbNextMs = nowMs + COMPANION_CLIMB_GAP_MIN_MS * 0.6; }
    var c = a.climb;
    if (!c) {
      if (busy || nowMs < a.climbNextMs || cw.meetUntilMs > 0) { return null; }
      c = a.climb = { phase: "walk", startMs: nowMs, untilMs: 0, lastMs: nowMs };
    }
    var px = companionPerchX(tree, w);
    var py = companionPerchY(tree, h);
    var out = null;
    if (c.phase === "walk") {
      if (busy) { a.climb = null; return null; }
      var dt = Math.min(0.1, Math.max(0, (nowMs - c.lastMs) / 1000));
      c.lastMs = nowMs;
      var dx = px - cw.x;
      if (Math.abs(dx) <= 1) {
        cw.x = px;
        c.phase = "up"; c.startMs = nowMs;
      } else {
        cw.x += Math.sign(dx) * Math.min(Math.abs(dx), COMPANION_CLIMB_WALK_PPS * dt);
        out = { x: Math.round(cw.x), y: floorY, facingLeft: dx < 0, frame: Math.floor(nowMs / 150) % 2 };
      }
    }
    if (c.phase === "up" || c.phase === "down") {
      var t = Math.min(1, (nowMs - c.startMs) / COMPANION_HOP_MS);
      var from = c.phase === "up" ? floorY : py;
      var to = c.phase === "up" ? py : floorY;
      var arc = Math.sin(t * Math.PI) * Math.max(6, h * 0.3);
      out = { x: px, y: Math.round(from + (to - from) * t - arc), facingLeft: false, frame: 0 };
      if (t >= 1) {
        if (c.phase === "up") {
          c.phase = "perch";
          c.untilMs = nowMs + COMPANION_PERCH_MIN_MS + Math.random() * (COMPANION_PERCH_MAX_MS - COMPANION_PERCH_MIN_MS);
        } else {
          a.climb = null;
          a.climbNextMs = nowMs + COMPANION_CLIMB_GAP_MIN_MS + Math.random() * (COMPANION_CLIMB_GAP_MAX_MS - COMPANION_CLIMB_GAP_MIN_MS);
          cw.x = px;
          return null;
        }
      }
    }
    if (c.phase === "perch") {
      if (busy || nowMs >= c.untilMs) { c.phase = "down"; c.startMs = nowMs; }
      out = { x: px, y: py, facingLeft: false, frame: 0 };
    }
    // Hold the floor wander in place while it is away on the tree
    cw.x = out ? (c.phase === "walk" ? cw.x : px) : cw.x;
    cw.lastMs = nowMs;
    cw.pauseUntilMs = Math.max(cw.pauseUntilMs || 0, nowMs + 300);
    cw.meetUntilMs = 0;
    cw.nextMeetMs = Math.max(cw.nextMeetMs || 0, nowMs + 3000);
    return out;
  }
  var GUEST_MEET_MS = 2000;
  var GUEST_MEET_GAP_MIN_MS = 12000;
  var GUEST_MEET_GAP_MAX_MS = 25000;

  /**
   * One frame of the visitor's own idle wander, kept in guestAnim.wander:
   * it paces at its own speed and flips direction every few seconds, staying
   * clear of the edges. Every GUEST_MEET_GAP_* it walks up beside the pet
   * and both face each other for GUEST_MEET_MS.
   */
  function wanderGuest(homeX, w, W, petCx, nowMs, anim) {
    anim = anim || guestAnim;
    var g = anim.wander;
    if (!g) {
      g = anim.wander = {
        x: homeX, lastMs: nowMs,
        dir: anim.onRight ? -1 : 1,
        speed: 10 + Math.random() * 10,           // px per second; the pet has its own pace
        nextFlipMs: nowMs + (anim.flipMinMs || 1500) + Math.random() * ((anim.flipMaxMs || 4000) - (anim.flipMinMs || 1500)),
        pauseUntilMs: 0,
        nextMeetMs: nowMs + GUEST_MEET_GAP_MIN_MS * 0.5,
        meetUntilMs: 0,
      };
    }
    var dt = Math.min(0.1, Math.max(0, (nowMs - g.lastMs) / 1000));
    g.lastMs = nowMs;
    var minX = 4;
    var maxX = W - w - 4;
    var visitorLeftOfPet = g.x + w / 2 < petCx;

    // Meeting: walk to just beside the pet, then stand face to face.
    if (g.meetUntilMs > 0) {
      if (nowMs < g.meetUntilMs) { return { x: Math.round(g.x), facingLeft: !visitorLeftOfPet, frame: 0 }; }
      g.meetUntilMs = 0;
      g.dir = visitorLeftOfPet ? -1 : 1;    // turn away and wander off
      g.nextMeetMs = nowMs + GUEST_MEET_GAP_MIN_MS + Math.random() * (GUEST_MEET_GAP_MAX_MS - GUEST_MEET_GAP_MIN_MS);
      g.nextFlipMs = nowMs + (anim.flipMinMs || 2000) + Math.random() * ((anim.flipMaxMs || 4000) - (anim.flipMinMs || 2000));
    }
    if (nowMs >= g.nextMeetMs) {
      var gap = Math.round(w * 0.55) + 6;
      var targetX = Math.max(minX, Math.min(maxX, visitorLeftOfPet ? petCx - gap - w : petCx + gap));
      var dx = targetX - g.x;
      if (Math.abs(dx) <= 1.5) {
        g.x = targetX;
        g.meetUntilMs = nowMs + GUEST_MEET_MS;
        return { x: Math.round(g.x), facingLeft: !visitorLeftOfPet, frame: 0 };
      }
      g.dir = dx < 0 ? -1 : 1;
      g.x += g.dir * Math.min(Math.abs(dx), g.speed * 1.6 * dt);
      return { x: Math.round(g.x), facingLeft: g.dir < 0, frame: Math.floor(nowMs / 150) % 2 };
    }

    // Idle wander: pace, sometimes stop for a moment, flip at random or at an edge.
    if (nowMs < g.pauseUntilMs) {
      return { x: Math.round(g.x), facingLeft: g.dir < 0, frame: 0 };
    }
    if (nowMs >= g.nextFlipMs) {
      if (Math.random() < 0.35) { g.pauseUntilMs = nowMs + 600 + Math.random() * 1200; }
      g.dir = -g.dir;
      g.nextFlipMs = nowMs + (anim.flipMinMs || 1500) + Math.random() * ((anim.flipMaxMs || 4500) - (anim.flipMinMs || 1500));
    }
    g.x += g.dir * g.speed * dt;
    if (g.x <= minX) {
      g.x = minX; g.dir = 1;
      if (anim.flipMinMs) { g.nextFlipMs = nowMs + anim.flipMinMs + Math.random() * (anim.flipMaxMs - anim.flipMinMs); }
    }
    if (g.x >= maxX) {
      g.x = maxX; g.dir = -1;
      if (anim.flipMinMs) { g.nextFlipMs = nowMs + anim.flipMinMs + Math.random() * (anim.flipMaxMs - anim.flipMinMs); }
    }
    return { x: Math.round(g.x), facingLeft: g.dir < 0, frame: Math.floor(nowMs / 200) % 2 };
  }

  /**
   * The departing friend or partner waves (hops) for GUEST_WAVE_MS, then
   * slides out past the nearer edge. No other guest enters until it is gone.
   */
  function drawLeavingGuest(nowMs) {
    if (!guestLeaving || stageGame || !socialEnabled) { guestLeaving = null; return; }
    var g = guestLeaving.from;
    var elapsed = nowMs - guestLeaving.startMs;
    var W = spriteCanvas.width;
    var endX = g.onRight ? W + 4 : -g.w - 4;
    if (REDUCED_MOTION || elapsed >= GUEST_WAVE_MS + GUEST_SLIDE_MS) { guestLeaving = null; return; }
    if (elapsed < GUEST_WAVE_MS) {
      var hop = Math.floor(elapsed / 150) % 2 === 0 ? 0 : -3;
      drawBody(g.gs, g.x, g.y + hop, g.onRight, 0);
      return;
    }
    var t = (elapsed - GUEST_WAVE_MS) / GUEST_SLIDE_MS;
    var x = Math.round(g.x + (endX - g.x) * t * t);
    drawBody(g.gs, x, g.y, !g.onRight, Math.floor(nowMs / 150) % 2);
  }

  /** Hearts floating between the pet and its new partner for KISS_MS after a marriage. */
  function drawKiss(petCx, petTopY, guestBox, nowMs) {
    if (!kissStartMs || !guestBox || !lastState || !lastState.partner ||
        guestAnim.key !== socialGuestKey(lastState.partner)) { return; }
    var t = (nowMs - kissStartMs) / KISS_MS;
    if (t >= 1 || t < 0) { kissStartMs = 0; return; }
    var midX = (petCx + guestBox.x + guestBox.w / 2) / 2;
    var baseY = Math.min(petTopY, guestBox.y) - 2;
    spriteCtx.save();
    spriteCtx.font = "12px sans-serif";
    spriteCtx.textAlign = "center";
    spriteCtx.fillStyle = "#e0457b";
    for (var i = 0; i < 3; i++) {
      var p = (t * 2 + i / 3) % 1;
      spriteCtx.globalAlpha = 1 - p;
      spriteCtx.fillText("♥", Math.round(midX + Math.sin((p + i) * 6) * 8), Math.round(baseY - p * 24));
    }
    spriteCtx.restore();
  }

  /** When each stage toy last got played with (ms), for its bounce. */
  var toyPlayedAt = {};
  var TOY_BOUNCE_MS = 1200;

  /** Decorations along the back of the stage and toys on the floor in front (the trainer's placed items). */
  function drawDecor(state) {
    var placed = state && state.alive && state.trainer ? (state.trainer.placedItems || []) : [];
    if (placed.length === 0 || stageGame) { return; }
    var decor = placed.filter(function (id) { return ITEM_INFO[id] && ITEM_INFO[id][2] === "decor"; });
    var toys = placed.filter(function (id) { return ITEM_INFO[id] && ITEM_INFO[id][2] === "toy"; });
    var W = spriteCanvas.width;
    var H = spriteCanvas.height;
    var now = Date.now();
    spriteCtx.save();
    // Emoji take the fill's alpha: without an opaque fill they borrow the faint ground line's
    spriteCtx.fillStyle = "#000";
    spriteCtx.globalAlpha = 1;
    spriteCtx.textAlign = "center";
    spriteCtx.textBaseline = "bottom";
    spriteCtx.font = "14px sans-serif";
    for (var i = 0; i < decor.length; i++) {
      spriteCtx.fillText(ITEM_INFO[decor[i]][0], Math.round(W * (i + 1) / (decor.length + 1)), H - 14);
    }
    spriteCtx.font = "12px sans-serif";
    for (var j = 0; j < toys.length; j++) {
      var since = now - (toyPlayedAt[toys[j]] || 0);
      var hop = REDUCED_MOTION || since > TOY_BOUNCE_MS ? 0 : Math.round(Math.abs(Math.sin(since / 120)) * 10 * (1 - since / TOY_BOUNCE_MS));
      spriteCtx.fillText(ITEM_INFO[toys[j]][0], Math.round(W * (j + 0.5) / Math.max(3, toys.length)), H - 2 - hop);
    }
    spriteCtx.restore();
  }

  var GIFT_HOLD_MS = 900;
  var GIFT_DROP_MS = 500;
  var GIFT_REST_MS = 1600;
  /** A friend's gift: held over the visitor's head, dropped to the floor, then picked up (faded). */
  var giftDrop = null;

  function drawGiftDrop(guestBox, nowMs) {
    if (!giftDrop) { return; }
    var t = nowMs - giftDrop.startMs;
    if (t > GIFT_HOLD_MS + GIFT_DROP_MS + GIFT_REST_MS || REDUCED_MOTION) { giftDrop = null; return; }
    if (guestBox) { giftDrop.x = guestBox.x + guestBox.w / 2; giftDrop.topY = guestBox.y; }
    if (giftDrop.x === undefined) { return; }
    var floorY = spriteCanvas.height - 12;
    var y;
    if (t < GIFT_HOLD_MS) {
      y = giftDrop.topY - 2;
    } else {
      var d = Math.min(1, (t - GIFT_HOLD_MS) / GIFT_DROP_MS);
      y = giftDrop.topY - 2 + (floorY - (giftDrop.topY - 2)) * d * d;
    }
    spriteCtx.save();
    spriteCtx.font = "14px sans-serif";
    spriteCtx.textAlign = "center";
    spriteCtx.textBaseline = "bottom";
    var restT = t - GIFT_HOLD_MS - GIFT_DROP_MS;
    if (restT > 0) { spriteCtx.globalAlpha = Math.max(0, 1 - restT / GIFT_REST_MS); }
    spriteCtx.fillText(giftDrop.emoji, Math.round(giftDrop.x), Math.round(y));
    spriteCtx.restore();
  }

  /** The heir egg, 8×10 pixel art sitting on the floor at the left edge. */
  var HEIR_EGG_PIXELS = [
    "...##...",
    "..#oo#..",
    ".#oooo#.",
    ".#o*oo#.",
    "#oooooo#",
    "#ooo*oo#",
    "#o*oooo#",
    "#oooooo#",
    ".#oooo#.",
    "..####..",
  ];
  var HEIR_EGG_COLOURS = { "#": "#5b4a3a", "o": "#f6efd9", "*": "#c99a6b" };

  function drawHeirEgg(state) {
    if (!HEIRS_ENABLED || !socialEnabled || !state || !state.alive || !state.heirEgg) { return; }
    var px = 2;
    var x0 = 4;
    var y0 = spriteCanvas.height - 12 - HEIR_EGG_PIXELS.length * px + 2;
    for (var r = 0; r < HEIR_EGG_PIXELS.length; r++) {
      for (var c = 0; c < HEIR_EGG_PIXELS[r].length; c++) {
        var col = HEIR_EGG_COLOURS[HEIR_EGG_PIXELS[r][c]];
        if (!col) { continue; }
        spriteCtx.fillStyle = col;
        spriteCtx.fillRect(x0 + c * px, y0 + r * px, px, px);
      }
    }
  }

  /**
   * Height (canvas px) of the band above the head used by the floating z's,
   * the pat hearts and the patting hand, so the speech bubble sits above them.
   * z's and hearts rise ~20px; the (half-size) hand reaches ~6 prop-pixels above the head.
   * @param {boolean} active — the pet is asleep or being patted
   * @param {number}  px     — mood / pat prop pixel size
   * @returns {number}
   */
  function emojiClearance(active, px) {
    var lingering = false;
    var all = moodParticles.concat(patParticles, careParticles);
    for (var i = 0; i < all.length; i++) {
      if (all[i].kind === "z" || all[i].kind === "heart") { lingering = true; break; }
    }
    return (active || lingering) ? Math.max(24, 6 * px + 4) : 0;
  }

  if (!REDUCED_MOTION) {
    ensureAnimLoop();
    document.addEventListener("visibilitychange", ensureAnimLoop);
    ["pointerdown", "keydown", "wheel"].forEach(function (evt) {
      document.addEventListener(evt, boostAnim, { passive: true });
    });
  }

  // ── State rendering ──────────────────────────────────────────────────────

  /**
   * Update every UI element from a PetState snapshot.
   * @param {object} state
   * @param {number} mealsGiven
   * @param {object|null} highScore
   */
  function renderState(state, mealsGiven, highScore) {
    if (!state.alive) {
      updateNamingPrompt(null);
      // The "died" reaction is still playing — the timer shows the dead screen.
      if (pendingDeathTimer !== null) { return; }
      // Fire a death bubble once, on the transition tick
      if (lastState && lastState.alive) {
        var _diedCode = (state.events || []).indexOf("died_of_old_age") !== -1
          ? "died_of_old_age" : "died";
        showBubble(humaniseEvent(_diedCode, state.name, state));
        if (!REDUCED_MOTION && currentScreen === "game") {
          // Play the float-up on the last alive snapshot (lastState is left
          // untouched), then switch to the dead screen.
          reactionQueue = [];
          pushReaction("died", performance.now());
          pendingDeathTimer = setTimeout(function () {
            pendingDeathTimer = null;
            reactionQueue = [];
            lastState = state;
            renderDeadScreen(state, highScore);
            showScreen("dead");
          }, REACTION_DURATIONS.died);
          return;
        }
      }
      renderDeadScreen(state, highScore);
      showScreen("dead");
      return;
    }

    if (pendingDeathTimer !== null) {
      clearTimeout(pendingDeathTimer);
      pendingDeathTimer = null;
    }

    showScreen("game");

    var _cc = (customCharBySpriteType) ? customCharBySpriteType(state.spriteType) : null;

    var _nameDefault = _cc ? _cc.defaultName : "Codotchi";
    petNameDisplay.textContent = state.name || _nameDefault;
    moodLabel.textContent      = moodText(state);

    setBar(barHunger,    state.hunger);
    setBar(barHappiness, state.happiness);
    setBar(barEnergy,    state.energy);
    setHealthBar(barHealth, state.health);

    // Tim-specific: rename "Hunger" label to "Thirst"
    var _hungerLabelEl = document.getElementById("stat-label-hunger");
    var _hungerTrackEl = document.getElementById("bar-track-hunger");
    if (_hungerLabelEl) {
      var _hungerLabelText = (_cc && state.spriteType === "tim") ? "Thirst" : "Hunger";
      _hungerLabelEl.textContent = _hungerLabelText;
      if (_hungerTrackEl) { _hungerTrackEl.setAttribute("aria-label", _hungerLabelText); }
    }

    // The egg keeps its pet type and animal a secret until it hatches
    const isEgg = state.stage === "egg";
    const typeLabel = (state.petType || "codeling");
    const _infoCC = (customCharBySpriteType) ? customCharBySpriteType(state.spriteType) : null;
    const typeLabelCap = typeLabel.charAt(0).toUpperCase() + typeLabel.slice(1);
    const spriteLabel = isEgg ? "" : (_infoCC && _infoCC.characterLabel) ? _infoCC.characterLabel
      : (state.spriteType && state.spriteType !== "classic")
      ? state.spriteType.charAt(0).toUpperCase() + state.spriteType.slice(1)
      : "";
    infoLine.textContent =
      (socialEnabled && (state.generation || 1) > 1 ? "Gen " + state.generation + "  |  " : "") +
      "Age: " + formatAge(state.ageDays) + "  |  " +
      state.stage            + "  |  " +
      (spriteLabel ? spriteLabel + "  |  " : "") +
      (isEgg ? "???" : typeLabelCap);

    if (window.backgroundArt && window.backgroundArt.setSouthernHemisphere) {
      window.backgroundArt.setSouthernHemisphere(usesSouthernSeasons(state));
    }
    renderSocial(state);
    renderItems(state);
    renderShop(state);
    renderCompanion(state);
    renderProgression(state);
    updateNamingPrompt(state);

    // Update sleep/wake button label to match current state
    const sleepWakeBtn = document.getElementById("btn-sleep-wake");
    // A break nap can't be cut short — show the minutes left instead of "Wake"
    const napTicks = state.breakNapTicksRemaining || 0;
    const _napChar = customCharBySpriteType ? customCharBySpriteType(state.spriteType) : null;
    const _napLabel = (_napChar && _napChar.breakNap) ? _napChar.breakNap.button : "Napping";
    sleepWakeBtn.textContent = napTicks > 0
      ? _napLabel + " " + Math.max(1, Math.ceil(napTicks * 3 / 60)) + "m"
      : (state.sleeping ? "Wake" : "Sleep");
    sleepWakeBtn.title = napTicks > 0
      ? (state.spriteType === "dog" ? "Chewing a bone on your break — it stops on its own"
         : (_napChar && _napChar.breakNap) ? "On " + _napLabel.toLowerCase() + " — it ends on its own"
         : "Taking a break nap — it wakes up on its own")
      : "";
    sleepWakeBtn.dataset["sleeping"] = state.sleeping ? "true" : "false";

    // BUGFIX-002: disable care buttons while pet is sleeping; also disable while paused
    const isSleeping = state.sleeping;
    const isPaused   = !!state.paused;
    const isSick     = !!state.sick;
    ["btn-feed-meal", "btn-feed-snack", "btn-play",
     "btn-clean", "btn-medicine", "btn-praise", "btn-scold"].forEach(function (id) {
      const btn = document.getElementById(id);
      if (btn) { btn.disabled = isSleeping || isPaused; }
    });
    // BUG-S04: Feed, Snack, Play and Praise are refused while sick — grey them out
    // (Praise would otherwise send a sick pet off on a break nap instead of medicine)
    if (isSick) {
      ["btn-feed-meal", "btn-feed-snack", "btn-play", "btn-praise"].forEach(function (id) {
        const btn = document.getElementById(id);
        if (btn) { btn.disabled = true; }
      });
    }
    // An egg can't eat (the engine refuses meals and snacks until it hatches)
    const isEggStage = state.stage === "egg";
    if (isEggStage) {
      ["btn-feed-meal", "btn-feed-snack"].forEach(function (id) {
        const btn = document.getElementById(id);
        if (btn) { btn.disabled = true; btn.title = "Eggs don't eat yet — wait for it to hatch"; }
      });
    } else {
      ["btn-feed-meal", "btn-feed-snack"].forEach(function (id) {
        const btn = document.getElementById(id);
        if (btn && btn.title === "Eggs don't eat yet — wait for it to hatch") { btn.title = ""; }
      });
    }
    // Keep Sleep clickable at any energy so the engine can explain a refusal.
    // Pause and uninterruptible break naps still disable Sleep/Wake.
    if (sleepWakeBtn) { sleepWakeBtn.disabled = isPaused || napTicks > 0; }

    // Medicine doses-left badge, shown only while sick (one dose on the phone)
    if (medicineLeftEl) {
      medicineLeftEl.textContent = isSick
        ? Math.max(0, medicineDosesToCure - (state.medicineDosesGiven || 0)) + ""
        : "";
    }

    // Meals-left badge on Feed button
    var _feedCC = (customCharBySpriteType) ? customCharBySpriteType(state.spriteType) : null;
    var MEAL_MAX = (_feedCC && _feedCC.feedMealMaxPerCycle) ? _feedCC.feedMealMaxPerCycle : 3;
    var mealsLeft = Math.max(0, MEAL_MAX - mealsGiven);
    if (mealsLeftEl) {
      mealsLeftEl.textContent = mealsLeft > 0 ? mealsLeft + "" : "";
    }

    // Snacks-left badge on Snack button + disable when at limit
    var SNACK_MAX = (_feedCC && _feedCC.feedSnackMaxPerCycle) ? _feedCC.feedSnackMaxPerCycle : 7;
    var snacksLeft = Math.max(0, SNACK_MAX - (state.snacksGivenThisCycle || 0));
    if (snacksLeftEl) {
      snacksLeftEl.textContent = snacksLeft > 0 ? snacksLeft + "" : "";
    }
    var snackBtn = document.getElementById("btn-feed-snack");
    if (snackBtn && !isSleeping && !isPaused && !isSick && !isEggStage) {
      snackBtn.disabled = snacksLeft <= 0 || Math.max(state.snacksOnFloor || 0, snackItems.length) >= floorSnackCap(state);
    }
    updateActionGroups();

    // Custom character Pat button label
    var _customChar = (customCharBySpriteType) ? customCharBySpriteType(state.spriteType) : null;
    var mgPatBtn = document.getElementById("btn-mg-pat");
    if (mgPatBtn) { mgPatBtn.textContent = _customChar ? _customChar.patLabel : "Pat"; }
    var mgCfBtn = document.getElementById("btn-mg-cf");
    if (mgCfBtn) { mgCfBtn.textContent = playsBlackjack(state) ? "Blackjack" : playsDogGames(state) ? "Fetch" : "Coin Flip"; }
    var mgLrBtn = document.getElementById("btn-mg-lr");
    if (mgLrBtn) { mgLrBtn.textContent = playsDogGames(state) ? "Tug-of-War" : playsBoxing(state) ? "Boxing"
                                 : playsLaser(state) ? "Laser Pointer" : "Left / Right"; }
    updateBossButton(state);

    // Too tired (or sick) to play: the Play dropdown closes on its own
    if (mgSelect.parentNode === playMenu && !playMenu.classList.contains("hidden") &&
        (state.sick || state.energy < PAT_ENERGY_COST)) {
      setActionGroup(null);
    }

    // Reset position when a brand-new or just-loaded pet first appears
    if (!lastState || !lastState.alive) {
      var scale2   = STAGE_SCALES[state.stage] || 0.5;
      var bSize2   = Math.round(BASE_SIZE * petSizeMultiplier(state.spriteType, state.stage) * scale2);
      var bWidth2  = effectiveBWidth(state, bSize2);
      var centreX  = Math.max(4, Math.floor(spriteCanvas.width / 2 - bWidth2 / 2));
      if (state.sleeping) {
        // Restore the position where the pet fell asleep (saved to localStorage).
        // Falls back to centre only if no stored value exists.
        var storedSleepX = parseFloat(localStorage.getItem("codotchi_sleepX") || "");
        petX = isNaN(storedSleepX) ? centreX : storedSleepX;
      } else {
        petX = centreX;
      }
      // Reloaded while Skippy is off on smoko: stay off stage on the same side
      smokoSide = 0;
      var storedSmokoSide = 0;
      try { storedSmokoSide = parseInt(localStorage.getItem("codotchi_smokoSide") || "0", 10) || 0; } catch (e) {}
      if (isOnSmoko(state) && storedSmokoSide !== 0) {
        smokoSide = storedSmokoSide;
        petX = smokoSide < 0 ? -bWidth2 - 8 : spriteCanvas.width + 8;
      } else if (storedSmokoSide !== 0) {
        try { localStorage.removeItem("codotchi_smokoSide"); } catch (e) {}
      }
      petY          = null;   // will be initialised to floorY on first rAF frame
      petVx         = 0;
      petVy         = 0;
      petFacingLeft = false;
      animTick      = 0;
      lastFrameMs   = 0;
      breathPhase   = 0;
      hopTimer      = HOP_INTERVAL;
      idleTimer     = 0;
      reactionQueue = [];
      moodParticles = [];
      patParticles  = [];
      careParticles = [];
      lastMood      = null;
      chompUntilMs  = 0;
      giftBoxX      = null;
      snackItems    = [];
      heldSnackAnswers     = [];
      releasedSnackAnswers = [];
      // A senior cat opens lying down, at the start of a lounge
      var _lounge      = mgArt.catLoungeStep(false, 0, performance.now(), Math.random);
      catLounge        = _lounge.lounging;
      catLoungeUntilMs = _lounge.untilMs;
      lieBlend         = window.spriteHasLyingPose(state) ? 1 : 0;
      stillSinceMs     = -1;
      napStartPerched  = !!state.sleeping && (state.breakNapTicksRemaining || 0) > 0;
      catErrand        = null;
    }

    // Reset position when the pet evolves to a new stage
    if (lastState && lastState.alive && state.stage !== lastState.stage) {
      petX      = null;   // re-centred on first rAF frame
      petY      = null;   // re-floored on first rAF frame
      petVx     = 0;
      petVy     = 0;
      lastFrameMs = 0;
      lieBlend  = 0;
      stillSinceMs = -1;
    }

    // ── Map incoming events to reactions ──────────────────────────────────
    var nowMs = performance.now();
    var events = state.events || [];

    // A queued attention-call bubble is stale once the call has been answered or has expired
    if (!state.activeAttentionCall) { bubbleQueue = []; }

    // A snack answers the hunger / craving call as soon as it's placed, but the
    // "answered" bubble and log line wait until the pet has eaten it, then come
    // through with the fed_snack state. Reduced motion has no walking pet to
    // eat the snack, so there they show straight away.
    var snackPlaced = events.indexOf("snack_placed") !== -1 && snackItems.length < floorSnackCap(state);
    if (snackPlaced && !REDUCED_MOTION) {
      heldSnackAnswers = heldSnackAnswers.concat(events.filter(isAnsweredCall));
      events = events.filter(function (e) { return !isAnsweredCall(e); });
    }
    if (releasedSnackAnswers.length > 0) {
      events = events.concat(releasedSnackAnswers);
      releasedSnackAnswers = [];
    }

    if (events.indexOf("fed_meal")      !== -1) { pushReaction("fed_meal",      nowMs); }
    // The companion eats its own food alongside the pet: tuna for a meal, milk for a snack
    if (state.companion && (events.indexOf("fed_meal") !== -1 || events.indexOf("fed_snack") !== -1)) {
      var _meal = events.indexOf("fed_meal") !== -1;
      companionMeal = { kind: _meal ? "tuna" : "milk", startMs: nowMs, durationMs: _meal ? 2400 : 1200 };
    }
    // Pet cat: the pet walks over to the companion and strokes it
    if (state.companion && events.indexOf("companion_petted") !== -1 && !REDUCED_MOTION) {
      companionPetting = { phase: "walk", startMs: nowMs, untilMs: 0 };
    }
    // Everyone on stage reacts to a game result; the companion cheers a win and droops at a loss
    for (var _gi = 0; _gi < events.length; _gi++) {
      var _ge = events[_gi];
      if (_ge.indexOf("minigame_") === 0 || _ge.indexOf("friend_game_") === 0) {
        var _won = /_(win|won)$/.test(_ge) ? true : /_(lose|lost)$/.test(_ge) ? false : null;
        if (_won === null) { continue; }
        gameCheer = { won: _won, startMs: nowMs };
        if (state.companion) { companionCheer = { won: _won, startMs: nowMs }; }
      }
    }
    if (events.indexOf("fed_snack")     !== -1) { pushReaction("fed_snack",     nowMs); }
    events.forEach(function (event) {
      if (event.indexOf("toy_played_") === 0) {
        toyPlayedAt[event.slice("toy_played_".length)] = nowMs;
        pushReaction("played", nowMs);
      }
    });
    if (events.indexOf("played")        !== -1) {
      // Classic kicks a ball; everyone else keeps the jump and spin
      pushReaction("played", nowMs, window.spriteCare.playKicks(state.spriteType, state.stage) ? window.spriteCare.KICK_MS : undefined);
    }
    if (events.indexOf("cleaned")       !== -1) {
      // The broom sweeps where the poops were (they're already gone from state)
      pushReaction("cleaned", nowMs);
      var _cleanR = reactionQueue[reactionQueue.length - 1];
      if (_cleanR && _cleanR.type === "cleaned") { _cleanR.care = cleanMemo(lastState, petX); }
    }
    if (events.indexOf("patted")        !== -1) {
      // Tim's run and Stu's stickers take longer than a pat
      pushReaction("patted", nowMs, window.spritePat.durationMs(state.spriteType, REACTION_DURATIONS.patted));
    }
    if (events.indexOf("fell_asleep")   !== -1) {
      // Skippy doesn't lie down for smoko, it hops off the stage (animation loop)
      if (!isOnSmoko(state)) { pushReaction("fell_asleep", nowMs); }
      // Persist the X position so it survives a webview reload while sleeping
      try { localStorage.setItem("codotchi_sleepX", String(Math.round(petX !== null ? petX : 0))); } catch (e) {}
      // Sleep bubble — picks one of the options at random, persists until wake
      (function () {
        var _napCc = customCharBySpriteType ? customCharBySpriteType(state.spriteType) : null;
        var _awayTexts = (state.breakNapTicksRemaining || 0) > 0 && _napCc && _napCc.breakNap && _napCc.breakNap.bubbles;
        var _sleepTexts = (_awayTexts && _awayTexts.length > 0) ? _awayTexts
          : isChewingBone(state)
          ? ["*gnaw gnaw*", "*chomp chomp*", "Mine. All mine.", "Best. Break. Ever."]
          : ["Zzz...", "z z Z Z...", "*snoozing*", state.name + " is asleep. Zzz..."];
        showBubble(_sleepTexts[Math.floor(Math.random() * _sleepTexts.length)]);
        if (activeBubble) { activeBubble.fadeOutMs = Infinity; }
      })();
      petIsSleeping = true;
    }
    if (events.indexOf("woke_up")        !== -1 ||
        events.indexOf("auto_woke_up")   !== -1 ||
        events.indexOf("break_nap_over") !== -1) {
      petIsSleeping = false;
      activeBubble = null; // clear the persistent sleep bubble
      pushReaction("woke_up",       nowMs);
      if (smokoSide !== 0) { boostAnim(nowMs + SMOKO_HOP_BOOST_MS); }   // Skippy hops back from smoko
    }
    if (events.indexOf("scolded")       !== -1) {
      pushReaction("scolded", nowMs);
      var _scoldR = reactionQueue[reactionQueue.length - 1];
      if (_scoldR && _scoldR.type === "scolded") { _scoldR.care = {}; }
    }
    if (events.indexOf("praised")       !== -1) { pushReaction("praised", nowMs); }
    if (events.indexOf("became_sick")   !== -1) { pushReaction("became_sick",   nowMs); }
    if (events.indexOf("cured")         !== -1) { pushReaction("healed",        nowMs); }
    if (socialEnabled && events.indexOf("married")       !== -1) {
      kissStartMs = nowMs;
      partnerPresence = null; // Start married life with a full stay, not an old absence.
      pushReaction("praised", nowMs);
    }
    if (socialEnabled && events.indexOf("friend_played") !== -1) { pushReaction("played", nowMs); }
    if (socialEnabled && events.indexOf("friend_gift_received") !== -1) {
      var brought = giftItemIn(events);
      if (brought) { giftDrop = { startMs: nowMs, emoji: brought[0] }; }
    }
    if (events.indexOf("pooped")        !== -1) { pushReaction("poop_appeared", nowMs); }
    // evolved: any evolved_to_* event (egg → baby gets the hatch burst instead)
    for (var ei = 0; ei < events.length; ei++) {
      if (events[ei] === "evolved_to_baby") { pushReaction("hatched", nowMs); break; }
      if (events[ei].indexOf("evolved_to_") === 0) { pushReaction("evolved", nowMs); break; }
    }
    if (levelsEnabled && (events.indexOf("trainer_level_up") !== -1 || events.indexOf("pet_level_up") !== -1)) {
      pushReaction("level_up", nowMs);
    }

    // ── Speech bubble triggers ─────────────────────────────────────────────
    // Suppressed entirely while pet is sleeping (sleep bubble persists until wake).
    // Priority: attention calls > minigame > praise > scold > commit > save.
    // Only one bubble per tick — first match wins.
    if (!petIsSleeping) (function () {
      var _n = state.name;
      // 1. Attention calls (unanswered, unexpired) — queued so they don't clobber an active bubble
      for (var _ai = 0; _ai < events.length; _ai++) {
        if (events[_ai].indexOf("attention_call_") === 0 &&
            events[_ai].indexOf("attention_call_answered_") !== 0 &&
            events[_ai].indexOf("attention_call_expired_") !== 0) {
          queueBubble(humaniseEvent(events[_ai], _n, state));
          return;
        }
      }
      // 1a. A character with its own reaction to being ignored (the dog's whimper)
      var _ignChar = customCharBySpriteType ? customCharBySpriteType(state.spriteType) : null;
      if (_ignChar && _ignChar.ignoredBubble) {
        for (var _ei = 0; _ei < events.length; _ei++) {
          if (events[_ei].indexOf("attention_call_expired_") === 0) {
            queueBubble(_ignChar.ignoredBubble.replace("__Name__", _n));
            return;
          }
        }
      }
      // 1b. Answered whim calls (play / pat / craving) — outranks the minigame result
      var _whimChar = customCharBySpriteType ? customCharBySpriteType(state.spriteType) : null;
      for (var _wk in WHIM_ANSWER_SPEECH) {
        // Tim / Stu answer a run / sticker call with their own patBubbles (step 5)
        if (_wk === "pat" && _whimChar && _whimChar.patCall) { continue; }
        if (events.indexOf("attention_call_answered_" + _wk) !== -1) {
          var _wl = WHIM_ANSWER_SPEECH[_wk];
          showBubble(_wl[Math.floor(Math.random() * _wl.length)]);
          return;
        }
      }
      // 1c. Achievements, daily challenges and level-ups — rare, so they outrank everyday bubbles
      for (var _pi = 0; levelsEnabled && _pi < events.length; _pi++) {
        if (events[_pi].indexOf("achievement_unlocked_") === 0) {
          queueBubble(humaniseEvent(events[_pi], _n, state));
          return;
        }
      }
      if (levelsEnabled && events.indexOf("daily_challenges_all_done") !== -1) {
        queueBubble(humaniseEvent("daily_challenges_all_done", _n, state));
        return;
      }
      for (var _di = 0; levelsEnabled && _di < events.length; _di++) {
        if (events[_di].indexOf("daily_challenge_done_") === 0) {
          queueBubble(humaniseEvent(events[_di], _n, state));
          return;
        }
      }
      if (levelsEnabled && (events.indexOf("trainer_level_up") !== -1 || events.indexOf("pet_level_up") !== -1)) {
        queueBubble(humaniseEvent(events.indexOf("trainer_level_up") !== -1 ? "trainer_level_up" : "pet_level_up", _n, state));
        return;
      }
      // 1d. A boss unlocked at a level milestone (Boss Battles work with levels off too)
      if (bossAccess !== "off" && events.indexOf("boss_unlocked") !== -1) {
        queueBubble(humaniseEvent("boss_unlocked", _n, state));
        return;
      }
      // 1e0. Companion: petted, or its reaction to a friend arriving (after the visit bubble)
      for (var _ci = 0; _ci < COMPANION_BUBBLE_EVENTS.length; _ci++) {
        if (events.indexOf(COMPANION_BUBBLE_EVENTS[_ci]) !== -1) {
          if (socialEnabled && events.indexOf("friend_visit_started") !== -1) {
            queueBubble(humaniseEvent("friend_visit_started", _n, state));
          }
          var _cText = humaniseEvent(COMPANION_BUBBLE_EVENTS[_ci], _n, state);
          if (activeBubble) { bubbleQueue[0] = { text: _cText, kind: "companion" }; }
          else { showBubble(_cText, "companion"); }
          return;
        }
      }
      // 1e. Social: visits, gifts, proposals and marriage (rare, so they outrank everyday bubbles)
      for (var _si = 0; socialEnabled && _si < SOCIAL_BUBBLE_EVENTS.length; _si++) {
        if (events.indexOf(SOCIAL_BUBBLE_EVENTS[_si]) !== -1) {
          queueBubble(humaniseEvent(SOCIAL_BUBBLE_EVENTS[_si], _n, state));
          return;
        }
      }
      // 2. Minigame results (play, not pat)
      for (var _mi = 0; _mi < events.length; _mi++) {
        if (events[_mi].indexOf("minigame_") === 0) {
          showBubble(humaniseEvent(events[_mi], _n, state));
          return;
        }
      }
      // 3. Praise — only when answering a gift or unhappiness attention call
      if (events.indexOf("praised") !== -1 &&
          (events.indexOf("attention_call_answered_gift") !== -1 ||
           events.indexOf("attention_call_answered_unhappiness") !== -1)) {
        // A custom character's gift can have its own reply (the kangaroos' Tim Tams)
        if (events.indexOf("attention_call_answered_gift") !== -1 && currentGift && currentGift.praiseBubble) {
          showBubble(currentGift.praiseBubble.replace("__Name__", _n));
          return;
        }
        var _praiseTexts = ["This makes me happy!", "I feel so loved.", "That means a lot to me.", "I'm happy you're here."];
        showBubble(_praiseTexts[Math.floor(Math.random() * _praiseTexts.length)]);
        return;
      }
      // 4. Scold — only when answering a misbehaviour attention call
      if (events.indexOf("scolded") !== -1 &&
          events.indexOf("attention_call_answered_misbehaviour") !== -1) {
        var _scoldTexts = ["Okay okay, I'll behave...", "Sorry... I'll stop.", "I didn't mean it...", "Okay! I'll be good!"];
        showBubble(_scoldTexts[Math.floor(Math.random() * _scoldTexts.length)]);
        return;
      }
      // 5. Custom character pat speech bubble
      if (events.indexOf("patted") !== -1) {
        var _patChar = customCharBySpriteType(state.spriteType);
        if (_patChar && _patChar.patBubbles && _patChar.patBubbles.length > 0) {
          var _bubbles = _patChar.patBubbles;
          showBubble(_bubbles[Math.floor(Math.random() * _bubbles.length)]);
          return;
        }
      }
      // 6. Commit activity
      if (events.indexOf("commit_activity_rewarded") !== -1) {
        showBubble(humaniseEvent("commit_activity_rewarded", _n, state));
        return;
      }
      // 6. Save / code activity
      if (events.indexOf("code_activity_rewarded") !== -1) {
        showBubble(humaniseEvent("code_activity_rewarded", _n, state));
      }
    })();

    // Gift box — show a box on the floor while a "gift" attention call is active
    var prevGift = lastState && lastState.activeAttentionCall === "gift";
    var currGift = state.activeAttentionCall === "gift";
    if (!prevGift && currGift) {
      var gW2 = spriteCanvas.width;
      var gx  = 4 + Math.floor(Math.random() * Math.max(1, gW2 - 28));
      if (Math.abs(gx - (petX !== null ? petX : 0)) < 24 && gW2 > 60) {
        gx = gW2 - 28 - gx;
        if (gx < 4) { gx = 4; }
      }
      giftBoxX = gx;
      // The cat trots off stage, comes back with its mouse or bird and drops it there
      if (state.spriteType === "cat" && state.stage !== "egg" && !state.sleeping && !stageGame && !REDUCED_MOTION) {
        catErrand = { kind: "gift", phase: "out", side: 0, startMs: performance.now(), cancelled: false };
        giftFacesRight = false;
      }
    } else if (prevGift && !currGift) {
      giftBoxX = null;
      // Answered or gone before it got back: just come back empty-mouthed
      if (catErrand && catErrand.kind === "gift") { catErrand.cancelled = true; }
    }

    // Hand off to animation loop — it owns all drawing
    lastState = state;
    ensureAnimLoop();

    // The dog's gift is a ball: accepting it starts a game of Fetch
    if (events.indexOf("attention_call_answered_gift") !== -1 && playsDogGames(state) &&
        !state.sick && !state.sleeping && !state.paused && state.energy >= PLAY_ENERGY_COST &&
        mgPanels.classList.contains("hidden") && Date.now() - praiseClickedAt < 5000) {
      praiseClickedAt = 0;
      showMgOverlay();
      startFetchGame();
    }

    appendEvents(events, state.name, state);

    // Spawn poo overlay animation
    if ((state.events || []).indexOf("pooped") !== -1) { spawnPooAnim(); }

    // Snack items — spawn a floor item when snack_placed fires
    if (snackPlaced) {
      var siW = spriteCanvas.width;
      // Compute the pet's reachable X range so the snack is always within reach.
      var siScale  = STAGE_SCALES[(state.stage || lastState && lastState.stage) || "baby"] || 0.5;
      var siBSize  = Math.round(BASE_SIZE * petSizeMultiplier(state.spriteType || (lastState && lastState.spriteType), state.stage || (lastState && lastState.stage) || "baby") * siScale);
      var siBWidth = effectiveBWidth(state.alive ? state : lastState, siBSize);
      var siMinX   = 4;
      var siMaxX   = siW - siBWidth - 4;
      // Dropped from the phone's food stash: land where it was dropped
      var siDrop   = nextSnackX !== null && Date.now() - nextSnackX.at < 3000 ? nextSnackX.x : null;
      var siRawX   = siDrop !== null ? Math.round(siDrop - 8)
                   : 4 + Math.floor(Math.random() * Math.max(1, siW - 24));
      nextSnackX   = null;
      snackItems.push({
        x:    Math.max(siMinX, Math.min(siMaxX, siRawX)),
        type: cravedSnackType(_cc)
            || ((_cc && state.spriteType === "tim") ? "tea"
            : (_cc && state.spriteType === "stu") ? (Math.random() < 0.5 ? "guinness" : "salmon")
            : state.spriteType === "cat" ? (Math.random() < 0.5 ? "tuna" : "milk")
            : state.spriteType === "dog" ? "biscuit"
            : (["candy", "bone", "cookie"][Math.floor(Math.random() * 3)])),
      });
      idleTimer = 0;  // pet walks toward it immediately
    }

    // Reduced motion: draw a static frame immediately after every state update
    if (REDUCED_MOTION) { drawStaticPet(state); }
  }

  /**
   * Scale a stat bar to [0, 100].
   * @param {HTMLElement} bar
   * @param {number} value
   */
  function setBar(bar, value) {
    const clamped = Math.max(0, Math.min(100, value));
    bar.style.width = clamped + "%";
  }

  /**
   * Set the health bar width AND colour-shift it: green > 60, yellow 30–60, red < 30.
   * @param {HTMLElement} bar
   * @param {number} value
   */
  function setHealthBar(bar, value) {
    setBar(bar, value);
    bar.classList.toggle("health-low", value < 30);
    bar.classList.toggle("health-mid", value >= 30 && value < 60);
  }

  /**
   * Return a human-readable mood string.
   * @param {object} state
   * @returns {string}
   */
  function moodText(state) {
    if (isChewingBone(state)) { return "Chewing a bone"; }
    if (isOnSmoko(state))     { return "On smoko"; }
    if (state.sleeping && state.sick) { return "Zzz… (feeling sick)"; }
    if (state.sleeping) { return "Zzz…"; }
    if (state.sick)     { return "Feeling sick"; }
    const mood = state.mood || "neutral";
    return mood.charAt(0).toUpperCase() + mood.slice(1);
  }

  /**
   * Format an age in game-days as a human-readable string.
   * @param {number} ageDays
   * @returns {string}
   */
  function formatAge(ageDays) {
    var years = Math.floor(ageDays / GAME_DAYS_PER_YEAR);
    var days  = ageDays % GAME_DAYS_PER_YEAR;
    if (years > 0) {
      return years + "y " + days + "d";
    }
    return days + "d";
  }

  /** Floor snack type matching the active snack craving (e.g. Stu's pint → "guinness"), or null. */
  function cravedSnackType(cc) {
    if (!cc || !cc.snackCravings || !currentCravingItem) { return null; }
    for (var i = 0; i < cc.snackCravings.length; i++) {
      if (cc.snackCravings[i].label === currentCravingItem) { return cc.snackCravings[i].item; }
    }
    return null;
  }

  /** Path icons for the achievement tabs and daily challenges. */
  const PATH_ICON = { coder: "🧑‍💻", keeper: "🐾", wild: "🎲", trainer: "⭐" };

  /** Which achievements tab is showing: "coder" or "keeper". */
  var achievementsTab = "coder";

  /** A small "How: ..." line explaining how to make progress. */
  function howLine(text) {
    var how = document.createElement("span");
    how.className = "ach-how";
    how.textContent = "How: " + text;
    return how;
  }

  /** A small progress bar with a "value/target" label. */
  function progressRow(value, target) {
    var wrap = document.createElement("span");
    wrap.className = "ach-progress";
    var track = document.createElement("span");
    track.className = "ach-track";
    var fill = document.createElement("span");
    fill.className = "ach-fill";
    fill.style.width = Math.round(100 * Math.min(value, target) / Math.max(1, target)) + "%";
    track.appendChild(fill);
    wrap.appendChild(track);
    var label = document.createElement("span");
    label.className = "ach-count";
    label.textContent = Math.min(value, target) + "/" + target;
    wrap.appendChild(label);
    return wrap;
  }

  /** Level line, XP bar and (when open) today's challenges and the achievements list. */
  function renderProgression(state) {
    var levelLine = document.getElementById("level-line");
    var barXp     = document.getElementById("bar-xp");
    if (!levelLine) { return; }
    var xpTrack = barXp ? barXp.parentElement : null;
    var achPanel = document.getElementById("achievements-panel");
    levelLine.classList.toggle("hidden", !levelsEnabled);
    if (xpTrack) { xpTrack.classList.toggle("hidden", !levelsEnabled); }
    if (!levelsEnabled) {
      if (achPanel) { achPanel.classList.add("hidden"); }
      levelLine.setAttribute("aria-expanded", "false");
      return;
    }
    var dailies = lastDailies;
    var trainer = state.trainer || { xp: 0, achievements: [], counters: {} };
    var counters = trainer.counters || {};
    var tp = levelProgress(trainer.xp);
    var petLevel = state.petLevel || levelProgress(state.petXp).level;
    var ids = Object.keys(ACHIEVEMENT_INFO).filter(function (id) {
      if (id === "dynasty" && !HEIRS_ENABLED) { return false; }
      return socialEnabled || SOCIAL_ACHIEVEMENT_IDS.indexOf(id) === -1;
    });
    var unlocked = (trainer.achievements || []).filter(function (id) { return ids.indexOf(id) !== -1; });
    var unlockable = ids.filter(function (id) { return !ACHIEVEMENT_INFO[id][6]; }).length;
    var streak = dailies && dailies.streak ? dailies.streak : 0;
    levelLine.textContent = "Trainer Lv " + tp.level + "  ·  Pet Lv " + petLevel +
      "  ·  🏆 " + unlocked.length + "/" + unlockable + (streak > 0 ? "  ·  🔥 " + streak : "");
    levelLine.title = tp.intoLevel + " / " + tp.needed + " XP to trainer level " + (tp.level + 1) +
      (streak > 0 ? " — daily streak " + streak : "") + " — click for achievements";
    if (barXp) { barXp.style.width = Math.round(100 * tp.intoLevel / tp.needed) + "%"; }

    var panel = document.getElementById("achievements-panel");
    var list  = document.getElementById("achievements-list");
    var today = document.getElementById("daily-list");
    var summary = document.getElementById("achievements-summary");
    if (!panel || !list || panel.classList.contains("hidden")) { return; }
    var key = [achievementsTab, unlocked.join(","), JSON.stringify(counters), tp.level, JSON.stringify(dailies || null)].join("|");
    if (list.dataset["rendered"] === key) { return; }
    list.dataset["rendered"] = key;
    if (summary) {
      summary.textContent = unlocked.length + " of " + unlockable +
        " unlocked  ·  " + trainer.xp + " XP total";
    }
    document.querySelectorAll(".ach-tab").forEach(function (b) {
      var on = b.getAttribute("data-tab") === achievementsTab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });

    if (today) {
      today.textContent = "";
      ((dailies && dailies.challenges) || []).forEach(function (c) {
        var li = document.createElement("li");
        li.className = c.done ? "unlocked" : "pending";
        li.textContent = (c.done ? "✅" : PATH_ICON[c.path] || "") + " " + c.text + " ";
        li.appendChild(progressRow(c.value, c.target));
        if (!c.done && DAILY_HINTS[c.id]) { li.appendChild(howLine(DAILY_HINTS[c.id])); }
        today.appendChild(li);
      });
      var heading = document.getElementById("daily-heading");
      if (heading) {
        heading.textContent = "Today" + (streak > 0 ? "  ·  🔥 " + streak + "-day streak" : "") +
          (dailies && dailies.allDone ? "  ·  all done!" : "");
      }
    }

    list.textContent = "";
    ids.forEach(function (id) {
      var info = ACHIEVEMENT_INFO[id];
      if (info[5] !== achievementsTab && info[5] !== "trainer") { return; }
      var got  = unlocked.indexOf(id) !== -1;
      var soon = !!info[6];
      var li   = document.createElement("li");
      li.className = got ? "unlocked" : soon ? "locked coming-soon" : "locked";
      li.textContent = (got ? info[0] : "🔒") + " " + info[1] + " ";
      var desc = document.createElement("span");
      desc.className = "ach-desc";
      desc.textContent = "— " + info[2] + (soon ? " (Coming soon)" : "");
      li.appendChild(desc);
      if (!soon) {
        var raw = info[3] === "level" ? tp.level : counters[info[3]] || 0;
        li.appendChild(progressRow(got ? info[4] : raw, info[4]));
      }
      if (!got && UNLOCK_HINTS[info[3]]) { li.appendChild(howLine(UNLOCK_HINTS[info[3]])); }
      list.appendChild(li);
    });
  }

  /** Append new event strings to the scrollable event log. */
  function humaniseEvent(code, name, state) {
    if (!levelsEnabled && isProgressionEvent(code)) { return null; }
    if (!socialEnabled && isSocialEvent(code)) { return null; }
    if (bossAccess === "off" && (code === "boss_unlocked" || code.indexOf("boss_battle") !== -1)) { return null; }
    var n = name || "Codotchi";
    // A cat doesn't die — it moves on
    if ((code === "died" || code === "died_of_old_age") && state && state.spriteType === "cat") {
      return window.catFarewell(n, state.spawnedAt);
    }
    var _cc = (state && customCharBySpriteType) ? customCharBySpriteType(state.spriteType) : null;
    var _fr = state && state.friend ? state.friend.name : "A friend";
    var _pr = state && state.proposal ? state.proposal.name : "someone";
    var _pa = state && state.partner ? state.partner.name : "their sweetheart";
    var _gift = giftItemIn(state && state.events);
    var _cat = state && state.companion ? companionLabel(state.companion) : "The cat";
    var labels = {
      "companion_hiss":          _cat + " hisses at " + _fr + "! Hsss! 🙀",
      "companion_curious":       _cat + " sniffs " + _fr + " curiously. 🐱",
      "companion_petted":        _cat + " purrs, and " + n + " looks happy too. 💕",
      "companion_pet_refused":   _cat + " wants a little space right now.",
      "aged_overnight":          n + " aged a day whilst you were gone",
      "aged_by_sleep":           n + " slept the night through and is a day older.",
      "friend_made":             "",   // silent: the visit bubble says it
      "friend_visit_started":    _fr + " dropped by to visit " + n + "!",
      "friend_visit_ended":      _fr + " waved goodbye.",
      "friend_waved_goodbye":    n + " waved goodbye to " + _fr + ". 👋",
      "friend_drifted_away":     "A friend " + n + " hadn't seen in a while drifted away.",
      "friend_goodbye_refused":  "",
      "friend_gift_received":    _fr + " brought " + n + " " + (_gift ? withArticleJs(_gift[1]) + "! " + _gift[0] : "a present! 🎁"),
      "friend_played":           n + " and " + _fr + " played together!",
      "friend_game_win":         n + " beat " + _fr + " at the game! 🏆",
      "friend_game_lose":        _fr + " won the game this time.",
      "friend_game_draw":        n + " and " + _fr + " drew the game.",
      "friend_gift_given":       n + " gave " + _fr + " " + (_gift ? withArticleJs(_gift[1]) + ". " + _gift[0] : "a present."),
      "item_refused":            n + " can't use that right now.",
      "shop_unavailable":        "That item is not available right now.",
      "shop_bag_full":           "The item bag is full.",
      "shop_insufficient_coins": "You don't have enough Scoop Coins.",
      "hat_unavailable":        n + " can't wear that hat right now.",
      "hat_removed":            n + " took off their hat.",
      "best_friends":            n + " and " + _fr + " are best friends now! 💛",
      "proposal_received":       _fr + " wants to marry " + n + "! 💍",
      "matchmaker_arrived":      "The matchmaker brought " + _pr + " to meet " + n + ". 💌",
      "married":                 n + " married " + _pa + "! An heir egg is waiting. 🥚",
      "proposal_declined":       n + " said \"not yet\".",
      "friend_play_refused":     n + " can't play with a friend right now.",
      "friend_gift_refused":     n + " has already given a gift this visit.",
      "proposal_refused":        "",
      "auto_woke_up":           n + " woke up after a full nap.",
      "break_nap_over":         "Break's over! " + n + " woke up from their nap.",
      "pooped":                  n + " pooped!",
      "became_sick":             n + " got sick!",
      "sickness_damage":         n + " is losing health from being sick!",
      "starvation_damage":       n + " is starving and losing health!",
      "unhappiness_damage":      n + " is miserable and losing health!",
      "exhaustion_damage":       n + " is exhausted and losing health!",
      "died":                    n + " passed away...",
      "fed_snack":               n + " had a snack.",
      "snack_placed":            "",   // silent — only triggers the floor-item animation
      "game_paused":             "",   // silent — pause state shown via toolbar button
      "game_resumed":            "",   // silent
      "cured":                   n + " recovered!",
      "meal_refused":            n + " refused the meal.",
      "meal_refused_sick":       n + " is too sick to eat — give medicine first!",
      "snack_refused_sick":      n + " is too sick for a snack — give medicine first!",
      "renamed":                 "Say hello to " + n + "!",
      "meal_refused_egg":        n + " is still an egg — eggs don't eat yet!",
      "snack_refused_egg":       n + " is still an egg — eggs don't eat yet!",
      "play_refused_sick":       n + " is too sick to play — give medicine first!",
      "praise_refused_sick":     n + " is too sick for praise — give medicine first!",
      "break_nap_no_wake":       n + " is on a break nap and will wake up on their own.",
      "fed_meal":                n + " ate a meal.",
      "snack_refused":           n + " threw the snack away.",
      "play_refused_no_energy":  n + " doesn't have enough energy to play!",
      "sleep_refused_high_energy": n + " is not tired enough to sleep yet",
      "played":                  n + " played!",
      "pat_refused_no_energy":   (_cc && _cc.patToasts) ? _cc.patToasts.pat_refused.replace("__Name__", n) : n + " doesn't have enough energy to be patted!",
      "patted":                  (_cc && _cc.patToasts) ? _cc.patToasts.patted.replace("__Name__", n)       : n + " was patted!",
      "already_sleeping":        n + " is already asleep.",
      "fell_asleep":             n + " fell asleep.",
      "already_awake":           n + " is already awake.",
      "woke_up":                 n + " woke up.",
      "already_clean":           "Already clean!",
      "cleaned":                 "Cleaned up " + n + "'s mess.",
      "medicine_not_needed":     n + " isn't sick.",
      "medicine_given":          "Gave " + n + " medicine.",
      "scolded":                 n + " was scolded.",
      "praised":                 n + " was praised!",
      "code_activity_rewarded":  [n + " watches you type and tries not to judge.", n + " sees you saving again... another bug?", n + " noticed. Didn't say it was good.", n + " is not saying anything. Just watching.", n + " has no idea what you're building.", n + " sees you putting in the work.", n + " respects the grind, barely."],
      "commit_activity_rewarded": [n + " has seen better commits. Still, well done.", n + " is cautiously optimistic.", n + " is legally required to say 'great job'.", n + " approves this commit with two paws up!", n + " is proud of the progress you're making!"],
      "evolved_to_senior":       n + " reached their senior years!",
      "evolution_held":          n + " is ready to grow up, but has to be well first. Try again tomorrow.",
      "died_of_old_age":         n + " passed away of unforeseen natural causes due to old age.",
      "became_sick_old_age":     n + " came down with an age-related illness.",
      "went_idle":               "IDE idle — decay and aging slowed.",
      "went_deep_idle":          "IDE deep idle — stats protected, aging stopped.",
      "weight_became_too_skinny":    n + " is getting too skinny!",
      "weight_became_slightly_fat":  n + " is looking a little chubby.",
      "weight_became_overweight":    n + " is overweight!",
      "weight_no_longer_overweight": n + " has slimmed down.",
      "weight_no_longer_too_skinny": n + " is looking healthier now.",
      // Attention calls — fired
      "attention_call_hunger":          n + " is calling for food!",
      "attention_call_unhappiness":     n + " is calling for attention!",
      "attention_call_poop":            n + " made a mess and is calling for clean-up!",
      "attention_call_sick":            n + " is calling — they feel sick!",
      "attention_call_low_energy":      n + " is calling — they're exhausted!",
      "attention_call_misbehaviour":    n + " is misbehaving and needs discipline!",
      "attention_call_gift":            currentGift ? currentGift.message.replace("__Name__", n)
                                      : (_cc && _cc.giftMessage) ? _cc.giftMessage.replace("__Name__", n) : n + " brought you a gift!",
      "attention_call_critical_health": n + " is calling — health is critical!",
      "attention_call_play":            n + " wants to play a game with you!",
      "attention_call_pat":             n + " wants a pat!",
      "attention_call_craving_meal":    n + " is craving a proper meal!",
      "attention_call_craving_snack":   n + " is craving a snack!",
      "attention_call_break":           "Time for a break! You've been coding for 30 minutes.",
      // Attention calls — answered
      "attention_call_answered_hunger":          "You answered " + n + "'s hunger call.",
      "attention_call_answered_unhappiness":     "You answered " + n + "'s sadness call.",
      "attention_call_answered_poop":            "You cleaned up after " + n + ".",
      "attention_call_answered_sick":            "You answered " + n + "'s sickness call.",
      "attention_call_answered_low_energy":      "You answered " + n + "'s exhaustion call.",
      "attention_call_answered_misbehaviour":    "You scolded " + n + " and answered their call.",
      "attention_call_answered_gift":            "You accepted " + n + "'s gift!",
      "attention_call_answered_critical_health": "You answered " + n + "'s critical health call.",
      "attention_call_answered_play":            "You played with " + n + " when they asked.",
      "attention_call_answered_pat":             "You gave " + n + " the pat they wanted.",
      "attention_call_answered_craving":         "You satisfied " + n + "'s craving.",
      "attention_call_answered_break":           "You're taking a break — " + n + " is napping too (5 min).",
      // Attention calls — expired
      "attention_call_expired_hunger":          n + "'s hunger call went unanswered!",
      "attention_call_expired_unhappiness":     n + "'s sadness call went unanswered!",
      "attention_call_expired_poop":            n + "'s clean-up call went unanswered!",
      "attention_call_expired_sick":            n + "'s sickness call went unanswered!",
      "attention_call_expired_low_energy":      n + "'s exhaustion call went unanswered!",
      "attention_call_expired_misbehaviour":    n + "'s misbehaviour call went unanswered!",
      "attention_call_expired_gift":            n + "'s gift was ignored.",
      "attention_call_expired_critical_health": n + "'s critical health call went unanswered!",
      "attention_call_expired_play":            n + " wanted to play and was ignored.",
      "attention_call_expired_pat":             n + " wanted a pat and was ignored.",
      "attention_call_expired_craving":         n + "'s craving went unanswered.",
      "attention_call_expired_break":           n + "'s break reminder was skipped.",
      // Mini-game results
      "minigame_left_right_win":    n + " won Left / Right!",
      "minigame_left_right_lose":   n + " lost Left / Right.",
      "minigame_higher_lower_win":  n + " won Higher or Lower!",
      "minigame_higher_lower_lose": n + " lost Higher or Lower.",
      "minigame_coin_flip_win":     n + " won Coin Flip!",
      "minigame_coin_flip_lose":    n + " lost Coin Flip.",
      "minigame_blackjack_win":     n + " won at Blackjack!",
      "minigame_blackjack_lose":    n + " lost at Blackjack.",
      "minigame_blackjack_push":    n + " pushed at Blackjack.",
      "minigame_fetch_win":         n + " won Fetch!",
      "minigame_fetch_lose":        n + " lost Fetch.",
      "minigame_tug_of_war_win":    n + " won Tug-of-War!",
      "minigame_tug_of_war_lose":   n + " lost Tug-of-War.",
      "minigame_boxing_win":        n + " won the boxing match!",
      "minigame_boxing_lose":       n + " lost the boxing match.",
      "minigame_laser_win":         n + " caught the laser dot!",
      "minigame_laser_lose":        n + " couldn't catch the laser dot.",
      "minigame_boss_battle_win":   n + " defeated the boss!",
      "minigame_boss_battle_lose":  n + " was beaten by the boss.",
      "boss_unlocked":              "A boss appeared! Press Play \u2192 Boss Battle to fight it.",
      "boss_battle_no_boss":        "There's no boss to fight yet.",
    };
    // Custom characters ask for a run / stickers instead of a pat, and name their snack
    var _pc = _cc && _cc.patCall;
    if (_pc) {
      labels["attention_call_pat"]          = _pc.call.replace("__Name__", n);
      labels["attention_call_answered_pat"] = _pc.answered.replace("__Name__", n);
      labels["attention_call_expired_pat"]  = _pc.expired.replace("__Name__", n);
    }
    if (_cc && _cc.snackCravings && currentCravingItem) {
      labels["attention_call_craving_snack"] = n + " is craving " + currentCravingItem + "!";
    }
    // The dog chews a big bone through the break instead of napping
    var _bn = _cc && _cc.breakNap;
    if (_bn) {
      labels["attention_call_answered_break"] = _bn.started.replace("__Name__", n) + " (5 min).";
      labels["break_nap_no_wake"]             = _bn.noWake.replace("__Name__", n);
      labels["break_nap_over"]                = _bn.over.replace("__Name__", n);
      if (_bn.call) { labels["attention_call_break"] = _bn.call.replace("__Name__", n); }
      // It doesn't fall asleep on its break, it gets the bone
      if (code === "fell_asleep" && (state.breakNapTicksRemaining || 0) > 0) { return null; }
    }
    var val = labels[code];
    // "" marks a silent event (snack_placed): no log line, rather than the raw code
    if (val === "") { return ""; }
    if (val) {
      // Tim-specific event message overrides
      if (_cc && state.spriteType === "tim") {
        if (code === "fed_snack")                      { return n + " drank some tea."; }
        if (code === "became_sick")                    { return n + " had too much gluten!"; }
        if (code === "sickness_damage")                { return n + " is losing health from too much gluten!"; }
        if (code === "attention_call_sick")            { return n + " is calling — gluten intolerance acting up!"; }
        if (code === "attention_call_answered_sick")   { return "You answered " + n + "'s gluten call."; }
        if (code === "attention_call_expired_sick")    { return n + "'s gluten call went unanswered!"; }
      }
      return Array.isArray(val) ? val[Math.floor(Math.random() * val.length)] : val;
    }
    // Sync took the other side's newer copy (extension.ts, PhoneLinkService.kt, mobileHost.ts adoptPet)
    if (code.indexOf("synced_from_") === 0) {
      var syncFrom = { vscode: "VS Code", pycharm: "PyCharm", phone: "the phone" }[code.slice("synced_from_".length)] || "another device";
      return n + " was updated from " + syncFrom + ".";
    }
    if (code.indexOf("evolved_to_") === 0) {
      var stage = code.slice("evolved_to_".length);
      return n + " evolved into " + stage + "!";
    }
    if (code === "trainer_level_up") {
      return "Level up! You're now trainer level " + levelProgress(state && state.trainer ? state.trainer.xp : 0).level + ".";
    }
    if (code === "pet_level_up") {
      return n + " reached level " + ((state && state.petLevel) || 1) + "!";
    }
    if (code.indexOf("achievement_unlocked_") === 0) {
      var ach = ACHIEVEMENT_INFO[code.slice("achievement_unlocked_".length)];
      return ach ? "Achievement unlocked: " + ach[0] + " " + ach[1] + "!" : "Achievement unlocked!";
    }
    if (code.indexOf("daily_challenge_done_") === 0) {
      return "Daily challenge done! +25 XP";
    }
    if (code === "daily_challenges_all_done") {
      return "All of today's challenges done! +25 bonus XP";
    }
    if (code.indexOf("minigame_") === 0) {
      return n + " played a mini-game.";
    }
    if (code.indexOf("item_found_") === 0) {
      var found = ITEM_INFO[code.slice("item_found_".length)];
      return found ? n + " found " + withArticleJs(found[1]) + "! " + found[0] : "";
    }
    if (code.indexOf("item_used_") === 0) {
      var used = ITEM_INFO[code.slice("item_used_".length)];
      if (!used) { return ""; }
      return used[2] === "food" ? n + " ate the " + used[1] + ". " + used[0]
        : used[2] === "toy" ? n + " played with the " + used[1] + "! " + used[0]
        : used[2] === "care" ? n + " used the " + used[1] + ". " + used[0]
        : n + " put the " + used[1] + " on the floor. " + used[0];
    }
    var stageEvent = /^(item_placed|item_removed|item_kept|item_broke|toy_played|shop_replaced)_(.+)$/.exec(code);
    if (stageEvent) {
      var stageInfo = ITEM_INFO[stageEvent[2]];
      if (!stageInfo) { return ""; }
      switch (stageEvent[1]) {
        case "item_placed": return "Put the " + stageInfo[1] + " on the stage. " + stageInfo[0];
        case "item_removed": return "Put the " + stageInfo[1] + " away.";
        case "item_kept": return "Kept the " + stageInfo[1] + "; the stage is full. " + stageInfo[0];
        case "item_broke": return "The " + stageInfo[1] + " broke! Replace it in the shop. " + stageInfo[0];
        case "toy_played": return n + " played with the " + stageInfo[1] + "! " + stageInfo[0];
        default: return "Replaced the " + stageInfo[1] + ". " + stageInfo[0];
      }
    }
    if (code === "stage_full_toy") { return "The stage already has 3 toys. Put one away first."; }
    if (code === "stage_full_decor") { return "The stage already has 2 decorations. Put one away first."; }
    if (code.indexOf("shop_bought_") === 0) {
      var bought = ITEM_INFO[code.slice("shop_bought_".length)];
      return bought ? "Bought " + withArticleJs(bought[1]) + ". " + bought[0] : "Purchase complete.";
    }
    if (code.indexOf("hat_worn_") === 0) {
      var hat = ITEM_INFO[code.slice("hat_worn_".length)];
      return hat ? n + " put on the " + hat[1] + ". " + hat[0] : "";
    }
    if (code.indexOf("friend_gift_item_") === 0) { return ""; }   // the gift line says it
    return code;
  }

  /** "an apple", "a kite"; matches withArticle() in gameEngine.ts. */
  function withArticleJs(name) {
    return (/^[aeiou]/i.test(name) ? "an " : "a ") + name;
  }

  /** The item a gift event refers to, from the event list: [emoji, name, kind] or null. */
  function giftItemIn(events) {
    for (var i = 0; events && i < events.length; i++) {
      if (events[i].indexOf("friend_gift_item_") === 0) { return ITEM_INFO[events[i].slice("friend_gift_item_".length)] || null; }
    }
    return null;
  }

  // Consecutive repeats of the same event (damage ticks, pats, snacks,
  // medicine, …) collapse into one updating line with a (×N) counter instead of
  // flooding the log with identical entries.  The first label is kept so
  // events with randomised wording don't change text on every repeat.
  function isAnsweredCall(code) {
    return code.indexOf("attention_call_answered_") === 0;
  }

  /** The pet ate a floor snack: let the held "answered" text through with the next state. */
  function releaseSnackAnswers() {
    releasedSnackAnswers = releasedSnackAnswers.concat(heldSnackAnswers);
    heldSnackAnswers = [];
  }

  function appendEvents(events, petName, state) {
    if (!events.length) { return; }
    events.forEach(function (text) {
      const label = humaniseEvent(text, petName, state);
      if (!label) { return; }
      const mostRecent = eventLog.firstChild;
      if (mostRecent && mostRecent.dataset && mostRecent.dataset.eventCode === text) {
        const count = (parseInt(mostRecent.dataset.count, 10) || 1) + 1;
        mostRecent.dataset.count = String(count);
        mostRecent.textContent = (mostRecent.dataset.label || label) + " (×" + count + ")";
        return;
      }
      const li = document.createElement("li");
      li.textContent = label;
      li.dataset.eventCode = text;
      li.dataset.label = label;
      li.dataset.count = "1";
      eventLog.insertBefore(li, eventLog.firstChild);
    });
    while (eventLog.children.length > 20) {
      eventLog.removeChild(eventLog.lastChild);
    }
  }

  /**
   * Spawn a pixel-art poo sprite that floats up from near the pet and fades out.
   */
  function spawnPooAnim() {
    var container = document.getElementById("sprite-container");
    if (!container) { return; }

    var PIXELS = [
      [0,0,1,1,0,0],
      [0,1,1,1,1,0],
      [1,1,2,1,1,1],
      [1,2,1,1,1,1],
      [0,1,1,1,1,0],
      [0,1,1,1,1,0],
      [1,1,1,1,1,1],
    ];
    var SCALE = 3;
    var W = PIXELS[0].length * SCALE;
    var H = PIXELS.length    * SCALE;

    var c = document.createElement("canvas");
    c.width  = W;
    c.height = H;
    var ctx = c.getContext("2d");
    PIXELS.forEach(function (row, ry) {
      row.forEach(function (px, rx) {
        if (!px) { return; }
        ctx.fillStyle = px === 2 ? "#A0522D" : "#6B3A2A";
        ctx.fillRect(rx * SCALE, ry * SCALE, SCALE, SCALE);
      });
    });

    var x = Math.max(0, Math.min(container.offsetWidth - W, petX !== null ? petX : Math.floor(container.offsetWidth / 2)));
    var div = document.createElement("div");
    div.className   = "poo-anim";
    div.style.left  = x + "px";
    div.appendChild(c);
    container.appendChild(div);

    div.addEventListener("animationend", function () {
      if (div.parentNode) { div.parentNode.removeChild(div); }
    });
  }

  /** Show (or hide) the high score block on the setup screen. */
  function renderSetupHighScore(hs) {
    if (!setupHighScore || !setupHsStats) { return; }
    if (hs) {
      setupHighScore.classList.remove("hidden");
      var hsElapsed  = hs.diedAt - (hs.spawnedAt || 0);
      var hsTotalSec = Math.floor(hsElapsed / 1000);
      var hsDays     = Math.floor(hsTotalSec / 86400);
      var hsHours    = Math.floor((hsTotalSec % 86400) / 3600);
      var hsMinutes  = Math.floor((hsTotalSec % 3600)  / 60);
      var hsParts = [];
      if (hsDays    > 0) { hsParts.push(hsDays    + "d"); }
      if (hsHours   > 0) { hsParts.push(hsHours   + "h"); }
      if (hsMinutes > 0) { hsParts.push(hsMinutes + "m"); }
      if (hsParts.length === 0) { hsParts.push("< 1m"); }
      setupHsStats.textContent =
        hs.name + "  |  " + formatAge(hs.ageDays) + "  |  " + hs.stage + "\n" +
        hsParts.join(" ") + " real time";
      // Show reset button, hide confirm
      if (btnResetHs)     { btnResetHs.classList.remove("hidden"); }
      if (resetHsConfirm) { resetHsConfirm.classList.add("hidden"); }
    } else {
      setupHighScore.classList.add("hidden");
      // Hide reset controls when there is no high score
      if (btnResetHs)     { btnResetHs.classList.add("hidden"); }
      if (resetHsConfirm) { resetHsConfirm.classList.add("hidden"); }
    }
  }

  /** Show the dead screen with final stats. */
  function renderDeadScreen(state, highScore) {
    var deadTitle = deadScreen && deadScreen.querySelector(".dead-title");
    if (deadTitle) {
      deadTitle.textContent = state.spriteType === "cat"
        ? state.name + " has moved on."
        : "Your Codotchi passed away.";
    }
    deadStats.textContent =
      state.name + " lived " + formatAge(state.ageDays) + ".\n" +
      "Stage reached: " + state.stage + "." +
      (socialEnabled && (state.generation || 1) > 1 ? "\nGeneration " + state.generation + "." : "") +
      (socialEnabled && state.partner ? "\nMarried to " + state.partner.name + "." : "");
    if (!state.alive && typeof state.oldAgeCareScore === "number") {
      deadStats.textContent += "\nCare score: " + state.oldAgeCareScore;
    }
    if (deadHeir) {
      deadHeir.classList.toggle("hidden", !(HEIRS_ENABLED && socialEnabled && state.heirEgg));
      if (state.heirEgg) {
        deadHeir.textContent = "🥚 " + state.name + " left an heir egg. Press Restart to hatch Generation " +
          ((state.generation || 1) + 1) + ".";
      }
    }

    if (deadTime) {
      var spawnedAt = state.spawnedAt || 0;
      var elapsedMs = Date.now() - spawnedAt;
      var totalSec  = Math.floor(elapsedMs / 1000);
      var days      = Math.floor(totalSec / 86400);
      var hours     = Math.floor((totalSec % 86400) / 3600);
      var minutes   = Math.floor((totalSec % 3600)  / 60);
      var parts = [];
      if (days    > 0) { parts.push(days    + "d"); }
      if (hours   > 0) { parts.push(hours   + "h"); }
      if (minutes > 0) { parts.push(minutes + "m"); }
      if (parts.length === 0) { parts.push("< 1m"); }
      deadTime.textContent = "Lived for " + parts.join(" ") + " in real time";
    }

    if (deadEventLog) {
      deadEventLog.innerHTML = "";
      var log = state.recentEventLog || [];
      var reversed = log.slice().reverse();
      // Collapse consecutive repeats into one line with a (×N) counter,
      // matching the live event log.
      var lastCode = null, lastLi = null, lastLabel = "", lastCount = 0;
      reversed.forEach(function (text) {
        var label = humaniseEvent(text, state.name, state);
        if (!label) { return; }
        if (lastLi && text === lastCode) {
          lastCount += 1;
          lastLi.textContent = lastLabel + " (×" + lastCount + ")";
          return;
        }
        var li = document.createElement("li");
        li.textContent = label;
        deadEventLog.appendChild(li);
        lastCode = text; lastLi = li; lastLabel = label; lastCount = 1;
      });
    }

    if (highScoreSection && highScoreStats) {
      if (highScore) {
        highScoreSection.classList.remove("hidden");
        var hsElapsed = highScore.diedAt - (highScore.spawnedAt || 0);
        var hsTotalSec = Math.floor(hsElapsed / 1000);
        var hsDays    = Math.floor(hsTotalSec / 86400);
        var hsHours   = Math.floor((hsTotalSec % 86400) / 3600);
        var hsMinutes = Math.floor((hsTotalSec % 3600)  / 60);
        var hsParts = [];
        if (hsDays    > 0) { hsParts.push(hsDays    + "d"); }
        if (hsHours   > 0) { hsParts.push(hsHours   + "h"); }
        if (hsMinutes > 0) { hsParts.push(hsMinutes + "m"); }
        if (hsParts.length === 0) { hsParts.push("< 1m"); }
        highScoreStats.textContent =
          highScore.name + "  |  " + formatAge(highScore.ageDays) + "  |  " + highScore.stage + "\n" +
          hsParts.join(" ") + " real time";
      } else {
        highScoreSection.classList.add("hidden");
      }
    }

    // Leaderboard submit button — shown when VS Code/PyCharm host supports it
    if (leaderboardSection) {
      if (leaderboardAvailable) {
        leaderboardSection.classList.remove("hidden");
        // Reset button state for a fresh death (unless already submitted this run)
        if (btnSubmitLB && !leaderboardSubmitted) {
          btnSubmitLB.disabled = leaderboardBlocked !== null;
          btnSubmitLB.textContent = leaderboardBlocked !== null ? "Not eligible for the leaderboard" : "Submit to Leaderboard";
          btnSubmitLB.title = leaderboardBlocked || "";
        }
        if (leaderboardStatus) {
          if (leaderboardBlocked !== null && !leaderboardSubmitted) {
            leaderboardStatus.textContent = leaderboardBlocked;
            leaderboardStatus.classList.remove("hidden");
          } else {
            leaderboardStatus.classList.add("hidden");
          }
        }
      } else {
        leaderboardSection.classList.add("hidden");
      }
    }

    // Delete entry button — shown after submission (user can only delete what they've submitted)
    if (lbDeleteSection) {
      if (leaderboardAvailable && leaderboardSubmitted) {
        lbDeleteSection.classList.remove("hidden");
      } else {
        lbDeleteSection.classList.add("hidden");
      }
    }

    // "View Leaderboard" link is always visible on the dead screen regardless of platform
    if (btnViewLB) {
      btnViewLB.classList.remove("hidden");
      btnViewLB.href = LEADERBOARD_PAGES_URL;
    }
  }

  // ── Sprite drawing ───────────────────────────────────────────────────────

  /**
   * Draw a 1-px outline around every set cell of a pixel grid, so the coloured
   * cells drawn on top of it stand out against a busy background.
   *
   * @param {number[][]} grid  - Rows of cells; 0 = empty
   * @param {number}     x     - Left edge in canvas pixels
   * @param {number}     y     - Top edge in canvas pixels
   * @param {number}     scale - Canvas pixels per cell
   * @param {string}     colour
   */
  function drawGridOutline(grid, x, y, scale, colour) {
    spriteCtx.fillStyle = colour;
    grid.forEach(function (row, ry) {
      row.forEach(function (cell, rx) {
        if (cell) { spriteCtx.fillRect(x + rx * scale - 1, y + ry * scale - 1, scale + 2, scale + 2); }
      });
    });
  }

  // Dog food: a biscuit bone snack, a meaty bone meal and the big bone it
  // chews through on a break. 1 = bone, 2 = shade / speckle, 3 = meat, 4 = dark meat.
  var BISCUIT_BONE_PIXELS = [
    [1,1,0,0,1,1],
    [1,1,1,1,2,1],
    [0,1,2,1,1,0],
    [1,2,1,1,1,1],
    [1,1,0,0,1,1],
  ];
  var MEATY_BONE_PIXELS = [
    [1,1,0,0,0,0,0,0,1,1],
    [1,1,1,3,3,3,3,1,1,1],
    [0,1,3,4,3,3,4,3,1,0],
    [0,1,3,3,4,3,3,3,1,0],
    [1,1,1,3,3,3,3,1,1,1],
    [1,1,0,0,0,0,0,0,1,1],
  ];
  var BIG_BONE_PIXELS = [
    [0,1,1,0,0,0,0,0,0,0,0,1,1,0],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [0,1,2,2,2,2,2,2,2,2,2,2,1,0],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [0,1,1,0,0,0,0,0,0,0,0,1,1,0],
  ];
  var BONE_COLOURS = { 1: "#F2E6C8", 2: "#CDBF9C", 3: "#B5452F", 4: "#7A2A1C" };
  /** Number of sizes the break bone shrinks through as it's chewed. */
  var BIG_BONE_STAGES = 4;

  /**
   * The break bone after `stage` (0 = whole … BIG_BONE_STAGES − 1 = nearly
   * gone) bites: each bite takes three columns off the chewed (left) end.
   */
  function chewedBoneGrid(stage) {
    var cut = Math.max(0, Math.min(BIG_BONE_STAGES - 1, stage)) * 3;
    return BIG_BONE_PIXELS.map(function (row, r) {
      var kept = row.slice(cut);
      // A ragged bitten edge instead of the knob
      if (cut > 0 && r === 1) { kept[0] = 0; }
      return kept;
    });
  }

  /** Draw a bone grid with its outline, top-left at (x, y). */
  function drawBoneItem(grid, x, y, scale) {
    drawGridOutline(grid, x, y, scale, "rgba(0,0,0,0.55)");
    grid.forEach(function (row, ry) {
      row.forEach(function (cell, rx) {
        if (!cell) { return; }
        spriteCtx.fillStyle = BONE_COLOURS[cell];
        spriteCtx.fillRect(x + rx * scale, y + ry * scale, scale, scale);
      });
    });
  }

  /** Length of a break nap in ticks — must match BREAK_NAP_TICKS in gameEngine.ts. */
  var BREAK_NAP_TICKS = 100;

  /** A happy dog wags: the body wiggles from the tail this many times a second, by up to this many radians. */
  var TAIL_WAG_HZ = 3;
  var TAIL_WAG_ROT = 0.035;
  /** Tail chase: about once every TAIL_CHASE_EVERY_S idle seconds, lasting TAIL_CHASE_MS. */
  var TAIL_CHASE_EVERY_S = 40;
  var TAIL_CHASE_MS = 1600;
  /** Energy the dog needs before it will chase its tail. */
  var TAIL_CHASE_MIN_ENERGY = 70;

  function isAwakeDog(state) {
    return !!(state && state.alive !== false && state.spriteType === "dog" && state.stage !== "egg" &&
      !state.sleeping && !state.sick);
  }

  /** A happy dog standing still wags its tail (a gentle body wiggle); walking, it just steps. */
  function isWagging(state, walking) {
    return isAwakeDog(state) && state.mood === "happy" && !walking && !REDUCED_MOTION;
  }

  /** An energetic dog sometimes chases its tail while idle. */
  function wantsToChaseTail(state) {
    return isAwakeDog(state) && (state.energy || 0) >= TAIL_CHASE_MIN_ENERGY && !REDUCED_MOTION;
  }

  /** The cat has a cat tree in place of the edge tree (scenic background only). */
  function hasCatTree(state) {
    return !!(state && state.spriteType === "cat" && state.stage !== "egg");
  }

  /** The cat tree's box on the stage right now ({x, y, w, h, p}), or null when there is none. */
  function catTreeNow(state) {
    if (!hasCatTree(state) || !window.backgroundArt) { return null; }
    return window.backgroundArt.catTreeBox(BG_MODE, new Date(), spriteCanvas.width, spriteCanvas.height);
  }

  /** Any cat (not the egg) takes its 5-minute break nap on its cat tree, when the background has one. */
  function wantsNapClimb(state) {
    return !!(state && state.spriteType === "cat" && state.stage !== "egg" && hasCatTree(state) &&
              state.sleeping && (state.breakNapTicksRemaining || 0) > 0);
  }

  /** An awake, well, energetic teen or adult cat climbs its cat tree now and then. */
  function wantsToClimb(state) {
    return !!(state && state.spriteType === "cat" && (state.stage === "teen" || state.stage === "adult" || state.stage === "senior") &&
              !state.sleeping && !state.sick && (state.energy || 0) >= mgArt.catClimbTuning(state.stage).minEnergy && !REDUCED_MOTION);
  }

  /**
   * Where the cat's gift is drawn while it carries it: held in its mouth, then
   * lowered to the floor through the drop. {x, y, kind}, CAT_GIFT_PX canvas px per art pixel.
   */
  function carriedGiftBox(bounds, nowMs) {
    var kind  = currentGift && currentGift.kind;
    var size  = mgArt.catGiftSize(kind);
    var mouth = mgArt.catMouth(bounds, petFacingLeft);
    var gpx   = mgArt.CAT_GIFT_PX;
    var x = Math.round(petX + mouth.x - size.w * gpx / 2);
    var y = Math.round(petY + mouth.y - size.h * gpx / 2);
    if (catErrand && catErrand.phase === "drop") {
      var floorTop = spriteCanvas.height - 12 - size.h * gpx;
      var t = Math.min(1, (nowMs - catErrand.startMs) / mgArt.CAT_DROP_MS);
      y = Math.round(y + (floorTop - y) * t);
    }
    return { x: x, y: y, kind: kind };
  }

  /** The cat is off fetching its gift or carrying it back, so it is not on the floor yet. */
  function isCarryingGift() {
    return !!(catErrand && catErrand.kind === "gift" && !catErrand.cancelled);
  }

  /** Skippy the kangaroo spends its break nap off the stage, on smoko. */
  function isOnSmoko(state) {
    return !!(state && state.spriteType === "kangaroo" && state.sleeping && (state.breakNapTicksRemaining || 0) > 0);
  }

  /** The dog spends its break nap awake, chewing a big bone. */
  function isChewingBone(state) {
    return !!(state && state.spriteType === "dog" && state.sleeping && (state.breakNapTicksRemaining || 0) > 0);
  }

  /** Which of the BIG_BONE_STAGES sizes the bone is at with `ticksLeft` of the break to go. */
  function breakBoneStage(ticksLeft) {
    var done = 1 - Math.max(0, Math.min(BREAK_NAP_TICKS, ticksLeft)) / BREAK_NAP_TICKS;
    return Math.min(BIG_BONE_STAGES - 1, Math.floor(done * BIG_BONE_STAGES));
  }

  /** The break bone on the floor, held at the dog's mouth with the chewed end towards it. */
  function drawBreakBone(state, box, facingLeft) {
    var grid = chewedBoneGrid(breakBoneStage(state.breakNapTicksRemaining || 0));
    if (facingLeft) { grid = grid.map(function (row) { return row.slice().reverse(); }); }
    var scale = Math.max(2, Math.round(box.w / 24));
    var bw = grid[0].length * scale;
    var bh = grid.length * scale;
    var bx = facingLeft ? box.x - Math.round(bw * 0.6) : box.x + box.w - Math.round(bw * 0.4);
    drawBoneItem(grid, Math.round(bx), Math.round(box.y + box.h - bh), scale);
  }

  /**
   * Draw background, ground line, poos, gift box, snack items.
   * @param {object} state
   */
  function drawEnvironment(state) {
    const palette    = getPalette(state.spriteType, state.stage);
    const background = palette.background;

    const W = spriteCanvas.width;
    const H = spriteCanvas.height;

    spriteCtx.clearRect(0, 0, W, H);

    // Background — the pet palette colour; every mode except plain covers it with sky
    spriteCtx.fillStyle = background;
    spriteCtx.fillRect(0, 0, W, H);

    // Sky, scenery, ground and weather (backgroundArt.js)
    if (window.backgroundArt) {
      window.backgroundArt.drawBackground(spriteCtx, W, H, BG_MODE, new Date(),
                                          { opacity: BG_OPACITY, backdrop: background, animate: BG_ANIMATE,
                                            catTree: hasCatTree(state) });
    }

    // Ground line
    spriteCtx.fillStyle = "rgba(255,255,255,0.08)";
    spriteCtx.fillRect(0, H - 5, W, 1);

    // Persistent poo sprites
    var POO_PIXELS = [
      [0,0,1,1,0,0],
      [0,1,1,1,1,0],
      [1,1,2,1,1,1],
      [1,2,1,1,1,1],
      [0,1,1,1,1,0],
      [0,1,1,1,1,0],
      [1,1,1,1,1,1],
    ];
    var PS = POO_SCALE;
    var pW = POO_PIXELS[0].length * PS;
    var pH = POO_PIXELS.length    * PS;
    var pooGroundY = H - 12 - pH;
    var pooXPositions = pooFloorXs(W);
    var numPoos = Math.min(state.poops || 0, 3);
    for (var pi = 0; pi < numPoos; pi++) {
      var pooX = pooXPositions[pi];
      // Light outline so the dark poo stands out on brown and green ground
      drawGridOutline(POO_PIXELS, pooX, pooGroundY, PS, "rgba(255,255,255,0.6)");
      POO_PIXELS.forEach(function (row, ry) {
        row.forEach(function (cell, rx) {
          if (!cell) { return; }
          spriteCtx.fillStyle = cell === 2 ? "#A0522D" : "#6B3A2A";
          spriteCtx.fillRect(pooX + rx * PS, pooGroundY + ry * PS, PS, PS);
        });
      });
    }

    // Gift box (big tea mug for Tim, tennis ball for the dog, mouse or bird for the cat)
    if (giftBoxX !== null) {
      var gbX = Math.round(giftBoxX);
      var _giftCc = (state && customCharBySpriteType) ? customCharBySpriteType(state.spriteType) : null;
      if (_giftCc && state.spriteType === "tim") {
        // Big tea mug for Tim — with a "T" on the body
        var BIG_MUG_PIXELS = [
          [0,2,0,2,0,0,0,0],
          [0,2,0,2,0,0,0,0],
          [1,1,1,1,1,1,0,0],
          [1,5,5,5,5,1,1,0],
          [1,3,5,5,3,1,1,0],
          [1,3,3,5,3,1,1,0],
          [1,3,3,5,3,1,1,0],
          [1,3,3,3,3,1,0,0],
          [1,1,1,1,1,1,0,0],
          [0,1,1,1,1,0,0,0],
        ];
        var BMS = 2;
        var bmH = BIG_MUG_PIXELS.length * BMS;
        var bmY = H - 12 - bmH;
        BIG_MUG_PIXELS.forEach(function (row, ry) {
          row.forEach(function (cell, rx) {
            if (!cell) { return; }
            // 1=dark brown body, 2=steam blue-white, 3=tea amber, 4=handle, 5=white T
            spriteCtx.fillStyle = cell === 2 ? "#C8E0FF"
                                : cell === 3 ? "#C49A6C"
                                : cell === 5 ? "#FFFFFF"
                                :              "#8B5E3C";
            spriteCtx.fillRect(gbX + rx * BMS, bmY + ry * BMS, BMS, BMS);
          });
        });
      } else if (state && state.spriteType === "dog") {
        // The dog's gift is a tennis ball: 1 = felt, 2 = white seam, 3 = shade
        var TENNIS_BALL_PIXELS = [
          [0,0,1,1,1,1,0,0],
          [0,2,1,1,1,1,2,0],
          [1,1,2,1,1,2,1,1],
          [1,1,1,2,2,1,1,1],
          [1,1,1,2,2,1,1,3],
          [1,1,2,1,1,2,1,3],
          [0,2,1,1,1,1,2,0],
          [0,0,3,3,3,3,0,0],
        ];
        var TBS = 2;
        var tbY = H - 12 - TENNIS_BALL_PIXELS.length * TBS;
        drawGridOutline(TENNIS_BALL_PIXELS, gbX, tbY, TBS, "rgba(0,0,0,0.55)");
        TENNIS_BALL_PIXELS.forEach(function (row, ry) {
          row.forEach(function (cell, rx) {
            if (!cell) { return; }
            spriteCtx.fillStyle = cell === 2 ? "#FFFFFF" : cell === 3 ? "#9DB51F" : "#D4ED31";
            spriteCtx.fillRect(gbX + rx * TBS, tbY + ry * TBS, TBS, TBS);
          });
        });
      } else if (state && state.spriteType === "cat") {
        // The cat's mouse or bird, once it has trotted back and dropped it
        if (!isCarryingGift()) {
          var cgKind = currentGift && currentGift.kind;
          mgArt.drawCatGift(spriteCtx, cgKind, gbX, H - 12 - mgArt.catGiftSize(cgKind).h * mgArt.CAT_GIFT_PX,
                            mgArt.CAT_GIFT_PX, giftFacesRight);
        }
      } else {
        var GIFT_PIXELS = [
          [0,0,2,0,0,2,0,0],
          [0,2,2,2,2,2,2,0],
          [2,2,2,2,2,2,2,2],
          [1,1,1,2,2,1,1,1],
          [1,1,1,2,2,1,1,1],
          [3,3,3,2,2,3,3,3],
          [3,3,3,3,3,3,3,3],
        ];
        var GS = 2;
        var gbH = GIFT_PIXELS.length * GS;
        var gbY = H - 12 - gbH;
        drawGridOutline(GIFT_PIXELS, gbX, gbY, GS, "rgba(0,0,0,0.55)");
        GIFT_PIXELS.forEach(function (row, ry) {
          row.forEach(function (cell, rx) {
            if (!cell) { return; }
            spriteCtx.fillStyle = cell === 2 ? "#FFD600" : cell === 3 ? "#B71C1C" : "#E53935";
            spriteCtx.fillRect(gbX + rx * GS, gbY + ry * GS, GS, GS);
          });
        });
      }
    }

    // Snack items — tea mug (Tim), guinness/salmon (Stu), tuna/milk (cat) or candy/bone/cookie (others)
    if (snackItems.length > 0) {
      // Tea mug: 6 cols × 6 rows at scale 2 (12×12 px)
      // 1=dark brown body, 2=steam blue-white, 3=tea amber, 4=handle
      var TEA_MUG_PIXELS = [
        [0,2,0,2,0,0],
        [1,1,1,1,0,0],
        [1,3,3,1,4,0],
        [1,3,3,1,4,0],
        [1,3,3,1,0,0],
        [1,1,1,1,0,0],
      ];
      // Guinness pint: 6 cols × 8 rows at scale 2 (12×16 px)
      // 1=dark stout, 2=cream head, 3=glass/rim/G letter
      var GUINNESS_PIXELS = [
        [0,3,3,3,3,0],  // rim
        [0,2,3,3,0,0],  // cream + G top:  ##.
        [0,2,3,0,0,0],  // cream + G left: #..
        [0,2,3,3,3,0],  // cream + G bar:  ###
        [0,2,3,3,0,0],  // cream + G bot:  ##.
        [0,1,1,1,1,0],  // dark stout
        [0,1,1,1,1,0],  // dark stout
        [0,3,3,3,3,0],  // base
      ];
      // Smoked salmon: 6 cols × 4 rows at scale 2 (12×8 px)
      // 1=salmon flesh, 2=fat stripe, 3=dark edge
      var SALMON_PIXELS = [
        [3,3,3,3,3,3],
        [3,1,2,1,2,3],
        [3,2,1,2,1,3],
        [3,3,3,3,3,3],
      ];
      // Tin of tuna: 6 cols × 4 rows (1=tin, 2=label, 3=pink tuna)
      var TUNA_PIXELS = [
        [0,3,3,3,3,0],
        [1,1,1,1,1,1],
        [1,2,2,2,2,1],
        [1,1,1,1,1,1],
      ];
      // Saucer of milk: 7 cols × 3 rows (1=saucer, 2=milk)
      var MILK_PIXELS = [
        [0,2,2,2,2,2,0],
        [1,1,1,1,1,1,1],
        [0,1,1,1,1,1,0],
      ];
      var CANDY_PIXELS = [
        [0,1,1,0],
        [1,2,1,1],
        [1,1,2,1],
        [0,1,1,0],
      ];
      var BONE_PIXELS = [
        [1,1,0,0,1,1],
        [1,2,1,1,2,1],
        [0,1,1,1,1,0],
        [1,2,1,1,2,1],
        [1,1,0,0,1,1],
      ];
      var COOKIE_PIXELS = [
        [0,1,1,1,0],
        [1,1,2,1,1],
        [1,2,1,1,1],
        [1,1,1,2,1],
        [0,1,1,1,0],
      ];
      var SS = SNACK_SCALE;
      snackItems.forEach(function (item) {
        var spx = item.type === "tea"      ? TEA_MUG_PIXELS
                : item.type === "guinness" ? GUINNESS_PIXELS
                : item.type === "salmon"   ? SALMON_PIXELS
                : item.type === "tuna"     ? TUNA_PIXELS
                : item.type === "milk"     ? MILK_PIXELS
                : item.type === "candy"    ? CANDY_PIXELS
                : item.type === "cookie"   ? COOKIE_PIXELS
                : item.type === "biscuit"  ? BISCUIT_BONE_PIXELS : BONE_PIXELS;
        var spH = spx.length * SS;
        var sY  = H - 12 - spH;
        var sX  = Math.round(item.x);
        // Dark outline so the snack stands out on any background
        drawGridOutline(spx, sX, sY, SS, "rgba(0,0,0,0.55)");
        spx.forEach(function (row, ry) {
          row.forEach(function (cell, rx) {
            if (!cell) { return; }
            if (item.type === "tea") {
              spriteCtx.fillStyle = cell === 2 ? "#C8E0FF"
                                  : cell === 3 ? "#C49A6C"
                                  : cell === 4 ? "#6B3A1F"
                                  :              "#8B5E3C";
            } else if (item.type === "guinness") {
              spriteCtx.fillStyle = cell === 1 ? "#0d0400"
                                  : cell === 2 ? "#ede0c4"
                                  :              "#8a8070";
            } else if (item.type === "salmon") {
              spriteCtx.fillStyle = cell === 1 ? "#e07050"
                                  : cell === 2 ? "#f0c8a0"
                                  :              "#a03020";
            } else if (item.type === "tuna") {
              spriteCtx.fillStyle = cell === 1 ? "#A8B0B8"
                                  : cell === 2 ? "#2F6FB5"
                                  :              "#E8A0A0";
            } else if (item.type === "milk") {
              spriteCtx.fillStyle = cell === 2 ? "#FFFFFF" : "#7FA7C9";
            } else if (item.type === "candy") {
              spriteCtx.fillStyle = cell === 2 ? "#FFE0E0" : "#FF6B9D";
            } else if (item.type === "cookie") {
              spriteCtx.fillStyle = cell === 2 ? "#4A2800" : "#D2961E";
            } else if (item.type === "biscuit") {
              spriteCtx.fillStyle = cell === 2 ? "#7A4A1C" : "#C8843C";
            } else {
              spriteCtx.fillStyle = cell === 2 ? "#F5DEB3" : "#DEB887";
            }
            spriteCtx.fillRect(sX + rx * SS, sY + ry * SS, SS, SS);
          });
        });
      });
    }
  }

  /**
   * Draw the pet body at (x, bodyY).
   * Delegates to window.renderSpriteGrid() (defined in sprites.js, loaded first).
   *
   * @param {object}  state
   * @param {number}  x          - Left edge of body in canvas pixels
   * @param {number}  bodyY      - Top of body in canvas pixels
   * @param {boolean} facingLeft
   * @param {number}  legFrame   - 0 or 1
   */
  function drawBody(state, x, bodyY, facingLeft, legFrame) {
    window.renderSpriteGrid(
      spriteCtx, state, x, bodyY, facingLeft, legFrame, breathPhase,
      STAGE_SCALES, weightWidthMultiplier, getPalette, spriteHeightRatio,
      quadrupedBellySagRows
    );
  }

  /**
   * Wrap drawBody with per-reaction transform / colour overlay.
   *
   * @param {object}      state
   * @param {number}      x          - Left edge of body (canvas px)
   * @param {number}      bodyY      - Top of body (canvas px)
   * @param {boolean}     facingLeft
   * @param {number}      legFrame
   * @param {object|null} reaction   - Active reaction object (or null)
   * @param {number}      nowMs      - performance.now()
   * @param {number}      [moodScaleY] - mood squash/stretch (1 = none); a reaction overrides it
   * @param {boolean}     [walking]  - the pet is walking (no tail wag)
   */
  /**
   * Draw the body with a window.spriteCare motion ({dx, dy, sx, sy, rot, flip},
   * dx and rot forward-relative), anchored at the feet. blushT > 0 adds the
   * humans' blush (0..1 through the sulk).
   */
  function drawCareMotion(state, x, bodyY, feetY, bWidth, bHeight, facingLeft, legFrame, m, blushT) {
    var fwd    = facingLeft ? -1 : 1;
    var facing = m.flip ? !facingLeft : facingLeft;
    var cx     = x + bWidth / 2;
    spriteCtx.save();
    spriteCtx.translate(cx + m.dx * fwd, feetY + m.dy);
    spriteCtx.rotate(m.rot * fwd);
    spriteCtx.scale(m.sx, m.sy);
    spriteCtx.translate(-cx, -feetY);
    drawBody(state, x, bodyY, facing, legFrame);
    if (blushT > 0) {
      window.spritePat.drawBlush(spriteCtx, state.spriteType, blushT, { x: x, y: bodyY, w: bWidth, h: bHeight },
                                 Math.max(1, Math.round(bWidth / 16)));
    }
    spriteCtx.restore();
  }

  function drawBodyWithReaction(state, x, bodyY, facingLeft, legFrame, reaction, nowMs, moodScaleY, walking) {
    if (!reaction) {
      var wag = isWagging(state, walking) ? Math.sin(nowMs / 1000 * Math.PI * 2 * TAIL_WAG_HZ) * TAIL_WAG_ROT : 0;
      if ((moodScaleY && moodScaleY !== 1) || wag !== 0) {
        // Squash/stretch anchored at the feet, widened slightly to keep the volume;
        // a happy dog also wiggles from the tail
        var mScale = STAGE_SCALES[state.stage] || 0.5;
        var mW     = effectiveBWidth(state, Math.round(BASE_SIZE * petSizeMultiplier(state.spriteType, state.stage) * mScale));
        var mH     = petBoxHeight(state, mW);
        var mCx    = x + mW / 2;
        var mFeet  = bodyY + mH;
        var mSy    = moodScaleY || 1;
        spriteCtx.save();
        spriteCtx.translate(mCx, mFeet);
        if (wag !== 0) { spriteCtx.rotate(wag); }
        spriteCtx.scale(1 + (1 - mSy) * 0.5, mSy);
        spriteCtx.translate(-mCx, -mFeet);
        drawBody(state, x, bodyY, facingLeft, legFrame);
        spriteCtx.restore();
      } else {
        drawBody(state, x, bodyY, facingLeft, legFrame);
      }
      return;
    }

    var t = Math.min(1, (nowMs - reaction.startMs) / reaction.durationMs);
    var palette   = getPalette(state.spriteType, state.stage);
    var stageScale = STAGE_SCALES[state.stage] || 0.5;
    var bSize     = Math.round(BASE_SIZE * petSizeMultiplier(state.spriteType, state.stage) * stageScale);
    var bWidth    = effectiveBWidth(state, bSize);
    var bHeight   = petBoxHeight(state, bWidth);
    var feetY     = bodyY + bHeight;              // canvas Y of the bottom of the feet

    switch (reaction.type) {

      case "tail_chase": {
        // Spin round after its tail: flip back and forth in a small hopping circle
        var spins  = 4;
        var spinLeft = Math.floor(t * spins * 2) % 2 === 0 ? !facingLeft : facingLeft;
        var tcDx = Math.sin(t * Math.PI * 2 * spins / 2) * 8;
        var tcDy = -Math.abs(Math.sin(t * Math.PI * spins)) * 4;
        drawBody(state, x + tcDx, bodyY + tcDy, spinLeft, legFrame);
        break;
      }

      case "fed_meal":
      case "fed_snack": {
        // Bob up then down: yOff = -|sin(t*π*bobs)|*10 — a meal lasts twice as
        // long as a snack, so it bobs twice at the same pace
        var bobs = reaction.type === "fed_meal" ? 2 : 1;
        var yOff = -Math.abs(Math.sin(t * Math.PI * bobs)) * 10;
        drawBody(state, x, bodyY + yOff, facingLeft, legFrame);
        if (reaction.type === "fed_meal" && state.spriteType === "dog") {
          // The dog's meal is a meaty bone on the floor in front of it
          var mbW = MEATY_BONE_PIXELS[0].length * SNACK_SCALE;
          var mbH = MEATY_BONE_PIXELS.length * SNACK_SCALE;
          var mbX = facingLeft ? x - Math.round(mbW / 2) : x + bWidth - Math.round(mbW / 2);
          drawBoneItem(MEATY_BONE_PIXELS, Math.round(mbX), Math.round(feetY - mbH), SNACK_SCALE);
        }
        break;
      }

      case "played": {
        if (window.spriteCare.playKicks(state.spriteType, state.stage)) {
          // Classic winds up and kicks the ball (drawn in the animation loop)
          drawCareMotion(state, x, bodyY, feetY, bWidth, bHeight, facingLeft, legFrame,
                         window.spriteCare.kickMotion(t), 0);
          break;
        }
        // Jump + spin: yOff = -sin(t*π)*20, rotate t*2π around body centre
        var yOff2 = -Math.sin(t * Math.PI) * 20;
        var cx2   = x + bWidth / 2;
        var cy2   = bodyY + yOff2 + bHeight / 2;
        spriteCtx.save();
        spriteCtx.translate(cx2, cy2);
        spriteCtx.rotate(t * Math.PI * 2);
        spriteCtx.translate(-cx2, -cy2);
        drawBody(state, x, bodyY + yOff2, facingLeft, legFrame);
        spriteCtx.restore();
        break;
      }

      case "woke_up": {
        // Scale up from 0.8 to 1.0 (pivot: feet)
        var sc = 0.8 + t * 0.2;
        spriteCtx.save();
        spriteCtx.translate(x + bWidth / 2, feetY);
        spriteCtx.scale(sc, sc);
        spriteCtx.translate(-(x + bWidth / 2), -feetY);
        drawBody(state, x, bodyY, facingLeft, legFrame);
        spriteCtx.restore();
        break;
      }

      case "scolded": {
        // Flinch under the wagging finger, then the pet's own sulk; Tim and
        // Stu blush while they look away (window.spriteCare)
        drawCareMotion(state, x, bodyY, feetY, bWidth, bHeight, facingLeft, legFrame,
                       window.spriteCare.scoldMotion(state.spriteType, t), window.spriteCare.scoldSulk(t));
        break;
      }

      case "cleaned": {
        // The broom sweeps first (animation loop), then the pet's own reaction;
        // a sleeping pet just keeps sleeping
        var cm = state.sleeping ? window.spriteCare.cleanMotion(state.spriteType, 0)
                                : window.spriteCare.cleanMotion(state.spriteType, t);
        drawCareMotion(state, x, bodyY, feetY, bWidth, bHeight, facingLeft, legFrame, cm, 0);
        break;
      }

      case "praised": {
        // Hop up + yellow highlight fade
        var yOff3 = -Math.sin(t * Math.PI) * 16;
        drawBody(state, x, bodyY + yOff3, facingLeft, legFrame);
        spriteCtx.save();
        spriteCtx.globalAlpha = (1 - t) * 0.35;
        spriteCtx.fillStyle = "#FFD600";
        spriteCtx.fillRect(x, bodyY + yOff3, bWidth, bHeight);
        spriteCtx.restore();
        break;
      }

      case "evolved": {
        // Scale pulse + gold flash (pivot: feet)
        var sc2 = 1 + Math.sin(t * Math.PI) * 0.3;
        spriteCtx.save();
        spriteCtx.translate(x + bWidth / 2, feetY);
        spriteCtx.scale(sc2, sc2);
        spriteCtx.translate(-(x + bWidth / 2), -feetY);
        drawBody(state, x, bodyY, facingLeft, legFrame);
        spriteCtx.globalAlpha = Math.sin(t * Math.PI) * 0.4;
        spriteCtx.fillStyle = "#FFD600";
        spriteCtx.fillRect(x, bodyY, bWidth, bHeight);
        spriteCtx.restore();
        break;
      }

      case "hatched": {
        // Baby grows out of the egg (pivot: feet) while two shell halves fly
        // apart and sparkles burst outwards
        var sc3 = 0.5 + t * 0.5;
        spriteCtx.save();
        spriteCtx.translate(x + bWidth / 2, feetY);
        spriteCtx.scale(sc3, sc3);
        spriteCtx.translate(-(x + bWidth / 2), -feetY);
        drawBody(state, x, bodyY, facingLeft, legFrame);
        spriteCtx.restore();

        var hcx    = x + bWidth / 2;
        var hcy    = feetY - bHeight * 0.3;
        var shellR = Math.max(4, bWidth * 0.3);
        var lift   = -Math.sin(t * Math.PI) * 20;
        spriteCtx.save();
        spriteCtx.globalAlpha = 1 - t;
        spriteCtx.fillStyle   = palette.primary;
        for (var side = -1; side <= 1; side += 2) {
          spriteCtx.save();
          spriteCtx.translate(hcx + side * t * 30, hcy + lift);
          spriteCtx.rotate(side * t * Math.PI / 2);
          spriteCtx.beginPath();
          // Left half is the left side of the egg, right half the right side
          spriteCtx.ellipse(0, 0, shellR, shellR * 1.3, 0,
            side < 0 ? Math.PI / 2 : -Math.PI / 2,
            side < 0 ? Math.PI * 1.5 : Math.PI / 2);
          spriteCtx.fill();
          spriteCtx.restore();
        }
        spriteCtx.fillStyle = "#FFD600";
        var sparkR = t * bWidth * 0.8;
        for (var sp = 0; sp < 8; sp++) {
          var ang = sp * Math.PI / 4;
          spriteCtx.fillRect(Math.round(hcx + Math.cos(ang) * sparkR) - 1,
                             Math.round(hcy + Math.sin(ang) * sparkR) - 1, 2, 2);
        }
        spriteCtx.restore();
        break;
      }

      case "poop_appeared": {
        // Force facing toward nearest poo for first half
        var fl2 = facingLeft;
        if (t < 0.5 && state.poops > 0) {
          var W2 = spriteCanvas.width;
          var pooXPositions2 = [
            Math.round(W2 * 0.12),
            Math.round(W2 * 0.52),
            Math.round(W2 * 0.78),
          ];
          var nearestPooX = pooXPositions2[0];
          var nearestDist = Math.abs(x - pooXPositions2[0]);
          for (var pi2 = 1; pi2 < Math.min(state.poops, 3); pi2++) {
            var d2 = Math.abs(x - pooXPositions2[pi2]);
            if (d2 < nearestDist) { nearestDist = d2; nearestPooX = pooXPositions2[pi2]; }
          }
          fl2 = nearestPooX < x;
        }
        drawBody(state, x, bodyY, fl2, legFrame);
        break;
      }

      case "became_sick": {
        // Random jitter per frame — handled in movement; just draw normally here
        drawBody(state, x, bodyY, facingLeft, legFrame);
        break;
      }

      case "level_up": {
        // Little hop with gold sparkles rising past the pet
        var hop = -Math.sin(t * Math.PI) * 6;
        drawBody(state, x, bodyY + hop, facingLeft, legFrame);
        spriteCtx.save();
        spriteCtx.globalAlpha = 1 - t;
        spriteCtx.fillStyle = "#FFD600";
        for (var lu = 0; lu < 5; lu++) {
          var lx = x + (bWidth * (lu + 0.5)) / 5;
          var ly = bodyY + bHeight - t * (bHeight + 16) - (lu % 2) * 6;
          spriteCtx.fillRect(Math.round(lx) - 1, Math.round(ly) - 1, 2, 2);
        }
        spriteCtx.restore();
        break;
      }

      case "healed": {
        // Green overlay fading out
        drawBody(state, x, bodyY, facingLeft, legFrame);
        spriteCtx.save();
        spriteCtx.globalAlpha = (1 - t) * 0.5;
        spriteCtx.fillStyle = "#00c853";
        spriteCtx.fillRect(x, bodyY, bWidth, bHeight);
        spriteCtx.restore();
        break;
      }

      case "fell_asleep": {
        // Position handled by movement; just draw the body normally
        drawBody(state, x, bodyY, facingLeft, legFrame);
        break;
      }

      case "patted": {
        // Per-pet motion (window.spritePat), anchored at the feet, plus blush for the humans
        var pm   = window.spritePat.motion(state.spriteType, t);
        var pCx  = x + bWidth / 2 + pm.dx;
        var pFy  = feetY + pm.dy;
        var pPx  = Math.max(1, Math.round(bWidth / 16));
        spriteCtx.save();
        spriteCtx.translate(pCx, pFy);
        spriteCtx.rotate(pm.rot * (facingLeft ? -1 : 1));
        spriteCtx.scale(pm.sx, pm.sy);
        spriteCtx.translate(-(x + bWidth / 2), -feetY);
        drawBody(state, x, bodyY, facingLeft, legFrame);
        window.spritePat.drawBlush(spriteCtx, state.spriteType, t, { x: x, y: bodyY, w: bWidth, h: bHeight }, pPx);
        spriteCtx.restore();
        break;
      }

      case "died": {
        if (state.spriteType === "cat") {
          // A cat moves on: trot off the way it faces and fade, no halo
          var trotDx = (facingLeft ? -1 : 1) * t * Math.max(60, bWidth * 2);
          spriteCtx.save();
          spriteCtx.globalAlpha = 1 - t;
          drawBody(state, x + trotDx, bodyY, facingLeft, Math.floor(t * 12) % 2);
          spriteCtx.restore();
          break;
        }
        // Float up and fade out, with a halo above the head
        var yOff4 = -t * 40;
        spriteCtx.save();
        spriteCtx.globalAlpha = 1 - t;
        drawBody(state, x, bodyY + yOff4, facingLeft, legFrame);
        spriteCtx.strokeStyle = "#FFD600";
        spriteCtx.lineWidth   = 2;
        spriteCtx.beginPath();
        spriteCtx.ellipse(x + bWidth / 2, bodyY + yOff4 - 6, Math.max(4, bWidth * 0.25), 3, 0, 0, Math.PI * 2);
        spriteCtx.stroke();
        spriteCtx.restore();
        break;
      }

      default:
        drawBody(state, x, bodyY, facingLeft, legFrame);
    }
  }

  /**
   * Draw status indicators (z / +) above the pet — outside any flip transform.
   * @param {object} state
   * @param {number} x      - Left edge of body
   * @param {number} bodyY  - Top of body
   */
  function drawStatusIndicators(state, x, bodyY) {
    var scale    = STAGE_SCALES[state.stage] || 0.5;
    var bSize    = Math.round(BASE_SIZE * petSizeMultiplier(state.spriteType, state.stage) * scale);
    var bWidth   = effectiveBWidth(state, bSize);
    var palette  = getPalette(state.spriteType, state.stage);
    var secondary = palette.secondary;

    var indicatorX = x + Math.round(bWidth / 2) - 4;
    var indicatorY = bodyY - 3 - headGap(state);
    if (state.sleeping) {
      spriteCtx.fillStyle = secondary;
      spriteCtx.font = "bold 10px monospace";
      spriteCtx.fillText("z", indicatorX, indicatorY);
    } else if (state.sick) {
      spriteCtx.fillStyle = "#ff4444";
      spriteCtx.font = "bold 10px monospace";
      spriteCtx.fillText("+", indicatorX, indicatorY);
    }
  }

  /**
   * Draw a static (non-animated) frame of the pet at the centre of the stage.
   * Used when REDUCED_MOTION is true.
   * @param {object} state
   */
  function drawStaticPet(state) {
    drawEnvironment(state);

    var scale    = STAGE_SCALES[state.stage] || 0.5;
    var bSize    = Math.round(BASE_SIZE * petSizeMultiplier(state.spriteType, state.stage) * scale);
    var bWidth   = effectiveBWidth(state, bSize);
    var bHeight  = petBoxHeight(state, bWidth);
    // For overweight quadrupeds (not upright, not snake), belly-sag rows add to the effective height.
    var _dsType = state.spriteType || "classic";
    var _dsUOS = (_dsType === "snake" || _dsType === "classic" || _dsType === "dragon" || _dsType === "tim" || _dsType === "stu");
    if (!_dsUOS && !window.spriteDrawsAsClassic(_dsType, state.stage)) {
      var sagCellH2 = Math.max(1, Math.round(bHeight / 32));
      bHeight += quadrupedBellySagRows(state.weight || 50) * sagCellH2;
    }
    var H        = spriteCanvas.height;
    var staticX  = Math.max(4, Math.floor(spriteCanvas.width / 2 - bWidth / 2));
    var staticY  = H - bHeight - 12;

    // Skippy is away on smoko: an empty stage with just its bubble
    if (isOnSmoko(state)) {
      drawSpeechBubble(staticX + Math.round(bWidth / 2), staticY - headGap(state), performance.now());
      return;
    }

    drawHeirEgg(state);
    drawDecor(state);
    drawCompanionTree(state);
    drawBody(isChewingBone(state) ? Object.assign({}, state, { sleeping: false }) : state, staticX, staticY, false,
      window.spriteWalk.supports(state.spriteType) ? -1 : 0);
    var staticGuestBox = drawGuest(state, staticX + bWidth / 2, performance.now());
    drawCompanion(state, staticX + bWidth / 2, staticGuestBox, performance.now());
    if (isChewingBone(state)) {
      drawBreakBone(state, { x: staticX, y: staticY, w: bWidth, h: bHeight }, false);
    } else {
      drawStatusIndicators(state, staticX, staticY);
    }
    drawSpeechBubble(staticX + Math.round(bWidth / 2), staticY - headGap(state), performance.now());
  }

  // ── Static look-up tables ────────────────────────────────────────────────

  // ── Sprite constants — sourced from spriteConstants.js (loaded first) ───────
  // Values are defined in spriteConstants.js and exposed on window.*
  // to keep them in a single place shared with sprite_preview.html.
  var ANIMAL_PALETTES         = window.SPRITE_ANIMAL_PALETTES;
  var STAGE_SCALES            = window.SPRITE_STAGE_SCALES;

  /**
   * Return the height/width ratio for a given spriteType.
   * Delegates to spriteConstants.js.
   */
  function spriteHeightRatio(spriteType) {
    return window.spriteHeightRatio(spriteType);
  }

  /**
   * Return the realistic colour palette for a given spriteType.
   * Delegates to spriteConstants.js.
   */
  function getPalette(spriteType, stage) {
    return window.spriteGetPalette(spriteType, stage);
  }

  /**
   * Return the base-size multiplier driven by the codotchi.petSize setting.
   * The value is injected into document.body.dataset.petSize by sidebarProvider.ts.
    * The per-species table lives in spriteConstants.js and is the same one
    * sprites.js draws with, so the layout box matches the drawn pet.
    */
   function petSizeMultiplier(spriteType, stage) {
     var ps = (document.body && document.body.dataset && document.body.dataset.petSize) || "medium";
     return window.spritePetSizeMult(spriteType, ps, stage);
   }

  /**
   * Return the width multiplier for the sprite based on weight.
   * Delegates to spriteConstants.js so thresholds are shared.
   * @param {number} weight
   * @returns {number}
   */
  function weightWidthMultiplier(weight) {
    return window.spriteWeightWidthMult(weight);
  }

  /**
   * Return the number of extra belly-sag rows for an overweight quadruped.
   * Delegates to spriteConstants.js so thresholds are shared.
   * @param {number} weight
   * @returns {number}
   */
  function quadrupedBellySagRows(weight) {
    return window.spriteQuadBellySag(weight);
  }

  /**
   * Return true if this sprite type uses width-stretching for overweight
   * (upright types + snake).  All other quadrupeds use belly-sag instead.
   * @param {string} spriteType
   * @returns {boolean}
   */
   function spriteUsesWidthStretch(spriteType) {
     // Width stretch is no longer applied; this function is kept for compatibility
     // but always returns false. Use spriteIsUpright() to check orientation.
     return false;
   }

   /**
    * Return the effective rendered width (in canvas px) for a given state and bodySize.
     * Weight no longer affects width.
    * @param {object} state
    * @param {number} bSize  — base body size
    * @returns {number}
    */
   function effectiveBWidth(state, bSize) {
     if (state && window.spriteDrawsAsClassic(state.spriteType, state.stage)) {
       return window.spriteClassicBox(state).w;   // the classic creature's own width, not a 32×48 grid
     }
     return Math.round(bSize);
  }

  /**
   * Return the rendered height (canvas px, before belly sag) for a pet of width bWidth.
   * The classic creature uses its real height, so nothing floats above its head.
   * @param {object} state
   * @param {number} bWidth — from effectiveBWidth
   * @returns {number}
   */
  function petBoxHeight(state, bWidth) {
    if (state && window.spriteDrawsAsClassic(state.spriteType, state.stage)) {
      return window.spriteClassicBox(state).h;
    }
    return Math.round(bWidth * spriteHeightRatio(state.spriteType || "classic"));
  }

  /**
   * Width used to size mood / pat props and particles: the grid width the pet
   * would have, so the narrow classic creature keeps normal-sized hearts and hand.
   */
  function petPropWidth(state) {
    return Math.round(BASE_SIZE * petSizeMultiplier(state.spriteType, state.stage) * (STAGE_SCALES[state.stage] || 0.5));
  }

  /**
   * Small empty band (canvas px) kept between the top of every pet and the
   * status indicator / speech bubble above it — one mood prop-pixel, min 2px.
   * @param {object} state
   * @returns {number}
   */
  function headGap(state) {
    return Math.max(2, Math.round(petPropWidth(state) / 16));
  }

  // ── Initial view ─────────────────────────────────────────────────────────
  // Must be set BEFORE the message listener is registered so that any
  // bootstrap stateUpdate arriving immediately does not get dropped by the
  // currentScreen === "setup" guard in the handler below (BUGFIX-016).
  showScreen("game");

  // ── Message handler ──────────────────────────────────────────────────────

  window.addEventListener("message", function (event) {
    const message = event.data;
    if (!message) { return; }
    if (message.type === "panelVisibility") {
      panelVisible = message.visible !== false;
      ensureAnimLoop();
      return;
    }
    if (message.type === "showBubble") {
      showBubble(message.text, message.kind);
      return;
    }
    if (message.type === "leaderboard_submit_result") {
      if (!btnSubmitLB) { return; }
      if (message.status === "success") {
        btnSubmitLB.textContent = "Submitted ✓";
        btnSubmitLB.disabled = true;
        leaderboardSubmitted = true;
      } else if (message.status === "cancelled") {
        btnSubmitLB.disabled = false;
        btnSubmitLB.textContent = "Submit to Leaderboard";
      } else {
        btnSubmitLB.disabled = false;
        btnSubmitLB.textContent = "Try Again";
        if (leaderboardStatus) {
          leaderboardStatus.textContent = message.message || "Submission failed.";
          leaderboardStatus.classList.remove("hidden");
        }
      }
      return;
    }
    if (message.type === "leaderboard_sign_in_result") {
      lbSignInPending = false;
      if (message.username) {
        lbSignInError = null;
        if (lbSignInStatus) {
          lbSignInStatus.textContent = "Leaderboard: @" + message.username;
          lbSignInStatus.classList.remove("hidden");
        }
        if (btnSignInLeaderboard) btnSignInLeaderboard.classList.add("hidden");
      } else {
        lbSignInError = message.error || "Sign-in failed — try again";
        if (lbSignInStatus) {
          lbSignInStatus.textContent = lbSignInError;
          lbSignInStatus.classList.remove("hidden");
        }
        if (btnSignInLeaderboard) {
          btnSignInLeaderboard.textContent = "Retry GitHub sign-in";
          btnSignInLeaderboard.disabled = false;
          btnSignInLeaderboard.classList.remove("hidden");
        }
      }
      return;
    }
    if (message.type === "leaderboard_delete_result") {
      if (!btnDeleteLB) { return; }
      if (message.status === "success") {
        btnDeleteLB.textContent = "Deletion requested ✓";
        btnDeleteLB.disabled = true;
        if (lbDeleteStatus) {
          lbDeleteStatus.textContent = "Your entry will be removed shortly.";
          lbDeleteStatus.classList.remove("hidden");
        }
      } else if (message.status === "cancelled") {
        btnDeleteLB.disabled = false;
        btnDeleteLB.textContent = "Delete my entry";
      } else {
        btnDeleteLB.disabled = false;
        btnDeleteLB.textContent = "Delete my entry";
        if (lbDeleteStatus) {
          lbDeleteStatus.textContent = message.message || "Deletion request failed.";
          lbDeleteStatus.classList.remove("hidden");
        }
      }
      return;
    }
    if (message.type === "leaderboard_withdrawal_result") {
      if (!lastState || lastState.spawnedAt !== message.spawnedAt) { return; }
      btnRetryWithdrawal.disabled = message.status === "pending";
      withdrawalStatus.textContent = message.message;
      withdrawalStatus.classList.remove("hidden");
      return;
    }
    if (message.type === "hatchDefaults") {
      leaderboardModeByDefault = message.leaderboardModeByDefault === true;
      if (!hatchModeChanged) { setupLeaderboardMode.checked = leaderboardModeByDefault; }
      return;
    }
    if (message.type !== "stateUpdate") { return; }
    if (Array.isArray(message.shopCatalog)) {
      shopCatalog = message.shopCatalog;
      shopCatalog.forEach(function (item) { ITEM_INFO[item.id] = [item.emoji, item.name, item.kind]; });
    }

    const state = message.state;
    lastDailies = message.dailies || null;
    levelsEnabled = message.levelsEnabled === true;
    socialEnabled = message.socialEnabled === true;
    bossAccess = message.bossAccess === "queue" || message.bossAccess === "always" ? message.bossAccess : "off";

    currentCravingItem = message.cravingItem || null;
    currentGift = message.gift || null;

    if (message.highScore) { latestHighScore = message.highScore; }
    if (message.highScore === null) { latestHighScore = null; }

    // Optional host features (stateView.ts HostFeatures). Hosts that don't send
    // them (older builds, PyCharm) show everything.
    var hostFeatures = message.hostFeatures || {};
    medicineDosesToCure = hostFeatures.medicineDosesToCure || 3;
    document.body.classList.toggle("no-leaderboard", hostFeatures.leaderboard === false);
    document.body.classList.toggle("no-token-cost", hostFeatures.tokenCost === false);
    document.body.classList.toggle("no-coding-achievements", hostFeatures.codingAchievements === false);
    document.body.classList.toggle("touch-ui", hostFeatures.touchUi === true);

    // The Sync button, while the host's phone link is on (stateView.ts syncLabel).
    if (btnSyncLink) {
      var syncLabel = typeof message.syncLabel === "string" ? message.syncLabel : "";
      btnSyncLink.textContent = syncLabel;
      btnSyncLink.classList.toggle("hidden", !syncLabel);
    }

    // Track whether the host supports leaderboard submission
    if (message.leaderboardAvailable) { leaderboardAvailable = true; }
    leaderboardBlocked = message.leaderboardBlockedReason || null;

    // Update the setup screen default name whenever the host sends one.
    if (message.defaultPetName) {
      setupDefaultName = message.defaultPetName;
      if (petNameInput && petNameInput.value.toLowerCase() === "codotchi") {
        petNameInput.value = setupDefaultName;
      }
    }

    // Show/hide dev mode banner
    if (devModeBanner) {
      devModeBanner.classList.toggle("hidden", !message.devMode);
    }

    if (!lastState || !state || lastState.spawnedAt !== state.spawnedAt) {
      withdrawalStatus.classList.add("hidden");
      btnRetryWithdrawal.disabled = false;
    }
    petIsDeathless = !!message.deathless;
    withdrawalPending = message.leaderboardWithdrawalPending === true;

    renderAfterlife(message.afterlife, state);

    // Rank visible only when subscribed (opted in via push button).
    if (rankDisplay) {
      if (message.liveSubscribed && state && state.alive && message.liveRank != null) {
        rankDisplay.textContent = "Rank #" + message.liveRank + " of " + message.liveTotalScores + " on the leaderboard";
        rankDisplay.classList.remove("hidden");
      } else {
        rankDisplay.classList.add("hidden");
      }
    }

    if (btnViewLBLive) {
      if (state && state.alive) {
        btnViewLBLive.classList.remove("hidden");
      } else {
        btnViewLBLive.classList.add("hidden");
      }
    }

    // Sign-in status + button — shown when alive.
    if (state && state.alive) {
      if (message.leaderboardGithubUsername) { lbSignInError = null; }
      if (lbSignInStatus) {
        if (message.leaderboardGithubUsername) {
          lbSignInStatus.textContent = "Leaderboard: @" + message.leaderboardGithubUsername;
        } else if (lbSignInError) {
          lbSignInStatus.textContent = lbSignInError;
        } else if (message.leaderboardAuthExpired) {
          lbSignInStatus.textContent = "GitHub sign-in expired — leaderboard sync paused";
        } else {
          lbSignInStatus.textContent = "Not signed in to GitHub";
        }
        lbSignInStatus.classList.remove("hidden");
      }
      if (btnSignInLeaderboard) {
        if (message.leaderboardGithubUsername) {
          btnSignInLeaderboard.classList.add("hidden");
        } else if (!lbSignInPending) {
          btnSignInLeaderboard.textContent = lbSignInError
            ? "Retry GitHub sign-in"
            : message.leaderboardAuthExpired
              ? "Sign in to GitHub again"
              : "Sign in to GitHub (Leaderboard)";
          btnSignInLeaderboard.disabled = false;
          btnSignInLeaderboard.classList.remove("hidden");
        }
      }
    } else {
      if (lbSignInStatus) lbSignInStatus.classList.add("hidden");
      if (btnSignInLeaderboard) btnSignInLeaderboard.classList.add("hidden");
    }

    // Live subscribe button — always shown when alive.
    if (btnLiveSubscribe) {
      if (state && state.alive) {
        // Ineligible pets can't push live progress (unsubscribing is always allowed).
        // The reason is shown under the button too, so a disabled click never looks broken.
        var liveBlocked = leaderboardBlocked !== null && !message.liveSubscribed;
        btnLiveSubscribe.textContent = message.liveSubscribed
          ? "Unsubscribe live progress"
          : liveBlocked
            ? "Live progress unavailable"
            : "Push live progress";
        btnLiveSubscribe.disabled = liveBlocked;
        btnLiveSubscribe.title = leaderboardBlocked || "";
        btnLiveSubscribe.classList.remove("hidden");
      } else {
        btnLiveSubscribe.classList.add("hidden");
      }
    }

    // "Last synced" line — shown when subscribed and at least one push has happened.
    if (livePushStatus) {
      if (state && state.alive && leaderboardBlocked !== null && !message.liveSubscribed) {
        livePushStatus.textContent = leaderboardBlocked;
        livePushStatus.classList.remove("hidden");
      } else if (state && state.alive && message.liveSubscribed && message.liveLastPushedAt) {
        var diffMs = Date.now() - message.liveLastPushedAt;
        var diffMins = Math.floor(diffMs / 60000);
        var syncedText = diffMins < 1
          ? "Synced just now"
          : diffMins < 60
            ? "Synced " + diffMins + "m ago"
            : "Synced " + Math.floor(diffMins / 60) + "h ago";
        livePushStatus.textContent = syncedText;
        livePushStatus.classList.remove("hidden");
      } else {
        livePushStatus.classList.add("hidden");
      }
    }

    if (state && state.needs_new_game) {
      hasActiveGame = false;
      holdForEvolutionReveal(null, 0);   // no pet: drop a waiting evolution reveal
      showScreen("setup");
      updateNamingPrompt(null);
      renderDeathlessAction(null);
      return;
    }

    if (state) {
      hasActiveGame = true;
      // Reset submission state when a new live pet arrives
      if (state.alive && !lastState) { leaderboardSubmitted = false; }
      else if (state.alive && lastState && !lastState.alive) { leaderboardSubmitted = false; }

      if (currentScreen === "setup" && !pendingNewGame) {
        renderDeathlessAction(state);
        if (btnContinue) { btnContinue.classList.toggle("hidden", !hasActiveGame); }
        return;
      }

      if (currentScreen === "dead" && !state.alive) {
        lastState = state;
        return;
      }

      pendingNewGame = false;
      var mealsGiven = message.mealsGivenThisCycle || 0;
      renderState(holdForEvolutionReveal(state, mealsGiven), mealsGiven, latestHighScore);
    }
  });

  // ── Idle-activity detection ───────────────────────────────────────────────
  // Mouse movement inside the sidebar resets the host idle timer (BUGFIX-015).
  // Throttled to at most once per 30 s to avoid flooding the extension host.
  // Skipped entirely when codotchi.idleResetOnMouseMovement is disabled.
  var idleResetMouseEnabled = document.body.dataset.idleResetMouse !== "false";
  if (idleResetMouseEnabled) {
    var lastActivityPost = 0;
    document.addEventListener("mousemove", function () {
      var now = Date.now();
      if (now - lastActivityPost < 30000) { return; }
      lastActivityPost = now;
      vscode.postMessage({ command: "user_activity" });
    });
  }

}());
