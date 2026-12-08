// Runtime bug hunt — har engine function ko galat input se bulao
const fails = [];
const t = async (name, fn) => { try { await fn(); } catch (e) { fails.push(`${name}: ${e.message}`); } };

const RD = await import("../src/core/toon/realdata.js");
const SP2 = await import("../plus2/core/scene-plus2.js");
const SP = await import("../plus/core/scene-plus.js");
const BASE = await import("../src/core/toon/scene.js");

const shots = [
  { id: 1, world: "gaon2", time: "day" },
  { id: 2, world: "shehar2", time: "night", weather: "rain" },
  { id: 3, world: "ghana_jungle", time: "night", weather: { type: "storm" } },
  { id: 4, world: "unknown_world", time: "day" },
  { id: 5, world: "room", time: "evening" },
  { id: 6, world: "gaon2" },                    // time nahi
  { id: 7, world: "gaon2", time: "day", crowd: -5 },   // negative crowd
  { id: 8, world: "gaon2", time: "day", crowd: 999 },  // bahut zyada
  { id: 9, world: "gaon2", time: "day", weather: "nonsense" },
  { id: 10, world: "parvat", time: "dawn", weather: "snow" },
];

for (const sh of shots) {
  await t(`plus2 ${sh.id}`, () => { const S = SP2.buildScenePlus2(sh); if (!S || !S.ents) throw new Error("scene nahi bana"); });
  await t(`plus ${sh.id}`, () => { const S = SP.buildScenePlus(sh); if (!S || !S.ents) throw new Error("scene nahi bana"); });
  await t(`base ${sh.id}`, () => { const S = BASE.buildScene(sh); if (!S || !S.ents) throw new Error("scene nahi bana"); });
}

// camera functions
for (const sh of shots.slice(0, 4)) {
  await t(`camera plus2 ${sh.id}`, () => {
    const S = SP2.buildScenePlus2(sh);
    const x = SP2.cameraXPlus2(S, 1.5);
    if (!Number.isFinite(x)) throw new Error("camera NaN");
  });
}

// data functions with garbage
const garbage = [undefined, null, "", 0, -1, NaN, {}, [], "x"];
for (const g of garbage) {
  await t(`densityFor(${String(g)})`, () => { const d = RD.densityFor(g, g, g); if (!Number.isFinite(d.crowd)) throw new Error("NaN"); });
  await t(`skyFor(${String(g)})`, () => { if (!RD.skyFor(g, g).top) throw new Error("no sky"); });
  await t(`randomName(${String(g)})`, () => { const n = RD.randomName(Math.random, g, g); if (typeof n !== "string" || !n) throw new Error("no name"); });
  await t(`expressionSpec(${String(g)})`, () => { if (typeof RD.expressionSpec(g).brow !== "number") throw new Error("bad"); });
}

console.log(fails.length ? `❌ ${fails.length} bug:` : "✅ koi runtime bug nahi");
fails.slice(0, 20).forEach(f => console.log("  -", f));
process.exit(fails.length ? 1 : 0);
