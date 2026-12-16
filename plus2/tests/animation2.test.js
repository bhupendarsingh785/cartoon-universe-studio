// animation2.test.js — squash/stretch runtime par sach me lagta hai?
// Kyun: maine squash likha, math verify kiya — par `phase` pass hi nahi ho raha tha.
// Code chal hi nahi raha tha. Test wahi pakadta hai.
//
// Niyam: "likha hai" kaafi nahi — "chal raha hai" chahiye.
import test from "node:test";
import assert from "node:assert";
import { drawRig, walkRig, squashAt, makePerson } from "../core/people2.js";

function fakeCtx() {
  const scales = [];
  const noop = () => {};
  const grad = { addColorStop: noop };
  return new Proxy({
    canvas: { width: 1280, height: 720 },
    scale: (x, y) => scales.push([+x.toFixed(4), +y.toFixed(4)]),
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    measureText: () => ({ width: 10 }),
    _scales: scales,
  }, {
    get(t, k) { return k in t ? t[k] : noop; },
    set(t, k, v) { t[k] = v; return true; },
  });
}

function mkR() {
  let i = 0;
  const f = () => { i = (i * 9301 + 49297) % 233280; return i / 233280; };
  f.chance = (p) => f() < p;
  f.pick = (a) => a[Math.floor(f() * a.length)];
  return f;
}

const P = makePerson(mkR(), { gender: "m", age: "adult", heightM: 1.75 });
const H = 200;

test("squashAt: contact par squash, push-off par stretch", () => {
  const at0 = squashAt(0, "walk");
  const at25 = squashAt(0.25, "walk");
  assert.ok(at0 < -0.2, `p=0 squash hona chahiye, mila ${at0}`);
  assert.ok(at25 > 0.2, `p=0.25 stretch hona chahiye, mila ${at25}`);
});

test("squashAt: do footfall per cycle", () => {
  const a = squashAt(0, "walk");
  const b = squashAt(0.5, "walk");
  assert.ok(Math.abs(a - b) < 0.01, `p=0 aur p=0.5 same hone chahiye (${a} vs ${b})`);
});

test("drawRig: scale ASLI me lagta hai (phase se)", () => {
  const ctx = fakeCtx();
  const R = walkRig(P, H, 0, 1, false);
  drawRig(ctx, P, 100, 300, H, R, { dir: 1, phase: 0, mode: "walk" });
  const sq = ctx._scales.find((s) => s[0] !== 1 || s[1] !== 1);
  assert.ok(sq, "koi non-identity scale nahi mila — squash lag hi nahi raha");
  assert.ok(sq[1] < 1, `squash par sy < 1 hona chahiye, mila ${sq[1]}`);
});

test("drawRig: volume preserve — area 1.0 ke paas", () => {
  const out = [];
  for (const ph of [0, 0.125, 0.25, 0.375, 0.5]) {
    const ctx = fakeCtx();
    const R = walkRig(P, H, ph, 1, false);
    drawRig(ctx, P, 100, 300, H, R, { dir: 1, phase: ph, mode: "walk" });
    const sq = ctx._scales.find((s) => s[0] !== 1 || s[1] !== 1) || [1, 1];
    out.push(sq[0] * sq[1]);
  }
  const spread = Math.max(...out) - Math.min(...out);
  assert.ok(spread < 0.10, `area spread ${spread.toFixed(3)} — volume toot raha hai`);
});

test("drawRig: phase badalne par scale badalta hai", () => {
  const seen = new Set();
  for (const ph of [0, 0.25]) {
    const ctx = fakeCtx();
    const R = walkRig(P, H, ph, 1, false);
    drawRig(ctx, P, 100, 300, H, R, { dir: 1, phase: ph, mode: "walk" });
    const sq = ctx._scales.find((s) => s[0] !== 1 || s[1] !== 1) || [1, 1];
    seen.add(sq.join(","));
  }
  assert.ok(seen.size >= 2, "phase badalne par scale nahi badla — phase pass nahi ho raha");
});

test("drawRig: stand par squash lagbhag zero", () => {
  const ctx = fakeCtx();
  const R = walkRig(P, H, 0, 1, false);
  drawRig(ctx, P, 100, 300, H, R, { dir: 1, phase: 0.5, mode: "stand" });
  const sq = ctx._scales.find((s) => s[0] !== 1 || s[1] !== 1) || [1, 1];
  // stand me sirf halki saans — 0.02 se kam hona chahiye
  assert.ok(Math.abs(sq[1] - 1) < 0.02, `stand par squash bahut zyada: ${sq[1]}`);
});

// ── CALL SITE check — drawRig ko phase pass hota hai? ──────────────
// Upar wale tests drawRig ko SEEDHA call karte hain. Woh drawRig test karte
// hain, par CALLER nahi. Asli bug wahan tha: scene-plus2 phase pass nahi
// kar raha tha, aur test pass ho gaya. Yeh test wahi pakadta hai.
import { readFileSync } from "node:fs";

test("scene-plus2: har drawRig call me phase pass hota hai", () => {
  const src = readFileSync(new URL("../core/scene-plus2.js", import.meta.url), "utf8");
  const lines = src.split("\n");
  const bad = [];
  lines.forEach((l, i) => {
    if (!l.includes("drawRig(")) return;
    // call ke agle 3 line me phase: hona chahiye (multi-line call)
    const win = lines.slice(i, i + 4).join(" ");
    if (!win.includes("phase:")) bad.push(i + 1);
  });
  assert.deepEqual(bad, [], `in lines par drawRig call me phase nahi: ${bad.join(", ")}`);
});
