#!/usr/bin/env node
// Audio System 1 ka checksum — koi badlav hua to pakad lo
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const EXPECT = {
  "tools/audio_fx.py": "a2e12c4f6128",
  "assets/sounds/birds.mp3": "910380c6e814",
  "assets/sounds/fire.mp3": "6f0e91c7f6de",
  "assets/sounds/river.mp3": "f5ea388c8b0e",
  "assets/sounds/village.mp3": "446f6b952453",
  "assets/sounds/bell.ogg": "7cc419d41e6f",
  "assets/sounds/crickets.ogg": "15a35794eeed",
  "assets/sounds/rain.ogg": "cbfd7b7504bc",
  "assets/sounds/thunder.ogg": "c66da284f376",
  "assets/sounds/wind.ogg": "83d6bf1c4445",
  "assets/sounds/footsteps.wav": "100b8d9e6ebf",
  "assets/sounds/wind.wav": "3fb6011a73b7",
};

let bad = 0, ok = 0;
for (const [f, want] of Object.entries(EXPECT)) {
  try {
    const buf = await readFile(f);
    const got = createHash("sha256").update(buf).digest("hex").slice(0, 12);
    if (got === want) { ok++; }
    else { bad++; console.log(`❌ BADLAV: ${f}  (tha ${want}, ab ${got})`); }
  } catch {
    bad++;
    console.log(`❌ GAYAB: ${f}`);
  }
}
console.log(`\nAudio System 1: ${ok} safe, ${bad} badle`);
process.exit(bad ? 1 : 0);
