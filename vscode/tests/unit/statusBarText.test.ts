import { describe, it } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "fs";
import * as path from "path";
import { createPet, PetState } from "../../src/gameEngine";
import { ANIMAL_EMOJI, attentionCallLine, catFarewell, formatStatusBar } from "../../src/statusBarText";

function makePet(overrides: Partial<PetState> = {}): PetState {
  // Pinned: a random hatch could be the kangaroo, whose pat call has its own wording
  return { ...createPet("Pixel", "codeling"), spriteType: "classic", ...overrides };
}

describe("formatStatusBar", () => {
  it("has no ⚠ when no attention call is active", () => {
    const { text, tooltip } = formatStatusBar(makePet({ activeAttentionCall: null }));
    assert.ok(!text.includes("⚠"));
    assert.ok(!tooltip.includes("⚠"));
    assert.ok(text.includes("Pixel"));
  });

  it("prefixes the text with ⚠ and leads the tooltip with the call", () => {
    const { text, tooltip } = formatStatusBar(makePet({ activeAttentionCall: "pat" }));
    assert.ok(text.startsWith("⚠ "));
    assert.ok(tooltip.startsWith("⚠ Pixel wants a pat!"));
  });

  it("names the craved food for a craving call", () => {
    const pet = makePet({ activeAttentionCall: "craving", cravingFood: "snack" });
    assert.equal(attentionCallLine(pet), "⚠ Pixel is craving a snack!");
  });

  it("keeps the ⚠ Sick! tooltip line", () => {
    const { tooltip } = formatStatusBar(makePet({ sick: true }));
    assert.ok(tooltip.includes("⚠ Sick!"));
  });

  it("shows the gravestone when the pet is dead", () => {
    const { text } = formatStatusBar(makePet({ alive: false, activeAttentionCall: "hunger" }));
    assert.ok(text.includes("✝"));
    assert.ok(!text.startsWith("⚠"));
  });

  it("keeps the animal a secret until the egg hatches", () => {
    assert.ok(!formatStatusBar(makePet({ stage: "egg", spriteType: "dragon" })).tooltip.includes("Dragon"));
    assert.ok(formatStatusBar(makePet({ stage: "baby", spriteType: "dragon" })).tooltip.includes("Sprite: Dragon"));
  });

  it("shows the pet's own animal, the egg until it hatches, and 🤢 / 😴 when sick or asleep", () => {
    const awake = { activeAttentionCall: null, sick: false, sleeping: false, stage: "adult" as const };
    assert.ok(formatStatusBar(makePet({ ...awake, spriteType: "dog" })).text.startsWith("🐶 Pixel"));
    assert.ok(formatStatusBar(makePet({ ...awake, spriteType: "stu" })).text.startsWith("🍺 Pixel"));
    assert.ok(formatStatusBar(makePet({ ...awake, stage: "egg", spriteType: "dragon" })).text.startsWith("🥚 Pixel"));
    assert.ok(formatStatusBar(makePet({ ...awake, spriteType: "dog", sick: true })).text.startsWith("🤢 Pixel"));
    assert.ok(formatStatusBar(makePet({ ...awake, spriteType: "dog", sleeping: true })).text.startsWith("😴 Pixel"));
  });

  it("has an emoji for every pet type, matching PyCharm", () => {
    const root = path.join(__dirname, "../../../..");
    const engine = fs.readFileSync(path.join(root, "packages/core/src/gameEngine.ts"), "utf8");
    const types = new Set([...engine.matchAll(/"([a-z]+)"/g)].map((m) => m[1]).filter((t) => t in ANIMAL_EMOJI));
    for (const t of ["rat", "ox", "tiger", "rabbit", "dragon", "snake", "horse", "sheep", "monkey", "rooster", "dog", "pig", "cat", "kangaroo", "classic", "tim", "stu"]) {
      assert.ok(ANIMAL_EMOJI[t], t);
      assert.ok(types.has(t), t + " is a real sprite type");
    }
    const kt = fs.readFileSync(path.join(root, "pycharm/src/main/kotlin/com/codotchi/StatusBarText.kt"), "utf8");
    for (const [t, e] of Object.entries(ANIMAL_EMOJI)) { assert.ok(kt.includes(`"${t}" to "${e}"`), "PyCharm " + t); }
  });
});

describe("PyCharm status bar widgets", () => {
  // Each project window has its own widget. Keeping only the newest one left the
  // others frozen on their last text, so a ⚠ never cleared in those windows.
  const kt = (f: string): string =>
    fs.readFileSync(path.join(__dirname, "../../../../pycharm/src/main/kotlin/com/codotchi", f), "utf8");
  const plugin = kt("CodotchiPlugin.kt");

  it("updates every registered widget, not just the newest", () => {
    assert.doesNotMatch(plugin, /statusWidget\?\.update/);
    assert.match(plugin, /statusWidgets\.forEach \{ it\.update\(state\) \}/);
    assert.match(kt("CodotchiStatusWidgetFactory.kt"), /registerStatusWidget\(widget\)/);
  });

  it("drops a widget when its window closes", () => {
    assert.match(kt("CodotchiStatusWidget.kt"), /override fun dispose\(\)[\s\S]*unregisterStatusWidget\(this\)/);
  });
});

describe("cat farewell in the status bar", () => {
  it("a dead cat has moved on, with no cross", () => {
    const { text, tooltip } = formatStatusBar(makePet({ alive: false, spriteType: "cat", spawnedAt: 1001 }));
    assert.ok(text.includes("🐾") && !text.includes("✝"));
    assert.ok(tooltip.startsWith(`${makePet().name} has gone off hunting and moved on.`));
    assert.equal(catFarewell("Mog", 1000), "Mog has gone back to its original owners and moved on.");
  });

  it("a dead dog still passed away", () => {
    const { text, tooltip } = formatStatusBar(makePet({ alive: false, spriteType: "dog" }));
    assert.ok(text.includes("✝"));
    assert.ok(tooltip.includes("has passed away"));
  });
});
