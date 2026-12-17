// PLUS2 — base people.js ki ALAG copy + side-view rig (smooth baithna/uthna/chalna/mudna). Base file nahi badli.
import { OUTLINE, paint, ellipse, rrect, limb, ik2, shade, clamp, smooth, softShadow } from "../../src/core/toon/util.js";

export const SKIN_TONES = ["#f6d2b4", "#eec09a", "#e2a982", "#cf9068", "#b0744e", "#8c5838", "#6a4128"];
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
export const HEIGHT_M = { adult: 1.66, teen: 1.55, child: 1.12, elder: 1.58 };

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
  const top = o.top || r.pick(CLOTH);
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
    name: o.name || "",
    heightM: o.heightM || HEIGHT_M[age] * (gender === "f" ? 0.95 : 1) * (0.94 + r() * 0.1),
    blink: r() * 10,
  };
  if (spec.outfit === "school_f") { spec.top = "#f4f4f0"; spec.bottom = "#22314f"; }
  if (spec.outfit === "school_m") { spec.top = "#f4f4f0"; }
  return spec;
}

export function walkSpeed(spec, running = false) {
  const b = BODY[spec.age] || BODY.adult;
  return b.spd * (running ? 2.6 : 1);   // m/s
}
// ek chaal-chakra me kitna aage (meter) — paanv fisalte nahi
export function cycleLength(spec, running = false) {
  return (running ? 2.0 : 1.15) * (spec.heightM / 1.66);
}

// ---------- draw ----------
// st: { mode: walk|run|stand|talk|sit, dir, phase, t }
export function drawPersonBase2(ctx, P, x, y, H, st) {
  const B = BODY[P.age] || BODY.adult;
  const fem = P.gender === "f";
  const ow = Math.max(1.0, H * 0.0062);   // patla outline — mota kaala cutout jaisa lagta tha
  // st.side === true -> profile view (jab kirdaar side me dekh raha ho)
  const side = st.side === true || st.mode === "walk" || st.mode === "run";
  ctx.save();
  ctx.translate(x, y);

  // ── SQUASH & STRETCH (Frank & Ollie #1: "most important element") ──
  // Volume PRESERVE: sy badhe to sx ghate (1/sqrt). Warna "rubber hose"
  // galat lagta hai — character ka mass badal jaata hai.
  // Research: "The one WITHOUT deformation looks stiff."
  const sq = typeof st.squash === "number" ? st.squash : 0;   // -1 squash, +1 stretch
  if (sq !== 0) {
    const sy = 1 + sq * 0.16;
    const sx = 1 / Math.sqrt(sy);        // area same rahe
    ctx.scale(sx, sy);
  }
  if (st.dir < 0) ctx.scale(-1, 1);
  softShadow(ctx, 0, 0, H * 0.13, H * 0.025, 0.25 * (st.shadow ?? 1));
  if (st.mode === "sit") drawSitting(ctx, P, B, H, ow, st, fem);
  else if (side) drawSide(ctx, P, B, H, ow, st, fem);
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

function drawTorsoSide(ctx, P, D, hip, sh, ow, lean, tlen) {
  const w = D.tw;
  const topCol = P.outfit === "saree" ? P.extra : P.top;
  ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(lean);
  const sy = tlen !== undefined ? -tlen : sh[1] - hip[1];
  const bottomY = P.outfit === "saree" ? -D.L * 0.15 : D.L * 0.04;
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, bottomY);
  ctx.lineTo(-w * 0.52, sy + w * 0.35);
  ctx.quadraticCurveTo(-w * 0.5, sy - w * 0.08, 0, sy - w * 0.1);
  ctx.quadraticCurveTo(w * 0.55, sy - w * 0.05, w * 0.55, sy + w * 0.4);
  ctx.quadraticCurveTo(w * (P.gender === "f" ? 0.62 : 0.52), sy * 0.55, w * 0.5, bottomY);
  ctx.closePath();
  paint(ctx, bodyGrad(ctx, topCol, -w * 0.55, sy, w * 0.55, bottomY), ow);
  if (P.outfit === "saree") { rrect(ctx, -w * 0.48, bottomY - 1, w * 0.96, D.L * 0.13, 2); paint(ctx, P.skin, 0); }
  if (P.outfit === "shirt_pants" || P.outfit === "school_m" || P.outfit === "school_f") {
    ctx.strokeStyle = shade(topCol, -0.3); ctx.lineWidth = Math.max(1, ow * 0.6);
    ctx.beginPath(); ctx.moveTo(w * 0.38, sy + w * 0.2); ctx.lineTo(w * 0.42, bottomY - 2); ctx.stroke();
  }
  if (["tshirt_jeans", "kurti_jeans", "shirt_pants", "tshirt_shorts", "school_m"].includes(P.outfit)) {
    ctx.fillStyle = shade(P.bottom, -0.35); ctx.fillRect(-w * 0.5, bottomY - D.L * 0.05, w, D.L * 0.04);
  }
  limb(ctx, [[w * 0.08, sy - w * 0.2], [w * 0.12, sy - D.r * 0.55]], D.r * 0.42, P.skin, 0);
  ctx.restore();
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
  ellipse(ctx, hx, hy, r, r * 1.02);
  paint(ctx, bodyGrad(ctx, P.skin, hx - r, hy - r * 0.6, hx + r, hy + r * 0.6, 0.30, -0.38), ow);
  ellipse(ctx, hx + r * 0.9, hy + r * 0.12, r * 0.15, r * 0.12); ctx.fillStyle = P.skin; ctx.fill();
  // naak ki parchhai — warna naak dikhti hi nahi
  ctx.beginPath();
  ctx.moveTo(hx + r * 0.78, hy + r * 0.20);
  ctx.quadraticCurveTo(hx + r * 0.95, hy + r * 0.28, hx + r * 1.02, hy + r * 0.20);
  ctx.strokeStyle = shade(P.skin, -0.30); ctx.lineWidth = Math.max(1, ow * 0.9);
  ctx.lineCap = "round"; ctx.stroke();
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
  // gaal ka shade — chehre ko volume deta hai (pehle bilkul flat tha)
  ctx.save();
  ctx.beginPath(); ctx.ellipse(hx - r * 0.35, hy + r * 0.30, r * 0.55, r * 0.62, 0, 0, 7);
  ctx.clip();
  ctx.fillStyle = shade(P.skin, -0.16);
  ctx.beginPath(); ctx.ellipse(hx - r * 0.95, hy + r * 0.1, r * 0.75, r * 1.1, 0, 0, 7); ctx.fill();
  ctx.restore();
  if (fem || P.age === "child") { ellipse(ctx, hx + r * 0.45, hy + r * 0.35, r * 0.13, r * 0.08); ctx.fillStyle = "rgba(230,110,110,0.35)"; ctx.fill(); }
  if (P.beard) { ctx.beginPath(); ctx.arc(hx + r * 0.1, hy + r * 0.1, r * 0.98, Math.PI * 0.05, Math.PI * 0.62); ctx.quadraticCurveTo(hx + r * 0.2, hy + r * 0.55, hx + r * 0.95, hy + r * 0.35); ctx.closePath(); paint(ctx, P.hair.color, ow * 0.8); }
  // mooch — munh se PEHLE, warna hoth chhup jaate hain
  if (P.mustache) { ellipse(ctx, hx + r * 0.78, hy + r * 0.30, r * 0.18, r * 0.055, -0.1); paint(ctx, P.hair.color, 0); }
  // munh
  const talking = st.mode === "talk" || st.talking;
  const mx = hx + r * 0.7, my = hy + r * 0.5;
  ctx.strokeStyle = "#6b2a22"; ctx.lineWidth = Math.max(1, ow * 0.9);
  if (st.viseme) {
    // VISEME + JAW + CO-ARTICULATION
    // Research (VisemeNet, Disney 2018): hoth ki shape aur JAAB (khulna) alag parameter hain,
    // aur viseme ek doosre me GHULTA hai (co-articulation) — katta nahi.
    const VW = { closed: [0.09, 0.006], teeth: [0.10, 0.050], round: [0.070, 0.080],
                 open: [0.100, 0.130], wide: [0.150, 0.050], small: [0.090, 0.040],
                 rest: [0.100, 0.020] };
    const a = VW[st.viseme] || VW.rest;
    const b = VW[st.visemePrev] || a;
    const k = Math.max(0, Math.min(1, st.visemeBlend ?? 1));   // 0 = pichhla, 1 = abhi
    let vw = b[0] + (a[0] - b[0]) * k;
    let vh = b[1] + (a[1] - b[1]) * k;
    // JAW — awaaz jitni tez, munh utna khula (loud vowel = zyada khula)
    const amp = Math.max(0, Math.min(1, st.amp ?? 0.55));
    vh *= 0.55 + 0.85 * amp;
    if (st.viseme === "closed" && amp < 0.15) {
      ctx.beginPath(); ctx.moveTo(mx - r * 0.10, my); ctx.lineTo(mx + r * 0.08, my);
      ctx.lineWidth = Math.max(1.5, ow * 1.2); ctx.strokeStyle = "#6b2a22"; ctx.stroke();
    } else {
      ellipse(ctx, mx, my, r * vw, r * Math.max(0.006, vh));
      paint(ctx, "#5a1e1a", ow * 0.6);
      // dant — jab hoth kaafi khule
      if (vh > 0.045 && st.viseme !== "closed") {
        ctx.fillStyle = "#f4f1ea";
        ctx.fillRect(mx - r * vw * 0.72, my - r * vh * 0.82, r * vw * 1.44, r * Math.min(0.03, vh * 0.30));
      }
    }
  }
  else if (talking) { const m = mouthAmt(st.t); ellipse(ctx, mx, my, r * 0.11, r * (0.03 + 0.1 * m)); paint(ctx, "#5a1e1a", ow * 0.6); }
  else if (E.mouth === "smile" || E.mouth === "grin") { ctx.beginPath(); ctx.arc(mx - r * 0.05, my - r * 0.1, r * 0.15, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke(); }
  else if (E.mouth === "frown") { ctx.beginPath(); ctx.arc(mx - r * 0.05, my + r * 0.1, r * 0.13, 1.25 * Math.PI, 1.75 * Math.PI); ctx.stroke(); }
  else if (E.mouth === "o") { ellipse(ctx, mx, my, r * 0.07, r * 0.1); paint(ctx, "#5a1e1a", ow * 0.6); }
  else { ctx.beginPath(); ctx.moveTo(mx - r * 0.12, my); ctx.lineTo(mx + r * 0.08, my - r * 0.01); ctx.stroke(); }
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
  const armPts = (s) => {
    const sx = hipX + s * sw * 0.46, sy = shY + sw * 0.12;
    let el = [sx + s * sw * 0.1, sy + D.ua];
    let hd = [el[0] + s * sw * 0.02, el[1] + D.fa];
    if (talking && s === 1) {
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
  paint(ctx, bodyGrad(ctx, topCol, hipX - D.hw * 0.5, topY, hipX + D.hw * 0.5, botY), ow);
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
  ellipse(ctx, hx, hy, r, r * 1.04);
  paint(ctx, bodyGrad(ctx, P.skin, hx - r, hy - r * 0.6, hx + r, hy + r * 0.6, 0.30, -0.38), ow);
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

// =====================================================================================
// PLUS2 RIG — side view, har pose ek hi dhanche se: isliye ek pose se doosre me SMOOTH badlav
// pose = { hip:[x,y], lean, feet:[{x,y,toe},{x,y,toe}] (0 = paas, 1 = door), arms:[{a,e},{a,e}], tilt, talk, eyes, sit }
// kon: a = baazu ka kon dhad ke "neeche" se (+ = aage), e = kohni ka mod (+ = aage/upar)
// =====================================================================================
const RL = (a, b, k) => a + (b - a) * k;
export function rigDims(P, H) { const B = BODY[P.age] || BODY.adult; const D = dims(B, H, P.gender === "f"); D.B = B; D.hip0 = -(D.footH + D.L * 0.975); return D; }

export function blendRig(A, Bp, k) {
  if (k <= 0) return A; if (k >= 1) return Bp;
  const f = (x, y) => [RL(x[0], y[0], k), RL(x[1], y[1], k)];
  return {
    ...Bp, hip: f(A.hip, Bp.hip), lean: RL(A.lean, Bp.lean, k), tilt: RL(A.tilt || 0, Bp.tilt || 0, k),
    feet: A.feet.map((q, i) => ({ x: RL(q.x, Bp.feet[i].x, k), y: RL(q.y, Bp.feet[i].y, k), toe: RL(q.toe || 0, Bp.feet[i].toe || 0, k) })),
    arms: A.arms.map((q, i) => ({ a: RL(q.a, Bp.arms[i].a, k), e: RL(q.e, Bp.arms[i].e, k) })),
    sit: k < 0.5 ? A.sit : Bp.sit, drape: RL(A.drape || 0, Bp.drape || 0, k),
  };
}

// ---- khada (side): saans, vazan idhar-udhar
export function standRig(P, H, t = 0) {
  const D = rigDims(P, H); const sw = Math.sin(t * 0.9 + P.blink) * 0.004 * H, br = Math.sin(t * 2.2 + P.blink) * 0.0035 * H;
  return { hip: [sw, D.hip0 + Math.abs(sw) * 0.3 - br * 0.3], lean: D.B.lean * 0.6, tilt: 0,
    feet: [{ x: H * 0.025, y: -D.footH, toe: 0 }, { x: -H * 0.03, y: -D.footH, toe: 0 }],
    arms: [{ a: 0.06 + Math.sin(t * 1.1) * 0.02, e: 0.12 }, { a: -0.02, e: 0.1 }], sit: false };
}

// ---- chalna/daudna: k = kadam ka anupaat (0 = ruka, 1 = poora kadam) — raftaar ke saath badhta

// ── SQUASH & STRETCH from animation phase (Frank & Ollie #1) ──────
// Walk me do footfall per cycle — isliye 2x frequency.
// Contact par SQUASH (body dabta hai), push-off par STRETCH (khinchta hai).
// Volume preserve hota hai drawRig me (1/sqrt).
export function squashAt(phase, mode = "walk", run = false) {
  const p = ((phase % 1) + 1) % 1;
  if (mode === "walk" || mode === "run") {
    const amp = run ? 0.62 : 0.40;
    // p=0 contact -> -amp (squash), p=0.25 -> +amp (stretch)
    return -amp * Math.cos(4 * Math.PI * p);
  }
  if (mode === "stand" || mode === "talk" || mode === "idle") {
    // saans — bahut halka, 0.08
    return 0.08 * Math.sin(2 * Math.PI * p);
  }
  return 0;
}

export function walkRig(P, H, phase, k = 1, run = false) {
  const D = rigDims(P, H);
  const p = ((phase % 1) + 1) % 1;
  const cyc = cycleLength(P, run) * (H / P.heightM);
  const sf = run ? 0.38 : 0.6, S = cyc * sf * (run ? 0.9 : 1) * k, lift = (run ? H * 0.12 : H * 0.05) * Math.min(1, k * 1.4);
  const feet = [0, 1].map((i) => {
    const q = (p + i * 0.5) % 1;
    if (q < sf) { const u = q / sf; return { x: S / 2 - S * u, y: -D.footH, toe: u > 0.75 ? -0.35 * (u - 0.75) / 0.25 * k : 0, stance: true }; }
    const u = (q - sf) / (1 - sf);
    return { x: -S / 2 + S * smooth(u), y: -D.footH - lift * Math.sin(Math.PI * u), toe: -0.3 * Math.sin(Math.PI * u) * k + (u > 0.8 ? 0.15 * k : 0) };
  });
  // kulhe ki unchai: ek chakkar me 2 baar upar-neeche, SMOOTH (cos) — sabse neeche jab edi zameen chhooti hai
  const hi = D.L * (run ? 0.93 : 0.975), lo = Math.min(hi, Math.sqrt(Math.max(1, (D.L * 0.995) ** 2 - (S / 2) ** 2)));
  let hipH = lo + (hi - lo) * (0.5 - 0.5 * Math.cos(4 * Math.PI * p));
  for (const f of feet) if (f.stance) hipH = Math.min(hipH, Math.sqrt(Math.max(1, (D.L * 0.998) ** 2 - f.x * f.x)));
  if (run) hipH += H * 0.025 * Math.max(0, Math.sin(p * Math.PI * 4)) * k;
  const A = (run ? 0.9 : 0.45) * k;
  const arm = (near) => { const a = (near ? -1 : 1) * A * Math.cos(2 * Math.PI * p); return { a, e: run ? 1.5 * Math.min(1, k * 1.5) : 0.14 + 0.45 * Math.max(0, a / Math.max(0.01, A)) * k }; };
  return { hip: [0, -D.footH - hipH], lean: D.B.lean + (run ? 0.16 : 0.02) * k, tilt: 0, feet, arms: [arm(true), arm(false)], sit: false, drape: p };
}

// ---- baitha: seat = seat ki unchai (meter), 0 = zameen
export function seatedRig(P, H, seatM, t = 0) {
  const D = rigDims(P, H); const ppm = H / P.heightM;
  const br = Math.sin(t * 2.0 + P.blink) * 0.003 * H;
  if (seatM <= 0.05) {   // zameen par: pair aage, ghutne thode upar, haath ghutno par
    return { hip: [-H * 0.04, -H * 0.075 - br * 0.3], lean: 0.12, tilt: 0.02,
      feet: [{ x: H * 0.3, y: -D.footH, toe: 0.3 }, { x: H * 0.26, y: -D.footH, toe: 0.3 }],
      arms: [{ a: 0.95, e: 0.25 }, { a: 0.85, e: 0.3 }], sit: "ground" };
  }
  const sy = -seatM * ppm - H * 0.035;
  return { hip: [-H * 0.06, sy - br * 0.3], lean: -0.04, tilt: 0,
    feet: [{ x: H * 0.12, y: -D.footH, toe: 0 }, { x: H * 0.09, y: -D.footH, toe: 0 }],
    arms: [{ a: 0.85, e: 0.55 }, { a: 0.8, e: 0.6 }], sit: "chair" };
}
export function lyingRig(P, H, t = 0) {
  const D = rigDims(P, H); const br = Math.sin(t * 1.6 + P.blink) * 0.004 * H;
  return { hip: [-H * 0.02, -H * 0.1], lean: -Math.PI / 2 + 0.03, tilt: -0.1,
    feet: [{ x: H * 0.42, y: -D.footH - br * 0.2, toe: -0.9 }, { x: H * 0.4, y: -D.footH, toe: -0.9 }],
    arms: [{ a: 0.05, e: 0.1 }, { a: 0.0, e: 0.1 }], sit: "lie", breath: br };
}

// ---- keyframe se badlav (ease in-out): keys = [[samay, pose], ...]
const EIO = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const flatR = (R) => [R.hip[0], R.hip[1], R.lean, R.tilt || 0, R.drape || 0, ...R.feet.flatMap((f) => [f.x, f.y, f.toe || 0]), ...R.arms.flatMap((a) => [a.a, a.e])];
function unflatR(v, like) {
  let i = 5; const feet = like.feet.map(() => ({ x: v[i++], y: v[i++], toe: v[i++] })), arms = like.arms.map(() => ({ a: v[i++], e: v[i++] }));
  return { ...like, hip: [v[0], v[1]], lean: v[2], tilt: v[3], drape: v[4], feet, arms };
}
// keyframes: monotone cubic (Fritsch–Carlson). Beech ke keys par gati nahi rukti (robot jaisa ruk-ruk nahi),
// sirf pehle aur aakhri key par shunya — aur overshoot nahi hota.
export function keyed(keys, u) {
  const n = keys.length;
  if (u <= keys[0][0]) return keys[0][1];
  if (u >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1; while (u > keys[i][0]) i++;
  const T = keys.map((k) => k[0]), V = keys.map((k) => flatR(k[1]));
  const h = T[i] - T[i - 1], s = (u - T[i - 1]) / h;
  const out = V[i].map((_, c) => {
    const d = (j) => (V[j][c] - V[j - 1][c]) / (T[j] - T[j - 1]);
    const tan = (j) => {
      if (j === 0 || j === n - 1) return 0;
      const a = d(j), b = d(j + 1); if (a * b <= 0) return 0;
      const w1 = 2 * (T[j + 1] - T[j]) + (T[j] - T[j - 1]), w2 = (T[j + 1] - T[j]) + 2 * (T[j] - T[j - 1]);
      return (w1 + w2) / (w1 / a + w2 / b);
    };
    const y0 = V[i - 1][c], y1 = V[i][c], m0 = tan(i - 1) * h, m1 = tan(i) * h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * y0 + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * y1 + (s3 - s2) * m1;
  });
  const like = s < 0.5 ? keys[i - 1][1] : keys[i][1];
  return unflatR(out, { ...like, sit: like.sit });
}
const mod = (R, o) => ({ ...R, ...o, hip: o.hip || R.hip, feet: o.feet || R.feet, arms: o.arms || R.arms });

// baithna (khade se kursi par) — 1.3 sec: jhukna -> kulha peeche-neeche -> tikna -> halka jhatka
export function sitDownRig(P, H, seatM, u, t) {
  const st = standRig(P, H, t), se = seatedRig(P, H, seatM, t), D = rigDims(P, H);
  if (seatM <= 0.05) return groundDownRig(P, H, u, t);
  const k1 = mod(st, { hip: [-H * 0.05, st.hip[1] + H * 0.07], lean: 0.5, arms: [{ a: 0.55, e: 0.25 }, { a: 0.5, e: 0.3 }], feet: se.feet });
  const k2 = mod(se, { hip: [se.hip[0], se.hip[1] - H * 0.02], lean: 0.32, arms: [{ a: 0.7, e: 0.4 }, { a: 0.65, e: 0.45 }] });
  const settle = mod(se, { hip: [se.hip[0], se.hip[1] + H * 0.006], lean: -0.07 });
  return keyed([[0, st], [0.4, k1], [0.9, k2], [1.12, settle], [1.3, se]], u);
}
// uthna (kursi se) — research ke 4 charan: (1) dhad aage (flexion-momentum) (2) kulha seat chhodta (momentum transfer)
// (3) sharir seedha (extension) (4) santulan (stabilization)
export function standUpRig(P, H, seatM, u, t) {
  if (seatM <= 0.05) return groundUpRig(P, H, u, t);
  const st = standRig(P, H, t), se = seatedRig(P, H, seatM, t);
  const ph1 = mod(se, { lean: 0.62, arms: [{ a: 0.45, e: 0.2 }, { a: 0.4, e: 0.25 }] });
  const ph2 = mod(se, { hip: [se.hip[0] + H * 0.06, se.hip[1] - H * 0.03], lean: 0.58, arms: [{ a: 0.5, e: 0.15 }, { a: 0.45, e: 0.2 }] });
  const ph3 = mod(st, { hip: [st.hip[0], st.hip[1] + H * 0.015], lean: 0.12, feet: st.feet });
  const ph4 = mod(st, { lean: -0.015 });
  return keyed([[0, se], [0.38, ph1], [0.58, ph2], [1.0, ph3], [1.18, ph4], [1.35, st]], u);
}
function groundDownRig(P, H, u, t) {
  const st = standRig(P, H, t), gr = seatedRig(P, H, 0, t), D = rigDims(P, H);
  const crouch = mod(st, { hip: [-H * 0.02, -H * 0.3], lean: 0.55, feet: [{ x: H * 0.08, y: -D.footH, toe: 0 }, { x: H * 0.04, y: -D.footH, toe: 0 }], arms: [{ a: 0.6, e: 0.2 }, { a: -0.5, e: 0.0 }] });
  const touch = mod(gr, { hip: [-H * 0.08, -H * 0.08], lean: 0.3, feet: [{ x: H * 0.16, y: -D.footH, toe: 0.1 }, { x: H * 0.12, y: -D.footH, toe: 0.1 }], arms: [{ a: 0.7, e: 0.2 }, { a: -0.6, e: 0 }] });
  return keyed(groundDownKeys(P, H, t), u);
}
function groundDownKeys(P, H, t) {
  const st = standRig(P, H, t), gr = seatedRig(P, H, 0, t), D = rigDims(P, H);
  const crouch = mod(st, { hip: [-H * 0.02, -H * 0.3], lean: 0.55, feet: [{ x: H * 0.08, y: -D.footH, toe: 0 }, { x: H * 0.04, y: -D.footH, toe: 0 }], arms: [{ a: 0.6, e: 0.2 }, { a: -0.5, e: 0.0 }] });
  const touch = mod(gr, { hip: [-H * 0.08, -H * 0.08], lean: 0.3, feet: [{ x: H * 0.16, y: -D.footH, toe: 0.1 }, { x: H * 0.12, y: -D.footH, toe: 0.1 }], arms: [{ a: 0.7, e: 0.2 }, { a: -0.3, e: 0.1 }] });
  return [[0, st], [0.45, crouch], [0.85, touch], [1.25, gr]];
}
function groundUpRig(P, H, u, t) {
  const st = standRig(P, H, t), gr = seatedRig(P, H, 0, t), D = rigDims(P, H);
  const pull = mod(gr, { lean: 0.75, feet: [{ x: H * 0.12, y: -D.footH, toe: 0 }, { x: H * 0.08, y: -D.footH, toe: 0 }], arms: [{ a: 1.1, e: 0.2 }, { a: 0.9, e: 0.2 }] });
  const squat = mod(st, { hip: [H * 0.02, -H * 0.28], lean: 0.6, feet: pull.feet, arms: [{ a: 0.9, e: 0.2 }, { a: 0.8, e: 0.2 }] });
  const rise = mod(st, { hip: [st.hip[0], st.hip[1] + H * 0.02], lean: 0.15 });
  return keyed(groundUpKeys(P, H, t), u);
}
function groundUpKeys(P, H, t) {
  const st = standRig(P, H, t), gr = seatedRig(P, H, 0, t), D = rigDims(P, H);
  const pull = mod(gr, { lean: 0.75, feet: [{ x: H * 0.12, y: -D.footH, toe: 0 }, { x: H * 0.08, y: -D.footH, toe: 0 }], arms: [{ a: 1.1, e: 0.2 }, { a: 0.9, e: 0.2 }] });
  const squat = mod(st, { hip: [H * 0.02, -H * 0.28], lean: 0.6, feet: pull.feet, arms: [{ a: 0.9, e: 0.2 }, { a: 0.8, e: 0.2 }] });
  const rise = mod(st, { hip: [st.hip[0], st.hip[1] + H * 0.02], lean: 0.15 });
  return [[0, gr], [0.35, pull], [0.75, squat], [1.15, rise], [1.35, st]];
}
// letna: zameen par baithna -> haath ka sahara -> peeth zameen par (ek lagataar chaal, beech me rukna nahi)
export function lieDownRig(P, H, u, t) {
  const gr = seatedRig(P, H, 0, t), ly = lyingRig(P, H, t);
  const lean = mod(gr, { hip: [gr.hip[0] - H * 0.02, gr.hip[1]], lean: -0.55, arms: [{ a: -0.6, e: 0.2 }, { a: -0.7, e: 0.25 }] });
  return keyed([...groundDownKeys(P, H, t), [1.75, lean], [2.15, ly]], u);
}
// uthna (lete se): kohni ka sahara -> baithna -> pair kheenchna -> uthna
export function getUpLyingRig(P, H, u, t) {
  const gr = seatedRig(P, H, 0, t), ly = lyingRig(P, H, t);
  const elbow = mod(gr, { hip: [gr.hip[0] - H * 0.02, gr.hip[1]], lean: -0.6, arms: [{ a: -0.6, e: 0.2 }, { a: -0.7, e: 0.25 }] });
  return keyed([[0, ly], [0.45, elbow], ...groundUpKeys(P, H, t).map(([k, R]) => [k + 0.9, R])], u);
}
export const RIG_DUR = { sit_down: 1.3, stand_up: 1.35, lie_down: 2.15, get_up: 2.25, turn: 0.3 };

// ---- rig ko banao
// st: { t, dir, talk, eyes, scaleX (mudte waqt) }
// POSTURE — bhav se SHARIR badalta hai, sirf chehra nahi
// (knowledge/cs/video/body-language.md — Animation Mentor / Inside Out)
const POSTURE = {
  scared:  { lean: -0.10, crouch: 0.012, tilt: 0.05, armOut: 0.55, shoulder: 0.030 },
  surprise:{ lean: -0.06, crouch: 0.006, tilt: 0.02, armOut: 0.40, shoulder: 0.025 },
  sad:     { lean:  0.13, crouch: 0.030, tilt: -0.08, armOut: -0.15, shoulder: -0.020 },
  angry:   { lean:  0.02, crouch: 0.008, tilt: 0.00, armOut: -0.30, shoulder: 0.018 },
  happy:   { lean: -0.035, crouch: -0.006, tilt: 0.03, armOut: 0.22, shoulder: 0.014 },
  neutral: { lean: 0, crouch: 0, tilt: 0, armOut: 0, shoulder: 0 },
};

// GRADIENT — flat fill ki jagah roshni se andhere tak (yahi 3D ka asli farak hai)
function bodyGrad(ctx, col, x0, y0, x1, y1, light = 0.34, dark = -0.42) {
  // BOUNCE LIGHT (The Owl House): zameen roshni wapas upar bhejti hai.
  // Isliye NEECHE roshan, UPAR gehra — mere pehle ulta tha.
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, shade(col, dark));      // upar — gehra
  g.addColorStop(0.45, col);
  g.addColorStop(1, shade(col, light));     // neeche — roshan (farsh se bounce)
  return g;
}

export function drawRig(ctx, P, x, y, H, R, st = {}) {
  // ── SQUASH & STRETCH — volume preserve (Frank & Ollie #1) ──────
  // Research: "The one WITHOUT deformation looks stiff."
  const _sq = typeof st.squash === "number" ? st.squash
            : squashAt(st.phase ?? 0, st.mode || "stand", st.mode === "run");
  if (Math.abs(_sq) > 0.001) {
    const _sy = 1 + _sq * 0.16;
    const _sx = 1 / Math.sqrt(_sy);        // area same — mass nahi badalta
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(_sx, _sy);
    ctx.translate(-x, -y);
    drawRigBody(ctx, P, x, y, H, R, st);
    ctx.restore();
    return;
  }
  drawRigBody(ctx, P, x, y, H, R, st);
}

function drawRigBody(ctx, P, x, y, H, R, st) {
  // bhav ka posture lagao (chehra pehle se lag raha hai)
  const po = POSTURE[st.expression || "neutral"];
  if (po && (po.lean || po.crouch || po.armOut)) {
    R = { ...R,
      lean: (R.lean || 0) + po.lean,
      tilt: (R.tilt || 0) + po.tilt,
      hip: [R.hip[0], R.hip[1] + po.crouch * H],
      arms: R.arms.map((a) => ({ ...a, a: a.a + po.armOut * (a.a >= 0 ? 1 : -1) })),
    };
  }
  const B = BODY[P.age] || BODY.adult, fem = P.gender === "f", D = rigDims(P, H);
  const ow = Math.max(1.0, H * 0.0062);   // patla outline — mota kaala cutout jaisa lagta tha
  ctx.save(); ctx.translate(x, y);
  if (st.dir < 0) ctx.scale(-1, 1);
  if (st.scaleX !== undefined) ctx.scale(Math.max(0.05, st.scaleX), 1);
  const lying = Math.abs(R.lean) > 1;
  softShadow(ctx, lying ? -H * 0.35 : R.hip[0] * 0.5, 0, lying ? H * 0.5 : H * 0.13, H * 0.025, 0.25);
  const hip = R.hip, lean = R.lean;
  const tl = -(D.shoulderY - D.hip0) - H * 0.005;          // dhad ki lambai (px)
  const up = (dist, side = 0) => [hip[0] + Math.sin(lean) * dist + Math.cos(lean) * side, hip[1] - Math.cos(lean) * dist + Math.sin(lean) * side];
  const shoulder = up(tl);
  const headC = up(tl + (D.shoulderY - D.headY), H * 0.01);
  if (headC[1] > -D.r * 1.02) headC[1] = -D.r * 1.02;   // sir zameen me na ghuse
  // taangein (IK, ghutna aage)
  const legs = R.feet.map((f) => {
    const s = ik2(hip[0], hip[1], f.x, f.y, D.l1, D.l2, 1);
    return { knee: s.knee, foot: s.foot, f };
  });
  const LC = legColors(P);
  const drawLeg = (lg, dark) => {
    const th = dark ? shade(LC.thigh, -0.18) : LC.thigh, sh = dark ? shade(LC.shin, -0.18) : LC.shin;
    limb(ctx, [hip, lg.knee], D.legW, th, ow);
    limb(ctx, [lg.knee, lg.foot], D.legW * 0.9, sh, ow);
    ctx.save(); ctx.translate(lg.foot[0], lg.foot[1]); ctx.rotate(lg.f.toe || 0);
    rrect(ctx, -D.footLen * 0.3, -D.footH * 0.6, D.footLen, D.footH * 1.6, D.footH * 0.8);
    paint(ctx, dark ? shade(P.shoes, -0.2) : P.shoes, ow);
    ctx.restore();
  };
  // baazu: kon dhad ke hisaab se (A = a - lean, gravity jaisa latakna jab a = 0)
  const ls = longSleeve(P.outfit);
  const armPts = (arm) => {
    const A1 = arm.a - lean * (lying ? 1 : 0.35), A2 = A1 + arm.e;
    const el = [shoulder[0] + Math.sin(A1) * D.ua, shoulder[1] + Math.cos(A1) * D.ua];
    return { el, hd: [el[0] + Math.sin(A2) * D.fa, el[1] + Math.cos(A2) * D.fa] };
  };
  const drawArm = (arm, dark) => {
    const { el, hd } = armPts(arm);
    const sleeve = dark ? shade(P.outfit === "saree" ? P.extra : P.top, -0.18) : (P.outfit === "saree" ? P.extra : P.top);
    const sk = dark ? shade(P.skin, -0.12) : P.skin;
    // KANDHA ka jod — warna arm torso se alag chalta dikhta hai
    ellipse(ctx, shoulder[0] + (el[0] - shoulder[0]) * 0.10,
            shoulder[1] + (el[1] - shoulder[1]) * 0.10,
            D.armW * 0.62, D.armW * 0.62);
    paint(ctx, ls ? sleeve : sk, ow * 0.7);
    const armCol = ls ? sleeve : sk;
    limb(ctx, [shoulder, el], D.armW, bodyGrad(ctx, armCol, shoulder[0] - D.armW, shoulder[1], shoulder[0] + D.armW, el[1]), ow);
    limb(ctx, [el, hd], D.armW * 0.9, ls ? sleeve : sk, ow);
    if (!ls) limb(ctx, [shoulder, lerpP(shoulder, el, 0.55)], D.armW * 1.25, sleeve, ow);
    ellipse(ctx, hd[0], hd[1], D.hand, D.hand); paint(ctx, sk, ow);
  };
  drawArm(R.arms[1], true);
  drawLeg(legs[1], true);
  drawLeg(legs[0], false);
  if (lying) {
    const o = P.outfit;
    if (longSkirt(o) || kneeSkirt(o) || o === "dhoti") {
      const end = longSkirt(o) ? lerpP(legs[0].foot, legs[1].foot, 0.5) : lerpP(legs[0].knee, legs[1].knee, 0.5);
      limb(ctx, [[hip[0] - H * 0.03, hip[1]], end], D.legW * (longSkirt(o) ? 2.4 : 2.1), o === "salwar" || o === "kurta" ? P.top : P.bottom, ow);
    }
  } else drawLowerGarment(ctx, P, D, hip, legs, ow, true);
  drawTorsoSide(ctx, P, D, hip, shoulder, ow, lean, tl);
  // GALA — sar aur dhad ke beech (pehle seedha baitha tha, putla lagta tha)
  if (!lying) {
    const nw = D.r * 0.52;
    ctx.beginPath();
    ctx.moveTo(headC[0] - nw * 0.5, headC[1] + D.r * 0.55);
    ctx.lineTo(headC[0] + nw * 0.5, headC[1] + D.r * 0.55);
    ctx.lineTo(shoulder[0] + nw * 0.55, shoulder[1] + H * 0.012);
    ctx.lineTo(shoulder[0] - nw * 0.55, shoulder[1] + H * 0.012);
    ctx.closePath(); paint(ctx, shade(P.skin, -0.14), ow * 0.8);
  }
  // sir: dhad ke saath ghoome
  ctx.save(); ctx.translate(headC[0], headC[1]); ctx.rotate((lying ? lean : lean * 0.4) + (R.tilt || 0)); ctx.translate(-headC[0], -headC[1]);
  const tt = st.eyes ? 0.05 - (P.blink || 0) : (st.t || 0);
  drawHeadSide(ctx, P, D, headC, ow, { t: tt, mode: st.talk ? "talk" : "stand", talking: st.talk }, fem);
  ctx.restore();
  drawArm(R.arms[0], false);
  if ((P.outfit === "saree" || P.outfit === "salwar") && !lying) drawDrapeSide(ctx, P, D, shoulder, hip, ow, R.drape || 0, true);
  // 2D LIGHTING (knowledge/cs/video/2d-lighting.md se)
  // 1. TONE — roshni se DOOR wala hissa gehra (body shadow)
  // 2. RIM  — sirf roshni wale KINAARE par, halka (poore silhouette par = cardboard cutout)
  // 3. REFLECTED — shadow me background ka rang 20%
  {
    const lit = (st.rim || 0) >= 0 ? 1 : -1;      // roshni kis taraf se
    // TONE — shadow side par ek patla gehra hissa
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = st.toneColor || "rgba(8,10,22,1)";
    ctx.beginPath();
    ctx.moveTo(shoulder[0] - lit * D.sw * 0.10, shoulder[1] + H * 0.005);
    ctx.lineTo(shoulder[0] - lit * D.sw * 0.46, shoulder[1] + H * 0.02);
    ctx.lineTo(hip[0] - lit * D.sw * 0.36, hip[1]);
    ctx.lineTo(hip[0] - lit * D.sw * 0.06, hip[1]);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    // REFLECTED LIGHT — shadow me background ka rang
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = st.reflectColor || "rgba(90,120,190,1)";
    ctx.beginPath();
    ctx.ellipse(shoulder[0] - lit * D.sw * 0.30, shoulder[1] + H * 0.05,
                D.sw * 0.16, H * 0.10, 0, 0, 7);
    ctx.fill();
    ctx.restore();

    // RIM — sirf roshni wale kinaare par
    if (st.rim !== 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = st.rimColor || "rgba(255,200,130,0.55)";
      ctx.lineWidth = Math.max(1.4, H * 0.009);
      ctx.lineCap = "round";
      // sar ka sirf lit side (aadha arc)
      ctx.beginPath();
      ctx.arc(headC[0], headC[1], D.r * 0.97, -Math.PI / 2 * lit, Math.PI / 2 * lit, lit < 0);
      ctx.stroke();
      // kandhe se kamar tak, sirf ek taraf
      ctx.beginPath();
      ctx.moveTo(shoulder[0] + lit * D.sw * 0.40, shoulder[1] + H * 0.01);
      ctx.lineTo(hip[0] + lit * D.sw * 0.26, hip[1] - H * 0.02);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
  return { headC, shoulder, hip };
}
