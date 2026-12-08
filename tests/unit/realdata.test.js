import { test } from "node:test";
import assert from "node:assert/strict";
import { REAL, realAnimal, realHuman, gaitFor, quadOffsets, plantHeight, buildingMetrics, validateData } from "../../src/core/toon/realdata.js";

test("data: saara naap sahi hai (0 error)", () => {
  const e = validateData();
  assert.equal(e.length, 0, e.join(", "));
});

test("data: jaanwar 20+ hain aur asli naap me", () => {
  const n = Object.keys(REAL.animals).filter((k) => !k.startsWith("_")).length;
  assert.ok(n >= 20, `sirf ${n}`);
  // hathi gaay se bada, gaay kutta se bada
  assert.ok(realAnimal("elephant").shoulder_m > realAnimal("cow").shoulder_m);
  assert.ok(realAnimal("cow").shoulder_m > realAnimal("dog").shoulder_m);
  assert.ok(realAnimal("dog").shoulder_m > realAnimal("cat").shoulder_m);
});

test("data: taang ka anupaat asli hai (0.15-0.7)", () => {
  for (const [k, a] of Object.entries(REAL.animals)) {
    if (k.startsWith("_")) continue;
    assert.ok(a.legF > 0.15 && a.legF < 0.7, `${k} legF ${a.legF}`);
  }
});

test("data: insaan ka sir-anupaat umar ke saath badhta hai", () => {
  const child = realHuman("child", "m");
  const adult = realHuman("adult", "m");
  assert.ok(child.headUnits < adult.headUnits, "bachche ka sir anupaati bada hota hai");
  assert.ok(child.height_m < adult.height_m);
});

test("data: chaal speed se chuni jaati hai", () => {
  assert.equal(gaitFor(0.8).speed_mps, 0.8);
  assert.equal(gaitFor(3.5).speed_mps, 3.5);
  assert.equal(gaitFor(9).speed_mps, 6.5, "sabse tez");
  assert.equal(gaitFor(1.4, "elder").speed_mps, 0.9, "budhe ki chaal");
});

test("data: duty factor walking me running se zyada", () => {
  const w = gaitFor(1.4), r = gaitFor(3.5);
  assert.ok(w.duty > r.duty, `walk ${w.duty} vs run ${r.duty}`);
});

test("data: 4-pair gait offsets sahi", () => {
  const w = quadOffsets("walk");
  assert.deepEqual(w, { LH: 0, LF: 0.25, RH: 0.5, RF: 0.75 });
  const t = quadOffsets("trot");
  assert.equal(t.LH, t.RF, "trot me tirchhe pair saath");
  assert.equal(t.RH, t.LF);
});

test("data: gallop me hawa me pal hai", () => {
  assert.ok(REAL.gait.quadruped.gallop.suspension > 0.15);
  assert.equal(REAL.gait.quadruped.walk.suspension, 0);
});

test("data: imarat ke naap asli hain", () => {
  const b = buildingMetrics();
  assert.ok(b.doorH_m >= 2.0 && b.doorH_m <= 2.2, `darwaza ${b.doorH_m}`);
  assert.ok(b.floorH_m >= 2.8 && b.floorH_m <= 3.3, `manzil ${b.floorH_m}`);
  assert.ok(b.windowSill_m > 0.7 && b.windowSill_m < 1.1);
});

test("data: ped ki unchai asli", () => {
  assert.ok(plantHeight("banyan") > plantHeight("neem"));
  assert.ok(plantHeight("neem") > plantHeight("bush"));
  assert.ok(plantHeight("grass") < 1);
  assert.ok(plantHeight("unknown") === 8, "default");
});
