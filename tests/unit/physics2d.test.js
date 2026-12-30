import { test } from "node:test";
import assert from "node:assert/strict";
import * as P from "../../plus/core/physics2d.js";

test("physics2d: elastic collision (equal mass) — velocity swap", () => {
  const r = P.collide(1, 2, 1, 0, 1);
  assert.ok(Math.abs(r.v1 - 0) < 1e-9);
  assert.ok(Math.abs(r.v2 - 2) < 1e-9);
});

test("physics2d: inelastic collision (e=0) — same velocity", () => {
  const r = P.collide(1, 4, 3, 0, 0);
  assert.ok(Math.abs(r.v1 - r.v2) < 1e-9);
  assert.ok(Math.abs(r.v1 - 1) < 1e-9);
});

test("physics2d: momentum conserved", () => {
  const m1 = 2, v1 = 3, m2 = 5, v2 = -1;
  const r = P.collide(m1, v1, m2, v2, 0.6);
  assert.ok(Math.abs(m1 * v1 + m2 * v2 - (m1 * r.v1 + m2 * r.v2)) < 1e-9);
});

test("physics2d: angular motion — torque se omega", () => {
  const r = P.angular(2, 4, 2, 0, 0); // alpha=2, t=2 -> omega=4, theta=4
  assert.ok(Math.abs(r.omega - 4) < 1e-9);
  assert.ok(Math.abs(r.theta - 4) < 1e-9);
});

test("physics2d: energy — ke/pe", () => {
  assert.equal(P.ke(2, 3), 9);
  assert.ok(Math.abs(P.pe(1, 1) - 9.81) < 1e-9);
  assert.equal(P.momentum(2, 5), 10);
});

test("physics2d: wind drag — velocity vw ke paas jati hai", () => {
  const v = P.dragWindVel(10, 0, 0, 1, 5); // vw=5 -> v(10) ~ 5
  assert.ok(Math.abs(v - 5) < 0.01, `v=${v}`);
});

test("physics2d: wind drag — position vw ke hisaab se", () => {
  // x(10) = 5*10 + (0-5)(1-e^-10)/1 = 50 - 5 = 45
  const x = P.dragWind(10, 0, 0, 1, 5);
  assert.ok(Math.abs(x - 45) < 0.01, `x=${x}`);
});
