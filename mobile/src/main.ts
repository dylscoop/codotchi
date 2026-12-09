/**
 * main.ts: the page entry point. It wires MobileHost to Capacitor (storage,
 * the app lifecycle, the widget plugin) and to the webview through hostShim.js.
 */

import { App } from "@capacitor/app";
import { Preferences } from "@capacitor/preferences";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Capacitor, registerPlugin } from "@capacitor/core";
import type { CommandMessage } from "./commandRouter.js";
import { type PetState, serialiseState } from "./gameEngine.js";
import { MobileHost, type KeyValueStore } from "./mobileHost.js";
import { type MobileSettings, parseSettings, displayAttributes, SETTINGS_KEY, SETTINGS_MIRROR_KEY } from "./settings.js";
import { SettingsPanel } from "./settingsPanel.js";
import { buildWidgetSnapshot, widgetActionFromUrl } from "./widget.js";
import { planNotifications, NOTIFICATION_IDS } from "./notifications.js";
import { PhoneLink, PhonePublisher } from "./link.js";
import { LinkPanel } from "./linkPanel.js";
import type { FetchFn } from "./phoneLink.js";

declare global {
  interface Window {
    __codotchiSend?: (msg: unknown) => void;
    /** sidebar.js: close the innermost open screen; false when nothing is open. */
    __codotchiHandleBack?: () => boolean;
  }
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

// ── Widget snapshot: the pet stage picture, scaled down for the widget.

function stagePicture(): string {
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

let lastPicture = "";
function updateWidget(pet: PetState | null, savedAt: number): void {
  // The canvas may not show the new state yet; the picture refreshes on the next save.
  lastPicture = stagePicture() || lastPicture;
  const snapshot = buildWidgetSnapshot(pet, savedAt, lastPicture);
  CodotchiWidget.update({ snapshot: JSON.stringify(snapshot) }).catch(() => { /* no widget support (browser) */ });
}

// ── Notifications: planned on the way to the background, cancelled on the way back.

const ALL_NOTIFICATION_IDS = Object.values(NOTIFICATION_IDS).map((id) => ({ id }));

function cancelNotifications(): void {
  LocalNotifications.cancel({ notifications: ALL_NOTIFICATION_IDS }).catch(() => { /* browser */ });
}

async function scheduleNotifications(pet: PetState | null, savedAt: number): Promise<void> {
  const plan = planNotifications(pet, savedAt, settings);
  try {
    await LocalNotifications.cancel({ notifications: ALL_NOTIFICATION_IDS });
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
const phoneLink = new PhoneLink({ fetch: window.fetch.bind(window) as unknown as FetchFn, store });
// While signed in, the phone pet goes to codotchi-phone.json in the sync gist (link step 4b).
const publisher = new PhonePublisher({ publish: (pet, savedAt) => phoneLink.publishPhonePet(pet, savedAt) });

const host = new MobileHost({
  store,
  post: (message) => window.postMessage(message, "*"),
  settings: () => settings,
  onSaved: (pet, savedAt) => {
    updateWidget(pet, savedAt);
    publisher.saved(pet === null ? null : serialiseState(pet), savedAt);
  },
  onBackground: (pet, savedAt) => {
    void scheduleNotifications(pet, savedAt);
    void publisher.flush();
  },
  onForeground: cancelNotifications,
});

const panel = new SettingsPanel({
  get: () => settings,
  set: (next) => {
    settings = next;
    writeMirror(next);
    void store.set(SETTINGS_KEY, JSON.stringify(next));
    void host.refresh();
    askForNotifications();
  },
});
// "IDE pets": view the IDE pets (step 4a) and bring a copy to the phone (step 4b).
const linkPanel = new LinkPanel({
  link: phoneLink,
  // On a device, navigating to an outside URL opens the phone's browser.
  openUrl: (url) => { if (Capacitor.isNativePlatform()) { window.location.href = url; } else { window.open(url, "_blank"); } },
  phonePetName: () => (host.pet?.alive ? host.pet.name : null),
  adopt: (p) => host.adoptPet(p.pet, p.savedAt),
});
// Added first, so each ends up after its Settings link.
linkPanel.addEntryAfter(document.getElementById("btn-new-game"));
linkPanel.addEntryAfter(document.getElementById("btn-view-afterlife"));
panel.addEntryAfter(document.getElementById("btn-new-game"));
panel.addEntryAfter(document.getElementById("btn-view-afterlife"));

// MobileHost queues every operation, so messages sent while the save is still
// loading simply run after it. hostShim.js flushes anything posted before this.
void loadSettings().then(() => { askForNotifications(); return host.start(); });
window.__codotchiSend = (msg) => { void host.handleMessage(msg as CommandMessage); };
host.startTicker();

// ── Widget buttons open the app with an action URL.

function runWidgetAction(url: string | undefined): void {
  const action = widgetActionFromUrl(url);
  if (action !== null) { void host.handleMessage(action); }
}
void App.getLaunchUrl().then((launch) => runWidgetAction(launch?.url)).catch(() => { /* browser */ });
void App.addListener("appUrlOpen", ({ url }) => runWidgetAction(url));

void App.addListener("appStateChange", ({ isActive }) => {
  void (isActive ? host.resume() : host.pause());
  if (isActive) { void linkPanel.refresh(); }
});

// Android Back: close Settings, then let the webview close menus and panels;
// from the main pet screen, send the app to the background rather than closing it.
void App.addListener("backButton", () => {
  if (panel.isOpen) { panel.close(); return; }
  if (linkPanel.isOpen) { linkPanel.close(); return; }
  if (window.__codotchiHandleBack?.() !== true) { void App.minimizeApp(); }
});
