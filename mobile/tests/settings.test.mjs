// Settings model, the settings' effect on MobileHost, and the widget snapshot.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MobileHost, DEFAULT_SETTINGS, parseSettings, devModeOn, gameConfigFor, displayAttributes,
  bossAccessForSettings, buildWidgetSnapshot, widgetActionFromUrl, widgetStatus,
  widgetTimeline, WIDGET_STEP_MS,
} from "../build/mobileHost.mjs";

describe("parseSettings", () => {
  it("fills defaults and drops invalid values", () => {
    assert.deepEqual(parseSettings(null), DEFAULT_SETTINGS);
    const s = parseSettings({ petSize: "huge", fontSize: "large", reducedMotion: "yes", devModeAgingMultiplier: Infinity, afterlifeName: "Heaven" });
    assert.equal(s.petSize, "medium");
    assert.equal(s.fontSize, "large");
    assert.equal(s.reducedMotion, false);
    assert.equal(s.devModeAgingMultiplier, 10);
    assert.equal(s.afterlifeName, "Heaven");
  });
});

describe("developer mode", () => {
  it("needs both the toggle and the passcode, as in the IDEs", () => {
    assert.equal(devModeOn({ ...DEFAULT_SETTINGS, devModeEnabled: true }), false);
    assert.equal(devModeOn({ ...DEFAULT_SETTINGS, developerPasscode: "1234" }), false);
    const dev = { ...DEFAULT_SETTINGS, devModeEnabled: true, developerPasscode: "1234", devModeSocial: true, devModeBossBattle: true };
    assert.equal(devModeOn(dev), true);
    assert.equal(gameConfigFor(dev).devMode, true);
    assert.equal(gameConfigFor(dev).socialEnabled, true);
    assert.notEqual(bossAccessForSettings(dev), "off");
    assert.equal(bossAccessForSettings(DEFAULT_SETTINGS), "off");
  });

  it("previews stay off without developer mode", () => {
    const c = gameConfigFor({ ...DEFAULT_SETTINGS, devModeSocial: true });
    assert.equal(c.devMode, false);
    assert.equal(c.socialEnabled, false);
  });

  it("reaches the webview through MobileHost", async () => {
    const map = new Map();
    const store = { get: async (k) => map.get(k) ?? null, set: async (k, v) => { map.set(k, v); } };
    let settings = DEFAULT_SETTINGS;
    const posted = [];
    const host = new MobileHost({ store, post: (m) => posted.push(m), now: () => 1_000, settings: () => settings });
    await host.start();
    await host.handleMessage({ command: "new_game", name: "Pip" });
    assert.equal(posted.at(-1).devMode, false);
    settings = { ...DEFAULT_SETTINGS, devModeEnabled: true, developerPasscode: "1234", enableLevels: true, afterlifeName: "Heaven" };
    await host.refresh();
    assert.equal(posted.at(-1).devMode, true);
    assert.equal(posted.at(-1).levelsEnabled, true);
    assert.equal(posted.at(-1).afterlife.name, "Heaven");
  });

  it("the character passcode unlocks a custom character for the next hatch", async () => {
    const store = { get: async () => null, set: async () => {} };
    const posted = [];
    const host = new MobileHost({ store, post: (m) => posted.push(m), now: () => 0, settings: () => ({ ...DEFAULT_SETTINGS, characterPasscode: "teawtim" }) });
    await host.start();
    assert.equal(posted.at(-1).unlockedCharacter, "tim");
    assert.equal(posted.at(-1).defaultPetName, "Timagotchi");
  });
});

describe("displayAttributes", () => {
  it("maps display settings onto what sidebar.js reads", () => {
    const a = displayAttributes({ ...DEFAULT_SETTINGS, fontSize: "large", stageHeight: "tall", petSize: "large", reducedMotion: true });
    assert.equal(a.bodyClass, "font-large");
    assert.equal(a.stageHeightPx, 210);
    assert.equal(a.data.petSize, "large");
    assert.equal(a.data.reducedMotion, "true");
  });
});

describe("widget", () => {
  const pet = { name: "Pip", alive: true, paused: false, sick: false, sleeping: false, poops: 0, hunger: 80.4, happiness: 70, energy: 60, health: 100, mood: "happy" };

  it("snapshots the stats, rounded, with a status line", () => {
    const s = buildWidgetSnapshot(pet, 42, "data:image/png;base64,AAAA");
    assert.equal(s.v, 1);
    assert.equal(s.hasPet, true);
    assert.equal(s.hunger, 80);
    assert.equal(s.status, "Happy");
    assert.equal(s.savedAt, 42);
    assert.equal(buildWidgetSnapshot(null, 0, "").hasPet, false);
  });

  it("puts the most urgent need first", () => {
    assert.equal(widgetStatus({ ...pet, sick: true, poops: 2 }), "Sick: needs medicine");
    assert.equal(widgetStatus({ ...pet, poops: 1, hunger: 5 }), "Needs cleaning");
    assert.equal(widgetStatus({ ...pet, hunger: 5 }), "Hungry");
    assert.equal(widgetStatus({ ...pet, alive: false }), "Has passed on");
  });

  it("projects the closed-app stats every 30 minutes for a day", async () => {
    const map = new Map();
    const host = new MobileHost({ store: { get: async (k) => map.get(k) ?? null, set: async (k, v) => { map.set(k, v); } }, post: () => {}, now: () => 0 });
    await host.start();
    await host.handleMessage({ command: "new_game", name: "Pip" });
    const real = { ...host.pet, hunger: 90, happiness: 90, energy: 90, sleeping: false, breakNapTicksRemaining: 0 };
    const s = buildWidgetSnapshot(real, 1_000, "");
    assert.equal(s.timeline.length, 48);
    assert.equal(s.timeline[0].at, 1_000 + WIDGET_STEP_MS);
    assert.equal(s.timeline.at(-1).at, 1_000 + 24 * 3_600_000);
    assert.ok(s.timeline[0].hunger < 90, "it drops while closed");
    assert.ok(s.timeline.every((p, i) => i === 0 || p.hunger <= s.timeline[i - 1].hunger));
    assert.ok(s.timeline.at(-1).hunger >= 20, "never below the idle floor");
    assert.deepEqual(widgetTimeline({ ...real, alive: false }, 0), []);
    assert.deepEqual(widgetTimeline({ ...real, paused: true }, 0), []);
  });

  it("turns widget button URLs into router commands", () => {
    assert.deepEqual(widgetActionFromUrl("io.github.dylscoop.codotchi://widget/feed"), { command: "feed", feedType: "meal" });
    assert.deepEqual(widgetActionFromUrl("io.github.dylscoop.codotchi://widget/clean"), { command: "clean" });
    assert.equal(widgetActionFromUrl("io.github.dylscoop.codotchi://widget/new_game"), null);
    assert.equal(widgetActionFromUrl("https://example.com/widget/feed/x"), null);
    assert.equal(widgetActionFromUrl(undefined), null);
  });
});
