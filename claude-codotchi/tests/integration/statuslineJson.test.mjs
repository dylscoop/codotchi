/**
 * statuslineJson.test.mjs
 *
 * End-to-end test for `statusline.mjs --json`, the data the hooks module
 * (hooks/register.tsx) draws beside the prompt: writes a VS Code pet, spawns
 * the script and checks the plain-text view it prints.
 *
 * Requires the plugin to be built first (`npm run build`, from claude-codotchi/).
 *
 * Run with:
 *   node --test tests/integration/statuslineJson.test.mjs
 *   (from claude-codotchi/)
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const scriptsDir = path.join(__dirname, "..", "..", "scripts");
const distDir = path.join(__dirname, "..", "..", "dist");
const actionScript = path.join(scriptsDir, "action.mjs");
const statuslineScript = path.join(scriptsDir, "statusline.mjs");

function ideBase(tmpBase) {
  return process.platform === "win32" ? tmpBase : path.join(tmpBase, ".config");
}

function baseEnv(tmpBase) {
  return {
    ...process.env,
    APPDATA: tmpBase,
    HOME: tmpBase,
    USERPROFILE: tmpBase,
    CLAUDE_PLUGIN_DATA: path.join(tmpBase, "claude-plugin-data"),
    CLAUDE_CODE_SESSION_ID: "",
    CODOTCHI_NO_RANK: "1",
  };
}

function runStatusline(tmpBase, ...args) {
  return execFileSync("node", [statuslineScript, ...args], {
    env: { ...baseEnv(tmpBase), COLUMNS: "60" },
    input: "{}",
    encoding: "utf8",
  });
}

async function withPet(extra, fn) {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "codotchi-json-test-"));
  try {
    const ge = await import(pathToFileURL(path.join(distDir, "gameEngine.js")).href);
    const pet = { ...ge.createPet("Jsonny", "codeling", "classic"), stage: "adult", ...extra };
    const dir = path.join(ideBase(tmpBase), "codotchi", "vscode");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "state.json"),
      JSON.stringify({ state: ge.serialiseState(pet), savedAt: Date.now() }), "utf8");
    await fn(tmpBase);
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }
}

describe("statusline.mjs --json (integration)", () => {
  it("prints the pet's art, stage colour and speech as plain data", async () => {
    await withPet({}, async (tmpBase) => {
      const view = JSON.parse(runStatusline(tmpBase, "--json"));
      assert.equal(view.enabled, true);
      assert.equal(view.pets.length, 1);
      const pet = view.pets[0];
      assert.equal(pet.name, "Jsonny");
      assert.equal(pet.stage, "adult");
      assert.equal(pet.alive, true);
      assert.equal(pet.color, "blue");
      assert.ok(pet.art.length >= 4);
      assert.ok(pet.bubble.length >= 3);
      assert.ok(pet.message.length > 0);
      assert.doesNotMatch(JSON.stringify(view), /\\u001b/, "no ANSI codes");
    });
  });

  it("an attention call shows in the view", async () => {
    await withPet({ activeAttentionCall: "pat" }, async (tmpBase) => {
      const pet = JSON.parse(runStatusline(tmpBase, "--json")).pets[0];
      assert.equal(pet.call, "wants a pat");
      assert.equal(pet.bubbleColor, "yellow");
    });
  });

  it("--segment prints one line: name, emoji, the call and no gift instructions", async () => {
    await withPet({ activeAttentionCall: "gift" }, async (tmpBase) => {
      const out = runStatusline(tmpBase, "--segment").trimEnd();
      assert.equal(out.split("\n").length, 1);
      assert.match(out, /^Jsonny +\S+ +⚠ has a gift$/u);
      assert.doesNotMatch(out, /praise|IDE|\x1b\[/i);
    });
  });

  it("--segment keeps a steady width as the emoji moves", async () => {
    await withPet({}, async (tmpBase) => {
      const a = runStatusline(tmpBase, "--segment").replace(/\r?\n$/, "");
      await new Promise(r => setTimeout(r, 1100));
      const b = runStatusline(tmpBase, "--segment").replace(/\r?\n$/, "");
      assert.ok(a.startsWith("Jsonny "));
      assert.equal(a.length, b.length);
    });
  });

  it("two IDE pets take turns, switching every PET_SWAP_MS like OpenCode", async () => {
    await withPet({}, async (tmpBase) => {
      const ge = await import(pathToFileURL(path.join(distDir, "gameEngine.js")).href);
      const aa = await import(pathToFileURL(path.join(distDir, "asciiArt.js")).href);
      const dir = path.join(ideBase(tmpBase), "codotchi", "pycharm");
      fs.mkdirSync(dir, { recursive: true });
      const second = { ...ge.createPet("Pyper", "codeling", "classic"), stage: "adult" };
      fs.writeFileSync(path.join(dir, "state.json"),
        JSON.stringify({ state: ge.serialiseState(second), savedAt: Date.now() }), "utf8");
      assert.equal(aa.PET_SWAP_MS, 120_000);
      // Retry across a slot boundary rather than flake on it.
      for (let attempt = 0; attempt < 3; attempt++) {
        const expected = ["Jsonny", "Pyper"][aa.petSwapIndex(2, Date.now())];
        const shown = JSON.parse(runStatusline(tmpBase, "--json")).pets[0].name;
        const segment = runStatusline(tmpBase, "--segment");
        if (expected !== ["Jsonny", "Pyper"][aa.petSwapIndex(2, Date.now())]) continue;
        assert.equal(shown, expected);
        assert.ok(segment.startsWith(expected + " "));
        return;
      }
      assert.fail("slot kept changing");
    });
  });

  it("/codotchi off turns the view off", async () => {
    await withPet({}, async (tmpBase) => {
      execFileSync("node", [actionScript, "off"], { env: baseEnv(tmpBase), encoding: "utf8" });
      assert.equal(JSON.parse(runStatusline(tmpBase, "--json")).enabled, false);
    });
  });

  it("without --json the status line output is unchanged (ANSI art)", async () => {
    await withPet({}, async (tmpBase) => {
      const out = runStatusline(tmpBase);
      assert.match(out, /\x1b\[/);
      assert.match(out, /Jsonny/);
      assert.throws(() => JSON.parse(out));
    });
  });
});
