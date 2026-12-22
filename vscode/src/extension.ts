/**
 * extension.ts
 *
 * Extension activation entry point.
 *
 * On activation:
 *   1. Loads persisted PetState (or prompts for a new game via the sidebar).
 *   2. Applies offline decay for the time elapsed since last save.
 *   3. Registers the SidebarProvider, StatusBarManager, EventsManager,
  *      and the `codotchi.newGame` / `codotchi.openPanel` commands.
 *   4. Starts the periodic tick timer (every TICK_INTERVAL_SECONDS seconds).
 *
 * On deactivation: saves state and disposes all resources.
 */

import * as vscode from "vscode";
import * as fs from "fs";
import {
  PetState,
  HighScore,
  GameConfig,
  applyOfflineDecay,
  buildGameConfig,
  isDevModeActive,
  isDeathlessPet,
  progressionMessage,
  tick,
  TICK_INTERVAL_SECONDS,
} from "./gameEngine";
import { SidebarProvider } from "./sidebarProvider";
import { StatusBarManager } from "./statusBar";
import { catFarewell } from "./statusBarText";
import { anotherWindowOwnsTick } from "./tickLease";
import { EventsManager } from "./events";
import { SpritePreviewPanel } from "./spritePreviewPanel";
import { getCustomCharacterByPasscode, getCustomCharacterBySpriteType } from "./customCharacters";
import { cravingItemFor } from "./cravingItem";
import { giftFor } from "./giftItem";
import { CriticalStatTracker, evaluateCriticalStats, sendOsNotification } from "./criticalStatNotifier";
import { attentionCallTypeForEvent, shouldDismissAttention } from "./attentionNotification";
import type { AttentionCallType } from "./gameEngine";
import { settleBeforeNewPet } from "./afterlife";
import {
  saveState,
  loadState,
  elapsedSecondsSinceLastSave,
  clearState,
  loadHighScore,
  saveHighScore,
  clearHighScore,
  loadAfterlife,
  saveAfterlife,
  getActiveStatePath,
  copySharedToWorkspace,
  migrateStateFolder,
  readStateFileStamp,
  WRITER_ID,
} from "./persistence";
import { serialiseState, deserialiseState } from "./gameEngine";
import { PhoneLinkPublisher } from "./phoneLinkPublisher";
import {
  PHONE_LINK_SCOPE, SYNC_PULL_INTERVAL_MS, SYNC_PULL_MIN_GAP_MS, autoSyncDue, syncAutoAskText, syncAutoText,
  syncPlayedAt, syncResultText, type FetchFn,
} from "./phoneLink";
import { checkPhoneSync, phoneSyncErrorText } from "./phoneSync";

const TICK_INTERVAL_MS: number = TICK_INTERVAL_SECONDS * 1_000;

/** Read the current characterPasscode setting and return the unlocked spriteType, or null. */
function getUnlockedCharacter(): string | null {
  const cfg = vscode.workspace.getConfiguration("codotchi");
  const passcode = cfg.get<string>("characterPasscode", "");
  return getCustomCharacterByPasscode(passcode)?.spriteType ?? null;
}

/** Return the defaultName for the currently configured custom character, or "Codotchi". */
function getDefaultPetName(): string {
  const cfg = vscode.workspace.getConfiguration("codotchi");
  const passcode = cfg.get<string>("characterPasscode", "");
  return getCustomCharacterByPasscode(passcode)?.defaultName ?? "Codotchi";
}

let currentState: PetState | null = null;
let currentHighScore: HighScore | null = null;
let sidebar: SidebarProvider | undefined;
let statusBar: StatusBarManager | undefined;
let eventsManager: EventsManager | undefined;
let tickTimer: ReturnType<typeof setInterval> | undefined;

/** Timestamp of the last detected IDE activity (keystroke, cursor, focus). */
let lastActivityMs: number = Date.now();

/**
 * Timestamp of the last tick in which the pet was in deep idle.
 * Used to enforce a re-entry grace period: after the user returns from
 * deep idle (e.g. after locking the screen), the pet stays protected for
 * DEEP_IDLE_REENTRY_GRACE_MS before full active decay resumes.
 */
let lastDeepIdleTickMs: number = 0;

/** Grace period (ms) after exiting deep idle before full active decay resumes. */
const DEEP_IDLE_REENTRY_GRACE_MS = 60_000;

/** Timestamp of the last "pet needs rescue while idle" notification, so it can repeat. */
let lastRescueNotifyMs = 0;

/**
 * The events array we last fired toasts for. The sidebar re-broadcasts the
 * current state (live-progress toggle, live push, sign-in) with the last
 * tick's events still on it, so toasts only fire for an events array not seen yet.
 */
let lastNotifiedEvents: readonly string[] | null = null;

/** How often to re-fire the rescue notification while the sick/losing-health-while-idle condition persists. */
const RESCUE_NOTIFY_REPEAT_MS = 5 * 60_000;

/** Per-stat timestamps of the last desktop notification for a critical stat. */
let criticalStatTracker: CriticalStatTracker = {};

/**
 * The attention-call notification on screen, if any. It's a progress
 * notification (plain toasts can't be closed from code), held open until
 * `close` resolves — once the call is answered, expires, is replaced, or
 * ATTENTION_NOTIFY_HIDE_MS passes.
 */
let shownAttention: { type: AttentionCallType; close: () => void } | null = null;

/** How long (ms) an attention-call popup stays on screen before hiding itself. */
const ATTENTION_NOTIFY_HIDE_MS = 10_000;

function closeAttentionNotification(): void {
  shownAttention?.close();
  shownAttention = null;
}

function showAttentionNotification(type: AttentionCallType, message: string): void {
  closeAttentionNotification();
  void vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title: message, cancellable: true },
    (_progress, cancel) => new Promise<void>((resolve) => {
      let hideTimer: ReturnType<typeof setTimeout> | undefined;
      const finish = (): void => {
        if (hideTimer !== undefined) { clearTimeout(hideTimer); hideTimer = undefined; }
        resolve();
      };
      const entry = { type, close: finish };
      shownAttention = entry;
      // Hide the popup after a short while; the call itself stays active.
      hideTimer = setTimeout(() => {
        if (shownAttention === entry) { shownAttention = null; }
        finish();
      }, ATTENTION_NOTIFY_HIDE_MS);
      cancel.onCancellationRequested(() => {
        if (shownAttention === entry) { shownAttention = null; }
        finish();
      });
    }),
  );
}

/**
 * Activate the extension.
 *
 * @param context - The VS Code extension context.
 */
export function activate(context: vscode.ExtensionContext): void {
  // Migrate state file from old gotchi/ folder to codotchi/ on first run.
  migrateStateFolder();

  statusBar = new StatusBarManager();

  // "Link with the phone app" (off by default): after each save, write the pet
  // to this IDE's file in the user's secret sync gist. Write-only; see
  // phoneLinkPublisher.ts. The GitHub session needs only the gist scope.
  const phoneLinkEnabled = (): boolean =>
    vscode.workspace.getConfiguration("codotchi").get<boolean>("phoneLink.enabled", false);
  const gistSession = (createIfNone: boolean): Thenable<vscode.AuthenticationSession | undefined> =>
    vscode.authentication.getSession("github", [PHONE_LINK_SCOPE], createIfNone ? { createIfNone: true } : { silent: true });
  const phoneLink = new PhoneLinkPublisher({
    host: "vscode",
    fetch: fetch as unknown as FetchFn,
    getToken: async () => {
      try { return (await gistSession(false))?.accessToken; } catch { return undefined; }
    },
    loadGistId: () => context.globalState.get<string>("phoneLinkGistId") ?? null,
    saveGistId: (id) => { void context.globalState.update("phoneLinkGistId", id); },
    onAuthFailure: () => {
      void vscode.window.showWarningMessage("Codotchi: the phone link's GitHub sign-in has expired.", "Sign in").then((choice) => {
        if (choice !== "Sign in") { return; }
        void vscode.authentication.getSession("github", [PHONE_LINK_SCOPE], { forceNewSession: true })
          .then(() => phoneLinkPublishNow(), () => undefined);
      });
    },
    userAgent: "Codotchi-VSCode",
  });
  // When the user last acted on the pet in this IDE (the Sync button's "played with last").
  const PLAYED_KEY = "phoneLinkPlayedAt";
  // Never unset: before the first action here it's stamped once, so a save or a Sync isn't
  // mistaken for play (the fallback to "saved" time keeps moving and always won).
  const playedAt = (): number => {
    const t = context.globalState.get<number>(PLAYED_KEY);
    if (typeof t === "number" && t > 0) { return t; }
    const now = Date.now();
    void context.globalState.update(PLAYED_KEY, now);
    return now;
  };
  const phoneLinkSaved = (state: PetState): void => {
    if (phoneLinkEnabled()) { phoneLink.onSaved(serialiseState(state) as Record<string, unknown>, Date.now(), playedAt()); }
  };
  const phoneLinkPublishNow = (): void => {
    if (phoneLinkEnabled() && currentState !== null) { phoneLinkSaved(currentState); void phoneLink.flush(); }
  };
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (!e.affectsConfiguration("codotchi.phoneLink.enabled")) { return; }
      reloadAndRefreshUI(); // show or hide the Sync button
      if (!phoneLinkEnabled()) { phoneLink.stop(); return; }
      // Turned on: sign in (gist scope only), then send the pet once.
      void gistSession(true).then(() => phoneLinkPublishNow(), () => {
        void vscode.window.showInformationMessage("Codotchi: linking with the phone app needs a GitHub sign-in. Nothing is sent until you sign in.");
      });
    })
  );

  /**
   * Fan out a state update to the sidebar, status bar, and persistence layer.
   *
   * @param state - The new pet state to broadcast.
   */
  function handleStateUpdate(state: PetState, isIdle: boolean = false): void {
    currentState = state;
    const freshEvents = state.events !== lastNotifiedEvents;
    lastNotifiedEvents = state.events;

    // Close the attention-call notification once its call is answered or expires
    if (shouldDismissAttention(shownAttention?.type ?? null, state.activeAttentionCall)) {
      closeAttentionNotification();
    }

    // Fire IDE notifications for attention call events (only when mechanic is enabled)
    const attentionCallsEnabled = vscode.workspace
      .getConfiguration("codotchi")
      .get<boolean>("enableAttentionCalls", true);
    if (attentionCallsEnabled && freshEvents) {
      const customChar = getCustomCharacterBySpriteType(state.spriteType);
      const patCall = customChar?.patCall;
      const cravingItem = cravingItemFor(state);
      const notificationMessages: Record<string, string> = {
        "attention_call_hunger":         `${state.name} is hungry!`,
        "attention_call_unhappiness":    `${state.name} is feeling sad!`,
        "attention_call_poop":           `${state.name} made a mess and wants you to clean it up!`,
        "attention_call_sick":           `${state.name} is sick!`,
        "attention_call_low_energy":     `${state.name} is exhausted!`,
        "attention_call_misbehaviour":   `${state.name} is misbehaving!`,
        "attention_call_gift":           (giftFor(state)?.message ?? customChar?.giftMessage ?? getCustomCharacterByPasscode(vscode.workspace.getConfiguration("codotchi").get<string>("characterPasscode", ""))?.giftMessage ?? `${state.name} brought you a gift!`).replace("__Name__", state.name),
        "attention_call_critical_health":`${state.name}'s health is critical!`,
        "attention_call_play":           `${state.name} wants to play a game!`,
        "attention_call_pat":            patCall ? patCall.call.replace("__Name__", state.name) : `${state.name} wants a pat!`,
        "attention_call_craving_meal":   `${state.name} is craving a meal!`,
        "attention_call_craving_snack":  `${state.name} is craving ${cravingItem ?? "a snack"}!`,
        "attention_call_break":          customChar?.breakNap?.call?.replace("__Name__", state.name) ?? "Time for a break! You've been coding for 30 minutes.",
        "break_nap_over":                customChar?.breakNap?.over.replace("__Name__", state.name) ?? `Break's over! ${state.name} is awake and ready to code.`,
      };
      for (const event of state.events) {
        const msg = notificationMessages[event];
        const callType = attentionCallTypeForEvent(event);
        if (msg && callType) {
          showAttentionNotification(callType, msg);
        } else if (msg) {
          void vscode.window.showWarningMessage(msg, "Open Codotchi").then((selection) => {
            if (selection === "Open Codotchi") {
              void vscode.commands.executeCommand("codotchiView.focus");
            }
          });
        }
      }
    }

    // Toast achievement unlocks and trainer level-ups
    if (freshEvents && vscode.workspace.getConfiguration("codotchi").get<boolean>("enableLevels", true)) {
      for (const event of state.events) {
        const msg = progressionMessage(event, state);
        if (msg) { void vscode.window.showInformationMessage(msg); }
      }
    }

    // Fire old-age natural-causes death notification; a cat moves on instead,
    // whatever the cause
    if (freshEvents && state.spriteType === "cat"
        && (state.events.includes("died") || state.events.includes("died_of_old_age"))) {
      void vscode.window.showWarningMessage(catFarewell(state.name, state.spawnedAt));
    } else if (freshEvents && state.events.includes("died_of_old_age")) {
      void vscode.window.showWarningMessage(
        `${state.name} has passed away of unforeseen natural causes due to old age.`
      );
    }

    // Sick or losing health while idle means the pet needs the user to come back
    // and rescue it. Escalate to error-level severity and keep re-firing every
    // RESCUE_NOTIFY_REPEAT_MS while the condition persists, so a toast the user
    // missed or dismissed doesn't leave them unaware the pet is at risk.
    const tookDamageThisTick = state.events.some((e) => e.endsWith("_damage"));
    if (state.alive && isIdle && (state.sick || tookDamageThisTick)) {
      const now = Date.now();
      if (now - lastRescueNotifyMs >= RESCUE_NOTIFY_REPEAT_MS) {
        lastRescueNotifyMs = now;
        void vscode.window.showErrorMessage(
          `${state.name} needs help and you're away — come back and rescue them!`,
          "Open Codotchi"
        ).then((selection) => {
          if (selection === "Open Codotchi") {
            void vscode.commands.executeCommand("codotchiView.focus");
          }
        });
      }
    } else {
      lastRescueNotifyMs = 0;
    }

    // Desktop (OS) notification when hunger, happiness or energy hits 0 or health
    // drops below 25, so a minimised IDE doesn't hide it. Independent of the
    // attention-call mechanic.
    if (vscode.workspace.getConfiguration("codotchi").get<boolean>("osNotifications", true)) {
      const result = evaluateCriticalStats(state, criticalStatTracker, Date.now());
      criticalStatTracker = result.tracker;
      if (result.message) {
        sendOsNotification("Codotchi", result.message);
      }
    } else {
      criticalStatTracker = {};
    }

    // Update high score when pet dies (suppressed in dev mode and for deathless pets — scores don't count)
    const cfg2 = vscode.workspace.getConfiguration("codotchi");
    const devModeActive =
      cfg2.get<boolean>("devModeEnabled", false) &&
      cfg2.get<string>("developerPasscode", "") === "1234";
    if (!state.alive && !devModeActive && !isDeathlessPet(state)) {
      // The engine records the death tick in state.diedAt and persists it, so
      // reloading the IDE doesn't move the death time forward.
      const diedAt = state.diedAt || Date.now();
      const elapsed = state.spawnedAt > 0 ? diedAt - state.spawnedAt : 0;
      const prevElapsed = currentHighScore
        ? currentHighScore.diedAt - currentHighScore.spawnedAt
        : -1;
      const isNewRecord =
        currentHighScore === null ||
        state.ageDays > currentHighScore.ageDays ||
        (state.ageDays === currentHighScore.ageDays && elapsed > prevElapsed);

      if (isNewRecord) {
        currentHighScore = {
          ageDays:   state.ageDays,
          name:      state.name,
          stage:     state.stage,
          petType:   state.petType,
          color:     state.color,
          spawnedAt: state.spawnedAt,
          diedAt,
        };
        saveHighScore(context, currentHighScore);
      }
      // Only on the tick the pet actually died, never on a later reload or
      // re-broadcast of an already-dead pet (each reload used to re-submit it).
      if (freshEvents && (state.events.includes("died") || state.events.includes("died_of_old_age"))) {
        // If the pet was on the live board, offer to submit the finished run; never submit without asking.
        const wasSubscribed = context.globalState.get<boolean>("leaderboardLiveSubscribed", false);
        if (wasSubscribed) { void sidebar?.offerLeaderboardSubmit(); }

        const cfg3 = vscode.workspace.getConfiguration("codotchi");
        const notifEnabled = cfg3.get<boolean>("leaderboard.autoRefresh", true);
        const notifShown = context.globalState.get<boolean>("leaderboardDeathNotifShown", false);
        if (notifEnabled && !notifShown) {
          void context.globalState.update("leaderboardDeathNotifShown", true);
          void vscode.window.showInformationMessage(
            "Your Codotchi died! The leaderboard link is on the death screen — the page auto-refreshes every hour.",
            "View Leaderboard",
            "Disable"
          ).then(choice => {
            if (choice === "View Leaderboard") {
              void vscode.env.openExternal(vscode.Uri.parse("https://dylscoop.github.io/codotchi/leaderboard/"));
            } else if (choice === "Disable") {
              void cfg3.update("leaderboard.autoRefresh", false, vscode.ConfigurationTarget.Global);
            }
          });
        }
      }
    }

    if (!saveState(context, state)) {
      // Another window/instance has a newer save of this pet — adopt it instead of rolling back.
      reloadAndRefreshUI();
      return;
    }
    phoneLinkSaved(state);
    sidebar?.postState(state, currentHighScore, devModeActive, getUnlockedCharacter(), getDefaultPetName());
    statusBar?.update(state);
    void vscode.commands.executeCommand("setContext", "codotchi:paused", state.paused);
  }

  // Activity callback — shared with SidebarProvider so sidebar button clicks
  // also reset the idle timer (BUGFIX-015).
  const markActivity = (): void => { lastActivityMs = Date.now(); };

  // Deep-idle callback — called when the sidebar panel is hidden so the pet
  // enters deep idle immediately on the next tick (no need to wait 10 minutes).
  // Sets lastActivityMs far enough in the past that isDeepIdle() is true on the
  // very next tick.  The 60-second re-entry grace period in runOneTick() then
  // softens the transition when the panel is re-opened.
  const markDeepIdle = (): void => {
    const cfg = vscode.workspace.getConfiguration("codotchi");
    const idleDeepThresholdMs = cfg.get<number>("idleDeepThresholdSeconds", 600) * 1_000;
    lastActivityMs = Date.now() - idleDeepThresholdMs;
  };

  // Reset high score callback — called when the player confirms the reset
  const onResetHighScore = (): void => {
    currentHighScore = null;
    clearHighScore(context);
    // Push a state update so the webview clears the high score display immediately
    const cfg3 = vscode.workspace.getConfiguration("codotchi");
    const devModeNow =
      cfg3.get<boolean>("devModeEnabled", false) &&
      cfg3.get<string>("developerPasscode", "") === "1234";
    if (currentState !== null) {
      sidebar?.postState(currentState, null, devModeNow, getUnlockedCharacter(), getDefaultPetName());
    } else {
      sidebar?.postNoGame(null);
    }
  };

  // Sidebar provider
  sidebar = new SidebarProvider(context, statusBar, handleStateUpdate, () => currentState, () => currentHighScore, markActivity, onResetHighScore, markDeepIdle);
  // "Sync with phone" (phoneSync.ts): the copy played with last wins.
  sidebar.syncLabel = () => (phoneLinkEnabled() ? "Sync with phone" : "");
  sidebar.onPlayed = () => { void context.globalState.update(PLAYED_KEY, Date.now()); };
  sidebar.onSyncLink = () => { void syncWithPhone(); };

  /**
   * Sync with the phone: compare this pet with the phone's copy. If the
   * phone's was played with later, take it (confirmed the first time, after a
   * backup of the state file), caught up with this IDE's offline rule from
   * when the phone saved it. Otherwise send this pet so the phone can take it.
   * A leaderboard pet asks first: the phone's copy is deathless, so it leaves the leaderboard.
   *
   * `auto` (auto-sync: start-up, focus, every SYNC_PULL_INTERVAL_MS) is quiet:
   * it never asks to sign in, shows nothing unless it took the phone's copy,
   * and the first take asks with a non-modal prompt instead of taking.
   */
  let syncInFlight = false;
  let lastAutoSyncMs = 0;
  /** The phone copy (its played-at) the first-time prompt was shown for, so it's asked once. */
  let autoAskedFor = 0;
  const autoSyncEnabled = (): boolean =>
    phoneLinkEnabled() && vscode.workspace.getConfiguration("codotchi").get<boolean>("phoneLink.autoSync", true);
  async function syncWithPhone(auto = false): Promise<void> {
    if (syncInFlight) {
      if (!auto) { void vscode.window.showInformationMessage("Codotchi: a sync is already running."); }
      return;
    }
    syncInFlight = true;
    try { await runPhoneSyncOnce(auto); } finally { syncInFlight = false; }
  }
  /** Auto-sync when it's due (`gapMs` since the last one) and turned on. */
  function autoSyncWithPhone(gapMs: number): void {
    if (!autoSyncEnabled() || !autoSyncDue(Date.now(), lastAutoSyncMs, gapMs)) { return; }
    lastAutoSyncMs = Date.now();
    void syncWithPhone(true);
  }
  async function runPhoneSyncOnce(auto: boolean): Promise<void> {
    const state = currentState;
    if (state === null || !state.alive) {
      if (!auto) { void vscode.window.showInformationMessage("Codotchi: there's no pet to sync. On the phone, open IDE pets to bring a pet there."); }
      return;
    }
    const session = await gistSession(!auto).then((s) => s, () => undefined);
    if (session === undefined) {
      if (!auto) { void vscode.window.showInformationMessage("Codotchi: " + phoneSyncErrorText("no_session")); }
      return;
    }
    const local = { pet: serialiseState(state) as Record<string, unknown>, savedAt: Date.now(), playedAt: playedAt() };
    const check = await checkPhoneSync({
      fetch: fetch as unknown as FetchFn,
      getToken: async () => session.accessToken,
      loadGistId: () => context.globalState.get<string>("phoneLinkGistId") ?? null,
      saveGistId: (id) => { void context.globalState.update("phoneLinkGistId", id); },
      userAgent: "Codotchi-VSCode",
    }, local);
    if (!check.ok) {
      if (!auto) { void vscode.window.showWarningMessage("Codotchi: " + phoneSyncErrorText(check.reason)); }
      return;
    }
    // Auto-sync only acts when the phone's copy is newer; the publisher sends ours.
    if (auto && check.decision !== "take") { return; }
    if (check.decision === "take" && check.phone !== null) {
      const phone = check.phone;
      if (!context.globalState.get<boolean>("phoneSyncConfirmed", false)) {
        const yes = "Use the phone's copy";
        if (auto) {
          // Ask once per phone copy, without blocking; accepting runs a normal Sync.
          if (autoAskedFor === syncPlayedAt(phone)) { return; }
          autoAskedFor = syncPlayedAt(phone);
          void vscode.window.showInformationMessage("Codotchi: " + syncAutoAskText(state.name, "the phone"), yes).then((pick) => {
            if (pick !== yes) { return; }
            void context.globalState.update("phoneSyncConfirmed", true).then(() => syncWithPhone());
          });
          return;
        }
        const pick = await vscode.window.showInformationMessage(
          `Replace ${state.name} in VS Code with the phone's copy? It was played with more recently. A backup of your save is kept.`,
          { modal: true }, yes);
        if (pick !== yes) { return; }
        void context.globalState.update("phoneSyncConfirmed", true);
      }
      let taken: PetState;
      try { taken = deserialiseState(phone.pet); } catch {
        if (!auto) { void vscode.window.showWarningMessage("Codotchi: the phone's copy couldn't be read. Nothing changed."); }
        return;
      }
      if (currentState !== state) {
        if (!auto) { void vscode.window.showInformationMessage("Codotchi: the pet changed while syncing. Press Sync again."); }
        return;
      }
      try {
        const file = getActiveStatePath();
        if (fs.existsSync(file)) { fs.copyFileSync(file, file + ".before-phone-sync"); }
      } catch { /* the rotating .bak files still hold the last saves */ }
      const elapsed = Math.max(0, (Date.now() - phone.savedAt) / 1000);
      await context.globalState.update(PLAYED_KEY, syncPlayedAt(phone));
      handleStateUpdate({ ...applyOfflineDecay(taken, elapsed), events: [] });
    }
    // Every outcome sends this IDE's pet now, a different pet included: it only writes
    // this IDE's own gist file, and it's how a new pet reaches the phone's IDE pets list.
    phoneLinkPublishNow();
    const shown = check.decision === "take" && currentState !== null ? currentState.name : state.name;
    void vscode.window.showInformationMessage("Codotchi: " + (auto
      ? syncAutoText(shown, "the phone")
      : syncResultText(check.decision, shown, "the phone", "ide")));
  }
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(SidebarProvider.VIEW_ID, sidebar),
    // Bring the editor-tab pet back after a window reload.
    vscode.window.registerWebviewPanelSerializer(SidebarProvider.EDITOR_PANEL_TYPE, {
      deserializeWebviewPanel: async (panel) => { sidebar?.attachEditorPanel(panel); },
    })
  );

  // Events manager (file saves → code activity reward)
  eventsManager = new EventsManager(context, handleStateUpdate, () => currentState);
  eventsManager.register();

  // Load persisted high score
  currentHighScore = loadHighScore(context);

  // Load persisted state and apply offline decay
  const savedData = loadState(context);
  if (savedData !== null) {
    const elapsed = elapsedSecondsSinceLastSave(context);
    const decayed = applyOfflineDecay(savedData, elapsed);
    handleStateUpdate(decayed);
  }
  // Auto-sync with the phone at start-up (quiet; acts only if the phone has a newer copy).
  autoSyncWithPhone(0);

  // Activity listeners — update lastActivityMs on any keyboard/cursor/focus event
  // so the idle detector knows the user is present.
  // Each trigger is individually configurable; aiMode suppresses the three events
  // that AI coding agents also fire (document changes, cursor movement, tab switches).
  context.subscriptions.push(
    vscode.window.onDidChangeTextEditorSelection(() => {
      const c = vscode.workspace.getConfiguration("codotchi");
      if (!c.get<boolean>("aiMode", false) && c.get<boolean>("idleResetOnCursorMovement", true)) {
        markActivity();
      }
    }),
    vscode.workspace.onDidChangeTextDocument(() => {
      const c = vscode.workspace.getConfiguration("codotchi");
      if (!c.get<boolean>("aiMode", false) && c.get<boolean>("idleResetOnDocumentChange", true)) {
        markActivity();
      }
    }),
    vscode.window.onDidChangeWindowState((e) => {
      if (e.focused) {
        const c = vscode.workspace.getConfiguration("codotchi");
        if (c.get<boolean>("idleResetOnWindowFocus", true)) {
          markActivity();
        }
        // Only reload from persistence if the ticker was stopped on focus-loss
        // (non-AI mode). In AI mode the in-memory state is already current.
        if (!c.get<boolean>("aiMode", false)) {
          reloadAndRefreshUI();
        }
        startTicker(); // no-op if already running (AI mode)
        autoSyncWithPhone(SYNC_PULL_MIN_GAP_MS);
      } else {
        if (currentState !== null) {
          // Save immediately on focus loss so that offline decay calculations
          // use an accurate timestamp when VS Code is reopened.
          if (saveState(context, currentState)) { phoneLinkSaved(currentState); void phoneLink.flush(); }
        }
        const c = vscode.workspace.getConfiguration("codotchi");
        if (!c.get<boolean>("aiMode", false)) {
          stopTicker();
        }
      }
    }),
    vscode.window.onDidChangeActiveTextEditor(() => {
      const c = vscode.workspace.getConfiguration("codotchi");
      if (!c.get<boolean>("aiMode", false) && c.get<boolean>("idleResetOnTabSwitch", true)) {
        markActivity();
      }
    }),
  );

  // --- Multi-window ticker helpers ---

  /** Run one game tick. Extracted so startTicker can reference it by name. */
  function runOneTick(): void {
    if (currentState === null) { return; }
    const cfg = vscode.workspace.getConfiguration("codotchi");
    // AI mode keeps every window ticking. If another window saved the pet
    // within the lease, follow its file instead of ticking a stale copy.
    if (cfg.get<boolean>("aiMode", false) &&
        anotherWindowOwnsTick(readStateFileStamp(), WRITER_ID, Date.now())) {
      reloadAndRefreshUI();
      return;
    }
    const idleThresholdMs = cfg.get<number>("idleThresholdSeconds", 120) * 1_000;
    const idleDeepThresholdMs = cfg.get<number>("idleDeepThresholdSeconds", 600) * 1_000;
    const idleMs = Date.now() - lastActivityMs;
    const idle = idleMs > idleThresholdMs;
    const rawDeepIdle = idleMs > idleDeepThresholdMs;

    // Refresh the deep-idle timestamp on every tick where the pet is deep idle.
    // When the user returns, the grace period counts from the last such tick,
    // keeping the pet protected for DEEP_IDLE_REENTRY_GRACE_MS (60 s) before
    // full active decay resumes.  This prevents the codotchi from dying moments
    // after the user unlocks their screen.
    if (rawDeepIdle) {
      lastDeepIdleTickMs = Date.now();
    }
    const inGracePeriod =
      lastDeepIdleTickMs > 0 &&
      Date.now() - lastDeepIdleTickMs < DEEP_IDLE_REENTRY_GRACE_MS;
    const deepIdle = rawDeepIdle || inGracePeriod;

    const devModeOn = isDevModeActive(cfg.get<boolean>("devModeEnabled", false), cfg.get<string>("developerPasscode", ""));
    const gameConfig: GameConfig = buildGameConfig({
      attentionCalls:         cfg.get<boolean>("enableAttentionCalls", true),
      attentionCallRate:      cfg.get<string>("attentionCallRate", "fast"),
      devMode:                devModeOn,
      devModeAgingMultiplier: cfg.get<number>("devModeAgingMultiplier", 10),
      devModeHealthFloor:     cfg.get<number>("devModeHealthFloor", 1),
      // Dev-mode preview until release (like codotchi.devModeBossBattle).
      socialEnabled:          devModeOn && cfg.get<boolean>("devModeSocial", false),
    });
    const next = tick(currentState, idle, deepIdle, gameConfig);
    handleStateUpdate(next, idle);
  }

  /** Start the periodic tick timer. No-op if already running. */
  function startTicker(): void {
    if (tickTimer !== undefined) { return; }
    tickTimer = setInterval(runOneTick, TICK_INTERVAL_MS);
  }

  /** Stop the periodic tick timer. */
  function stopTicker(): void {
    if (tickTimer !== undefined) {
      clearInterval(tickTimer);
      tickTimer = undefined;
    }
  }

  /**
   * Reload pet state from the shared file / globalState, apply offline decay,
   * and refresh the UI.
   * Called when this window gains focus so it picks up any state written by the
   * previously-focused (ticking) window.  Does NOT fire attention-call
   * notifications — those were already shown in the other window.
   *
   * BUGFIX-050: saveState() is intentionally NOT called here. An unfocused
   * window must not write to the shared file — doing so would reset its
   * localTimestamp (TIMESTAMP_KEY) to Date.now(), which makes
   * shared.savedAt < localTimestamp on the next fs.watch event, causing
   * loadState() to fall back to the stale local globalState copy instead of
   * the fresh shared file. The active ticker (focused window) is the sole
   * writer. In AI mode this function is never called (guarded in the
   * onDidChangeWindowState handler), so AI mode is unaffected.
   */
  function reloadAndRefreshUI(): void {
    const fresh = loadState(context);
    if (fresh === null) { return; }
    const elapsed = elapsedSecondsSinceLastSave(context);
    const decayed = applyOfflineDecay(fresh, elapsed);
    // Clear stale events — they were already displayed in the other window.
    const state: PetState = { ...decayed, events: [] };
    currentState = state;
    // Food counters are part of the shared state; refreshing never refills them.
    const cfg = vscode.workspace.getConfiguration("codotchi");
    const devModeActive =
      cfg.get<boolean>("devModeEnabled", false) &&
      cfg.get<string>("developerPasscode", "") === "1234";
    sidebar?.postState(state, currentHighScore, devModeActive, getUnlockedCharacter(), getDefaultPetName());
    statusBar?.update(state);
    // NOTE: saveState() deliberately omitted — see BUGFIX-050 above.
  }

  // Periodic tick — only the focused window ticks (unless AI mode is on).
  // In AI mode the ticker runs unconditionally so the pet advances while an
  // AI agent codes in the background with VS Code unfocused.
  // On focus gain, reloadAndRefreshUI() picks up state from the prior ticker
  // and startTicker() resumes the interval.  On focus loss, stopTicker() halts it.
  {
    const initCfg = vscode.workspace.getConfiguration("codotchi");
    if (vscode.window.state.focused || initCfg.get<boolean>("aiMode", false)) {
      startTicker();
    }
  }

  // Cross-window live sync: watch the VS Code state file for changes written
  // by another VS Code window.  When this window is not the active ticker it
  // won't pick up those changes until focus returns — the watcher closes that
  // gap by calling reloadAndRefreshUI() immediately.
  // A 150 ms debounce absorbs rapid successive file-system events (some editors
  // emit two events per atomic write).
  {
    let syncDebounce: ReturnType<typeof setTimeout> | undefined;
    let fsWatcher: fs.FSWatcher | undefined;
    let watchBootstrap: ReturnType<typeof setInterval> | undefined;
    let watchHealthCheck: ReturnType<typeof setInterval> | undefined;

    const onSharedStateChanged = (): void => {
      // Only reload if this window is not the active ticker.  If we ARE ticking,
      // we're the writer — no need to re-read our own write.
      if (tickTimer !== undefined) { return; }
      if (syncDebounce !== undefined) { clearTimeout(syncDebounce); }
      syncDebounce = setTimeout(() => {
        syncDebounce = undefined;
        reloadAndRefreshUI();
      }, 150);
    };

    const stopWatcher = (): void => {
      if (watchBootstrap !== undefined) { clearInterval(watchBootstrap); watchBootstrap = undefined; }
      if (watchHealthCheck !== undefined) { clearInterval(watchHealthCheck); watchHealthCheck = undefined; }
      if (syncDebounce !== undefined) { clearTimeout(syncDebounce); syncDebounce = undefined; }
      fsWatcher?.close();
      fsWatcher = undefined;
    };

    // fs.watch is available in the Node.js runtime used by VS Code extensions
    // and is more lightweight than a workspace FileSystemWatcher (which only
    // covers workspace folders).  We only start watching once the file exists;
    // if it doesn't exist yet we poll briefly on the tick until it does.
    const startWatcher = (): void => {
      if (fsWatcher !== undefined) { return; }
      const watchPath = getActiveStatePath();
      try {
        fsWatcher = fs.watch(watchPath, { persistent: false }, onSharedStateChanged);
        fsWatcher.on("error", () => {
          fsWatcher?.close();
          fsWatcher = undefined;
        });
      } catch {
        // File may not exist yet (first launch before any save).  Will be
        // retried on the next tick via the watchBootstrap interval.
      }
    };

    const startWatcherWithPolling = (): void => {
      startWatcher();
      watchBootstrap = setInterval(() => {
        if (fsWatcher !== undefined) {
          clearInterval(watchBootstrap);
          watchBootstrap = undefined;
        } else {
          startWatcher();
          if (fsWatcher !== undefined) {
            clearInterval(watchBootstrap);
            watchBootstrap = undefined;
          }
        }
      }, 10_000);

      // Periodic health-check: fs.watch on Windows can silently stop firing
      // (e.g. when the file is replaced atomically by another process). Re-create
      // the watcher every 30 s if it has gone missing so the inactive window
      // eventually recovers without requiring a window-focus event.
      watchHealthCheck = setInterval(() => {
        if (fsWatcher === undefined) {
          startWatcher();
        }
      }, 30_000);
    };

    // Try immediately; if the file doesn't exist yet, retry every 10 s.
    startWatcherWithPolling();

    // Show or hide the status bar item when codotchi.statusBarEnabled changes.
    context.subscriptions.push(
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration("codotchi.statusBarEnabled")) { statusBar?.refresh(); }
      })
    );

    // Afterlife renamed: refresh the sidebar.
    context.subscriptions.push(
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration("codotchi.afterlifeName")) {
          if (currentState !== null) { handleStateUpdate({ ...currentState, events: [] }, false); }
          else { sidebar?.postNoGame(currentHighScore); }
        }
      })
    );

    // React to perWorkspacePet setting changes.
    context.subscriptions.push(
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (!e.affectsConfiguration("codotchi.perWorkspacePet")) { return; }
        const cfg = vscode.workspace.getConfiguration("codotchi");
        const perWorkspace = cfg.get<boolean>("perWorkspacePet", false);
        if (perWorkspace) {
          // Copy shared → workspace file if this is the first enable.
          copySharedToWorkspace();
        }
        // Restart the file watcher on the new active path and reload state.
        stopWatcher();
        startWatcherWithPolling();
        reloadAndRefreshUI();
      })
    );

    context.subscriptions.push({
      dispose(): void {
        stopWatcher();
      },
    });
  }

  // Commands
  context.subscriptions.push(
    vscode.commands.registerCommand("codotchi.openPanel", () => {
      void vscode.commands.executeCommand("codotchiView.focus");
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("codotchi.openInEditor", () => {
      sidebar?.openInEditor();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("codotchi.newGame", async () => {
      // Starting over replaces a pet that is still alive, so ask first.
      if (currentState !== null && currentState.alive) {
        const replace = "Replace";
        const choice = await vscode.window.showWarningMessage(
          `This replaces ${currentState.name}, who is still alive. Start a new game anyway?`,
          { modal: true }, replace);
        if (choice !== replace) { return; }
      }
      // A dead pet with an heir egg is kept until the new-game form decides
      // between the heir and a fresh egg (the new_game message settles it).
      if (!(currentState !== null && !currentState.alive && currentState.heirEgg !== null)) {
        saveAfterlife(context, settleBeforeNewPet(loadAfterlife(context), currentState));
        clearState(context);
        currentState = null;
      }
      // The webview new-game form handles the actual createPet call via the
      // "new_game" message routed through SidebarProvider.
      void vscode.commands.executeCommand("codotchiView.focus");
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("codotchi.openSpritePreview", () => {
      const cfg = vscode.workspace.getConfiguration("codotchi");
      const devModeActive =
        cfg.get<boolean>("devModeEnabled", false) &&
        cfg.get<string>("developerPasscode", "") === "1234";
      if (!devModeActive) {
        void vscode.window.showWarningMessage(
          "Codotchi: Sprite Preview is only available in developer mode."
        );
        return;
      }
      SpritePreviewPanel.open(context);
    })
  );

  // Manual refresh: re-read the shared state file and push to the sidebar.
  // Useful when fs.watch fails to fire (e.g. multiple VS Code windows on
  // Windows where atomic-replace writes may not trigger the watcher reliably).
  // Unlike the fs.watch handler this runs unconditionally — the user explicitly
  // asked for a sync, so we always reload even if this window is the ticker.
  context.subscriptions.push(
    vscode.commands.registerCommand("codotchi.refresh", () => {
      reloadAndRefreshUI();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("codotchi.pause", () => {
      sidebar?.handleExternalPauseToggle();
    }),
    vscode.commands.registerCommand("codotchi.resume", () => {
      sidebar?.handleExternalPauseToggle();
    })
  );

  // Live score push at the chosen interval (10, 30 or 60 min) when the user has subscribed.
  let lastLivePushAt = Date.now();
  const livePushInterval = setInterval(() => {
    const minutes = livePushIntervalMinutes(vscode.workspace.getConfiguration("codotchi").get<number>("leaderboard.livePushIntervalMinutes", 30));
    if (Date.now() - lastLivePushAt < minutes * 60 * 1000 - 5_000) { return; }
    lastLivePushAt = Date.now();
    const subscribed = context.globalState.get<boolean>("leaderboardLiveSubscribed", false);
    if (subscribed && currentState !== null && currentState.alive) {
      void sidebar?.pushLiveScore(currentState);
    }
  }, 60 * 1000);
  context.subscriptions.push({ dispose(): void { clearInterval(livePushInterval); } });

  // Auto-sync with the phone while this window is in front.
  const autoSyncInterval = setInterval(() => {
    if (vscode.window.state.focused) { autoSyncWithPhone(SYNC_PULL_INTERVAL_MS - 5_000); }
  }, SYNC_PULL_INTERVAL_MS);
  context.subscriptions.push({ dispose(): void { clearInterval(autoSyncInterval); } });

  // Register disposables
  context.subscriptions.push(statusBar, eventsManager);
}

/** Live push interval in minutes: 10, 30 or 60; anything else falls back to 30. */
export function livePushIntervalMinutes(value: unknown): number {
  return value === 10 || value === 30 || value === 60 ? value : 30;
}

/** Deactivate the extension — stop the tick timer and release resources. */
export function deactivate(): void {
  if (tickTimer !== undefined) {
    clearInterval(tickTimer);
    tickTimer = undefined;
  }
}
