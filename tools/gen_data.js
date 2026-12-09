#!/usr/bin/env node
// data/*.json -> data/index.js (browser ke liye, JSON assertion ke bina)
import { readFile, writeFile } from "node:fs/promises";
const NAMES = ["animals","humans","gait","world","vehicles","regions","animation",
               "props","expressions","sky","physics","names","outfits","palettes","density"];
let out = "// AUTO-GENERATED from data/*.json — JSON import assertion ki zaroorat nahi\n";
out += "// badlav karna ho to JSON file badlo, phir: node tools/gen_data.js\n";
for (const f of NAMES) {
  const d = JSON.parse(await readFile(`data/${f}.json`, "utf8"));
  out += `export const ${f.toUpperCase()} = ${JSON.stringify(d, null, 1)};\n\n`;
}
out += `export const ALL = { ${NAMES.map(n => `${n}: ${n.toUpperCase()}`).join(", ")} };\n`;

// --check : likho mat, sirf batao ki index.js purana hai ya nahi
if (process.argv.includes("--check")) {
  let old = "";
  try { old = await readFile("data/index.js", "utf8"); } catch { }
  if (!old) { console.error("❌ data/index.js gayab — node tools/gen_data.js chalao"); process.exit(1); }
  if (old !== out) {
    // kaun sa data badla, woh bhi batao
    // poora block compare — snippet se kaam nahi chalta (shuru same rehta hai)
    const diff = [];
    for (const n of NAMES) {
      try {
        const raw = await readFile(`data/${n}.json`, "utf8");
        const block = `export const ${n.toUpperCase()} = ${JSON.stringify(JSON.parse(raw), null, 1)};`;
        if (!old.includes(block)) diff.push(n);
      } catch { diff.push(`${n} (padha nahi ja saka)`); }
    }
    console.error("❌ data/index.js PURANA hai — JSON badla par index regenerate nahi hua");
    if (diff.length) console.error("   badle hue:", diff.join(", "));
    console.error("   theek karo: node tools/gen_data.js");
    process.exit(1);
  }
  console.log("✓ data/index.js taaza hai (" + NAMES.length + " files)");
  process.exit(0);
}

await writeFile("data/index.js", out);
console.log("data/index.js bana:", (out.length / 1024).toFixed(0), "KB");
