// Asli naap ka data — engine isi se proportion leta hai (andaaze se nahi)
import ANIMALS from "../../../data/animals.json" with { type: "json" };
import HUMANS from "../../../data/humans.json" with { type: "json" };
import GAIT from "../../../data/gait.json" with { type: "json" };
import WORLD from "../../../data/world.json" with { type: "json" };

export const REAL = { animals: ANIMALS, humans: HUMANS, gait: GAIT, world: WORLD };

// jaanwar ka asli anupaat (legF, headF, neckF) — engine ke preset se milao
export function realAnimal(type) {
  return REAL.animals[type] || null;
}

// insaan ka asli anupaat umar + ling se
export function realHuman(age = "adult", gender = "m") {
  const k = `${age}_${gender}`;
  return REAL.humans[k] || REAL.humans[`adult_${gender}`] || REAL.humans.adult_m;
}

// chaal ki asli setting — speed se sabse kareeb mode chuno
export function gaitFor(speedMps, age = "adult") {
  const H = REAL.gait.human;
  if (age === "elder") return H.old_walk;
  if (age === "child") return H.child_walk;
  const list = [H.slow_walk, H.walk, H.fast_walk, H.run, H.sprint];
  let best = H.walk, bd = 1e9;
  for (const g of list) {
    const d = Math.abs(g.speed_mps - speedMps);
    if (d < bd) { bd = d; best = g; }
  }
  return best;
}

// chaar-pair gait ka offset
export function quadOffsets(mode = "walk") {
  const q = REAL.gait.quadruped[mode] || REAL.gait.quadruped.walk;
  const out = {};
  q.seq.forEach((leg, i) => { out[leg] = q.offsets[i]; });
  return out;
}

// asli unchai (meter) -> pixels, duniya ke ppm se
export function metersToPx(m, ppm) {
  return m * ppm;
}

// imarat ka naap
export function buildingMetrics() {
  return REAL.world.building;
}

// ped ki asli unchai
export function plantHeight(kind) {
  const p = REAL.world.plants[kind];
  return p ? p.h_m : 8;
}

// jaanch: data sahi hai?
export function validateData() {
  const errs = [];
  for (const [k, a] of Object.entries(REAL.animals)) {
    if (k.startsWith("_")) continue;
    if (!(a.body_m > 0)) errs.push(`${k}: body_m`);
    if (!(a.shoulder_m > 0)) errs.push(`${k}: shoulder_m`);
    if (!(a.legF > 0 && a.legF < 1)) errs.push(`${k}: legF ${a.legF}`);
    if (!(a.headF > 0 && a.headF < 1)) errs.push(`${k}: headF`);
    if (a.legF + a.headF + a.neckF > 1.05) errs.push(`${k}: anupaat 1 se zyada`);
  }
  for (const [k, h] of Object.entries(REAL.humans)) {
    if (k.startsWith("_")) continue;
    if (!(h.headUnits > 3 && h.headUnits < 9)) errs.push(`${k}: headUnits ${h.headUnits}`);
    if (!(h.legF > 0.3 && h.legF < 0.6)) errs.push(`${k}: legF ${h.legF}`);
    if (!(h.shF > 0.15 && h.shF < 0.35)) errs.push(`${k}: shF ${h.shF}`);
  }
  for (const [k, g] of Object.entries(REAL.gait.human)) {
    if (k.startsWith("_")) continue;
    if (!(g.duty > 0 && g.duty < 1)) errs.push(`gait ${k}: duty ${g.duty}`);
    if (!(g.cadence > 40 && g.cadence < 260)) errs.push(`gait ${k}: cadence ${g.cadence}`);
  }
  return errs;
}
