// GENERATED from packages/core/src/commandRouter.ts by scripts/sync-core.mjs — do not edit here.
// Edit packages/core/src/commandRouter.ts, then run: node scripts/sync-core.mjs
/**
 * commandRouter.ts — turns a webview button press into a game engine call.
 *
 * Every host that shows the webview (the VS Code sidebar today, the mobile app
 * next) routes the same commands. The router holds the rules that are not tied
 * to any host: which actions are blocked while asleep or paused, custom
 * character limits, minigame results, the afterlife, and how a new pet hatches.
 * Anything that needs the host (leaderboard, token cost, opening URLs, the
 * high-score store) comes back as `{ kind: "host" }` for the host to handle.
 */

import {
  type PetState,
  type BossAccess,
  type TrainerProgress,
  feedMeal,
  startSnack,
  consumeSnack,
  play,
  applyMinigameResult,
  pat,
  sleep,
  wake,
  clean,
  giveMedicine,
  scold,
  praise,
  pause,
  resume,
  markDeathless,
  playWithFriend,
  giveFriendGift,
  sayGoodbyeToFriend,
  petCompanion,
  startFriendGame,
  useItem,
  buyItem,
  wearHat,
  acceptProposal,
  declineProposal,
  hatchHeir,
  createPet,
  renamePet,
} from "./gameEngine.js";
import { getCustomCharacterByPasscode, getCustomCharacterBySpriteType } from "./customCharacters.js";
import {
  type Afterlife,
  clearAfterlife,
  cremate,
  removeAfterlifeEntry,
  settleBeforeNewPet,
} from "./afterlife.js";

/** A message posted by the webview JS. */
export interface CommandMessage {
  command: string;
  feedType?: "meal" | "snack";
  /** Snacks on the webview's floor when Snack was pressed (the truth for the floor cap). */
  floorSnacks?: number;
  game?: string;
  result?: string;
  /** buy_item / use_item / friend_gift: which item. */
  itemId?: string;
  name?: string;
  petType?: string;
  /** afterlife_remove: the entry's spawnedAt. */
  spawnedAt?: number;
  /** new_game: explicit opt-in to a mortal, leaderboard-eligible hatch. */
  leaderboardMode?: boolean;
  /** new_game: hatch the dead pet's heir egg (next generation) instead of a fresh egg. */
  heir?: boolean;
}

/** Where the host keeps the afterlife (cremated pets). */
export interface AfterlifeStore {
  load(): Afterlife;
  save(afterlife: Afterlife): void;
}

/** Host-provided settings and storage. Read lazily, only by the commands that need them. */
export interface RouterDeps {
  bossAccess(): BossAccess;
  characterPasscode(): string;
  loadTrainer(): TrainerProgress | null;
  afterlife: AfterlifeStore;
  /** Doses that cure sickness. Absent: MEDICINE_DOSES_TO_CURE (the phone passes 1). */
  medicineDosesToCure?(): number;
}

export type RouteResult =
  /** Nothing to do (no pet yet, blocked while asleep or paused, refused, or unknown). */
  | { kind: "ignored" }
  /** Save and broadcast this state. `withdrawLeaderboard`: the pet just went deathless. */
  | { kind: "state"; next: PetState; withdrawLeaderboard?: boolean }
  /** There is no pet: show the new-game screen. */
  | { kind: "no_game" }
  /** A host-specific command (leaderboard, token cost, high score…): the host handles it. */
  | { kind: "host"; state: PetState | null };

/** Care actions refused while the pet sleeps (BUGFIX-002). */
export const SLEEP_BLOCKED: readonly string[] = [
  "feed", "play", "pat", "clean", "medicine", "scold", "praise", "token_cost", "friend_play", "friend_gift",
];

/** Everything refused while paused, except the pause toggle itself and new_game. */
export const PAUSE_BLOCKED: readonly string[] = [
  "feed", "snack_consumed", "play", "pat", "sleep", "wake", "clean", "medicine", "scold", "praise",
  "reset_high_score", "token_cost", "friend_play", "friend_gift", "accept_proposal", "decline_proposal",
];

/**
 * Route one webview command.
 *
 * @param state - The current pet, or null when no game has started.
 */
export function routeCommand(state: PetState | null, message: CommandMessage, deps: RouterDeps): RouteResult {
  // The high score lives with the host; it is handled before any pet checks.
  if (message.command === "reset_high_score") {
    return { kind: "host", state };
  }

  if (message.command === "afterlife_cremate") {
    if (state === null) { return { kind: "ignored" }; }
    deps.afterlife.save(cremate(deps.afterlife.load(), state));
    return { kind: "state", next: { ...state, events: [] } };
  }

  if (message.command === "afterlife_remove" || message.command === "afterlife_clear") {
    const current = deps.afterlife.load();
    deps.afterlife.save(message.command === "afterlife_clear"
      ? clearAfterlife(current)
      : removeAfterlifeEntry(current, typeof message.spawnedAt === "number" ? message.spawnedAt : -1));
    return state !== null ? { kind: "state", next: { ...state, events: [] } } : { kind: "no_game" };
  }

  if (state === null && message.command !== "new_game") {
    // No pet yet — nothing to do until a new game is started.
    return { kind: "ignored" };
  }
  if (state !== null && state.sleeping && SLEEP_BLOCKED.includes(message.command)) {
    return { kind: "ignored" };
  }
  if (state !== null && state.paused && PAUSE_BLOCKED.includes(message.command)) {
    return { kind: "ignored" };
  }

  if (message.command === "new_game") {
    return { kind: "state", next: newGame(state, message, deps) };
  }
  // Every command below needs a pet; the null check above guarantees one.
  const pet = state as PetState;
  const cc = getCustomCharacterBySpriteType(pet.spriteType);
  const next = (s: PetState): RouteResult => ({ kind: "state", next: s });

  switch (message.command) {
    case "feed": {
      if (message.feedType === "snack") {
        // Neither a stale host count nor a stale webview count may allow one snack too many.
        const fromWebview = typeof message.floorSnacks === "number" && Number.isFinite(message.floorSnacks)
          ? message.floorSnacks : 0;
        const floor = Math.max(pet.snacksOnFloor, fromWebview);
        return next(startSnack({ ...pet, snacksOnFloor: floor }, { maxPerCycle: cc?.feedSnackMaxPerCycle }));
      }
      return next(feedMeal(pet, pet.mealsGivenThisCycle, {
        maxPerCycle: cc?.feedMealMaxPerCycle,
        hungerMult:  cc?.feedHungerMult,
        weightGain:  cc?.feedMealWeightGain,
      }));
    }

    case "snack_consumed":
      return next(consumeSnack(pet, {
        hungerMult:    cc?.feedHungerMult,
        sickThreshold: cc?.snackSickThreshold,
        weightGain:    cc?.feedSnackWeightGain,
      }));

    case "play": {
      let played = play(pet, { weightLoss: cc?.playWeightLoss });
      if (message.game !== undefined && message.result !== undefined) {
        // Only apply the minigame happiness delta if play wasn't refused.
        if (!played.events.some((e) => e === "play_refused_no_energy" || e === "play_refused_sick")) {
          played = applyMinigameResult(played, message.game, message.result, deps.bossAccess());
        }
      }
      return next(played);
    }

    case "sleep":    return next(sleep(pet));
    case "wake":     return next(wake(pet));
    case "clean":    return next(clean(pet));
    case "medicine": return next(giveMedicine(pet, deps.medicineDosesToCure?.()));
    case "scold":    return next(scold(pet));
    case "praise":   return next(praise(pet, { breakWeightGain: cc?.breakNap?.weightGain }));
    case "pat":      return next(pat(pet));
    case "pause":    return next(pet.paused ? resume(pet) : pause(pet));

    case "make_deathless": {
      if (!pet.alive) { return { kind: "ignored" }; }
      const deathless = markDeathless(pet);
      if (deathless === pet) { return { kind: "ignored" }; }
      return { kind: "state", next: deathless, withdrawLeaderboard: true };
    }

    case "friend_play":
      return next(playWithFriend(pet, typeof message.result === "string" ? message.result : undefined));
    case "friend_play_start":
      return next(startFriendGame(pet));
    case "friend_gift":
      return next(giveFriendGift(pet, typeof message.itemId === "string" ? message.itemId : undefined));
    case "use_item":
      return typeof message.itemId === "string" ? next(useItem(pet, message.itemId)) : { kind: "ignored" };
    case "buy_item":
      return typeof message.itemId === "string" ? next(buyItem(pet, message.itemId)) : { kind: "ignored" };
    case "wear_hat":
      return typeof message.itemId === "string" ? next(wearHat(pet, message.itemId)) : { kind: "ignored" };
    case "rename":
      // Naming the pet after it hatches (or renaming it later)
      return typeof message.name === "string" ? next(renamePet(pet, message.name)) : { kind: "ignored" };
    case "friend_goodbye":   return next(sayGoodbyeToFriend(pet));
    case "pet_companion":    return next(petCompanion(pet));
    case "accept_proposal":  return next(acceptProposal(pet));
    case "decline_proposal": return next(declineProposal(pet));

    case "user_activity":
      // The host resets its idle timer on every message; no state change.
      return { kind: "ignored" };

    default:
      return { kind: "host", state: pet };
  }
}

/** Hatch a new pet (or the dead pet's heir), settling the afterlife first. */
function newGame(state: PetState | null, message: CommandMessage, deps: RouterDeps): PetState {
  const customChar = getCustomCharacterByPasscode(deps.characterPasscode());
  const defaultName = customChar?.defaultName ?? "Codotchi";
  const isTimChar   = customChar?.spriteType === "tim";
  const userTyped   = message.name?.trim() ?? "";
  const petName     = (isTimChar && userTyped.toLowerCase() === "codotchi")
                      ? defaultName
                      : (userTyped || defaultName);
  const petType = message.petType ?? "codeling";
  const unlockedCharacter = customChar?.spriteType ?? null;
  deps.afterlife.save(settleBeforeNewPet(deps.afterlife.load(), state));
  const trainer = state?.trainer ?? deps.loadTrainer();
  // An heir egg is only offered once its parent has died; it is used up either way.
  const heirName = userTyped || (state ? `${state.name} II` : defaultName);
  const heir = message.heir === true && state !== null && !state.alive ? hatchHeir(state, heirName, trainer) : null;
  const hatched = heir ?? createPet(petName, petType, unlockedCharacter, trainer);
  return message.leaderboardMode === true ? hatched : markDeathless(hatched);
}
