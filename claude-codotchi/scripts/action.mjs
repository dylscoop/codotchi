/**
 * action.mjs — CLI handler for /codotchi slash command actions.
 *
 * Usage: node action.mjs <action> [value|name]
 *
 * Actions: status feed snack pat play sleep wake clean medicine friend playfriend gift goodbye petcat items use accept decline on off rename warnthreshold shoutthreshold orangethreshold redthreshold levels speechinterval emoji
 *
 * Prints ANSI art + status block or plain confirmation text to stdout.
 * Claude Code surfaces this output as the slash command result.
 */

import { fileURLToPath, pathToFileURL } from "url";
import path from "path";
import {
  loadStateFile,
  saveStateFile,
  loadConfig,
  saveConfig,
  accumulateDailyUsage,
  loadIDEStateFile,
} from "./state.mjs";
import { whimSpeech } from "./whimSpeech.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, "..", "dist");

async function loadEngine() {
  const ge = await import(pathToFileURL(path.join(distDir, "gameEngine.js")).href);
  const aa = await import(pathToFileURL(path.join(distDir, "asciiArt.js")).href);
  return { ge, aa };
}

function getOrCreateState(ge, file) {
  if (!file || !file.state) {
    const state = ge.createPet("Copilot", "codeling");
    return { state, isNew: true };
  }
  return { state: ge.deserialiseState(file.state), isNew: false };
}

async function main() {
  const args = process.argv.slice(2);
  const action = (args[0] ?? "status").toLowerCase();
  const valueArg = args[1];

  const { ge, aa } = await loadEngine();
  const cfg = loadConfig();
  const now = Date.now();
  const { costUsd: dailyCostUsd, tokens: dailyTokens, hourlyCostUsd, messageCount } = accumulateDailyUsage(
    process.env.CLAUDE_CODE_SESSION_ID
  );

  let file = loadStateFile();
  let { state, isNew } = getOrCreateState(ge, file);
  if (!file) {
    file = {
      state: ge.serialiseState(state),
      savedAt: now,
      terminalEnabled: cfg.terminalEnabled,
      createdDate: new Date().toISOString().slice(0, 10),
      totalMessages: 0,
    };
  }

  // Read VS Code and PyCharm pets — same live-window logic as opencode.
  const LIVE_THRESHOLD_MS = 60_000;
  const idePets = [];
  for (const ide of ["vscode", "pycharm"]) {
    if (file._anchor?.ide === ide) continue; // already the primary pet, don't peek at it too
    const ideFile = loadIDEStateFile(ide);
    if (!ideFile) { continue; }
    const elapsed = (now - (ideFile.savedAt ?? 0)) / 1_000;
    const ideState = ge.deserialiseState(ideFile.state);
    idePets.push({ ide, state: ge.applyOfflineDecay(ideState, elapsed), savedAt: ideFile.savedAt ?? 0 });
  }
  idePets.sort((a, b) => b.savedAt - a.savedAt);
  const livePets = idePets.filter(p => (now - p.savedAt) < LIVE_THRESHOLD_MS);

  const gameConfig = ge.LOCAL_PET_GAME_CONFIG ?? ge.DEFAULT_GAME_CONFIG;
  let message = "";
  let showArt = true;

  switch (action) {
    case "status":
      // Fall through to art render below.
      break;

    case "feed": {
      state = ge.feedMeal(state);
      message = state.events.includes("meal_refused_egg") ? "Still an egg — eggs don't eat yet."
        : state.events.includes("meal_refused_sick") ? "Too sick to eat — give medicine first."
        : state.events.includes("meal_refused") ? "Meal allowance used up — finish a full sleep to replenish it."
        : state.events?.includes("attention_call_answered_craving") ? whimSpeech("craving")
        : "Nom nom! Hunger restored.";
      break;
    }

    case "pat": {
      const result = ge.pat(state, gameConfig);
      state = result.state ?? result;
      message = state.events?.includes("attention_call_answered_pat") ? whimSpeech("pat") : "Pat given! Happiness boosted.";
      break;
    }

    case "play": {
      // No mini-game in the terminal — play() applies the stat changes and
      // answers a "play" (or "unhappiness") attention call.
      const next = ge.play(state);
      if (next.events.includes("play_refused_sick")) {
        message = "Too sick to play — give medicine first.";
      } else if (next.events.includes("play_refused_no_energy")) {
        message = "Too tired to play right now.";
      } else {
        const answered = next.events.includes("attention_call_answered_play");
        state = next;
        message = answered ? whimSpeech("play") : "Played a game! Happiness boosted.";
      }
      break;
    }

    case "snack": {
      // The IDE drops a snack on the floor and the pet walks to it; in the
      // terminal it's eaten straight away. startSnack answers a snack craving.
      const placed = ge.startSnack(state);
      if (placed.events.includes("snack_refused_egg")) {
        message = "Still an egg — eggs don't eat yet.";
      } else if (placed.events.includes("snack_refused_sick")) {
        message = "Too sick for a snack — give medicine first.";
      } else if (placed.events.includes("snack_refused")) {
        message = "No more snacks right now.";
      } else {
        const answered = placed.events.includes("attention_call_answered_craving");
        const eaten = ge.consumeSnack(placed);
        state = eaten;
        message = eaten.events.includes("became_sick")
          ? "Crunch! ...too many snacks in a row — they feel sick."
          : answered ? whimSpeech("craving") : "Crunch! Snack eaten.";
      }
      break;
    }

    case "sleep": {
      if (state.sleeping) {
        message = "Already sleeping.";
      } else {
        const result = ge.sleep(state, gameConfig);
        state = result.state ?? result;
        message = state.events.includes("sleep_refused_high_energy")
          ? `${state.name} is not tired enough to sleep yet`
          : "Goodnight! Zzzz...";
      }
      break;
    }

    case "wake": {
      if (!state.sleeping) {
        message = "Already awake!";
      } else {
        state = ge.wake(state);
        message = state.events.includes("break_nap_no_wake")
          ? `Shh — on a break nap. Wakes up on their own in about ${Math.max(1, Math.ceil(state.breakNapTicksRemaining * 3 / 60))} min.`
          : "Wakey wakey!";
      }
      break;
    }

    case "clean": {
      const result = ge.clean(state, gameConfig);
      state = result.state ?? result;
      message = "All cleaned up!";
      break;
    }

    case "medicine": {
      state = ge.giveMedicine(state);
      message = state.events.includes("medicine_not_needed")
        ? "Not sick — medicine refused."
        : state.sick
          ? `Medicine given. Still recovering... (${ge.MEDICINE_DOSES_TO_CURE - state.medicineDosesGiven} more dose${ge.MEDICINE_DOSES_TO_CURE - state.medicineDosesGiven === 1 ? "" : "s"} to go)`
          : "Medicine given. Feeling better!";
      break;
    }

    case "on":
      cfg.terminalEnabled = true;
      saveConfig(cfg);
      file.terminalEnabled = true;
      message = "ASCII art enabled.";
      showArt = false;
      break;

    case "off":
      cfg.terminalEnabled = false;
      saveConfig(cfg);
      file.terminalEnabled = false;
      message = "ASCII art disabled.";
      showArt = false;
      break;

    case "rename": {
      const newName = valueArg ?? args.slice(1).join(" ");
      if (!newName) {
        message = "Usage: /codotchi rename <name>";
        showArt = false;
      } else {
        // renamePet also marks the name as chosen, so the IDE won't ask again after hatching
        state = ge.renamePet(state, newName);
        message = `Renamed to ${state.name}!`;
      }
      break;
    }

    case "warnthreshold": {
      const val = parseFloat(valueArg);
      if (isNaN(val) || val < 0) {
        message = "Usage: /codotchi warnthreshold <amount> (USD, e.g. 30)";
        showArt = false;
      } else {
        cfg.warnThresholdUsd = val;
        saveConfig(cfg);
        message = `Warning threshold set to $${val}.`;
        showArt = false;
      }
      break;
    }

    case "shoutthreshold": {
      const val = parseFloat(valueArg);
      if (isNaN(val) || val < 0) {
        message = "Usage: /codotchi shoutthreshold <amount> (USD, e.g. 50)";
        showArt = false;
      } else {
        cfg.shoutThresholdUsd = val;
        saveConfig(cfg);
        message = `Shout threshold set to $${val}.`;
        showArt = false;
      }
      break;
    }

    case "orangethreshold": {
      const val = parseFloat(valueArg);
      if (isNaN(val) || val < 0) {
        message = "Usage: /codotchi orangethreshold <amount> (USD, e.g. 30)";
        showArt = false;
      } else {
        cfg.warnThresholdUsd = val;
        saveConfig(cfg);
        message = `Orange threshold set to $${val}.`;
        showArt = false;
      }
      break;
    }

    case "redthreshold": {
      const val = parseFloat(valueArg);
      if (isNaN(val) || val < 0) {
        message = "Usage: /codotchi redthreshold <amount> (USD, e.g. 50)";
        showArt = false;
      } else {
        cfg.shoutThresholdUsd = val;
        saveConfig(cfg);
        message = `Red threshold set to $${val}.`;
        showArt = false;
      }
      break;
    }

    case "levels": {
      const orange = cfg.warnThresholdUsd ?? 30;
      const red = cfg.shoutThresholdUsd ?? 50;
      message = `Usage levels:\n🟢 Green  : $0 – $${orange}\n🟠 Orange : $${orange} – $${red}\n🔴 Red    : $${red}+\n\nSet with: /codotchi orangethreshold <n>  /codotchi redthreshold <n>`;
      showArt = false;
      break;
    }

    case "emoji": {
      const arg = (valueArg ?? "").trim();
      if (!arg) {
        const modeLabel = cfg.statuslineMode === "emoji" ? "emoji" : "full";
        const emojiLabel = cfg.statuslineEmoji ? cfg.statuslineEmoji : "auto";
        message = `Usage: /codotchi emoji <emoji|auto|off>  (current: ${modeLabel}, emoji: ${emojiLabel})`;
        showArt = false;
      } else if (arg.toLowerCase() === "off" || arg.toLowerCase() === "full") {
        cfg.statuslineMode = "full";
        saveConfig(cfg);
        message = "Statusline set back to the full ASCII pet.";
        showArt = false;
      } else if (arg.toLowerCase() === "auto") {
        cfg.statuslineMode = "emoji";
        cfg.statuslineEmoji = null;
        saveConfig(cfg);
        message = "Statusline emoji will auto-match your pet.";
        showArt = false;
      } else {
        cfg.statuslineMode = "emoji";
        cfg.statuslineEmoji = arg;
        saveConfig(cfg);
        message = `Statusline emoji set to ${arg}.`;
        showArt = false;
      }
      break;
    }

    case "speechinterval": {
      if (valueArg === "off" || valueArg === "0") {
        cfg.petSpeechIntervalMs = 0;
        saveConfig(cfg);
        message = "Mid-session pet speech disabled.";
        showArt = false;
      } else {
        const secs = parseFloat(valueArg);
        if (isNaN(secs) || secs <= 0) {
          const currentSecs = cfg.petSpeechIntervalMs > 0 ? cfg.petSpeechIntervalMs / 1000 : 0;
          const currentLabel = currentSecs > 0 ? `${currentSecs}s` : "off";
          message = `Usage: /codotchi speechinterval <seconds|off>  (current: ${currentLabel})`;
          showArt = false;
        } else {
          cfg.petSpeechIntervalMs = secs * 1000;
          saveConfig(cfg);
          message = `Pet will speak every ${secs}s during active coding.`;
          showArt = false;
        }
      }
      break;
    }

    case "friend": {
      // Friend, visit, partner, heir egg and any offer (v2.36.0)
      const lines = ge.socialSummaryLines(state);
      message = lines.length > 0
        ? `${state.name}'s friends and family:\n${lines.join("\n")}`
        : `${state.name} hasn't made a friend yet — a friend pet drops by now and then once your pet is a child.`;
      break;
    }

    case "petcat": {
      const next = ge.petCompanion(state);
      if (next.events.includes("companion_petted")) { state = next; }
      message = ge.companionActionMessage(next);
      break;
    }

    case "playfriend":
    case "gift":
    case "goodbye":
    case "accept":
    case "decline": {
      const next = action === "playfriend" ? ge.playWithFriend(state)
        : action === "gift" ? ge.giveFriendGift(state, valueArg ? valueArg.trim().toLowerCase() : undefined)
        : action === "goodbye" ? ge.sayGoodbyeToFriend(state)
        : action === "accept" ? ge.acceptProposal(state)
        : ge.declineProposal(state);
      if (!next.events.some((e) => e.endsWith("_refused"))) { state = next; }
      message = ge.socialActionMessage(next);
      break;
    }

    case "items": {
      message = ge.itemListLines(state).join("\n");
      break;
    }

    case "shop": {
      message = ge.shopLines(state.trainer).join("\n");
      break;
    }

    case "buy": {
      const itemId = (valueArg ?? "").trim().toLowerCase();
      const next = ge.buyItem(state, itemId);
      if (next.events.includes(`shop_bought_${itemId}`)) { state = next; }
      message = ge.shopPurchaseMessage(next, itemId);
      break;
    }

    case "use": {
      const itemId = (valueArg ?? "").trim().toLowerCase();
      const next = ge.useItem(state, itemId);
      if (!next.events.includes("item_refused")) { state = next; }
      message = ge.itemActionMessage(next, itemId);
      break;
    }

    default:
      message = `Unknown action: ${action}. Try /codotchi help.`;
      showArt = false;
  }

  // Save state.
  file.state = ge.serialiseState(state);
  file.savedAt = now;
  saveStateFile(file);

  // Derive speech context for bubble colour and status message.
  const contextSpeech = aa.buildContextualSpeech(
    state, 0, 0, 0, file.totalMessages ?? 0, false,
    dailyCostUsd, dailyTokens,
    cfg.warnThresholdUsd ?? 30, cfg.shoutThresholdUsd ?? 50,
    hourlyCostUsd, /*lastHourTokens*/ 0, messageCount, { costStyle: "hourlyRate" }
  );
  const { bubbleColor, tierEmoji } = contextSpeech;

  // Render output. ANSI is stripped because this text is ultimately relayed
  // by the model into a markdown chat response (see BUGFIX-136), not printed
  // to a raw terminal, so escape codes would appear as garbage and stray
  // underscores in the art would be parsed as markdown emphasis.
  if (!state.alive && livePets.length === 0) {
    const score = ge.oldAgeCareScore(state);
    process.stdout.write(`${state.name} has passed away.` + (score === null ? "" : `\nCare score: ${score}`) + "\n");
  } else if (showArt && cfg.terminalEnabled !== false) {
    // Only show the local Claude Code pet when no IDE pet is live — it is a
    // fallback placeholder and should be suppressed while an IDE extension is active.
    if (livePets.length === 0) {
      const bubble = aa.buildSpeechBubble(
        state.stage, state.mood, message || contextSpeech.message,
        state.name, state.spriteType,
        undefined, bubbleColor, tierEmoji
      );
      process.stdout.write(aa.stripAnsi(bubble) + "\n");
    }

    // Also render any live IDE pets (VS Code / PyCharm) that are active.
    for (const { ide, state: ideState } of livePets) {
      if (!ideState.alive) {
        const score = ge.oldAgeCareScore(ideState);
        process.stdout.write(`${ideState.name} has passed away.` + (score === null ? "" : `\nCare score: ${score}`) + "\n");
        continue;
      }
      const ideContext = aa.buildContextualSpeech(
        ideState, 0, 0, 0, 0, false,
        0, 0, cfg.warnThresholdUsd ?? 30, cfg.shoutThresholdUsd ?? 50, 0, 0, 0, { costStyle: "hourlyRate" }
      );
      const ideBubble = aa.buildSpeechBubble(
        ideState.stage, ideState.mood, ideContext.message,
        ideState.name, ideState.spriteType,
        undefined, ideContext.bubbleColor, ideContext.tierEmoji
      );
      process.stdout.write(aa.stripAnsi(ideBubble) + "\n");
    }
  } else {
    if (message) process.stdout.write(message + "\n");
    else process.stdout.write(aa.stripAnsi(aa.buildStatusBlock({ ...state, levels: cfg.levelsEnabled !== false })) + "\n");
  }
}

main().catch((err) => {
  process.stderr.write(`codotchi action error: ${err.message}\n`);
  process.exit(1);
});
