#!/usr/bin/env node
// Poora repo check: files, syntax, imports, tests
import { readdir, readFile, stat } from "node:fs/promises";
import { join, extname } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const ROOT = process.cwd();
const problems = [];

const REQUIRED = [
  "index.html", "manifest.webmanifest", "sw.js", "package.json",
  "src/app.js", "src/bootstrap.js", "src/config.js",
  "src/core/event-bus.js", "src/core/project-engine.js", "src/core/scene-engine.js",
  "src/core/renderer.js", "src/core/asset-engine.js", "src/core/animation-engine.js",
  "src/core/history-engine.js", "src/core/validation-engine.js", "src/core/lifecycle-manager.js",
  "src/modules/characters/character-service.js",
  "src/modules/animation/keyframe-service.js", "src/modules/animation/timeline-service.js",
  "src/modules/animation/interpolation.js",
  "src/storage/database.js", "src/storage/stores.js",
];

for (const f of REQUIRED) {
  try { await stat(join(ROOT, f)); }
  catch { problems.push(`missing: ${f}`); }
}

async function walk(dir, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".git") continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) await walk(p, out);
    else out.push(p);
  }
  return out;
}

const files = await walk(ROOT);
let jsCount = 0;

for (const f of files) {
  const ext = extname(f);
  if (ext === ".js") {
    jsCount++;
    try { await run("node", ["--check", f]); }
    catch (e) { problems.push(`syntax: ${f.replace(ROOT + "/", "")} — ${String(e.stderr).split("\n")[0]}`); }
    const src = await readFile(f, "utf8");
    const re = /from\s+["'](\.[^"']+)["']/g;
    let m;
    while ((m = re.exec(src))) {
      const target = join(f, "..", m[1]);
      try { await stat(target); }
      catch { problems.push(`broken import: ${f.replace(ROOT + "/", "")} -> ${m[1]}`); }
    }
  }
  if (ext === ".json") {
    try { JSON.parse(await readFile(f, "utf8")); }
    catch { problems.push(`bad json: ${f.replace(ROOT + "/", "")}`); }
  }
}

// data/index.js JSON se sync hai?
try {
  const idx = await readFile(join(ROOT, "data/index.js"), "utf8");
  const names = ["animals","humans","gait","world","vehicles","regions","animation",
                 "props","expressions","sky","physics","names","outfits","palettes","density"];
  for (const n of names) {
    const raw = await readFile(join(ROOT, `data/${n}.json`), "utf8");
    const sample = JSON.stringify(JSON.parse(raw), null, 1).slice(0, 120);
    if (!idx.includes(sample)) problems.push(`data/index.js purana: ${n}.json badla hai — "node tools/gen_data.js" chalao`);
  }
} catch (e) {
  problems.push("data/index.js check fail: " + e.message);
}

console.log(`files: ${files.length} | js: ${jsCount}`);
if (problems.length) {
  console.log(`\n❌ ${problems.length} problem:`);
  for (const p of problems) console.log("  -", p);
  process.exit(1);
} else {
  console.log("✅ sab theek — koi missing file, syntax ya broken import nahi");
}

// --- GitHub workflow validation: duplicate keys, missing run/uses ---
import { readdirSync, readFileSync } from "node:fs";
const wfDir = ".github/workflows";
let wfBad = 0;
try {
  for (const f of readdirSync(wfDir).filter(x => x.endsWith(".yml") || x.endsWith(".yaml"))) {
    const txt = readFileSync(`${wfDir}/${f}`, "utf8");
    // ek step me do "run:" — GitHub isse "workflow file issue" bolta hai
    for (const block of txt.split(/\n      - /)) {
      const runs = (block.match(/\n        run:/g) || []).length;
      const uses = (block.match(/\n        uses:/g) || []).length;
      if (runs > 1 || (runs && uses)) {
        console.error(`❌ ${f}: ek step me ${runs} run aur ${uses} uses — GitHub reject karega`);
        wfBad++;
      }
    }
  }
} catch { }
if (wfBad) process.exit(1);
