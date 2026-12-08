import { test } from "node:test";
import assert from "node:assert/strict";
import * as PH from "../../src/core/physics.js";

test("physics: kadam ka waqt stride/speed se", () => {
  assert.equal(PH.stepInterval(1.2, 0.72), 0.6);
  assert.ok(Math.abs(PH.stepInterval(0.6, 0.72) - 1.2) < 1e-9);
  // kadam 0.28 s se tez nahi
  assert.equal(PH.stepInterval(10, 0.72), 0.28);
});

test("physics: cadence 90-120 range", () => {
  const c = PH.cadence(1.2, 0.72);
  assert.ok(c > 90 && c < 120, `cadence ${c}`);
});

test("physics: umar se chaal — budha dheema", () => {
  assert.ok(PH.speedFromAge(75) < PH.speedFromAge(30));
  assert.ok(PH.speedFromAge(5) < PH.speedFromAge(20));
});

test("physics: lambai se chaal", () => {
  assert.ok(PH.speedFromHeight(1.85) > PH.speedFromHeight(1.5));
});

test("physics: hip bob ek stride me do baar", () => {
  const a = PH.hipBob(0), b = PH.hipBob(0.25), c = PH.hipBob(0.5), d = PH.hipBob(0.75);
  assert.ok(a < 0.01 && c < 0.01, "0 aur 0.5 par neeche");
  assert.ok(b > 1 && d > 1, "0.25 aur 0.75 par upar");
});

test("physics: ghutna sirf peeche mudta hai", () => {
  for (let p = 0; p < 1; p += 0.05) {
    const k = PH.kneeBend(p);
    assert.ok(k >= 0, `phase ${p} par knee ${k} — negative nahi hona chahiye`);
    assert.ok(k <= 0.6, `phase ${p} par knee bahut zyada`);
  }
});

test("physics: haath taang ke ulta", () => {
  for (const p of [0.1, 0.3, 0.7]) {
    assert.ok(Math.sign(PH.armSwing(p)) !== Math.sign(PH.legSwing(p)), `phase ${p}`);
  }
});

test("physics: 4-beat gait offsets", () => {
  assert.deepEqual(PH.QUAD_GAIT, { LH: 0, LF: 0.25, RH: 0.5, RF: 0.75 });
  const phases = ["LH", "LF", "RH", "RF"].map((l) => PH.quadLegPhase(0, l));
  assert.deepEqual(phases, [0, 0.25, 0.5, 0.75]);
});

test("physics: bada jaanwar dheema", () => {
  assert.ok(PH.animalSpeed(1.3) < PH.animalSpeed(0.3));
});

test("physics: ped ka jhoolna seema me", () => {
  for (let t = 0; t < 10; t += 0.3) {
    const a = PH.swayAngle(t, 5, 6);
    assert.ok(Math.abs(a) < 0.12, `sway ${a}`);
  }
});

test("physics: awaaz ki deri 343 m/s", () => {
  assert.ok(Math.abs(PH.soundDelayMs(343) - 1000) < 1);
  assert.ok(Math.abs(PH.soundDelayMs(34.3) - 100) < 1);
});

test("physics: pan 90 par poora daayein", () => {
  const p = PH.panFromAzimuth(90);
  assert.ok(p.right > 0.99 && p.left < 0.01);
  const l = PH.panFromAzimuth(-90);
  assert.ok(l.left > 0.99);
});

test("physics: munh 0..1 ke beech", () => {
  for (let t = 0; t < 3; t += 0.07) {
    const m = PH.mouthOpen(t);
    assert.ok(m >= 0 && m <= 1, `mouth ${m}`);
  }
});
