/**
 * mobileHost.ts: the mobile app's host adapter. It has no Capacitor imports, so
 * tests can run it in Node with fake storage and a fake clock.
 *
 * Everything game-related comes from the shared core (synced into this folder
 * by scripts/sync-core.mjs): the router, the stateUpdate builder, the engine.
 * This file only does what a host must: storage, timers and message transport.
 *
 * Two rules keep the pet consistent:
 *  - Every operation (start, resume, pause, tick, message) runs through one
 *    queue, so an async save or load never interleaves with another change.
 *  - Storage is read once, at start. After that the in-memory pet is the
 *    truth; resume catches it up in memory from the last save.
 */

import {
  type PetState,
  type HighScore,
  type TrainerProgress,
  tick,
  catchUpOffline,
  addPhoneSleepDay,
  PHONE_MEDICINE_DOSES_TO_CURE,
  phoneSleepDayCooldownMs,
  serialiseState,
  deserialiseState,
  deserialiseTrainer,
  MOBILE_GAME_CONFIG,
  TICK_INTERVAL_SECONDS,
} from "./gameEngine.js";
import { routeCommand, type CommandMessage } from "./commandRouter.js";
import { buildStateUpdate, buildNoGameUpdate, type HostFeatures, type LeaderboardView } from "./stateView.js";
import { sealSerialisedState, verifySeal } from "./integrity.js";
import { type Afterlife, EMPTY_AFTERLIFE, parseAfterlife } from "./afterlife.js";
import {
  type MobileSettings,
  DEFAULT_SETTINGS,
  devModeOn,
  gameConfigFor,
  bossAccessForSettings,
  unlockedCharacterFor,
} from "./settings.js";

/** The leaderboard (leaderboard.ts; the build injects the key), but no token cost or coding achievements. */
export const MOBILE_HOST_FEATURES: HostFeatures = {
  tokenCost: false, leaderboard: true, codingAchievements: false, touchUi: true,
  medicineDosesToCure: PHONE_MEDICINE_DOSES_TO_CURE,
};

/** The phone's features for these settings: "Classic buttons" turns the touch layout off. */
export function mobileHostFeatures(s: MobileSettings): HostFeatures {
  return { ...MOBILE_HOST_FEATURES, touchUi: !s.classicButtons };
}

/** The one storage key: the whole save is written as a single JSON document. */
export const SAVE_KEY = "codotchi.save";

/** Bump when the SaveFile shape changes; load() migrates older schemas. */
export const SAVE_SCHEMA = 1;

/**
 * Everything the app persists, written in one go so it can never be half
 * saved. `savedAt` and `writerId` follow the IDEs' shared state file, ready
 * for Gist sync with the IDE pet later.
 */
export interface SaveFile {
  schema: number;
  savedAt: number;
  /** Random per install: which device wrote this save. */
  writerId: string;
  pet: Record<string, unknown> | null;
  /** Kept outside the pet too, as in VS Code, so a new game keeps trainer progress. */
  trainer: unknown;
  afterlife: Afterlife;
  highScore: HighScore | null;
  /** When the user last did something with the pet here (ms): Sync's "played with last". 0 if never. */
  playedAt: number;
  /** When going to sleep last added a day (ms), for the cooldown. 0 if never. */
  sleepDayAt: number;
  /**
   * The leaderboard seal of `pet` (integrity.ts sealSerialisedState), as the
   * IDEs' state file has. A wrong seal marks the pet "tampered"; none (a save
   * from before 1.2.4) marks it "unverified", which can still be submitted.
   */
  seal?: string;
}

/** Before "Bring to phone" replaces the pet, the save is copied to this prefix + the time (ms). */
export const BACKUP_KEY_PREFIX = "codotchi.save.backup.";
/** The list of backup keys, oldest first. */
export const BACKUP_INDEX_KEY = "codotchi.save.backups";
/** How many backups are kept. */
export const MAX_BACKUPS = 3;

/** While the app is open, save at least this often (plus after every action and on pause). */
export const TICK_SAVE_INTERVAL_MS = 30_000;

/** Async key-value storage: Capacitor Preferences on a device, a Map in tests. */
export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export interface MobileHostDeps {
  store: KeyValueStore;
  /** Send a message to the webview (window.postMessage on a device). */
  post(message: Record<string, unknown>): void;
  now?: () => number;
  /** Makes a writerId on first run. */
  newId?: () => string;
  /** The current settings (read on every use, so changes apply at once). */
  settings?: () => MobileSettings;
  /** Called after every save, e.g. to refresh the home-screen widget. */
  onSaved?: (pet: PetState | null, savedAt: number) => void;
  /** The app went to the background and has saved: schedule notifications for the closed time. */
  onBackground?: (pet: PetState | null, savedAt: number) => void;
  /** The app is open again (cold start or resume): cancel those notifications. */
  onForeground?: () => void;
  /** The Sync button's label ("Sync with VS Code"), or "" to hide it (not linked). */
  syncLabel?: () => string;
  /** The Sync button was pressed (main.ts runs runPhoneSync). */
  onSyncLink?: () => void;
  /** The GitHub leaderboard (leaderboard.ts PhoneLeaderboard). Without it the commands are ignored. */
  leaderboard?: MobileLeaderboard;
}

/** What MobileHost needs from the leaderboard (leaderboard.ts PhoneLeaderboard). */
export interface MobileLeaderboard {
  view(state: PetState): LeaderboardView;
  /** A webview leaderboard command; false when it isn't one. */
  handle(command: string, state: PetState | null): boolean;
  /** The pet just went deathless: take its run off the board. */
  withdraw(state: PetState): Promise<void>;
  /** The pet just died: offer to submit it if it was on the live board. */
  offerSubmit(state: PetState): Promise<void>;
}


function randomId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/** Parse a stored save, or null if it's missing or unreadable. */
export function parseSaveFile(raw: string | null): SaveFile | null {
  if (raw === null) { return null; }
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return null; }
  if (typeof data !== "object" || data === null) { return null; }
  const d = data as Partial<SaveFile>;
  if (d.schema !== SAVE_SCHEMA) { return null; }
  return {
    schema: SAVE_SCHEMA,
    savedAt: typeof d.savedAt === "number" ? d.savedAt : 0,
    writerId: typeof d.writerId === "string" ? d.writerId : "",
    pet: typeof d.pet === "object" && d.pet !== null ? d.pet : null,
    trainer: d.trainer ?? null,
    afterlife: parseAfterlife(d.afterlife),
    highScore: d.highScore ?? null,
    playedAt: typeof d.playedAt === "number" && Number.isFinite(d.playedAt) ? d.playedAt : 0,
    sleepDayAt: typeof d.sleepDayAt === "number" && Number.isFinite(d.sleepDayAt) ? d.sleepDayAt : 0,
    ...(typeof d.seal === "string" ? { seal: d.seal } : {}),
  };
}

export class MobileHost {
  private state: PetState | null = null;
  private highScore: HighScore | null = null;
  private afterlife: Afterlife = EMPTY_AFTERLIFE;
  private trainer: TrainerProgress | null = null;
  private writerId = "";
  private lastSavedAt = 0;
  private playedAt = 0;
  private sleepDayAt = 0;
  private started = false;
  private timer: ReturnType<typeof setInterval> | undefined;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly now: () => number;

  constructor(private readonly deps: MobileHostDeps) {
    this.now = deps.now ?? Date.now;
  }

  /** The current pet (for tests and the widget snapshot). */
  get pet(): PetState | null { return this.state; }
  /** When the save was last written (ms). */
  get savedAt(): number { return this.lastSavedAt; }
  /** This install's id (the save's writerId): the leaderboard's live petRunId. */
  get installId(): string { return this.writerId; }
  /** When the user last did something with the pet here (ms), 0 if never. */
  get lastPlayedAt(): number { return this.playedAt; }

  private get settings(): MobileSettings {
    return this.deps.settings?.() ?? DEFAULT_SETTINGS;
  }

  /** Settings changed: show the pet again with them (the engine uses them from the next tick). */
  refresh(): Promise<void> {
    return this.enqueue(() => {
      if (this.state !== null) { this.state = { ...this.state, events: [] }; }
      this.broadcast();
    });
  }

  /** Run `fn` after every earlier operation has finished. */
  private enqueue<T>(fn: () => Promise<T> | T): Promise<T> {
    const run = this.queue.then(fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  /** Cold start: load the save, catch up for the time the app was closed, show it. */
  start(): Promise<void> {
    return this.enqueue(async () => {
      const save = parseSaveFile(await this.deps.store.get(SAVE_KEY));
      this.writerId = save?.writerId || (this.deps.newId ?? randomId)();
      this.highScore = save?.highScore ?? null;
      this.afterlife = save?.afterlife ?? EMPTY_AFTERLIFE;
      this.trainer = save?.trainer ? deserialiseTrainer(save.trainer) : null;
      this.state = save?.pet ? verifySeal(deserialiseState(save.pet), save.seal) : null;
      this.lastSavedAt = save?.savedAt ?? 0;
      this.playedAt = save?.playedAt ?? 0;
      this.sleepDayAt = save?.sleepDayAt ?? 0;
      this.started = true;
      this.deps.onForeground?.();
      await this.catchUpAndShow();
    });
  }

  /** Back in the foreground: catch up in memory from the save made on pause. */
  resume(): Promise<void> {
    return this.enqueue(async () => {
      if (!this.started) { return; }
      this.deps.onForeground?.();
      await this.catchUpAndShow();
      this.startTicker();
    });
  }

  /** Going to the background: stop ticking and save. */
  pause(): Promise<void> {
    this.stopTicker();
    return this.enqueue(async () => {
      await this.save();
      if (this.started) { this.deps.onBackground?.(this.state, this.lastSavedAt); }
    });
  }

  startTicker(): void {
    if (this.timer !== undefined) { return; }
    this.timer = setInterval(() => { void this.runTick(); }, TICK_INTERVAL_SECONDS * 1_000);
  }

  stopTicker(): void {
    if (this.timer !== undefined) { clearInterval(this.timer); this.timer = undefined; }
  }

  /** One game step. "Idle" on mobile means the app is closed, so a tick is never idle. */
  runTick(): Promise<void> {
    return this.enqueue(async () => {
      if (this.state === null) { return; }
      // MOBILE_GAME_CONFIG is the base; the user's settings (attention calls,
      // developer mode) are applied on top, as in the IDE.
      const before = this.state;
      this.state = tick(this.state, false, false, { ...MOBILE_GAME_CONFIG, ...gameConfigFor(this.settings) }, this.now());
      this.sleepDay(before);
      this.died(before);
      if (this.now() - this.lastSavedAt >= TICK_SAVE_INTERVAL_MS) { await this.save(); }
      this.broadcast();
    });
  }

  /** A message from the webview (hostShim.js → window.__codotchiSend). */
  handleMessage(message: CommandMessage): Promise<void> {
    return this.enqueue(async () => {
      const result = routeCommand(this.state, message, {
        bossAccess: () => bossAccessForSettings(this.settings),
        characterPasscode: () => this.settings.characterPasscode,
        medicineDosesToCure: () => PHONE_MEDICINE_DOSES_TO_CURE,
        loadTrainer: () => this.trainer,
        afterlife: {
          load: () => this.afterlife,
          // Saved with everything else below.
          save: (a) => { this.afterlife = a; },
        },
      });
      switch (result.kind) {
        case "ignored":
          return;
        case "no_game":
          await this.save();
          this.broadcast();
          return;
        case "state": {
          const before = this.state;
          this.state = result.next;
          this.sleepDay(before);
          this.died(before);
          this.playedAt = this.now();
          await this.save();
          this.broadcast();
          if (result.withdrawLeaderboard) { void this.deps.leaderboard?.withdraw(result.next); }
          return;
        }
        case "host":
          // The high score, Sync and the leaderboard live with this host. Token
          // cost doesn't exist on mobile (its button is hidden), so it's ignored.
          if (message.command === "sync_link") { this.deps.onSyncLink?.(); return; }
          if (this.deps.leaderboard?.handle(message.command, this.state)) { return; }
          if (message.command === "reset_high_score") {
            this.highScore = null;
            if (this.state !== null) { this.state = { ...this.state, events: [] }; }
            await this.save();
            this.broadcast();
          }
          return;
      }
    });
  }

  /**
   * "Bring to phone" (link step 4b): replace the phone pet with a copy of an
   * IDE pet. The current save is backed up first (BACKUP_KEY_PREFIX + time, the
   * newest MAX_BACKUPS kept). The copy keeps the pet's leaderboard status, and is
   * caught up with the phone offline rule from when the IDE saved it. The IDE
   * pet itself is never touched. Resolves false if the pet can't be read.
   */
  /** `from` (the IDE's sync host) adds a "was updated from VS Code" line to the log. */
  adoptPet(serialisedPet: Record<string, unknown>, ideSavedAt: number, idePlayedAt?: number, from?: string): Promise<boolean> {
    return this.enqueue(async () => {
      if (typeof serialisedPet !== "object" || serialisedPet === null) { return false; }
      let pet: PetState;
      try { pet = deserialiseState(serialisedPet); } catch { return false; }
      if (!pet.alive) { return false; }
      await this.backUp();
      this.state = { ...pet, events: [] };
      this.lastSavedAt = Math.min(Number.isFinite(ideSavedAt) ? ideSavedAt : this.now(), this.now());
      // The copy was last played with in the IDE, not here: a Sync right after keeps it.
      this.playedAt = typeof idePlayedAt === "number" && Number.isFinite(idePlayedAt) ? idePlayedAt : this.lastSavedAt;
      this.state = catchUpOffline(this.state, this.lastSavedAt, this.now());
      if (from) { this.state = { ...this.state, events: [...this.state.events, "synced_from_" + from] }; }
      await this.save();
      this.broadcast();
      return true;
    });
  }

  /** The keys of the saved backups, oldest first. */
  async backupKeys(): Promise<string[]> {
    try {
      const keys = JSON.parse((await this.deps.store.get(BACKUP_INDEX_KEY)) ?? "[]") as unknown;
      return Array.isArray(keys) ? keys.filter((k): k is string => typeof k === "string") : [];
    } catch { return []; }
  }

  private async backUp(): Promise<void> {
    if (this.started) { await this.save(); }
    const raw = await this.deps.store.get(SAVE_KEY);
    if (raw === null || raw === "") { return; }
    const key = `${BACKUP_KEY_PREFIX}${this.now()}`;
    await this.deps.store.set(key, raw);
    const keys = [...(await this.backupKeys()).filter((k) => k !== key), key];
    // KeyValueStore has no delete: old backups are emptied.
    for (const old of keys.splice(0, Math.max(0, keys.length - MAX_BACKUPS))) { await this.deps.store.set(old, ""); }
    await this.deps.store.set(BACKUP_INDEX_KEY, JSON.stringify(keys));
  }

  /**
   * The pet just went to sleep with the app open: add a game day (core
   * addPhoneSleepDay), at most once per phoneSleepDayCooldownMs. A break nap
   * doesn't count.
   */
  private sleepDay(before: PetState | null): void {
    const s = this.state;
    if (before === null || s === null || before.sleeping || !s.sleeping || s.breakNapTicksRemaining > 0) { return; }
    if (this.sleepDayAt > 0 && this.now() - this.sleepDayAt < phoneSleepDayCooldownMs(s)) { return; }
    const aged = addPhoneSleepDay(s);
    if (aged !== s) { this.state = aged; this.sleepDayAt = this.now(); }
  }

  /**
   * Apply the phone offline rule (core projectOffline) since the last save,
   * save, and show the result. A closed app is deep idle: stats fall slowly to
   * the idle floor and the pet doesn't age.
   */
  private async catchUpAndShow(): Promise<void> {
    if (this.state !== null) {
      // Events from catch-up (e.g. auto_woke_up) are fresh, so they're shown.
      this.state = catchUpOffline(this.state, this.lastSavedAt, this.now());
      await this.save();
    }
    this.broadcast();
  }

  /** The pet died on this step: a live-board pet is offered for submission. */
  private died(before: PetState | null): void {
    const s = this.state;
    if (before === null || s === null || !before.alive || s.alive) { return; }
    void this.deps.leaderboard?.offerSubmit(s);
  }

  private async save(): Promise<void> {
    if (this.state !== null) { this.trainer = this.state.trainer; }
    const savedAt = this.now();
    const file: SaveFile = {
      schema: SAVE_SCHEMA,
      savedAt,
      writerId: this.writerId,
      pet: null,
      trainer: this.trainer,
      afterlife: this.afterlife,
      highScore: this.highScore,
      playedAt: this.playedAt,
      sleepDayAt: this.sleepDayAt,
    };
    if (this.state !== null) {
      const pet = serialiseState(this.state) as Record<string, unknown>;
      file.pet = pet;
      file.seal = sealSerialisedState(pet);
    }
    await this.deps.store.set(SAVE_KEY, JSON.stringify(file));
    this.lastSavedAt = savedAt;
    this.deps.onSaved?.(this.state, savedAt);
  }

  private broadcast(): void {
    const s = this.settings;
    const character = unlockedCharacterFor(s);
    if (this.state === null) {
      this.deps.post(buildNoGameUpdate({
        highScore: this.highScore,
        afterlife: this.afterlife,
        afterlifeName: s.afterlifeName,
        unlockedCharacter: character.spriteType,
        defaultPetName: character.defaultName,
        hostFeatures: mobileHostFeatures(s),
      }));
      return;
    }
    this.deps.post(buildStateUpdate(this.state, {
      highScore: this.highScore,
      devMode: devModeOn(s),
      unlockedCharacter: character.spriteType,
      defaultPetName: character.defaultName,
      levelsEnabled: s.enableLevels,
      bossAccess: bossAccessForSettings(s),
      socialEnabled: devModeOn(s) && s.devModeSocial,
      syncLabel: this.deps.syncLabel?.() ?? "",
      ...(this.deps.leaderboard ? { leaderboard: this.deps.leaderboard.view(this.state) } : {}),
      afterlife: this.afterlife,
      afterlifeName: s.afterlifeName,
      hostFeatures: mobileHostFeatures(s),
    }));
  }
}
