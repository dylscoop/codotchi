/**
 * touchUi.js: the phone app's touch layer over the shared webview (mobile only;
 * mobile/scripts/build.mjs loads it after sidebar.js, the IDEs never do).
 *
 * It is a skin, not a second UI: the IDE buttons stay in the page, hidden under
 * body.touch-ui, and every touch control mirrors a button's `disabled` (set by
 * sidebar.js renderState) and calls its click(). So every game rule (sleeping,
 * sick, egg, meal limits, the floor-snack cap) stays in one place.
 *
 *  - an in-game phone (bottom right) with apps: Feed, Play, Care, Discipline
 *    (the IDE's action groups), Bag, Shop, Stats, Camera, Log (when the log
 *    is off the screen), Friends, Sync, Menu (new pet and IDE pets), Settings
 *  - the age line stays under the stage, and the event log sits at the
 *    bottom of the screen (Settings → Touch → Show the log)
 *  - an action tray under the stage: Feed, Care, Discipline or Bag stays open
 *    there, so you can feed, scrub or place items again and again
 *  - rub the pet to pat it; tap it and it hops (poke it too often and it's cross)
 *  - drag the meal, a snack or a bag item onto the stage
 *  - care tools: scrub poop away with a sponge, drag the pill onto the pet,
 *    pull the lamp cord to sleep or wake
 *  - swipes play the two-choice minigames
 *  - a thought bubble over the pet shows what it needs instead of stat bars
 *
 * The app side (haptics, sharing, settings) is window.__codotchiTouch, set by
 * mobile/src/main.ts. window.__codotchiUi is the hook sidebar.js exposes.
 * window.touchGestures holds the pure gesture maths (vscode/tests/unit/touchUi.test.ts).
 */
(function () {
  "use strict";

  // =========================================================================
  // Pure gesture maths (tested in Node)
  // =========================================================================

  /** Rub-to-pat: back-and-forth over the pet. */
  var RUB = { minReversals: 3, minPathPx: 120, windowMs: 1500, minLegPx: 8 };

  /**
   * True when the recent points (screen px, ms) are a rub: at least
   * RUB.minReversals changes of horizontal direction, each leg at least
   * RUB.minLegPx, and RUB.minPathPx of travel, all within RUB.windowMs.
   * @param {{x:number,y:number,t:number}[]} points oldest first
   */
  function isRub(points) {
    if (!points || points.length < 3) { return false; }
    var end = points[points.length - 1].t;
    var recent = points.filter(function (p) { return end - p.t <= RUB.windowMs; });
    if (recent.length < 3) { return false; }
    var path = 0;
    var reversals = 0;
    var dir = 0;      // -1 left, +1 right, 0 not yet
    var leg = 0;      // travel in the current direction
    for (var i = 1; i < recent.length; i++) {
      var dx = recent[i].x - recent[i - 1].x;
      var dy = recent[i].y - recent[i - 1].y;
      path += Math.sqrt(dx * dx + dy * dy);
      if (dx === 0) { continue; }
      var d = dx > 0 ? 1 : -1;
      if (dir === 0 || d === dir) {
        dir = d;
        leg += Math.abs(dx);
      } else if (leg >= RUB.minLegPx) {
        reversals++;
        dir = d;
        leg = Math.abs(dx);
      } else {
        // A wobble: too short to count as a stroke the other way
        leg += Math.abs(dx);
      }
    }
    return reversals >= RUB.minReversals && path >= RUB.minPathPx;
  }

  /** A swipe of at least minPx, mostly in one direction: "left" | "right" | "up" | "down" | null. */
  function swipeDirection(dx, dy, minPx) {
    var min = typeof minPx === "number" ? minPx : 40;
    var ax = Math.abs(dx);
    var ay = Math.abs(dy);
    if (Math.max(ax, ay) < min) { return null; }
    if (ax >= ay * 1.5) { return dx < 0 ? "left" : "right"; }
    if (ay >= ax * 1.5) { return dy < 0 ? "up" : "down"; }
    return null;
  }

  /** Is (x, y) inside rect {left, top, right, bottom}, grown by pad px? */
  function inRect(x, y, rect, pad) {
    var p = pad || 0;
    return !!rect && x >= rect.left - p && x <= rect.right + p && y >= rect.top - p && y <= rect.bottom + p;
  }

  /** A tap: short and nearly still. */
  function isTap(dx, dy, ms) {
    return ms <= 350 && Math.abs(dx) <= 10 && Math.abs(dy) <= 10;
  }

  /** Pokes in the last windowMs; more than `limit` makes the pet cross. */
  function tooManyPokes(times, now, limit, windowMs) {
    var n = 0;
    for (var i = 0; i < times.length; i++) { if (now - times[i] <= (windowMs || 3000)) { n++; } }
    return n > (typeof limit === "number" ? limit : 5);
  }

  /**
   * The need the thought bubble shows, worst first, or null.
   * Uses WANT_STAT_THRESHOLD (50, packages/core gameEngine.ts) for "wants".
   */
  var WANT = 50;
  function needOf(state) {
    if (!state || !state.alive || state.stage === "egg") { return null; }
    if (state.sick) { return { key: "sick", icon: "💊", text: "I feel sick" }; }
    if ((state.poops || 0) > 0) { return { key: "poop", icon: "💩", text: "Clean up, please" }; }
    if (state.sleeping) { return null; }
    var call = state.activeAttentionCall;
    var lows = [
      { key: "hunger", v: state.hunger, icon: "🍖", text: "I'm hungry" },
      { key: "energy", v: state.energy, icon: "😴", text: "I'm sleepy" },
      { key: "happiness", v: state.happiness, icon: "❤️", text: "Play with me" },
    ].filter(function (n) { return typeof n.v === "number" && n.v < WANT; })
     .sort(function (a, b) { return a.v - b.v; });
    if (lows.length > 0) { return { key: lows[0].key, icon: lows[0].icon, text: lows[0].text }; }
    if (call === "pat") { return { key: "pat", icon: "✋", text: "Pat me" }; }
    if (call === "play") { return { key: "play", icon: "🎲", text: "Let's play" }; }
    if (call === "gift") { return { key: "gift", icon: "🎁", text: "I have something for you" }; }
    if (call === "craving") { return { key: "craving", icon: "🍪", text: "I fancy a snack" }; }
    if (call === "misbehaviour") { return { key: "misbehaviour", icon: "😈", text: "Up to mischief" }; }
    if (call) { return { key: "call", icon: "❗", text: "Look at me" }; }
    return null;
  }

  /** The phone's apps, in order. Feed, Care, Discipline and Bag open in the tray. */
  var TRAY_APPS = ["feed", "care", "discipline", "bag"];
  /**
   * @param {{levels?:boolean, friends?:boolean, sync?:boolean, shop?:boolean, app?:boolean, logShown?:boolean}} f
   *   what is on: the levels, friends, the Sync button, the shop, the mobile
   *   app's bridge (Settings), and the log on screen (then no Log app)
   */
  function phoneApps(f) {
    var list = [
      { id: "feed", icon: "🍱", label: "Feed" },
      { id: "play", icon: "🎲", label: "Play" },
      { id: "care", icon: "🧼", label: "Care" },
      { id: "discipline", icon: "☝️", label: "Discipline" },
      { id: "bag", icon: "🎒", label: "Bag" },
    ];
    if (f.shop) { list.push({ id: "shop", icon: "🛒", label: "Shop" }); }
    list.push({ id: "stats", icon: "📊", label: f.levels ? "Stats & levels" : "Stats" });
    list.push({ id: "camera", icon: "📷", label: "Camera" });
    if (f.leaderboard) { list.push({ id: "leaderboard", icon: "🏆", label: "Leaderboard" }); }
    if (!f.logShown) { list.push({ id: "log", icon: "📜", label: "Log" }); }
    if (f.friends) { list.push({ id: "friends", icon: "🤝", label: "Friends" }); }
    if (f.sync) { list.push({ id: "sync", icon: "🔄", label: "Sync" }); }
    list.push({ id: "menu", icon: "🥚", label: "Menu" });
    if (f.app) { list.push({ id: "settings", icon: "⚙️", label: "Settings" }); }
    return list;
  }

  /** Where a tapped thought bubble sends you: a tray, "play", or null for the phone. */
  function needTarget(key) {
    return {
      hunger: "feed", craving: "feed", sick: "care", poop: "care", energy: "care", pat: "care", gift: "care",
      misbehaviour: "discipline", happiness: "play", play: "play",
    }[key] || null;
  }

  var gestures = {
    RUB: RUB, isRub: isRub, swipeDirection: swipeDirection, inRect: inRect, isTap: isTap,
    tooManyPokes: tooManyPokes, needOf: needOf, phoneApps: phoneApps, TRAY_APPS: TRAY_APPS, needTarget: needTarget,
  };
  if (typeof window !== "undefined") { window.touchGestures = gestures; }
  if (typeof document === "undefined" || typeof window === "undefined" || !window.__codotchiUi) { return; }

  // =========================================================================
  // The touch layer
  // =========================================================================

  var ui = window.__codotchiUi;
  var body = document.body;
  var $ = function (id) { return document.getElementById(id); };
  var lastState = null;

  function bridge() { return window.__codotchiTouch || null; }
  function prefs() {
    var b = bridge();
    return b ? b.settings() : { showStats: false, showLog: true, haptics: false, sounds: false, reducedMotion: false };
  }
  function active() { return body.classList.contains("touch-ui"); }
  function onGameScreen() { var g = $("game-screen"); return !!g && !g.classList.contains("hidden"); }
  function haptic(kind) { var b = bridge(); if (b) { b.haptic(kind); } }
  function toast(text) { var b = bridge(); if (b) { b.toast(text); } else { showHint(text); } }

  // ── Sounds: short WebAudio blips ─────────────────────────────────────────

  var audio = null;
  function blip(kind) {
    if (!prefs().sounds) { return; }
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      var notes = {
        pat:     [[880, 0.06], [1175, 0.08]],
        eat:     [[220, 0.05], [180, 0.05], [220, 0.05]],
        clean:   [[660, 0.04], [990, 0.06]],
        error:   [[140, 0.18]],
        open:    [[520, 0.05], [780, 0.05]],
        shutter: [[1400, 0.03], [700, 0.05]],
        poke:    [[600, 0.04]],
      }[kind] || [[440, 0.05]];
      var t = audio.currentTime;
      notes.forEach(function (n) {
        var osc = audio.createOscillator();
        var gain = audio.createGain();
        osc.type = kind === "error" ? "sawtooth" : "square";
        osc.frequency.value = n[0];
        gain.gain.setValueAtTime(0.05, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + n[1]);
        osc.connect(gain).connect(audio.destination);
        osc.start(t);
        osc.stop(t + n[1]);
        t += n[1];
      });
    } catch (e) { /* no audio */ }
  }

  function feedback(kind) {
    blip(kind);
    haptic(kind === "error" ? "error" : kind === "pat" || kind === "poke" ? "light" : kind === "shutter" ? "heavy" : "medium");
  }

  // ── Stage geometry ───────────────────────────────────────────────────────

  var container = $("sprite-container");
  var canvas = $("sprite-canvas");

  function stageRect() { return canvas.getBoundingClientRect(); }
  /** Canvas px per screen px. */
  function stageScale() { var r = stageRect(); return r.width > 0 ? canvas.width / r.width : 1; }
  function toCanvasX(clientX) { return (clientX - stageRect().left) * stageScale(); }
  /** The pet's box in screen px, or null. */
  function petRect() {
    var b = ui.petBounds();
    if (!b) { return null; }
    var r = stageRect();
    var s = 1 / stageScale();
    return { left: r.left + b.x * s, top: r.top + b.y * s, right: r.left + (b.x + b.w) * s, bottom: r.top + (b.y + b.h) * s };
  }

  // ── DOM built once ───────────────────────────────────────────────────────

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text !== undefined) { e.textContent = text; }
    return e;
  }

  var thought = el("div", "touch-thought hidden");
  thought.setAttribute("role", "status");
  container.appendChild(thought);

  var cord = el("div", "touch-cord");
  cord.setAttribute("role", "button");
  cord.setAttribute("aria-label", "Pull the lamp cord to sleep or wake");
  cord.appendChild(el("span", "touch-cord-knob"));
  container.appendChild(cord);

  var hint = el("div", "touch-hint hidden");
  container.appendChild(hint);

  var phoneBtn = el("button", "touch-phone-btn hidden");
  phoneBtn.setAttribute("aria-label", "Open the phone");
  phoneBtn.appendChild(el("span", "touch-phone-icon", "📱"));
  var phoneBadge = el("span", "touch-badge hidden");
  phoneBtn.appendChild(phoneBadge);
  body.appendChild(phoneBtn);

  var sheet = el("div", "touch-sheet hidden");
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-label", "Phone");
  var scrim = el("div", "touch-scrim hidden");
  body.appendChild(scrim);
  body.appendChild(sheet);

  var sheetHead = el("div", "touch-sheet-head");
  var sheetBack = el("button", "touch-sheet-back hidden", "‹");
  sheetBack.setAttribute("aria-label", "Back to apps");
  var sheetTitle = el("span", "touch-sheet-title", "Phone");
  var sheetClose = el("button", "touch-sheet-close", "✕");
  sheetClose.setAttribute("aria-label", "Close the phone");
  sheetHead.append(sheetBack, sheetTitle, sheetClose);
  var sheetBody = el("div", "touch-sheet-body");
  sheet.append(el("div", "touch-sheet-notch"), sheetHead, sheetBody);

  // The action tray: right under the stage, so a group's tools stay to hand.
  var tray = el("div", "touch-tray hidden");
  tray.setAttribute("role", "region");
  var trayHead = el("div", "touch-tray-head");
  var trayTitle = el("span", "touch-tray-title");
  var trayClose = el("button", "touch-tray-close", "✕");
  trayClose.setAttribute("aria-label", "Close the tray");
  trayHead.append(trayTitle, trayClose);
  var trayBody = el("div", "touch-tray-body");
  tray.append(trayHead, trayBody);
  var stage = container.closest(".pet-stage") || container;
  stage.parentNode.insertBefore(tray, stage.nextSibling);

  // The event log goes to the bottom of the game screen, under everything else.
  var gameScreen = $("game-screen");
  if (gameScreen && $("event-log")) { gameScreen.appendChild($("event-log")); }

  // ── Phone pages ──────────────────────────────────────────────────────────

  /** Elements borrowed into a phone page, returned to their place when it closes. */
  var borrowed = [];
  function borrow(node, into) {
    if (!node) { return; }
    var marker = document.createComment("touch-ui borrowed");
    node.parentNode.insertBefore(marker, node);
    borrowed.push({ node: node, marker: marker });
    into.appendChild(node);
  }
  function returnBorrowed() {
    borrowed.forEach(function (b) { b.marker.parentNode.insertBefore(b.node, b.marker); b.marker.remove(); });
    borrowed = [];
  }

  var page = null;   // null = the app grid

  function openPhone(name) {
    if (!active()) { return; }
    sheet.classList.remove("hidden");
    scrim.classList.remove("hidden");
    phoneBtn.setAttribute("aria-expanded", "true");
    showPage(name || null);
    blip("open");
  }
  function closePhone() {
    returnBorrowed();
    sheet.classList.add("hidden");
    scrim.classList.add("hidden");
    phoneBtn.setAttribute("aria-expanded", "false");
    page = null;
  }
  function phoneOpen() { return !sheet.classList.contains("hidden"); }

  function btnState(id) {
    var b = $(id);
    if (!b) { return { exists: false, disabled: true, hidden: true, title: "" }; }
    return { exists: true, disabled: !!b.disabled, hidden: b.classList.contains("hidden"), title: b.title || "" };
  }

  /** Why a care action is greyed out, in a few words. */
  function reasonFor(id) {
    var s = lastState;
    var t = btnState(id).title;
    if (t) { return t; }
    if (!s) { return ""; }
    if (s.paused) { return "Paused"; }
    if (s.sleeping) { return "Asleep"; }
    if (s.sick && (id === "btn-feed-meal" || id === "btn-feed-snack" || id === "btn-play" || id === "btn-praise")) { return "Too sick"; }
    if (s.stage === "egg") { return "Still an egg"; }
    return "Not now";
  }

  /** The app grid. */
  function apps() {
    var list = phoneApps({
      levels: !$("level-line").classList.contains("hidden"),
      friends: !$("social-panel").classList.contains("hidden") || !$("companion-panel").classList.contains("hidden"),
      sync: !btnState("btn-sync-link").hidden,
      shop: !btnState("btn-shop").hidden,
      app: !!bridge(),
      logShown: !!prefs().showLog,
      leaderboard: !body.classList.contains("no-leaderboard"),
    });
    list.forEach(function (a) {
      if (a.id === "feed" && btnState("btn-feed-meal").disabled && btnState("btn-feed-snack").disabled) { a.off = reasonFor("btn-feed-meal"); }
      if (a.id === "play" && btnState("btn-play").disabled) { a.off = reasonFor("btn-play"); }
      if (a.id === "friends") { a.badge = !$("proposal-bar").classList.contains("hidden"); }
    });
    return list;
  }

  function showPage(name) {
    returnBorrowed();
    page = name;
    sheetBody.replaceChildren();
    sheetBack.classList.toggle("hidden", !name);
    var pages = { stats: pageStats, friends: pageFriends, shop: pageShop, menu: pageMenu, log: pageLog, leaderboard: pageLeaderboard };
    if (name && pages[name]) { pages[name](); return; }
    page = null;
    sheetTitle.textContent = lastState && lastState.name ? lastState.name + "'s phone" : "Phone";
    var grid = el("div", "touch-app-grid");
    apps().forEach(function (a) {
      var b = el("button", "touch-app" + (a.off ? " off" : ""));
      b.setAttribute("aria-label", a.label + (a.off ? " (" + a.off + ")" : ""));
      b.append(el("span", "touch-app-icon", a.icon), el("span", "touch-app-label", a.label));
      if (a.off) { b.appendChild(el("span", "touch-app-off", a.off)); }
      if (a.badge) { b.appendChild(el("span", "touch-badge")); }
      b.addEventListener("click", function () { launch(a.id, a.off); });
      grid.appendChild(b);
    });
    sheetBody.appendChild(grid);
  }

  function launch(id, off) {
    // A tray opens even when its tools are greyed out: each tile says why.
    if (TRAY_APPS.indexOf(id) !== -1) { closePhone(); openTray(id); return; }
    if (off) { feedback("error"); toast(off); return; }
    switch (id) {
      case "play":
        closePhone();
        ui.openGames();
        return;
      case "camera": closePhone(); takePhoto(); return;
      case "sync": closePhone(); $("btn-sync-link").click(); return;
      case "settings": closePhone(); bridge().openSettings(); return;
      default: showPage(id);
    }
  }

  // ── The action tray ──────────────────────────────────────────────────────

  var trayGroup = null;   // "feed" | "care" | "discipline" | "bag" | null
  var trayKey = "";
  var TRAY_TITLES = { feed: "🍱 Feed", care: "🧼 Care", discipline: "☝️ Discipline", bag: "🎒 Bag" };

  function openTray(group) {
    trayGroup = group;
    trayKey = "";
    renderTray();
    blip("open");
  }
  function closeTray() {
    trayGroup = null;
    trayKey = "";
    tray.classList.add("hidden");
  }
  function trayOpen() { return trayGroup !== null && !tray.classList.contains("hidden"); }

  /** Draw the open group's tools; skipped when nothing changed, and mid-drag. */
  function renderTray() {
    var show = trayGroup !== null && active() && onGameScreen() && !gameVisible();
    tray.classList.toggle("hidden", !show);
    if (!show || drag) { return; }
    var tools = { feed: feedTools, care: careTools, discipline: careTools, bag: bagTools }[trayGroup]();
    var key = trayGroup + "|" + tools.key;
    if (key === trayKey) { return; }
    trayKey = key;
    trayTitle.textContent = TRAY_TITLES[trayGroup];
    tray.setAttribute("aria-label", TRAY_TITLES[trayGroup].replace(/^\S+\s/, ""));
    trayBody.replaceChildren.apply(trayBody, tools.nodes);
  }
  trayClose.addEventListener("click", closeTray);

  // Feed: drag the meal or a snack out onto the stage.
  function feedTools() {
    var meal = btnState("btn-feed-meal");
    var snack = btnState("btn-feed-snack");
    var mealsLeft = ($("meals-left").textContent || "").trim() || "0";
    var snacksLeft = ($("snacks-left").textContent || "").trim() || "0";
    var floor = ui.floorSnacks();
    var mealOff = meal.disabled ? reasonFor("btn-feed-meal") : "";
    var snackOff = snack.disabled ? (floor.count >= floor.cap ? "The floor is full" : reasonFor("btn-feed-snack")) : "";
    var row = el("div", "touch-stash");
    row.append(
      stashItem("meal", "🍱", "Meal", mealsLeft + " left", mealOff),
      stashItem("snack", snackIcon(), "Snack", snacksLeft + " left", snackOff));
    return {
      key: [mealsLeft, snacksLeft, mealOff, snackOff, snackIcon()].join("|"),
      nodes: [row, el("p", "touch-page-hint", "Drag food onto the stage. Meals go to your pet; snacks land where you drop them.")],
    };
  }

  function snackIcon() {
    var t = lastState && lastState.spriteType;
    return t === "cat" ? "🐟" : t === "dog" ? "🦴" : t === "tim" ? "🍵" : "🍪";
  }

  function stashItem(kind, icon, label, count, off) {
    var b = el("button", "touch-stash-item" + (off ? " off" : ""));
    b.setAttribute("aria-label", label + ", " + count + (off ? " (" + off + ")" : "") + ". Drag onto the stage, or tap to feed.");
    b.append(el("span", "touch-stash-icon", icon), el("span", "touch-stash-label", label), el("span", "touch-stash-count", count));
    if (off) { b.appendChild(el("span", "touch-app-off", off)); }
    b.addEventListener("pointerdown", function (e) {
      if (off) { feedback("error"); toast(off); return; }
      e.preventDefault();
      startDrag(e, icon, kind === "meal" ? dropMeal : dropSnack);
    });
    // A keyboard or switch user: feed without dragging
    b.addEventListener("click", function (e) {
      if (e.detail !== 0 || off) { return; }
      $(kind === "meal" ? "btn-feed-meal" : "btn-feed-snack").click();
    });
    return b;
  }

  // Care and Discipline: the IDE groups' actions as tiles. Each proxies its hidden IDE button.
  function careTools() {
    var items;
    if (trayGroup === "discipline") {
      items = [
        { id: "praise", icon: "👏", label: "Praise", off: btnState("btn-praise").disabled ? reasonFor("btn-praise") : "" },
        { id: "scold", icon: "☝️", label: "Scold", off: btnState("btn-scold").disabled ? reasonFor("btn-scold") : "" },
      ];
    } else {
      var sleepBtn = btnState("btn-sleep-wake");
      var sleeping = $("btn-sleep-wake").dataset.sleeping === "true";
      var sick = !!(lastState && lastState.sick);
      var poops = ui.poopCount();
      items = [
        { id: "pat", icon: "✋", label: patLabel(), hint: "Or rub your pet", off: patOff() },
        { id: "clean", icon: "🧽", label: "Clean", hint: poops > 0 ? "Scrub the floor" : "Nothing to clean", off: btnState("btn-clean").disabled ? reasonFor("btn-clean") : "" },
        { id: "medicine", icon: "💊", label: "Medicine", hint: sick ? "Drag onto your pet" : "Only when sick", off: btnState("btn-medicine").disabled ? reasonFor("btn-medicine") : "" },
        { id: "lights", icon: sleeping ? "☀️" : "🌙", label: $("btn-sleep-wake").textContent || (sleeping ? "Wake" : "Sleep"), hint: "Or pull the lamp cord", off: sleepBtn.disabled ? ($("btn-sleep-wake").title || "Not now") : "" },
      ];
      if (!btnState("btn-pet-companion").hidden) {
        items.push({ id: "companion", icon: "🐾", label: $("btn-pet-companion").textContent.replace(/^🐾\s*/, ""), off: btnState("btn-pet-companion").disabled ? "Not now" : "" });
      }
    }
    var row = el("div", "touch-stash");
    items.forEach(function (it) {
      var b = el("button", "touch-stash-item" + (it.off ? " off" : ""));
      b.setAttribute("aria-label", it.label + (it.off ? " (" + it.off + ")" : it.hint ? ". " + it.hint : ""));
      b.append(el("span", "touch-stash-icon", it.icon), el("span", "touch-stash-label", it.label),
        el("span", "touch-stash-count", it.off || it.hint || ""));
      if (it.id === "medicine") {
        // The pill: drag it from the tray onto the pet (a tap from a keyboard gives it)
        b.addEventListener("pointerdown", function (e) {
          if (it.off) { feedback("error"); toast(it.off); return; }
          e.preventDefault();
          startDrag(e, "💊", giveMedicine, "pet");
        });
        b.addEventListener("click", function (e) { if (e.detail === 0) { care(it.id, it.off); } });
      } else {
        b.addEventListener("click", function () { care(it.id, it.off); });
      }
      row.appendChild(b);
    });
    return {
      key: items.map(function (it) { return [it.id, it.icon, it.label, it.hint, it.off].join(","); }).join("|"),
      nodes: [row],
    };
  }

  // Bag: what's in #items-list (sidebar.js renderItems). Drag an item onto the
  // stage to use it; a toy or decoration goes onto the stage, or comes off it.
  function bagTools() {
    var buttons = Array.prototype.slice.call(document.querySelectorAll("#items-list button"));
    if (buttons.length === 0) {
      var empty = el("p", "touch-page-hint", "Your bag is empty. ");
      if (!btnState("btn-shop").hidden) {
        var go = el("button", "link-btn touch-inline-link", "Visit the shop");
        go.addEventListener("click", function () { openPhone("shop"); });
        empty.appendChild(go);
      }
      return { key: "empty|" + btnState("btn-shop").hidden, nodes: [empty] };
    }
    var row = el("div", "touch-stash touch-bag");
    var key = [];
    buttons.forEach(function (src) {
      var text = (src.textContent || "").trim();
      var icon = text.split(/\s+/)[0] || "❔";
      var rest = text.slice(icon.length).trim();
      var onStage = src.getAttribute("aria-pressed") === "true";
      // "Eat the apple", "Put the ball away" (sidebar.js renderItems): the item's name
      var name = (src.title || "").replace(/^.*?\bthe /, "").replace(/ (on the stage|away|is broken\..*)$/, "");
      var off = src.disabled ? (src.classList.contains("broken") ? "Broken" : reasonFor("") || "Not now") : "";
      key.push([text, onStage, off, src.title].join(","));
      var b = el("button", "touch-stash-item" + (off ? " off" : "") + (onStage ? " on-stage" : ""));
      b.setAttribute("aria-label", (src.title || icon) + (off ? " (" + off + ")" : "") + ". Drag onto the stage.");
      if (src.hasAttribute("aria-pressed")) { b.setAttribute("aria-pressed", String(onStage)); }
      b.append(el("span", "touch-stash-icon", icon), el("span", "touch-stash-label", name),
        el("span", "touch-stash-count", off || (onStage ? "On the stage" : rest)));
      b.addEventListener("pointerdown", function (e) {
        if (off) { feedback("error"); toast(src.title || off); return; }
        e.preventDefault();
        startDrag(e, icon, function () { useBagItem(src); });
      });
      b.addEventListener("click", function (e) {
        if (e.detail !== 0 || off) { return; }
        useBagItem(src);
      });
      row.appendChild(b);
    });
    return {
      key: key.join("|"),
      nodes: [row, el("p", "touch-page-hint", "Drag an item onto the stage. Food and care items are used; toys and decorations go on the stage, or come off it.")],
    };
  }

  function useBagItem(src) {
    src.click();
    feedback("pat");
  }

  function patLabel() { return ($("btn-mg-pat").textContent || "Pat").trim(); }
  function patOff() {
    var s = lastState;
    if (!s) { return "Not now"; }
    if (s.paused) { return "Paused"; }
    if (s.sleeping) { return "Asleep"; }
    return "";
  }

  function care(id, off) {
    if (off) { feedback("error"); toast(off); return; }
    closePhone();
    switch (id) {
      case "pat": pat(); return;
      case "clean":
        if (ui.poopCount() === 0) { $("btn-clean").click(); return; }
        startTool("🧽", "Scrub the mess away", "scrub", function () { $("btn-clean").click(); feedback("clean"); });
        return;
      case "medicine": giveMedicine(); return;
      case "lights": $("btn-sleep-wake").click(); haptic("medium"); return;
      case "praise": $("btn-praise").click(); feedback("pat"); return;
      case "scold": $("btn-scold").click(); haptic("medium"); return;
      case "companion": $("btn-pet-companion").click(); feedback("pat"); return;
    }
  }

  // Stats: the bar toggle, the bars themselves and the levels.
  function pageStats() {
    sheetTitle.textContent = "Stats";
    var p = prefs();
    var stats = el("div", "touch-stats-copy");
    sheetBody.appendChild(stats);
    if (!p.showStats) { borrow($("stats-game-area"), stats); }
    var levels = el("div", "touch-levels");
    sheetBody.appendChild(levels);
    if (!$("level-line").classList.contains("hidden")) {
      borrow($("level-line"), levels);
      borrow(document.querySelector(".xp-track"), levels);
      borrow($("achievements-panel"), levels);
    }
  }

  // Shop: the IDE's shop panel, opened.
  function pageShop() {
    sheetTitle.textContent = ($("btn-shop").textContent || "Shop").trim();
    if ($("shop-panel").classList.contains("hidden")) { $("btn-shop").click(); }
    borrow($("shop-panel"), sheetBody);
    sheetBody.appendChild(el("p", "touch-page-hint", "What you buy goes in your bag."));
  }

  // Menu: the main menu (a new pet, the afterlife) and the IDE's pets.
  function pageMenu() {
    sheetTitle.textContent = "Menu";
    var items = [{ id: "new", icon: "🥚", label: "Main menu", hint: "A new pet, the afterlife" }];
    if (bridge()) { items.push({ id: "ide", icon: "💻", label: "IDE pets", hint: "Link, adopt or sync a pet from your IDE" }); }
    var list = el("div", "touch-list");
    items.forEach(function (it) {
      var b = el("button", "touch-list-item");
      var text = el("span", "touch-list-text");
      text.append(el("span", "touch-list-label", it.label), el("span", "touch-list-hint", it.hint));
      b.append(el("span", "touch-list-icon", it.icon), text);
      b.addEventListener("click", function () {
        closePhone();
        if (it.id === "ide") { bridge().openIdePets(); } else { $("btn-new-game").click(); }
      });
      list.appendChild(b);
    });
    sheetBody.appendChild(list);
  }

  // Leaderboard: the IDE's sign-in, live-board toggle and rank, shown here
  // instead of under the pet. sidebar.js keeps them up to date.
  var LEADERBOARD_IDS = ["rank-display", "lb-sign-in-status", "btn-sign-in-leaderboard", "btn-live-subscribe", "live-push-status"];
  function pageLeaderboard() {
    sheetTitle.textContent = "Leaderboard";
    var s = lastState;
    var deathless = !!(s && s.leaderboardIneligible === "deathless");
    sheetBody.appendChild(el("p", "touch-page-hint", deathless
      ? "This pet is deathless, so it can't go on the leaderboard. Hatch a pet with Leaderboard mode on (Menu → Main menu) to compete."
      : "Put your pet on the live board to see its rank as it grows. When it dies, submit its run."));
    var box = el("div", "touch-leaderboard");
    sheetBody.appendChild(box);
    LEADERBOARD_IDS.forEach(function (id) { borrow($(id), box); });
    var view = el("button", "link-btn touch-inline-link", "Open the leaderboard");
    view.addEventListener("click", function () { $("btn-view-leaderboard-live").click(); });
    sheetBody.appendChild(view);
  }

  // Log: what your pet has been up to.
  function pageLog() {
    sheetTitle.textContent = "Log";
    borrow($("event-log"), sheetBody);
    if (!$("event-log").children.length) { sheetBody.appendChild(el("p", "touch-page-hint", "Nothing yet.")); }
  }

  function pageFriends() {
    sheetTitle.textContent = "Friends";
    borrow($("companion-panel"), sheetBody);
    borrow($("social-panel"), sheetBody);
  }

  phoneBtn.addEventListener("click", function () { if (phoneOpen()) { closePhone(); } else { openPhone(); } });
  sheetClose.addEventListener("click", closePhone);
  sheetBack.addEventListener("click", function () { showPage(null); });
  scrim.addEventListener("click", closePhone);

  // Items and friend actions close the phone once used.
  sheet.addEventListener("click", function (e) {
    var t = e.target;
    if (t && t.closest && t.closest("#visit-actions button, #proposal-bar button")) {
      setTimeout(closePhone, 0);
    }
  });

  // Back closes the phone, a tool or a drag first.
  var sidebarBack = window.__codotchiHandleBack;
  window.__codotchiHandleBack = function () {
    if (drag || tool) { cancelDrag(); return true; }
    if (phoneOpen()) { if (page) { showPage(null); } else { closePhone(); } return true; }
    if (trayOpen()) { closeTray(); return true; }
    return sidebarBack ? sidebarBack() : false;
  };

  // ── Dragging (food and tools) ────────────────────────────────────────────

  var drag = null;   // { ghost, onDrop, goal, scrubbed, lastX, lastY, label }

  function startDrag(e, icon, onDrop, goal, label) {
    endDrag();   // not hideTool: a missed drop puts the tool back on the stage
    var ghost = el("div", "touch-ghost", icon);
    body.appendChild(ghost);
    drag = { ghost: ghost, onDrop: onDrop, goal: goal || "stage", scrubbed: 0, lastX: e.clientX, lastY: e.clientY, label: label };
    moveGhost(e.clientX, e.clientY);
    container.classList.add("touch-drop-target");
    window.addEventListener("pointermove", onDragMove, { passive: false });
    window.addEventListener("pointerup", onDragEnd);
    window.addEventListener("pointercancel", cancelDrag);
    haptic("light");
  }

  function moveGhost(x, y) { drag.ghost.style.transform = "translate(" + (x - 24) + "px," + (y - 56) + "px)"; }

  function onDragMove(e) {
    if (!drag) { return; }
    e.preventDefault();
    moveGhost(e.clientX, e.clientY);
    if (drag.goal === "scrub" && inRect(e.clientX, e.clientY, stageRect(), 0)) {
      var dx = e.clientX - drag.lastX;
      var dy = e.clientY - drag.lastY;
      drag.scrubbed += Math.sqrt(dx * dx + dy * dy);
      if (drag.scrubbed > 200) {
        var done = drag.onDrop;
        endDrag();
        done();
        return;
      }
    }
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
  }

  function onDragEnd(e) {
    if (!drag) { return; }
    var x = e.clientX;
    var y = e.clientY;
    var d = drag;
    if (d.goal === "scrub") {
      // Let go before the mess is gone: put the sponge back down to try again
      endDrag();
      showHint("Keep scrubbing - rub the sponge back and forth");
      return;
    }
    var ok = d.goal === "pet" ? inRect(x, y, petRect(), 30) : inRect(x, y, stageRect(), 0);
    endDrag();
    if (ok) { d.onDrop(x, y); }
    else {
      feedback("error");
      showHint(d.goal === "pet" ? "Drop it on your pet" : "Drop it on the stage");
    }
  }

  function endDrag() {
    if (!drag) { return; }
    drag.ghost.remove();
    drag = null;
    container.classList.remove("touch-drop-target");
    window.removeEventListener("pointermove", onDragMove);
    window.removeEventListener("pointerup", onDragEnd);
    window.removeEventListener("pointercancel", cancelDrag);
  }
  function cancelDrag() { endDrag(); hideTool(); }

  function dropMeal() {
    $("btn-feed-meal").click();
    feedback("eat");
  }

  function dropSnack(x) {
    var floor = ui.floorSnacks();
    if (floor.count >= floor.cap) { feedback("error"); shake(); toast("There's no room on the floor for another snack."); return; }
    ui.placeSnackAt(toCanvasX(x));
    $("btn-feed-snack").click();
    feedback("eat");
  }

  function giveMedicine() {
    hideTool();
    $("btn-medicine").click();
    feedback("eat");
  }

  // While the pet is sick, the pill waits on the stage: drag it onto the pet.
  function renderPill() {
    var s = lastState;
    var want = !!(s && s.sick && !s.sleeping && !s.paused && active() && onGameScreen() && !gameVisible() &&
      !btnState("btn-medicine").disabled);
    if (want && !tool && !drag) { startTool("💊", "Your pet is sick: drag the pill onto it", "pet", giveMedicine, "pill"); }
    else if (!want && tool && tool.dataset.kind === "pill") { hideTool(); }
  }

  // A care tool (sponge, pill): it waits on the stage until picked up. The
  // sponge goes after 20 s; the sickness pill (kind "pill") stays until cured.
  var tool = null;
  function startTool(icon, text, goal, onDone, kind) {
    hideTool();
    tool = el("button", "touch-tool", icon);
    if (kind) { tool.dataset.kind = kind; }
    tool.setAttribute("aria-label", text + ". Drag it, or tap to use it straight away.");
    container.appendChild(tool);
    showHint(text);
    tool.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      e.stopPropagation();
      var t = tool;
      t.classList.add("hidden");
      startDrag(e, icon, function () { hideTool(); onDone(); }, goal);
      // Back on the stage if the drag doesn't finish the job
      var restore = function () { if (tool === t && !drag) { t.classList.remove("hidden"); } window.removeEventListener("pointerup", restore); };
      window.addEventListener("pointerup", restore);
    });
    tool.addEventListener("click", function (e) {
      if (e.detail !== 0) { return; }   // keyboard or switch access
      hideTool();
      onDone();
    });
    clearTimeout(toolTimer);
    if (!kind) { toolTimer = setTimeout(hideTool, 20000); }
  }
  var toolTimer = null;
  function hideTool() { if (tool) { tool.remove(); tool = null; } }

  // ── Hints, hearts, shake ─────────────────────────────────────────────────

  var hintTimer = null;
  function showHint(text) {
    hint.textContent = text;
    hint.classList.remove("hidden");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { hint.classList.add("hidden"); }, 2500);
  }

  function hearts(x, y) {
    if (prefs().reducedMotion) { return; }
    var r = container.getBoundingClientRect();
    for (var i = 0; i < 4; i++) {
      var h = el("span", "touch-heart", "♥");
      h.style.left = (x - r.left - 6 + (i - 1.5) * 10) + "px";
      h.style.top = (y - r.top - 10) + "px";
      h.style.animationDelay = (i * 90) + "ms";
      container.appendChild(h);
      setTimeout(function (n) { return function () { n.remove(); }; }(h), 1400);
    }
  }

  function shake() {
    container.classList.remove("touch-shake");
    void container.offsetWidth;
    container.classList.add("touch-shake");
  }

  // ── Touching the stage: rub to pat, tap to react, swipe minigames ────────

  var PAT_COOLDOWN_MS = 2500;
  var lastPatAt = 0;
  var pokes = [];
  var lastGrumpyAt = 0;
  var stroke = null;   // { points, startX, startY, startT, onPet, patted }

  function pat(x, y) {
    if (patOff()) { feedback("error"); toast(patOff()); return; }
    lastPatAt = Date.now();
    ui.send({ command: "pat" });
    feedback("pat");
    var r = petRect();
    if (typeof x !== "number" && r) { x = (r.left + r.right) / 2; y = r.top; }
    if (typeof x === "number") { hearts(x, y); }
  }

  function gameVisible() { return !$("game-panels").classList.contains("hidden"); }

  /** The two-choice minigame buttons a swipe stands in for, by panel. */
  var SWIPES = {
    "mg-left-right": { left: "btn-lr-left", right: "btn-lr-right" },
    "mg-hl":         { up: "btn-hl-higher", down: "btn-hl-lower" },
    "mg-coin-flip":  { left: "btn-cf-heads", right: "btn-cf-tails" },
    "mg-fetch":      { left: "btn-fetch-left", right: "btn-fetch-right" },
    "mg-blackjack":  { up: "btn-bj-hit", down: "btn-bj-stand" },
    "mg-tug":        { left: "btn-tug-pull", right: "btn-tug-hold" },
    "mg-boxing":     { up: "btn-box-jab", left: "btn-box-dodge", right: "btn-box-dodge" },
    "mg-laser":      { up: "btn-laser-pounce", down: "btn-laser-pounce" },
  };

  function swipeGame(dir) {
    var panels = Object.keys(SWIPES);
    for (var i = 0; i < panels.length; i++) {
      var p = $(panels[i]);
      if (!p || p.classList.contains("hidden")) { continue; }
      var id = SWIPES[panels[i]][dir];
      var b = id && $(id);
      if (b && !b.disabled) { b.click(); haptic("light"); return true; }
    }
    return false;
  }

  container.addEventListener("pointerdown", function (e) {
    if (!active() || drag || e.target === tool || e.target === cord || cord.contains(e.target)) { return; }
    stroke = { points: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }], startX: e.clientX, startY: e.clientY,
               startT: e.timeStamp, onPet: inRect(e.clientX, e.clientY, petRect(), 16), patted: false };
    try { container.setPointerCapture(e.pointerId); } catch (err) { /* old WebView */ }
  });

  container.addEventListener("pointermove", function (e) {
    if (!stroke) { return; }
    stroke.points.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    if (stroke.points.length > 80) { stroke.points.shift(); }
    if (gameVisible() || stroke.patted) { return; }
    if (inRect(e.clientX, e.clientY, petRect(), 24)) { stroke.onPet = true; }
    if (stroke.onPet && isRub(stroke.points) && Date.now() - lastPatAt > PAT_COOLDOWN_MS) {
      stroke.patted = true;
      pat(e.clientX, e.clientY);
    }
  });

  container.addEventListener("pointerup", function (e) {
    var s = stroke;
    stroke = null;
    if (!s) { return; }
    var dx = e.clientX - s.startX;
    var dy = e.clientY - s.startY;
    if (gameVisible()) {
      var dir = swipeDirection(dx, dy, 40);
      if (dir) { swipeGame(dir); }
      return;
    }
    if (s.patted || !isTap(dx, dy, e.timeStamp - s.startT)) { return; }
    if (!inRect(e.clientX, e.clientY, petRect(), 28)) { return; }
    // A poke: hop and look; too many and the pet gets cross for a bit
    var now = Date.now();
    pokes.push(now);
    pokes = pokes.filter(function (t) { return now - t <= 3000; });
    if (tooManyPokes(pokes, now, 5, 3000) && now - lastGrumpyAt > 5000) {
      lastGrumpyAt = now;
      ui.react("grumpy");
      feedback("error");
      return;
    }
    if (now - lastGrumpyAt < 5000) { return; }   // still cross: ignores you
    ui.react("look", toCanvasX(e.clientX));
    ui.react("hop");
    feedback("poke");
  });
  container.addEventListener("pointercancel", function () { stroke = null; });

  // ── The lamp cord: pull down to sleep or wake ────────────────────────────

  var cordPull = null;
  cord.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    e.stopPropagation();
    cordPull = { y: e.clientY, pulled: false };
    try { cord.setPointerCapture(e.pointerId); } catch (err) { /* old WebView */ }
  });
  cord.addEventListener("pointermove", function (e) {
    if (!cordPull) { return; }
    var dy = Math.max(0, Math.min(48, e.clientY - cordPull.y));
    cord.style.setProperty("--pull", dy + "px");
    if (dy >= 36 && !cordPull.pulled) { cordPull.pulled = true; haptic("light"); }
  });
  function releaseCord() {
    if (!cordPull) { return; }
    var pulled = cordPull.pulled;
    cordPull = null;
    cord.style.setProperty("--pull", "0px");
    if (!pulled) { showHint("Pull the cord down to switch the light"); return; }
    var b = $("btn-sleep-wake");
    if (b.disabled) { feedback("error"); toast(b.title || "Not now"); return; }
    b.click();
    haptic("medium");
    blip("open");
  }
  cord.addEventListener("pointerup", releaseCord);
  cord.addEventListener("pointercancel", function () { cordPull = null; cord.style.setProperty("--pull", "0px"); });
  cord.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("btn-sleep-wake").click(); }
  });
  cord.tabIndex = 0;

  // ── Camera: a picture of the stage to share ──────────────────────────────

  function takePhoto() {
    var scale = 4;
    var name = (lastState && lastState.name) || "Codotchi";
    var pad = 14 * scale;
    var out = document.createElement("canvas");
    out.width = canvas.width * scale;
    out.height = canvas.height * scale + pad;
    var ctx = out.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#1e1e1e";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(canvas, 0, 0, out.width, canvas.height * scale);
    ctx.fillStyle = "#eeeeee";
    ctx.font = "bold " + (8 * scale) + "px monospace";
    ctx.textAlign = "center";
    ctx.fillText(name + " · Codotchi", out.width / 2, canvas.height * scale + 10 * scale);
    container.classList.remove("touch-flash");
    void container.offsetWidth;
    container.classList.add("touch-flash");
    feedback("shutter");
    var b = bridge();
    if (!b) { return; }
    var file = name.replace(/[^\w-]+/g, "_") + "-" + new Date().toISOString().slice(0, 10);
    b.sharePhoto(out.toDataURL("image/png"), file).then(function (ok) {
      if (!ok) { toast("Couldn't share the picture."); }
    });
  }

  // ── State: the thought bubble, the badge, the stat bars ──────────────────

  function applyPrefs(showLog, showStats) {
    body.classList.toggle("touch-show-log", !!showLog);
    body.classList.toggle("touch-show-stats", !!showStats);
  }

  var lastNeedKey = null;
  function renderNeed() {
    var need = active() && onGameScreen() && !gameVisible() ? needOf(lastState) : null;
    phoneBadge.classList.toggle("hidden", !need && $("proposal-bar").classList.contains("hidden"));
    if (!need) { thought.classList.add("hidden"); lastNeedKey = null; return; }
    thought.textContent = need.icon;
    thought.setAttribute("aria-label", need.text);
    thought.title = need.text;
    thought.classList.remove("hidden");
    if (need.key !== lastNeedKey) {
      lastNeedKey = need.key;
      thought.classList.remove("touch-pop");
      void thought.offsetWidth;
      thought.classList.add("touch-pop");
    }
    placeThought();
  }

  /** Keep the bubble over the pet's head as it walks. */
  function placeThought() {
    if (thought.classList.contains("hidden")) { return; }
    var r = petRect();
    var c = container.getBoundingClientRect();
    if (!r) { return; }
    var x = Math.max(4, Math.min(c.width - 40, r.right - c.left - 6));
    var y = Math.max(2, r.top - c.top - 38);
    thought.style.transform = "translate(" + x + "px," + y + "px)";
  }
  setInterval(function () { if (active()) { placeThought(); } }, 120);

  // A tapped thought bubble opens the tray (or game) that helps.
  thought.addEventListener("click", function () {
    var need = needOf(lastState);
    if (!need) { return; }
    var to = needTarget(need.key);
    if (to === "play") { ui.openGames(); return; }
    if (to) { openTray(to); } else { openPhone(); }
  });

  window.addEventListener("message", function (event) {
    var m = event.data;
    if (!m || m.type !== "stateUpdate") { return; }
    lastState = m.state || null;
    var p = prefs();
    applyPrefs(p.showLog, p.showStats);
    phoneBtn.classList.toggle("hidden", !active() || !onGameScreen());
    if (!active()) { closePhone(); hideTool(); }
    renderNeed();
    // Keep the tray and the app grid current (counts, disabled states).
    // sidebar.js renders the items list in this same message, so wait a beat.
    setTimeout(function () { renderTray(); renderPill(); }, 0);
    if (phoneOpen() && page === null) { showPage(null); }
    // The Log app goes when the log is on screen again (Settings)
    if (phoneOpen() && page === "log" && p.showLog) { showPage(null); }
  });

  // The screen can change without a state update (Menu, Continue)
  new MutationObserver(function () {
    var show = active() && onGameScreen();
    phoneBtn.classList.toggle("hidden", !show);
    if (!show) { closePhone(); hideTool(); closeTray(); }
    renderNeed();
  }).observe($("game-screen"), { attributes: true, attributeFilter: ["class"] });
  // A minigame hides the tray; it comes back when the game ends.
  new MutationObserver(function () { renderNeed(); renderTray(); }).observe($("game-panels"), { attributes: true, attributeFilter: ["class"] });

  window.touchUi = { open: openPhone, close: closePhone, isOpen: phoneOpen, openTray: openTray, closeTray: closeTray };
})();
