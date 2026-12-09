#!/usr/bin/env node
// Fixer/checker — har tool ko jaancho, registry se match karo
import { readFile, stat } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const reg = JSON.parse(await readFile("tools-registry.json", "utf8"));

let ok = 0, bad = 0;
const rows = [];

for (const [name, t] of Object.entries(reg.tools)) {
  if (name.startsWith("_")) continue;
  let exists = false;
  try { await stat(t.path); exists = true; } catch { exists = false; }
  rows.push({ name, path: t.path, exists, kind: t.kind });
  if (exists) ok++; else { bad++; console.log(`❌ GAYAB: ${name} (${t.path})`); }
}

// mapping: har tool ka entry file load hota hai?
for (const [name, t] of Object.entries(reg.tools)) {
  if (name.startsWith("_")) continue;
  if (!t.entry) continue;
  try {
    await stat(t.entry);
  } catch {
    console.log(`❌ ENTRY GAYAB: ${name} -> ${t.entry}`);
    bad++;
  }
}

console.log("\n--- tool map ---");
for (const r of rows) {
  console.log(`  ${r.exists ? "✓" : "✗"} ${r.name.padEnd(20)} ${r.kind.padEnd(14)} ${r.path}`);
}
console.log(`\ntools: ${rows.length} | theek: ${ok} | kharab: ${bad}`);

// registry me hai par folder me nahi — ulta bhi dekho
const { stdout } = await run("sh", ["-c", "ls -d */ 2>/dev/null | tr -d '/'"]);
const dirs = stdout.split("\n").filter(Boolean);
const known = new Set(Object.values(reg.tools).map((t) => t.path.split("/")[0]));
const unknown = dirs.filter((d) => !known.has(d) && !["node_modules", ".git", "tools-astra"].includes(d));
if (unknown.length) console.log("registry me nahi:", unknown.join(", "));

process.exit(bad ? 1 : 0);
