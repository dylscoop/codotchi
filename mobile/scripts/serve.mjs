#!/usr/bin/env node
/**
 * serve.mjs: serve www/ at http://localhost:8100 to try the app in a desktop
 * browser. Capacitor's web fallbacks keep the save in localStorage. Use Chrome's
 * device toolbar (Ctrl+Shift+M) for a phone-sized view. Run `npm run build` first.
 */

import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const wwwDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "www");
const port = Number(process.env.PORT) || 8100;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml" };

http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]);
  const file = path.join(wwwDir, urlPath === "/" ? "index.html" : urlPath);
  if (!file.startsWith(wwwDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end("not found");
    return;
  }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`Codotchi mobile: http://localhost:${port}`));
