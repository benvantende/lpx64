#!/usr/bin/env node
// Builds lpx64.html from src/editor.html. No dependencies beyond Node.js 18+.
//
//   node tools/build.mjs                       -> lpx64.html with four plain modes
//   node tools/build.mjs --example <dir> [--project <file.xpj>] [--xmm <file or folder>]… [--out <file>]
//
// --example embeds every .syx file in <dir> as the example set (only the first eight are used).
// --project also embeds that MPC project's MIDI Learn targets and values, and its Q-Links.
// --xmm embeds a global MIDI Learn map (.xmm), so the side panel names Q-Links. Give a file, or a folder: then
//   its .xmm files and those in its "Midi Learn" folder are candidates, and the same choice as in the editor
//   picks one (the active mapping named in Midi Learn/active.txt, else the one with the most assignments).
//   May be given more than once.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const opts = (name) => args.flatMap((a, i) => (a === name && args[i + 1] ? [args[i + 1]] : []));
const out = path.resolve(opt("--out") || path.join(root, "lpx64.html"));
const exampleDir = opt("--example"), projectFile = opt("--project");

let html = fs.readFileSync(path.join(root, "src", "editor.html"), "utf8");
const core = html.slice(html.indexOf("/*CORE-START*/"), html.indexOf("/*CORE-END*/"));
const { parseSyx, projectTargets, projectQLinks, parseXmm, chooseXmm } =
  new Function(core + "; return { parseSyx, projectTargets, projectQLinks, parseXmm, chooseXmm };")();

let pages = [], targets = {}, targetsFrom = "", qinfo = null, xmm = {}, xmmFrom = "";
if (exampleDir) {
  const num = (f) => parseInt(f.replace(/^\[/, ""), 10) || 999;
  for (const f of fs.readdirSync(exampleDir).filter((f) => f.toLowerCase().endsWith(".syx")).sort((a, b) => num(a) - num(b) || a.localeCompare(b))) {
    const data = fs.readFileSync(path.join(exampleDir, f));
    parseSyx(new Uint8Array(data)); // refuse anything that is not a valid mode
    pages.push({ n: f, d: data.toString("base64") });
  }
  if (pages.length > 8) { console.log(`only the first 8 of ${pages.length} example modes are used: ${pages.slice(8).map((p) => p.n).join(", ")} left out`); pages = pages.slice(0, 8); }
}
if (projectFile) {
  const text = zlib.gunzipSync(fs.readFileSync(projectFile)).toString("utf8");
  const json = JSON.parse(text.slice(text.indexOf("{")));
  targets = projectTargets(json.data || json);
  for (const k in targets) for (const o of targets[k]) o.v = Math.round(o.v * 10000) / 10000;
  targetsFrom = path.basename(projectFile);
  qinfo = projectQLinks(json.data || json);
}
const xmmCandidates = [];
let active = "";
const addXmm = (file) => { const st = fs.statSync(file);
  xmmCandidates.push({ name: path.basename(file), lastModified: st.mtimeMs, xmm: parseXmm(fs.readFileSync(file, "utf8")) }); };
const scanXmm = (dir) => { if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir)) if (/\.xmm$/i.test(f)) addXmm(path.join(dir, f)); };
for (const x of opts("--xmm")) {
  if (fs.statSync(x).isDirectory()) {
    scanXmm(x); scanXmm(path.join(x, "Midi Learn"));
    const a = path.join(x, "Midi Learn", "active.txt"); if (fs.existsSync(a)) active = fs.readFileSync(a, "utf8").trim();
  } else addXmm(x);
}
const chosen = chooseXmm(xmmCandidates, active);
if (chosen) { xmm = chosen.xmm.qlinks; xmmFrom = chosen.name; }

const now = new Date(), z = (n) => String(n).padStart(2, "0");
const stamp = `version ${now.getFullYear()}-${z(now.getMonth() + 1)}-${z(now.getDate())} ${z(now.getHours())}:${z(now.getMinutes())}`;
const put = (marker, value) => { if (!html.includes(marker)) throw new Error("marker missing: " + marker); html = html.split(marker).join(value); };
put("/*__PAGES__*/[]", JSON.stringify(pages));
put("/*__TARGETS__*/{}", JSON.stringify(targets));
put('/*__TARGETS_FROM__*/""', JSON.stringify(targetsFrom));
put("/*__QINFO__*/null", JSON.stringify(qinfo));
put("/*__XMM__*/{}", JSON.stringify(xmm));
put('/*__XMM_FROM__*/""', JSON.stringify(xmmFrom));
put("__VERSION__", stamp.slice("version ".length)); // <meta name="app-version">: the bare date and time
put("__BUILD__", stamp);
fs.writeFileSync(out, html);
console.log(`${path.relative(process.cwd(), out)}: ${stamp}, ${pages.length} example modes, ${Object.keys(targets).length} project targets${xmmFrom ? `, MIDI Learn map ${xmmFrom} (${Object.keys(xmm).length} Q-Links)` : ""}`);
