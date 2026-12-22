/**
 * tools.ts — pure-ish handlers for each codotchi Desktop tool.
 *
 * Each handler loads the pet (with offline-decay catch-up), applies an action
 * from the shared game engine, persists, and returns a `ToolPayload`. server.ts
 * turns that into an MCP tool result rendered as ASCII art text.
 */

import {
  type PetState,
  oldAgeCareScore,
  CODE_ACTIVITY_THROTTLE_SECONDS,
  feedMeal,
  startSnack,
  consumeSnack,
  pat as enginePat,
  play as enginePlay,
  sleep as engineSleep,
  wake as engineWake,
  clean as engineClean,
  giveMedicine,
  applyCodeActivity,
  progressionMessage,
  ACHIEVEMENTS,
  dailiesView,
  playWithFriend,
  giveFriendGift,
  sayGoodbyeToFriend,
  petCompanion,
  companionActionMessage,
  useItem,
  buyItem,
  shopLines,
  shopPurchaseMessage,
  itemListLines,
  itemActionMessage,
  acceptProposal,
  declineProposal,
  socialSummaryLines,
  socialActionMessage,
} from "./gameEngine.js";
import { buildSpeechBubble, stripAnsi } from "./asciiArt.js";
import {
  type DesktopConfig,
  SOURCE,
  readConfig,
  loadPet,
  savePet,
  loadSession,
  saveSession,
} from "./state.js";

/**
 * When devMode is on, prevent the pet from dying: revive it and floor health at 1.
 * A revived pet is marked devModeEverUsed, so it can never reach the leaderboard
 * (the state file is shared with the IDEs, which would otherwise accept it).
 */
export function applyDevMode(state: PetState, cfg: DesktopConfig): PetState {
  if (!cfg.devMode) return state;
  if (state.alive && state.health >= 1) return state;
  return { ...state, alive: true, health: Math.max(1, state.health), sick: false, devModeEverUsed: true } as PetState;
}

export interface ToolPayload {
  state: PetState;
  source: string;
  session: { interactionsToday: number; treatsToday: number };
  asciiArt: string;
}

const MOOD_MESSAGES: Record<string, string> = {
  happy:   "Feeling great! Keep it up!",
  neutral: "Ticking along nicely.",
  sad:     "Feeling a bit down...",
  sick:    "I don't feel so good...",
  sleeping:"Zzz...",
};

/** Speech for a refused action, shown instead of the mood message. */
const REFUSAL_MESSAGES: Record<string, string> = {
  sleep_refused_high_energy: "__Name__ is not tired enough to sleep yet",
  meal_refused_sick:  "Too sick to eat — give me medicine first.",
  meal_refused: "Meal allowance used up — finish a full sleep to replenish it.",
  snack_refused: "Snack allowance used up or three snacks are already on the floor.",
  snack_refused_sick: "Too sick for a snack — give me medicine first.",
  meal_refused_egg:   "I'm still an egg — eggs don't eat yet.",
  snack_refused_egg:  "I'm still an egg — eggs don't eat yet.",
  play_refused_sick:  "Too sick to play — give me medicine first.",
  break_nap_no_wake:  "Shh... break nap. I'll wake up on my own soon.",
};

/** Build the plain-text pet display returned by every tool. */
function renderText(state: PetState, _session: { interactionsToday: number; treatsToday: number }): string {
  if (!state.alive) {
    const score = oldAgeCareScore(state);
    return `${state.name} is no longer with us. Start a new chat to hatch a fresh pet.` +
      (score === null ? "" : `\nCare score: ${score}`);
  }
  const refusal = state.events.find((e) => REFUSAL_MESSAGES[e]);
  const socialMsg = socialActionMessage(state);
  const usedItem = state.events.find((e) => e.startsWith("item_used_"));
  const itemMsg = usedItem ? itemActionMessage(state, usedItem.slice("item_used_".length))
    : state.events.includes("item_refused") ? `${state.name} can't use that right now (or doesn't have one). codotchi_items lists what it has.` : "";
  const message = refusal ? REFUSAL_MESSAGES[refusal].replace("__Name__", state.name)
    : socialMsg || itemMsg || (MOOD_MESSAGES[state.mood] ?? "Hello!");
  const bubble = [stripAnsi(buildSpeechBubble(state.stage, state.mood, message, state.name, state.spriteType, "Claude Desktop",
    undefined, undefined, state.companion)),
    ...socialSummaryLines(state, "codotchi_")].join("\n");
  if (!readConfig().levels) { return bubble; }
  const unlocks = state.events.map((e) => progressionMessage(e, state)).filter((m): m is string => m !== null);
  const unlockable = ACHIEVEMENTS.filter((a) => !a.comingSoon).length;
  const daily = dailiesView(state);
  const levels = `Pet Lv ${state.petLevel} · Trainer Lv ${state.trainer.level} · 🏆 ${state.trainer.achievements.length}/${unlockable}` +
    (daily.streak > 0 ? ` · 🔥 ${daily.streak}` : "");
  const today = daily.challenges.map((c) => `${c.done ? "✅" : "⬜"} ${c.text} (${c.value}/${c.target})`);
  return [bubble, levels, ...today, ...unlocks].join("\n");
}

function payload(state: PetState, session: { interactionsToday: number; treatsToday: number }): ToolPayload {
  return {
    state,
    source: SOURCE,
    session: { interactionsToday: session.interactionsToday, treatsToday: session.treatsToday },
    asciiArt: renderText(state, session),
  };
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

/** Show the pet (also persists the offline-decay catch-up applied on load). */
export function show(cfg: DesktopConfig): ToolPayload {
  const { state, mealsGivenThisCycle } = loadPet(cfg);
  const next = applyDevMode(state, cfg);
  savePet(next, mealsGivenThisCycle);
  return payload(next, loadSession());
}

/**
 * Register chat/coding activity: bump the daily interaction counter and, when
 * off cooldown, grant the small code-activity reward (a "treat").
 */
export function activity(cfg: DesktopConfig): ToolPayload {
  const { state, mealsGivenThisCycle } = loadPet(cfg);
  const session = loadSession();
  session.interactionsToday += 1;

  const now = Date.now();
  let next = state;
  if (now - session.lastActivityRewardMs >= CODE_ACTIVITY_THROTTLE_SECONDS * 1000) {
    next = applyCodeActivity(state);
    session.lastActivityRewardMs = now;
    session.treatsToday += 1;
  }

  savePet(next, mealsGivenThisCycle);
  saveSession(session);
  return payload(next, session);
}

export function feed(cfg: DesktopConfig): ToolPayload {
  const { state } = loadPet(cfg);
  const next = applyDevMode(feedMeal(state), cfg);
  savePet(next, next.mealsGivenThisCycle);
  return payload(next, loadSession());
}

export function petAction(cfg: DesktopConfig): ToolPayload {
  const { state, mealsGivenThisCycle } = loadPet(cfg);
  const next = applyDevMode(enginePat(state), cfg);
  savePet(next, mealsGivenThisCycle);
  return payload(next, loadSession());
}

/** Play with the pet — no mini-game here; answers a "play with me" call. */
export function playAction(cfg: DesktopConfig): ToolPayload {
  const { state, mealsGivenThisCycle } = loadPet(cfg);
  const next = applyDevMode(enginePlay(state), cfg);
  savePet(next, mealsGivenThisCycle);
  return payload(next, loadSession());
}

/** Give a snack, eaten straight away (the IDEs drop it on the floor first); answers a snack craving. */
export function snack(cfg: DesktopConfig): ToolPayload {
  const { state, mealsGivenThisCycle } = loadPet(cfg);
  const placed = startSnack(state);
  const next = applyDevMode(placed.events.includes("snack_placed") ? consumeSnack(placed) : placed, cfg);
  savePet(next, mealsGivenThisCycle);
  return payload(next, loadSession());
}

/** Toggle sleep: wake a sleeping pet, otherwise put it to sleep. */
export function sleepToggle(cfg: DesktopConfig): ToolPayload {
  const { state, mealsGivenThisCycle } = loadPet(cfg);
  const next = applyDevMode(state.sleeping ? engineWake(state) : engineSleep(state), cfg);
  savePet(next, mealsGivenThisCycle);
  return payload(next, loadSession());
}

export function clean(cfg: DesktopConfig): ToolPayload {
  const { state, mealsGivenThisCycle } = loadPet(cfg);
  const next = applyDevMode(engineClean(state), cfg);
  savePet(next, mealsGivenThisCycle);
  return payload(next, loadSession());
}

/**
 * Social actions (v2.36.0): play with / give a gift to a visiting friend, or
 * answer a marriage proposal. A refused action is not saved.
 */
export function socialAction(cfg: DesktopConfig, kind: "playfriend" | "gift" | "goodbye" | "accept" | "decline", itemId?: string): ToolPayload {
  const { state, mealsGivenThisCycle } = loadPet(cfg);
  const acted = kind === "playfriend" ? playWithFriend(state)
    : kind === "gift" ? giveFriendGift(state, itemId)
    : kind === "goodbye" ? sayGoodbyeToFriend(state)
    : kind === "accept" ? acceptProposal(state)
    : declineProposal(state);
  const next = applyDevMode(acted, cfg);
  if (!acted.events.some((e) => e.endsWith("_refused"))) { savePet(next, mealsGivenThisCycle); }
  return payload(next, loadSession());
}

/** Pet the companion animal (Stugotchi's cat): both get happier. A refusal is not saved. */
export function petCompanionAction(cfg: DesktopConfig): ToolPayload {
  const { state, mealsGivenThisCycle } = loadPet(cfg);
  const acted = petCompanion(state);
  const next = applyDevMode(acted, cfg);
  if (acted.events.includes("companion_petted")) { savePet(next, mealsGivenThisCycle); }
  const shown = payload(next, loadSession());
  return { ...shown, asciiArt: [shown.asciiArt, "", companionActionMessage(acted)].join("\n") };
}

/** List the pet's items and the decorations on its floor. */
export function items(cfg: DesktopConfig): ToolPayload {
  const shown = show(cfg);
  return { ...shown, asciiArt: [shown.asciiArt, "", ...itemListLines(shown.state, "codotchi_")].join("\n") };
}

export function shop(cfg: DesktopConfig): ToolPayload {
  const shown = show(cfg);
  return { ...shown, asciiArt: [shown.asciiArt, "", ...shopLines(shown.state.trainer, "codotchi_buy ")].join("\n") };
}

export function buy(cfg: DesktopConfig, itemId: string): ToolPayload {
  const { state, mealsGivenThisCycle } = loadPet(cfg);
  const id = itemId.trim().toLowerCase();
  const next = buyItem(state, id);
  if (next.events.includes(`shop_bought_${id}`)) { savePet(next, mealsGivenThisCycle); }
  const shown = payload(next, loadSession());
  return { ...shown, asciiArt: [shown.asciiArt, "", shopPurchaseMessage(next, id)].join("\n") };
}

/** Use one of the pet's items: eat food, play with a toy or put a decoration on the floor. A refusal is not saved. */
export function useItemAction(cfg: DesktopConfig, itemId: string): ToolPayload {
  const { state, mealsGivenThisCycle } = loadPet(cfg);
  const acted = useItem(state, itemId.trim().toLowerCase());
  const next = applyDevMode(acted, cfg);
  if (!acted.events.includes("item_refused")) { savePet(next, mealsGivenThisCycle); }
  return payload(next, loadSession());
}

export function medicine(cfg: DesktopConfig): ToolPayload {
  const { state, mealsGivenThisCycle } = loadPet(cfg);
  const next = applyDevMode(giveMedicine(state), cfg);
  savePet(next, mealsGivenThisCycle);
  return payload(next, loadSession());
}
