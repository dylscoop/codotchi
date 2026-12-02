/**
 * widget.ts: the home-screen widget's data. The widget shows just the pet,
 * roaming left and right. It can't run the engine or draw sprites, so after a
 * save the app hands it a snapshot: a few small pictures of the pet (poses)
 * and a looping walk that says which pose to show where. The native side
 * (Android: CodotchiWidgetProvider) plays the loop in a ViewFlipper. A tap
 * opens the app; there are no buttons.
 */

import type { PetState } from "./gameEngine.js";

export interface WidgetSnapshot {
  /** Bump when the shape changes; the native side ignores unknown versions. */
  v: 2;
  hasPet: boolean;
  name: string;
  /** One short line: what the pet needs most, or how it feels (the widget's accessibility text). */
  status: string;
  alive: boolean;
  savedAt: number;
  /** A PNG data URL of the pet stage, sent only when there are no poses (an egg, a dead pet, no canvas). */
  sprite: string;
  /** PNG data URLs, indexed by POSE. All the same size, so the feet line up. Empty when not available. */
  poses: string[];
  /** The loop the widget plays, one frame per flip. */
  frames: WidgetFrame[];
  /** How long each frame shows. */
  flipMs: number;
}

/** One frame of the loop: which pose, and where (0 = left edge, 1 = right edge). */
export interface WidgetFrame {
  pose: number;
  x: number;
}

/** The order of `WidgetSnapshot.poses`. */
export const POSE = {
  walkRightA: 0,
  walkRightB: 1,
  walkLeftA: 2,
  walkLeftB: 3,
  standRight: 4,
  standLeft: 5,
} as const;
export const POSE_COUNT = 6;

/** Steps to cross the widget, and frames to stand still at each end. */
export const WIDGET_WALK_STEPS = 12;
export const WIDGET_PAUSE_FRAMES = 4;
/** A normal walk, and a slower one when the pet is sick or tired. */
export const WIDGET_FLIP_MS = 300;
export const WIDGET_SLOW_FLIP_MS = 550;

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

/** Whether the pet walks about on the widget. A sleeping, paused or unhatched pet stays put. */
export function widgetRoams(pet: PetState, reducedMotion = false): boolean {
  return pet.alive && !pet.paused && !pet.sleeping && pet.stage !== "egg" && !reducedMotion;
}

/**
 * The walk loop: right across the widget, a pause, back to the left, a pause.
 * It starts and ends at the left edge, so it repeats seamlessly. A pet that
 * doesn't roam stands in the middle.
 */
export function widgetFrames(roams: boolean): WidgetFrame[] {
  if (!roams) { return [{ pose: POSE.standRight, x: 0.5 }]; }
  const frames: WidgetFrame[] = [];
  const x = (i: number): number => Math.round((i / WIDGET_WALK_STEPS) * 1000) / 1000;
  for (let i = 1; i <= WIDGET_WALK_STEPS; i++) {
    frames.push({ pose: i % 2 ? POSE.walkRightA : POSE.walkRightB, x: x(i) });
  }
  for (let i = 0; i < WIDGET_PAUSE_FRAMES; i++) { frames.push({ pose: POSE.standRight, x: 1 }); }
  for (let i = WIDGET_WALK_STEPS - 1; i >= 0; i--) {
    frames.push({ pose: i % 2 ? POSE.walkLeftA : POSE.walkLeftB, x: x(i) });
  }
  for (let i = 0; i < WIDGET_PAUSE_FRAMES; i++) { frames.push({ pose: POSE.standLeft, x: 0 }); }
  return frames;
}

/** The pictures the app drew for the widget (main.ts widgetArt). */
export interface WidgetArt {
  /** The pet stage picture (fallback). */
  sprite: string;
  /** POSE_COUNT pictures, or [] when the pet can't be drawn on its own. */
  poses: string[];
}

export function buildWidgetSnapshot(pet: PetState | null, savedAt: number, art: WidgetArt, reducedMotion = false): WidgetSnapshot {
  if (pet === null) {
    return { v: 2, hasPet: false, name: "Codotchi", status: "Tap to hatch your pet", alive: false, savedAt, sprite: "", poses: [], frames: [], flipMs: WIDGET_FLIP_MS };
  }
  const poses = art.poses.length === POSE_COUNT && pet.alive && pet.stage !== "egg" ? art.poses : [];
  const slow = pet.sick || pet.energy < 20;
  return {
    v: 2,
    hasPet: true,
    name: pet.name,
    status: widgetStatus(pet),
    alive: pet.alive,
    savedAt,
    sprite: poses.length ? "" : art.sprite, // the fallback only, so a busy stage doesn't force a push
    poses,
    frames: poses.length ? widgetFrames(widgetRoams(pet, reducedMotion)) : [],
    flipMs: slow ? WIDGET_SLOW_FLIP_MS : WIDGET_FLIP_MS,
  };
}

/**
 * What the widget would draw, without the save time: the app only pushes a
 * snapshot to the widget when this changes, since a push re-sends every pose.
 */
export function widgetLookKey(snapshot: WidgetSnapshot): string {
  return JSON.stringify({ ...snapshot, savedAt: 0 });
}

/** The renderer inputs that change how the pet looks; poses are redrawn only when this changes. */
export function widgetPoseKey(pet: PetState, petSize: string): string {
  return [pet.spriteType, pet.stage, Math.round(pet.weight), pet.sick, pet.sleeping, pet.alive, pet.mood, petSize].join("|");
}
