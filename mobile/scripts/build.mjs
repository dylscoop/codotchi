#!/usr/bin/env node
/**
 * build.mjs: assemble the mobile web app in www/.
 *
 *  1. Copy the shared webview (vscode/media/) into www/, as PyCharm's
 *     processResources does. vscode/media/ stays the only source.
 *  2. Turn sidebar.html into www/index.html: drop the VS Code CSP, fill the
 *     settings placeholders with defaults, point the script tags at the copied
 *     files, load hostShim.js first and the host bundle last.
 *  3. Bundle src/main.ts for the browser into www/host.js, and
 *     src/mobileHost.ts into build/mobileHost.mjs for the Node tests.
 *
 * Run `node ../scripts/sync-core.mjs` first (npm run build does it).
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import * as esbuild from "esbuild";

const mobileDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mediaDir = path.join(mobileDir, "..", "vscode", "media");
const wwwDir = path.join(mobileDir, "www");
const buildDir = path.join(mobileDir, "build");

/** Webview files the app needs, in script load order where it matters. */
export const MEDIA_FILES = [
  "sidebar.css",
  "hostShim.js",
  "spriteConstants.js",
  "sprites.generated.js",
  "sprites.js",
  "minigameArt.js",
  "bossArt.js",
  "backgroundArt.js",
  "customCharacters.js",
  "sidebar.js",
  "touchUi.css",
  "touchUi.js",
];

/** sidebar.html script placeholder → copied file. */
const SCRIPT_URIS = {
  spriteConstantsUri: "spriteConstants.js",
  spritesGeneratedUri: "sprites.generated.js",
  spritesUri: "sprites.js",
  minigameArtUri: "minigameArt.js",
  bossArtUri: "bossArt.js",
  backgroundArtUri: "backgroundArt.js",
  customCharactersUri: "customCharacters.js",
  jsUri: "sidebar.js",
};

/** The VS Code setting defaults (vscode/package.json) for the body data attributes. */
const SETTINGS = {
  fontSizeClass: "font-normal",
  stageHeight: "180",
  reducedMotion: "false",
  idleResetOnMouseMovement: "true",
  petSize: "medium",
  background: "ordered",
  backgroundStyle: "scenic",
  backgroundOpacity: "medium",
  backgroundAnimations: "true",
  southernHemisphere: "false",
  // No leaderboard on mobile.
  leaderboardModeByDefault: "false",
};

/** Build index.html from the sidebar.html template. */
export function buildIndexHtml(template) {
  let html = template.replace(/<meta\s[^>]*Content-Security-Policy[^>]*>\s*/s, "");
  html = html.replace(
    /<meta name="viewport"[^>]*>/,
    '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />',
  );
  html = html.replace("{{cssUri}}", "sidebar.css");
  for (const [key, file] of Object.entries(SCRIPT_URIS)) {
    html = html.replace(`{{${key}}}`, file);
  }
  for (const [key, value] of Object.entries(SETTINGS)) {
    html = html.replaceAll(`{{${key}}}`, value);
  }
  html = html.replace('<body class="', '<body class="mobile-host ');
  // hostShim.js must run before sidebar.js calls acquireVsCodeApi(), and
  // boot.js (the saved display settings) before sidebar.js reads <body>.
  html = html.replace('<script src="spriteConstants.js">', '<script src="hostShim.js"></script>\n  <script src="boot.js"></script>\n  <script src="spriteConstants.js">');
  // The touch layer (phone menu, gestures) runs over sidebar.js; it's on while
  // the host's hostFeatures.touchUi is (Settings → Touch → Classic buttons off).
  html = html.replace('<link rel="stylesheet" href="sidebar.css" />', '<link rel="stylesheet" href="sidebar.css" />\n  <link rel="stylesheet" href="touchUi.css" />');
  html = html.replace('<script src="sidebar.js"></script>', '<script src="sidebar.js"></script>\n  <script src="touchUi.js"></script>\n  <script src="host.js"></script>');
  const left = html.match(/\{\{\w+\}\}/g);
  if (left) { throw new Error(`build.mjs: unfilled placeholders in sidebar.html: ${[...new Set(left)].join(", ")}`); }
  return html;
}

/** esbuild plugin: fail the build if anything pulls in a Node built-in. */
const noNodeBuiltins = {
  name: "no-node-builtins",
  setup(build) {
    build.onResolve({ filter: /^(node:)?(crypto|fs|path|os|child_process)$/ }, (args) => ({
      errors: [{ text: `"${args.path}" is Node-only and can't run in the app (imported by ${args.importer})` }],
    }));
  },
};

async function main() {
  fs.rmSync(wwwDir, { recursive: true, force: true });
  fs.mkdirSync(wwwDir, { recursive: true });
  for (const file of MEDIA_FILES) {
    fs.copyFileSync(path.join(mediaDir, file), path.join(wwwDir, file));
  }
  fs.copyFileSync(path.join(mediaDir, "icon_128.png"), path.join(wwwDir, "icon_128.png"));
  const template = fs.readFileSync(path.join(mediaDir, "sidebar.html"), "utf8");
  fs.writeFileSync(path.join(wwwDir, "index.html"), buildIndexHtml(template), "utf8");

  // The app's X.Y.Z (the APK workflow's VERSION), signed into leaderboard submissions.
  const version = /^\d+\.\d+\.\d+$/.test(process.env.VERSION ?? "") ? process.env.VERSION : "0.0.0";
  const define = { __CODOTCHI_VERSION__: JSON.stringify(version) };
  const page = { bundle: true, platform: "browser", format: "iife", target: "es2020", plugins: [noNodeBuiltins], logLevel: "warning", define };
  await esbuild.build({ ...page, entryPoints: [path.join(mobileDir, "src", "boot.ts")], outfile: path.join(wwwDir, "boot.js") });
  await esbuild.build({ ...page, entryPoints: [path.join(mobileDir, "src", "main.ts")], outfile: path.join(wwwDir, "host.js") });
  await esbuild.build({
    // Everything the Node tests import, as one ESM bundle (no DOM, no Capacitor).
    entryPoints: [path.join(mobileDir, "src", "testEntry.ts")],
    outfile: path.join(buildDir, "mobileHost.mjs"),
    bundle: true,
    platform: "neutral",
    format: "esm",
    target: "es2020",
    plugins: [noNodeBuiltins],
    logLevel: "warning",
  });
  console.log("mobile: built www/ and build/mobileHost.mjs");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error(err.message ?? err); process.exit(1); });
}
