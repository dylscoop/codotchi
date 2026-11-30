/**
 * widget.ts: the home-screen widget's data. The widget can't run the engine,
 * so after every save the app hands it a snapshot: stats, a status line and a
 * picture of the pet stage. The native side (Android: CodotchiWidgetProvider)
 * only draws it. Widget buttons open the app with an action URL, which the app
 * runs through the shared router like a button press.
 */

import type { PetState } from "./gameEngine.js";
import type { CommandMessage } from "./commandRouter.js";

export interface WidgetSnapshot {
  /** Bump when the shape changes; the native side ignores unknown versions. */
  v: 1;
  hasPet: boolean;
  name: string;
  /** One short line: what the pet needs most, or how it feels. */
  status: string;
  hunger: number;
  happiness: number;
  energy: number;
  health: number;
  alive: boolean;
  savedAt: number;
  /** A PNG data URL of the pet stage, or "" if none was available. */
  sprite: string;
}

const capitalise = (v: string): string => v.charAt(0).toUpperCase() + v.slice(1);

/** The most useful single line for a glance. */
export function widgetStatus(pet: PetState): string {
  if (!pet.alive) { return "Has passed on"; }
  if (pet.paused) { return "Paused"; }
  if (pet.sick) { return "Sick: needs medicine"; }
  if (pet.sleeping) { return "Sleeping"; }
  if (pet.poops > 0) { return "Needs cleaning"; }
  if (pet.hunger < 25) { return "Hungry"; }
  if (pet.happiness < 25) { return "Bored: wants to play"; }
  if (pet.energy < 20) { return "Tired"; }
  return capitalise(pet.mood || "Happy");
}

export function buildWidgetSnapshot(pet: PetState | null, savedAt: number, sprite: string): WidgetSnapshot {
  if (pet === null) {
    return { v: 1, hasPet: false, name: "Codotchi", status: "Tap to hatch your pet", hunger: 0, happiness: 0, energy: 0, health: 0, alive: false, savedAt, sprite: "" };
  }
  const pct = (n: number): number => Math.max(0, Math.min(100, Math.round(n)));
  return {
    v: 1,
    hasPet: true,
    name: pet.name,
    status: widgetStatus(pet),
    hunger: pct(pet.hunger),
    happiness: pct(pet.happiness),
    energy: pct(pet.energy),
    health: pct(pet.health),
    alive: pet.alive,
    savedAt,
    sprite,
  };
}

/** Widget button actions → the webview command they stand for. */
export const WIDGET_ACTIONS: Readonly<Record<string, CommandMessage>> = {
  feed: { command: "feed", feedType: "meal" },
  pat: { command: "pat" },
  clean: { command: "clean" },
};

/** The command for a widget action URL like `io.github.dylscoop.codotchi://widget/feed`. */
export function widgetActionFromUrl(url: string | undefined | null): CommandMessage | null {
  const match = /^[a-z0-9.+-]+:\/\/widget\/([a-z]+)\/?$/i.exec(url ?? "");
  return match ? WIDGET_ACTIONS[match[1].toLowerCase()] ?? null : null;
}
