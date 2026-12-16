/**
 * Live leaderboard push interval setting (10, 30 or 60 minutes).
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";

const read = (file: string) => fs.readFileSync(path.join(__dirname, "../../..", file), "utf8");

describe("live push interval", () => {
  it("offers only 10, 30 and 60 minutes, defaulting to 30", () => {
    const pkg = JSON.parse(read("package.json"));
    const sections = pkg.contributes.configuration as { properties: Record<string, { enum?: number[]; default?: number }> }[];
    const prop = sections.map((s) => s.properties["codotchi.leaderboard.livePushIntervalMinutes"]).find(Boolean);
    assert.ok(prop);
    assert.deepEqual(prop.enum, [10, 30, 60]);
    assert.equal(prop.default, 30);
  });

  it("normalises unknown values to 30 in both IDEs", () => {
    const ext = read("src/extension.ts");
    assert.match(ext, /value === 10 \|\| value === 30 \|\| value === 60 \? value : 30/);
    assert.match(ext, /get<number>\("leaderboard\.livePushIntervalMinutes", 30\)/);
    const kt = read("../pycharm/src/main/kotlin/com/codotchi/CodotchiSettings.kt");
    assert.match(kt, /var livePushIntervalMinutes: Int = 30/);
    assert.match(kt, /LIVE_PUSH_MINUTES = listOf\(10, 30, 60\)/);
  });
});
