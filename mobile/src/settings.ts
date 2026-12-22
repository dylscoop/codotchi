/**
 * settings.ts: the phone app's settings. They mirror the IDE settings
 * (`codotchi.*` in vscode/package.json): same names, values and defaults.
 * Settings UI is host-owned (see the shared-base skill); what the settings
 * *do* comes from core (buildGameConfig, bossAccessFor, custom characters).
 */

import {
  type GameConfig,
  type BossAccess,
  buildGameConfig,
  bossAccessFor,
  isDevModeActive,
} from "./gameEngine.js";
import { getCustomCharacterByPasscode } from "./customCharacters.js";
import { stageHeightPx } from "./stageHeight.js";
import type { WidgetOptions } from "./widget.js";

export interface MobileSettings {
  // Display (applied by reloading the page: sidebar.js reads them at load)
  fontSize: "small" | "normal" | "large";
  petSize: "small" | "medium" | "large";
  stageHeight: "compact" | "normal" | "tall" | "extraTall";
  background: "plain" | "ordered" | "spring" | "summer" | "autumn" | "winter";
  backgroundStyle: "scenic" | "legacy";
  backgroundOpacity: "subtle" | "medium" | "vivid";
  backgroundAnimations: boolean;
  southernHemisphere: boolean;
  reducedMotion: boolean;
  // Gameplay
  enableAttentionCalls: boolean;
  attentionCallRate: "fast" | "medium" | "slow";
  enableLevels: boolean;
  characterPasscode: string;
  afterlifeName: string;
  // Touch layout (phone only; touchUi.js reads them from the localStorage copy)
  /** The IDE's button grid and stat bars instead of the phone menu and gestures. */
  classicButtons: boolean;
  /** Stat bars and the info line under the pet (the phone's Stats toggle). */
  showStats: boolean;
  /** The event log under the stage (the phone's Quick settings toggle); off keeps it in the phone's Log app. */
  showLog: boolean;
  haptics: boolean;
  sounds: boolean;
  // Notifications (phone only)
  notifyLowStats: boolean;
  notifyCheckIn: boolean;
  // IDE link (phone only)
  autoSync: boolean;
  // Widget (phone only; applied by pushing a new widget snapshot)
  widgetBackground: "scene" | "dark" | "none";
  widgetPetSize: "small" | "medium" | "large";
  widgetWalk: boolean;
  widgetSpeed: "slow" | "normal" | "fast";
  // Developer (only active with devModeEnabled and the right passcode)
  devModeEnabled: boolean;
  developerPasscode: string;
  devModeAgingMultiplier: number;
  devModeHealthFloor: number;
  devModeSocial: boolean;
  devModeBossBattle: boolean;
  devModeBossBattleAlways: boolean;
}

/** Preferences key (the truth) and the localStorage copy boot.ts reads synchronously. */
export const SETTINGS_KEY = "codotchi.settings";
export const SETTINGS_MIRROR_KEY = "codotchi.settings.mirror";

/** The IDE defaults. */
export const DEFAULT_SETTINGS: MobileSettings = {
  fontSize: "normal",
  petSize: "medium",
  stageHeight: "normal",
  background: "ordered",
  backgroundStyle: "scenic",
  backgroundOpacity: "medium",
  backgroundAnimations: true,
  southernHemisphere: false,
  reducedMotion: false,
  enableAttentionCalls: true,
  attentionCallRate: "fast",
  enableLevels: true,
  characterPasscode: "",
  afterlifeName: "Afterlife",
  classicButtons: false,
  showStats: false,
  showLog: false,
  haptics: true,
  sounds: true,
  notifyLowStats: true,
  notifyCheckIn: true,
  autoSync: true,
  widgetBackground: "scene",
  widgetPetSize: "medium",
  widgetWalk: true,
  widgetSpeed: "normal",
  devModeEnabled: false,
  developerPasscode: "",
  devModeAgingMultiplier: 10,
  devModeHealthFloor: 1,
  devModeSocial: false,
  devModeBossBattle: false,
  devModeBossBattleAlways: false,
};

/** Allowed values for each choice setting (the IDE enums), in display order. */
export const SETTING_CHOICES: { [K in keyof MobileSettings]?: readonly string[] } = {
  fontSize: ["small", "normal", "large"],
  petSize: ["small", "medium", "large"],
  stageHeight: ["compact", "normal", "tall", "extraTall"],
  background: ["plain", "ordered", "spring", "summer", "autumn", "winter"],
  backgroundStyle: ["scenic", "legacy"],
  backgroundOpacity: ["subtle", "medium", "vivid"],
  attentionCallRate: ["fast", "medium", "slow"],
  widgetBackground: ["scene", "dark", "none"],
  widgetPetSize: ["small", "medium", "large"],
  widgetSpeed: ["slow", "normal", "fast"],
};

/** Settings that sidebar.js only reads at page load: changing one reloads the page. */
export const DISPLAY_KEYS: readonly (keyof MobileSettings)[] = [
  "fontSize", "petSize", "stageHeight", "background", "backgroundStyle",
  "backgroundOpacity", "backgroundAnimations", "southernHemisphere", "reducedMotion",
];

/** Read stored settings, falling back to the default for anything missing or invalid. */
export function parseSettings(raw: unknown): MobileSettings {
  const src = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof MobileSettings)[]) {
    const value = src[key];
    const def = DEFAULT_SETTINGS[key];
    const choices = SETTING_CHOICES[key];
    if (choices) {
      if (typeof value === "string" && choices.includes(value)) { out[key] = value; }
    } else if (typeof value === typeof def && (typeof def !== "number" || Number.isFinite(value))) {
      out[key] = value;
    }
  }
  return out as unknown as MobileSettings;
}

/** True only with Developer mode on and the right passcode, as in the IDEs. */
export function devModeOn(s: MobileSettings): boolean {
  return isDevModeActive(s.devModeEnabled, s.developerPasscode);
}

/** The engine config for these settings (the same builder VS Code uses). */
export function gameConfigFor(s: MobileSettings): GameConfig {
  const dev = devModeOn(s);
  return buildGameConfig({
    attentionCalls: s.enableAttentionCalls,
    attentionCallRate: s.attentionCallRate,
    devMode: dev,
    devModeAgingMultiplier: s.devModeAgingMultiplier,
    devModeHealthFloor: s.devModeHealthFloor,
    socialEnabled: dev && s.devModeSocial,
  });
}

export function bossAccessForSettings(s: MobileSettings): BossAccess {
  return bossAccessFor(devModeOn(s), s.devModeBossBattle, s.devModeBossBattleAlways);
}

/** The custom character the passcode unlocks, if any. */
export function unlockedCharacterFor(s: MobileSettings): { spriteType: string | null; defaultName: string } {
  const cc = getCustomCharacterByPasscode(s.characterPasscode);
  return { spriteType: cc?.spriteType ?? null, defaultName: cc?.defaultName ?? "Codotchi" };
}

/** The widget's options for these settings (widget.ts buildWidgetSnapshot). */
export function widgetOptionsFor(s: MobileSettings): WidgetOptions {
  return {
    background: s.widgetBackground,
    petSize: s.widgetPetSize,
    walk: s.widgetWalk,
    speed: s.widgetSpeed,
    reducedMotion: s.reducedMotion,
  };
}

/** The <body> data attributes and canvas height sidebar.js reads at load. */
export function displayAttributes(s: MobileSettings): { bodyClass: string; data: Record<string, string>; stageHeightPx: number } {
  return {
    bodyClass: `font-${s.fontSize}`,
    data: {
      reducedMotion: String(s.reducedMotion),
      petSize: s.petSize,
      background: s.background,
      backgroundStyle: s.backgroundStyle,
      backgroundOpacity: s.backgroundOpacity,
      backgroundAnimations: String(s.backgroundAnimations),
      southernHemisphere: String(s.southernHemisphere),
    },
    stageHeightPx: stageHeightPx(s.stageHeight),
  };
}
