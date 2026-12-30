#!/usr/bin/env node
// Builds the web app (GitHub Pages) into a folder:
//   node tools/build-site.mjs [dir]      (default: site/)
// index.html is the normal build (eight plain modes, no personal content), plus the
// manifest, the icons and a service worker whose cache is named after the build's version,
// so every new build is offered as "A new version of lpx64 is ready".
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.resolve(process.argv[2] || path.join(root, "site"));
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(path.join(dir, "icons"), { recursive: true });
fs.mkdirSync(path.join(dir, "brand"), { recursive: true });

execFileSync(process.execPath, [path.join(root, "tools", "build.mjs"), "--out", path.join(dir, "index.html")], { stdio: "inherit" });
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
const version = (html.match(/version (\d{4}-\d\d-\d\d \d\d:\d\d)/) || [])[1];
if (!version) throw new Error("no version stamp in index.html");

const icons = ["icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "favicon-32.png"];
for (const f of icons) fs.copyFileSync(path.join(root, "icons", f), path.join(dir, "icons", f));
fs.copyFileSync(path.join(root, "brand", "logo-mark.svg"), path.join(dir, "brand", "logo-mark.svg"));

fs.writeFileSync(path.join(dir, "manifest.webmanifest"), JSON.stringify({
  name: "lpx64",
  short_name: "lpx64",
  description: "Editor for Novation Launchpad X custom modes and settings, made for the Akai MPC.",
  id: "./",
  start_url: "./",
  scope: "./",
  display: "standalone",
  launch_handler: { client_mode: "focus-existing" },   // opening it again brings the open window forward
  background_color: "#15171a",
  theme_color: "#15171a",
  icons: [
    { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
}, null, 2) + "\n");

const assets = ["./", "./index.html", "./manifest.webmanifest", "./brand/logo-mark.svg", ...icons.map((f) => "./icons/" + f)];
fs.writeFileSync(path.join(dir, "sw.js"), `// lpx64 service worker, made by tools/build-site.mjs: do not edit by hand.
// A new build = a new cache name = the page offers "Update now".
const CACHE = "lpx64-${version.replace(/\D/g, "")}";
const ASSETS = ${JSON.stringify(assets)};

self.addEventListener("install", (e) => {
  // cache: "reload" skips the browser's own cache, so a new version really gets the new files
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" })))));
  // no skipWaiting here: an update waits until the user clicks "Update now"
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith("lpx64-") && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener("message", (e) => { if (e.data === "skipWaiting") self.skipWaiting(); });
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  // everything from this version's cache, so the page and its files always match; the network only for what is not cached
  e.respondWith((async () => (await caches.match(req, { cacheName: CACHE, ignoreSearch: true })) || fetch(req))());
});
`);
fs.writeFileSync(path.join(dir, ".nojekyll"), "");
console.log(`${path.relative(process.cwd(), dir)}/: web app, ${version}`);
