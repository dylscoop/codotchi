// Checks the built web app in www/ (npm test runs the build first).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { MEDIA_FILES } from "../scripts/build.mjs";

const mobileDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const www = (f) => fs.readFileSync(path.join(mobileDir, "www", f), "utf8");

describe("www/index.html", () => {
  const html = www("index.html");

  it("has no placeholders or VS Code CSP left", () => {
    assert.doesNotMatch(html, /\{\{\w+\}\}/);
    assert.doesNotMatch(html, /Content-Security-Policy/);
  });

  it("loads the shim and boot first, then sidebar.js, the touch layer and the host last", () => {
    const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
    assert.deepEqual(scripts.slice(0, 2), ["hostShim.js", "boot.js"]);
    assert.deepEqual(scripts.slice(-3), ["sidebar.js", "touchUi.js", "host.js"]);
    for (const s of scripts) { assert.ok(fs.existsSync(path.join(mobileDir, "www", s)), s); }
  });

  it("loads the touch layer's styles after sidebar.css", () => {
    const sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)" \/>/g)].map((m) => m[1]);
    assert.deepEqual(sheets, ["sidebar.css", "touchUi.css"]);
  });

  it("uses a phone viewport and marks the body as the mobile host", () => {
    assert.match(html, /<meta name="viewport" content="[^"]*viewport-fit=cover/);
    assert.match(html, /<body class="mobile-host /);
  });

  it("ships every webview file unchanged from vscode/media", () => {
    for (const f of MEDIA_FILES) {
      assert.equal(www(f), fs.readFileSync(path.join(mobileDir, "..", "vscode", "media", f), "utf8"), f);
    }
  });
});

describe("www/host.js", () => {
  const bundle = www("host.js");

  it("has no Node built-ins", () => {
    assert.doesNotMatch(bundle, /require\(["'](node:)?(crypto|fs|path)["']\)/);
  });

  it("seals and signs for the leaderboard with the plain-TypeScript HMAC, not Node crypto", () => {
    assert.match(bundle, /hmacSha256Hex/);
    assert.doesNotMatch(bundle, /createHmac|timingSafeEqual/);
    assert.ok(fs.existsSync(path.join(mobileDir, "src", "integrity.ts")));
  });

  it("puts the app version into the bundle as X.Y.Z (leaderboard clientVersion)", () => {
    assert.doesNotMatch(bundle, /__CODOTCHI_VERSION__/);
  });
});
