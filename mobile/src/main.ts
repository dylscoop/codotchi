/**
 * main.ts: the page entry point. It wires MobileHost to Capacitor (storage,
 * the app lifecycle, the widget plugin) and to the webview through hostShim.js.
 */

import { App } from "@capacitor/app";
import { Preferences } from "@capacitor/preferences";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Share } from "@capacitor/share";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Capacitor, registerPlugin } from "@capacitor/core";
import type { CommandMessage } from "./commandRouter.js";
import { type PetState, serialiseState } from "./gameEngine.js";
import { MobileHost, type KeyValueStore } from "./mobileHost.js";
import { type MobileSettings, parseSettings, displayAttributes, widgetOptionsFor, devModeOn, SETTINGS_KEY, SETTINGS_MIRROR_KEY } from "./settings.js";
import { PhoneLeaderboard, type PhoneLeaderboardFetch } from "./leaderboard.js";
import { SettingsPanel } from "./settingsPanel.js";
import { buildWidgetSnapshot, widgetLookKey } from "./widget.js";
import { WidgetArtist } from "./widgetArt.js";
import { planNotifications, ALL_NOTIFICATION_IDS } from "./notifications.js";
import { PhoneLink, PhonePublisher, runPhoneSync, parseLinkStore, LINK_KEY } from "./link.js";
import { LinkPanel } from "./linkPanel.js";
import {
  type FetchFn, SYNC_HOST_NAMES, SYNC_PULL_INTERVAL_MS, SYNC_PULL_MIN_GAP_MS, autoSyncDue, syncPlayedAt,
} from "./phoneLink.js";
import type { PhoneSyncDeps } from "./link.js";

declare global {
  interface Window {
    __codotchiSend?: (msg: unknown) => void;
    /** sidebar.js: close the innermost open screen; false when nothing is open. */
    __codotchiHandleBack?: () => boolean;
    /** What touchUi.js (the phone's touch layer) needs from the app. */
    __codotchiTouch?: TouchBridge;
  }
}

/** Kept in step with the bridge touchUi.js calls. */
interface TouchBridge {
  settings(): { showStats: boolean; showLog: boolean; haptics: boolean; sounds: boolean; reducedMotion: boolean };
  haptic(kind: "light" | "medium" | "heavy" | "success" | "error"): void;
  /** Share a PNG data URL (the pet photo); false if sharing isn't possible. */
  sharePhoto(dataUrl: string, name: string): Promise<boolean>;
  openSettings(): void;
  openIdePets(): void;
  toast(text: string): void;
}

interface CodotchiWidgetPlugin { update(options: { snapshot: string }): Promise<void> }
/** Native on Android (CodotchiWidgetPlugin.java); calls just fail in a browser. */
const CodotchiWidget = registerPlugin<CodotchiWidgetPlugin>("CodotchiWidget");

const store: KeyValueStore = {
  get: async (key) => (await Preferences.get({ key })).value,
  set: (key, value) => Preferences.set({ key, value }),
};

// ── Settings: Preferences is the truth; boot.ts reads a localStorage copy at load.

function readMirror(): MobileSettings {
  try { return parseSettings(JSON.parse(window.localStorage.getItem(SETTINGS_MIRROR_KEY) ?? "null")); }
  catch { return parseSettings(null); }
}
function writeMirror(s: MobileSettings): void {
  try { window.localStorage.setItem(SETTINGS_MIRROR_KEY, JSON.stringify(s)); } catch { /* boot uses defaults */ }
}

/** What boot.ts drew this page with. */
const bootSettings = readMirror();
let settings = bootSettings;

async function loadSettings(): Promise<void> {
  let stored: MobileSettings;
  try { stored = parseSettings(JSON.parse((await store.get(SETTINGS_KEY)) ?? "null")); } catch { return; }
  settings = stored;
  writeMirror(stored);
  // The copy was out of date (e.g. web storage was cleared): redraw once with the real settings.
  if (JSON.stringify(displayAttributes(stored)) !== JSON.stringify(displayAttributes(bootSettings))) {
    window.location.reload();
  }
}

// ── Widget: just the pet, walking about (widget.ts, widgetArt.ts).

const widgetArtist = new WidgetArtist();
let lastWidgetLook = "";
function updateWidget(pet: PetState | null, savedAt: number): void {
  const snapshot = buildWidgetSnapshot(pet, savedAt, widgetArtist.art(pet, settings), widgetOptionsFor(settings));
  // A push re-sends every pose, so only push when the widget would look different.
  const look = widgetLookKey(snapshot);
  if (look === lastWidgetLook) { return; }
  lastWidgetLook = look;
  CodotchiWidget.update({ snapshot: JSON.stringify(snapshot) }).catch(() => { /* no widget support (browser) */ });
}

// ── Notifications: planned on the way to the background, cancelled on the way back.

const CANCEL_ALL = ALL_NOTIFICATION_IDS.map((id) => ({ id }));

function cancelNotifications(): void {
  LocalNotifications.cancel({ notifications: CANCEL_ALL }).catch(() => { /* browser */ });
}

async function scheduleNotifications(pet: PetState | null, savedAt: number): Promise<void> {
  const plan = planNotifications(pet, savedAt, settings);
  try {
    await LocalNotifications.cancel({ notifications: CANCEL_ALL });
    if (plan.length === 0 || (await LocalNotifications.checkPermissions()).display !== "granted") { return; }
    await LocalNotifications.schedule({
      notifications: plan.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        schedule: { at: new Date(n.atMs), allowWhileIdle: true },
        smallIcon: "ic_stat_codotchi",
        iconColor: "#E8A33D",
      })),
    });
  } catch { /* browser, or the OS refused */ }
}

/** Android 13+ asks once; the answer is remembered by the OS. */
function askForNotifications(): void {
  if (!settings.notifyLowStats && !settings.notifyCheckIn) { return; }
  LocalNotifications.checkPermissions()
    .then((p) => (p.display === "prompt" || p.display === "prompt-with-rationale" ? LocalNotifications.requestPermissions() : p))
    .catch(() => { /* browser */ });
}

// ── The host

// The link with the IDEs. fetch is native on a device (CapacitorHttp in
// capacitor.config.ts), so github.com's device flow works.
const phoneLink = new PhoneLink({
  fetch: window.fetch.bind(window) as unknown as FetchFn,
  store,
  onSignedIn: () => { void leaderboard.signedIn(); },
});

/** Open a web page: the phone's browser on a device, a new tab in a desktop browser. */
function openUrl(url: string): void {
  if (Capacitor.isNativePlatform()) { window.location.href = url; } else { window.open(url, "_blank"); }
}

// The GitHub leaderboard (leaderboard.ts), with the phone's GitHub sign-in.
// The build sets __CODOTCHI_VERSION__ (scripts/build.mjs, from the APK version).
declare const __CODOTCHI_VERSION__: string;
const leaderboard: PhoneLeaderboard = new PhoneLeaderboard({
  store,
  fetch: window.fetch.bind(window) as unknown as PhoneLeaderboardFetch,
  token: async () => parseLinkStore(await store.get(LINK_KEY))?.token ?? null,
  startSignIn: () => { toast("Sign in with GitHub to use the leaderboard."); linkPanel.openSignIn(); },
  post: (message) => window.postMessage(message, "*"),
  refresh: () => { void host.refresh(); },
  confirm: async (text) => window.confirm(text),
  confirmName: async (name) => window.prompt(`Type your pet's name to submit it: ${name}`) === name,
  toast: (text) => toast(text),
  openUrl,
  devMode: () => devModeOn(settings),
  petRunId: (): string => host.installId,
  clientVersion: __CODOTCHI_VERSION__,
  now: () => Date.now(),
});
// A pet on the live board is pushed every LIVE_PUSH_INTERVAL_MS while the app is open.
setInterval(() => { if (appActive && host.pet !== null) { void leaderboard.pushLive(host.pet); } }, 60_000);
// While signed in, the phone pet goes to codotchi-phone.json in the sync gist (link step 4b).
const publisher = new PhonePublisher({ publish: (pet, savedAt, playedAt) => phoneLink.publishPhonePet(pet, savedAt, playedAt) });
/** The phone's "played with last" for Sync; a save from before Sync falls back to its save time. */
const phonePlayedAt = (): number | undefined => host.lastPlayedAt || undefined;

// ── Sync with the linked IDE pet (link.ts runPhoneSync): the copy played with last wins.

let syncLabel = "";
/** Show "Sync with VS Code" (or PyCharm) under the pet while an IDE pet is linked. */
async function refreshSyncLabel(): Promise<void> {
  const linked = await phoneLink.linkedHost().catch(() => null);
  const next = linked === null ? "" : `Sync with ${SYNC_HOST_NAMES[linked]}`;
  if (next !== syncLabel) { syncLabel = next; void host.refresh(); }
}

/** A short message over the app, gone after a few seconds. */
function toast(text: string): void {
  const t = document.createElement("div");
  t.className = "mobile-toast";
  t.setAttribute("role", "status");
  t.textContent = text;
  t.style.cssText = "position:fixed;left:16px;right:16px;bottom:calc(24px + env(safe-area-inset-bottom));z-index:1000;" +
    "padding:12px 14px;border-radius:10px;background:#2b2b2b;color:#eee;font:inherit;box-shadow:0 4px 16px rgba(0,0,0,.5)";
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 6000);
}

let syncing = false;
/** What Sync (pressed or automatic) needs from the app. */
function syncDeps(): PhoneSyncDeps {
  return {
    link: phoneLink,
    local: () => ({ pet: host.pet === null ? null : serialiseState(host.pet), savedAt: host.savedAt, playedAt: phonePlayedAt() }),
    phonePetName: () => (host.pet?.alive ? host.pet.name : null),
    adopt: (pet, savedAt, playedAt, from) => host.adoptPet(pet, savedAt, playedAt, from),
    sendNow: () => {
      if (host.pet !== null) { publisher.saved(serialiseState(host.pet), host.savedAt, phonePlayedAt()); }
      return publisher.flush();
    },
    confirmReplace: async (ide) => window.confirm(
      `Your phone pet isn't ${ide.name} from ${ide.hostName}. Bring ${ide.name} to the phone instead? ` +
      "Your phone pet is backed up first."),
  };
}

async function syncNow(): Promise<void> {
  if (syncing) { return; }
  syncing = true;
  toast("Syncing…");
  try {
    const r = await runPhoneSync(syncDeps());
    document.querySelectorAll(".mobile-toast").forEach((t) => t.remove());
    if (r.kind === "not_linked") { toast("Pick the IDE pet to sync with on the IDE pets screen."); linkPanel.open(); return; }
    toast(r.message);
    if (r.kind === "error" && r.signedOut) { await refreshSyncLabel(); }
  } finally {
    syncing = false;
  }
}

// Auto-sync (Settings → IDE link): quietly run Sync at start-up, on resume and
// every SYNC_PULL_INTERVAL_MS while the app is open. It only acts when the linked
// IDE copy was played with later (backing up the phone pet first).
let lastAutoSyncMs = 0;
let appActive = true;
async function autoSync(gapMs: number): Promise<void> {
  if (!settings.autoSync || syncing || !appActive || !autoSyncDue(Date.now(), lastAutoSyncMs, gapMs)) { return; }
  lastAutoSyncMs = Date.now();
  syncing = true;
  try {
    const r = await runPhoneSync(syncDeps(), true);
    if (r.kind === "done" && r.changed && r.message) { toast(r.message); }
    if (r.kind === "error" && r.signedOut) { await refreshSyncLabel(); }
  } catch { /* quiet: the Sync button shows errors */ } finally {
    syncing = false;
  }
}
setInterval(() => { void autoSync(SYNC_PULL_INTERVAL_MS - 5_000); }, SYNC_PULL_INTERVAL_MS);

const host = new MobileHost({
  store,
  post: (message) => window.postMessage(message, "*"),
  settings: () => settings,
  onSaved: (pet, savedAt) => {
    updateWidget(pet, savedAt);
    publisher.saved(pet === null ? null : serialiseState(pet), savedAt, phonePlayedAt());
  },
  onBackground: (pet, savedAt) => {
    void scheduleNotifications(pet, savedAt);
    void publisher.flush();
  },
  onForeground: cancelNotifications,
  syncLabel: () => syncLabel,
  onSyncLink: () => { void syncNow(); },
  leaderboard,
});

const panel = new SettingsPanel({
  get: () => settings,
  set: (next) => {
    settings = next;
    writeMirror(next);
    void store.set(SETTINGS_KEY, JSON.stringify(next));
    void host.refresh();
    updateWidget(host.pet, Date.now()); // the Widget settings show at once
    askForNotifications();
  },
  ideLinked: () => phoneLink.isSignedIn(),
  openIdeLink: () => linkPanel.open(),
});
// "IDE pets": view the IDE pets (step 4a) and bring a copy to the phone (step 4b).
const linkPanel = new LinkPanel({
  link: phoneLink,
  // On a device, navigating to an outside URL opens the phone's browser.
  openUrl,
  phonePetName: () => (host.pet?.alive ? host.pet.name : null),
  adopt: (p) => host.adoptPet(p.pet, p.savedAt, syncPlayedAt(p), p.host),
  sync: () => syncNow(),
  onLinkChanged: () => { void refreshSyncLabel(); },
});
// Added first, so each ends up after its Settings link.
linkPanel.addEntryAfter(document.getElementById("btn-new-game"));
linkPanel.addEntryAfter(document.getElementById("btn-view-afterlife"));
panel.addEntryAfter(document.getElementById("btn-new-game"));
panel.addEntryAfter(document.getElementById("btn-view-afterlife"));

// ── The touch layer's bridge (touchUi.js): settings, haptics, sharing, host screens.

const IMPACT = { light: ImpactStyle.Light, medium: ImpactStyle.Medium, heavy: ImpactStyle.Heavy } as const;

window.__codotchiTouch = {
  settings: () => ({ showStats: settings.showStats, showLog: settings.showLog, haptics: settings.haptics, sounds: settings.sounds, reducedMotion: settings.reducedMotion }),
  haptic: (kind) => {
    if (!settings.haptics || !Capacitor.isNativePlatform()) { return; }
    const p = kind === "success" ? Haptics.notification({ type: NotificationType.Success })
      : kind === "error" ? Haptics.notification({ type: NotificationType.Error })
      : Haptics.impact({ style: IMPACT[kind] });
    p.catch(() => { /* no vibrator */ });
  },
  sharePhoto: async (dataUrl, name) => {
    const data = dataUrl.slice(dataUrl.indexOf(",") + 1);
    try {
      if (Capacitor.isNativePlatform()) {
        const file = await Filesystem.writeFile({ path: `${name}.png`, data, directory: Directory.Cache });
        await Share.share({ title: name, files: [file.uri] });
        return true;
      }
      // A browser: download the picture instead.
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `${name}.png`;
      a.click();
      return true;
    } catch {
      return false; // cancelled, or no share target
    }
  },
  openSettings: () => panel.open(),
  openIdePets: () => linkPanel.open(),
  toast,
};

// MobileHost queues every operation, so messages sent while the save is still
// loading simply run after it. hostShim.js flushes anything posted before this.
void loadSettings().then(() => leaderboard.load()).then(() => { askForNotifications(); return host.start(); }).then(() => refreshSyncLabel()).then(() => autoSync(0));
window.__codotchiSend = (msg) => { void host.handleMessage(msg as CommandMessage); };
host.startTicker();

void App.addListener("appStateChange", ({ isActive }) => {
  appActive = isActive;
  void (isActive ? host.resume().then(() => autoSync(SYNC_PULL_MIN_GAP_MS)) : host.pause());
  if (isActive) { void linkPanel.refresh(); }
});

// Android Back: close Settings, then let the webview close menus and panels;
// from the main pet screen, send the app to the background rather than closing it.
void App.addListener("backButton", () => {
  if (panel.isOpen) { panel.close(); return; }
  if (linkPanel.isOpen) { linkPanel.close(); return; }
  if (window.__codotchiHandleBack?.() !== true) { void App.minimizeApp(); }
});
