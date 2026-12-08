// Edge cases — jahan bugs chhupe hote hain
import * as RD from "../src/core/toon/realdata.js";

const fails = [];
const t = (name, fn) => { try { fn(); } catch (e) { fails.push(`${name}: ${e.message}`); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };
const ok = (v, m) => { if (!v) throw new Error(m); };

// 1. unknown inputs crash na karein
t("realAnimal unknown", () => eq(RD.realAnimal("dragon"), null, "null"));
t("realHuman unknown age", () => ok(RD.realHuman("alien", "x").height_m > 1, "fallback"));
t("realHuman unknown gender", () => ok(RD.realHuman("adult", "x").headUnits > 5, "fallback"));
t("gaitFor negative", () => ok(RD.gaitFor(-5).speed_mps > 0, "clamp"));
t("gaitFor huge", () => ok(RD.gaitFor(100).speed_mps <= 7, "clamp"));
t("quadOffsets unknown", () => ok(RD.quadOffsets("fly").LH === 0, "fallback walk"));
t("propSpec unknown", () => eq(RD.propSpec("ufo"), null, "null"));
t("expressionSpec unknown", () => eq(RD.expressionSpec("zzz").brow, 0, "neutral"));
t("skyFor unknown time", () => ok(RD.skyFor("midnight").top, "fallback"));
t("skyFor unknown weather", () => ok(RD.skyFor("noon", "meteor").top, "fallback"));
t("reverbFor unknown", () => eq(RD.reverbFor("space").rt60_s, 0, "open_field"));
t("physicsConst unknown", () => eq(RD.physicsConst("x.y"), null, "null"));
t("outfitSpec unknown", () => eq(RD.outfitSpec("spacesuit"), null, "null"));
t("densityFor unknown place", () => ok(RD.densityFor("atlantis").crowd >= 0, "fallback village"));
t("palette unknown", () => eq(RD.palette("nope"), null, "null"));
t("plantHeight unknown", () => eq(RD.plantHeight("dragon_tree"), 8, "default 8"));
t("vehicleSpec unknown", () => eq(RD.vehicleSpec("rocket"), null, "null"));
t("regionProfile unknown", () => ok(RD.regionProfile("atlantis").rain_mm >= 0, "fallback"));
t("timing unknown", () => eq(RD.timing("a.b.c"), null, "null"));

// 2. naam — khaali nahi, deterministic
t("randomName deterministic", () => {
  let s = 42; const r = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  let s2 = 42; const r2 = () => { s2 = (s2 * 1664525 + 1013904223) % 4294967296; return s2 / 4294967296; };
  eq(RD.randomName(r, "m", "north"), RD.randomName(r2, "m", "north"), "same seed same naam");
});
t("randomName unknown region", () => ok(RD.randomName(Math.random, "f", "atlantis").length > 1, "fallback"));
t("randomName r=0 aur r=1", () => {
  ok(RD.randomName(() => 0, "m", "north").length > 0, "r=0");
  ok(RD.randomName(() => 0.9999, "f", "south").length > 0, "r=1");
});

// 3. density — kabhi negative ya NaN nahi
t("density sab combinations", () => {
  for (const p of Object.keys(RD.REAL.density.settlement)) {
    for (const tm of ["dawn","morning","noon","afternoon","evening","dusk","night"]) {
      for (const w of ["clear","cloudy","rain","heavy","storm","snow","windy","fog","dust"]) {
        const d = RD.densityFor(p, tm, w);
        ok(d.crowd >= 0 && Number.isFinite(d.crowd), `${p}/${tm}/${w} crowd ${d.crowd}`);
        ok(d.traffic >= 0 && Number.isFinite(d.traffic), `${p}/${tm}/${w} traffic`);
        ok(d.animal >= 0, `${p}/${tm}/${w} animal`);
        ok(d.birds >= 0, `${p}/${tm}/${w} birds`);
        ok(d.noise_db >= 0 && d.noise_db < 140, `${p}/${tm}/${w} db ${d.noise_db}`);
      }
    }
  }
});

// 4. data integrity — sab anupaat 1 ke andar
t("jaanwar anupaat", () => {
  for (const [k, a] of Object.entries(RD.REAL.animals)) {
    if (k.startsWith("_")) continue;
    const sum = a.legF + a.headF + a.neckF;
    ok(sum <= 1.05, `${k}: legF+headF+neckF = ${sum.toFixed(2)}`);
  }
});
t("har outfit ka har rang valid hex", () => {
  for (const [k, o] of Object.entries(RD.REAL.outfits)) {
    if (k.startsWith("_")) continue;
    for (const c of o.colors) ok(/^#[0-9a-f]{6}$/i.test(c), `${k}: ${c}`);
  }
});
t("har sky ka har rang valid hex", () => {
  for (const [k, s] of Object.entries(RD.REAL.sky)) {
    if (k.startsWith("_")) continue;
    for (const f of ["top","mid","bottom","sun","amb"]) ok(/^#[0-9a-f]{6}$/i.test(s[f]), `${k}.${f}`);
  }
});
t("har vehicle ke 0-8 pahiye", () => {
  for (const [k, v] of Object.entries(RD.REAL.vehicles)) {
    if (k.startsWith("_")) continue;
    ok(v.wheels >= 0 && v.wheels <= 8, `${k}: ${v.wheels}`);
  }
});
t("har naam non-empty string", () => {
  for (const g of ["male","female"]) for (const [reg, list] of Object.entries(RD.REAL.names[g])) {
    for (const n of list) ok(typeof n === "string" && n.trim().length > 0, `${g}.${reg}: "${n}"`);
  }
});

// 5. duplicate check
t("koi duplicate naam nahi", () => {
  for (const g of ["male","female"]) for (const [reg, list] of Object.entries(RD.REAL.names[g])) {
    const set = new Set(list);
    ok(set.size === list.length, `${g}.${reg}: ${list.length - set.size} duplicate`);
  }
});

console.log(fails.length ? `❌ ${fails.length} fail:` : "✅ sab edge cases pass");
fails.forEach(f => console.log("  -", f));
process.exit(fails.length ? 1 : 0);
