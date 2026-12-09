import { describe, it } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "fs";
import * as path from "path";
import * as vm from "vm";

// vscode/media/hostShim.js gives sidebar.js an acquireVsCodeApi() outside VS Code
// (PyCharm's JCEF panel, the mobile app).
const shimSource = fs.readFileSync(path.join(__dirname, "../../../media/hostShim.js"), "utf8");

function loadShim(): Record<string, any> {
  const window: Record<string, any> = {};
  vm.runInContext(shimSource, vm.createContext({ window }));
  return window;
}

describe("hostShim.js", () => {
  it("queues messages until the host attaches, then delivers them in order", () => {
    const window = loadShim();
    const api = window.acquireVsCodeApi();
    api.postMessage({ command: "feed" });
    api.postMessage({ command: "play" });
    const got: unknown[] = [];
    window.__codotchiSend = (m: unknown) => got.push(m);
    assert.deepEqual(got, [{ command: "feed" }, { command: "play" }]);
    api.postMessage({ command: "sleep" });
    assert.deepEqual(got.at(-1), { command: "sleep" });
  });

  it("keeps the webview running if the host throws", () => {
    const window = loadShim();
    window.__codotchiSend = () => { throw new Error("host down"); };
    assert.doesNotThrow(() => window.acquireVsCodeApi().postMessage({ command: "feed" }));
  });

  it("is loaded by PyCharm instead of an inline shim", () => {
    const root = path.join(__dirname, "../../../..");
    const panel = fs.readFileSync(path.join(root, "pycharm/src/main/kotlin/com/codotchi/CodotchiBrowserPanel.kt"), "utf8");
    const gradle = fs.readFileSync(path.join(root, "pycharm/build.gradle.kts"), "utf8");
    assert.match(panel, /loadResource\("\/webview\/hostShim\.js"\)/);
    assert.match(panel, /window\.__codotchiSend = function/);
    assert.doesNotMatch(panel, /window\.acquireVsCodeApi = function/);
    assert.match(gradle, /"hostShim\.js"/);
  });
});
