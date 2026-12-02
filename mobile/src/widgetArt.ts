/**
 * widgetArt.ts: draws the widget's pictures in the page. The poses use the
 * same sprite renderer as the pet stage (sprites.js `renderSpriteGrid`), so
 * the widget pet looks exactly like the app's. Browser only (needs a canvas).
 */

import type { PetState } from "./gameEngine.js";
import { POSE_COUNT, widgetPoseKey, type WidgetArt } from "./widget.js";

/** The sprite globals sprites.js and spriteConstants.js put on window. */
interface SpriteGlobals {
  renderSpriteGrid?: (...args: unknown[]) => void;
  spriteWalk?: { supports(type: string): boolean; frame(type: string, phase: number, running: boolean, moving: boolean): unknown };
  SPRITE_STAGE_SCALES?: unknown;
  spriteWeightWidthMult?: (w: number) => number;
  spriteGetPalette?: (type: string, stage: string) => unknown;
  spriteHeightRatio?: (type: string) => number;
  spriteQuadBellySag?: (w: number) => number;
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

/** The six POSE pictures of the pet on a transparent background, or [] if it can't be drawn. */
export function drawPoses(pet: PetState): string[] {
  const g = window as unknown as SpriteGlobals;
  if (typeof g.renderSpriteGrid !== "function" || !g.spriteGetPalette || !g.spriteWeightWidthMult
    || !g.spriteHeightRatio || !g.spriteQuadBellySag) { return []; }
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
    if (right < left || bottom < top) { return []; }
    const w = right - left + 1;
    const h = bottom - top + 1;
    // Whole-number scaling keeps the pixel art crisp; shrink only if it's too big.
    const scale = Math.max(w, h) > POSE_MAX_PX ? POSE_MAX_PX / Math.max(w, h) : Math.max(1, Math.floor(POSE_MAX_PX / Math.max(w, h)));
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(w * scale));
    out.height = Math.max(1, Math.round(h * scale));
    const octx = out.getContext("2d")!;
    octx.imageSmoothingEnabled = false;
    return canvases.map((c) => {
      octx.clearRect(0, 0, out.width, out.height);
      octx.drawImage(c, left, top, w, h, 0, 0, out.width, out.height);
      return out.toDataURL("image/png");
    });
  } catch { return []; }
}

/** Draws the widget art, reusing the last poses while the pet looks the same. */
export class WidgetArtist {
  private poseKey = "";
  private poses: string[] = [];
  private picture = "";

  art(pet: PetState | null, petSize: string): WidgetArt {
    // The canvas may not show the new state yet; the picture refreshes on the next save.
    this.picture = stagePicture() || this.picture;
    if (pet === null) { return { sprite: this.picture, poses: [] }; }
    const key = widgetPoseKey(pet, petSize);
    if (key !== this.poseKey || this.poses.length !== POSE_COUNT) {
      this.poses = drawPoses(pet);
      this.poseKey = key;
    }
    return { sprite: this.picture, poses: this.poses };
  }
}
