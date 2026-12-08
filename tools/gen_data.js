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
await writeFile("data/index.js", out);
console.log("data/index.js bana:", (out.length / 1024).toFixed(0), "KB");
