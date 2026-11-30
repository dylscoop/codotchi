/**
 * main.ts: the page entry point. It wires MobileHost to Capacitor (storage and
 * the app lifecycle) and to the webview through hostShim.js.
 */

import { App } from "@capacitor/app";
import { Preferences } from "@capacitor/preferences";
import type { CommandMessage } from "./commandRouter.js";
import { MobileHost, type KeyValueStore } from "./mobileHost.js";

declare global {
  interface Window { __codotchiSend?: (msg: unknown) => void }
}

const store: KeyValueStore = {
  get: async (key) => (await Preferences.get({ key })).value,
  set: (key, value) => Preferences.set({ key, value }),
  remove: (key) => Preferences.remove({ key }),
};

const host = new MobileHost({
  store,
  post: (message) => window.postMessage(message, "*"),
});

void host.start().then(() => {
  // Attach after the first state is posted; hostShim.js flushes anything queued.
  window.__codotchiSend = (msg) => { void host.handleMessage(msg as CommandMessage); };
  host.startTicker();
});

void App.addListener("appStateChange", ({ isActive }) => {
  void (isActive ? host.resume() : host.pause());
});
