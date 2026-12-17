// Insaan — normal 2D cartoon style: outline, kapde, chehra, asli chaal (IK + paanv zameen par)
import { OUTLINE, paint, ellipse, rrect, limb, ik2, shade, clamp, smooth, softShadow } from "./util.js";
import { realHuman, randomName, skinHex, outfitSpec } from "./realdata.js";

// asli skin tones — data/palettes.json se
export const SKIN_TONES = [0, 1, 2, 3, 4, 5, 6].map(skinHex);
const HAIR_COLORS = ["#1a1310", "#24170f", "#2f1d12", "#3b2414", "#151515"];
const CLOTH = ["#d9483b", "#2e6fb5", "#3c9a5f", "#e0a526", "#8e4fb3", "#e07b39", "#2aa198", "#c2185b",
  "#5d6d7e", "#f2efe6", "#1f3a5f", "#a0522d", "#7cb342", "#ff8a65", "#4dd0e1", "#6d4c41"];
const PANTS = ["#2c3e50", "#34495e", "#4a4a52", "#1f2d3d", "#6b5b4b", "#3e4a61", "#d8d2c4", "#22313f"];

const BODY = {
  adult: { hr: 0.125, sh: 0.70, L: 0.36, sw: 0.27, tw: 0.17, lean: 0.03, spd: 1.2 },
  teen:  { hr: 0.135, sh: 0.69, L: 0.36, sw: 0.25, tw: 0.16, lean: 0.03, spd: 1.3 },
  child: { hr: 0.165, sh: 0.63, L: 0.33, sw: 0.25, tw: 0.17, lean: 0.02, spd: 1.25 },
  elder: { hr: 0.128, sh: 0.69, L: 0.35, sw: 0.26, tw: 0.18, lean: 0.10, spd: 0.85 },
};
// asli unchai — data/humans.json se (purush ka average)
export const HEIGHT_M = {
  adult: realHuman("adult", "m").height_m,
  teen: realHuman("teen", "m").height_m,
  child: realHuman("child", "m").height_m,
  elder: realHuman("elder", "m").height_m,
};

const EXPR = {
  neutral:  { brow: 0,     mouth: "line",  open: 1 },
  smile:    { brow: 0.05,  mouth: "smile", open: 0.85 },
  happy:    { brow: 0.1,   mouth: "grin",  open: 0.8 },
  sad:      { brow: -0.3,  mouth: "frown", open: 0.75 },
  angry:    { brow: 0.45,  mouth: "flat",  open: 1 },
  scared:   { brow: -0.35, mouth: "o",     open: 1.25 },
  surprise: { brow: -0.4,  mouth: "o",     open: 1.3 },
};

// ---------- random insaan ----------
export function makePerson(r, o = {}) {
  const gender = o.gender || (r.chance(0.5) ? "f" : "m");
  const age = o.age || r.pick(["adult", "adult", "adult", "teen", "child", "elder"]);
  const hairStyles = gender === "f"
    ? (age === "elder" ? ["bun"] : age === "child" ? ["ponytail", "short_f", "pigtails"] : ["long", "bun", "ponytail", "long"])
    : (age === "elder" ? ["bald_edge", "short", "short"] : ["short", "short", "spiky", "side"]);
  const hairStyle = o.hairStyle || r.pick(hairStyles);
  const hairColor = o.hairColor || (age === "elder" ? r.pick(["#c9c5bd", "#9a958c", "#dcd8d0"]) : r.pick(HAIR_COLORS));
  let outfit = o.outfit;
  if (!outfit) {
    if (gender === "f") outfit = age === "child" ? r.pick(["frock", "school_f"]) : age === "elder" ? "saree" : r.pick(["saree", "salwar", "kurti_jeans", "salwar", "dress"]);
    else outfit = age === "child" ? r.pick(["tshirt_shorts", "school_m"]) : age === "elder" ? r.pick(["kurta", "dhoti"]) : r.pick(["shirt_pants", "shirt_pants", "tshirt_jeans", "kurta"]);
  }
  const outfitData = outfitSpec(outfit);
  const top = o.top || (outfitData ? r.pick(outfitData.colors) : r.pick(CLOTH));
  let bottom = o.bottom || r.pick(PANTS);
  if (outfit === "saree") bottom = o.bottom || top;
  if (outfit === "kurta" || outfit === "dhoti") bottom = o.bottom || "#f1ede3";
  if (outfit === "school_m") { bottom = "#22314f"; }
  const spec = {
    gender, age, outfit, top, bottom,
    extra: o.extra || r.pick(CLOTH),
    skin: o.skin || r.pick(SKIN_TONES),
    hair: { style: hairStyle, color: hairColor },
    shoes: o.shoes || r.pick(["#3a2a20", "#22222a", "#6b4a2b", "#8b2c2c", "#f0f0f0"]),
    mustache: o.mustache ?? (gender === "m" && (age === "adult" || age === "elder") && r.chance(0.45)),
    beard: o.beard ?? (gender === "m" && age !== "child" && age !== "teen" && r.chance(0.15)),
    glasses: o.glasses ?? (age === "elder" ? r.chance(0.6) : r.chance(0.08)),
    bindi: o.bindi ?? (gender === "f" && age !== "child" && r.chance(0.6)),
    turban: o.turban ?? (gender === "m" && age !== "child" && r.chance(0.07) ? r.pick(["#e0a526", "#c0392b", "#f2efe6", "#e07b39"]) : null),
    expression: o.expression || "neutral",
    name: o.name || randomName(r, gender, o.region || "north"),
    heightM: o.heightM || HEIGHT_M[age] * (gender === "f" ? 0.95 : 1) * (0.94 + r() * 0.1),
    blink: r() * 10,
  };
  if (spec.outfit === "school_f") { spec.top = "#f4f4f0"; spec.bottom = "#22314f"; }
  if (spec.outfit === "school_m") { spec.top = "#f4f4f0"; }
  return spec;
}

// PHYSICS — hardcoded spd ki jagah physics se (lambi taang = tez chaal).
// BODY.spd sirf fallback hai. physics.js ek hi sach hai (parity test se protected).
import { stepSpeedFromHeight, stepInterval } from "../../../plus2/core/physics.js";

export function walkSpeed(spec, running = false) {
  const b = BODY[spec.age] || BODY.adult;
  const h = spec.heightM || 1.65;
  // bachche/buzurg ke liye umar ka factor bhi (physics sirf height dekhti hai)
  const ageFactor = spec.age === "elder" ? 0.78 : spec.age === "child" ? 1.05 : 1;
  const base = stepSpeedFromHeight(h) * ageFactor;
  return (base || b.spd) * (running ? 2.6 : 1);   // m/s
}

/** Kadam ka waqt (second) — audio ka footstep SFX isi se sync hota hai */
export function stepSeconds(spec, running = false) {
  const v = walkSpeed(spec, running);
  return stepInterval(v, running ? 1.2 : 0.72);
}
// ek chaal-chakra me kitna aage (meter) — paanv fisalte nahi
export function cycleLength(spec, running = false) {
  return (running ? 2.0 : 1.15) * (spec.heightM / 1.66);
}

// ---------- draw ----------
// st: { mode: walk|run|stand|talk|sit, dir, phase, t }
export function drawPerson(ctx, P, x, y, H, st) {
  const B = BODY[P.age] || BODY.adult;
  const fem = P.gender === "f";
  const ow = Math.max(1.2, H * 0.010);
  // st.side === true -> profile view (kirdaar side me dekh raha ho)
  const side = st.side === true || st.mode === "walk" || st.mode === "run";
  ctx.save();
  ctx.translate(x, y);
  if (st.dir < 0) ctx.scale(-1, 1);
  softShadow(ctx, 0, 0, H * 0.13, H * 0.025, 0.25 * (st.shadow ?? 1));
  if (st.mode === "sit") drawSitting(ctx, P, B, H, ow, st, fem);
  else if (st.mode === "fall" || st.mode === "sleep") {
    // gira hua / soya hua — 78° leta hua
    ctx.save();
    ctx.rotate((st.mode === "sleep" ? 1.36 : 1.30) * (st.dir < 0 ? -1 : 1));
    ctx.translate(st.mode === "sleep" ? H * 0.06 : -H * 0.02, -H * 0.10);
    drawFront(ctx, P, B, H, ow, { ...st, mode: st.mode === "sleep" ? "stand" : "scream" }, fem);
    ctx.restore();
  } else if (st.mode === "crouch" || st.mode === "hide") {
    // jhuka hua — chhota aur neeche
    ctx.save();
    ctx.translate(0, -H * 0.02);
    ctx.scale(1, 0.74);
    drawFront(ctx, P, B, H, ow, { ...st, mode: "hide" }, fem);
    ctx.restore();
  } else if (side) drawSide(ctx, P, B, H, ow, st, fem);
  else drawFront(ctx, P, B, H, ow, st, fem);
  ctx.restore();
}

function dims(B, H, fem) {
  const r = H * B.hr;
  const footH = H * 0.035, footLen = H * 0.085;
  const L = H * B.L;
  return {
    r, footH, footLen, L, l1: L * 0.52, l2: L * 0.48,
    shoulderY: -H * B.sh, headY: -H + r,
    tw: H * B.tw * (fem ? 0.92 : 1), sw: H * B.sw * (fem ? 0.9 : 1), hw: H * 0.2 * (fem ? 1.08 : 1),
    legW: H * 0.066, armW: H * 0.052, ua: H * 0.15, fa: H * 0.135, hand: H * 0.03,
  };
}

const longSkirt = (o) => o === "saree";
const kneeSkirt = (o) => o === "salwar" || o === "frock" || o === "dress" || o === "school_f" || o === "kurta";
const shorts = (o) => o === "tshirt_shorts" || o === "school_m";
const longSleeve = (o) => o === "kurta" || o === "salwar" || o === "shirt_pants";

function legColors(P) {
  if (shorts(P.outfit)) return { thigh: P.bottom, shin: P.skin };
  if (P.outfit === "frock" || P.outfit === "dress" || P.outfit === "school_f") return { thigh: P.skin, shin: P.skin };
  if (P.outfit === "dhoti") return { thigh: P.bottom, shin: P.skin };
  return { thigh: P.bottom, shin: P.bottom };
}

// ====================== SIDE (chalna / daudna) ======================
function drawSide(ctx, P, B, H, ow, st, fem) {
  const D = dims(B, H, fem);
  const run = st.mode === "run";
  const p = ((st.phase % 1) + 1) % 1;
  const cyclePx = cycleLength(P, run) * (H / P.heightM);
  const sf = run ? 0.38 : 0.6;
  const S = cyclePx * sf * (run ? 0.9 : 1);
  const lift = run ? H * 0.12 : H * 0.05;

  const feet = [0, 1].map((i) => {
    const q = (p + i * 0.5) % 1;
    if (q < sf) {
      const u = q / sf;
      return { x: S / 2 - S * u, y: -D.footH, stance: true, q };
    }
    const u = (q - sf) / (1 - sf);
    return { x: -S / 2 + S * smooth(u), y: -D.footH - lift * Math.sin(Math.PI * u), stance: false, q, u };
  });
  // kulhe ki unchai: zameen wale paanv tak pahunch — isse uchhal apne aap asli
  let hipH = D.L * (run ? 0.93 : 0.975);
  for (const f of feet) if (f.stance) hipH = Math.min(hipH, Math.sqrt(Math.max(1, (D.L * 0.995) ** 2 - f.x * f.x)));
  if (run) hipH += H * 0.025 * Math.max(0, Math.sin(p * Math.PI * 4));
  const hip = [0, -D.footH - hipH];
  const lean = B.lean + (run ? 0.16 : 0.02);
  const up = (dy, dx = 0) => [hip[0] + dx * Math.cos(lean) - dy * Math.sin(lean), hip[1] + dy * Math.cos(lean) + dx * Math.sin(lean)];
  const shoulder = up(D.shoulderY + D.footH + D.L * 0.975 - H * 0.005);
  const headC = up(D.headY + D.footH + D.L * 0.975, H * 0.01);
  headC[1] += (hip[1] - (-D.footH - D.L * 0.975)) * 0.2;

  const legs = feet.map((f) => {
    const s = ik2(hip[0], hip[1], f.x, f.y, D.l1, D.l2, 1);
    return { ...s, f };
  });
  const LC = legColors(P);
  const drawLeg = (lg, dark) => {
    const th = dark ? shade(LC.thigh, -0.18) : LC.thigh;
    const sh = dark ? shade(LC.shin, -0.18) : LC.shin;
    limb(ctx, [hip, lg.knee], D.legW, th, ow);
    limb(ctx, [lg.knee, lg.foot], D.legW * 0.9, sh, ow);
    if (LC.thigh !== LC.shin && LC.thigh !== P.skin) limb(ctx, [hip, [lerpP(hip, lg.knee, 0.92)[0], lerpP(hip, lg.knee, 0.92)[1]]], D.legW * 1.05, th, 0);
    // joota
    const toe = lg.f.stance ? 0 : -0.25 * Math.sin(Math.PI * (lg.f.u || 0));
    ctx.save(); ctx.translate(lg.foot[0], lg.foot[1]); ctx.rotate(toe);
    rrect(ctx, -D.footLen * 0.3, -D.footH * 0.6, D.footLen, D.footH * 1.6, D.footH * 0.8);
    paint(ctx, dark ? shade(P.shoes, -0.2) : P.shoes, ow);
    ctx.restore();
  };
  // haath: kandhe se, chaal ke ulta
  const A = run ? 0.9 : 0.45;
  const arm = (near) => {
    const a = (near ? -1 : 1) * A * Math.cos(2 * Math.PI * p) + lean * 0.5;
    const bend = run ? 1.5 : 0.18 + 0.45 * Math.max(0, a / A);
    const el = [shoulder[0] + Math.sin(a) * D.ua, shoulder[1] + Math.cos(a) * D.ua];
    const hd = [el[0] + Math.sin(a + bend) * D.fa, el[1] + Math.cos(a + bend) * D.fa];
    return { el, hd };
  };
  const drawArm = (a, dark) => {
    const sleeve = dark ? shade(P.top, -0.18) : P.top;
    const sk = dark ? shade(P.skin, -0.12) : P.skin;
    const ls = longSleeve(P.outfit) || P.outfit === "saree" && false;
    limb(ctx, [shoulder, a.el], D.armW, ls ? sleeve : sk, ow);
    limb(ctx, [a.el, a.hd], D.armW * 0.9, ls ? sleeve : sk, ow);
    if (!ls) limb(ctx, [shoulder, lerpP(shoulder, a.el, 0.55)], D.armW * 1.25, sleeve, ow);
    ellipse(ctx, a.hd[0], a.hd[1], D.hand, D.hand); paint(ctx, sk, ow);
  };

  const far = arm(false), near = arm(true);
  // peeche ke baal (lambe) sabse pehle
  drawArm(far, true);
  drawLeg(legs[1], true);
  drawLeg(legs[0], false);
  drawLowerGarment(ctx, P, D, hip, legs, ow, true);
  drawTorsoSide(ctx, P, D, hip, shoulder, ow, lean);
  drawHeadSide(ctx, P, D, headC, ow, st, fem);
  drawArm(near, false);
  if (P.outfit === "saree" || P.outfit === "salwar") drawDrapeSide(ctx, P, D, shoulder, hip, ow, p, near);
}

function lerpP(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }

function drawLowerGarment(ctx, P, D, hip, legs, ow, sideView) {
  const o = P.outfit;
  if (!longSkirt(o) && !kneeSkirt(o) && o !== "dhoti") return;
  const xs = legs.flatMap((l) => [l.knee[0], l.foot[0]]);
  let hemY, minX, maxX;
  const col = o === "salwar" || o === "kurta" ? P.top : o === "dhoti" ? P.bottom : o === "saree" ? P.bottom : P.bottom;
  if (o === "saree") {
    hemY = Math.max(legs[0].foot[1], legs[1].foot[1]) - D.footH * 0.4;
    minX = Math.min(...legs.map((l) => l.foot[0])) - D.legW * 0.6; maxX = Math.max(...legs.map((l) => l.foot[0])) + D.legW * 0.6;
  } else {
    const k = o === "kurta" ? 0.55 : o === "dhoti" ? 0.8 : 0.62;
    hemY = hip[1] + D.L * k;
    minX = Math.min(...legs.map((l) => lerpP(hip, l.knee, 1.05)[0])) - D.legW * 0.7;
    maxX = Math.max(...legs.map((l) => lerpP(hip, l.knee, 1.05)[0])) + D.legW * 0.7;
  }
  const wTop = sideView ? D.tw * 0.55 : D.hw * 0.55;
  minX = Math.min(minX, -wTop * 1.05); maxX = Math.max(maxX, wTop * 1.05);
  ctx.beginPath();
  ctx.moveTo(hip[0] - wTop, hip[1] - D.L * 0.06);
  ctx.lineTo(hip[0] + wTop, hip[1] - D.L * 0.06);
  ctx.quadraticCurveTo(maxX, (hip[1] + hemY) / 2, maxX, hemY);
  ctx.quadraticCurveTo((minX + maxX) / 2, hemY + D.footH * 0.8, minX, hemY);
  ctx.quadraticCurveTo(minX, (hip[1] + hemY) / 2, hip[0] - wTop, hip[1] - D.L * 0.06);
  paint(ctx, col, ow);
  if (o === "saree") { // border
    ctx.strokeStyle = P.extra; ctx.lineWidth = D.footH * 0.7;
    ctx.beginPath(); ctx.moveTo(minX + 2, hemY - D.footH * 0.4); ctx.quadraticCurveTo((minX + maxX) / 2, hemY + D.footH * 0.3, maxX - 2, hemY - D.footH * 0.4); ctx.stroke();
  }
  if (o === "frock" || o === "dress") {
    ctx.strokeStyle = shade(col, 0.35); ctx.lineWidth = D.footH * 0.5;
    ctx.beginPath(); ctx.moveTo(minX + 3, hemY - D.footH * 0.6); ctx.quadraticCurveTo((minX + maxX) / 2, hemY + D.footH * 0.2, maxX - 3, hemY - D.footH * 0.6); ctx.stroke();
  }
}

function drawTorsoSide(ctx, P, D, hip, sh, ow, lean) {
  const w = D.tw;
  const topCol = P.outfit === "saree" ? P.extra : P.top;
  const bottomY = P.outfit === "saree" ? hip[1] - D.L * 0.15 : hip[1] + D.L * 0.04;
  ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(lean);
  const sy = sh[1] - hip[1];
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, bottomY - hip[1]);
  ctx.lineTo(-w * 0.52, sy + w * 0.35);
  ctx.quadraticCurveTo(-w * 0.5, sy - w * 0.08, 0, sy - w * 0.1);
  ctx.quadraticCurveTo(w * 0.55, sy - w * 0.05, w * 0.55, sy + w * 0.4);
  ctx.quadraticCurveTo(w * (P.gender === "f" ? 0.62 : 0.52), sy * 0.55, w * 0.5, bottomY - hip[1]);
  ctx.closePath();
  paint(ctx, topCol, ow);
  if (P.outfit === "saree") { // pet ka hissa (skin) + phir skirt
    ctx.beginPath(); rrect(ctx, -w * 0.48, bottomY - hip[1] - 1, w * 0.96, D.L * 0.13, 2); paint(ctx, P.skin, 0);
  }
  if (P.outfit === "shirt_pants" || P.outfit === "school_m" || P.outfit === "school_f") { // collar + button line
    ctx.strokeStyle = shade(topCol, -0.3); ctx.lineWidth = Math.max(1, ow * 0.6);
    ctx.beginPath(); ctx.moveTo(w * 0.38, sy + w * 0.2); ctx.lineTo(w * 0.42, bottomY - hip[1] - 2); ctx.stroke();
  }
  if (P.outfit === "tshirt_jeans" || P.outfit === "kurti_jeans" || P.outfit === "shirt_pants" || P.outfit === "tshirt_shorts" || P.outfit === "school_m") { // belt line
    ctx.fillStyle = shade(P.bottom, -0.35); ctx.fillRect(-w * 0.5, bottomY - hip[1] - D.L * 0.05, w, D.L * 0.04);
  }
  ctx.restore();
  // gardan
  limb(ctx, [[sh[0] + w * 0.08, sh[1] - w * 0.2], [sh[0] + w * 0.12, sh[1] - D.r * 0.55]], D.r * 0.42, P.skin, 0);
}

function drawDrapeSide(ctx, P, D, sh, hip, ow, p, nearArm) {
  // pallu / dupatta: kandhe se peeche latakta, chaal se halka udta
  const flutter = Math.sin(p * Math.PI * 4) * D.tw * 0.15;
  ctx.beginPath();
  ctx.moveTo(sh[0] + D.tw * 0.25, sh[1] - D.tw * 0.05);
  ctx.quadraticCurveTo(sh[0] - D.tw * 0.2, sh[1] - D.tw * 0.1, sh[0] - D.tw * 0.65, sh[1] + D.tw * 0.2);
  ctx.quadraticCurveTo(sh[0] - D.tw * 1.05 + flutter, (sh[1] + hip[1]) / 2, sh[0] - D.tw * 0.9 + flutter, hip[1] + D.L * 0.1);
  ctx.lineTo(sh[0] - D.tw * 0.5 + flutter * 0.5, hip[1] + D.L * 0.02);
  ctx.quadraticCurveTo(sh[0] - D.tw * 0.45, sh[1] + D.tw * 0.6, sh[0] + D.tw * 0.35, sh[1] + D.tw * 0.35);
  ctx.closePath();
  paint(ctx, P.outfit === "saree" ? P.bottom : P.extra, ow);
}

// ---------- sir (side) ----------
function drawHeadSide(ctx, P, D, c, ow, st, fem) {
  const r = D.r, [hx, hy] = c, hc = P.hair.color;
  const style = P.hair.style;
  // peeche ke baal
  if (style === "long") { rrect(ctx, hx - r * 1.05, hy - r * 0.2, r * 0.95, r * 2.0, r * 0.45); paint(ctx, hc, ow); }
  if (style === "ponytail" || style === "pigtails") { ellipse(ctx, hx - r * 1.05, hy + r * 0.25, r * 0.28, r * 0.6, 0.35); paint(ctx, hc, ow); }
  if (style === "bun") { ellipse(ctx, hx - r * 0.95, hy - r * 0.05, r * 0.38, r * 0.36); paint(ctx, hc, ow); }
  // naak (pehle, taaki sir ki outline uspar na dikhe)
  ellipse(ctx, hx + r * 0.97, hy + r * 0.12, r * 0.17, r * 0.15); paint(ctx, P.skin, ow);
  ellipse(ctx, hx, hy, r, r * 1.02); paint(ctx, P.skin, ow);
  ellipse(ctx, hx + r * 0.9, hy + r * 0.12, r * 0.15, r * 0.12); ctx.fillStyle = P.skin; ctx.fill();
  // kaan
  ellipse(ctx, hx - r * 0.12, hy + r * 0.08, r * 0.17, r * 0.22); paint(ctx, shade(P.skin, -0.06), ow * 0.8);
  // baal ki topi
  if (style !== "bald_edge" && !P.turban) {
    ctx.beginPath();
    ctx.arc(hx, hy, r * 1.07, Math.PI * 0.62, Math.PI * 1.72);
    const fx = hx + Math.cos(Math.PI * 1.72) * r * 1.07, fy = hy + Math.sin(Math.PI * 1.72) * r * 1.07;
    if (style === "spiky") { ctx.lineTo(fx + r * 0.2, fy - r * 0.2); ctx.lineTo(fx - r * 0.05, fy + r * 0.05); }
    if (style === "side") ctx.quadraticCurveTo(hx + r * 0.75, hy - r * 0.35, hx + r * 0.35, hy - r * 0.42);
    else ctx.quadraticCurveTo(hx + r * 0.45, hy - r * 0.3, hx + r * 0.15, hy - r * 0.45);
    ctx.quadraticCurveTo(hx - r * 0.1, hy - r * 0.05, hx - r * 0.35, hy + r * 0.25);
    ctx.quadraticCurveTo(hx - r * 0.55, hy + r * 0.65, hx + Math.cos(Math.PI * 0.62) * r * 1.07, hy + Math.sin(Math.PI * 0.62) * r * 1.07);
    ctx.closePath(); paint(ctx, hc, ow);
  } else if (style === "bald_edge") {
    ctx.beginPath(); ctx.arc(hx, hy, r * 1.04, Math.PI * 0.6, Math.PI * 1.05);
    ctx.quadraticCurveTo(hx - r * 0.5, hy + r * 0.1, hx - r * 0.4, hy + r * 0.6); ctx.closePath(); paint(ctx, hc, ow);
  }
  if (P.turban) {
    ctx.beginPath(); ctx.arc(hx - r * 0.05, hy - r * 0.15, r * 1.12, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(hx + r * 0.3, hy - r * 0.05, hx - r * 0.9, hy - r * 0.05); ctx.closePath(); paint(ctx, P.turban, ow);
  }
  // aankh
  const E = EXPR[P.expression] || EXPR.neutral;
  const blink = isBlink(st.t, P.blink);
  const ex = hx + r * 0.5, ey = hy - r * 0.05;
  if (blink) { ctx.strokeStyle = OUTLINE; ctx.lineWidth = ow; ctx.beginPath(); ctx.moveTo(ex - r * 0.14, ey); ctx.lineTo(ex + r * 0.16, ey); ctx.stroke(); }
  else {
    ellipse(ctx, ex, ey, r * 0.15, r * 0.2 * E.open); paint(ctx, "#fff", ow * 0.7);
    ellipse(ctx, ex + r * 0.06, ey + r * 0.02, r * 0.09, r * 0.12 * Math.min(1.1, E.open)); ctx.fillStyle = "#1d1410"; ctx.fill();
    ellipse(ctx, ex + r * 0.09, ey - r * 0.03, r * 0.03, r * 0.03); ctx.fillStyle = "#fff"; ctx.fill();
  }
  // bhauh
  ctx.strokeStyle = shade(hc, -0.2); ctx.lineWidth = Math.max(1, ow * 1.1); ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(ex - r * 0.15, ey - r * 0.3 + E.brow * r * 0.12); ctx.lineTo(ex + r * 0.17, ey - r * 0.33 - E.brow * r * 0.08); ctx.stroke();
  if (P.glasses) { ctx.strokeStyle = "#222"; ctx.lineWidth = Math.max(1, ow * 0.7); ellipse(ctx, ex + r * 0.04, ey, r * 0.22, r * 0.2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ex - r * 0.18, ey); ctx.lineTo(hx - r * 0.1, hy); ctx.stroke(); }
  if (P.bindi) { ellipse(ctx, hx + r * 0.83, hy - r * 0.32, r * 0.05, r * 0.05); ctx.fillStyle = "#c0262d"; ctx.fill(); }
  if (fem || P.age === "child") { ellipse(ctx, hx + r * 0.45, hy + r * 0.35, r * 0.13, r * 0.08); ctx.fillStyle = "rgba(230,110,110,0.35)"; ctx.fill(); }
  if (P.beard) { ctx.beginPath(); ctx.arc(hx + r * 0.1, hy + r * 0.1, r * 0.98, Math.PI * 0.05, Math.PI * 0.62); ctx.quadraticCurveTo(hx + r * 0.2, hy + r * 0.55, hx + r * 0.95, hy + r * 0.35); ctx.closePath(); paint(ctx, P.hair.color, ow * 0.8); }
  // munh
  const talking = st.mode === "talk" || st.talking;
  const mx = hx + r * 0.7, my = hy + r * 0.5;
  ctx.strokeStyle = "#6b2a22"; ctx.lineWidth = Math.max(1, ow * 0.9);
  if (talking) { const m = mouthAmt(st.t); ellipse(ctx, mx, my, r * 0.11, r * (0.03 + 0.1 * m)); paint(ctx, "#5a1e1a", ow * 0.6); }
  else if (E.mouth === "smile" || E.mouth === "grin") { ctx.beginPath(); ctx.arc(mx - r * 0.05, my - r * 0.1, r * 0.15, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke(); }
  else if (E.mouth === "frown") { ctx.beginPath(); ctx.arc(mx - r * 0.05, my + r * 0.1, r * 0.13, 1.25 * Math.PI, 1.75 * Math.PI); ctx.stroke(); }
  else if (E.mouth === "o") { ellipse(ctx, mx, my, r * 0.07, r * 0.1); paint(ctx, "#5a1e1a", ow * 0.6); }
  else { ctx.beginPath(); ctx.moveTo(mx - r * 0.12, my); ctx.lineTo(mx + r * 0.08, my - r * 0.01); ctx.stroke(); }
  if (P.mustache) { ellipse(ctx, hx + r * 0.78, hy + r * 0.34, r * 0.18, r * 0.06, -0.1); paint(ctx, P.hair.color, 0); }
}

// ====================== FRONT (khade / baat) ======================
function drawFront(ctx, P, B, H, ow, st, fem) {
  const D = dims(B, H, fem);
  const t = st.t || 0;
  const breathe = Math.sin(t * 2.2 + P.blink) * H * 0.004;
  const sway = Math.sin(t * 0.7 + P.blink) * H * 0.006;
  const hipY = -D.footH - D.L * 0.98;
  const hipX = sway;
  const LC = legColors(P);
  // taang
  const legX = D.hw * 0.27;
  for (const s of [-1, 1]) {
    const top = [hipX + s * legX, hipY], foot = [s * legX * 1.05, -D.footH];
    const knee = [(top[0] + foot[0]) / 2, (top[1] + foot[1]) / 2];
    limb(ctx, [top, knee], D.legW, LC.thigh, ow);
    limb(ctx, [knee, foot], D.legW * 0.9, LC.shin, ow);
    rrect(ctx, foot[0] - D.footLen * 0.32 + s * D.footLen * 0.08, -D.footH * 1.4, D.footLen * 0.64, D.footH * 1.6, D.footH * 0.7); paint(ctx, P.shoes, ow);
  }
  if (P.outfit === "salwar") {
    for (const s of [-1, 1]) { rrect(ctx, s * legX * 1.05 - D.legW * 0.75, -D.footH - D.L * 0.35, D.legW * 1.5, D.L * 0.3, D.legW * 0.5); paint(ctx, P.bottom, ow); }
  }
  const legs = [-1, 1].map((s) => ({ knee: [hipX + s * legX, hipY + D.L * 0.5], foot: [s * legX * 1.05, -D.footH] }));
  drawLowerGarment(ctx, P, D, [hipX, hipY], legs, ow, false);
  // dhad
  const shY = D.shoulderY + breathe, sw = D.sw;
  const topCol = P.outfit === "saree" ? P.extra : P.top;
  const botY = P.outfit === "saree" ? hipY - D.L * 0.13 : hipY + D.L * 0.05;
  // haath (pehle peeche wala hissa)
  const talking = st.mode === "talk" || st.talking;
  const ls = longSleeve(P.outfit);
  const mode = st.mode || "stand";
  const armPts = (s) => {
    const sx = hipX + s * sw * 0.46, sy = shY + sw * 0.12;
    let el = [sx + s * sw * 0.1, sy + D.ua];
    let hd = [el[0] + s * sw * 0.02, el[1] + D.fa];
    // --- naye poses ---
    if (mode === "wave" && s === 1) {
      el = [sx + sw * 0.30, sy - D.ua * 0.55];
      hd = [el[0] + sw * 0.12 + Math.sin(st.t * 6) * sw * 0.10, el[1] - D.fa * 0.95];
    } else if (mode === "point" && s === 1) {
      el = [sx + sw * 0.42, sy + D.ua * 0.30];
      hd = [el[0] + D.fa * 0.95, el[1] - D.fa * 0.10];
    } else if (mode === "pray") {
      el = [hipX + s * sw * 0.18, sy + D.ua * 0.85];
      hd = [hipX + s * sw * 0.05, el[1] + D.fa * 0.55];
    } else if (mode === "cry") {
      el = [sx + s * sw * 0.22, sy + D.ua * 0.55];
      hd = [hipX + s * sw * 0.30, sy - D.r * 0.35];
    } else if (mode === "fight") {
      el = [sx + s * sw * 0.55, sy + D.ua * 0.15];
      hd = [el[0] + s * sw * 0.30, el[1] - D.fa * 0.85];
    } else if (mode === "scream" || mode === "scared") {
      el = [sx + s * sw * 0.62, sy + D.ua * 0.35];
      hd = [el[0] + s * sw * 0.42, el[1] - D.fa * 0.55];
    } else if (mode === "hide") {
      el = [hipX + s * sw * 0.16, sy + D.ua * 0.90];
      hd = [hipX + s * sw * 0.10, el[1] + D.fa * 0.45];
    } else if (mode === "reach") {
      el = [sx + s * sw * 0.40, sy + D.ua * 0.20];
      hd = [el[0] + D.fa * 0.80, el[1] - D.fa * 0.45];
    } else if (talking && s === 1) {
      const g = Math.sin(t * 3.1) * 0.25;
      el = [sx + s * sw * 0.22, sy + D.ua * 0.9];
      hd = [el[0] + D.fa * Math.sin(0.9 + g) * 0.7, el[1] - D.fa * Math.cos(0.9 + g) * 0.6];
    }
    return { s: [sx, sy], el, hd };
  };
  const arms = [armPts(-1), armPts(1)];
  // gardan
  limb(ctx, [[hipX, shY - D.r * 0.1], [hipX, shY - D.r * 0.6]], D.r * 0.45, shade(P.skin, -0.08), ow);
  ctx.beginPath();
  ctx.moveTo(hipX - sw * 0.5, shY + sw * 0.18);
  ctx.quadraticCurveTo(hipX - sw * 0.5, shY - sw * 0.06, hipX - sw * 0.25, shY - sw * 0.08);
  ctx.lineTo(hipX + sw * 0.25, shY - sw * 0.08);
  ctx.quadraticCurveTo(hipX + sw * 0.5, shY - sw * 0.06, hipX + sw * 0.5, shY + sw * 0.18);
  ctx.lineTo(hipX + D.hw * 0.5, botY);
  ctx.lineTo(hipX - D.hw * 0.5, botY);
  ctx.closePath();
  paint(ctx, topCol, ow);
  // gale ka V
  ctx.beginPath(); ctx.moveTo(hipX - sw * 0.14, shY - sw * 0.07); ctx.lineTo(hipX, shY + sw * 0.2); ctx.lineTo(hipX + sw * 0.14, shY - sw * 0.07); ctx.closePath();
  paint(ctx, P.skin, ow * 0.7);
  if (P.outfit === "saree") {
    rrect(ctx, hipX - D.hw * 0.48, botY - 1, D.hw * 0.96, D.L * 0.12, 2); paint(ctx, P.skin, 0);
    ctx.beginPath(); ctx.moveTo(hipX + sw * 0.5, shY + sw * 0.05); ctx.lineTo(hipX + sw * 0.15, shY - sw * 0.05);
    ctx.lineTo(hipX - D.hw * 0.5, botY + D.L * 0.15); ctx.lineTo(hipX - D.hw * 0.1, botY + D.L * 0.15); ctx.closePath(); paint(ctx, P.bottom, ow);
  }
  if (P.outfit === "salwar") {
    ctx.beginPath(); ctx.moveTo(hipX - sw * 0.5, shY); ctx.quadraticCurveTo(hipX, shY + sw * 0.55, hipX + sw * 0.5, shY);
    ctx.lineTo(hipX + sw * 0.56, shY + sw * 0.5); ctx.quadraticCurveTo(hipX, shY + sw * 0.95, hipX - sw * 0.56, shY + sw * 0.5); ctx.closePath(); paint(ctx, P.extra, ow);
  }
  if (["shirt_pants", "tshirt_jeans", "kurti_jeans", "tshirt_shorts", "school_m"].includes(P.outfit)) {
    ctx.fillStyle = shade(P.bottom, -0.35); ctx.fillRect(hipX - D.hw * 0.5, hipY - D.L * 0.0, D.hw, D.L * 0.045);
  }
  if (P.outfit === "shirt_pants" || P.outfit === "school_m" || P.outfit === "school_f") {
    ctx.fillStyle = shade(topCol, -0.3);
    for (let i = 0; i < 3; i++) { ellipse(ctx, hipX, shY + sw * 0.35 + i * D.L * 0.12, ow * 0.9, ow * 0.9); ctx.fill(); }
  }
  for (const a of arms) {
    limb(ctx, [a.s, a.el], D.armW, ls ? topCol : P.skin, ow);
    limb(ctx, [a.el, a.hd], D.armW * 0.9, ls ? topCol : P.skin, ow);
    if (!ls) limb(ctx, [a.s, lerpP(a.s, a.el, 0.5)], D.armW * 1.3, topCol, ow);
    ellipse(ctx, a.hd[0], a.hd[1], D.hand, D.hand * 1.1); paint(ctx, P.skin, ow);
  }
  drawHeadFront(ctx, P, D, [hipX + sway * 0.5, D.headY + breathe * 0.5], ow, st, fem, talking);
}

function drawHeadFront(ctx, P, D, c, ow, st, fem, talking) {
  const r = D.r, [hx, hy] = c, hc = P.hair.color, style = P.hair.style;
  if (style === "long") { rrect(ctx, hx - r * 1.12, hy - r * 0.4, r * 2.24, r * 2.05, r * 0.6); paint(ctx, hc, ow); }
  if (style === "bun") { ellipse(ctx, hx, hy - r * 1.05, r * 0.42, r * 0.34); paint(ctx, hc, ow); }
  if (style === "pigtails") for (const s of [-1, 1]) { ellipse(ctx, hx + s * r * 1.15, hy + r * 0.2, r * 0.25, r * 0.5); paint(ctx, hc, ow); }
  for (const s of [-1, 1]) { ellipse(ctx, hx + s * r * 0.98, hy + r * 0.1, r * 0.17, r * 0.22); paint(ctx, shade(P.skin, -0.05), ow * 0.8); }
  ellipse(ctx, hx, hy, r, r * 1.04); paint(ctx, P.skin, ow);
  if (P.beard) { ctx.beginPath(); ctx.arc(hx, hy, r * 1.0, Math.PI * 0.05, Math.PI * 0.95); ctx.quadraticCurveTo(hx, hy + r * 0.55, hx + r, hy + r * 0.1); ctx.closePath(); paint(ctx, hc, ow * 0.8); }
  if (P.turban) {
    ctx.beginPath(); ctx.arc(hx, hy - r * 0.15, r * 1.15, Math.PI * 1.0, Math.PI * 2.0); ctx.quadraticCurveTo(hx, hy - r * 0.25, hx - r * 1.15, hy - r * 0.15); ctx.closePath(); paint(ctx, P.turban, ow);
  } else if (style === "bald_edge") {
    for (const s of [-1, 1]) { ellipse(ctx, hx + s * r * 0.88, hy - r * 0.15, r * 0.2, r * 0.38); paint(ctx, hc, ow * 0.8); }
  } else {
    ctx.beginPath();
    ctx.arc(hx, hy, r * 1.07, Math.PI * 0.92, Math.PI * 2.08);
    if (style === "spiky") { for (let i = 0; i < 5; i++) { const a = Math.PI * (1.9 - i * 0.2); ctx.lineTo(hx + Math.cos(a) * r * 0.75, hy + Math.sin(a) * r * 0.55 + r * 0.1); } }
    else if (style === "side") { ctx.quadraticCurveTo(hx + r * 0.6, hy - r * 0.2, hx - r * 0.2, hy - r * 0.5); ctx.quadraticCurveTo(hx - r * 0.75, hy - r * 0.35, hx - r * 0.95, hy + r * 0.1); }
    else { ctx.quadraticCurveTo(hx + r * 0.7, hy - r * 0.55, hx, hy - r * 0.48); ctx.quadraticCurveTo(hx - r * 0.7, hy - r * 0.55, hx - r * 1.0, hy + r * 0.15); }
    ctx.closePath(); paint(ctx, hc, ow);
    if (fem && style !== "short_f") { ctx.strokeStyle = shade(hc, 0.2); ctx.lineWidth = ow * 0.6; ctx.beginPath(); ctx.moveTo(hx, hy - r * 1.05); ctx.lineTo(hx, hy - r * 0.5); ctx.stroke(); }
  }
  const E = EXPR[P.expression] || EXPR.neutral;
  const blink = isBlink(st.t, P.blink);
  for (const s of [-1, 1]) {
    const ex = hx + s * r * 0.37, ey = hy + r * 0.02;
    if (blink) { ctx.strokeStyle = OUTLINE; ctx.lineWidth = ow; ctx.beginPath(); ctx.moveTo(ex - r * 0.14, ey); ctx.lineTo(ex + r * 0.14, ey); ctx.stroke(); }
    else {
      ellipse(ctx, ex, ey, r * 0.16, r * 0.21 * E.open); paint(ctx, "#fff", ow * 0.7);
      ellipse(ctx, ex, ey + r * 0.03, r * 0.1, r * 0.12 * Math.min(1.1, E.open)); ctx.fillStyle = "#1d1410"; ctx.fill();
      ellipse(ctx, ex + r * 0.03, ey - r * 0.02, r * 0.035, r * 0.035); ctx.fillStyle = "#fff"; ctx.fill();
    }
    ctx.strokeStyle = shade(hc, -0.2); ctx.lineWidth = Math.max(1, ow * 1.1); ctx.lineCap = "round";
    const by = ey - r * 0.32;
    ctx.beginPath(); ctx.moveTo(ex - s * r * 0.16, by + E.brow * r * 0.1); ctx.lineTo(ex + s * r * 0.16, by - E.brow * r * 0.1); ctx.stroke();
    if (P.glasses) { ctx.strokeStyle = "#222"; ctx.lineWidth = Math.max(1, ow * 0.7); ellipse(ctx, ex, ey, r * 0.23, r * 0.21); ctx.stroke(); }
    if (fem || P.age === "child") { ellipse(ctx, hx + s * r * 0.55, hy + r * 0.38, r * 0.14, r * 0.08); ctx.fillStyle = "rgba(230,110,110,0.35)"; ctx.fill(); }
  }
  if (P.glasses) { ctx.beginPath(); ctx.moveTo(hx - r * 0.14, hy); ctx.lineTo(hx + r * 0.14, hy); ctx.stroke(); }
  if (P.bindi) { ellipse(ctx, hx, hy - r * 0.3, r * 0.05, r * 0.05); ctx.fillStyle = "#c0262d"; ctx.fill(); }
  // naak
  ctx.strokeStyle = shade(P.skin, -0.35); ctx.lineWidth = Math.max(1, ow * 0.8);
  ctx.beginPath(); ctx.arc(hx, hy + r * 0.22, r * 0.08, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
  const my = hy + r * 0.52;
  ctx.strokeStyle = "#6b2a22"; ctx.lineWidth = Math.max(1, ow * 0.9);
  if (talking) { const m = mouthAmt(st.t); ellipse(ctx, hx, my, r * 0.14, r * (0.03 + 0.12 * m)); paint(ctx, "#5a1e1a", ow * 0.6); }
  else if (E.mouth === "smile") { ctx.beginPath(); ctx.arc(hx, my - r * 0.12, r * 0.2, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke(); }
  else if (E.mouth === "grin") { ctx.beginPath(); ctx.arc(hx, my - r * 0.1, r * 0.22, 0.1 * Math.PI, 0.9 * Math.PI); ctx.closePath(); paint(ctx, "#fff", ow * 0.8); }
  else if (E.mouth === "frown") { ctx.beginPath(); ctx.arc(hx, my + r * 0.12, r * 0.17, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke(); }
  else if (E.mouth === "o") { ellipse(ctx, hx, my, r * 0.09, r * 0.12); paint(ctx, "#5a1e1a", ow * 0.6); }
  else { ctx.beginPath(); ctx.moveTo(hx - r * 0.13, my); ctx.lineTo(hx + r * 0.13, my); ctx.stroke(); }
  if (P.mustache) { for (const s of [-1, 1]) { ellipse(ctx, hx + s * r * 0.13, hy + r * 0.38, r * 0.15, r * 0.06, s * 0.2); ctx.fillStyle = hc; ctx.fill(); } }
}

// ====================== baitha ======================
function drawSitting(ctx, P, B, H, ow, st, fem) {
  // bench/zameen par baitha — side view, ghutne mude
  const D = dims(B, H, fem);
  const seatY = -D.L * 0.55;
  const hip = [0, seatY];
  const knee = [D.l1 * 0.95, seatY + D.l1 * 0.05];
  const foot = [D.l1 * 1.05, -D.footH];
  const LC = legColors(P);
  limb(ctx, [hip, [knee[0], knee[1] + 2]], D.legW, shade(LC.thigh, -0.15), ow);
  limb(ctx, [[knee[0], knee[1] + 2], [foot[0] - 4, foot[1]]], D.legW * 0.9, shade(LC.shin, -0.15), ow);
  limb(ctx, [hip, knee], D.legW, LC.thigh, ow);
  limb(ctx, [knee, foot], D.legW * 0.9, LC.shin, ow);
  rrect(ctx, foot[0] - D.footLen * 0.3, -D.footH * 1.6, D.footLen, D.footH * 1.6, D.footH * 0.8); paint(ctx, P.shoes, ow);
  if (longSkirt(P.outfit) || kneeSkirt(P.outfit)) {
    ctx.beginPath(); ctx.moveTo(-D.tw * 0.5, seatY - D.L * 0.05); ctx.lineTo(knee[0] + D.legW, knee[1] - D.legW * 0.6);
    ctx.lineTo(knee[0] + D.legW * 0.8, longSkirt(P.outfit) ? -D.footH * 2 : knee[1] + D.L * 0.2); ctx.lineTo(knee[0] - D.legW, longSkirt(P.outfit) ? -D.footH * 2 : knee[1] + D.L * 0.2);
    ctx.lineTo(-D.tw * 0.5, seatY + D.legW * 0.6); ctx.closePath();
    paint(ctx, P.outfit === "salwar" || P.outfit === "kurta" ? P.top : P.bottom, ow);
  }
  const sh = [0, seatY + (D.shoulderY + D.L * 0.98 + D.footH)];
  drawTorsoSide(ctx, P, D, hip, sh, ow, B.lean);
  const headC = [D.tw * 0.05, seatY + (D.headY + D.L * 0.98 + D.footH)];
  drawHeadSide(ctx, P, D, headC, ow, st, fem);
  const el = [sh[0] + D.ua * 0.35, sh[1] + D.ua * 0.92];
  const hd = [el[0] + D.fa * 0.95, el[1] + D.fa * 0.1];
  limb(ctx, [sh, el], D.armW, longSleeve(P.outfit) ? P.top : P.skin, ow);
  limb(ctx, [el, hd], D.armW * 0.9, longSleeve(P.outfit) ? P.top : P.skin, ow);
  if (!longSleeve(P.outfit)) limb(ctx, [sh, lerpP(sh, el, 0.5)], D.armW * 1.25, P.outfit === "saree" ? P.extra : P.top, ow);
  ellipse(ctx, hd[0], hd[1], D.hand, D.hand); paint(ctx, P.skin, ow);
}

function isBlink(t = 0, seed = 0) {
  const period = 3.2 + (seed % 1.7);
  return ((t + seed) % period) < 0.13;
}
function mouthAmt(t = 0) {
  return clamp(0.5 + 0.5 * (0.7 * Math.sin(t * 13.2) + 0.3 * Math.sin(t * 22.4 + 1)), 0, 1);
}
