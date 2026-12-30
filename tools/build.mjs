#!/usr/bin/env node
// Builds lpx64.html from src/editor.html. No dependencies beyond Node.js 18+.
//
//   node tools/build.mjs                       -> lpx64.html with eight plain modes
//   node tools/build.mjs --example <dir> [--out <file>]
//
// --example embeds every .syx file in <dir> as the example set (only the first eight are used).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const out = path.resolve(opt("--out") || path.join(root, "lpx64.html"));
const exampleDir = opt("--example");

let html = fs.readFileSync(path.join(root, "src", "editor.html"), "utf8");
const core = html.slice(html.indexOf("/*CORE-START*/"), html.indexOf("/*CORE-END*/"));
const { parseSyx } = new Function(core + "; return { parseSyx };")();

let pages = [];
if (exampleDir) {
  const num = (f) => parseInt(f.replace(/^\[/, ""), 10) || 999;
  for (const f of fs.readdirSync(exampleDir).filter((f) => f.toLowerCase().endsWith(".syx")).sort((a, b) => num(a) - num(b) || a.localeCompare(b))) {
    const data = fs.readFileSync(path.join(exampleDir, f));
    parseSyx(new Uint8Array(data)); // refuse anything that is not a valid mode
    pages.push({ n: f, d: data.toString("base64") });
  }
  if (pages.length > 8) { console.log(`only the first 8 of ${pages.length} example modes are used: ${pages.slice(8).map((p) => p.n).join(", ")} left out`); pages = pages.slice(0, 8); }
}

const now = new Date(), z = (n) => String(n).padStart(2, "0");
const stamp = `version ${now.getFullYear()}-${z(now.getMonth() + 1)}-${z(now.getDate())} ${z(now.getHours())}:${z(now.getMinutes())}`;
const put = (marker, value) => { if (!html.includes(marker)) throw new Error("marker missing: " + marker); html = html.split(marker).join(value); };
put("/*__PAGES__*/[]", JSON.stringify(pages));
put("__VERSION__", stamp.slice("version ".length)); // <meta name="app-version">: the bare date and time
put("__BUILD__", stamp);
fs.writeFileSync(out, html);
console.log(`${path.relative(process.cwd(), out)}: ${stamp}, ${pages.length} example modes`);
