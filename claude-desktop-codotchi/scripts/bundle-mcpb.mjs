/**
 * bundle-mcpb.mjs — package the built server into a one-click .mcpb bundle.
 *
 * A .mcpb is just a ZIP with manifest.json at the root. Because build.mjs
 * produces a self-contained dist/server.mjs (all deps inlined), the bundle only
 * needs: manifest.json, icon.png, and dist/.
 *
 * Uses adm-zip (not PowerShell Compress-Archive) so entry paths use forward
 * slashes as the ZIP spec requires — Compress-Archive on Windows PowerShell 5.1
 * emits backslashes that some extractors cannot resolve.
 *
 * Run `npm run build` first.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import AdmZip from "adm-zip";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(root, "codotchi-desktop.mcpb");

const required = ["manifest.json", "ASCII_ART_CREDITS.md", path.join("dist", "server.mjs")];
for (const rel of required) {
  if (!fs.existsSync(path.join(root, rel))) {
    console.error(`✗ missing ${rel} — run 'npm run build' first.`);
    process.exit(1);
  }
}

// Never package a build that can't submit to the leaderboard.
execFileSync(process.execPath, [path.join(root, "..", "scripts", "require-leaderboard-key.mjs"),
  path.join(root, "src", "leaderboardKey.ts"), path.join(root, "dist", "server.mjs")], { stdio: "inherit" });

if (fs.existsSync(out)) { fs.rmSync(out); }

const zip = new AdmZip();
zip.addLocalFile(path.join(root, "manifest.json"));
zip.addLocalFile(path.join(root, "ASCII_ART_CREDITS.md"));
if (fs.existsSync(path.join(root, "icon.png"))) {
  zip.addLocalFile(path.join(root, "icon.png"));
}
// addLocalFolder preserves the tree under dist/ with forward-slash separators.
zip.addLocalFolder(path.join(root, "dist"), "dist");
zip.writeZip(out);

const kb = (fs.statSync(out).size / 1024).toFixed(0);
console.log(`✓ ${path.basename(out)} (${kb} KB)`);
