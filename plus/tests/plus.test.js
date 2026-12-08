// PLUS tests — chalao: node --test plus/tests/plus.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { ballistic, bounce, jumpProfile, jumpDuration, topple, dragMotion, springDecay, G } from "../core/physics2d.js";
import { makeWeather, windAt } from "../core/weather.js";
import { poseOf, ACTIONS, planTimeline, segmentAt } from "../core/actions.js";
import { SPECIES } from "../core/animals-plus.js";
import { buildScenePlus } from "../core/scene-plus.js";

test("projectile: sabse ooncha bindu v²/2g", () => {
  const v = 5, tTop = v / G;
  assert.ok(Math.abs(ballistic(tTop, 0, v).y - (v * v) / (2 * G)) < 1e-9);
});
test("uchhal: har tappe ke baad kam, aakhir me ruk jaati", () => {
  assert.ok(bounce(0.1, 4).y > 0);
  assert.equal(bounce(30, 4).rest, true);
});
test("kood: hawa me unchai ~ h, phir zameen par", () => {
  let max = 0; for (let t = 0; t < jumpDuration(0.45); t += 0.005) max = Math.max(max, jumpProfile(t, 0.45).lift);
  assert.ok(Math.abs(max - 0.45) < 0.01);
  assert.equal(jumpProfile(jumpDuration(0.45) + 0.1, 0.45).lift, 0);
});
test("girna: 90° tak pahunchta, pehle dheere", () => {
  assert.ok(topple(0.2).theta < 0.3);
  assert.equal(topple(3).landed, true);
});
test("drag: antim raftaar g/k", () => {
  const v = (dragMotion(20.001, 0, G, 1) - dragMotion(20, 0, G, 1)) / 0.001;
  assert.ok(Math.abs(v - G) < 0.01);
});
test("spring: dheere shaant", () => { assert.ok(Math.abs(springDecay(5, 1, 2, 0.3)) < 0.01); });
test("mausam: hawa ki disha", () => {
  assert.ok(windAt(makeWeather({ type: "wind", wind: -6 }), 1) < 0);
  assert.equal(makeWeather(null), null);
});
test("har action ka pose banta hai", () => { for (const a of ACTIONS) assert.ok(poseOf(a, 0.7)); });
test("timeline: chalna -> haath hilana", () => {
  const segs = planTimeline([{ do: "walk", toX: 600 }, { do: "wave", dur: 2 }], 300, 150, 1.2, 3, 1);
  assert.equal(segs[1].x0, 600);
  assert.equal(segmentAt(segs, segs[0].dur + 0.5).seg.act, "wave");
});
test("scene-plus: mausam + effect + naye jaanwar", () => {
  const S = buildScenePlus({ world: "jungle", weather: "storm", effects: [{ type: "campfire", x: 500, y: 650 }], animals: ["zebra", "peacock", "crocodile"], cast: [{ name: "राजू", actions: [{ do: "jump" }] }] });
  assert.ok(S.weather.lightning);
  assert.ok(S.ents.some((e) => e.kind === "effect"));
  assert.ok(S.ents.some((e) => e.type === "zebra"));
  assert.ok(Object.keys(SPECIES).length >= 20);
});
