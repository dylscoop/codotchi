// Settings model, the settings' effect on MobileHost, and the widget snapshot.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MobileHost, DEFAULT_SETTINGS, parseSettings, devModeOn, gameConfigFor, displayAttributes,
  bossAccessForSettings, buildWidgetSnapshot, widgetStatus, widgetRoams, widgetFrames,
  widgetLookKey, widgetPoseKey, POSE, POSE_COUNT, WIDGET_WALK_STEPS, WIDGET_PAUSE_FRAMES,
  WIDGET_FLIP_MS, WIDGET_SLOW_FLIP_MS,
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
  const pet = { name: "Pip", spriteType: "cat", stage: "adult", weight: 40, alive: true, paused: false, sick: false, sleeping: false, poops: 0, hunger: 80.4, happiness: 70, energy: 60, health: 100, mood: "happy" };
  const poses = Array.from({ length: POSE_COUNT }, (_, i) => `data:image/png;base64,P${i}`);
  const art = { sprite: "data:image/png;base64,STAGE", poses };

  it("snapshots just the pet: poses, a walk loop and a status line", () => {
    const s = buildWidgetSnapshot(pet, 42, art);
    assert.equal(s.v, 2);
    assert.equal(s.hasPet, true);
    assert.equal(s.status, "Happy");
    assert.equal(s.savedAt, 42);
    assert.deepEqual(s.poses, poses);
    assert.equal(s.sprite, "", "the stage picture is only a fallback");
    assert.equal(s.frames.length, 2 * WIDGET_WALK_STEPS + 2 * WIDGET_PAUSE_FRAMES);
    assert.equal(s.flipMs, WIDGET_FLIP_MS);
    assert.equal("hunger" in s, false, "no stats on the widget");
    assert.equal(buildWidgetSnapshot(null, 0, art).hasPet, false);
  });

  it("falls back to the stage picture for an egg, a dead pet or missing poses", () => {
    for (const s of [
      buildWidgetSnapshot({ ...pet, stage: "egg" }, 0, art),
      buildWidgetSnapshot({ ...pet, alive: false }, 0, art),
      buildWidgetSnapshot(pet, 0, { sprite: art.sprite, poses: [] }),
    ]) {
      assert.deepEqual(s.poses, []);
      assert.deepEqual(s.frames, []);
      assert.equal(s.sprite, art.sprite);
    }
  });

  it("walks right, pauses, walks back and pauses, ending where it starts", () => {
    const f = widgetFrames(true);
    assert.ok(f.every((fr) => fr.x >= 0 && fr.x <= 1 && fr.pose >= 0 && fr.pose < POSE_COUNT));
    const right = f.slice(0, WIDGET_WALK_STEPS);
    assert.ok(right.every((fr, i) => i === 0 || fr.x > right[i - 1].x), "moves right");
    assert.ok(right.every((fr) => fr.pose === POSE.walkRightA || fr.pose === POSE.walkRightB));
    assert.notEqual(right[0].pose, right[1].pose, "the legs alternate");
    assert.equal(right.at(-1).x, 1);
    const back = f.slice(WIDGET_WALK_STEPS + WIDGET_PAUSE_FRAMES, 2 * WIDGET_WALK_STEPS + WIDGET_PAUSE_FRAMES);
    assert.ok(back.every((fr) => fr.pose === POSE.walkLeftA || fr.pose === POSE.walkLeftB));
    assert.equal(back.at(-1).x, 0);
    assert.ok(f.slice(-WIDGET_PAUSE_FRAMES).every((fr) => fr.pose === POSE.standLeft && fr.x === 0));
    assert.deepEqual(widgetFrames(false), [{ pose: POSE.standRight, x: 0.5 }]);
  });

  it("stands still when asleep, paused, unhatched or with reduced motion", () => {
    assert.equal(widgetRoams(pet), true);
    assert.equal(widgetRoams({ ...pet, sleeping: true }), false);
    assert.equal(widgetRoams({ ...pet, paused: true }), false);
    assert.equal(widgetRoams({ ...pet, stage: "egg" }), false);
    assert.equal(widgetRoams(pet, true), false);
    assert.equal(buildWidgetSnapshot({ ...pet, sleeping: true }, 0, art).frames.length, 1);
    assert.equal(buildWidgetSnapshot(pet, 0, art, true).frames.length, 1);
  });

  it("walks slower when sick or tired", () => {
    assert.equal(buildWidgetSnapshot({ ...pet, sick: true }, 0, art).flipMs, WIDGET_SLOW_FLIP_MS);
    assert.equal(buildWidgetSnapshot({ ...pet, energy: 10 }, 0, art).flipMs, WIDGET_SLOW_FLIP_MS);
  });

  it("only changes its look key when the widget would look different", () => {
    assert.equal(widgetLookKey(buildWidgetSnapshot(pet, 1, art)), widgetLookKey(buildWidgetSnapshot(pet, 2, art)));
    assert.notEqual(widgetLookKey(buildWidgetSnapshot(pet, 1, art)), widgetLookKey(buildWidgetSnapshot({ ...pet, sleeping: true }, 1, art)));
    assert.equal(widgetPoseKey(pet, "medium"), widgetPoseKey({ ...pet, hunger: 10 }, "medium"));
    assert.notEqual(widgetPoseKey(pet, "medium"), widgetPoseKey({ ...pet, stage: "senior" }, "medium"));
    assert.notEqual(widgetPoseKey(pet, "medium"), widgetPoseKey(pet, "large"));
  });

  it("puts the most urgent need first", () => {
    assert.equal(widgetStatus({ ...pet, sick: true, poops: 2 }), "Sick: needs medicine");
    assert.equal(widgetStatus({ ...pet, poops: 1, hunger: 5 }), "Needs cleaning");
    assert.equal(widgetStatus({ ...pet, hunger: 5 }), "Hungry");
    assert.equal(widgetStatus({ ...pet, alive: false }), "Has passed on");
  });
});
