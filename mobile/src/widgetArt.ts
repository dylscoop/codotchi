/**
 * widgetArt.ts: draws the widget's pictures in the page. The poses use the
 * same sprite renderer as the pet stage (sprites.js `renderSpriteGrid`) and
 * the scenery the same background painter (backgroundArt.js), so the widget
 * looks exactly like the app. Browser only (needs a canvas).
 */

import type { PetState } from "./gameEngine.js";
import type { MobileSettings } from "./settings.js";
import { POSE_COUNT, SCENE_TIMES, widgetPoseKey, type WidgetArt } from "./widget.js";

/** The sprite globals sprites.js and spriteConstants.js put on window. */
interface SpriteGlobals {
  renderSpriteGrid?: (...args: unknown[]) => void;
  spriteWalk?: { supports(type: string): boolean; frame(type: string, phase: number, running: boolean, moving: boolean): unknown };
  SPRITE_STAGE_SCALES?: unknown;
  spriteWeightWidthMult?: (w: number) => number;
  spriteGetPalette?: (type: string, stage: string) => unknown;
  spriteHeightRatio?: (type: string) => number;
  spriteQuadBellySag?: (w: number) => number;
  backgroundArt?: {
    drawBackground(ctx: CanvasRenderingContext2D, w: number, h: number, mode: string, date: Date, opts: object): void;
    drawLegacyBackground(ctx: CanvasRenderingContext2D, w: number, h: number, mode: string, date: Date, backdrop: string): void;
    setSouthernHemisphere?(on: boolean): void;
  };
}

/**
 * The app's pet stage, in canvas pixels: the widget shows this whole stage at
 * the same shape, with the pet the same size in it. Falls back to the app's
 * normal stage when the canvas isn't there yet.
 */
export const FALLBACK_STAGE = { w: 360, h: 150 };
/** The widest scenery picture sent (narrower stages are drawn at their own size). */
export const SCENE_MAX_W = 420;
/** The app stands the pet this many canvas pixels above the stage's bottom (sidebar.js floorY). */
export const STAGE_FLOOR_PX = 12;

export function stageSize(): { w: number; h: number } {
  const canvas = document.getElementById("sprite-canvas");
  if (canvas instanceof HTMLCanvasElement && canvas.width > 0 && canvas.height > 0) {
    return { w: canvas.width, h: canvas.height };
  }
  return FALLBACK_STAGE;
}

/** The scenery settings the widget follows: the app's Background options. */
type SceneSettings = Pick<MobileSettings, "background" | "backgroundStyle" | "backgroundOpacity" | "widgetBackground"> &
  Partial<Pick<MobileSettings, "southernHemisphere">>;

/** Southern seasons: the setting, or always for a kangaroo (as sidebar.js). */
function southernFor(pet: PetState | null, s: SceneSettings): boolean {
  return !!s.southernHemisphere || pet?.spriteType === "kangaroo";
}

/** The pet palette's backdrop colour (the stage fill under the scenery). */
function backdropFor(g: SpriteGlobals, pet: PetState | null): string {
  if (!pet || !g.spriteGetPalette) { return "#1a1a1a"; }
  const palette = g.spriteGetPalette(pet.spriteType, pet.stage) as { background?: unknown } | null;
  return typeof palette?.background === "string" ? palette.background : "#1a1a1a";
}

/**
 * The scenery for each part of the day (SCENE_TIMES), today, as the app draws
 * it: still (no weather or critters), with the cat tree for a cat. [] if it
 * can't be drawn.
 */
export function drawScenes(pet: PetState | null, s: SceneSettings, today: Date, stage = stageSize()): string[] {
  const g = window as unknown as SpriteGlobals;
  const art = g.backgroundArt;
  if (!art) { return []; }
  try {
    const backdrop = backdropFor(g, pet);
    const catTree = !!pet && pet.spriteType === "cat" && pet.stage !== "egg" && s.backgroundStyle !== "legacy";
    // The stage's shape; a wide stage is drawn smaller (the art scales with its height).
    const SCENE_W = Math.min(stage.w, SCENE_MAX_W);
    const SCENE_H = Math.max(1, Math.round(stage.h * (SCENE_W / stage.w)));
    const c = document.createElement("canvas");
    c.width = SCENE_W;
    c.height = SCENE_H;
    const ctx = c.getContext("2d");
    if (!ctx) { return []; }
    ctx.imageSmoothingEnabled = false;
    art.setSouthernHemisphere?.(southernFor(pet, s));
    return SCENE_TIMES.map(({ at }) => {
      const date = new Date(today);
      date.setHours(Math.floor(at), Math.round((at % 1) * 60), 0, 0);
      ctx.clearRect(0, 0, SCENE_W, SCENE_H);
      ctx.fillStyle = backdrop;
      ctx.fillRect(0, 0, SCENE_W, SCENE_H);
      if (s.backgroundStyle === "legacy") {
        art.drawLegacyBackground(ctx, SCENE_W, SCENE_H, s.background, date, backdrop);
      } else {
        art.drawBackground(ctx, SCENE_W, SCENE_H, s.background, date,
          { opacity: s.backgroundOpacity, backdrop, animate: false, catTree });
      }
      return c.toDataURL("image/png");
    });
  } catch { return []; }
}

/** Redraw the scenery when any of these change (the date: the season and the sun). */
export function sceneKey(pet: PetState | null, s: SceneSettings, today: Date, stage = stageSize()): string {
  if (s.widgetBackground !== "scene") { return "none"; }
  const look = pet ? [pet.spriteType, pet.stage === "egg" ? "egg" : pet.stage] : ["", ""];
  return [s.background, s.backgroundStyle, s.backgroundOpacity, southernFor(pet, s), ...look, today.toDateString(), stage.w, stage.h].join("|");
}

/** The longest side of a pose, in pixels. Keeps the six poses well under Android's widget update limit. */
export const POSE_MAX_PX = 128;
/** The scratch canvas: big enough for any species at any pet size. */
const SCRATCH_PX = 640;
const DRAW_AT = 160;

/** The pet stage picture, scaled down. "" when the stage isn't showing. */
export function stagePicture(): string {
  const canvas = document.getElementById("sprite-canvas");
  if (!(canvas instanceof HTMLCanvasElement) || canvas.width === 0 || canvas.offsetParent === null) { return ""; }
  try {
    const width = Math.min(240, canvas.width);
    const small = document.createElement("canvas");
    small.width = width;
    small.height = Math.round(canvas.height * (width / canvas.width));
    const ctx = small.getContext("2d");
    if (!ctx) { return ""; }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(canvas, 0, 0, small.width, small.height);
    return small.toDataURL("image/png");
  } catch { return ""; }
}

/** The leg frames for walking (two steps) and standing, per the renderer's two walk styles. */
function legFrames(g: SpriteGlobals, type: string): { a: unknown; b: unknown; stand: unknown } {
  if (type === "dragon") { return { a: -1, b: -1, stand: -1 }; } // flies, as on the stage
  if (g.spriteWalk?.supports(type)) {
    return { a: g.spriteWalk.frame(type, 0, false, true), b: g.spriteWalk.frame(type, 0.5, false, true), stand: -1 };
  }
  return { a: 0, b: 1, stand: 0 };
}

/**
 * The six POSE pictures of the pet on a transparent background, each with the
 * app's gap under its feet (STAGE_FLOOR_PX), and their height in stage canvas
 * pixels (the sprite renderer draws at the stage's own scale). Empty if the
 * pet can't be drawn.
 */
export function drawPoses(pet: PetState): { poses: string[]; height: number } {
  const none = { poses: [], height: 0 };
  const g = window as unknown as SpriteGlobals;
  if (typeof g.renderSpriteGrid !== "function" || !g.spriteGetPalette || !g.spriteWeightWidthMult
    || !g.spriteHeightRatio || !g.spriteQuadBellySag) { return none; }
  try {
    const legs = legFrames(g, pet.spriteType);
    const draw: Array<[boolean, unknown]> = [
      [false, legs.a], [false, legs.b], [true, legs.a], [true, legs.b], [false, legs.stand], [true, legs.stand],
    ];
    const state = { ...pet, displayMood: null, resting: false };
    const canvases = draw.map(([facingLeft, legFrame]) => {
      const c = document.createElement("canvas");
      c.width = SCRATCH_PX;
      c.height = SCRATCH_PX;
      const ctx = c.getContext("2d");
      if (!ctx) { throw new Error("no 2d context"); }
      g.renderSpriteGrid!(ctx, state, DRAW_AT, DRAW_AT, facingLeft, legFrame, 0,
        g.SPRITE_STAGE_SCALES, g.spriteWeightWidthMult, g.spriteGetPalette, g.spriteHeightRatio, g.spriteQuadBellySag);
      return c;
    });

    // One box around every pose, so they're all the same size and the feet line up.
    let left = SCRATCH_PX, right = -1, top = SCRATCH_PX, bottom = -1;
    for (const c of canvases) {
      const data = c.getContext("2d")!.getImageData(0, 0, SCRATCH_PX, SCRATCH_PX).data;
      for (let y = 0; y < SCRATCH_PX; y++) {
        for (let x = 0; x < SCRATCH_PX; x++) {
          if (data[(y * SCRATCH_PX + x) * 4 + 3] > 0) {
            if (x < left) { left = x; }
            if (x > right) { right = x; }
            if (y < top) { top = y; }
            if (y > bottom) { bottom = y; }
          }
        }
      }
    }
    if (right < left || bottom < top) { return none; }
    const w = right - left + 1;
    const h = bottom - top + 1;
    const fullH = h + STAGE_FLOOR_PX; // the pet, then the floor gap under its feet
    // Whole-number scaling keeps the pixel art crisp; shrink only if it's too big.
    const big = Math.max(w, fullH);
    const scale = big > POSE_MAX_PX ? POSE_MAX_PX / big : Math.max(1, Math.floor(POSE_MAX_PX / big));
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(w * scale));
    out.height = Math.max(1, Math.round(fullH * scale));
    const octx = out.getContext("2d")!;
    octx.imageSmoothingEnabled = false;
    const poses = canvases.map((c) => {
      octx.clearRect(0, 0, out.width, out.height);
      octx.drawImage(c, left, top, w, h, 0, 0, out.width, Math.round(h * scale));
      return out.toDataURL("image/png");
    });
    return { poses, height: fullH };
  } catch { return none; }
}

/** Draws the widget art, reusing the last poses and scenery while they'd look the same. */
export class WidgetArtist {
  private poseKey = "";
  private poses: string[] = [];
  private picture = "";
  private sceneKey = "";
  private scenes: string[] = [];
  private poseHeight = 0;

  art(pet: PetState | null, s: SceneSettings & Pick<MobileSettings, "petSize">, now = new Date()): WidgetArt {
    // The canvas may not show the new state yet; the picture refreshes on the next save.
    this.picture = stagePicture() || this.picture;
    const stage = stageSize();
    const stageAspect = stage.w / stage.h;
    const sk = sceneKey(pet, s, now, stage);
    if (sk !== this.sceneKey || (sk !== "none" && this.scenes.length !== SCENE_TIMES.length)) {
      this.scenes = sk === "none" ? [] : drawScenes(pet, s, now, stage);
      this.sceneKey = sk;
    }
    if (pet === null) { return { sprite: this.picture, poses: [], scenes: this.scenes, stageAspect, petHeight: 0 }; }
    const key = widgetPoseKey(pet, s.petSize);
    if (key !== this.poseKey || this.poses.length !== POSE_COUNT) {
      const drawn = drawPoses(pet);
      this.poses = drawn.poses;
      this.poseHeight = drawn.height;
      this.poseKey = key;
    }
    const petHeight = this.poseHeight > 0 ? this.poseHeight / stage.h : 0;
    return { sprite: this.picture, poses: this.poses, scenes: this.scenes, stageAspect, petHeight };
  }
}
