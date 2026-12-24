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
import { DailyChallenges, type SocialView } from "./gameEngine.js";
/** Wrap text in an ANSI colour code and reset. */
export declare function colour(text: string, ansiCode: string): string;
/**
 * Strip all ANSI escape sequences from a string, returning plain text.
 * Used to produce markdown-safe output from art functions (e.g. for the
 * experimental.text.complete hook, which renders in a markdown context where
 * ANSI codes appear as raw escape sequences rather than colours).
 */
export declare function stripAnsi(str: string): string;
/** Plain colour names for the stage colours, for surfaces that take no ANSI codes. */
/**
 * How long a display that has room for one pet shows each pet before it
 * switches to the next, when several are alive (OpenCode's pet above the
 * prompt, Claude Code's row above the prompt and status line segment).
 */
export declare const PET_SWAP_MS: number;
/** Which of `count` pets to show at `now`: moves on every PET_SWAP_MS. */
export declare function petSwapIndex(count: number, now: number, seed?: number): number;
export declare const STAGE_COLOUR_NAMES: Record<string, string>;
/** The plain colour name for one of this file's ANSI colour codes, or undefined. */
export declare function ansiColourName(code: string | undefined): string | undefined;
/**
 * Return the art lines for a pet at the given stage and mood.
 * Falls back to the stage's "happy" art if the mood has no specific art.
 * Falls back to egg/default art if the stage is unknown.
 */
export declare function getArt(stage: string, mood: string, spriteType?: string): string[];
export declare function buildBubble(message: string, maxWidth?: number, bubbleColor?: string): string[];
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
export declare function buildSpeechBubble(stage: string, mood: string, message: string, name: string, spriteType?: string, ideLabel?: string, bubbleColor?: string, tierEmoji?: string, companion?: {
    spriteType: string;
    hunger: number;
    happiness: number;
} | null): string;
/** Human-readable sprite name, e.g. "stu" → "Stugotchi", "cat" → "Cat". */
export declare function spriteLabel(spriteType: string): string;
/** The companion's art mood: sleeping with the pet, sad when hungry or unhappy, else happy. */
export declare function companionMood(c: {
    hunger: number;
    happiness: number;
}, sleeping: boolean): string;
/**
 * Put two pieces of art next to each other, feet on the same line: the
 * shorter one is padded at the top. Used for the pet and its companion.
 */
export declare function sideBySideArt(left: readonly string[], right: readonly string[], gap?: number): string[];
/**
 * Build a full status readout for the pet and return as a string.
 *
 * @param state - Minimal state fields needed for the display.
 */
export declare function buildStatusBlock(state: {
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
    trainer?: {
        xp: number;
        achievements: readonly string[];
        counters?: Readonly<Record<string, number>>;
        scoopCoins?: number;
    };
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
    companion?: {
        spriteType: string;
        hunger: number;
        happiness: number;
    } | null;
}): string;
/**
 * Format a token count as a human-readable string.
 *   0        → "0"
 *   < 1000   → "950"
 *   < 10000  → "1.2k"
 *   < 1000000 → "45k"
 *   ≥ 1000000 → "1.5M"
 */
export declare function formatTokens(n: number): string;
/**
 * Format a USD cost value as a human-readable string.
 *   0         → "$0.00"
 *   < 0.01    → "<$0.01"
 *   otherwise → "$X.XX"
 */
export declare function formatCost(usd: number): string;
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
export declare const SITUATION_LINES: {
    readonly chat10: readonly ["We're deep in the weeds now.", "Still with you. Mostly."];
    readonly chat25: readonly ["Is this still the same task?", "I've lost count. Kidding. Mostly."];
    readonly files15: readonly ["That's a lot of files. Commit soon?", "Big diff energy."];
    readonly files30: readonly ["Are we rewriting everything?", "The reviewer is going to need a coffee."];
    readonly session1h: readonly ["An hour in. Stretch?"];
    readonly session3h: readonly ["Three hours. Water break?"];
    readonly session5h: readonly ["I'm tired and I'm just a pixel."];
    readonly quiet: readonly ["Thinking or snacking?", "Planning the next move?"];
    readonly prod: readonly ["Main branch. Tread lightly.", "Careful, this one ships."];
    readonly morning: readonly ["Coffee first?"];
    readonly midday: readonly ["Lunch break yet?", "Post-lunch slump? Push through."];
    readonly evening: readonly ["Clocking off soon?", "Overtime? Bold.", "Dinner first, bugs later."];
    readonly general: readonly ["I believe in this code.", "Ship it? Maybe after a test.", "Have you tried turning it off and on?", "I'm just here for moral support."];
};
/** Spend remarks (no figures) per cost tier, used when remarksOnly is set. */
export declare const SPEND_REMARKS: {
    readonly green: readonly ["Running a tab.", "Ticking along.", "Tokens well spent so far.", "Meter's running, but we're fine.", "Spending like a sensible adult.", "The wallet barely noticed.", "Still in snack money territory."];
    readonly yellow: readonly ["Getting spendy.", "The tab's adding up.", "Easy on the tokens.", "The meter's spinning a bit fast.", "Is this worth the tokens? Probably. Maybe.", "Your wallet just sighed."];
    readonly red: readonly ["CHECK YOUR USAGE!", "THIS IS GETTING EXPENSIVE!", "WHO'S PAYING FOR ALL THIS?!", "THE METER IS ON FIRE!", "I CAN HEAR THE CREDIT CARD CRYING!", "THIS COSTS MORE THAN MY FOOD!", "ARE WE BUILDING A ROCKET?!"];
};
/** Lines that fit the current files / session length / time of day, plus the any-time lines. */
export declare function situationalLines(filesEdited: number, sessionMs: number, now: Date): string[];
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
export declare function buildContextualSpeech(pet: {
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
}, filesEdited: number, sessionMs: number, timeSinceLastEditMs?: number, sessionUserMessages?: number, isOnProdBranch?: boolean, dailyCostUSD?: number, dailyTokens?: number, costWarnThreshold?: number, costShoutThreshold?: number, lastHourCostUSD?: number, lastHourTokens?: number, dailyMessages?: number, opts?: ContextualSpeechOptions): {
    message: string;
    bubbleColor: string;
    tierEmoji: string;
};
/**
 * Pick a random element from an array.
 */
export declare function pickRandom<T>(arr: T[]): T;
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
export declare const ATTENTION_CALL_TEXT: Record<string, AttentionCallText>;
/**
 * Map an active call (`PetState.activeAttentionCall`) to its ATTENTION_CALL_TEXT
 * key. A craving becomes `craving_meal` or `craving_snack`; the default is meal.
 */
export declare function attentionCallKey(call: string, cravingFood?: string | null): string;
/**
 * Speech for an attention call, or null for an unknown key.
 *
 * @param key       - ATTENTION_CALL_TEXT key (use attentionCallKey for an active call).
 * @param pickIndex - Which phrase to use (wraps round). Omit for a random one;
 *                    pass a stable value so a redrawn display doesn't flicker.
 */
export declare function attentionCallSpeech(key: string, pickIndex?: number): {
    message: string;
    mood: string;
    label: string;
    command: string;
    bubbleColor: string;
} | null;
/**
 * Phrase factories for todo completions.
 * Each entry is a function that takes the todo content and returns a phrase.
 */
export declare const TODO_COMPLETE_PHRASES: Array<(content: string) => string>;
/**
 * Phrases shown when the AI finishes a work burst (session.diff + session.idle).
 */
export declare const SESSION_DIFF_PHRASES: string[];
/**
 * Build a simple one-line toast notification string (for minor events).
 */
export declare function buildToast(stage: string, message: string): string;
//# sourceMappingURL=asciiArt.d.ts.map