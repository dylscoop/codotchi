/**
 * boot.ts: runs before sidebar.js and applies the saved display settings to
 * <body> and the canvases, because sidebar.js reads them once at load.
 * It reads the synchronous localStorage copy that main.ts keeps in step with
 * the Preferences store.
 */

import { parseSettings, displayAttributes, SETTINGS_MIRROR_KEY } from "./settings.js";

let raw: string | null = null;
try { raw = window.localStorage.getItem(SETTINGS_MIRROR_KEY); } catch { /* storage blocked: use defaults */ }
if (raw !== null) {
  let parsed: unknown = null;
  try { parsed = JSON.parse(raw); } catch { /* ignore */ }
  const attrs = displayAttributes(parseSettings(parsed));
  document.body.className = document.body.className.replace(/\bfont-(small|normal|large)\b/, attrs.bodyClass);
  Object.assign(document.body.dataset, attrs.data);
  for (const id of ["sprite-canvas", "mg-canvas"]) {
    const canvas = document.getElementById(id);
    if (canvas instanceof HTMLCanvasElement) { canvas.height = attrs.stageHeightPx; }
  }
}
