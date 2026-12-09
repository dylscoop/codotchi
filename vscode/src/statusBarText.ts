/**
 * statusBarText.ts
 *
 * Pure formatting for the VS Code status bar item (no vscode import, so it can
 * be unit-tested). The item shows the pet's animal emoji, name and stage; while an
 * attention call is active the text gets a "⚠ " prefix and the tooltip says what
 * the pet wants.
 */

import { PetState } from "./gameEngine";
import { getCustomCharacterBySpriteType } from "./customCharacters";
import { cravingItemFor } from "./cravingItem";

/** Each pet's own emoji, by sprite type. Mirrors ANIMAL_EMOJI in PyCharm's StatusBarText.kt. */
export const ANIMAL_EMOJI: Record<string, string> = {
  rat: "🐭",
  ox: "🐮",
  tiger: "🐯",
  rabbit: "🐰",
  dragon: "🐲",
  snake: "🐍",
  horse: "🐴",
  sheep: "🐑",
  monkey: "🐵",
  rooster: "🐔",
  dog: "🐶",
  pig: "🐷",
  cat: "🐱",
  kangaroo: "🦘",
  classic: "👾",
  tim: "🏃",
  stu: "🍺",
};

/** Fallback emoji for a sprite type with none of its own. */
const FALLBACK_EMOJI = "🐾";

/**
 * The status bar emoji: 🥚 while an egg (the animal stays a surprise), 🤢 when
 * sick, 😴 when asleep, otherwise the pet's own animal.
 */
export function statusEmoji(state: Pick<PetState, "stage" | "sick" | "sleeping" | "spriteType">): string {
  if (state.stage === "egg") { return "🥚"; }
  if (state.sick) { return "🤢"; }
  if (state.sleeping) { return "😴"; }
  return ANIMAL_EMOJI[state.spriteType] ?? FALLBACK_EMOJI;
}

/** What the pet wants, per attention call, phrased to follow "<name> ". */
const CALL_WANTS: Record<string, string> = {
  hunger:          "is hungry!",
  unhappiness:     "is feeling sad!",
  poop:            "made a mess and wants you to clean it up!",
  sick:            "is sick and needs medicine!",
  low_energy:      "is exhausted and needs sleep!",
  misbehaviour:    "is misbehaving!",
  gift:            "brought you a gift — praise them!",
  critical_health: "'s health is critical!",
  play:            "wants to play a game!",
  pat:             "wants a pat!",
  craving_meal:    "is craving a meal!",
  craving_snack:   "is craving a snack!",
  break:           "says it's time for a break!",
};

/** Tooltip line for the active attention call, or "" when there is none. */
export function attentionCallLine(state: PetState): string {
  const call = state.activeAttentionCall;
  if (!call) { return ""; }
  const key = call === "craving" && state.cravingFood ? `craving_${state.cravingFood}` : call;
  // Custom characters (Tim, Stu) ask for a run / stickers and name their snack
  const patCall = getCustomCharacterBySpriteType(state.spriteType)?.patCall;
  const cravingItem = cravingItemFor(state);
  const wants = (call === "pat" && patCall) ? patCall.status
    : cravingItem ? `is craving ${cravingItem}!`
    : CALL_WANTS[key] ?? "wants your attention!";
  return `⚠ ${state.name}${wants.startsWith("'") ? "" : " "}${wants}`;
}

/**
 * A cat doesn't die — it moves on. Picked from spawnedAt so every surface
 * tells the same story. Mirrors catFarewell in media/spriteConstants.js.
 */
export function catFarewell(name: string, spawnedAt: number): string {
  return Math.floor(spawnedAt || 0) % 2 === 0
    ? `${name} has gone back to its original owners and moved on.`
    : `${name} has gone off hunting and moved on.`;
}

/** Status bar text and tooltip for a pet. */
export function formatStatusBar(state: PetState): { text: string; tooltip: string } {
  if (!state.alive && state.spriteType === "cat") {
    return {
      text: `$(heart-filled) ${state.name} 🐾`,
      tooltip: `${catFarewell(state.name, state.spawnedAt)} Start a new game.`,
    };
  }
  if (!state.alive) {
    return {
      text: `$(heart-filled) ${state.name} ✝`,
      tooltip: `${state.name} has passed away. Start a new game.`,
    };
  }

  const emoji = statusEmoji(state);
  const stageLabel = state.stage.charAt(0).toUpperCase() + state.stage.slice(1);
  // The animal stays a surprise until the egg hatches.
  const spriteLabel = state.stage === "egg" ? ""
    : getCustomCharacterBySpriteType(state.spriteType)?.characterLabel
    ?? (state.spriteType && state.spriteType !== "classic"
      ? state.spriteType.charAt(0).toUpperCase() + state.spriteType.slice(1)
      : "");
  const callLine = attentionCallLine(state);
  const cat = state.stage !== "egg" ? state.companion : null;
  const catLabel = cat ? cat.spriteType.charAt(0).toUpperCase() + cat.spriteType.slice(1) : "";
  const catNeeds = cat ? (cat.hunger < 25 ? "hungry" : cat.happiness < 25 ? "sad" : "") : "";
  const text = `${callLine ? "⚠ " : ""}${emoji} ${state.name} (${stageLabel})${cat ? " 🐱" : ""}${catNeeds ? "!" : ""}`;
  const tooltip = [
    callLine,
    `Hunger: ${Math.round(state.hunger)}`,
    `Happiness: ${Math.round(state.happiness)}`,
    `Health: ${state.health}`,
    `Energy: ${state.energy}`,
    `Weight: ${state.weight}`,
    `Stage: ${stageLabel}`,
    spriteLabel ? `Sprite: ${spriteLabel}` : "",
    state.sick ? "⚠ Sick!" : "",
    cat ? `🐱 ${catLabel}: hunger ${Math.round(cat.hunger)}, happiness ${Math.round(cat.happiness)}` : "",
    catNeeds ? `⚠ ${catLabel} is ${catNeeds}!` : "",
  ]
    .filter(Boolean)
    .join(" | ");
  return { text, tooltip };
}
