// PLUS2 tests — chalao: node --test plus2/tests/plus2.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePerson, standRig, rigDims } from "../core/people2.js";
import { rng } from "../../src/core/toon/util.js";
import { planTimeline2, stateAt2, timelineEnd } from "../core/timeline2.js";
import { SPECIES2, isAnimal2 } from "../core/animals2.js";
import { BUILD2 } from "../core/buildings2.js";
import { PLANTS2 } from "../core/plants2.js";
import { BIRDS2 } from "../core/birds2.js";
import { WORLDS2 } from "../core/worlds2.js";
import { buildScenePlus2 } from "../core/scene-plus2.js";

const P = makePerson(rng(7), { name: "राजू", gender: "m", age: "adult" });
const H = 300;
// har frame (30fps) ka sabse bada badlav: body = kulha (px) + jhukaav; arms = radian; feet = px (chalte waqt swing-pair chhodkar)
function maxJump(segs, t0, t1, dt = 1 / 30) {
  let prev = null; const m = { body: 0, arms: 0, feet: 0 };
  for (let t = t0; t <= t1; t += dt) {
    const s = stateAt2(segs, t, P, H); if (!s.pose) { prev = null; continue; }
    const g = segs.find((q) => t >= q.t0 && t < q.t0 + q.dur) || {};
    const R = s.pose, cur = { body: [s.x, R.hip[0], R.hip[1], R.lean * H * 0.3], arms: R.arms.flatMap((q) => [q.a, q.e]), feet: R.feet.flatMap((f) => [f.x, f.y]), walk: /walk|run/.test(g.act || "") };
    if (prev) for (const k of ["body", "arms", "feet"]) { if (k === "feet" && (cur.walk || prev.walk)) continue; cur[k].forEach((v, i) => (m[k] = Math.max(m[k], Math.abs(v - prev[k][i])))); }
    prev = cur;
  }
  return m;
}
const smoothOK = (m) => m.body < H * 0.035 && m.arms < 0.2 && m.feet < H * 0.04;

test("baithna-uthna: koi jhatka nahi (frame-dar-frame badlav chhota)", () => {
  const segs = planTimeline2([{ do: "walk", toX: 400 }, { do: "sit_down", seat: "bench" }, { do: "sit", dur: 1 }, { do: "stand_up" }, { do: "walk", toX: 200 }], 100, 150, P, 1);
  const j = maxJump(segs, 0, timelineEnd(segs));
  assert.ok(smoothOK(j), JSON.stringify(j));
});
test("baithe hue ko walk kaha to pehle apne aap uthta hai", () => {
  const segs = planTimeline2([{ do: "sit_down", seat: "chair" }, { do: "walk", toX: 600 }], 300, 150, P, 1);
  assert.ok(segs.some((s) => s.act === "stand_up"));
});
test("ulti disha me chalne se pehle mudna", () => {
  const segs = planTimeline2([{ do: "walk", toX: 600 }, { do: "walk", toX: 200 }], 300, 150, P, 1);
  assert.ok(segs.some((s) => s.act === "turn"));
});
test("chaal: shuru me dheere, beech me tez, ant me dheere (ramp)", () => {
  const segs = planTimeline2([{ do: "walk", toX: 1300 }], 100, 150, P, 1);
  const T = timelineEnd(segs), x = (t) => stateAt2(segs, t, P, H).x;
  const v0 = x(0.2) - x(0.1), vm = x(T / 2 + 0.05) - x(T / 2 - 0.05), v1 = x(T - 0.05) - x(T - 0.15);
  assert.ok(v0 < vm && v1 < vm);
  assert.ok(Math.abs(x(T) - 1300) < 1);
});
test("letna aur uthna bhi smooth", () => {
  const segs = planTimeline2([{ do: "lie_down" }, { do: "sleep", dur: 1 }, { do: "get_up" }], 300, 150, P, 1);
  const j = maxJump(segs, 0, timelineEnd(segs)); assert.ok(smoothOK(j), JSON.stringify(j));
});
test("khada rig: pair zameen par", () => {
  const R = standRig(P, H, 0); for (const f of R.feet) assert.ok(Math.abs(f.y) < H * 0.05); // takhna zameen se ~3.5% upar
  assert.ok(rigDims(P, H));
});
test("naye jaanwar, imarat, paudhe, panchhi, duniya maujood", () => {
  for (const a of ["horse", "cow", "buffalo", "goat", "deer", "dog", "tiger", "lion", "elephant", "camel", "giraffe", "bear", "monkey"]) assert.ok(isAnimal2(a), a);
  assert.ok(Object.keys(SPECIES2).length >= 24);
  assert.ok(Object.keys(BUILD2).length >= 23);
  assert.ok(Object.keys(PLANTS2).length >= 26);
  assert.ok(Object.keys(BIRDS2).length >= 12);
  for (const w of ["parvat", "gufa", "gufa_andar", "jharna", "jheel", "nala", "nadi_ghat", "ghana_jungle", "shehar2", "gaon2"]) assert.ok(WORLDS2[w], w);
});
test("har nayi duniya ka scene ban jata hai", () => {
  for (const w of Object.keys(WORLDS2)) {
    const S = buildScenePlus2({ world: w, time: "day", dur: 5, cast: [{ name: "क", x: 400, y: 665, actions: [{ do: "walk", toX: 600 }] }] });
    // AKELA GHAR (quiet) me 4-5 cheezein hi hoti hain — woh design hai, bug nahi.
    // (Arjun: "aaspaas koi market nahi, koi colony nahi, akela ghar hai")
    const min = WORLDS2[w].quiet ? 3 : 6;
    assert.ok(S && S.ents && S.ents.length >= min, `${w}: ${S && S.ents ? S.ents.length : 0} < ${min}`);
  }
});
test("purani kahani (plus) bhi plus2 me chalti hai", () => {
  const S = buildScenePlus2({ world: "park", time: "day", dur: 5, cast: [{ name: "क", x: 400, y: 665, action: "walk", toX: 700 }] });
  assert.ok(S.ents.length > 0);
});
