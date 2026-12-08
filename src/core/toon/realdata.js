// Asli naap ka data — engine isi se proportion leta hai (andaaze se nahi)
import ANIMALS from "../../../data/animals.json" with { type: "json" };
import HUMANS from "../../../data/humans.json" with { type: "json" };
import GAIT from "../../../data/gait.json" with { type: "json" };
import WORLD from "../../../data/world.json" with { type: "json" };
import VEHICLES from "../../../data/vehicles.json" with { type: "json" };
import REGIONS from "../../../data/regions.json" with { type: "json" };
import ANIM from "../../../data/animation.json" with { type: "json" };
import PROPS from "../../../data/props.json" with { type: "json" };
import EXPR from "../../../data/expressions.json" with { type: "json" };
import SKY from "../../../data/sky.json" with { type: "json" };
import PHYS from "../../../data/physics.json" with { type: "json" };

export const REAL = { animals: ANIMALS, humans: HUMANS, gait: GAIT, world: WORLD,
                      vehicles: VEHICLES, regions: REGIONS, animation: ANIM,
                      props: PROPS, expressions: EXPR, sky: SKY, physics: PHYS };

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

// gaadi ka asli naap
export function vehicleSpec(kind) {
  return REAL.vehicles[kind] || null;
}

// region ka palette + architecture
export function regionProfile(key) {
  return REAL.regions[key] || REAL.regions.mumbai;
}

// region ke rang — sky, wall, accent
export function regionColors(key) {
  const r = regionProfile(key);
  return { sky: r.sky, wall: r.wall, accent: r.accent, palette: r.palette };
}

// climate se mausam — barish zyada = barish ka chance zyada
export function weatherForRegion(key, seed = 1) {
  const r = regionProfile(key);
  const wet = Math.min(1, r.rain_mm / 2500);
  const v = ((Math.sin(seed * 127.1) * 43758.5453) % 1 + 1) % 1;
  if (v < wet * 0.55) return "rain";
  if (v < wet * 0.72) return "storm";
  if (r.tempC[1] > 40 && v < 0.85) return "dust";
  return "clear";
}

// animation timing
export function timing(path) {
  const parts = path.split(".");
  let v = REAL.animation;
  for (const p of parts) { if (v == null) return null; v = v[p]; }
  return v;
}

// furniture ka asli naap
export function propSpec(kind) {
  return REAL.props[kind] || null;
}

// chehre ka bhav — FACS values
export function expressionSpec(name) {
  return REAL.expressions[name] || REAL.expressions.neutral;
}

// samay se aasman ka rang
export function skyFor(time = "noon", weather = "clear") {
  if (weather && /rain|storm|heavy|cloudy/.test(weather)) return REAL.sky.overcast;
  return REAL.sky[time] || REAL.sky.noon;
}

// jagah se goonj (reverb)
export function reverbFor(space = "open_field") {
  return REAL.physics.reverb[space] || REAL.physics.reverb.open_field;
}

// physics constants
export function physicsConst(path) {
  const parts = path.split(".");
  let v = REAL.physics;
  for (const p of parts) { if (v == null) return null; v = v[p]; }
  return v;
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
  for (const [k, v] of Object.entries(REAL.vehicles)) {
    if (k.startsWith("_")) continue;
    if (!(v.L > 0.5 && v.L < 30)) errs.push(`vehicle ${k}: L ${v.L}`);
    if (!(v.H > 0.3 && v.H < 6)) errs.push(`vehicle ${k}: H ${v.H}`);
  }
  for (const [k, r] of Object.entries(REAL.regions)) {
    if (k.startsWith("_")) continue;
    if (!Array.isArray(r.palette) || r.palette.length < 3) errs.push(`region ${k}: palette`);
    if (!(r.rain_mm >= 0 && r.rain_mm < 6000)) errs.push(`region ${k}: rain ${r.rain_mm}`);
    if (!(r.tempC[1] > r.tempC[0])) errs.push(`region ${k}: temp`);
  }
  if (!(REAL.animation.blink.interval_s > 2 && REAL.animation.blink.interval_s < 8)) {
    errs.push("animation: blink interval");
  }
  for (const [k, p] of Object.entries(REAL.props)) {
    if (k.startsWith("_")) continue;
    if (!(p.H > 0 && p.H < 12)) errs.push(`prop ${k}: H ${p.H}`);
    if (p.seatH !== undefined && !(p.seatH > 0.2 && p.seatH < 0.8)) errs.push(`prop ${k}: seatH`);
  }
  for (const [k, e] of Object.entries(REAL.expressions)) {
    if (k.startsWith("_")) continue;
    for (const f of ["brow", "eyeOpen", "mouthW", "mouthH", "curve"]) {
      if (typeof e[f] !== "number") errs.push(`expr ${k}: ${f}`);
    }
    if (!(e.eyeOpen > 0.3 && e.eyeOpen < 2)) errs.push(`expr ${k}: eyeOpen ${e.eyeOpen}`);
  }
  for (const [k, v] of Object.entries(REAL.sky)) {
    if (k.startsWith("_")) continue;
    for (const f of ["top", "mid", "bottom", "sun", "amb"]) {
      if (!/^#[0-9a-f]{6}$/i.test(v[f] || "")) errs.push(`sky ${k}: ${f}`);
    }
  }
  if (!(REAL.physics.air.c_mps > 300 && REAL.physics.air.c_mps < 400)) errs.push("physics: air c");
  for (const [k, r] of Object.entries(REAL.physics.reverb)) {
    if (k.startsWith("_")) continue;
    if (!(r.rt60_s >= 0 && r.rt60_s < 6)) errs.push(`reverb ${k}: rt60`);
  }
  for (const [k, g] of Object.entries(REAL.gait.human)) {
    if (k.startsWith("_")) continue;
    if (!(g.duty > 0 && g.duty < 1)) errs.push(`gait ${k}: duty ${g.duty}`);
    if (!(g.cadence > 40 && g.cadence < 260)) errs.push(`gait ${k}: cadence ${g.cadence}`);
  }
  return errs;
}
