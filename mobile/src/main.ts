/**
 * main.ts: the page entry point. It wires MobileHost to Capacitor (storage and
 * the app lifecycle) and to the webview through hostShim.js.
 */

import { App } from "@capacitor/app";
import { Preferences } from "@capacitor/preferences";
import type { CommandMessage } from "./commandRouter.js";
import { MobileHost, type KeyValueStore } from "./mobileHost.js";

declare global {
  interface Window {
    __codotchiSend?: (msg: unknown) => void;
    /** sidebar.js: close the innermost open screen; false when nothing is open. */
    __codotchiHandleBack?: () => boolean;
  }
}

const store: KeyValueStore = {
  get: async (key) => (await Preferences.get({ key })).value,
  set: (key, value) => Preferences.set({ key, value }),
};

const host = new MobileHost({
  store,
  post: (message) => window.postMessage(message, "*"),
});

// MobileHost queues every operation, so messages sent while the save is still
// loading simply run after it. hostShim.js flushes anything posted before this.
void host.start();
window.__codotchiSend = (msg) => { void host.handleMessage(msg as CommandMessage); };
host.startTicker();

void App.addListener("appStateChange", ({ isActive }) => {
  void (isActive ? host.resume() : host.pause());
});

// Android Back: let the webview close menus and panels first; from the main
// pet screen, send the app to the background (like Home) rather than closing it.
void App.addListener("backButton", () => {
  if (window.__codotchiHandleBack?.() !== true) { void App.minimizeApp(); }
});
