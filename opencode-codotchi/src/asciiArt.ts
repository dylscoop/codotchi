// GENERATED from packages/core/src/asciiArt.ts by scripts/sync-core.mjs — do not edit here.
// Edit packages/core/src/asciiArt.ts, then run: node scripts/sync-core.mjs
/**
 * asciiArt.ts
 *
 * Terminal ASCII art renderer shared by the codotchi terminal plugins
 * (OpenCode, Claude Code and Claude Desktop).
 *
 * Provides:
 *   - Stage-specific ASCII art (egg → baby → child → teen → adult → senior)
 *   - Mood overlays (happy / neutral / sad / sleeping / sick)
 *   - ANSI colour helpers
 *   - buildSpeechBubble() — pet art + speech bubble side-by-side, returned as string
 *   - buildStatusBlock() — compact stat bar for the /codotchi status command, returned as string
 *   - buildToast()       — one-line notification string
 */

import { ACHIEVEMENTS, DailyChallenges, dailiesView, levelProgress, socialSummaryLines, type SocialView } from "./gameEngine.js";

// ---------------------------------------------------------------------------
// ANSI helpers
// ---------------------------------------------------------------------------

const RESET  = "\x1b[0m";
const BOLD   = "\x1b[1m";
const DIM    = "\x1b[2m";

// Foreground colours
const FG_CYAN    = "\x1b[36m";
const FG_GREEN   = "\x1b[32m";
const FG_YELLOW  = "\x1b[33m";
const FG_RED     = "\x1b[31m";
const FG_BLUE    = "\x1b[34m";
const FG_MAGENTA = "\x1b[35m";
const FG_WHITE   = "\x1b[37m";
const FG_GRAY    = "\x1b[90m";

/** Wrap text in an ANSI colour code and reset. */
export function colour(text: string, ansiCode: string): string {
  return `${ansiCode}${text}${RESET}`;
}

/**
 * Strip all ANSI escape sequences from a string, returning plain text.
 * Used to produce markdown-safe output from art functions (e.g. for the
 * experimental.text.complete hook, which renders in a markdown context where
 * ANSI codes appear as raw escape sequences rather than colours).
 */
// eslint-disable-next-line no-control-regex
export function stripAnsi(str: string): string {
  return str.replace(/\x1b\[[0-9;]*m/g, "");
}

// ---------------------------------------------------------------------------
// Sprite art — one entry per life stage, per mood
// Each art block is an array of strings (lines). All lines are the same width.
// ---------------------------------------------------------------------------

/**
 * Minimal, clean ASCII pet art per stage / mood.
 * Each stage has a distinct silhouette. Lines are padded to equal width.
 *
 * Stage silhouette guide:
 *   egg    — round shell, no limbs, tiny face peeking through
 *   baby   — round head + round body, tiny nub arms, nub feet
 *   child  — oval head, torso with short arms out, stubby legs
 *   teen   — narrower head, slim torso, long arms, long separate legs
 *   adult  — wide torso, arm stubs at sides, thick legs with feet
 *   senior — wider hunched torso, cane on right, short bowed legs
 */
const STAGE_ART: Record<string, Record<string, string[]>> = {
  egg: {
    default: [
      "   .------.  ",
      "  /  o  o  \\ ",
      " |    ~    | ",
      " |         | ",
      "  \\._____./  ",
      "             ",
    ],
    happy: [
      "   .------.  ",
      "  /  ^  ^  \\ ",
      " |    u    | ",
      " |         | ",
      "  \\._____./  ",
      "             ",
    ],
    sad: [
      "   .------.  ",
      "  /  T  T  \\ ",
      " |    _    | ",
      " |         | ",
      "  \\._____./  ",
      "             ",
    ],
    sleeping: [
      "   .------.  ",
      "  /  -  -  \\ ",
      " |   ___   | ",
      " |  (zzz)  | ",
      "  \\._____./  ",
      "             ",
    ],
    sick: [
      "   .------.  ",
      "  /  @  @  \\ ",
      " |    x    | ",
      " |  ~~~~~  | ",
      "  \\._____./  ",
      "             ",
    ],
  },
  baby: {
    happy: [
      "    (^.^)    ",
      "  ( o   o )  ",
      "    \\___/    ",
      "    /   \\    ",
      "   v     v   ",
      "             ",
    ],
    neutral: [
      "    (-_-)    ",
      "  ( o   o )  ",
      "    \\___/    ",
      "    /   \\    ",
      "   v     v   ",
      "             ",
    ],
    sad: [
      "    (;_;)    ",
      "  ( o   o )  ",
      "    \\___/    ",
      "    /   \\    ",
      "   v     v   ",
      "             ",
    ],
    sleeping: [
      "    (-_-)z   ",
      "  ( o   o )  ",
      "    \\___/    ",
      "   /~~~~~\\   ",
      "  /         \\",
      "             ",
    ],
    sick: [
      "    (@_@)    ",
      "  ( o   o )  ",
      "    \\___/    ",
      "    /   \\    ",
      "   v     v   ",
      "             ",
    ],
  },
  child: {
    happy: [
      "   (^o^)     ",
      "  --| |--    ",
      "    | |      ",
      "   /| |\\     ",
      "  / | | \\    ",
      " J  | |  L   ",
    ],
    neutral: [
      "   (-_-)     ",
      "  --| |--    ",
      "    | |      ",
      "   /| |\\     ",
      "  / | | \\    ",
      " J  | |  L   ",
    ],
    sad: [
      "   (T_T)     ",
      "  --| |--    ",
      "    | |      ",
      "   /| |\\     ",
      "  / | | \\    ",
      " J  | |  L   ",
    ],
    sleeping: [
      "   (-.-) z   ",
      "  --| |--    ",
      "   |zzz|     ",
      "  /~~~~~\\    ",
      " /       \\   ",
      "J         L  ",
    ],
    sick: [
      "   (@_@)     ",
      "  --| |--    ",
      "    | |      ",
      "   /| |\\     ",
      "  / | | \\    ",
      " J  | |  L   ",
    ],
  },
  teen: {
    happy: [
      "   (^_^)     ",
      "  o-| |-o    ",
      "    | |      ",
      "    | |      ",
      "   /   \\     ",
      "  /     \\    ",
    ],
    neutral: [
      "   (-_-)     ",
      "  o-| |-o    ",
      "    | |      ",
      "    | |      ",
      "   /   \\     ",
      "  /     \\    ",
    ],
    sad: [
      "   (T_T)     ",
      "  o-| |-o    ",
      "    | |      ",
      "    | |      ",
      "   /   \\     ",
      "  /     \\    ",
    ],
    sleeping: [
      "   (-.-)  z  ",
      " o-|zzz|-o   ",
      "    | |      ",
      "   /~~~\\     ",
      "  /     \\    ",
      " /       \\   ",
    ],
    sick: [
      "   (@_@)     ",
      "  o-| |-o    ",
      "    | |      ",
      "    | |      ",
      "   /   \\     ",
      "  /     \\    ",
    ],
  },
  adult: {
    happy: [
      "  \\(^_^)/    ",
      "  _| | |_    ",
      " / | | | \\   ",
      "   |___|     ",
      "  // | \\\\    ",
      " //  |  \\\\   ",
    ],
    neutral: [
      "  \\(-_-)/    ",
      "  _| | |_    ",
      " / | | | \\   ",
      "   |___|     ",
      "  // | \\\\    ",
      " //  |  \\\\   ",
    ],
    sad: [
      "  \\(T_T)/    ",
      "  _| | |_    ",
      " / | | | \\   ",
      "   |___|     ",
      "  // | \\\\    ",
      " //  |  \\\\   ",
    ],
    sleeping: [
      "  \\(-.-)/  z ",
      "  _|zzz|_    ",
      " / |   | \\   ",
      "  /~~~~~\\    ",
      " //     \\\\   ",
      "//       \\\\  ",
    ],
    sick: [
      "  \\(@_@)/    ",
      "  _| | |_    ",
      " / | | | \\   ",
      "   |___|     ",
      "  // | \\\\    ",
      " //  |  \\\\   ",
    ],
  },
  senior: {
    happy: [
      "  ~(^_^)~    ",
      "  ~| | |~    ",
      " ~ | | | ~   ",
      "   |___|     ",
      "  /  |  /    ",
      " /   | /     ",
    ],
    neutral: [
      "  ~(-_-)~    ",
      "  ~| | |~    ",
      " ~ | | | ~   ",
      "   |___|     ",
      "  /  |  /    ",
      " /   | /     ",
    ],
    sad: [
      "  ~(T_T)~    ",
      "  ~| | |~    ",
      " ~ | | | ~   ",
      "   |___|     ",
      "  /  |  /    ",
      " /   | /     ",
    ],
    sleeping: [
      "  ~(-.-)~ z  ",
      "  ~|zzz|~    ",
      " ~ |   | ~   ",
      "  /~~~~~\\    ",
      " /   |   /   ",
      "/    |  /    ",
    ],
    sick: [
      "  ~(@_@)~    ",
      "  ~| | |~    ",
      " ~ | | | ~   ",
      "   |___|     ",
      "  /  |  /    ",
      " /   | /     ",
    ],
  },
};


// ---------------------------------------------------------------------------
// Zodiac / sprite-type head-line overrides
// ---------------------------------------------------------------------------
// Maps spriteType -> stage -> replacement for line 0 of the stage art.
// The override string is injected by getArt() when spriteType is provided.
// Strings are 13 chars (matching the width of the widest stage art line).

// Approved, sourced full-body artwork for the random rotation. Keep the drawings
// and signatures intact: moods/stages are conveyed by the surrounding UI, not
// unapproved changes to the artists' work. See ASCII_ART_CREDITS.md for the
// artists and sources (the art is not covered by the MIT licence).
const ROTATION_ART: Record<string, string[]> = {
  dog: [
    "           __",
    "      (___()'`;",
    "      /,    /`",
    "jgs   \\\\\"--\\\\",
  ],
  cat: [
    " _._     _,-'\"\"`-._",
    "(,-.`._,'(       |\\`-/|",
    "    `-.-' \\ )-`( , o o)",
    "          `-    \\`_`\"'-",
  ],
  kangaroo: [
    "  /  /)_",
    " //  /.'-'",
    " \\\\ /_(=",
    "  \\(__)__,   ldb",
  ],
  sheep: [
    "         ,ww",
    "   wWWWWWWW_)",
    "   `WWWWWW'",
    "    II  II",
    "pb",
  ],
  snake: [
    "       __",
    "      {0O}",
    "      \\__/",
    "      /^/",
    "     ( (              -Peter Bier-",
    "     \\_\\_____",
    "     (_______)",
    "    (_________()Oo",
  ],
  dragon: [
    " .-.        .-",
    "  \\_//|    /_(",
    " _/(o)/  .'_(",
    "/o_.-. \\/__(  .",
    "     \\-\\--'   |\\",
    "    3\\-3\\ \\   .|",
    "     /--\\  '.'/",
    "  __//_//__.-'",
    " '-'-'-'-'   AoS",
  ],
};

const SPRITE_HEAD: Record<string, Record<string, string>> = {
  classic: {},
  cat: {
    baby:   "   /\\(^.^)/\\ ",
    child:  " /\\ (-_-)/\\  ",
    teen:   " /\\ (-_-)/\\  ",
    adult:  " /\\ (-_-)/\\  ",
    senior: " /\\ (-_-)/\\  ",
  },
  rat: {
    baby:   "     (^o^) ~ ",
    child:  "   (-o-)  ~  ",
    teen:   "   (-o-)  ~  ",
    adult:  "  \\(-o-)/    ",
    senior: "  ~(-o-)~    ",
  },
  ox: {
    baby:   "    Y(^_^)Y  ",
    child:  "  Y(-_-)Y    ",
    teen:   "  Y(-_-)Y    ",
    adult:  "  Y(-_-)Y    ",
    senior: "  Y(-_-)Y    ",
  },
  tiger: {
    baby:   "    ^(^.^)^  ",
    child:  "  ^(-_-)^    ",
    teen:   "  ^(-_-)^    ",
    adult:  "  ^(-_-)^    ",
    senior: "  ^(-_-)^    ",
  },
  rabbit: {
    baby:   "    |(^.^)|  ",
    child:  " |(-_-)|     ",
    teen:   " |(-_-)|     ",
    adult:  " |(-_-)|     ",
    senior: " |(-_-)|     ",
  },
  dragon: {
    baby:   "    *(^_^)*  ",
    child:  "  *(-_-)*    ",
    teen:   "  *(-_-)*    ",
    adult:  "  *(-_-)*    ",
    senior: "  *(-_-)*    ",
  },
  snake: {
    baby:   "    ~(^.^)~  ",
    child:  "  ~(-_-)~    ",
    teen:   "  ~(-_-)~    ",
    adult:  "  ~(-_-)~    ",
    senior: "  ~(-_-)~    ",
  },
  horse: {
    baby:   "    n(^_^)n  ",
    child:  "  n(-_-)n    ",
    teen:   "  n(-_-)n    ",
    adult:  "  n(-_-)n    ",
    senior: "  n(-_-)n    ",
  },
  sheep: {
    baby:   "    V(^.^)V  ",
    child:  "  V(-_-)V    ",
    teen:   "  V(-_-)V    ",
    adult:  "  V(-_-)V    ",
    senior: "  V(-_-)V    ",
  },
  monkey: {
    baby:   "    o(^_^)o  ",
    child:  "  o(-_-)o    ",
    teen:   "  o(-_-)o    ",
    adult:  "  o(-_-)o    ",
    senior: "  o(-_-)o    ",
  },
  rooster: {
    baby:   "    r(^.^)r  ",
    child:  "  r(-_-)r    ",
    teen:   "  r(-_-)r    ",
    adult:  "  r(-_-)r    ",
    senior: "  r(-_-)r    ",
  },
  dog: {
    baby:   "    U(^_^)U  ",
    child:  "  U(-_-)U    ",
    teen:   "  U(-_-)U    ",
    adult:  "  U(-_-)U    ",
    senior: "  U(-_-)U    ",
  },
  pig: {
    baby:   "    o(^.^)o  ",
    child:  "  o(-_-)o    ",
    teen:   "  o(-_-)o    ",
    adult:  "  o(-_-)o    ",
    senior: "  o(-_-)o    ",
  },
  kangaroo: {
    baby:   "    d(^.^)b  ",
    child:  "  d(-_-)b    ",
    teen:   "  d(-_-)b    ",
    adult:  "  d(-_-)b    ",
    senior: "  d(-_-)b    ",
  },
  tim: {
    baby:   "    [(^.^)]  ",
    child:  "  [(-_-)]    ",
    teen:   "  [(-_-)]    ",
    adult:  "  [(-_-)]    ",
    senior: "  [(-_-)]    ",
  },
  stu: {
    baby:   "    #(^.^)#  ",
    child:  "  #(-_-)#    ",
    teen:   "  #(-_-)#    ",
    adult:  "  #(-_-)#    ",
    senior: "  #(-_-)#    ",
  },
};
// ---------------------------------------------------------------------------
// Stage colour schemes
// ---------------------------------------------------------------------------

const STAGE_COLOURS: Record<string, string> = {
  egg:    FG_CYAN,
  baby:   FG_GREEN,
  child:  FG_YELLOW,
  teen:   FG_MAGENTA,
  adult:  FG_BLUE,
  senior: FG_WHITE,
};

/** Plain colour names for the stage colours, for surfaces that take no ANSI codes. */
/**
 * How long a display that has room for one pet shows each pet before it
 * switches to the next, when several are alive (OpenCode's pet above the
 * prompt, Claude Code's row above the prompt and status line segment).
 */
export const PET_SWAP_MS = 2 * 60_000;

/** Which of `count` pets to show at `now`: moves on every PET_SWAP_MS. */
export function petSwapIndex(count: number, now: number, seed = 0): number {
  if (count <= 0) { return 0; }
  return (Math.floor(now / PET_SWAP_MS) + seed) % count;
}

export const STAGE_COLOUR_NAMES: Record<string, string> = {
  egg:    "cyan",
  baby:   "green",
  child:  "yellow",
  teen:   "magenta",
  adult:  "blue",
  senior: "white",
};

const ANSI_COLOUR_NAMES: Record<string, string> = {
  [FG_CYAN]: "cyan", [FG_GREEN]: "green", [FG_YELLOW]: "yellow", [FG_RED]: "red",
  [FG_BLUE]: "blue", [FG_MAGENTA]: "magenta", [FG_WHITE]: "white", [FG_GRAY]: "gray",
};

/** The plain colour name for one of this file's ANSI colour codes, or undefined. */
export function ansiColourName(code: string | undefined): string | undefined {
  return code === undefined ? undefined : ANSI_COLOUR_NAMES[code];
}

// ---------------------------------------------------------------------------
// Art lookup
// ---------------------------------------------------------------------------

/**
 * Return the art lines for a pet at the given stage and mood.
 * Falls back to the stage's "happy" art if the mood has no specific art.
 * Falls back to egg/default art if the stage is unknown.
 */
export function getArt(stage: string, mood: string, spriteType = "classic"): string[] {
  const speciesKey = spriteType === "roo" ? "kangaroo" : spriteType;
  const speciesArt = Object.prototype.hasOwnProperty.call(ROTATION_ART, speciesKey) ? ROTATION_ART[speciesKey] : undefined;
  if (stage !== "egg" && Object.prototype.hasOwnProperty.call(STAGE_ART, stage) && speciesArt) {
    return [...speciesArt];
  }
  const stageMap = STAGE_ART[stage] ?? STAGE_ART.egg;
  // mood keys: happy / neutral / sad / sleeping / sick
  const moodKey = mood === "sleeping" ? "sleeping"
    : mood === "sick"    ? "sick"
    : mood === "sad"     ? "sad"
    : mood === "happy"   ? "happy"
    : "neutral";
  const baseArt = stageMap[moodKey] ?? stageMap["happy"] ?? stageMap["default"] ?? STAGE_ART.egg.default;
  const headOverride = (SPRITE_HEAD[spriteType] ?? {})[stage];
  if (headOverride && baseArt.length > 0) {
    const result = [...baseArt];
    result[0] = applyHeadOverride(baseArt[0], headOverride);
    return result;
  }
  return baseArt;
}

/**
 * Wrap the mood face of `baseHead` with the species side characters taken
 * from `override`, so the face (and any sleeping "z") is kept and the head
 * stays aligned with the body.
 */
function applyHeadOverride(baseHead: string, override: string): string {
  const o = baseHead.indexOf("(");
  const c = baseHead.indexOf(")", o);
  const oo = override.indexOf("(");
  const oc = override.indexOf(")", oo);
  if (o < 0 || c < 0 || oo < 0 || oc < 0) return override;
  const left = override.slice(0, oo).trim();
  const right = override.slice(oc + 1).trimEnd();
  let face = baseHead.slice(o, c + 1);
  const ovFace = override.slice(oo, oc + 1);
  // Keep a species-specific mouth (e.g. rat "(-o-)") with the mood's eyes.
  if (face.length === 5 && ovFace.length === 5 && ovFace[2] !== "_" && ovFace[2] !== ".") {
    face = face.slice(0, 2) + ovFace[2] + face.slice(3);
  }
  // The species side characters replace the base art's own (e.g. adult "\(...)/"),
  // but never the sleeping "z".
  let rest = baseHead.slice(c + 1);
  for (let k = 0; k < right.length && rest.length > 0 && rest[0] !== "z"; k++) rest = rest.slice(1);
  const line = baseHead.slice(0, Math.max(0, o - left.length)) + left + face + right + rest;
  const width = baseHead.length;
  return line.length > width && line.slice(width).trim() === ""
    ? line.slice(0, width)
    : line.padEnd(width);
}

// ---------------------------------------------------------------------------
// Speech bubble
// ---------------------------------------------------------------------------

/**
 * Build a speech bubble as an array of lines.
 *
 * @param message  - The message text. Long messages are word-wrapped.
 * @param maxWidth - Max characters per bubble line (default 36).
 */

/**
 * Return the visual (terminal column) width of a plain-text string.
 * Emoji and other wide Unicode codepoints count as 2 columns; everything
 * else counts as 1.  ANSI colour codes are ignored (they take no columns).
 */
function visualLength(s: string): number {
  // ANSI escape codes are invisible - strip them before measuring.
  s = stripAnsi(s);
  // Iterate over Unicode codepoints (handles surrogate pairs correctly).
  let width = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0) ?? 0;
    // Variation selectors, zero-width joiners and zero-width non-joiners
    // are invisible — add nothing.
    if (cp === 0xFE0F || cp === 0xFE0E || cp === 0x200D || cp === 0x200C) {
      continue;
    }
    // Most emoji fall in these ranges and occupy 2 terminal columns.
    if (
      (cp >= 0x1F000 && cp <= 0x1FFFF) || // Mahjong, dominos, miscellaneous symbols and pictographs, transport, etc.
      (cp >= 0x2600  && cp <= 0x27BF)  || // Misc symbols, Dingbats
      (cp >= 0x2300  && cp <= 0x23FF)  || // Misc technical
      (cp >= 0xFE00  && cp <= 0xFE0F)  || // Variation selectors (wide glyphs)
      (cp >= 0x1F900 && cp <= 0x1F9FF) || // Supplemental symbols
      (cp >= 0x1FA00 && cp <= 0x1FA6F) || // Chess symbols
      (cp >= 0x1FA70 && cp <= 0x1FAFF)    // More supplemental
    ) {
      width += 2;
    } else {
      width += 1;
    }
  }
  return width;
}

/**
 * Pad a plain-text string to `targetVisualWidth` terminal columns by
 * appending spaces.  Uses visualLength() so wide characters are counted
 * correctly.
 */
function visualPadEnd(s: string, targetVisualWidth: number): string {
  const current = visualLength(s);
  const needed  = Math.max(0, targetVisualWidth - current);
  return s + " ".repeat(needed);
}

export function buildBubble(message: string, maxWidth = 40, bubbleColor?: string): string[] {
  // Word-wrap the message using visual width so emoji don't overflow.
  const words = message.split(" ");
  const wrapped: string[] = [];
  let current = "";
  for (const word of words) {
    if (current.length === 0) {
      current = word;
    } else if (visualLength(current) + 1 + visualLength(word) <= maxWidth) {
      current += " " + word;
    } else {
      wrapped.push(current);
      current = word;
    }
  }
  if (current.length > 0) { wrapped.push(current); }

  const innerWidth = Math.max(...wrapped.map((l) => visualLength(l)), 4);
  const c = (s: string) => bubbleColor ? colour(s, bubbleColor) : s;
  const top    = c(` ${"_".repeat(innerWidth + 2)} `);
  const bottom = c(` ${"‾".repeat(innerWidth + 2)} `);

  const lines: string[] = [top];
  for (let i = 0; i < wrapped.length; i++) {
    const padded = visualPadEnd(wrapped[i], innerWidth);
    const isFirst = i === 0;
    const isLast  = i === wrapped.length - 1;
    const left  = isFirst && isLast ? "<" : isFirst ? "/" : isLast ? "\\" : "|";
    const right = isFirst && isLast ? ">" : isFirst ? "\\" : isLast ? "/" : "|";
    lines.push(c(`${left} `) + padded + c(` ${right}`));
  }
  lines.push(bottom);
  return lines;
}

// ---------------------------------------------------------------------------
// Combined render
// ---------------------------------------------------------------------------

/**
 * Build pet art + speech bubble side-by-side and return as a string.
 *
 * Layout (art on left, bubble on right, connected by a tail):
 *
 *    (^_^)        ________
 *    |   |       < Hello! >
 *    ...          ‾‾‾‾‾‾‾‾
 *
 * @param stage   - Life stage of the pet.
 * @param mood    - Current mood key.
 * @param message - The speech bubble text.
 * @param name    - Pet's name (used as a label above the art).
 */
export function buildSpeechBubble(
  stage: string,
  mood: string,
  message: string,
  name: string,
  spriteType = "classic",
  ideLabel?: string,
  bubbleColor?: string,
  tierEmoji?: string,
  companion?: { spriteType: string; hunger: number; happiness: number } | null,
): string {
  const petArt = getArt(stage, mood, spriteType);
  const art    = companion && stage !== "egg"
    ? sideBySideArt(petArt, getArt(stage, companionMood(companion, mood === "sleeping"), companion.spriteType))
    : petArt;
  const bubble = buildBubble(message, 40, bubbleColor);
  const stageColour = STAGE_COLOURS[stage] ?? FG_WHITE;

  // Normalise all art lines to the same visual width before any padding or colouring.
  // This guards against art blocks where individual lines are shorter than line 0.
  const artWidth = Math.max(...art.map((l) => l.length), 1);
  const artNorm  = art.map((l) => l.padEnd(artWidth));

  // Pad art to bubble height (or vice versa)
  const maxLines = Math.max(artNorm.length, bubble.length);
  const artPadded    = [...artNorm, ...Array(maxLines - artNorm.length).fill(" ".repeat(artWidth))];
  const bubblePadded = [...bubble,  ...Array(maxLines - bubble.length).fill("")];

  // Colour the art lines
  const artColoured = artPadded.map((l) => colour(l, stageColour));

  // Build name header (with optional IDE label e.g. "[VS Code]")
  const ideSuffix = ideLabel ? ` ${FG_GRAY}${ideLabel}${RESET}` : "";
  const emojiPrefix = tierEmoji ? `${tierEmoji} ` : "";
  // Leading space aligns the header under the art below it, which itself
  // starts one column in — without it the header reads flush-left while
  // every art row is indented, and a wide emoji prefix makes the offset worse.
  const header = ` ${emojiPrefix}${BOLD}${stageColour}${name}${RESET} ${FG_GRAY}[${stage}]${RESET}${ideSuffix}`;
  const lines: string[] = [RESET, "", header];

  // Build combined lines
  const GAP = "  ";
  for (let i = 0; i < maxLines; i++) {
    const artLine    = artColoured[i]    ?? "";
    const bubbleLine = bubblePadded[i]   ?? "";
    // Connect art row 1 (index 1) to bubble row 1 with a tail arrow
    const connector = i === 1 ? colour("-->", FG_GRAY) : "   ";
    lines.push(artLine + connector + GAP + bubbleLine);
  }
  lines.push("");
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Status block
// ---------------------------------------------------------------------------

/** Render a single stat bar of the form:  Label [████░░░░] 72 */
/** Display names for sprites whose ID differs from the character name. */
const SPRITE_LABELS: Record<string, string> = { stu: "Stugotchi" };

/** Human-readable sprite name, e.g. "stu" → "Stugotchi", "cat" → "Cat". */
export function spriteLabel(spriteType: string): string {
  return SPRITE_LABELS[spriteType] ?? spriteType.charAt(0).toUpperCase() + spriteType.slice(1);
}

/** The companion's art mood: sleeping with the pet, sad when hungry or unhappy, else happy. */
export function companionMood(c: { hunger: number; happiness: number }, sleeping: boolean): string {
  if (sleeping) { return "sleeping"; }
  return c.hunger < 25 || c.happiness < 25 ? "sad" : "happy";
}

/**
 * Put two pieces of art next to each other, feet on the same line: the
 * shorter one is padded at the top. Used for the pet and its companion.
 */
export function sideBySideArt(left: readonly string[], right: readonly string[], gap = 2): string[] {
  const h = Math.max(left.length, right.length);
  const lw = Math.max(0, ...left.map((l) => l.length));
  const padTop = (a: readonly string[]): string[] => [...Array(h - a.length).fill(""), ...a];
  const l = padTop(left);
  const r = padTop(right);
  return l.map((line, i) => (line.padEnd(lw) + " ".repeat(gap) + r[i]).trimEnd());
}

function statBar(label: string, value: number, barWidth = 10): string {
  const filled = Math.round((value / 100) * barWidth);
  const empty  = barWidth - filled;
  const barColour = value >= 50 ? FG_GREEN : value >= 25 ? FG_YELLOW : FG_RED;
  const bar = colour("█".repeat(filled), barColour) + colour("░".repeat(empty), FG_GRAY);
  const labelPad = label.padEnd(12, " ");
  return `  ${FG_CYAN}${labelPad}${RESET}[${bar}] ${Math.round(value)}`;
}

/**
 * Build a full status readout for the pet and return as a string.
 *
 * @param state - Minimal state fields needed for the display.
 */
export function buildStatusBlock(state: {
  name: string;
  stage: string;
  mood: string;
  hunger: number;
  happiness: number;
  energy: number;
  health: number;
  discipline: number;
  weight: number;
  ageDays: number;
  alive: boolean;
  sick: boolean;
  sleeping: boolean;
  poops: number;
  spriteType?: string;
  petLevel?: number;
  trainer?: { xp: number; achievements: readonly string[]; counters?: Readonly<Record<string, number>>; scoopCoins?: number };
  /** With dailies and spawnedAt, today's challenges and the streak are listed too. */
  spawnedAt?: number;
  dailies?: DailyChallenges;
  /** Levels, achievements and daily challenges are a beta feature: shown only when true. */
  levels?: boolean;
  /** Social fields (v2.36.0): friend, visit, partner, heir egg, offer and generation lines. */
  generation?: number;
  friend?: SocialView["friend"];
  otherFriends?: SocialView["otherFriends"];
  visit?: SocialView["visit"];
  partner?: SocialView["partner"];
  heirEgg?: SocialView["heirEgg"];
  proposal?: SocialView["proposal"];
  /** How commands are written in the social lines (default "/codotchi "). */
  socialCmd?: string;
  /** The animal living with the pet (Stugotchi's cat): drawn beside the pet with its own bars. */
  companion?: { spriteType: string; hunger: number; happiness: number } | null;
}): string {
  const stageColour = STAGE_COLOURS[state.stage] ?? FG_WHITE;
  const petArt = getArt(state.stage, state.mood, state.spriteType ?? "classic");
  const companion = state.alive && state.stage !== "egg" ? state.companion ?? null : null;
  const art = companion
    ? sideBySideArt(petArt, getArt(state.stage, companionMood(companion, state.sleeping), companion.spriteType))
    : petArt;
  const trainerLevel = state.levels === true && state.trainer ? levelProgress(state.trainer.xp) : null;

  // Art + header side by side
  const headerLines = [
    `${BOLD}${stageColour}${state.name}${RESET}`,
    `${FG_GRAY}Stage   : ${RESET}${state.stage}`,
    ...(state.spriteType && state.spriteType !== "classic"
      ? [`${FG_GRAY}Sprite  : ${RESET}${spriteLabel(state.spriteType)}`]
      : []),
    `${FG_GRAY}Age     : ${RESET}${state.ageDays} day${state.ageDays !== 1 ? "s" : ""}`,
    `${FG_GRAY}Mood    : ${RESET}${state.mood}`,
    `${FG_GRAY}Status  : ${RESET}${state.sick ? colour("SICK", FG_RED) : state.sleeping ? colour("sleeping", FG_BLUE) : colour("healthy", FG_GREEN)}`,
    `${FG_GRAY}Poops   : ${RESET}${state.poops > 0 ? colour(String(state.poops), FG_YELLOW) : "0"}`,
    ...(trainerLevel
      ? [`${FG_GRAY}Level   : ${RESET}Pet ${state.petLevel ?? 1} · Trainer ${trainerLevel.level}`]
      : []),
    ...(state.trainer?.scoopCoins !== undefined
      ? [`${FG_GRAY}Scoop Coins: ${RESET}${state.trainer.scoopCoins}`]
      : []),
  ];

  const maxH   = Math.max(art.length, headerLines.length);
  const artW   = Math.max(...art.map((l) => l.length), 1);
  const artPad = [...art.map((l) => l.padEnd(artW)), ...Array(maxH - art.length).fill(" ".repeat(artW))];
  const hdrPad = [...headerLines, ...Array(maxH - headerLines.length).fill("")];

  const lines: string[] = [RESET, ""];
  for (let i = 0; i < maxH; i++) {
    lines.push(colour(artPad[i] ?? "", stageColour) + "  " + (hdrPad[i] ?? ""));
  }

  lines.push("");
  lines.push(statBar("Hunger",     state.hunger));
  lines.push(statBar("Happiness",  state.happiness));
  lines.push(statBar("Energy",     state.energy));
  lines.push(statBar("Health",     state.health));
  lines.push(statBar("Discipline", state.discipline));
  lines.push("");
  lines.push(`  ${FG_CYAN}Weight${RESET}        ${state.weight} / 99`);
  if (companion) {
    const label = spriteLabel(companion.spriteType);
    lines.push("");
    lines.push(statBar(`${label} food`, companion.hunger));
    lines.push(statBar(`${label} joy`,  companion.happiness));
  }
  const social = socialSummaryLines({
    name: state.name, generation: state.generation ?? 1, friend: state.friend ?? null, otherFriends: state.otherFriends ?? [], visit: state.visit ?? null,
    partner: state.partner ?? null, heirEgg: state.heirEgg ?? null, proposal: state.proposal ?? null,
  }, state.socialCmd);
  for (const s of social) { lines.push(`  ${s}`); }
  if (state.trainer && trainerLevel) {
    const xpPct = (100 * trainerLevel.intoLevel) / trainerLevel.needed;
    const filled = Math.round(xpPct / 10);
    const bar = colour("█".repeat(filled), FG_BLUE) + colour("░".repeat(10 - filled), FG_GRAY);
    lines.push(`  ${FG_CYAN}${"Trainer XP".padEnd(12, " ")}${RESET}[${bar}] ${trainerLevel.intoLevel}/${trainerLevel.needed}`);
    const unlocked = state.trainer.achievements;
    const recent = unlocked.slice(-3).reverse()
      .map((id) => ACHIEVEMENTS.find((a) => a.id === id))
      .filter((a) => a !== undefined)
      .map((a) => `${a.emoji} ${a.name}`);
    const unlockable = ACHIEVEMENTS.filter((a) => !a.comingSoon).length;
    lines.push(`  ${FG_CYAN}Achievements${RESET}  ${unlocked.length}/${unlockable}` +
      (recent.length > 0 ? `  ${FG_GRAY}latest:${RESET} ${recent.join(", ")}` : ""));
    if (state.dailies && state.spawnedAt !== undefined) {
      const view = dailiesView({ name: state.name, spawnedAt: state.spawnedAt, dailies: state.dailies,
        trainer: { counters: state.trainer.counters ?? {} } });
      lines.push(`  ${FG_CYAN}Today${RESET}` + (view.streak > 0 ? `         ${FG_YELLOW}streak ${view.streak}${RESET}` : ""));
      for (const c of view.challenges) {
        const mark = c.done ? colour("✓", FG_GREEN) : colour("·", FG_GRAY);
        lines.push(`    ${mark} ${c.text} ${FG_GRAY}${c.value}/${c.target}${RESET}`);
      }
    }
  }
  lines.push("");
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Usage formatting helpers
// ---------------------------------------------------------------------------

/**
 * Format a token count as a human-readable string.
 *   0        → "0"
 *   < 1000   → "950"
 *   < 10000  → "1.2k"
 *   < 1000000 → "45k"
 *   ≥ 1000000 → "1.5M"
 */
export function formatTokens(n: number): string {
  if (n <= 0)          { return "0"; }
  if (n < 1_000)       { return String(Math.round(n)); }
  if (n < 10_000)      { return `${(n / 1_000).toFixed(1)}k`; }
  if (n < 1_000_000)   { return `${Math.round(n / 1_000)}k`; }
  return `${(n / 1_000_000).toFixed(1)}M`;
}

/**
 * Format a USD cost value as a human-readable string.
 *   0         → "$0.00"
 *   < 0.01    → "<$0.01"
 *   otherwise → "$X.XX"
 */
export function formatCost(usd: number): string {
  if (usd <= 0)   { return "$0.00"; }
  if (usd < 0.01) { return "<$0.01"; }
  return `$${usd.toFixed(2)}`;
}

/** Options for buildContextualSpeech(). */
export interface ContextualSpeechOptions {
  /** "lastHour" (default, OpenCode wording) or "hourlyRate" (Claude Code wording). */
  costStyle?: "lastHour" | "hourlyRate";
  /** Keep the cost-tier remarks and colours but leave out the $ / token figures (shown elsewhere). */
  remarksOnly?: boolean;
  /** Clock used for time-of-day lines (remarksOnly only). Defaults to now. */
  now?: Date;
}

/** Extra situational bubble lines used when remarksOnly is set. */
export const SITUATION_LINES = {
  chat10: ["We're deep in the weeds now.", "Still with you. Mostly."],
  chat25: ["Is this still the same task?", "I've lost count. Kidding. Mostly."],
  files15: ["That's a lot of files. Commit soon?", "Big diff energy."],
  files30: ["Are we rewriting everything?", "The reviewer is going to need a coffee."],
  session1h: ["An hour in. Stretch?"],
  session3h: ["Three hours. Water break?"],
  session5h: ["I'm tired and I'm just a pixel."],
  quiet: ["Thinking or snacking?", "Planning the next move?"],
  prod: ["Main branch. Tread lightly.", "Careful, this one ships."],
  morning: ["Coffee first?"],
  midday: ["Lunch break yet?", "Post-lunch slump? Push through."],
  evening: ["Clocking off soon?", "Overtime? Bold.", "Dinner first, bugs later."],
  general: ["I believe in this code.", "Ship it? Maybe after a test.", "Have you tried turning it off and on?", "I'm just here for moral support."],
} as const;

/** Spend remarks (no figures) per cost tier, used when remarksOnly is set. */
export const SPEND_REMARKS = {
  green: ["Running a tab.", "Ticking along.", "Tokens well spent so far.", "Meter's running, but we're fine.", "Spending like a sensible adult.", "The wallet barely noticed.", "Still in snack money territory."],
  yellow: ["Getting spendy.", "The tab's adding up.", "Easy on the tokens.", "The meter's spinning a bit fast.", "Is this worth the tokens? Probably. Maybe.", "Your wallet just sighed."],
  red: ["CHECK YOUR USAGE!", "THIS IS GETTING EXPENSIVE!", "WHO'S PAYING FOR ALL THIS?!", "THE METER IS ON FIRE!", "I CAN HEAR THE CREDIT CARD CRYING!", "THIS COSTS MORE THAN MY FOOD!", "ARE WE BUILDING A ROCKET?!"],
} as const;

/** Lines that fit the current files / session length / time of day, plus the any-time lines. */
export function situationalLines(filesEdited: number, sessionMs: number, now: Date): string[] {
  const out: string[] = [...SITUATION_LINES.general];
  if (filesEdited >= 30) { out.push(...SITUATION_LINES.files30); } else if (filesEdited >= 15) { out.push(...SITUATION_LINES.files15); }
  const hours = sessionMs / 3_600_000;
  if (hours >= 5) { out.push(...SITUATION_LINES.session5h); } else if (hours >= 3) { out.push(...SITUATION_LINES.session3h); } else if (hours >= 1) { out.push(...SITUATION_LINES.session1h); }
  const h = now.getHours();
  if (h < 9) { out.push(...SITUATION_LINES.morning); } else if (h >= 12 && h < 14) { out.push(...SITUATION_LINES.midday); } else if (h >= 17) { out.push(...SITUATION_LINES.evening); }
  return out;
}

/**
 * Build a contextual speech line combining pet mood and coding session activity.
 *
 * @param pet                 - Key pet fields needed to pick a mood-relevant phrase.
 * @param filesEdited         - Number of files edited this session.
 * @param sessionMs           - Milliseconds elapsed since the session started.
 * @param timeSinceLastEditMs - Milliseconds since the last file.edited event (0 = unknown/not yet).
 * @param sessionUserMessages - Number of user messages sent this session.
 * @param isOnProdBranch      - True when the current branch is main, master, release/x, or prod.
 * @param dailyCostUSD        - Total USD spent today (across all OpenCode sessions).
 * @param dailyTokens         - Total tokens consumed today (across all OpenCode sessions).
 * @param costWarnThreshold   - Daily cost (USD) at which the pet switches to a warning tone (default 30).
 * @param costShoutThreshold  - Daily cost (USD) at which the pet switches to ALL CAPS shouting (default 50).
 * @param dailyMessages       - Count of completed assistant messages today. Used to compute
 *                              a tokens-per-message average (dailyTokens / dailyMessages) shown
 *                              in the speech bubble instead of the raw cumulative token total —
 *                              a number comparable to the model's context window, unlike the
 *                              unbounded daily sum. Falls back to the raw dailyTokens total when
 *                              dailyMessages is 0 (e.g. before the first message of the day).
 * @param lastHourCostUSD     - USD spent in the last hour. Shown as "(… last 1h)" in the
 *                              default style, or as the " $X/hr" rate in the hourlyRate style.
 * @param lastHourTokens      - Tokens used in the last hour (reserved; not shown yet).
 * @param opts.costStyle      - "lastHour" (default; OpenCode wording) or "hourlyRate"
 *                              (Claude Code wording: 🟢/🟡/🔴 lights and a $X/hr suffix).
 */
export function buildContextualSpeech(
  pet: {
    name: string;
    stage: string;
    mood: string;
    hunger: number;
    happiness: number;
    energy: number;
    health: number;
    sick: boolean;
    sleeping: boolean;
    poops: number;
  },
  filesEdited: number,
  sessionMs: number,
  timeSinceLastEditMs: number = 0,
  sessionUserMessages: number = 0,
  isOnProdBranch: boolean = false,
  dailyCostUSD: number = 0,
  dailyTokens: number = 0,
  costWarnThreshold: number = 30,
  costShoutThreshold: number = 50,
  lastHourCostUSD: number = 0,
  lastHourTokens: number = 0,
  dailyMessages: number = 0,
  opts: ContextualSpeechOptions = {},
): { message: string; bubbleColor: string; tierEmoji: string } {
  // --- Session activity phrase ---
  const sessionMins = Math.floor(sessionMs / 60_000);
  const sessionHours = Math.floor(sessionMins / 60);
  const sessionLabel = sessionHours >= 1
    ? `${sessionHours}h ${sessionMins % 60}m`
    : sessionMins >= 1
    ? `${sessionMins}m`
    : "just started";
  const activityPhrase =
    filesEdited === 0  ? "Waiting to see what we build today."
    : filesEdited === 1 ? pickRandom(["First file in. Let's go.", "First file down. Getting started.", "Good work, work has started."])
    : filesEdited < 5  ? `${filesEdited} files in. Getting into it.`
    : filesEdited < 15 ? `${filesEdited} files in ${sessionLabel}. Good rhythm.`
    : filesEdited < 30 ? `${filesEdited} files in ${sessionLabel}. Really cooking now.`
    :                    `${filesEdited} files in ${sessionLabel}. This is a proper session.`;

  const idleMins = timeSinceLastEditMs > 0 ? Math.floor(timeSinceLastEditMs / 60_000) : 0;

  // remarksOnly callers (the OpenCode bubble) get extra situational lines mixed in.
  const more = (base: string[], extra: readonly string[]): string[] => (opts.remarksOnly ? [...base, ...extra] : base);

  // --- Build the contextual phrase (no early returns — cost suffix always appended below) ---
  let phrase: string;

  if (isOnProdBranch && filesEdited > 0) {
    // Contextual override: prod branch
    phrase = pickRandom(more([
      `${filesEdited} files on main. Make sure these are clean.`,
      `Shipping to prod. Double-check everything.`,
      `Production branch. No pressure... okay, some pressure.`,
    ], SITUATION_LINES.prod));
  } else if (idleMins >= 60) {
    // Contextual override: long idle
    phrase = pickRandom(more([
      `No files touched in over an hour. Thinking things through?`,
      `Long pause. Still here if you need me.`,
    ], SITUATION_LINES.quiet));
  } else if (idleMins >= 30) {
    phrase = pickRandom(more([
      `It's been ${idleMins} minutes since the last edit. Taking a break?`,
      `Quiet spell. Ready when you are.`,
    ], SITUATION_LINES.quiet));
  } else if (sessionUserMessages >= 20) {
    // Contextual override: lots of prompting
    phrase = pickRandom(more([
      `${sessionUserMessages} messages deep. You're really working through something.`,
      `Long conversation. I'm keeping up.`,
    ], sessionUserMessages >= 25 ? SITUATION_LINES.chat25 : SITUATION_LINES.chat10));
  } else if (sessionUserMessages >= 10) {
    phrase = pickRandom(more([
      `${sessionUserMessages} messages in. Good back-and-forth.`,
      `We're getting somewhere. Keep going.`,
    ], SITUATION_LINES.chat10));
  } else if (sessionUserMessages >= 5) {
    phrase = pickRandom([
      `${sessionUserMessages} prompts sent. Getting into it.`,
      `Good pace. Let's keep moving.`,
    ]);
  } else {
    // Default: pet mood + activity
    let moodPhrase: string;
    if (!pet.sleeping && pet.energy < 15) {
      moodPhrase = "I'm absolutely exhausted, please let me sleep...";
    } else if (pet.sick) {
      moodPhrase = "I don't feel well at all. I need medicine!";
    } else if (pet.hunger < 15) {
      moodPhrase = "I'm starving! Please feed me soon.";
    } else if (pet.poops > 2) {
      moodPhrase = "It's getting really messy in here...";
    } else if (pet.happiness < 20) {
      moodPhrase = "I want to play";
    } else if (pet.health < 30) {
      moodPhrase = "My health is low — please take care of me.";
    } else if (pet.sleeping) {
      moodPhrase = "Recharging. Back soon.";
    } else if (pet.hunger < 40) {
      moodPhrase = "Could use a snack soon.";
    } else if (pet.energy < 40) {
      moodPhrase = "Getting tired, but I'm still here.";
    } else if (pet.happiness > 70 && pet.health > 70) {
      moodPhrase = "Feeling great. Good session so far.";
    } else if (pet.mood === "happy") {
      moodPhrase = pickRandom(["Happy right now. Keep going.", "I'm chilling."]);
    } else {
      moodPhrase = "Doing okay. Let's see what you build.";
    }
    phrase = `${moodPhrase} ${opts.remarksOnly ? pickRandom([activityPhrase, ...situationalLines(filesEdited, sessionMs, opts.now ?? new Date())]) : activityPhrase}`;
  }

  // --- Daily cost / token suffix — always appended regardless of which phrase was chosen ---
  // Tokens are shown as an average per message (dailyTokens / dailyMessages) rather than the
  // raw cumulative total — this keeps the number comparable to the model's context window
  // (e.g. ~300k) instead of growing unbounded across the whole day. Falls back to the raw
  // total when dailyMessages is 0 (e.g. before the first message of the day is counted).
  const avgTokensPerMessage = dailyMessages > 0 ? dailyTokens / dailyMessages : dailyTokens;
  const hourlyRate = opts.costStyle === "hourlyRate";
  // hourlyRate style prefixes every usage line with its tier light.
  const light = (emoji: string): string => (hourlyRate ? `${emoji} ` : "");

  if (opts.remarksOnly) {
    if (dailyCostUSD >= costShoutThreshold) {
      return { message: colour(`${phrase} ${pickRandom([...SPEND_REMARKS.red])}`.toUpperCase(), FG_RED), bubbleColor: FG_RED, tierEmoji: "🔴" };
    }
    if (dailyCostUSD >= costWarnThreshold) {
      return { message: `${phrase} ${colour(pickRandom([...SPEND_REMARKS.yellow]), FG_YELLOW)}`, bubbleColor: FG_YELLOW, tierEmoji: "🟡" };
    }
    const casual = dailyCostUSD > 0 || dailyTokens > 0 ? pickRandom([...SPEND_REMARKS.green]) : "";
    return { message: casual ? `${phrase} ${casual}` : phrase, bubbleColor: FG_GREEN, tierEmoji: "🟢" };
  }

  if (dailyCostUSD > 0) {
    const costStr   = formatCost(dailyCostUSD);
    const tokStr    = formatTokens(avgTokensPerMessage);
    const tokStrUp  = tokStr.toUpperCase();
    // lastHour style: "(… last 1h)" after the daily cost. hourlyRate style:
    // " $X/hr" at the end of the line. Both only when there's data.
    const hasHour = lastHourCostUSD > 0;
    const hourCostStr = hasHour ? formatCost(lastHourCostUSD) : "";
    const hour1hFrag = !hourlyRate && hasHour ? ` (${hourCostStr} last 1h)` : "";
    const hour1hFragUp = hour1hFrag.toUpperCase();
    const hourlyStr = hourlyRate && hasHour ? ` ${hourCostStr}/hr` : "";
    const hourlyStrUp = hourlyStr.toUpperCase();

    if (dailyCostUSD >= costShoutThreshold) {
      // ALL CAPS shouting tier — red border + red text
      const shoutSuffix = hourlyRate
        ? `🔴 ${costStr} TODAY — CHECK YOUR USAGE! (AVERAGING ${tokStrUp} TOKENS PER MESSAGE${hourlyStrUp})`
        : `🚨 ${costStr} TODAY${hour1hFragUp} — CHECK YOUR USAGE! (AVERAGING ${tokStrUp} TOKENS PER MESSAGE)`;
      return {
        message: colour(`${phrase} ${shoutSuffix}`.toUpperCase(), FG_RED),
        bubbleColor: FG_RED,
        tierEmoji: "🔴"
      };
    } else if (dailyCostUSD >= costWarnThreshold) {
      // Warning tier — yellow border + yellow cost suffix
      const warnSuffix = hourlyRate
        ? `🟡 ${costStr} today — getting spendy.${hourlyStr} (averaging ${tokStr} tokens per message)`
        : `⚠️ ${costStr} today${hour1hFrag} — getting spendy. (averaging ${tokStr} tokens per message)`;
      return {
        message: `${phrase} ${colour(warnSuffix, FG_YELLOW)}`,
        bubbleColor: FG_YELLOW,
        tierEmoji: "🟡"
      };
    } else {
      // Normal tier — green border + casual mention
      const normalSuffix = hourlyRate
        ? pickRandom([
            `🟢 ${costStr} today, averaging ${tokStr} tokens per message.${hourlyStr}`,
            `🟢 Running a tab — ${costStr}, averaging ${tokStr} tokens per message.${hourlyStr}`,
            `🟢 ${costStr} spent, averaging ${tokStr} tokens per message.${hourlyStr}`,
            `🟢 Racked up ${costStr}, averaging ${tokStr} tokens per message.${hourlyStr}`,
            `🟢 Ticking along at ${costStr}, averaging ${tokStr} tokens per message.${hourlyStr}`,
          ])
        : pickRandom([
            `${costStr} today${hour1hFrag} — averaging ${tokStr} tokens per message.`,
            `Running a tab — ${costStr}${hour1hFrag}, averaging ${tokStr} tokens per message.`,
            `${costStr} spent${hour1hFrag}, averaging ${tokStr} tokens per message.`,
            `Racked up ${costStr}${hour1hFrag}, averaging ${tokStr} tokens per message.`,
            `Ticking along at ${costStr}${hour1hFrag}, averaging ${tokStr} tokens per message.`,
          ]);
      return {
        message: `${phrase} ${normalSuffix}`,
        bubbleColor: FG_GREEN,
        tierEmoji: "🟢"
      };
    }
  } else if (dailyTokens > 0) {
    // Token-only tier — free/local model, no cost to report — green border
    const tokStr = formatTokens(avgTokensPerMessage);
    const tokenOnlySuffix = pickRandom([
      `${light("🟢")}Averaging ${tokStr} tokens per message today.`,
      `${light("🟢")}Running on ${tokStr} tokens per message so far.`,
      `${light("🟢")}Averaging ${tokStr} tokens per message.`,
    ]);
    return {
      message: `${phrase} ${tokenOnlySuffix}`,
      bubbleColor: FG_GREEN,
      tierEmoji: "🟢"
    };
  }

  // No cost/tokens at all — green border (hourlyRate style shows no usage light)
  return { message: phrase, bubbleColor: FG_GREEN, tierEmoji: hourlyRate ? "" : "🟢" };
}

/**
 * Pick a random element from an array.
 */
export function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ---------------------------------------------------------------------------
// Attention calls
// ---------------------------------------------------------------------------

/** What an attention call looks like in the terminal plugins. */
export interface AttentionCallText {
  /** Speech-bubble phrases; one is picked each time the call is shown. */
  phrases: string[];
  /** Mood key for the pet art next to the bubble. */
  mood: string;
  /** Short phrase for one-line displays, read after the pet's name ("wants food", "has a gift"). */
  label: string;
  /** How to answer it from the terminal, or "" if it must be answered in the IDE. */
  command: string;
}

/**
 * Text for every attention call, keyed by the `attention_call_<key>` event
 * suffix. A craving has two keys, `craving_meal` and `craving_snack`, picked by
 * `PetState.cravingFood` (see attentionCallKey).
 */
export const ATTENTION_CALL_TEXT: Record<string, AttentionCallText> = {
  hunger: {
    phrases: ["I'm so hungry... please feed me!", "Running on empty. Feed me soon!", "Really need food right now."],
    mood: "sad", label: "wants food", command: "/codotchi feed",
  },
  unhappiness: {
    phrases: ["I want to play", "Getting lonely over here.", "Need some attention."],
    mood: "sad", label: "wants attention", command: "/codotchi play",
  },
  sick: {
    phrases: ["I don't feel well. I need medicine!", "Feeling sick... please give me medicine.", "Medicine please!"],
    mood: "sick", label: "wants medicine", command: "/codotchi medicine",
  },
  critical_health: {
    phrases: ["My health is critical! Please help me!", "I'm in rough shape. Need help!", "Critical health — please help."],
    mood: "sick", label: "needs help", command: "/codotchi medicine",
  },
  low_energy: {
    phrases: ["I'm exhausted... let me sleep!", "Nearly out of energy. Need to rest.", "So tired... let me sleep."],
    mood: "sad", label: "wants sleep", command: "/codotchi sleep",
  },
  poop: {
    phrases: ["There is a mess here! Can you clean it up?", "It's getting messy. Please clean!", "Could use a clean-up in here."],
    mood: "sad", label: "wants a clean-up", command: "/codotchi clean",
  },
  gift: {
    phrases: ["I brought you a gift!", "I have a surprise for you!", "Got something for you!"],
    mood: "happy", label: "has a gift", command: "",
  },
  break: {
    phrases: ["You've been at it for 30 minutes — time for a break!", "Time for a break! Stretch, grab some water.", "Half an hour already! Let's both rest."],
    mood: "neutral", label: "says take a break", command: "",
  },
  misbehaviour: {
    phrases: ["I'm acting up!", "I'm being naughty today.", "Feeling difficult right now."],
    mood: "neutral", label: "is acting up", command: "",
  },
  play: {
    phrases: ["Play a game with me! (/codotchi play)", "I'm bored — let's play! (/codotchi play)", "Game time? /codotchi play"],
    mood: "happy", label: "wants a game", command: "/codotchi play",
  },
  pat: {
    phrases: ["I want a pat! (/codotchi pat)", "Pat me? Pretty please! (/codotchi pat)", "A little pat would be nice. (/codotchi pat)"],
    mood: "happy", label: "wants a pat", command: "/codotchi pat",
  },
  craving_meal: {
    phrases: ["I'm craving a proper meal! (/codotchi feed)", "Feed me? A real meal, please. (/codotchi feed)", "Could really go for a meal. (/codotchi feed)"],
    mood: "neutral", label: "wants a meal", command: "/codotchi feed",
  },
  craving_snack: {
    phrases: ["I'm craving a snack! (/codotchi snack)", "Snack time? (/codotchi snack)", "Just a little snack... (/codotchi snack)"],
    mood: "happy", label: "wants a snack", command: "/codotchi snack",
  },
};

/**
 * Map an active call (`PetState.activeAttentionCall`) to its ATTENTION_CALL_TEXT
 * key. A craving becomes `craving_meal` or `craving_snack`; the default is meal.
 */
export function attentionCallKey(call: string, cravingFood?: string | null): string {
  if (call === "craving") { return cravingFood === "snack" ? "craving_snack" : "craving_meal"; }
  return call;
}

/**
 * Speech for an attention call, or null for an unknown key.
 *
 * @param key       - ATTENTION_CALL_TEXT key (use attentionCallKey for an active call).
 * @param pickIndex - Which phrase to use (wraps round). Omit for a random one;
 *                    pass a stable value so a redrawn display doesn't flicker.
 */
export function attentionCallSpeech(
  key: string,
  pickIndex?: number
): { message: string; mood: string; label: string; command: string; bubbleColor: string } | null {
  const text = ATTENTION_CALL_TEXT[key];
  if (!text) { return null; }
  const message = pickIndex === undefined
    ? pickRandom(text.phrases)
    : text.phrases[Math.abs(Math.floor(pickIndex)) % text.phrases.length];
  const urgent = key === "sick" || key === "critical_health";
  return {
    message,
    mood: text.mood,
    label: text.label,
    command: text.command,
    bubbleColor: urgent ? FG_RED : FG_YELLOW,
  };
}

/**
 * Phrase factories for todo completions.
 * Each entry is a function that takes the todo content and returns a phrase.
 */
export const TODO_COMPLETE_PHRASES: Array<(content: string) => string> = [
  (c) => `Done: ${c}. That's one down.`,
  (c) => `Ticked off — ${c}. Keep going.`,
  (c) => `${c} — sorted. What's next?`,
  (c) => `Nice. ${c} done.`,
  (c) => `One off the list: ${c}.`,
  (c) => `Finished: ${c}. Good work.`,
  (c) => `Checked off: ${c}. Moving on.`,
  (c) => `${c} — nailed it.`,
];

/**
 * Phrases shown when the AI finishes a work burst (session.diff + session.idle).
 */
export const SESSION_DIFF_PHRASES: string[] = [
  "Changes are in. Nice work.",
  "Files updated. That looks like progress.",
  "Something shipped. Good session.",
  "You've been busy. Those changes look solid.",
  "Edits landed. I'm watching you work.",
  "New changes detected. Keep the momentum.",
];

/**
 * Build a simple one-line toast notification string (for minor events).
 */
export function buildToast(stage: string, message: string): string {
  const c = STAGE_COLOURS[stage] ?? FG_WHITE;
  return `${c}[codotchi]${RESET} ${message}`;
}
