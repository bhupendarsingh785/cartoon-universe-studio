#!/usr/bin/env node
// Har world ka scene banao aur dekho ki koi JS error nahi — bina browser ke
import { buildScenePlus2, drawSceneFramePlus2 } from "../plus2/core/scene-plus2.js";
import { WORLDS2 } from "../plus2/core/worlds2.js";

const fakeCtx = new Proxy({}, { get: (t, k) => {
  if (k === "getTransform") return () => ({ e: 0, f: 0 });
  // saare gradient/pattern banao — warna .addColorStop par crash
  if (typeof k === "string" && k.startsWith("create")) {
    return () => ({ addColorStop: () => {}, setTransform: () => {} });
  }
  if (k === "measureText") return () => ({ width: 10 });
  if (k === "save" || k === "restore" || k === "translate" || k === "scale" || k === "rotate") return () => {};
  return () => {};
}, set: () => true });

const times = ["night", "day", "evening"];
const weathers = ["rain", "clear", "fog"];
let bad = 0, ok = 0;
for (const w of Object.keys(WORLDS2)) {
  for (const tm of times) {
    try {
      const S = buildScenePlus2({ id: 1, world: w, time: tm, weather: weathers[0], cast: [], objects: [] });
      // ASLI DRAW — build kaafi nahi. drawGround2/drawBack2 tab chalte hain.
      // (isliye `band is not defined` jaisa bug build-check me nahi pakda jaata tha)
      drawSceneFramePlus2(fakeCtx, S, 1.0);
      if (!S || !Array.isArray(S.ents)) throw new Error("ents nahi");
      ok++;
    } catch (e) {
      console.error(`❌ ${w} / ${tm}: ${e.message}`);
      bad++;
    }
  }
}
// buildings bhi — jo bhi BUILD2 me hai
const { BUILD2, drawBuilding2 } = await import("../plus2/core/buildings2.js");
for (const b of Object.keys(BUILD2)) {
  try { drawBuilding2(fakeCtx, b, 100, 100, 20, { night: true, seed: 1 }, []); ok++; }
  catch (e) { console.error(`❌ building ${b}: ${e.message}`); bad++; }
}
// har ASLI shot ka scene build karo (HOR jaisa undefined bug pakadne ke liye)
try {
  const fs = await import("node:fs");
  for (const f of ["stories/kamra-cine-real.json", "stories/kamra-cine.json"]) {
    if (!fs.existsSync(f)) continue;
    const d = JSON.parse(fs.readFileSync(f, "utf8"));
    let sb = 0;
    for (const sh of d.shots) {
      try { buildScenePlus2(sh); ok++; } catch (e) { console.error(`❌ ${f} shot ${sh.id}: ${e.message}`); bad++; sb++; }
    }
    if (!sb) console.log(`  ${f}: ${d.shots.length} shot build OK`);
  }
} catch {}

console.log(`\nworld+building: ${ok} theek, ${bad} kharab`);
process.exit(bad ? 1 : 0);
