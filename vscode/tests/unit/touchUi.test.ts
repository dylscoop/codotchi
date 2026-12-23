import { describe, it } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "fs";
import * as path from "path";
import * as vm from "vm";

// The phone's touch layer (vscode/media/touchUi.js): its pure gesture maths,
// and the hooks it needs from sidebar.js. Only the mobile app loads touchUi.js.
const media = path.join(__dirname, "../../../media");
const touchSource = fs.readFileSync(path.join(media, "touchUi.js"), "utf8");
const sidebarSource = fs.readFileSync(path.join(media, "sidebar.js"), "utf8");

/** Loads touchUi.js with no document: only window.touchGestures is set up. */
function loadGestures(): Record<string, any> {
  const window: Record<string, unknown> = {};
  vm.runInContext(touchSource, vm.createContext({ window }), { filename: "touchUi.js" });
  return window.touchGestures as Record<string, any>;
}

const g = loadGestures();

/** A stroke back and forth across x0..x0+width, `legs` times, over `ms`. */
function rub(legs: number, width: number, ms: number, x0 = 100): { x: number; y: number; t: number }[] {
  const pts: { x: number; y: number; t: number }[] = [];
  const steps = 5;
  for (let l = 0; l < legs; l++) {
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const x = l % 2 === 0 ? x0 + f * width : x0 + width - f * width;
      pts.push({ x, y: 200 + (s % 2), t: (l * steps + s) * (ms / (legs * steps)) });
    }
  }
  return pts;
}

describe("touchUi: rub to pat", () => {
  it("counts four strokes back and forth over the pet as a rub", () => {
    assert.equal(g.isRub(rub(4, 50, 1000)), true);
  });

  it("isn't a rub with too few strokes, too little travel, or too slowly", () => {
    assert.equal(g.isRub(rub(2, 80, 800)), false, "two strokes is one reversal");
    assert.equal(g.isRub(rub(4, 12, 800)), false, "tiny wiggles");
    assert.equal(g.isRub(rub(4, 50, 6000)), false, "spread over six seconds");
  });

  it("ignores a straight swipe and jitter", () => {
    const swipe = Array.from({ length: 20 }, (_, i) => ({ x: 100 + i * 15, y: 200, t: i * 20 }));
    assert.equal(g.isRub(swipe), false);
    const jitter = Array.from({ length: 40 }, (_, i) => ({ x: 100 + (i % 2) * 3, y: 200, t: i * 20 }));
    assert.equal(g.isRub(jitter), false);
  });
});

describe("touchUi: swipes, taps and pokes", () => {
  it("reads a mostly straight swipe's direction", () => {
    assert.equal(g.swipeDirection(-80, 5), "left");
    assert.equal(g.swipeDirection(90, -10), "right");
    assert.equal(g.swipeDirection(4, -70), "up");
    assert.equal(g.swipeDirection(0, 60), "down");
  });

  it("ignores short or diagonal swipes", () => {
    assert.equal(g.swipeDirection(20, 0), null);
    assert.equal(g.swipeDirection(60, 55), null);
  });

  it("a tap is short and nearly still", () => {
    assert.equal(g.isTap(3, -2, 150), true);
    assert.equal(g.isTap(30, 0, 150), false);
    assert.equal(g.isTap(0, 0, 900), false);
  });

  it("more than five pokes in three seconds makes the pet cross", () => {
    const now = 10_000;
    assert.equal(g.tooManyPokes([9_000, 9_200, 9_400, 9_600, 9_800], now), false);
    assert.equal(g.tooManyPokes([8_000, 9_000, 9_200, 9_400, 9_600, 9_800], now), true);
    assert.equal(g.tooManyPokes([1_000, 2_000, 3_000, 4_000, 5_000, 9_800], now), false, "old pokes are forgiven");
  });

  it("hit-tests with padding", () => {
    const r = { left: 10, top: 10, right: 50, bottom: 50 };
    assert.equal(g.inRect(55, 30, r, 0), false);
    assert.equal(g.inRect(55, 30, r, 8), true);
    assert.equal(g.inRect(30, 30, null, 8), false);
  });
});

describe("touchUi: the thought bubble", () => {
  const pet = { alive: true, stage: "child", hunger: 90, happiness: 90, energy: 90, sick: false, poops: 0, sleeping: false, activeAttentionCall: null };

  it("shows nothing for a happy pet, an egg or a dead pet", () => {
    assert.equal(g.needOf(pet), null);
    assert.equal(g.needOf({ ...pet, stage: "egg", hunger: 10 }), null);
    assert.equal(g.needOf({ ...pet, alive: false }), null);
  });

  it("puts sickness, then mess, then the lowest stat under 50 first", () => {
    assert.equal(g.needOf({ ...pet, sick: true, poops: 2, hunger: 5 }).key, "sick");
    assert.equal(g.needOf({ ...pet, poops: 1, hunger: 5 }).key, "poop");
    assert.equal(g.needOf({ ...pet, hunger: 40, energy: 20 }).key, "energy");
    assert.equal(g.needOf({ ...pet, hunger: 49 }).key, "hunger");
    assert.equal(g.needOf({ ...pet, hunger: 50 }), null, "50 is the core WANT_STAT_THRESHOLD: not yet wanting");
  });

  it("shows an attention call when no stat is low, and nothing asleep", () => {
    assert.equal(g.needOf({ ...pet, activeAttentionCall: "pat" }).key, "pat");
    assert.equal(g.needOf({ ...pet, activeAttentionCall: "gift" }).key, "gift");
    assert.equal(g.needOf({ ...pet, sleeping: true, energy: 10 }), null);
  });

  it("uses the core WANT_STAT_THRESHOLD", () => {
    const core = fs.readFileSync(path.join(__dirname, "../../../../packages/core/src/gameEngine.ts"), "utf8");
    assert.match(core, /export const WANT_STAT_THRESHOLD: number = 50;/);
    assert.match(touchSource, /var WANT = 50;/);
  });
});

describe("touchUi: the phone's apps and the tray", () => {
  const ids = (f: Record<string, boolean>): string[] => [...g.phoneApps(f)].map((a: { id: string }) => a.id);

  it("leads with the IDE's action groups, then Bag and Shop", () => {
    assert.deepEqual(ids({ shop: true }).slice(0, 6), ["feed", "play", "care", "discipline", "bag", "shop"]);
    assert.ok(!ids({}).includes("shop"), "no shop until it has stock");
  });

  it("has a Leaderboard app when the host has a leaderboard", () => {
    assert.ok(ids({ leaderboard: true }).includes("leaderboard"));
    assert.ok(!ids({}).includes("leaderboard"));
    assert.match(touchSource, /leaderboard: !body\.classList\.contains\("no-leaderboard"\)/);
    assert.match(touchSource, /LEADERBOARD_IDS = \["rank-display", "lb-sign-in-status", "btn-sign-in-leaderboard", "btn-live-subscribe", "live-push-status"\]/);
  });

  it("puts IDE pets in Menu, not on the grid, and has a Log app", () => {
    const all = ids({ levels: true, friends: true, sync: true, shop: true, app: true });
    assert.ok(!all.includes("ide"));
    assert.ok(!all.includes("items"), "Bag replaces Items");
    assert.ok(all.includes("menu") && all.includes("log") && all.includes("settings"));
    assert.ok(!ids({ logShown: true }).includes("log"), "no Log app while the log is on screen");
    assert.match(touchSource, /function pageMenu\(\)[\s\S]*?openIdePets\(\)/);
  });

  it("opens Feed, Care, Discipline and Bag in the tray under the stage", () => {
    assert.deepEqual([...g.TRAY_APPS].sort(), ["bag", "care", "discipline", "feed"]);
    assert.match(touchSource, /if \(TRAY_APPS\.indexOf\(id\) !== -1\) \{ closePhone\(\); openTray\(id\); return; \}/);
    assert.match(touchSource, /stage\.parentNode\.insertBefore\(tray, stage\.nextSibling\)/);
  });

  it("keeps the tray open after feeding, so you can feed again", () => {
    const tools = touchSource.slice(touchSource.indexOf("function feedTools()"), touchSource.indexOf("function bagTools()"));
    assert.ok(!tools.includes("closePhone") && !tools.includes("closeTray"), "no tray tool closes the tray");
    const drops = touchSource.slice(touchSource.indexOf("function dropMeal()"), touchSource.indexOf("// A care tool"));
    assert.ok(!drops.includes("closeTray"));
  });

  it("a bag item dropped on the stage clicks its hidden IDE item button", () => {
    assert.match(touchSource, /querySelectorAll\("#items-list button"\)/);
    assert.match(touchSource, /startDrag\(e, icon, function \(\) \{ useBagItem\(src\); \}\)/);
    assert.match(touchSource, /function useBagItem\(src\) \{\s*src\.click\(\);/);
  });

  it("the pill drags from the tray onto the pet, and waits on the stage while the pet is sick", () => {
    assert.match(touchSource, /startDrag\(e, "💊", giveMedicine, "pet"\)/);
    const pill = touchSource.slice(touchSource.indexOf("function renderPill()"), touchSource.indexOf("// A care tool"));
    assert.match(pill, /s\.sick/);
    assert.match(pill, /startTool\("💊", [^)]*"pet", giveMedicine, "pill"\)/);
    assert.match(pill, /tool\.dataset\.kind === "pill"\) \{ hideTool\(\); \}/, "cured: the pill goes");
    assert.match(touchSource, /if \(!kind\) \{ toolTimer = setTimeout\(hideTool, 20000\); \}/, "the pill doesn't time out");
  });

  it("a tapped thought bubble opens the tray that helps", () => {
    assert.equal(g.needTarget("hunger"), "feed");
    assert.equal(g.needTarget("poop"), "care");
    assert.equal(g.needTarget("misbehaviour"), "discipline");
    assert.equal(g.needTarget("play"), "play");
    assert.equal(g.needTarget("call"), null);
  });
});

describe("touchUi: the log and the age line", () => {
  const css = fs.readFileSync(path.join(media, "touchUi.css"), "utf8");

  it("shows the log at the bottom of the screen unless Settings turns it off", () => {
    assert.match(css, /body\.touch-ui:not\(\.touch-show-log\) #game-screen > #event-log/);
    assert.match(touchSource, /body\.classList\.toggle\("touch-show-log", !!showLog\)/);
    assert.match(touchSource, /gameScreen\.appendChild\(\$\("event-log"\)\)/);
    assert.match(touchSource, /borrow\(\$\("event-log"\), sheetBody\)/, "the Log app borrows it");
    const main = fs.readFileSync(path.join(__dirname, "../../../../mobile/src/main.ts"), "utf8");
    assert.match(main, /showLog: settings\.showLog/);
  });

  it("has no show/hide switches in the phone: those are in Settings only", () => {
    assert.ok(!touchSource.includes("setShowLog") && !touchSource.includes("setShowStats"));
  });

  it("keeps the age, stage and type line under the stage", () => {
    assert.ok(!/#game-screen > #info-line/.test(css), "info-line is never hidden");
    assert.ok(!touchSource.includes('borrow($("info-line")'));
  });
});

describe("touchUi: Play", () => {
  it("opens the game list through the openGames hook (the Play dropdown is hidden on the phone)", () => {
    assert.match(touchSource, /case "play":\s*closePhone\(\);\s*ui\.openGames\(\);/);
    assert.ok(!touchSource.includes('$("btn-play").click()'));
    assert.match(sidebarSource, /openGames: function \(\) \{[\s\S]*?showMgPanel\("mg-select"\);/);
  });
});

describe("sync log lines (sidebar.js)", () => {
  const sidebar = fs.readFileSync(path.join(media, "sidebar.js"), "utf8");
  it("says which side a synced pet came from", () => {
    assert.match(sidebar, /code\.indexOf\("synced_from_"\) === 0/);
    assert.match(sidebar, /\{ vscode: "VS Code", pycharm: "PyCharm", phone: "the phone" \}/);
    assert.match(sidebar, /n \+ " was updated from " \+ syncFrom \+ "\."/);
  });
  it("both IDEs log taking the phone's copy", () => {
    const ext = fs.readFileSync(path.join(__dirname, "../../../src/extension.ts"), "utf8");
    assert.match(ext, /events: \["synced_from_phone"\]/);
    const kt = fs.readFileSync(path.join(__dirname, "../../../../pycharm/src/main/kotlin/com/codotchi/PhoneLinkService.kt"), "utf8");
    assert.match(kt, /events = listOf\("synced_from_phone"\)/);
  });
});

describe("touchUi: hooks in sidebar.js", () => {
  it("sidebar.js exposes the hooks touchUi.js calls", () => {
    assert.match(sidebarSource, /window\.__codotchiUi = \{/);
    for (const hook of ["send", "petBounds", "react", "placeSnackAt", "floorSnacks", "poopCount", "openGames"]) {
      assert.match(sidebarSource, new RegExp(`\\n    ${hook}: function`), hook);
      assert.match(touchSource, new RegExp(`ui\\.${hook}\\(`), hook);
    }
  });

  it("sets body.touch-ui only from hostFeatures.touchUi, so the IDEs keep their layout", () => {
    assert.ok(sidebarSource.includes('document.body.classList.toggle("touch-ui", hostFeatures.touchUi === true);'));
  });

  it("every IDE button the phone drives still exists in sidebar.html", () => {
    const html = fs.readFileSync(path.join(media, "sidebar.html"), "utf8");
    const ids = [...new Set([...touchSource.matchAll(/\$\("([\w-]+)"\)/g)].map((m) => m[1]))];
    assert.ok(ids.length > 20);
    for (const id of ids) { assert.match(html, new RegExp(`id="${id}"`), id); }
  });
});
