/**
 * sidebarProvider.ts
 *
 * WebviewViewProvider for the "Your Pet" sidebar panel.
 *
 * Translates webview button messages into game engine calls and pushes full
 * state snapshots back to the webview after each action.
 */

import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import * as os from "os";

import {
  PetState,
  oldAgeCareScore,
  HighScore,
  createPet,
  feedMeal,
  startSnack,
  consumeSnack,
  play,
  applyMinigameResult,
  bossAccessFor,
  type BossAccess,
  pat,
  applyTokenCostView,
  sleep,
  wake,
  clean,
  giveMedicine,
  scold,
  praise,
  pause,
  resume,
  resetFloorSnacks,
  dailiesView,
  markDeathless,
  isDeathlessPet,
  playWithFriend,
  giveFriendGift,
  sayGoodbyeToFriend,
  petCompanion,
  startFriendGame,
  useItem,
  acceptProposal,
  declineProposal,
  hatchHeir,
} from "./gameEngine";

import { getCustomCharacterByPasscode, getCustomCharacterBySpriteType } from "./customCharacters";
import { loadTrainer, loadAfterlife, saveAfterlife } from "./persistence";
import { afterlifeView, clearAfterlife, cremate, removeAfterlifeEntry, settleBeforeNewPet } from "./afterlife";
import { leaderboardBlockedReason, signSubmission } from "./integrity";
import { cravingItemFor } from "./cravingItem";
import { giftFor } from "./giftItem";
import { StatusBarManager } from "./statusBar";
import { stageHeightPx } from "./stageHeight";
import { PetHost, PetHostSet } from "./petHosts";
import { getCachedCopilotQuota, type CopilotQuotaOutcome } from "./copilotQuota";
import { tokenCostBubbleMessage } from "./tokenCostBubble";
import {
  resolveGithubUser,
  describeGithubUserFailure,
  isAuthFailure,
  type GithubUserOutcome,
} from "./githubAuth";
import { scanClaudeCodeDailyUsage, localDateKey, type DailyUsage } from "./claudeUsage";

const LEADERBOARD_REPO_OWNER = "dylscoop";
const LEADERBOARD_REPO_NAME  = "codotchi";
const LEADERBOARD_PAGES_URL  = `https://${LEADERBOARD_REPO_OWNER}.github.io/${LEADERBOARD_REPO_NAME}/leaderboard/`;
const LEADERBOARD_GITHUB_SCOPES = ["read:user", "public_repo"];

/** Read ~/.config/opencode/codotchi-daily.json and return today's OpenCode usage totals. */
function scanOpenCodeDailyUsage(): DailyUsage {
  const today = localDateKey();
  let costUsd = 0, hourlyCostUsd = 0, tokens = 0, messageCount = 0;

  try {
    const xdgConfig = process.env["XDG_CONFIG_HOME"] || path.join(os.homedir(), ".config");
    const ocDailyPath = path.join(xdgConfig, "opencode", "codotchi-daily.json");
    if (fs.existsSync(ocDailyPath)) {
      const ocData = JSON.parse(fs.readFileSync(ocDailyPath, "utf8"));
      // Only include if the file is for today (local calendar day, matching the OpenCode plugin)
      if ((ocData.date ?? ocData.createdDate ?? "") === today) {
        costUsd      = ocData.costUSD ?? 0;
        tokens       = ocData.tokens ?? 0;
        messageCount = ocData.messages ?? 0;
        // OpenCode only persists daily totals — last-1h is in-memory in the plugin, not in this file
      }
    }
  } catch { /* opencode daily file missing or malformed */ }

  return { costUsd, hourlyCostUsd, tokens, messageCount };
}

/** Callback invoked whenever the pet state changes. */
export type StateUpdateCallback = (state: PetState) => void;

/** Messages the webview JS can post to the extension host. */
interface WebviewMessage {
  command: string;
  feedType?: "meal" | "snack";
  /** Snacks on the webview's floor when Snack was pressed (the truth for the floor cap). */
  floorSnacks?: number;
  game?: string;
  result?: string;
  /** use_item / friend_gift: which item (ITEM_CATALOG id). */
  itemId?: string;
  name?: string;
  petType?: string;
  color?: string;  // deprecated — ignored, kept for message back-compat only
  /** afterlife_remove: the entry's spawnedAt. */
  spawnedAt?: number;
  /** new_game: explicit opt-in to a mortal, leaderboard-eligible hatch. */
  leaderboardMode?: boolean;
  /** new_game: hatch the dead pet's heir egg (next generation) instead of a fresh egg. */
  heir?: boolean;
}

export class SidebarProvider
  implements vscode.WebviewViewProvider, vscode.Disposable
{
  public static readonly VIEW_ID = "codotchiView";
  /** viewType of the editor-tab pet (codotchi.openInEditor). */
  public static readonly EDITOR_PANEL_TYPE = "codotchi.pet";

  /** Every webview showing the pet: the sidebar view and/or the editor tab. */
  private readonly hosts = new PetHostSet();
  private editorPanel: vscode.WebviewPanel | undefined;
  private readonly disposables: vscode.Disposable[] = [];

  /**
   * Whether the "no GitHub session" hint has already been shown once this
   * session. Reset on extension reload — matches the in-memory,
   * process-lifetime nature of the quota cache in copilotQuota.ts.
   */
  private copilotNoSessionHintShown = false;

  // Live rank cache — refreshed at most every 5 minutes.
  private static readonly RANK_CACHE_TTL_MS = 5 * 60 * 1000;
  private rankCache: { rank: number; total: number; at: number } | null = null;
  // Cached GitHub username for the leaderboard — resolved on sign-in or subscribe.
  // Persisted to globalState so restart doesn't break the self-exclusion rank filter.
  private leaderboardGithubUsername: string | null = null;
  private readonly withdrawalsInFlight = new Set<number>();
  private setLeaderboardUsername(username: string | null): void {
    this.leaderboardGithubUsername = username;
    void this.context.globalState.update("leaderboardGithubUsername", username ?? undefined);
  }

  /** Resolve the leaderboard GitHub user; forces a fresh session on 401/403
   *  when interactive (BUG-S08). */
  private resolveLeaderboardUser(interactive: boolean): Promise<GithubUserOutcome> {
    return resolveGithubUser(
      (opts) => Promise.resolve(vscode.authentication.getSession("github", LEADERBOARD_GITHUB_SCOPES, opts)),
      fetch,
      interactive
    );
  }

  private isLeaderboardAuthExpired(): boolean {
    return this.context.globalState.get<boolean>("leaderboardAuthExpired", false);
  }

  /** The GitHub token stopped working: forget the cached username so the
   *  sidebar shows the Sign-in button again. Background callers also get a
   *  one-off warning with a Sign in action (not repeated until the next success). */
  private markLeaderboardAuthExpired(notify: boolean): void {
    const alreadyFlagged = this.isLeaderboardAuthExpired();
    this.setLeaderboardUsername(null);
    void this.context.globalState.update("leaderboardAuthExpired", true);
    const current = this.getCurrentState();
    if (current !== null) { this.onStateUpdate(current); }
    if (notify && !alreadyFlagged) {
      void vscode.window.showWarningMessage(
        "Codotchi: GitHub sign-in expired — live leaderboard sync is paused.",
        "Sign in"
      ).then((choice) => {
        if (choice === "Sign in") { void this.handleSignInLeaderboard(); }
      });
    }
  }

  private clearLeaderboardAuthExpired(): void {
    if (this.isLeaderboardAuthExpired()) {
      void this.context.globalState.update("leaderboardAuthExpired", false);
    }
  }
  // Approx ms per game day (awake rate: 5 real min = 1 game day) for live rank extrapolation.
  // URLs for fetching rank data from the leaderboard branch.
  private static readonly SCORES_JSON_URL =
    `https://raw.githubusercontent.com/${LEADERBOARD_REPO_OWNER}/${LEADERBOARD_REPO_NAME}/leaderboard/leaderboard/scores.json`;
  private static readonly LIVE_JSON_URL =
    `https://raw.githubusercontent.com/${LEADERBOARD_REPO_OWNER}/${LEADERBOARD_REPO_NAME}/leaderboard/leaderboard/live.json`;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly statusBar: StatusBarManager,
    private readonly onStateUpdate: StateUpdateCallback,
    private readonly getState: () => PetState | null,
    private readonly getHighScore: () => HighScore | null,
    private readonly markActivity: () => void,
    private readonly onResetHighScore: () => void,
    private readonly markDeepIdle: () => void,
  ) {
    this.leaderboardGithubUsername = context.globalState.get<string>("leaderboardGithubUsername") ?? null;
  }

  /** Called by VS Code when the webview becomes visible. */
  resolveWebviewView(
    webviewView: vscode.WebviewView,
    _resolveContext: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ): void {
    this.attachHost(
      webviewView.webview,
      () => webviewView.visible,
      webviewView.onDidChangeVisibility,
      webviewView.onDidDispose
    );
  }

  /**
   * Open the pet in an editor tab beside the current editor, or reveal it if
   * it is already open.  Cursor reserves its secondary sidebar for its own
   * agent, so a tab dragged into a right-hand editor group is the best home
   * there.
   */
  openInEditor(): void {
    if (this.editorPanel) {
      this.editorPanel.reveal();
      return;
    }
    const panel = vscode.window.createWebviewPanel(
      SidebarProvider.EDITOR_PANEL_TYPE,
      "Codotchi",
      vscode.ViewColumn.Beside,
      { retainContextWhenHidden: true }
    );
    this.attachEditorPanel(panel);
  }

  /** Wire up an editor-tab pet — a fresh one, or one VS Code restored after a reload. */
  attachEditorPanel(panel: vscode.WebviewPanel): void {
    this.editorPanel = panel;
    panel.iconPath = vscode.Uri.file(path.join(this.context.extensionPath, "media", "icon_128.png"));
    panel.onDidDispose(() => {
      if (this.editorPanel === panel) { this.editorPanel = undefined; }
    });
    this.attachHost(
      panel.webview,
      () => panel.visible,
      panel.onDidChangeViewState,
      panel.onDidDispose
    );
  }

  /** Load the pet UI into a webview and route its messages, visibility and disposal. */
  private attachHost(
    webview: vscode.Webview,
    isVisible: () => boolean,
    onDidChangeVisibility: vscode.Event<unknown>,
    onDidDispose: vscode.Event<void>
  ): void {
    const host: PetHost = {
      postMessage: (message) => { void webview.postMessage(message); },
      get visible() { return isVisible(); },
    };
    this.hosts.add(host);
    const hostDisposables: vscode.Disposable[] = [];

    webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.file(path.join(this.context.extensionPath, "media")),
      ],
    };

    webview.html = this.buildHtml(webview);

    // The webview starts with an empty snackItems[] — zero out the engine's
    // floor counter so it stays in sync (BUGFIX-NNN).
    const staleState = this.getCurrentState();
    if (staleState !== null) {
      this.onStateUpdate(resetFloorSnacks(staleState));
    }

    // Re-send current state to the freshly-loaded webview so it has the
    // high score even before the next tick fires.
    const bootstrapState = this.getCurrentState();
    const bootstrapHs    = this.getHighScore();
    const bootstrapCfg   = vscode.workspace.getConfiguration("codotchi");
    const bootstrapDevMode =
      bootstrapCfg.get<boolean>("devModeEnabled", false) &&
      bootstrapCfg.get<string>("developerPasscode", "") === "1234";
    const bootstrapPasscode = bootstrapCfg.get<string>("characterPasscode", "");
    const bootstrapUnlockedChar = getCustomCharacterByPasscode(bootstrapPasscode)?.spriteType ?? null;
    const bootstrapCustomChar = getCustomCharacterByPasscode(bootstrapPasscode);
    const bootstrapDefaultPetName = bootstrapCustomChar?.defaultName ?? "Codotchi";
    if (bootstrapState !== null) {
      this.postState(bootstrapState, bootstrapHs, bootstrapDevMode, bootstrapUnlockedChar, bootstrapDefaultPetName);
    } else if (bootstrapHs !== null) {
      // No active pet but we have a high score — push it so the setup screen
      // can display it.
      host.postMessage({
        type: "stateUpdate",
        state: { needs_new_game: true },
        mealsGivenThisCycle: 0,
        highScore: bootstrapHs,
        devMode: false,
        unlockedCharacter: bootstrapUnlockedChar,
        defaultPetName: bootstrapDefaultPetName,
        afterlife: this.afterlifeFor(null),
      });
    } else {
      // No pet and no high score — still push defaultPetName so setup screen
      // can pre-fill the name input correctly.
      host.postMessage({
        type: "stateUpdate",
        state: { needs_new_game: true },
        mealsGivenThisCycle: 0,
        highScore: null,
        devMode: false,
        unlockedCharacter: bootstrapUnlockedChar,
        defaultPetName: bootstrapDefaultPetName,
        afterlife: this.afterlifeFor(null),
      });
    }

    const messageListener = webview.onDidReceiveMessage(
      (message: WebviewMessage) => {
        this.handleWebviewMessage(message);
      }
    );
    hostDisposables.push(messageListener);

    // When the pet is hidden everywhere (sidebar collapsed, tab switched away,
    // etc.) immediately force deep idle so the pet enters the protected
    // low-decay state without waiting 10 minutes of inactivity.  When any
    // host is shown again, reset activity so the pet exits deep idle right away.
    const visibilityListener = onDidChangeVisibility(() => {
      host.postMessage({ type: "panelVisibility", visible: host.visible });
      if (this.hosts.anyVisible()) {
        this.markActivity();
      } else {
        this.markDeepIdle();
      }
    });
    hostDisposables.push(visibilityListener);

    // BUGFIX-001: hot-reload the webview HTML when the font-size setting changes.
    // Also reload on stageHeight, petSize or reducedMotion changes.
    const configListener = vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("codotchi.leaderboardModeByDefault")) {
        const enabled = vscode.workspace.getConfiguration("codotchi").get<boolean>("leaderboardModeByDefault", false);
        host.postMessage({ type: "hatchDefaults", leaderboardModeByDefault: enabled });
      }
      if (
        e.affectsConfiguration("codotchi.fontSize") ||
        e.affectsConfiguration("codotchi.background") ||
        e.affectsConfiguration("codotchi.backgroundStyle") ||
        e.affectsConfiguration("codotchi.backgroundOpacity") ||
        e.affectsConfiguration("codotchi.backgroundAnimations") ||
        e.affectsConfiguration("codotchi.petSize") ||
        e.affectsConfiguration("codotchi.stageHeight") ||
        e.affectsConfiguration("codotchi.reducedMotion") ||
        e.affectsConfiguration("codotchi.idleResetOnMouseMovement")
      ) {
        webview.html = this.buildHtml(webview);
        // Webview reloaded — snackItems[] reset to empty (BUGFIX-NNN).
        const s = this.getCurrentState();
        if (s !== null) { this.onStateUpdate(resetFloorSnacks(s)); }
      }
    });
    hostDisposables.push(configListener);

    // Disposed webviews reject postMessage, so drop the host and its
    // listeners.  Closing the last visible host puts the pet into deep idle.
    hostDisposables.push(onDidDispose(() => {
      this.hosts.remove(host);
      for (const d of hostDisposables) { d.dispose(); }
      if (!this.hosts.anyVisible()) { this.markDeepIdle(); }
    }));
    this.disposables.push(...hostDisposables);
  }

  /** Build the HTML content for the webview. */
  private buildHtml(webview: vscode.Webview): string {
    const mediaPath = path.join(this.context.extensionPath, "media");
    const htmlPath = path.join(mediaPath, "sidebar.html");

    if (!fs.existsSync(htmlPath)) {
      return `<html><body><p>Loading...</p></body></html>`;
    }

    let html = fs.readFileSync(htmlPath, "utf8");

    const cssUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(mediaPath, "sidebar.css"))
    );
    const jsUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(mediaPath, "sidebar.js"))
    );
    const spritesGeneratedUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(mediaPath, "sprites.generated.js"))
    );
    const spritesUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(mediaPath, "sprites.js"))
    );
    const minigameArtUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(mediaPath, "minigameArt.js"))
    );
    const bossArtUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(mediaPath, "bossArt.js"))
    );
    const backgroundArtUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(mediaPath, "backgroundArt.js"))
    );
    const spriteConstantsUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(mediaPath, "spriteConstants.js"))
    );
    const customCharactersUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(mediaPath, "customCharacters.js"))
    );

    html = html.replace("{{cssUri}}", cssUri.toString());
    html = html.replace("{{spritesGeneratedUri}}", spritesGeneratedUri.toString());
    html = html.replace("{{spritesUri}}", spritesUri.toString());
    html = html.replace("{{minigameArtUri}}", minigameArtUri.toString());
    html = html.replace("{{bossArtUri}}", bossArtUri.toString());
    html = html.replace("{{backgroundArtUri}}", backgroundArtUri.toString());
    html = html.replace("{{spriteConstantsUri}}", spriteConstantsUri.toString());
    html = html.replace("{{customCharactersUri}}", customCharactersUri.toString());
    html = html.replace("{{jsUri}}", jsUri.toString());
    html = html.replace(/\{\{cspSource\}\}/g, webview.cspSource);

    const fontSizeSetting = vscode.workspace
      .getConfiguration("codotchi")
      .get<string>("fontSize", "normal");
    const fontSizeClass =
      fontSizeSetting === "large" ? "font-large" :
      fontSizeSetting === "small" ? "font-small" :
      "font-normal";
    html = html.replace("{{fontSizeClass}}", fontSizeClass);

    const cfg = vscode.workspace.getConfiguration("codotchi");

    // The canvas CSS height is driven by the height attribute (height: auto in CSS)
    // so the pixel buffer and display size always match.
    const petStageHeight = stageHeightPx(cfg.get<string>("stageHeight", "normal"));
    html = html.replace(/\{\{stageHeight\}\}/g, String(petStageHeight));

    const petSize = cfg.get<string>("petSize", "medium");
    html = html.replace("{{petSize}}", petSize);

    const reducedMotion = cfg.get<boolean>("reducedMotion", false);
    html = html.replace("{{reducedMotion}}", reducedMotion ? "true" : "false");

    const background = cfg.get<string>("background", "ordered");
    html = html.replace("{{background}}", background);

    const backgroundStyle = cfg.get<string>("backgroundStyle", "scenic");
    html = html.replace("{{backgroundStyle}}", backgroundStyle);

    const backgroundOpacity = cfg.get<string>("backgroundOpacity", "medium");
    html = html.replace("{{backgroundOpacity}}", backgroundOpacity);

    const backgroundAnimations = cfg.get<boolean>("backgroundAnimations", true);
    html = html.replace("{{backgroundAnimations}}", backgroundAnimations ? "true" : "false");

    const idleResetOnMouseMovement = cfg.get<boolean>("idleResetOnMouseMovement", true);
    html = html.replace("{{idleResetOnMouseMovement}}", idleResetOnMouseMovement ? "true" : "false");
    html = html.replace("{{leaderboardModeByDefault}}", String(cfg.get<boolean>("leaderboardModeByDefault", false)));

    return html;
  }

  /**
   * Dispatch a webview button press to the appropriate game engine function.
   *
   * @param message - The message posted by the webview JS.
   */
  private handleWebviewMessage(message: WebviewMessage): void {
    // Any incoming message means the user is actively using the sidebar —
    // reset the idle timer immediately (BUGFIX-015).
    this.markActivity();

    // Extension host does not hold the current state directly; the canonical
    // copy lives in extension.ts via currentState.  We retrieve it via the
    // onStateUpdate callback pattern: if we need to read state we must ask
    // extension.ts to give it to us.  For simplicity, the sidebar re-requests
    // the state through the extension's exported getter (injected via context).
    const state = this.getCurrentState();

    // reset_high_score is handled independently of pet state
    if (message.command === "reset_high_score") {
      this.onResetHighScore();
      return;
    }

    if (message.command === "afterlife_cremate") {
      if (state === null) { return; }
      saveAfterlife(this.context, cremate(loadAfterlife(this.context), state));
      this.onStateUpdate({ ...state, events: [] });
      return;
    }

    if (message.command === "afterlife_remove" || message.command === "afterlife_clear") {
      const current = loadAfterlife(this.context);
      saveAfterlife(this.context, message.command === "afterlife_clear"
        ? clearAfterlife(current)
        : removeAfterlifeEntry(current, typeof message.spawnedAt === "number" ? message.spawnedAt : -1));
      if (state !== null) { this.onStateUpdate({ ...state, events: [] }); }
      else { this.postNoGame(this.getHighScore()); }
      return;
    }

    if (state === null && message.command !== "new_game") {
      // No pet yet — nothing to do until a new game is started.
      return;
    }

  // BUGFIX-002: block care actions while the pet is sleeping
  const SLEEP_BLOCKED: readonly string[] = ["feed", "play", "pat", "clean", "medicine", "scold", "praise", "token_cost", "friend_play", "friend_gift"];
    if (state !== null && state.sleeping && SLEEP_BLOCKED.includes(message.command)) {
      return;
    }

    // Block all actions while paused, except the pause toggle itself and new_game
    const PAUSE_BLOCKED: readonly string[] = ["feed", "snack_consumed", "play", "pat", "sleep", "wake", "clean", "medicine", "scold", "praise", "reset_high_score", "token_cost", "friend_play", "friend_gift", "accept_proposal", "decline_proposal"];
    if (state !== null && state.paused && PAUSE_BLOCKED.includes(message.command)) {
      return;
    }

    let nextState: PetState | null = null;

    switch (message.command) {
      case "feed":
        if (state === null) {
          return;
        }
        if (message.feedType === "snack") {
          const _cc = getCustomCharacterBySpriteType(state.spriteType);
          // Neither a stale host count nor a stale webview count may allow a fourth snack.
          const floor = Math.max(state.snacksOnFloor, typeof message.floorSnacks === "number" && Number.isFinite(message.floorSnacks) ? message.floorSnacks : 0);
          nextState = startSnack({ ...state, snacksOnFloor: floor }, { maxPerCycle: _cc?.feedSnackMaxPerCycle });
        } else {
          const _cc = getCustomCharacterBySpriteType(state.spriteType);
          nextState = feedMeal(state, state.mealsGivenThisCycle, {
            maxPerCycle: _cc?.feedMealMaxPerCycle,
            hungerMult:  _cc?.feedHungerMult,
            weightGain:  _cc?.feedMealWeightGain,
          });
        }
        break;

      case "snack_consumed":
        if (state === null) {
          return;
        }
        nextState = consumeSnack(state, {
          hungerMult:    getCustomCharacterBySpriteType(state.spriteType)?.feedHungerMult,
          sickThreshold: getCustomCharacterBySpriteType(state.spriteType)?.snackSickThreshold,
          weightGain:    getCustomCharacterBySpriteType(state.spriteType)?.feedSnackWeightGain,
        });
        break;

      case "play":
        if (state === null) {
          return;
        }
        nextState = play(state, {
          weightLoss: getCustomCharacterBySpriteType(state.spriteType)?.playWeightLoss,
        });
        if (message.game !== undefined && message.result !== undefined) {
          // Only apply minigame happiness delta if play wasn't refused
          if (!nextState.events.some((e) => e === "play_refused_no_energy" || e === "play_refused_sick")) {
            nextState = applyMinigameResult(nextState, message.game, message.result, this.bossAccess());
          }
        }
        break;

      case "sleep":
        if (state === null) {
          return;
        }
        nextState = sleep(state);
        break;

      case "wake":
        if (state === null) {
          return;
        }
        nextState = wake(state);
        break;

      case "clean":
        if (state === null) {
          return;
        }
        nextState = clean(state);
        break;

      case "medicine":
        if (state === null) {
          return;
        }
        nextState = giveMedicine(state);
        break;

      case "scold":
        if (state === null) {
          return;
        }
        nextState = scold(state);
        break;

      case "praise":
        if (state === null) {
          return;
        }
        nextState = praise(state, { breakWeightGain: getCustomCharacterBySpriteType(state.spriteType)?.breakNap?.weightGain });
        break;

      case "pat":
        if (state === null) {
          return;
        }
        nextState = pat(state);
        break;

      case "pause":
        if (state === null) {
          return;
        }
        nextState = state.paused ? resume(state) : pause(state);
        break;

      case "make_deathless":
        if (state === null || !state.alive) { return; }
        nextState = markDeathless(state);
        if (nextState === state) { return; }
        this.onStateUpdate(nextState);
        void this.withdrawLeaderboard(nextState, false);
        return;

      case "retry_leaderboard_withdrawal":
        if (state !== null && this.isWithdrawalPending(state)) { void this.withdrawLeaderboard(state, true); }
        return;

      case "friend_play":
        if (state === null) { return; }
        nextState = playWithFriend(state, typeof message.result === "string" ? message.result : undefined);
        break;

      case "friend_play_start":
        if (state === null) { return; }
        nextState = startFriendGame(state);
        break;

      case "friend_gift":
        if (state === null) { return; }
        nextState = giveFriendGift(state, typeof message.itemId === "string" ? message.itemId : undefined);
        break;

      case "use_item":
        if (state === null || typeof message.itemId !== "string") { return; }
        nextState = useItem(state, message.itemId);
        break;

      case "friend_goodbye":
        if (state === null) { return; }
        nextState = sayGoodbyeToFriend(state);
        break;

      case "pet_companion":
        if (state === null) { return; }
        nextState = petCompanion(state);
        break;

      case "accept_proposal":
        if (state === null) { return; }
        nextState = acceptProposal(state);
        break;

      case "decline_proposal":
        if (state === null) { return; }
        nextState = declineProposal(state);
        break;

      case "new_game": {
        const cfg = vscode.workspace.getConfiguration("codotchi");
        const passcode = cfg.get<string>("characterPasscode", "");
        const customChar = getCustomCharacterByPasscode(passcode);
        const defaultName = customChar?.defaultName ?? "Codotchi";
        const isTimChar   = customChar?.spriteType === "tim";
        const userTyped   = message.name?.trim() ?? "";
        const petName     = (isTimChar && userTyped.toLowerCase() === "codotchi")
                            ? defaultName
                            : (userTyped || defaultName);
        const petType = message.petType ?? "codeling";
        const unlockedCharacter = customChar?.spriteType ?? null;
        saveAfterlife(this.context, settleBeforeNewPet(loadAfterlife(this.context), state));
        const trainer = state?.trainer ?? loadTrainer(this.context);
        // An heir egg is only offered once its parent has died; it is used up either way.
        const heirName = userTyped || (state ? `${state.name} II` : defaultName);
        const heir = message.heir === true && state !== null && !state.alive ? hatchHeir(state, heirName, trainer) : null;
        const hatched = heir ?? createPet(petName, petType, unlockedCharacter, trainer);
        nextState = message.leaderboardMode === true ? hatched : markDeathless(hatched);
        break;
      }

      case "user_activity":
        // Idle timer already reset above; no state change needed.
        return;

      case "submit_leaderboard":
        void this.handleLeaderboardSubmit();
        return;

      case "delete_leaderboard_entry":
        void this.handleLeaderboardDelete();
        return;

      case "open_leaderboard_url":
        void vscode.env.openExternal(vscode.Uri.parse(LEADERBOARD_PAGES_URL));
        return;

      case "sign_in_leaderboard":
        void this.handleSignInLeaderboard();
        return;

      case "toggle_live_subscribe": {
        const subscribed = this.context.globalState.get<boolean>("leaderboardLiveSubscribed", false);
        const nowSubscribed = !subscribed;
        void this.context.globalState.update("leaderboardLiveSubscribed", nowSubscribed);
        const s = this.getCurrentState();
        // Instant push when subscribing so the user sees immediate feedback.
        // promptAuth=true so VS Code shows the GitHub OAuth popup if not yet authenticated.
        if (nowSubscribed && s !== null && s.alive) {
          void this.pushLiveScore(s, true);
        }
        if (s !== null) {
          this.onStateUpdate(s);
        }
        return;
      }

      case "token_cost": {
        if (state === null) { return; }
        // Apply and broadcast the energy/happiness cost first, then show the
        // cost bubble on top, so the stat bars land before the bubble appears.
        this.onStateUpdate(applyTokenCostView(state));
        void this.handleTokenCostBubble();
        return;
      }

      default:
        return;
    }

    if (nextState !== null) {
      this.onStateUpdate(nextState);
    }
  }

  /** Afterlife slice for the webview, under the user's chosen name. */
  private afterlifeFor(state: PetState | null): ReturnType<typeof afterlifeView> {
    const name = vscode.workspace.getConfiguration("codotchi").get<string>("afterlifeName", "Afterlife");
    return afterlifeView(loadAfterlife(this.context), state, name);
  }

  /**
   * Retrieve the current pet state from the extension host via the injected
   * getter function.
   */
  private getCurrentState(): PetState | null {
    return this.getState();
  }

  /**
   * Build and show the "Today's Token Cost" speech bubble. Split out from
   * the "token_cost" case so the (potentially network-bound) Copilot quota
   * fetch doesn't force the whole `handleWebviewMessage` switch to become
   * async. Claude Code/OpenCode figures must always show even if the
   * Copilot fetch fails or the user has no GitHub session — this never
   * throws out to the caller.
   */
  private async handleTokenCostBubble(): Promise<void> {
    const config = vscode.workspace.getConfiguration("codotchi");
    const selectedSources = config.get<string[]>("tokenCostSources", ["claudeCode", "openCode"]);
    const includeClaudeCode = selectedSources.includes("claudeCode");
    const includeOpenCode = selectedSources.includes("openCode");
    const includeCopilot = selectedSources.includes("copilot");

    const fmt = (n: number) =>
      n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
      : n >= 1000    ? `${(n / 1000).toFixed(1)}k`
      : String(n);
    const fmtCost = (u: number) => u < 0.005 ? "<$0.01" : `$${u.toFixed(2)}`;

    const segments: string[] = [];

    // Each source reports its own totals — never merged, so a source with a
    // different message-count/token shape (e.g. OpenCode) can't drag another
    // source's "avg tok/msg" figure away from what it shows on its own (this
    // is what caused the VS Code bubble to disagree with the claude-codotchi
    // statusline, which only ever reports Claude Code's own figure).
    const usageSegment = (label: string, usage: DailyUsage, showHourly: boolean): string => {
      const avgTok = usage.messageCount > 0
        ? Math.round(usage.tokens / usage.messageCount)
        : usage.tokens;
      const hourlyPart = showHourly ? ` | Last 1h: ${fmtCost(usage.hourlyCostUsd)}` : "";
      return `${label}: ${fmtCost(usage.costUsd)}${hourlyPart}, Avg ${fmt(avgTok)} tok/msg`;
    };

    if (includeClaudeCode) {
      segments.push(usageSegment("Claude", scanClaudeCodeDailyUsage(), true));
    }
    if (includeOpenCode) {
      // OpenCode's daily file only persists a running total — no last-1h
      // breakdown is available (see scanOpenCodeDailyUsage), so omit it
      // rather than show a misleading $0.00.
      segments.push(usageSegment("OpenCode", scanOpenCodeDailyUsage(), false));
    }

    if (includeCopilot) {
      try {
        const outcome: CopilotQuotaOutcome = await getCachedCopilotQuota(
          (createIfNone) => vscode.authentication.getSession("github", ["read:user"], { createIfNone }) as Promise<{ accessToken: string } | undefined>,
          fetch,
          true
        );
        if (outcome.ok) {
          // Re-arm the hint so a later expiry is surfaced again (BUG-S08).
          this.copilotNoSessionHintShown = false;
          segments.push(
            outcome.unlimited
              ? "Copilot: unlimited premium requests"
              : `Copilot: ${outcome.percentRemaining}% premium quota remaining`
          );
        } else if (outcome.reason === "unauthorized") {
          // Expired/revoked token — always say so, never silently drop it.
          segments.push("Copilot: GitHub sign-in expired — sign in again to include quota");
        } else if (outcome.reason === "no_session" && !this.copilotNoSessionHintShown) {
          this.copilotNoSessionHintShown = true;
          segments.push("Copilot: sign in to GitHub when prompted to include quota");
        }
        // network_error / parse_error -> silently omit; never break the base bubble
      } catch {
        /* swallow — never break the base bubble */
      }
    }

    const text = segments.length > 0 ? segments.join(" | ") : "Today's Token Cost: no sources selected";
    this.hosts.broadcast(tokenCostBubbleMessage(text));
  }

  /**
   * Send a state snapshot to the webview JS.
   *
   * @param state - The pet state to push to the webview.
   * @param highScore - The current best-run record (null if none).
   * @param devMode - Whether developer mode is currently active.
   * @param unlockedCharacter - spriteType of the unlocked custom character, or null.
   */
  postState(state: PetState, highScore: HighScore | null, devMode: boolean, unlockedCharacter: string | null = null, defaultPetName: string = "Codotchi"): void {
    if (this.hosts.size === 0) { return; }

    const liveSubscribed = !isDeathlessPet(state) && this.context.globalState.get<boolean>("leaderboardLiveSubscribed", false);
    const liveLastPushedAt = this.context.globalState.get<number>("leaderboardLastPushedAt", 0);

    // Fetch rank whenever subscribed and alive (showing rank = opt-in via subscribe button).
    if (liveSubscribed && state.alive) { void this.fetchLiveRank(state.ageDays, state.stage, this.leaderboardGithubUsername, state.spawnedAt); }

    const cached = this.rankCache;

    this.hosts.broadcast({
      type: "stateUpdate",
      state: { ...state, oldAgeCareScore: oldAgeCareScore(state) },
      dailies: dailiesView(state),
      levelsEnabled: vscode.workspace.getConfiguration("codotchi").get<boolean>("enableLevels", false),
      bossAccess: this.bossAccess(),
      socialEnabled: this.socialPreviewActive(),
      mealsGivenThisCycle: state.mealsGivenThisCycle,
      highScore,
      devMode,
      unlockedCharacter,
      defaultPetName,
      cravingItem: cravingItemFor(state),
      gift: giftFor(state),
      leaderboardAvailable: true,
      leaderboardBlockedReason: leaderboardBlockedReason(state, devMode),
      liveRank: (liveSubscribed && state.alive && cached) ? cached.rank : null,
      liveTotalScores: (liveSubscribed && state.alive && cached) ? cached.total : null,
      liveSubscribed,
      liveLastPushedAt,
      leaderboardGithubUsername: this.leaderboardGithubUsername,
      leaderboardAuthExpired: this.isLeaderboardAuthExpired(),
      deathless: isDeathlessPet(state),
      leaderboardWithdrawalPending: this.isWithdrawalPending(state),
      afterlife: this.afterlifeFor(state),
    });
  }

  /**
   * Push a no-active-game stateUpdate to the webview (used to clear the
   * high score display when no pet is alive after a high score reset).
   *
   * @param highScore - The high score value to show (null to clear it).
   */
  postNoGame(highScore: HighScore | null): void {
    this.hosts.broadcast({
      type: "stateUpdate",
      state: { needs_new_game: true },
      mealsGivenThisCycle: 0,
      highScore,
      devMode: false,
      afterlife: this.afterlifeFor(null),
    });
  }

  /** True when dev mode is on right now (enabled + correct passcode). */
  private isDevModeActive(): boolean {
    const cfg = vscode.workspace.getConfiguration("codotchi");
    return cfg.get<boolean>("devModeEnabled", false) && cfg.get<string>("developerPasscode", "") === "1234";
  }

  /** Friends, marriage and generations: a dev-mode preview behind codotchi.devModeSocial. */
  private socialPreviewActive(): boolean {
    return this.isDevModeActive() && vscode.workspace.getConfiguration("codotchi").get<boolean>("devModeSocial", false);
  }

  /** Boss Battle access: a dev-mode preview behind codotchi.devModeBossBattle(Always). */
  private bossAccess(): BossAccess {
    const cfg = vscode.workspace.getConfiguration("codotchi");
    return bossAccessFor(this.isDevModeActive(), cfg.get<boolean>("devModeBossBattle", false), cfg.get<boolean>("devModeBossBattleAlways", false));
  }

  /** This extension's version, signed into every leaderboard submission. */
  private clientVersion(): string {
    return String(this.context.extension.packageJSON.version ?? "0.0.0");
  }

  /**
   * Build the signed [Leaderboard] issue for a dead pet. The workflow rejects
   * any issue whose signature doesn't match, so hand-written issues never land.
   */
  private buildScoreIssue(state: PetState, username: string): { title: string; body: string } {
    const diedAt = state.diedAt || Date.now();
    const clientVersion = this.clientVersion();
    const scoreData = {
      schemaVersion: 2,
      githubUsername: username,
      petName:        state.name,
      ageDays:        state.ageDays,
      stage:          state.stage,
      petType:        state.petType,
      spawnedAt:      state.spawnedAt,
      diedAt,
      clientVersion,
      sig: signSubmission({
        kind: "score", githubUsername: username, petName: state.name, ageDays: state.ageDays,
        stage: state.stage, petType: state.petType, spawnedAt: state.spawnedAt, at: diedAt,
        petRunId: "", clientVersion,
      }),
    };
    return {
      title: `[Leaderboard] ${state.name} (${state.petType}) lived ${state.ageDays}d — @${username}`,
      body:  `Leaderboard submission.\n\n\`\`\`json\n${JSON.stringify(scoreData, null, 2)}\n\`\`\``,
    };
  }

  /** Submit the current dead pet's score to the public GitHub leaderboard. */
  private async handleLeaderboardSubmit(): Promise<void> {
    const postResult = (status: string, message?: string): void => {
      this.hosts.broadcast({ type: "leaderboard_submit_result", status, message });
    };

    try {
      const state = this.getCurrentState();
      if (state === null || state.alive) {
        postResult("error", "No dead pet state available.");
        return;
      }
      const blocked = leaderboardBlockedReason(state, this.isDevModeActive());
      if (blocked !== null) {
        postResult("error", blocked);
        return;
      }

      const user = await this.resolveLeaderboardUser(true);
      if (!user.ok) {
        if (user.reason === "no_session") { postResult("cancelled"); return; }
        if (user.reason === "auth_expired") { this.markLeaderboardAuthExpired(false); }
        postResult("error", describeGithubUserFailure(user));
        return;
      }
      const { session, username } = user;
      this.setLeaderboardUsername(username);
      this.clearLeaderboardAuthExpired();

      // Require the user to type their pet's name — blocks automated API submissions
      const confirmed = await vscode.window.showInputBox({
        title: "Confirm Leaderboard Submission",
        prompt: `Type your pet's name to confirm submission`,
        placeHolder: state.name,
        validateInput: (v) => v === state.name ? null : "Name doesn't match — check spelling and case",
      });
      if (!confirmed) {
        postResult("cancelled");
        return;
      }

      const { title: issueTitle, body: issueBody } = this.buildScoreIssue(state, username);

      try {
        const issueRes = await fetch(
          `https://api.github.com/repos/${LEADERBOARD_REPO_OWNER}/${LEADERBOARD_REPO_NAME}/issues`,
          {
            method: "POST",
            headers: {
              "Authorization": `token ${session.accessToken}`,
              "Accept": "application/vnd.github+json",
              "Content-Type": "application/json",
              "User-Agent": "Codotchi-VSCode",
            },
            body: JSON.stringify({ title: issueTitle, body: issueBody }),
          }
        );
        if (issueRes.status === 201) {
          postResult("success");
        } else if (isAuthFailure(issueRes)) {
          this.markLeaderboardAuthExpired(false);
          postResult("error", "GitHub sign-in expired or lacks access — try again and accept the GitHub sign-in prompt.");
        } else {
          const errBody = await issueRes.text().catch(() => "");
          postResult("error", `Failed to create issue (HTTP ${issueRes.status}): ${errBody.slice(0, 120)}`);
        }
      } catch {
        postResult("error", "Network error creating GitHub issue.");
      }
    } catch {
      postResult("error", "Unexpected error during submission.");
    }
  }

  /** Silently submit the dead pet to the leaderboard using the existing GitHub session.
   *  Called automatically on first death tick when the user is subscribed to the live board.
   *  Uses createIfNone:false so no auth popup is shown. */
  async autoSubmitLeaderboard(): Promise<void> {
    try {
      const state = this.getCurrentState();
      if (state === null || state.alive) { return; }
      if (leaderboardBlockedReason(state, this.isDevModeActive()) !== null) { return; }

      const user = await this.resolveLeaderboardUser(false).catch(() => null);
      if (!user) { return; }
      if (!user.ok) {
        if (user.reason === "auth_expired") { this.markLeaderboardAuthExpired(true); }
        return;
      }
      const { session, username } = user;
      this.setLeaderboardUsername(username);
      this.clearLeaderboardAuthExpired();

      const { title: issueTitle, body: issueBody } = this.buildScoreIssue(state, username);

      const issueRes = await fetch(
        `https://api.github.com/repos/${LEADERBOARD_REPO_OWNER}/${LEADERBOARD_REPO_NAME}/issues`,
        {
          method: "POST",
          headers: {
            "Authorization": `token ${session.accessToken}`,
            "Accept": "application/vnd.github+json",
            "Content-Type": "application/json",
            "User-Agent": "Codotchi-VSCode",
          },
          body: JSON.stringify({ title: issueTitle, body: issueBody }),
        }
      );
      if (isAuthFailure(issueRes)) { this.markLeaderboardAuthExpired(true); }
    } catch {
      // Auto-submit is best-effort; only an expired sign-in is surfaced
    }
  }

  private static readonly STAGE_ORDER: Record<string, number> = { egg: 0, baby: 1, child: 2, teen: 3, adult: 4, senior: 5 };

  /** Fetch scores.json and compute current rank; result is cached for 5 minutes.
   *  Pass username so the user's own live entry is excluded from the pool —
   *  the unconditional +1 at the end already accounts for the current user. */
  async fetchLiveRank(ageDays: number, stage: string, username: string | null = null, spawnedAt: number | null = null): Promise<void> {
    const now = Date.now();
    if (this.rankCache && (now - this.rankCache.at) < SidebarProvider.RANK_CACHE_TTL_MS) {
      return; // still fresh
    }
    try {
      const headers = { "Accept": "application/json", "User-Agent": "Codotchi-VSCode" };
      const t = Date.now();
      const [scoresRes, liveRes] = await Promise.all([
        fetch(`${SidebarProvider.SCORES_JSON_URL}?t=${t}`, { headers }),
        fetch(`${SidebarProvider.LIVE_JSON_URL}?t=${t}`, { headers }).catch(() => null),
      ]);
      if (!scoresRes.ok) { return; }
      const scoresJson = await scoresRes.json() as { scores?: Array<{ ageDays: number; stage?: string }> } | Array<{ ageDays: number; stage?: string }>;
      const scores: Array<{ ageDays: number; stage?: string }> = Array.isArray(scoresJson) ? scoresJson : (scoresJson.scores ?? []);
      const liveJson: Array<{ ageDays?: number; stage?: string; updatedAt?: number; username?: string; petRunId?: string; spawnedAt?: number }> = liveRes?.ok
        ? await liveRes.json().catch(() => []) as Array<{ ageDays?: number; stage?: string; updatedAt?: number; username?: string; petRunId?: string; spawnedAt?: number }> : [];
      const staleMs = 48 * 60 * 60 * 1000;
      const selfRunId = vscode.env.machineId;
      // Exclude own entry by petRunId or spawnedAt — username exclusion was too broad.
      const freshLive = liveJson
        .filter(e => e.updatedAt && (now - e.updatedAt) < staleMs)
        .filter(e => e.petRunId !== selfRunId && !(spawnedAt && e.spawnedAt === spawnedAt))
        .map(e => ({
          ageDays: e.ageDays ?? 0,
          stage: e.stage,
        }));
      const combined = (scores as Array<{ ageDays: number; stage?: string }>).concat(freshLive);
      const myStageRank = SidebarProvider.STAGE_ORDER[stage] ?? 0;
      const rank = combined.filter(s => {
        const sStageRank = SidebarProvider.STAGE_ORDER[s.stage ?? ""] ?? 0;
        if (sStageRank !== myStageRank) return sStageRank > myStageRank;
        return (s.ageDays ?? 0) > ageDays;
      }).length + 1;
      this.rankCache = { rank, total: combined.length + 1, at: now };
    } catch {
      // Network failure — keep stale cache if available
    }
  }

  /** Sign in to GitHub for the leaderboard and cache the resolved username. */
  async handleSignInLeaderboard(): Promise<void> {
    const postResult = (username: string | null, error?: string): void => {
      this.hosts.broadcast({ type: "leaderboard_sign_in_result", username, error });
    };
    try {
      const user = await this.resolveLeaderboardUser(true);
      if (!user.ok) {
        this.setLeaderboardUsername(null);
        postResult(null, describeGithubUserFailure(user));
        return;
      }
      this.setLeaderboardUsername(user.username);
      this.clearLeaderboardAuthExpired();
      postResult(user.username);
      const current = this.getCurrentState();
      if (current !== null) { this.onStateUpdate(current); }
    } catch (err) {
      // User dismissed the sign-in dialog or the auth provider failed.
      postResult(null, err instanceof Error && err.message ? `Sign-in failed: ${err.message}` : "Sign-in failed — try again.");
    }
  }

  /** Push current pet state to the live leaderboard via a GitHub issue.
   *  The process-leaderboard-live workflow reads the issue, upserts the entry
   *  in live.json on the leaderboard branch, then closes the issue.
   *  Pass promptAuth=true when triggered by a user action (subscribe click) so
   *  VS Code shows the GitHub OAuth popup. Keep false for background hourly pushes. */
  async pushLiveScore(state: PetState, promptAuth = false): Promise<void> {
    if (!state.alive) { return; }
    if (leaderboardBlockedReason(state, this.isDevModeActive()) !== null) { return; }
    try {
      const user = await this.resolveLeaderboardUser(promptAuth);
      if (!user.ok) {
        if (user.reason === "auth_expired") { this.markLeaderboardAuthExpired(!promptAuth); }
        return;
      }
      const current = this.getCurrentState();
      if (!current?.alive || current.spawnedAt !== state.spawnedAt || leaderboardBlockedReason(current, this.isDevModeActive()) !== null) { return; }
      const { session, username } = user;
      this.setLeaderboardUsername(username);

      const authHeaders = {
        "Authorization": `token ${session.accessToken}`,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "Codotchi-VSCode",
      };

      const updatedAt = Date.now();
      const clientVersion = this.clientVersion();
      const entry = {
        schemaVersion: 2,
        username,
        petName:   state.name,
        petRunId:  vscode.env.machineId,
        spawnedAt: state.spawnedAt,
        ageDays:   state.ageDays,
        stage:     state.stage,
        petType:   state.petType,
        updatedAt,
        clientVersion,
        sig: signSubmission({
          kind: "live", githubUsername: username, petName: state.name, ageDays: state.ageDays,
          stage: state.stage, petType: state.petType, spawnedAt: state.spawnedAt, at: updatedAt,
          petRunId: vscode.env.machineId, clientVersion,
        }),
      };

      const issueRes = await fetch(
        `https://api.github.com/repos/${LEADERBOARD_REPO_OWNER}/${LEADERBOARD_REPO_NAME}/issues`,
        {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            title: `[Live] ${username} — ${state.name} (${state.ageDays}d ${state.stage})`,
            body:  JSON.stringify(entry),
          }),
        }
      );

      if (isAuthFailure(issueRes)) {
        this.markLeaderboardAuthExpired(!promptAuth);
        return;
      }
      if (issueRes.status === 201) {
        this.clearLeaderboardAuthExpired();
        await this.context.globalState.update("leaderboardLastPushedAt", Date.now());
        // Refresh sidebar so "last synced" timestamp updates immediately.
        const current = this.getCurrentState();
        if (current !== null) { this.onStateUpdate(current); }
      }
    } catch {
      // Live push is best-effort; never surface errors to the user
    }
  }

  private isWithdrawalPending(state: PetState): boolean {
    return isDeathlessPet(state) && this.context.globalState.get(`leaderboardWithdrawal:${state.spawnedAt}`, false);
  }

  private async withdrawLeaderboard(state: PetState, interactive: boolean): Promise<void> {
    if (this.withdrawalsInFlight.has(state.spawnedAt)) { return; }
    this.withdrawalsInFlight.add(state.spawnedAt);
    const key = `leaderboardWithdrawal:${state.spawnedAt}`;
    const report = (status: string, message: string): void => {
      this.hosts.broadcast({ type: "leaderboard_withdrawal_result", spawnedAt: state.spawnedAt, status, message });
    };
    try {
      await this.context.globalState.update(key, true);
      report("pending", "Requesting leaderboard removal…");
      const message = await this.requestLeaderboardDelete(state, interactive, true);
      if (message) {
        report("error", message);
      } else {
        await this.context.globalState.update(key, undefined);
        report("success", "Removal requested. The leaderboard may take a moment to update.");
      }
    } catch {
      report("error", "Could not request leaderboard removal. Please retry.");
    } finally {
      this.withdrawalsInFlight.delete(state.spawnedAt);
      const current = this.getCurrentState();
      if (current !== null) { this.onStateUpdate(current); }
    }
  }

  /** Request deletion of the user's finished leaderboard entry via a GitHub issue. */
  private async handleLeaderboardDelete(): Promise<void> {
    const postResult = (status: string, message?: string): void => {
      this.hosts.broadcast({ type: "leaderboard_delete_result", status, message });
    };
    const state = this.getCurrentState();
    if (state === null || state.alive) {
      postResult("error", "No finished run state available.");
      return;
    }
    try {
      const message = await this.requestLeaderboardDelete(state, true, false);
      if (message === "sign_in_required") { postResult("cancelled"); }
      else if (message) { postResult("error", message); }
      else { postResult("success"); }
    } catch {
      postResult("error", "Unexpected error during deletion request.");
    }
  }

  private async requestLeaderboardDelete(state: PetState, interactive: boolean, withdraw: boolean): Promise<string | null> {
    const user = await this.resolveLeaderboardUser(interactive);
    if (!user.ok) {
      if (user.reason === "no_session") {
        return withdraw ? "If this pet was listed, retry with the GitHub account that posted it." : "sign_in_required";
      }
      if (user.reason === "auth_expired") { this.markLeaderboardAuthExpired(false); }
      return describeGithubUserFailure(user);
    }
    const { session, username } = user;
    this.setLeaderboardUsername(username);
    this.clearLeaderboardAuthExpired();

    const deleteData = {
      schemaVersion: 1,
      githubUsername: username,
      petRunId: state.spawnedAt,
      ...(withdraw ? { withdraw: true } : { petName: state.name }),
    };
    const issueBody =
      `Leaderboard deletion request.\n\n\`\`\`json\n${JSON.stringify(deleteData, null, 2)}\n\`\`\``;
    const issueTitle = `[Leaderboard Delete] ${withdraw ? "Withdraw pet run" : state.name} — @${username}`;

    const issueRes = await fetch(
      `https://api.github.com/repos/${LEADERBOARD_REPO_OWNER}/${LEADERBOARD_REPO_NAME}/issues`,
      {
        method: "POST",
        headers: {
          "Authorization": `token ${session.accessToken}`,
          "Accept": "application/vnd.github+json",
          "Content-Type": "application/json",
          "User-Agent": "Codotchi-VSCode",
        },
        body: JSON.stringify({ title: issueTitle, body: issueBody }),
      }
    );
    if (issueRes.status === 201) { return null; }
    if (isAuthFailure(issueRes)) {
      this.markLeaderboardAuthExpired(false);
      return "GitHub sign-in expired or lacks access — try again and accept the GitHub sign-in prompt.";
    }
    const errBody = await issueRes.text().catch(() => "");
    return `Failed to create issue (HTTP ${issueRes.status}): ${errBody.slice(0, 120)}`;
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }

  /** Called by the toolbar pause/resume commands to toggle pause state externally. */
  handleExternalPauseToggle(): void {
    const state = this.getCurrentState();
    if (state === null) { return; }
    const nextState = state.paused ? resume(state) : pause(state);
    this.onStateUpdate(nextState);
  }
}
