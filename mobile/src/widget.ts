/**
 * widget.ts: the home-screen widget's data. The widget shows the pet walking
 * left and right over the same scenery as the app's pet stage. It can't run
 * the engine or draw sprites, so after a save the app hands it a snapshot: a
 * few small pictures of the pet (poses), the scenery for each part of the day,
 * and a looping walk that says which pose to show where. The native side
 * (Android: CodotchiWidgetProvider) plays the loop in a ViewFlipper and picks
 * the scenery for the hour. A tap opens the app; there are no buttons.
 */

import type { PetState } from "./gameEngine.js";

/** The widget's own settings (Settings → Widget). */
export interface WidgetOptions {
  /** The app's scenery, a dark panel, or nothing (the pet on the wallpaper). */
  background: "scene" | "dark" | "none";
  petSize: "small" | "medium" | "large";
  /** Walk about, or stand still in the middle. */
  walk: boolean;
  speed: "slow" | "normal" | "fast";
  /** The app's Reduce motion: the pet stands still. */
  reducedMotion: boolean;
}

export const DEFAULT_WIDGET_OPTIONS: WidgetOptions = {
  background: "scene", petSize: "medium", walk: true, speed: "normal", reducedMotion: false,
};

export interface WidgetSnapshot {
  /** Bump when the shape changes; the native side ignores unknown versions. */
  v: 3;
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
  /** What's behind the pet. */
  background: WidgetOptions["background"];
  /** PNG data URLs of the scenery, one per part of the day. Empty unless the background is "scene". */
  scenes: string[];
  /** For each hour 0–23, the index into `scenes`. */
  sceneByHour: number[];
  /** The app's pet stage, width / height. The widget fits this whole stage, as in the app. */
  stageAspect: number;
  /** The pose pictures' height as a share of the stage height (0–1), so the pet is its app size. */
  petHeight: number;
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

/**
 * Steps to cross the widget, and frames to stand still at each end. Small
 * steps, so the pet glides across instead of jumping (12 steps of 300 ms read
 * as teleporting); the legs change every WIDGET_STEPS_PER_LEG steps.
 */
export const WIDGET_WALK_STEPS = 36;
export const WIDGET_PAUSE_FRAMES = 10;
export const WIDGET_STEPS_PER_LEG = 2;
/** A normal walk, and a slower one when the pet is sick or tired. */
export const WIDGET_FLIP_MS = 120;
export const WIDGET_SLOW_FLIP_MS = 220;
/** The Walking speed setting, as a multiplier on the flip time. */
export const WIDGET_SPEED_FACTOR: Record<WidgetOptions["speed"], number> = { slow: 1.6, normal: 1, fast: 0.65 };
/** The Pet size setting, relative to the pet's size in the app (medium = the same). */
export const WIDGET_PET_SCALE: Record<WidgetOptions["petSize"], number> = { small: 0.8, medium: 1, large: 1.25 };
/** A stage when the app couldn't measure one (the app's normal stage shape). */
export const DEFAULT_STAGE_ASPECT = 2.4;
export const DEFAULT_PET_HEIGHT = 0.45;

/**
 * The parts of the day the scenery is drawn for: `from` is the first hour, `at`
 * the hour it's drawn at. They follow the app's sky (backgroundArt.js): night
 * 22–7, sunrise 7–10, morning, afternoon, sunset 16–19, dusk 19–22.
 */
export const SCENE_TIMES: readonly { from: number; at: number }[] = [
  { from: 7, at: 8.5 },
  { from: 10, at: 11.5 },
  { from: 13, at: 14.5 },
  { from: 16, at: 17.5 },
  { from: 19, at: 20.5 },
  { from: 22, at: 23.5 },
];

/** For each hour 0–23, the SCENE_TIMES index that covers it (hours before 7 are night). */
export function sceneByHour(): number[] {
  return Array.from({ length: 24 }, (_, h) => {
    let index = SCENE_TIMES.length - 1;
    for (let i = 0; i < SCENE_TIMES.length; i++) { if (h >= SCENE_TIMES[i].from) { index = i; } }
    return index;
  });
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

/** Whether the pet walks about on the widget. A sleeping, paused or unhatched pet stays put. */
export function widgetRoams(pet: PetState, options: Partial<WidgetOptions> = {}): boolean {
  const o = { ...DEFAULT_WIDGET_OPTIONS, ...options };
  return pet.alive && !pet.paused && !pet.sleeping && pet.stage !== "egg" && o.walk && !o.reducedMotion;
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
  const leg = (i: number): boolean => Math.floor((i - 1) / WIDGET_STEPS_PER_LEG) % 2 === 0;
  for (let i = 1; i <= WIDGET_WALK_STEPS; i++) {
    frames.push({ pose: leg(i) ? POSE.walkRightA : POSE.walkRightB, x: x(i) });
  }
  for (let i = 0; i < WIDGET_PAUSE_FRAMES; i++) { frames.push({ pose: POSE.standRight, x: 1 }); }
  for (let i = WIDGET_WALK_STEPS - 1; i >= 0; i--) {
    frames.push({ pose: leg(i) ? POSE.walkLeftA : POSE.walkLeftB, x: x(i) });
  }
  for (let i = 0; i < WIDGET_PAUSE_FRAMES; i++) { frames.push({ pose: POSE.standLeft, x: 0 }); }
  return frames;
}

/** The pictures the app drew for the widget (widgetArt.ts). */
export interface WidgetArt {
  /** The pet stage picture (fallback). */
  sprite: string;
  /** POSE_COUNT pictures, or [] when the pet can't be drawn on its own. */
  poses: string[];
  /** One scenery picture per SCENE_TIMES entry, or [] when it can't be drawn. */
  scenes: string[];
  /** The app's stage, width / height (0 when unknown). */
  stageAspect: number;
  /** The poses' height (feet to ground included) as a share of the stage height (0 when unknown). */
  petHeight: number;
}

export function buildWidgetSnapshot(pet: PetState | null, savedAt: number, art: WidgetArt, options: Partial<WidgetOptions> = {}): WidgetSnapshot {
  const o = { ...DEFAULT_WIDGET_OPTIONS, ...options };
  const scenes = o.background === "scene" && art.scenes.length === SCENE_TIMES.length ? art.scenes : [];
  const look = {
    // No scenery to show (yet): fall back to the dark panel rather than nothing.
    background: o.background === "scene" && scenes.length === 0 ? "dark" as const : o.background,
    scenes,
    sceneByHour: scenes.length ? sceneByHour() : [],
    stageAspect: art.stageAspect > 0 ? Math.round(art.stageAspect * 1000) / 1000 : DEFAULT_STAGE_ASPECT,
    petHeight: Math.min(1, Math.round((art.petHeight > 0 ? art.petHeight : DEFAULT_PET_HEIGHT) * WIDGET_PET_SCALE[o.petSize] * 1000) / 1000),
  };
  if (pet === null) {
    return { v: 3, hasPet: false, name: "Codotchi", status: "Tap to hatch your pet", alive: false, savedAt, sprite: "", poses: [], frames: [], flipMs: WIDGET_FLIP_MS, ...look };
  }
  const poses = art.poses.length === POSE_COUNT && pet.alive && pet.stage !== "egg" ? art.poses : [];
  const slow = pet.sick || pet.energy < 20;
  return {
    v: 3,
    hasPet: true,
    name: pet.name,
    status: widgetStatus(pet),
    alive: pet.alive,
    savedAt,
    sprite: poses.length ? "" : art.sprite, // the fallback only, so a busy stage doesn't force a push
    poses,
    frames: poses.length ? widgetFrames(widgetRoams(pet, o)) : [],
    flipMs: Math.round((slow ? WIDGET_SLOW_FLIP_MS : WIDGET_FLIP_MS) * WIDGET_SPEED_FACTOR[o.speed]),
    ...look,
  };
}

/**
 * What the widget would draw, without the save time: the app only pushes a
 * snapshot to the widget when this changes, since a push re-sends every picture.
 */
export function widgetLookKey(snapshot: WidgetSnapshot): string {
  return JSON.stringify({ ...snapshot, savedAt: 0 });
}

/** The renderer inputs that change how the pet looks; poses are redrawn only when this changes. */
export function widgetPoseKey(pet: PetState, petSize: string): string {
  return [pet.spriteType, pet.stage, Math.round(pet.weight), pet.sick, pet.sleeping, pet.alive, pet.mood, petSize].join("|");
}
