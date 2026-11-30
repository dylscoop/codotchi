/**
 * mobileHost.ts: the mobile app's host adapter. It has no Capacitor imports, so
 * tests can run it in Node with fake storage and a fake clock.
 *
 * Everything game-related comes from the shared core (synced into this folder
 * by scripts/sync-core.mjs): the router, the stateUpdate builder, the engine.
 * This file only does what a host must: storage, timers and message transport.
 */

import {
  type PetState,
  type HighScore,
  type TrainerProgress,
  tick,
  catchUp,
  serialiseState,
  deserialiseState,
  deserialiseTrainer,
  bossAccessFor,
  MOBILE_GAME_CONFIG,
  TICK_INTERVAL_SECONDS,
} from "./gameEngine.js";
import { routeCommand, type CommandMessage } from "./commandRouter.js";
import { buildStateUpdate, buildNoGameUpdate, type HostFeatures } from "./stateView.js";
import { type Afterlife, EMPTY_AFTERLIFE, parseAfterlife } from "./afterlife.js";

/** No leaderboard (no key ships in the app), no token cost, no coding achievements. */
export const MOBILE_HOST_FEATURES: HostFeatures = { tokenCost: false, leaderboard: false, codingAchievements: false };

/** Storage keys. Values are JSON strings. */
export const KEYS = {
  state: "codotchi.state.v1",
  highScore: "codotchi.highScore.v1",
  afterlife: "codotchi.afterlife.v1",
  trainer: "codotchi.trainer.v1",
} as const;

/** Async key-value storage: Capacitor Preferences on a device, a Map in tests. */
export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface MobileHostDeps {
  store: KeyValueStore;
  /** Send a message to the webview (window.postMessage on a device). */
  post(message: Record<string, unknown>): void;
  now?: () => number;
}

interface SavedState { state: Record<string, unknown>; savedAt: number }

const AFTERLIFE_NAME = "Afterlife";
const DEFAULT_PET_NAME = "Codotchi";

function parseJson(raw: string | null): unknown {
  if (raw === null) { return null; }
  try { return JSON.parse(raw); } catch { return null; }
}

export class MobileHost {
  private state: PetState | null = null;
  private highScore: HighScore | null = null;
  private afterlife: Afterlife = EMPTY_AFTERLIFE;
  private trainer: TrainerProgress | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private readonly now: () => number;

  constructor(private readonly deps: MobileHostDeps) {
    this.now = deps.now ?? Date.now;
  }

  /** The current pet (for tests and, later, the widget snapshot). */
  get pet(): PetState | null { return this.state; }

  /** Load everything, apply decay for the time the app was closed, and show it. */
  async start(): Promise<void> {
    const { store } = this.deps;
    const [rawState, rawHigh, rawAfterlife, rawTrainer] = await Promise.all([
      store.get(KEYS.state), store.get(KEYS.highScore), store.get(KEYS.afterlife), store.get(KEYS.trainer),
    ]);
    this.highScore = (parseJson(rawHigh) as HighScore | null) ?? null;
    this.afterlife = parseAfterlife(parseJson(rawAfterlife));
    const trainer = parseJson(rawTrainer);
    this.trainer = trainer === null ? null : deserialiseTrainer(trainer);
    const saved = parseJson(rawState) as SavedState | null;
    if (saved !== null && typeof saved.state === "object" && saved.state !== null) {
      this.state = { ...catchUp(deserialiseState(saved.state), saved.savedAt, this.now()), events: [] };
      await this.save();
    }
    this.broadcast();
  }

  /** The app came back to the foreground: catch up from the last save. */
  async resume(): Promise<void> {
    await this.start();
    this.startTicker();
  }

  /** The app is going to the background: save and stop ticking. */
  async pause(): Promise<void> {
    this.stopTicker();
    await this.save();
  }

  startTicker(): void {
    if (this.timer !== undefined) { return; }
    this.timer = setInterval(() => { void this.runTick(); }, TICK_INTERVAL_SECONDS * 1_000);
  }

  stopTicker(): void {
    if (this.timer !== undefined) { clearInterval(this.timer); this.timer = undefined; }
  }

  /** One game step. "Idle" on mobile means the app is closed, so a tick is never idle. */
  async runTick(): Promise<void> {
    if (this.state === null) { return; }
    this.state = tick(this.state, false, false, MOBILE_GAME_CONFIG, this.now());
    await this.save();
    this.broadcast();
  }

  /** A message from the webview (hostShim.js → window.__codotchiSend). */
  async handleMessage(message: CommandMessage): Promise<void> {
    const result = routeCommand(this.state, message, {
      bossAccess: () => bossAccessFor(false, false, false),
      characterPasscode: () => "",
      loadTrainer: () => this.trainer,
      afterlife: {
        load: () => this.afterlife,
        save: (a) => {
          this.afterlife = a;
          void this.deps.store.set(KEYS.afterlife, JSON.stringify(a));
        },
      },
    });
    switch (result.kind) {
      case "ignored":
        return;
      case "no_game":
        this.broadcast();
        return;
      case "state":
        this.state = result.next;
        await this.save();
        this.broadcast();
        return;
      case "host":
        // Only the high score lives with this host. Leaderboard and token-cost
        // commands don't exist on mobile (their buttons are hidden), so they're ignored.
        if (message.command === "reset_high_score") {
          this.highScore = null;
          await this.deps.store.remove(KEYS.highScore);
          this.broadcast();
        }
        return;
    }
  }

  private async save(): Promise<void> {
    if (this.state === null) { return; }
    const saved: SavedState = { state: serialiseState(this.state), savedAt: this.now() };
    await this.deps.store.set(KEYS.state, JSON.stringify(saved));
    // Kept outside the pet too, as in VS Code, so a new game keeps trainer progress.
    await this.deps.store.set(KEYS.trainer, JSON.stringify(this.state.trainer));
    this.trainer = this.state.trainer;
  }

  private broadcast(): void {
    if (this.state === null) {
      this.deps.post(buildNoGameUpdate({
        highScore: this.highScore,
        afterlife: this.afterlife,
        afterlifeName: AFTERLIFE_NAME,
        unlockedCharacter: null,
        defaultPetName: DEFAULT_PET_NAME,
        hostFeatures: MOBILE_HOST_FEATURES,
      }));
      return;
    }
    this.deps.post(buildStateUpdate(this.state, {
      highScore: this.highScore,
      devMode: false,
      unlockedCharacter: null,
      defaultPetName: DEFAULT_PET_NAME,
      levelsEnabled: false,
      bossAccess: bossAccessFor(false, false, false),
      socialEnabled: false,
      afterlife: this.afterlife,
      afterlifeName: AFTERLIFE_NAME,
      hostFeatures: MOBILE_HOST_FEATURES,
    }));
  }
}
