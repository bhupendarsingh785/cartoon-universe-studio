// PLUS — behtar jaanwar: asli sharir-banawat (seena + kulha + pet), parivaar ke hisaab se chehra,
// 3 chaal (walk 4-beat / trot diagonal / gallop), poonchh me lehar (wave physics), saans, kaan hilana,
// kaam: stand, walk, trot, run, graze (charna), sit, lie, sleep, roar/bark, display (mor).
import { paint, ellipse, rrect, poly, limb, ik2, shade, smooth, softShadow, clamp, OUTLINE } from "../../src/core/toon/util.js";
import { drawAnimal as baseDrawAnimal } from "../../src/core/toon/animals.js";
import { hash01 } from "./physics2d.js";

const D = (deg) => (deg * Math.PI) / 180;
// len,h meter; legF: taang/unchai; NL gardan (m); nA gardan kon; hr sir (m); hA sir jhukav
export const SPECIES = {
  dog:      { fam: "canine", len: 0.8, h: 0.55, legF: 0.56, NL: 0.2, nA: 50, hr: 0.13, hA: 5, col: "#b07a4a", belly: "#ecd2ad", ears: "floppy", tail: "wag", foot: "paw", spd: [1.1, 2.4, 6], legW: 0.1 },
  wolf:     { fam: "canine", len: 1.1, h: 0.75, legF: 0.58, NL: 0.28, nA: 40, hr: 0.15, hA: 5, col: "#7d7f88", belly: "#d6d7dc", ears: "pointy", tail: "bushy", foot: "paw", spd: [1.3, 3, 9], legW: 0.09 },
  fox:      { fam: "canine", len: 0.7, h: 0.4, legF: 0.55, NL: 0.18, nA: 40, hr: 0.11, hA: 5, col: "#e0702c", belly: "#fff4e6", ears: "big", tail: "bushy", foot: "paw", sock: "#3a2a20", spd: [1, 2.5, 8], legW: 0.08, tip: "#fff" },
  cat:      { fam: "feline", len: 0.45, h: 0.27, legF: 0.5, NL: 0.1, nA: 40, hr: 0.085, hA: 0, col: "#e39a4a", belly: "#f6dcb8", stripes: "#b8692a", tail: "up", foot: "paw", spd: [0.8, 1.8, 7], legW: 0.09 },
  tiger:    { fam: "feline", len: 1.9, h: 0.95, legF: 0.52, NL: 0.25, nA: 25, hr: 0.2, hA: 5, col: "#e8862c", belly: "#fbeedc", stripes: "#2b1d16", tail: "long", foot: "paw", spd: [1.1, 3, 14], legW: 0.12 },
  lion:     { fam: "feline", len: 1.9, h: 1.0, legF: 0.52, NL: 0.25, nA: 25, hr: 0.2, hA: 5, col: "#d6a35a", belly: "#ecd2a2", mane: "#9c5a22", tail: "tuft", foot: "paw", spd: [1.1, 3, 13], legW: 0.12 },
  cow:      { fam: "bovine", len: 1.9, h: 1.35, legF: 0.5, NL: 0.35, nA: 12, hr: 0.24, hA: 40, col: "#f3efe6", belly: "#f8f5ee", patches: "#4a3a32", muzzle: "#f2b8a8", horns: "cow", hump: 0.12, tail: "tuft", foot: "hoof", spd: [0.9, 2, 5], legW: 0.1 },
  buffalo:  { fam: "bovine", len: 2.0, h: 1.3, legF: 0.48, NL: 0.3, nA: 5, hr: 0.26, hA: 25, col: "#34343c", belly: "#40404a", muzzle: "#55555e", horns: "buffalo", tail: "tuft", foot: "hoof", spd: [0.8, 1.8, 4], legW: 0.11 },
  goat:     { fam: "caprine", len: 0.95, h: 0.7, legF: 0.55, NL: 0.35, nA: 45, hr: 0.13, hA: 35, col: "#e9e2d4", belly: "#f6f1e6", horns: "goat", beard: true, ears: "floppy", tail: "short", foot: "hoof", spd: [1, 2.2, 5], legW: 0.08 },
  horse:    { fam: "equine", len: 2.0, h: 1.6, legF: 0.58, NL: 0.8, nA: 55, hr: 0.2, hA: 60, col: "#8a5a34", belly: "#a06c42", mane: "#2f1d10", tail: "horse", foot: "hoof", sock: "#f4efe4", spd: [1.6, 3.8, 12], legW: 0.08 },
  zebra:    { fam: "equine", len: 2.0, h: 1.35, legF: 0.58, NL: 0.7, nA: 50, hr: 0.19, hA: 55, col: "#f4f4f0", belly: "#f4f4f0", stripes: "#1c1c1c", mane: "#1c1c1c", tail: "tuft", foot: "hoof", spd: [1.5, 3.5, 12], legW: 0.08 },
  deer:     { fam: "deer", len: 1.3, h: 0.95, legF: 0.62, NL: 0.55, nA: 60, hr: 0.12, hA: 45, col: "#c0834a", belly: "#f1dcc0", dots: "#f6ead6", antler: true, tail: "short", foot: "hoof", spd: [1.3, 3.5, 13], legW: 0.06 },
  camel:    { fam: "camel", len: 2.4, h: 1.9, legF: 0.6, NL: 1.0, nA: 20, hr: 0.16, hA: 20, col: "#c89b62", belly: "#d8b27e", hump: 0.55, tail: "tuft", foot: "pad", spd: [1.2, 2.8, 9], legW: 0.08 },
  giraffe:  { fam: "giraffe", len: 2.2, h: 2.1, legF: 0.62, NL: 2.0, nA: 72, hr: 0.16, hA: 55, col: "#f0c878", belly: "#f6dca0", patches: "#a8602a", mane: "#8a4a20", tail: "tuft", foot: "hoof", spd: [1.2, 3, 10], legW: 0.07 },
  elephant: { fam: "elephant", len: 3.0, h: 2.7, legF: 0.5, NL: 0, nA: 0, hr: 0.55, hA: 0, col: "#8d8f98", belly: "#9a9ca6", tail: "thin", foot: "pillar", spd: [1.1, 2.2, 5], legW: 0.17 },
  rhino:    { fam: "rhino", len: 3.2, h: 1.7, legF: 0.45, NL: 0.15, nA: 5, hr: 0.36, hA: 30, col: "#8e8a86", belly: "#9c9894", tail: "thin", foot: "pillar", spd: [1, 2.5, 11], legW: 0.17 },
  bear:     { fam: "bear", len: 1.6, h: 1.0, legF: 0.46, NL: 0.12, nA: 10, hr: 0.2, hA: 10, col: "#4a3226", belly: "#5e4234", muzzle: "#9a7a5e", tail: "short", foot: "bigpaw", spd: [0.9, 2, 8], legW: 0.16 },
  pig:      { fam: "pig", len: 1.0, h: 0.6, legF: 0.38, NL: 0.05, nA: 0, hr: 0.17, hA: 10, col: "#f0a8a8", belly: "#f7c4c4", tail: "pig", foot: "hoof", spd: [0.8, 1.8, 4], legW: 0.1 },
  rabbit:   { fam: "rabbit", len: 0.38, h: 0.22, legF: 0.38, NL: 0.05, nA: 30, hr: 0.085, hA: 0, col: "#f1ede6", belly: "#ffffff", tail: "puff", foot: "paw", hop: true, spd: [0.8, 2, 6], legW: 0.11 },
  squirrel: { fam: "rabbit", len: 0.22, h: 0.11, legF: 0.4, NL: 0.03, nA: 30, hr: 0.05, hA: 0, col: "#9a6a3a", belly: "#efd9b8", tail: "squirrel", foot: "paw", hop: true, small: true, spd: [0.8, 2, 5], legW: 0.1 },
  monkey:   { fam: "monkey", len: 0.55, h: 0.45, legF: 0.62, NL: 0.08, nA: 40, hr: 0.11, hA: 0, col: "#8b6a4a", belly: "#d9bb94", face: "#ebc8a2", tail: "monkey", foot: "paw", spd: [1, 2.5, 5], legW: 0.09 },
};
export const PLUS_ONLY = ["zebra", "giraffe", "rhino", "squirrel", "crocodile", "tortoise", "peacock"];
export function isPlusAnimal(t) { return !!SPECIES[t] || t === "crocodile" || t === "tortoise" || t === "peacock"; }

// st: { dir, mode, dist (px chal chuka), t, wind, seed }
export function drawAnimalPlus(ctx, a, x, y, ppm, st) {
  if (a.type === "crocodile") return croc(ctx, a, x, y, ppm, st);
  if (a.type === "tortoise") return tortoise(ctx, a, x, y, ppm, st);
  if (a.type === "peacock") return peacock(ctx, a, x, y, ppm, st);
  const T = SPECIES[a.type];
  if (!T) return baseDrawAnimal(ctx, a, x, y, ppm, st);   // murgi, batakh, saanp, panchhi — base wale
  const t = st.t || 0, mode = st.mode || "stand", seed = a.seed || 1;
  const col = a.color || T.col;
  const Lx = T.len * ppm, Hh = T.h * ppm;
  const legL = Hh * T.legF, Bd = (Hh - legL) * 1.12;
  const ow = Math.max(1.1, Math.min(3, Hh * 0.012 + 0.7));
  const legW = Math.max(3, T.legW * Hh + Lx * 0.02);
  const cy0 = -(legL + Bd * 0.5);

  // ---- chaal chunna (raftaar se)
  const moving = mode === "walk" || mode === "trot" || mode === "run";
  const G = mode === "run" ? { o: { LH: 0, RH: 0.12, LF: 0.45, RF: 0.57 }, sf: 0.32, S: 0.75, lift: 0.22 }
          : mode === "trot" ? { o: { LH: 0, RF: 0, RH: 0.5, LF: 0.5 }, sf: 0.45, S: 0.5, lift: 0.15 }
          : { o: { LH: 0, LF: 0.25, RH: 0.5, RF: 0.75 }, sf: 0.66, S: 0.36, lift: 0.1 };
  const S = Lx * G.S, cyc = S / G.sf;
  const p = moving ? (((st.dist || 0) / cyc) % 1 + 1) % 1 : 0;

  // ---- mudra (pose)
  let drop = 0, pitch = 0, nA = D(T.nA), hA = D(T.hA), mouth = 0, eyes = false, legsMode = moving ? "gait" : "stand";
  const breathe = Math.sin(t * (moving ? 5 : 1.8) + seed) * Bd * 0.012;
  if (mode === "run") { pitch = 0.07 * Math.sin(p * Math.PI * 2); drop = -Math.max(0, Math.sin(p * Math.PI * 2 - 0.6)) * Hh * 0.08; nA -= D(15); hA -= D(15); if (T.fam === "canine") mouth = 0.35; }
  else if (moving) { drop = -Math.abs(Math.sin(p * Math.PI * 2)) * Hh * 0.012; nA += Math.sin(p * Math.PI * 4) * 0.05; }
  if (T.hop && moving) { const hp = Math.max(0, Math.sin(p * Math.PI * 2)); drop = -hp * Hh * 0.7; pitch = Math.cos(p * Math.PI * 2) * 0.25; legsMode = "hop"; }
  if (mode === "graze") { nA = D(T.fam === "giraffe" ? -25 : T.fam === "equine" || T.fam === "deer" ? -55 : -40); hA = D(80); mouth = Math.max(0, Math.sin(t * 6)) * 0.3; }
  // khur wale / bhaari jaanwar kutte ki tarah nahi baithte — wo let jaate hain
  const canSit = ["canine", "feline", "bear", "monkey", "rabbit"].includes(T.fam);
  if (mode === "sit" && canSit) { legsMode = "sit"; pitch = 0.5; }
  if (mode === "sit" && !canSit) { legsMode = "lie"; drop = legL * 0.88; }
  if (mode === "lie" || mode === "sleep") { legsMode = "lie"; drop = legL * 0.88; if (mode === "sleep") { nA = D(-5); hA = D(10); eyes = true; } }
  if (mode === "roar" || mode === "bark") { const k = Math.max(0, Math.sin(t * (mode === "bark" ? 8 : 2.5))); mouth = 0.2 + 0.8 * k; nA += 0.15 * k; hA -= 0.3 * k; }
  // palak + kaan
  if (!eyes) eyes = ((t + seed * 0.7) % 4.1) < 0.12;
  const earTw = ((t + seed) % 3.3) < 0.25 ? Math.sin(((t + seed) % 3.3) * 25) * 0.25 : 0;

  ctx.save(); ctx.translate(x, y); if (st.dir < 0) ctx.scale(-1, 1);
  const shW = legsMode === "lie" ? Lx * 0.62 : Lx * 0.5;
  softShadow(ctx, 0, 0, shW, Hh * 0.05, moving && drop < -Hh * 0.05 ? 0.15 : 0.25);

  // sharir ka frame: pitch kulhe ke paas ghoomta (baithne me), warna beech se
  const pivot = legsMode === "sit" ? [-Lx * 0.3, cy0 + Bd * 0.3] : [0, cy0];
  const lift = legsMode === "sit" ? (legL * 0.95 - Bd * 0.0) : 0;
  const B = (px, py) => {
    const dx = px - pivot[0], dy = py - pivot[1], c = Math.cos(-pitch), s = Math.sin(-pitch);
    return [pivot[0] + dx * c - dy * s, pivot[1] + dx * s + dy * c + drop + lift];
  };
  const shoulder = B(Lx * 0.3, cy0 + Bd * 0.05), hip = B(-Lx * 0.3, cy0);

  // ---- taang
  const footH = T.foot === "pillar" ? Hh * 0.04 : Hh * 0.035;
  const legPos = (name) => {
    if (!moving || legsMode === "hop") return { x: 0, y: 0 };
    const q = (p + G.o[name]) % 1;
    if (q < G.sf) return { x: S / 2 - S * (q / G.sf), y: 0 };
    const u = (q - G.sf) / (1 - G.sf);
    return { x: -S / 2 + S * smooth(u), y: -Hh * G.lift * Math.sin(Math.PI * u) };
  };
  const foot = (fx, fy, c, front) => {
    if (T.foot === "hoof") { poly(ctx, [[fx - legW * 0.5, fy - footH * 1.2], [fx + legW * 0.55, fy - footH * 1.2], [fx + legW * 0.7, fy], [fx - legW * 0.5, fy]]); paint(ctx, "#3a2a20", ow); }
    else if (T.foot === "pillar") { rrect(ctx, fx - legW * 0.62, fy - footH * 1.5, legW * 1.24, footH * 1.5, footH * 0.5); paint(ctx, c, ow); ctx.fillStyle = "#e9e2d0"; for (let i = 0; i < 3; i++) { ellipse(ctx, fx - legW * 0.35 + i * legW * 0.35, fy - footH * 0.4, legW * 0.12, footH * 0.35); ctx.fill(); } }
    else if (T.foot === "pad") { ellipse(ctx, fx + legW * 0.15, fy - footH * 0.6, legW * 0.85, footH * 0.75); paint(ctx, shade(c, -0.15), ow); }
    else { ellipse(ctx, fx + legW * 0.25, fy - footH * 0.7, legW * (T.foot === "bigpaw" ? 0.95 : 0.75), footH * 0.85); paint(ctx, T.sock || c, ow); }
  };
  const drawLeg = (name, dark) => {
    const front = name[1] === "F";
    const at = front ? shoulder : hip;
    const c = dark ? shade(col, -0.22) : col;
    const sideOff = (name[0] === "L" ? -1 : 1) * Lx * 0.02;
    if (legsMode === "sit" && !front) {   // pichhle pair mude hue
      ellipse(ctx, at[0] + Lx * 0.04, at[1] + Bd * 0.05, Lx * 0.17, Bd * 0.42, -0.5); paint(ctx, c, ow);
      foot(at[0] + Lx * 0.14 + sideOff, 0, c, false); return;
    }
    if (legsMode === "lie") {
      if (front) { const k = [at[0] + Lx * 0.08, -footH * 1.2]; limb(ctx, [at, k, [k[0] + Lx * 0.2, -footH]], legW * 0.95, c, ow); foot(k[0] + Lx * 0.2 + sideOff, 0, c, true); }
      else { ellipse(ctx, at[0] + Lx * 0.05, at[1] + Bd * 0.15, Lx * 0.18, Bd * 0.36, -0.2); paint(ctx, c, ow); foot(at[0] + Lx * 0.18, 0, c, false); }
      return;
    }
    let fx, fy;
    if (legsMode === "hop") { const k = Math.sin(p * Math.PI * 2); fx = at[0] + (front ? 1 : -1) * Lx * 0.12 * k; fy = Math.min(0, drop * 0.2); }
    else if (legsMode === "sit" && front) { fx = at[0] + Lx * 0.04; fy = 0; }
    else { const o = legPos(name); fx = at[0] + o.x + sideOff; fy = o.y; }
    const reach = (cy0 + Bd * 0.05) * -1;
    const l1 = reach * 0.52, l2 = reach * 0.5;
    const s = ik2(at[0], at[1], fx, fy - footH, l1, l2, front ? 1 : -1);
    limb(ctx, [at, s.knee], legW * 1.05, c, ow);
    limb(ctx, [s.knee, s.foot], legW * 0.82, T.sock && !dark ? T.sock : c, ow);
    if (T.sock && !dark && T.fam === "canine") limb(ctx, [s.knee, s.foot], legW * 0.82, T.sock, ow);
    foot(s.foot[0], s.foot[1] + footH, c, front);
  };
  drawLeg("LH", true); drawLeg("LF", true);

  // ---- poonchh (lehar physics: har tukda thoda der se hilta)
  drawTail(ctx, T, col, B(-Lx * 0.48, cy0 - Bd * 0.25), Lx, Bd, ow, t, moving, mode, st.wind || 0, seed);

  // ---- sharir: seena + kulha + pet (bezier)
  const P = (px, py) => B(px, py);
  const top = cy0 - Bd * 0.5 - breathe;
  const humpH = (T.hump || 0) * Bd;
  ctx.beginPath();
  let q = P(-Lx * 0.52, cy0 - Bd * 0.05); ctx.moveTo(q[0], q[1]);
  let c1 = P(-Lx * 0.5, top), c2 = P(-Lx * 0.2, top); ctx.quadraticCurveTo(c1[0], c1[1], c2[0], c2[1]);
  if (T.hump && T.fam === "camel") { const h1 = P(-Lx * 0.02, top - humpH * 1.6), h2 = P(Lx * 0.18, top); ctx.quadraticCurveTo(h1[0], h1[1], h2[0], h2[1]); }
  else { const w1 = P(Lx * 0.15, top - humpH * 0.8), w2 = P(Lx * 0.3, top - humpH); ctx.quadraticCurveTo(w1[0], w1[1], w2[0], w2[1]); }
  c1 = P(Lx * 0.52, top + Bd * 0.05); c2 = P(Lx * 0.52, cy0 + Bd * 0.15); ctx.quadraticCurveTo(c1[0], c1[1], c2[0], c2[1]);
  c1 = P(Lx * 0.5, cy0 + Bd * 0.5); c2 = P(Lx * 0.25, cy0 + Bd * 0.48); ctx.quadraticCurveTo(c1[0], c1[1], c2[0], c2[1]);
  c1 = P(0, cy0 + Bd * 0.62 + breathe); c2 = P(-Lx * 0.3, cy0 + Bd * 0.44); ctx.quadraticCurveTo(c1[0], c1[1], c2[0], c2[1]);
  c1 = P(-Lx * 0.53, cy0 + Bd * 0.4); ctx.quadraticCurveTo(c1[0], c1[1], q[0], q[1]);
  ctx.closePath(); paint(ctx, col, ow);
  ctx.save(); ctx.clip();
  // pet ka halka rang + dhabbe/dhaariyan (sharir ke andar hi)
  const bc = P(Lx * 0.02, cy0 + Bd * 0.45); ellipse(ctx, bc[0], bc[1], Lx * 0.42, Bd * 0.25, -pitch); ctx.fillStyle = T.belly; ctx.fill();
  if (T.stripes) { ctx.strokeStyle = T.stripes; ctx.lineCap = "round"; ctx.lineWidth = Math.max(2, Lx * (a.type === "zebra" ? 0.035 : 0.025)); for (let i = -5; i <= 4; i++) { const a0 = P(i * Lx * 0.1, top - 5), a1 = P(i * Lx * 0.1 + Lx * 0.05, cy0), a2 = P(i * Lx * 0.1 - Lx * 0.01, cy0 + Bd * (a.type === "zebra" ? 0.55 : 0.2)); ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.quadraticCurveTo(a1[0], a1[1], a2[0], a2[1]); ctx.stroke(); } }
  if (T.patches) { ctx.fillStyle = T.patches; for (let i = 0; i < (a.type === "giraffe" ? 14 : 5); i++) { const pc = P((hash01(i * 3.1 + seed) - 0.5) * Lx * 0.95, cy0 + (hash01(i * 7.3 + seed) - 0.5) * Bd * 0.9); ctx.beginPath(); const R = a.type === "giraffe" ? Lx * 0.06 : Lx * (0.07 + hash01(i) * 0.06); for (let k = 0; k < 6; k++) { const an = (k / 6) * Math.PI * 2; const rr = R * (0.75 + hash01(i * 11 + k) * 0.4); ctx.lineTo(pc[0] + Math.cos(an) * rr * 1.2, pc[1] + Math.sin(an) * rr); } ctx.closePath(); ctx.fill(); } }
  if (T.dots) { ctx.fillStyle = T.dots; for (let i = 0; i < 12; i++) { const pc = P((hash01(i * 2.7) - 0.5) * Lx * 0.7, cy0 - Bd * 0.25 + hash01(i * 5.1) * Bd * 0.3); ellipse(ctx, pc[0], pc[1], Lx * 0.018, Lx * 0.014); ctx.fill(); } }
  if (a.type === "rhino" || a.type === "elephant") { ctx.strokeStyle = shade(col, -0.2); ctx.lineWidth = ow * 0.8; for (const fx of [0.12, -0.18]) { const a0 = P(Lx * fx, top + 2), a1 = P(Lx * fx - Lx * 0.03, cy0 + Bd * 0.45); ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.quadraticCurveTo(a0[0] - Lx * 0.03, (a0[1] + a1[1]) / 2, a1[0], a1[1]); ctx.stroke(); } }
  ctx.restore();

  // paas wali jaangh/kandha ki maanspeshi (taang sharir se judi dikhe)
  const haunch = P(-Lx * 0.3, cy0 + Bd * 0.05), shld = P(Lx * 0.3, cy0 + Bd * 0.05);
  drawLeg("RH", false); drawLeg("RF", false);
  if (legsMode !== "lie") {
    ellipse(ctx, haunch[0], haunch[1], Lx * 0.15, Bd * 0.38, -pitch); ctx.fillStyle = shade(col, -0.04); ctx.fill();
    ctx.strokeStyle = shade(col, -0.25); ctx.lineWidth = ow * 0.8; ctx.beginPath(); ctx.ellipse(haunch[0], haunch[1], Lx * 0.15, Bd * 0.38, -pitch, -Math.PI * 0.55, Math.PI * 0.35); ctx.stroke();
    ellipse(ctx, shld[0], shld[1], Lx * 0.12, Bd * 0.34, -pitch); ctx.fillStyle = col; ctx.fill();
    if (T.stripes && a.type !== "zebra") { ctx.save(); ellipse(ctx, haunch[0], haunch[1], Lx * 0.17, Bd * 0.42, -pitch); ctx.clip(); ctx.strokeStyle = T.stripes; ctx.lineWidth = Lx * 0.02; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(haunch[0] - Lx * 0.12, haunch[1] - Bd * 0.2 + i * Bd * 0.2); ctx.lineTo(haunch[0] + Lx * 0.05, haunch[1] - Bd * 0.1 + i * Bd * 0.2); ctx.stroke(); } ctx.restore(); }
  }

  // ---- gardan + sir
  const N0 = P(Lx * 0.4, cy0 - Bd * 0.2);
  const ang = nA - pitch;
  const NLp = T.NL * ppm;
  let N1;
  if (T.fam === "camel") { // S-shape gardan
    const mid = [N0[0] + NLp * 0.55, N0[1] + NLp * 0.25];
    N1 = [mid[0] + Math.cos(ang + D(50)) * NLp * 0.5, mid[1] - Math.sin(ang + D(50)) * NLp * 0.6];
    limb(ctx, [N0, mid, N1], Bd * 0.32, col, ow);
  } else if (NLp > 2) {
    N1 = [N0[0] + Math.cos(ang) * NLp, N0[1] - Math.sin(ang) * NLp];
    const w0 = Bd * (T.fam === "giraffe" ? 0.4 : 0.62), w1 = T.hr * ppm * (T.fam === "giraffe" ? 0.6 : 1.0);
    const nx = -Math.sin(ang), ny = -Math.cos(ang);   // lambvat
    poly(ctx, [[N0[0] + nx * w0 * 0.5, N0[1] + ny * w0 * 0.5], [N1[0] + nx * w1 * 0.5, N1[1] + ny * w1 * 0.5], [N1[0] - nx * w1 * 0.5, N1[1] - ny * w1 * 0.5], [N0[0] - nx * w0 * 0.5 + Lx * 0.05, N0[1] - ny * w0 * 0.5 + Bd * 0.15]]);
    paint(ctx, col, ow);
    if (T.patches && a.type === "giraffe") { ctx.fillStyle = T.patches; for (let i = 1; i < 6; i++) { const k = i / 6; ellipse(ctx, N0[0] + (N1[0] - N0[0]) * k, N0[1] + (N1[1] - N0[1]) * k, w0 * 0.22, w0 * 0.18, -ang); ctx.fill(); } }
    if (T.stripes && a.type === "zebra") { ctx.strokeStyle = T.stripes; ctx.lineWidth = Lx * 0.03; for (let i = 1; i < 5; i++) { const k = i / 5; const cx2 = N0[0] + (N1[0] - N0[0]) * k, cy2 = N0[1] + (N1[1] - N0[1]) * k; ctx.beginPath(); ctx.moveTo(cx2 + nx * w0 * 0.4, cy2 + ny * w0 * 0.4); ctx.lineTo(cx2 - nx * w0 * 0.3, cy2 - ny * w0 * 0.3); ctx.stroke(); } }
    if (T.mane) { // ayaal: gardan ke upar, chaal se lehrati
      ctx.beginPath(); ctx.moveTo(N0[0] + nx * w0 * 0.5, N0[1] + ny * w0 * 0.5);
      const n = 7; for (let i = 0; i <= n; i++) { const k = i / n; const bx = N0[0] + (N1[0] - N0[0]) * k + nx * (w0 + (w1 - w0) * k) * 0.5, by = N0[1] + (N1[1] - N0[1]) * k + ny * (w0 + (w1 - w0) * k) * 0.5; const fl = Math.sin(t * 6 - k * 4) * (moving ? 3 : 1); ctx.lineTo(bx + nx * Bd * (a.type === "giraffe" ? 0.06 : 0.16) - Math.cos(ang) * 4 + fl, by + ny * Bd * (a.type === "giraffe" ? 0.06 : 0.16)); ctx.lineTo(bx, by); }
      ctx.closePath(); paint(ctx, T.mane, ow * 0.8);
    }
  } else N1 = [Lx * 0.5, cy0 - Bd * 0.25 + (T.fam === "elephant" ? -Bd * 0.15 : 0)];
  if (legsMode === "sit") { N1 = [N1[0], N1[1]]; }

  const hr = T.hr * ppm;
  const hc = T.fam === "elephant" ? [N1[0] + hr * 0.15, N1[1] + hr * 0.2] : [N1[0] + Math.cos(ang) * hr * 0.35, N1[1] - Math.sin(ang) * hr * 0.35];
  ctx.save(); ctx.translate(hc[0], hc[1]); ctx.rotate(hA - pitch);
  HEADS[T.fam](ctx, a, T, col, hr, ow, { mouth, eyes, t, earTw, mode, moving });
  ctx.restore();

  if (mode === "sleep") zzz(ctx, hc[0] + hr * 0.5, hc[1] - hr * 1.2, hr, t);
  if ((mode === "roar" || mode === "bark") && mouth > 0.5) { ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 2; for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc(hc[0] + hr * 1.6, hc[1] + hr * 0.3, hr * 0.4 * i, -0.6, 0.6); ctx.stroke(); } }
  ctx.restore();
}

function zzz(ctx, x, y, s, t) {
  for (let k = 0; k < 3; k++) { const a = (t * 0.5 + k / 3) % 1; ctx.save(); ctx.globalAlpha = Math.sin(Math.PI * a); ctx.font = `bold ${Math.round(s * (0.5 + a * 0.5))}px sans-serif`; ctx.fillStyle = "#eef3ff"; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2; ctx.strokeText("Z", x + a * s * 1.2, y - a * s * 2); ctx.fillText("Z", x + a * s * 1.2, y - a * s * 2); ctx.restore(); }
}

// ---------- poonchh: travelling wave (aadhar se nok tak der se) + hawa + daudne me peeche lehrana
function drawTail(ctx, T, col, base, Lx, Bd, ow, t, moving, mode, wind, seed) {
  const kind = T.tail; const tw = Math.max(2.5, Bd * 0.1);
  const n = 8, len = { wag: 0.35, bushy: 0.42, up: 0.6, long: 0.55, tuft: 0.5, horse: 0.45, short: 0.1, thin: 0.25, pig: 0.08, puff: 0.06, monkey: 0.9, squirrel: 0.8 }[kind] * Lx * (kind === "squirrel" ? 1.4 : 1);
  if (kind === "puff") { ellipse(ctx, base[0] - 2, base[1], Bd * 0.22, Bd * 0.22); paint(ctx, "#fff", ow); return; }
  if (kind === "pig") { ctx.strokeStyle = OUTLINE; ctx.lineWidth = tw * 0.35; ctx.beginPath(); ctx.arc(base[0] - tw, base[1], tw * 0.7, 0, Math.PI * 1.7); ctx.stroke(); return; }
  let restA = { wag: -2.2, up: -1.9, bushy: 2.6, long: 2.5, tuft: 1.75, horse: 1.85, short: -2.3, thin: 1.7, monkey: -2.4, squirrel: -2.0 }[kind];
  if (moving) restA += (mode === "run" ? 0.6 : 0.15) * Math.sign(restA) * (Math.abs(restA) > Math.PI / 2 ? -1 : 1) * 0;
  if (mode === "run" && (kind === "long" || kind === "bushy" || kind === "horse" || kind === "tuft")) restA = 2.9;
  const freq = kind === "wag" ? (mode === "run" ? 6 : 9) : kind === "tuft" || kind === "horse" ? 1.6 : 2.2;
  const amp = kind === "wag" ? 0.35 : moving ? 0.18 : 0.1;
  const pts = [base]; let a = restA, px = base[0], py = base[1];
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    a += (Math.sin(t * freq * Math.PI * 2 / 3 - k * 2.5 + seed) * amp * k) / n * 3 + (wind * 0.012) * k;
    if (kind === "monkey" || kind === "squirrel") a += 0.35 * k;
    if (kind === "tuft" || kind === "thin") a += (Math.PI / 2 - a) * 0.15 * k;   // gravity se latakna
    px += -Math.cos(a) * len / n * -1 * -1; py += -Math.sin(a) * len / n * -1;
    px = pts[i - 1][0] + Math.cos(a) * len / n * -1 * -1; py = pts[i - 1][1] + Math.sin(a) * len / n;
    pts.push([px, py]);
  }
  // a = kon (screen): restA ~ pi = peeche horizontal
  const P2 = pts.map(([x, y], i) => i === 0 ? [x, y] : [x, y]);
  if (kind === "bushy" || kind === "squirrel") { const m = P2[Math.floor(n * 0.6)], e = P2[n]; ellipse(ctx, (m[0] + base[0]) / 2 + (e[0] - base[0]) * 0.2, (m[1] + base[1]) / 2 + (e[1] - base[1]) * 0.2, len * 0.42, Bd * (kind === "squirrel" ? 0.45 : 0.22), Math.atan2(e[1] - base[1], e[0] - base[0])); paint(ctx, col, ow); if (T.tip) { ellipse(ctx, e[0], e[1], Bd * 0.15, Bd * 0.12); paint(ctx, T.tip, ow * 0.7); } return; }
  if (kind === "horse") { ctx.beginPath(); ctx.moveTo(base[0], base[1] - tw); for (let i = 1; i <= n; i++) ctx.lineTo(P2[i][0] - 2, P2[i][1] - tw * 0.4 * (1 - i / n)); ctx.lineTo(P2[n][0] + 6, P2[n][1] + 4); for (let i = n; i >= 1; i--) ctx.lineTo(P2[i][0] + tw * 0.8 * (i / n) + 3, P2[i][1] + tw * 0.3); ctx.closePath(); paint(ctx, T.mane || shade(col, -0.4), ow); return; }
  limb(ctx, P2, kind === "thin" || kind === "tuft" ? tw * 0.45 : tw * 0.8, col, ow);
  if (kind === "tuft") { const e = P2[n]; ellipse(ctx, e[0], e[1] + tw * 0.5, tw * 0.7, tw * 1.2, 0.2); paint(ctx, T.mane && T.fam === "feline" ? T.mane : shade(col, -0.45), ow); }
  if (T.stripes && kind === "long") { ctx.fillStyle = T.stripes; for (let i = 3; i < n; i += 2) { ellipse(ctx, P2[i][0], P2[i][1], tw * 0.5, tw * 0.42); ctx.fill(); } }
}

// ---------- chehre (local: 0,0 = sir ka beech, +x = aage, hr = naap)
const eye = (ctx, x, y, r, ow, closed, lid = 0) => {
  if (closed) { ctx.strokeStyle = OUTLINE; ctx.lineWidth = ow; ctx.beginPath(); ctx.arc(x, y - r * 0.2, r, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); return; }
  ellipse(ctx, x, y, r, r * 1.1); paint(ctx, "#fff", ow * 0.7);
  ellipse(ctx, x + r * 0.3, y + r * 0.1, r * 0.62, r * 0.7); ctx.fillStyle = "#1a120e"; ctx.fill();
  ellipse(ctx, x + r * 0.45, y - r * 0.2, r * 0.22, r * 0.22); ctx.fillStyle = "#fff"; ctx.fill();
  if (lid) { ctx.save(); ellipse(ctx, x, y, r, r * 1.1); ctx.clip(); ctx.fillStyle = lid; ctx.fillRect(x - r, y - r * 1.2, r * 2, r * 0.7); ctx.restore(); ellipse(ctx, x, y, r, r * 1.1); ctx.strokeStyle = OUTLINE; ctx.lineWidth = ow * 0.7; ctx.stroke(); }
};
const nostril = (ctx, x, y, r) => { ellipse(ctx, x, y, r, r * 0.7); ctx.fillStyle = "#2a1d18"; ctx.fill(); };

const HEADS = {
  canine(ctx, a, T, col, r, ow, s) {
    const fox = a.type === "fox", wolf = a.type === "wolf";
    if (T.ears === "floppy") { ellipse(ctx, -r * 0.35, r * 0.2, r * 0.3, r * 0.68, 0.35 + s.earTw); paint(ctx, shade(col, -0.25), ow); }
    // jabda (khulta) + thoothni
    ctx.save(); ctx.translate(r * 0.35, r * 0.38); ctx.rotate(s.mouth * 0.45);
    rrect(ctx, 0, -r * 0.12, r * 1.05, r * 0.3, r * 0.14); paint(ctx, fox ? "#fff4e6" : shade(col, 0.1), ow);
    if (s.mouth > 0.2) { rrect(ctx, r * 0.15, -r * 0.08, r * 0.55, r * 0.18, r * 0.08); paint(ctx, "#e86a7a", ow * 0.7); }
    ctx.restore();
    ellipse(ctx, 0, 0, r, r * 0.92); paint(ctx, col, ow);
    ctx.beginPath(); ctx.moveTo(r * 0.3, -r * 0.45); ctx.quadraticCurveTo(r * 1.1, -r * 0.4, r * 1.55, r * 0.05); ctx.quadraticCurveTo(r * 1.6, r * 0.38, r * 1.2, r * 0.42); ctx.lineTo(r * 0.3, r * 0.5); ctx.closePath(); paint(ctx, fox || wolf ? T.belly : col, ow);
    ellipse(ctx, r * 0.25, r * 0.0, r * 0.6, r * 0.6); ctx.fillStyle = col; ctx.fill();
    if (fox) { ctx.beginPath(); ctx.moveTo(r * 0.0, r * 0.2); ctx.quadraticCurveTo(r * 0.5, r * 0.75, r * 1.2, r * 0.4); ctx.lineTo(r * 0.4, r * 0.2); ctx.closePath(); ctx.fillStyle = "#fff"; ctx.fill(); }
    ellipse(ctx, r * 1.52, -r * 0.02, r * 0.16, r * 0.13); paint(ctx, "#2a1d18", ow * 0.6);
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = ow * 0.8; ctx.beginPath(); ctx.moveTo(r * 1.45, r * 0.12); ctx.quadraticCurveTo(r * 1.3, r * 0.36, r * 0.9, r * 0.35); ctx.stroke();
    if (s.moving && s.mode === "run" && !s.mouth) { /* jeebh */ }
    eye(ctx, r * 0.45, -r * 0.3, r * 0.17, ow, s.eyes);
    ctx.strokeStyle = shade(col, -0.45); ctx.lineWidth = ow; ctx.beginPath(); ctx.moveTo(r * 0.3, -r * 0.55); ctx.lineTo(r * 0.62, -r * 0.52); ctx.stroke();
    if (T.ears === "pointy" || T.ears === "big") { const k = T.ears === "big" ? 1.3 : 1; ctx.save(); ctx.rotate(s.earTw * 0.5); poly(ctx, [[-r * 0.55, -r * 0.4], [-r * 0.3, -r * 1.35 * k], [r * 0.12, -r * 0.6]]); paint(ctx, col, ow); poly(ctx, [[-r * 0.4, -r * 0.5], [-r * 0.28, -r * 1.1 * k], [-r * 0.02, -r * 0.62]]); ctx.fillStyle = fox ? "#3a2a20" : "#e9a0a0"; ctx.fill(); ctx.restore(); }
  },
  feline(ctx, a, T, col, r, ow, s) {
    if (T.mane) { // sher ki ayaal: nukeeli
      ctx.beginPath(); const n = 16; for (let i = 0; i <= n; i++) { const an = (i / n) * Math.PI * 2, rr = r * (i % 2 ? 1.45 : 1.8) + Math.sin(s.t * 3 + i) * r * 0.04; ctx.lineTo(-r * 0.2 + Math.cos(an) * rr, r * 0.1 + Math.sin(an) * rr); } ctx.closePath(); paint(ctx, T.mane, ow);
    }
    for (const k of [-1, 1]) { if (k < 0) continue; poly(ctx, [[-r * 0.6, -r * 0.45], [-r * 0.45, -r * 1.15], [-r * 0.05, -r * 0.8]]); paint(ctx, col, ow); poly(ctx, [[-r * 0.5, -r * 0.55], [-r * 0.42, -r * 0.98], [-r * 0.18, -r * 0.78]]); ctx.fillStyle = "#e9a0a0"; ctx.fill(); }
    if (a.type !== "cat") { ellipse(ctx, -r * 0.4, -r * 0.8, r * 0.28, r * 0.26); paint(ctx, col, ow); ellipse(ctx, -r * 0.4, -r * 0.78, r * 0.13, r * 0.12); ctx.fillStyle = "#2b1d16"; ctx.fill(); }
    // jabda
    ctx.save(); ctx.translate(r * 0.55, r * 0.45); ctx.rotate(s.mouth * 0.55);
    rrect(ctx, -r * 0.1, -r * 0.1, r * 0.55, r * 0.25, r * 0.12); paint(ctx, T.belly, ow);
    if (s.mouth > 0.2) { ctx.fillStyle = "#fff"; poly(ctx, [[r * 0.05, -r * 0.1], [r * 0.1, r * 0.05], [r * 0.15, -r * 0.1]]); ctx.fill(); }
    ctx.restore();
    if (s.mouth > 0.2) { ellipse(ctx, r * 0.65, r * 0.45, r * 0.3, r * 0.2 * s.mouth); paint(ctx, "#7a1e22", ow * 0.6); }
    ellipse(ctx, 0, 0, r, r * 0.95); paint(ctx, col, ow);
    for (const dy of [0]) { ellipse(ctx, r * 0.72, r * 0.3 + dy, r * 0.28, r * 0.22); paint(ctx, T.belly, ow * 0.6); }
    poly(ctx, [[r * 0.82, r * 0.08], [r * 1.02, r * 0.08], [r * 0.92, r * 0.2]]); paint(ctx, a.type === "cat" ? "#e98a9a" : "#3a2420", ow * 0.6);
    if (T.stripes) { ctx.strokeStyle = T.stripes; ctx.lineWidth = Math.max(1.5, r * 0.08); ctx.lineCap = "round"; for (const [x1, y1, x2, y2] of [[-r * 0.2, -r * 0.85, -r * 0.1, -r * 0.5], [r * 0.1, -r * 0.9, r * 0.12, -r * 0.6], [-r * 0.7, -r * 0.1, -r * 0.35, 0], [-r * 0.7, r * 0.2, -r * 0.35, r * 0.25]]) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); } }
    eye(ctx, r * 0.45, -r * 0.2, r * 0.18, ow, s.eyes);
    ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = Math.max(1, ow * 0.5);
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(r * 0.8, r * 0.3); ctx.lineTo(r * 1.5, r * (0.1 + i * 0.18)); ctx.stroke(); }
  },
  bovine(ctx, a, T, col, r, ow, s) {
    // kaan (bagal me), seeng, chauda maatha -> lambi naak -> gulaabi thoothan
    ctx.save(); ctx.rotate(s.earTw * 0.6); ellipse(ctx, -r * 0.75, -r * 0.2, r * 0.48, r * 0.18, -0.35); paint(ctx, shade(col, -0.06), ow); ellipse(ctx, -r * 0.8, -r * 0.18, r * 0.3, r * 0.08, -0.35); ctx.fillStyle = "#e9a8a0"; ctx.fill(); ctx.restore();
    if (T.horns === "cow") { limb(ctx, [[-r * 0.25, -r * 0.6], [-r * 0.35, -r * 1.05], [-r * 0.1, -r * 1.25]], r * 0.17, "#efe4c8", ow); }
    if (T.horns === "buffalo") { ctx.beginPath(); ctx.moveTo(-r * 0.1, -r * 0.55); ctx.quadraticCurveTo(-r * 1.2, -r * 1.25, -r * 1.35, -r * 0.35); ctx.quadraticCurveTo(-r * 1.15, -r * 0.9, -r * 0.35, -r * 0.35); ctx.closePath(); paint(ctx, "#5a5550", ow); }
    ctx.beginPath(); ctx.moveTo(-r * 0.65, -r * 0.55); ctx.quadraticCurveTo(r * 0.1, -r * 0.8, r * 0.5, -r * 0.5);
    ctx.lineTo(r * 1.15, -r * 0.25); ctx.quadraticCurveTo(r * 1.45, r * 0.1, r * 1.2, r * 0.5); ctx.lineTo(r * 0.3, r * 0.62); ctx.quadraticCurveTo(-r * 0.6, r * 0.6, -r * 0.75, r * 0.0); ctx.closePath(); paint(ctx, col, ow);
    if (T.patches && a.type === "cow") { ctx.save(); ctx.clip(); ctx.fillStyle = T.patches; ellipse(ctx, -r * 0.2, -r * 0.4, r * 0.45, r * 0.32, 0.3); ctx.fill(); ctx.restore(); }
    ellipse(ctx, r * 1.18, r * 0.2, r * 0.38, r * 0.4); paint(ctx, T.muzzle, ow);
    nostril(ctx, r * 1.28, r * 0.08, r * 0.07); nostril(ctx, r * 1.32, r * 0.3, r * 0.06);
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = ow * 0.8; ctx.beginPath(); ctx.moveTo(r * 0.95, r * 0.5 + s.mouth * r * 0.1); ctx.quadraticCurveTo(r * 1.15, r * 0.58, r * 1.35, r * 0.5); ctx.stroke();
    eye(ctx, r * 0.15, -r * 0.22, r * 0.16, ow, s.eyes, shade(col, -0.1));
    ctx.fillStyle = shade(col, -0.3); for (let i = 0; i < 3; i++) { ellipse(ctx, -r * 0.2 + i * r * 0.12, -r * 0.7, r * 0.08, r * 0.12, 0.3); ctx.fill(); }
  },
  caprine(ctx, a, T, col, r, ow, s) {
    limb(ctx, [[-r * 0.1, -r * 0.6], [-r * 0.5, -r * 1.3], [-r * 1.0, -r * 1.15]], r * 0.17, "#8a7a62", ow);
    ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.4); ctx.quadraticCurveTo(r * 0.1, -r * 0.85, r * 0.6, -r * 0.45); ctx.lineTo(r * 1.3, r * 0.05); ctx.quadraticCurveTo(r * 1.4, r * 0.45, r * 1.05, r * 0.5); ctx.lineTo(r * 0.1, r * 0.55); ctx.quadraticCurveTo(-r * 0.6, r * 0.45, -r * 0.6, -r * 0.4); ctx.closePath(); paint(ctx, col, ow);
    ctx.beginPath(); ctx.moveTo(r * 0.8, r * 0.48); ctx.lineTo(r * 0.75, r * 1.1); ctx.lineTo(r * 1.05, r * 0.5); ctx.closePath(); paint(ctx, shade(col, -0.12), ow * 0.8);
    nostril(ctx, r * 1.28, r * 0.12, r * 0.06);
    eye(ctx, r * 0.2, -r * 0.2, r * 0.17, ow, s.eyes, shade(col, -0.08));
    ctx.save(); ctx.rotate(s.earTw); ellipse(ctx, -r * 0.55, r * 0.05, r * 0.45, r * 0.16, 0.6); paint(ctx, shade(col, -0.08), ow); ctx.restore();
  },
  equine(ctx, a, T, col, r, ow, s) {
    // lamba chehra: gaal (bada gol) -> patli naak -> thoothan
    for (const dx of [0, 0.22]) { ctx.save(); ctx.rotate(s.earTw * (dx ? 1 : 0.5)); poly(ctx, [[-r * (0.45 - dx), -r * 0.45], [-r * (0.35 - dx), -r * 1.25], [-r * (0.05 - dx), -r * 0.55]]); paint(ctx, dx ? col : shade(col, -0.2), ow); ctx.restore(); }
    ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.5); ctx.quadraticCurveTo(r * 0.3, -r * 0.75, r * 1.0, -r * 0.4); ctx.quadraticCurveTo(r * 1.65, -r * 0.2, r * 1.75, r * 0.2); ctx.quadraticCurveTo(r * 1.7, r * 0.55, r * 1.3, r * 0.55); ctx.lineTo(r * 0.6, r * 0.45); ctx.quadraticCurveTo(-r * 0.2, r * 0.9, -r * 0.6, r * 0.3); ctx.closePath(); paint(ctx, col, ow);
    if (T.stripes) { ctx.save(); ctx.clip(); ctx.strokeStyle = T.stripes; ctx.lineWidth = r * 0.14; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-r * 0.4 + i * r * 0.3, -r * 0.8); ctx.lineTo(-r * 0.2 + i * r * 0.3, r * 0.8); ctx.stroke(); } ctx.restore(); }
    ellipse(ctx, r * 1.45, r * 0.2, r * 0.35, r * 0.33); paint(ctx, a.type === "zebra" ? "#2a2a2a" : shade(col, -0.25), ow);
    nostril(ctx, r * 1.6, r * 0.12, r * 0.07);
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = ow * 0.7; ctx.beginPath(); ctx.arc(-r * 0.05, r * 0.2, r * 0.45, 0.3, 1.9); ctx.stroke();
    if (T.mane) { ctx.beginPath(); ctx.moveTo(-r * 0.3, -r * 0.6); ctx.quadraticCurveTo(r * 0.25, -r * 0.75, r * 0.45, -r * 0.3); ctx.quadraticCurveTo(r * 0.15, -r * 0.45, -r * 0.1, -r * 0.35); ctx.closePath(); paint(ctx, T.mane, ow * 0.8); }
    if (a.type === "horse") { ctx.fillStyle = "#f4efe4"; poly(ctx, [[r * 0.55, -r * 0.45], [r * 0.75, -r * 0.48], [r * 1.5, -r * 0.05], [r * 1.3, r * 0.0]]); ctx.fill(); }
    eye(ctx, r * 0.25, -r * 0.2, r * 0.16, ow, s.eyes, shade(col, -0.1));
  },
  deer(ctx, a, T, col, r, ow, s) {
    if (T.antler) { const c = "#7a5a3a"; limb(ctx, [[-r * 0.1, -r * 0.7], [-r * 0.3, -r * 1.8], [-r * 0.9, -r * 2.5]], r * 0.11, c, ow * 0.8); limb(ctx, [[-r * 0.25, -r * 1.5], [r * 0.25, -r * 2.2]], r * 0.1, c, ow * 0.8); limb(ctx, [[-r * 0.55, -r * 2.1], [-r * 0.3, -r * 2.75]], r * 0.09, c, ow * 0.8); }
    for (const k of [0, 1]) { ctx.save(); ctx.rotate(s.earTw * (k ? 1 : 0.5)); ellipse(ctx, -r * (0.6 - k * 0.2), -r * 0.6, r * 0.5, r * 0.2, -0.6 - k * 0.3); paint(ctx, k ? col : shade(col, -0.15), ow); ctx.restore(); }
    ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.4); ctx.quadraticCurveTo(r * 0.2, -r * 0.8, r * 0.7, -r * 0.4); ctx.quadraticCurveTo(r * 1.45, -r * 0.05, r * 1.5, r * 0.25); ctx.quadraticCurveTo(r * 1.3, r * 0.5, r * 0.6, r * 0.45); ctx.quadraticCurveTo(-r * 0.3, r * 0.75, -r * 0.6, -r * 0.4); ctx.closePath(); paint(ctx, col, ow);
    ellipse(ctx, r * 1.38, r * 0.18, r * 0.18, r * 0.15); paint(ctx, "#2a1d18", ow * 0.6);
    ctx.fillStyle = "#fff"; ellipse(ctx, r * 0.9, r * 0.42, r * 0.35, r * 0.1); ctx.fill();
    eye(ctx, r * 0.25, -r * 0.2, r * 0.2, ow, s.eyes);
  },
  camel(ctx, a, T, col, r, ow, s) {
    ellipse(ctx, -r * 0.3, -r * 0.7, r * 0.16, r * 0.2); paint(ctx, shade(col, -0.1), ow);
    ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.45); ctx.quadraticCurveTo(r * 0.3, -r * 0.85, r * 1.2, -r * 0.35); ctx.quadraticCurveTo(r * 1.75, -r * 0.1, r * 1.6, r * 0.35); ctx.quadraticCurveTo(r * 1.0, r * 0.6, r * 0.2, r * 0.5); ctx.quadraticCurveTo(-r * 0.6, r * 0.4, -r * 0.6, -r * 0.45); ctx.closePath(); paint(ctx, col, ow);
    // latakte hont (chabate hue)
    const ch = Math.sin(s.t * 4) * r * 0.05;
    ellipse(ctx, r * 1.35, r * 0.48 + ch, r * 0.3, r * 0.14); paint(ctx, shade(col, -0.15), ow);
    nostril(ctx, r * 1.55, r * 0.0, r * 0.06);
    eye(ctx, r * 0.35, -r * 0.25, r * 0.2, ow, s.eyes, shade(col, -0.1));
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = ow; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(r * (0.18 + i * 0.1), -r * 0.42); ctx.lineTo(r * (0.15 + i * 0.12), -r * 0.52); ctx.stroke(); }
  },
  giraffe(ctx, a, T, col, r, ow, s) {
    for (const dx of [0, 0.25]) { limb(ctx, [[-r * (0.2 - dx), -r * 0.6], [-r * (0.3 - dx), -r * 1.2]], r * 0.13, col, ow); ellipse(ctx, -r * (0.3 - dx), -r * 1.25, r * 0.13, r * 0.13); paint(ctx, "#5a3a20", ow); }
    ctx.save(); ctx.rotate(s.earTw); ellipse(ctx, -r * 0.6, -r * 0.4, r * 0.35, r * 0.12, -0.4); paint(ctx, col, ow); ctx.restore();
    ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.5); ctx.quadraticCurveTo(r * 0.4, -r * 0.8, r * 1.1, -r * 0.3); ctx.quadraticCurveTo(r * 1.6, 0, r * 1.5, r * 0.35); ctx.lineTo(r * 0.5, r * 0.5); ctx.quadraticCurveTo(-r * 0.5, r * 0.5, -r * 0.5, -r * 0.5); ctx.closePath(); paint(ctx, col, ow);
    ctx.fillStyle = T.patches; ellipse(ctx, r * 0.1, r * 0.1, r * 0.2, r * 0.15); ctx.fill();
    nostril(ctx, r * 1.4, r * 0.1, r * 0.06);
    eye(ctx, r * 0.3, -r * 0.2, r * 0.2, ow, s.eyes, shade(col, -0.1));
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = ow * 0.8; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(r * (0.15 + i * 0.12), -r * 0.4); ctx.lineTo(r * (0.12 + i * 0.14), -r * 0.52); ctx.stroke(); }
  },
  elephant(ctx, a, T, col, r, ow, s) {
    const flap = Math.sin(s.t * 1.8) * 0.12;
    // soond: lehar (wave) — aadhar se nok tak
    const n = 9, pts = []; let ang = 1.25, px = r * 0.55, py = r * 0.35;
    for (let i = 0; i <= n; i++) { pts.push([px, py]); const k = i / n; ang += (0.05 + Math.sin(s.t * 1.6 - k * 3) * 0.08) * (s.mode === "roar" ? -1.6 : 1) + (s.mode === "graze" ? 0.02 : 0); px += Math.cos(ang) * r * 0.2; py += Math.sin(ang) * r * 0.2; }
    for (let i = 0; i < n; i++) { const w = r * (0.42 - 0.27 * (i / n)); limb(ctx, [pts[i], pts[i + 1]], w + ow * 2, OUTLINE, 0); }
    for (let i = 0; i < n; i++) { const w = r * (0.42 - 0.27 * (i / n)); limb(ctx, [pts[i], pts[i + 1]], w, col, 0); }
    ctx.strokeStyle = shade(col, -0.25); ctx.lineWidth = ow * 0.6; for (let i = 2; i < n; i++) { const [qx, qy] = pts[i]; ctx.beginPath(); ctx.arc(qx, qy, r * (0.2 - 0.12 * i / n), -0.6, 0.6); ctx.stroke(); }
    // daant
    ctx.beginPath(); ctx.moveTo(r * 0.55, r * 0.55); ctx.quadraticCurveTo(r * 1.0, r * 1.0, r * 1.35, r * 0.75); ctx.quadraticCurveTo(r * 0.95, r * 0.8, r * 0.6, r * 0.38); ctx.closePath(); paint(ctx, "#f8f1df", ow);
    ellipse(ctx, 0, 0, r, r * 0.95); paint(ctx, col, ow);
    ellipse(ctx, r * 0.2, -r * 0.55, r * 0.55, r * 0.35); ctx.fillStyle = shade(col, 0.08); ctx.fill();
    // bada kaan (pankha jaisa hilta)
    ctx.save(); ctx.translate(-r * 0.25, -r * 0.2); ctx.rotate(flap);
    ctx.beginPath(); ctx.moveTo(0, -r * 0.6); ctx.quadraticCurveTo(-r * 1.3, -r * 0.9, -r * 1.2, r * 0.3); ctx.quadraticCurveTo(-r * 1.0, r * 1.2, -r * 0.1, r * 0.8); ctx.closePath(); paint(ctx, shade(col, -0.08), ow);
    ctx.beginPath(); ctx.moveTo(-r * 0.15, -r * 0.35); ctx.quadraticCurveTo(-r * 0.95, -r * 0.6, -r * 0.9, r * 0.25); ctx.quadraticCurveTo(-r * 0.75, r * 0.85, -r * 0.2, r * 0.55); ctx.closePath(); ctx.fillStyle = "#c9a0a0"; ctx.globalAlpha = 0.45; ctx.fill(); ctx.globalAlpha = 1;
    ctx.restore();
    eye(ctx, r * 0.45, -r * 0.05, r * 0.11, ow, s.eyes, shade(col, -0.1));
    ctx.strokeStyle = shade(col, -0.3); ctx.lineWidth = ow * 0.7; ctx.beginPath(); ctx.arc(r * 0.45, -r * 0.05, r * 0.2, 0.6, 2.2); ctx.stroke();
  },
  rhino(ctx, a, T, col, r, ow, s) {
    ellipse(ctx, -r * 0.35, -r * 0.65, r * 0.15, r * 0.25, -0.2); paint(ctx, shade(col, -0.1), ow);
    ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.5); ctx.quadraticCurveTo(r * 0.3, -r * 0.7, r * 1.2, -r * 0.2); ctx.quadraticCurveTo(r * 1.5, r * 0.3, r * 1.2, r * 0.55); ctx.lineTo(r * 0.2, r * 0.6); ctx.quadraticCurveTo(-r * 0.7, r * 0.5, -r * 0.6, -r * 0.5); ctx.closePath(); paint(ctx, col, ow);
    ctx.beginPath(); ctx.moveTo(r * 0.95, -r * 0.3); ctx.quadraticCurveTo(r * 1.25, -r * 1.1, r * 1.0, -r * 1.25); ctx.quadraticCurveTo(r * 1.1, -r * 0.8, r * 0.7, -r * 0.4); ctx.closePath(); paint(ctx, "#cfc6b4", ow);
    ctx.beginPath(); ctx.moveTo(r * 0.55, -r * 0.45); ctx.quadraticCurveTo(r * 0.65, -r * 0.8, r * 0.5, -r * 0.85); ctx.quadraticCurveTo(r * 0.5, -r * 0.6, r * 0.38, -r * 0.5); ctx.closePath(); paint(ctx, "#cfc6b4", ow);
    nostril(ctx, r * 1.25, r * 0.15, r * 0.06);
    eye(ctx, r * 0.15, -r * 0.1, r * 0.09, ow, s.eyes, shade(col, -0.1));
    ctx.strokeStyle = shade(col, -0.25); ctx.lineWidth = ow * 0.7; ctx.beginPath(); ctx.arc(-r * 0.1, r * 0.1, r * 0.4, 0.4, 1.8); ctx.stroke();
  },
  bear(ctx, a, T, col, r, ow, s) {
    for (const dx of [-0.45, 0.05]) { ellipse(ctx, r * dx, -r * 0.82, r * 0.25, r * 0.24); paint(ctx, col, ow); ellipse(ctx, r * dx, -r * 0.8, r * 0.12, r * 0.11); ctx.fillStyle = T.muzzle; ctx.fill(); }
    ctx.save(); ctx.translate(r * 0.5, r * 0.4); ctx.rotate(s.mouth * 0.5); rrect(ctx, 0, -r * 0.1, r * 0.6, r * 0.22, r * 0.1); paint(ctx, T.muzzle, ow); ctx.restore();
    ellipse(ctx, 0, 0, r, r * 0.92); paint(ctx, col, ow);
    ellipse(ctx, r * 0.78, r * 0.15, r * 0.5, r * 0.36); paint(ctx, T.muzzle, ow);
    ellipse(ctx, r * 1.15, r * 0.02, r * 0.16, r * 0.12); paint(ctx, "#1a120e", ow * 0.6);
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = ow * 0.8; ctx.beginPath(); ctx.moveTo(r * 1.05, r * 0.15); ctx.quadraticCurveTo(r * 1.0, r * 0.35, r * 0.75, r * 0.32); ctx.stroke();
    eye(ctx, r * 0.35, -r * 0.25, r * 0.13, ow, s.eyes);
  },
  pig(ctx, a, T, col, r, ow, s) {
    ellipse(ctx, 0, 0, r, r * 0.9); paint(ctx, col, ow);
    rrect(ctx, r * 0.75, -r * 0.2, r * 0.45, r * 0.5, r * 0.18); paint(ctx, shade(col, 0.12), ow);
    ellipse(ctx, r * 1.2, r * 0.05, r * 0.08, r * 0.24); paint(ctx, shade(col, -0.1), ow * 0.7);
    nostril(ctx, r * 1.22, -r * 0.05, r * 0.04); nostril(ctx, r * 1.22, r * 0.15, r * 0.04);
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = ow * 0.8; ctx.beginPath(); ctx.arc(r * 0.6, r * 0.35, r * 0.2, 0.3, 1.6); ctx.stroke();
    eye(ctx, r * 0.4, -r * 0.3, r * 0.12, ow, s.eyes);
    ctx.save(); ctx.rotate(s.earTw); poly(ctx, [[-r * 0.3, -r * 0.6], [r * 0.25, -r * 1.05], [r * 0.15, -r * 0.45]]); paint(ctx, shade(col, -0.1), ow); ctx.restore();
  },
  rabbit(ctx, a, T, col, r, ow, s) {
    const sq = a.type === "squirrel";
    if (!sq) for (const k of [0, 1]) { ctx.save(); ctx.translate(-r * 0.2 - k * r * 0.25, -r * 0.6); ctx.rotate(-0.25 - k * 0.2 + s.earTw + Math.sin(s.t * 2 + k) * 0.05); ellipse(ctx, 0, -r * 0.9, r * 0.25, r * 0.95); paint(ctx, k ? shade(col, -0.1) : col, ow); ellipse(ctx, 0, -r * 0.9, r * 0.11, r * 0.7); ctx.fillStyle = "#f0b8c0"; ctx.fill(); ctx.restore(); }
    else { poly(ctx, [[-r * 0.4, -r * 0.6], [-r * 0.3, -r * 1.2], [0, -r * 0.7]]); paint(ctx, col, ow); }
    ellipse(ctx, 0, 0, r, r * 0.9); paint(ctx, col, ow);
    ellipse(ctx, r * 0.65, r * 0.25, r * 0.4, r * 0.32); paint(ctx, T.belly, ow * 0.6);
    ellipse(ctx, r * 0.95, r * 0.08, r * 0.12, r * 0.09); paint(ctx, "#e98a9a", ow * 0.5);
    if (!sq) { rrect(ctx, r * 0.78, r * 0.42, r * 0.16, r * 0.18, 1); paint(ctx, "#fff", ow * 0.5); }
    eye(ctx, r * 0.35, -r * 0.2, r * 0.2, ow, s.eyes);
    ctx.strokeStyle = "rgba(60,40,30,0.7)"; ctx.lineWidth = 1; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(r * 0.9, r * 0.2); ctx.lineTo(r * 1.5, r * (0.05 + i * 0.15)); ctx.stroke(); }
  },
  monkey(ctx, a, T, col, r, ow, s) {
    ellipse(ctx, -r * 0.7, -r * 0.05, r * 0.3, r * 0.32); paint(ctx, col, ow); ellipse(ctx, -r * 0.7, -r * 0.05, r * 0.16, r * 0.18); ctx.fillStyle = T.face; ctx.fill();
    ellipse(ctx, 0, 0, r, r * 0.95); paint(ctx, col, ow);
    ctx.beginPath(); ctx.moveTo(r * 0.05, -r * 0.55); ctx.quadraticCurveTo(r * 0.55, -r * 0.8, r * 0.95, -r * 0.35); ctx.quadraticCurveTo(r * 1.2, r * 0.2, r * 1.05, r * 0.55); ctx.quadraticCurveTo(r * 0.55, r * 0.85, r * 0.15, r * 0.45); ctx.quadraticCurveTo(r * 0.3, 0, r * 0.05, -r * 0.55); ctx.closePath(); paint(ctx, T.face, ow * 0.8);
    eye(ctx, r * 0.55, -r * 0.25, r * 0.17, ow, s.eyes);
    nostril(ctx, r * 0.98, r * 0.08, r * 0.04);
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = ow * 0.8; ctx.beginPath(); ctx.arc(r * 0.75, r * 0.3, r * 0.22, 0.2, 1.5); ctx.stroke();
  },
};

// ---------- magarmachh: neecha lamba sharir, failee taangein, jabda khulta-band
function croc(ctx, a, x, y, ppm, st) {
  const t = st.t || 0, L = 3.2 * ppm, h = 0.35 * ppm, ow = Math.max(1.2, h * 0.04), col = a.color || "#4f7a3a";
  const moving = st.mode === "walk" || st.mode === "run";
  const p = moving ? ((st.dist || 0) / (L * 0.35)) % 1 : 0;
  ctx.save(); ctx.translate(x, y); if (st.dir < 0) ctx.scale(-1, 1);
  softShadow(ctx, 0, 0, L * 0.5, h * 0.2, 0.25);
  const sway = (k) => Math.sin(p * Math.PI * 2 - k * 3 + t * (moving ? 0 : 0.8)) * h * 0.25 * k;
  for (const [lx, ph] of [[L * 0.2, 0], [-L * 0.12, 0.5]]) { const sw = moving ? Math.sin((p + ph) * Math.PI * 2) * h * 0.4 : 0; limb(ctx, [[lx, -h * 0.4], [lx + h * 0.3 + sw, -h * 0.1], [lx + h * 0.5 + sw, 0]], h * 0.28, shade(col, -0.2), ow); }
  // poonchh -> sharir -> sir (ek lehar)
  ctx.beginPath(); ctx.moveTo(-L * 0.55, -h * 0.3 + sway(1));
  ctx.quadraticCurveTo(-L * 0.3, -h * 0.75 + sway(0.6), 0, -h * 0.85);
  ctx.quadraticCurveTo(L * 0.25, -h * 0.9, L * 0.3, -h * 0.6);
  ctx.lineTo(L * 0.3, -h * 0.15); ctx.quadraticCurveTo(0, -h * 0.05, -L * 0.3, -h * 0.25 + sway(0.6) * 0.8); ctx.closePath(); paint(ctx, col, ow);
  ctx.fillStyle = shade(col, -0.25); for (let i = 0; i < 9; i++) { const sx = -L * 0.45 + i * L * 0.09; poly(ctx, [[sx, -h * 0.72 + sway(Math.max(0, -sx / L) * 2) * 0.6], [sx + L * 0.03, -h * 0.95 + sway(Math.max(0, -sx / L) * 2) * 0.6], [sx + L * 0.06, -h * 0.72]]); ctx.fill(); }
  const snap = st.mode === "roar" ? Math.max(0, Math.sin(t * 3)) * 0.5 : 0.04;
  ctx.save(); ctx.translate(L * 0.28, -h * 0.4); ctx.rotate(snap * 0.6);
  rrect(ctx, 0, 0, L * 0.25, h * 0.22, h * 0.1); paint(ctx, shade(col, 0.1), ow);
  ctx.fillStyle = "#fff"; for (let i = 0; i < 6; i++) poly(ctx, [[L * 0.03 + i * L * 0.035, 0], [L * 0.045 + i * L * 0.035, -h * 0.08], [L * 0.06 + i * L * 0.035, 0]]), ctx.fill();
  ctx.restore();
  ctx.save(); ctx.translate(L * 0.28, -h * 0.4); ctx.rotate(-snap * 0.4);
  rrect(ctx, 0, -h * 0.25, L * 0.27, h * 0.25, h * 0.1); paint(ctx, col, ow);
  ctx.restore();
  ellipse(ctx, L * 0.33, -h * 0.72, h * 0.16, h * 0.14); paint(ctx, "#e8d860", ow); ellipse(ctx, L * 0.335, -h * 0.72, h * 0.04, h * 0.11); ctx.fillStyle = "#111"; ctx.fill();
  ctx.restore();
}

// ---------- kachhua: dheema, khol par shatkon, sir andar-bahar
function tortoise(ctx, a, x, y, ppm, st) {
  const t = st.t || 0, s = 0.45 * ppm, ow = Math.max(1.1, s * 0.03), col = "#8a9a4a";
  const moving = st.mode === "walk";
  const p = moving ? ((st.dist || 0) / (s * 0.5)) % 1 : 0;
  ctx.save(); ctx.translate(x, y); if (st.dir < 0) ctx.scale(-1, 1);
  softShadow(ctx, 0, 0, s * 0.6, s * 0.08, 0.25);
  for (const [lx, ph] of [[s * 0.3, 0], [-s * 0.3, 0.5]]) { const sw = moving ? Math.sin((p + ph) * Math.PI * 2) * s * 0.06 : 0; rrect(ctx, lx - s * 0.08 + sw, -s * 0.22, s * 0.16, s * 0.22, s * 0.06); paint(ctx, "#9aa86a", ow); }
  const out = st.mode === "sleep" ? 0 : 0.8 + 0.2 * Math.sin(t * 0.8);
  limb(ctx, [[s * 0.35, -s * 0.2], [s * 0.35 + s * 0.35 * out, -s * 0.28]], s * 0.16, "#9aa86a", ow);
  ellipse(ctx, s * 0.38 + s * 0.38 * out, -s * 0.3, s * 0.13, s * 0.11); paint(ctx, "#9aa86a", ow);
  if (out > 0.3) { ellipse(ctx, s * 0.43 + s * 0.38 * out, -s * 0.33, s * 0.03, s * 0.03); ctx.fillStyle = "#111"; ctx.fill(); }
  ctx.beginPath(); ctx.ellipse(0, -s * 0.2, s * 0.55, s * 0.45, 0, Math.PI, 0); ctx.closePath(); paint(ctx, "#6b5a2a", ow);
  ctx.strokeStyle = "#3e3218"; ctx.lineWidth = ow; for (const [cx, cy] of [[0, -0.42], [-0.28, -0.3], [0.28, -0.3]]) { ctx.beginPath(); for (let k = 0; k < 6; k++) { const an = k / 6 * Math.PI * 2; ctx.lineTo(cx * s + Math.cos(an) * s * 0.12, cy * s + Math.sin(an) * s * 0.1); } ctx.closePath(); ctx.stroke(); }
  rrect(ctx, -s * 0.58, -s * 0.24, s * 1.16, s * 0.07, s * 0.03); paint(ctx, "#8a7a3a", ow);
  ctx.restore();
}

// ---------- mor: chalta (do pair), "display" me pankh ka pankha khulta
function peacock(ctx, a, x, y, ppm, st) {
  const t = st.t || 0, s = 1.0 * ppm, ow = Math.max(1.1, s * 0.012);
  const moving = st.mode === "walk", disp = st.mode === "display" ? Math.min(1, ((t % 6) / 1.2)) : 0;
  const p = moving ? ((st.dist || 0) / (s * 0.35)) % 1 : 0;
  ctx.save(); ctx.translate(x, y); if (st.dir < 0) ctx.scale(-1, 1);
  softShadow(ctx, 0, 0, s * 0.35, s * 0.04, 0.25);
  if (disp > 0) {
    // pankha: 30 pankh, har ek par "aankh"
    const R = s * 0.85 * smooth(disp), cx = -s * 0.1, cy = -s * 0.5;
    for (let i = 0; i < 30; i++) {
      const an = Math.PI * (1.05 + (i / 29) * 0.9) + Math.sin(t * 7 + i) * 0.006 * (disp >= 1 ? 1 : 0);
      const ex = cx + Math.cos(an) * R, ey = cy + Math.sin(an) * R;
      limb(ctx, [[cx, cy], [ex, ey]], s * 0.05, "#2e7d4a", 0);
      ellipse(ctx, ex, ey, s * 0.06, s * 0.05, an); ctx.fillStyle = "#1f8a4c"; ctx.fill();
      ellipse(ctx, ex, ey, s * 0.035, s * 0.03, an); ctx.fillStyle = "#e3b23c"; ctx.fill();
      ellipse(ctx, ex, ey, s * 0.018, s * 0.016, an); ctx.fillStyle = "#123f8a"; ctx.fill();
    }
  } else {
    const sw2 = Math.sin(t * 2) * s * 0.01;
    ctx.beginPath(); ctx.moveTo(-s * 0.08, -s * 0.48); ctx.quadraticCurveTo(-s * 0.55, -s * 0.42, -s * 1.05, -s * 0.06 + sw2);
    ctx.quadraticCurveTo(-s * 1.1, -s * 0.0, -s * 1.0, -s * 0.0); ctx.quadraticCurveTo(-s * 0.5, -s * 0.16, -s * 0.05, -s * 0.33); ctx.closePath(); paint(ctx, "#2e7d4a", ow);
    for (let i = 0; i < 7; i++) { const k = i / 6, ex = -s * (0.3 + k * 0.68), ey = -s * (0.36 - k * 0.3) + sw2 * k; ellipse(ctx, ex, ey, s * 0.04, s * 0.03); ctx.fillStyle = "#e3b23c"; ctx.fill(); ellipse(ctx, ex, ey, s * 0.02, s * 0.016); ctx.fillStyle = "#123f8a"; ctx.fill(); }
  }
  for (const k of [0, 0.5]) { const sw = moving ? Math.sin((p + k) * Math.PI * 2) * s * 0.06 : 0; limb(ctx, [[0, -s * 0.32], [sw * 0.5, -s * 0.15], [sw, 0]], s * 0.025, "#9a8a7a", ow * 0.6); }
  ellipse(ctx, 0, -s * 0.42, s * 0.16, s * 0.12); paint(ctx, "#1d4f9a", ow);
  const bob = moving ? Math.sin(p * Math.PI * 4) * s * 0.02 : 0;
  limb(ctx, [[s * 0.08, -s * 0.48], [s * 0.12 + bob, -s * 0.68], [s * 0.14 + bob, -s * 0.78]], s * 0.07, "#1d4f9a", ow);
  ellipse(ctx, s * 0.16 + bob, -s * 0.8, s * 0.05, s * 0.045); paint(ctx, "#1d4f9a", ow);
  poly(ctx, [[s * 0.2 + bob, -s * 0.81], [s * 0.26 + bob, -s * 0.79], [s * 0.2 + bob, -s * 0.77]]); paint(ctx, "#b89a7a", ow * 0.6);
  ellipse(ctx, s * 0.175 + bob, -s * 0.81, s * 0.015, s * 0.015); ctx.fillStyle = "#fff"; ctx.fill();
  for (let i = 0; i < 4; i++) { limb(ctx, [[s * (0.13 + i * 0.012) + bob, -s * 0.84], [s * (0.1 + i * 0.03) + bob, -s * 0.94]], 1, "#1d4f9a", 0); ellipse(ctx, s * (0.1 + i * 0.03) + bob, -s * 0.94, s * 0.012, s * 0.012); ctx.fillStyle = "#1d4f9a"; ctx.fill(); }
  ctx.restore();
}
