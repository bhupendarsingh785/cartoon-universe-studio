// Jaanwar — side view, ghutne wali taangein, asli 4-beat chaal, outline cartoon style
import { paint, ellipse, limb, ik2, shade, smooth, softShadow, OUTLINE } from "./util.js";

// lambai meter me (sharir), unchai (kandhe tak), rang, khaasiyat
export const ANIMAL_TYPES = {
  hen:      { len: 0.32, h: 0.30, col: "#d9a441", belly: "#e8c98a", head: 0.10, snout: 0.30, ears: "none", tail: "short", spd: 0.6, neck: 0.35, beak: "#e08a2a", comb: "#c8402a" },
  dog:      { len: 0.75, h: 0.55, col: "#b07a4a", belly: "#e2c49c", head: 0.17, snout: 0.6, ears: "floppy", tail: "wag", spd: 1.4, neck: 0.5 },
  cat:      { len: 0.45, h: 0.28, col: "#e39a4a", belly: "#f6dcb8", head: 0.12, snout: 0.25, ears: "pointy", tail: "up", spd: 0.9, neck: 0.4, stripes: "#b8692a" },
  cow:      { len: 1.9, h: 1.35, col: "#f3efe6", belly: "#f8f5ee", head: 0.3, snout: 0.55, muzzle: "#f2b8a8", ears: "side", tail: "tuft", spd: 0.9, neck: 0.4, horns: "cow", spots: "#5a4a40", hump: true },
  buffalo:  { len: 2.0, h: 1.3, col: "#3a3a42", belly: "#4a4a54", head: 0.32, snout: 0.55, ears: "side", tail: "tuft", spd: 0.8, neck: 0.3, horns: "buffalo" },
  goat:     { len: 0.95, h: 0.7, col: "#e9e2d4", belly: "#f6f1e6", head: 0.17, snout: 0.6, ears: "floppy", tail: "short", spd: 1.0, neck: 0.6, horns: "goat", beard: true },
  horse:    { len: 2.0, h: 1.55, col: "#8a5a34", belly: "#a87448", head: 0.3, snout: 0.9, ears: "pointy", tail: "horse", spd: 1.6, neck: 1.0, mane: "#3a2412" },
  elephant: { len: 3.0, h: 2.6, col: "#8d8f98", belly: "#9a9ca6", head: 0.6, snout: 0, ears: "huge", tail: "thin", spd: 1.1, neck: 0.1, trunk: true, legW: 0.18 },
  deer:     { len: 1.3, h: 0.95, col: "#c0834a", belly: "#f1dcc0", head: 0.18, snout: 0.6, ears: "pointy", tail: "short", spd: 1.3, neck: 0.9, horns: "antler", spots: "#f5ead8" },
  tiger:    { len: 1.9, h: 0.95, col: "#e8862c", belly: "#fbeedc", head: 0.27, snout: 0.35, ears: "round", tail: "long", spd: 1.1, neck: 0.3, stripes: "#2b1d16" },
  lion:     { len: 1.9, h: 1.0, col: "#d6a35a", belly: "#ecd2a2", head: 0.27, snout: 0.35, ears: "round", tail: "tuft", spd: 1.1, neck: 0.3, maneLion: "#9c5a22" },
  monkey:   { len: 0.55, h: 0.45, col: "#8b6a4a", belly: "#d9bb94", head: 0.16, snout: 0.2, ears: "round", tail: "curl", spd: 1.2, neck: 0.4, face: "#e6c39c" },
  wolf:     { len: 1.1, h: 0.75, col: "#7d7f88", belly: "#c9cad0", head: 0.2, snout: 0.7, ears: "pointy", tail: "bushy", spd: 1.4, neck: 0.5 },
  fox:      { len: 0.7, h: 0.4, col: "#e0702c", belly: "#fbf2e6", head: 0.15, snout: 0.75, ears: "pointy", tail: "bushy", spd: 1.3, neck: 0.5 },
  bear:     { len: 1.6, h: 1.0, col: "#4a3226", belly: "#5e4234", head: 0.28, snout: 0.45, ears: "round", tail: "short", spd: 0.9, neck: 0.2, legW: 0.15 },
  rabbit:   { len: 0.38, h: 0.22, col: "#f1ede6", belly: "#ffffff", head: 0.12, snout: 0.2, ears: "long", tail: "puff", spd: 1.2, neck: 0.3, hop: true },
  pig:      { len: 1.0, h: 0.6, col: "#f0a8a8", belly: "#f7c4c4", head: 0.2, snout: 0.35, ears: "floppy", tail: "pig", spd: 0.8, neck: 0.1 },
  camel:    { len: 2.4, h: 1.9, col: "#c89b62", belly: "#d8b27e", head: 0.25, snout: 0.8, ears: "round", tail: "tuft", spd: 1.0, neck: 1.3, hump: "camel" },
};
// purane naam bhi chalein
const ALIAS = { snake: "snake", bat: "bat", bird: "bird", crow: "crow", fish: "fish" };
export const FLYERS = { bird: "#e2523b", crow: "#1d1d24", parrot: "#2fae4a", pigeon: "#8f96a8", bat: "#2a2026", sparrow: "#a8784a", eagle: "#6b4a2b" };

export function isAnimal(type) { return !!ANIMAL_TYPES[type] || type in ALIAS || type in FLYERS || type === "chicken" || type === "snake" || type === "duck"; }

// a: { type, color? }, st: { dir, phase, mode: walk|stand|run }
export function drawAnimal(ctx, a, x, y, ppm, st) {
  const T = ANIMAL_TYPES[a.type];
  if (a.type === "snake") return drawSnake(ctx, a, x, y, ppm, st);
  if (a.type === "chicken" || a.type === "duck") return drawChicken(ctx, a, x, y, ppm, st);
  if (FLYERS[a.type]) return drawFlyer(ctx, a, x, y, ppm, st);
  if (!T) return;
  const col = a.color || T.col;
  const Lx = T.len * ppm, Hh = T.h * ppm;
  const ow = Math.max(1.1, Hh * 0.018 + 0.6);
  const legL = Hh * (a.type === "elephant" ? 0.5 : 0.55);
  const bodyH = Hh - legL + Hh * 0.08;
  const legW = Math.max(3, (T.legW || 0.09) * Hh * 1.2 + Lx * 0.03);
  ctx.save(); ctx.translate(x, y); if (st.dir < 0) ctx.scale(-1, 1);
  softShadow(ctx, 0, 0, Lx * 0.55, Hh * 0.05, 0.25);
  const p = ((st.phase % 1) + 1) % 1;
  const moving = st.mode === "walk" || st.mode === "run";
  const run = st.mode === "run";
  let bob = 0;
  if (T.hop && moving) { bob = Math.max(0, Math.sin(p * Math.PI * 2)) * Hh * 0.6; }
  else if (moving) bob = Math.abs(Math.sin(p * Math.PI * 2)) * Hh * 0.015;
  ctx.translate(0, -bob);
  const cy = -legL - bodyH * 0.42;
  // taang: LH, LF, RH, RF offsets (lateral sequence walk)
  const hipF = [Lx * 0.3, cy + bodyH * 0.1], hipH = [-Lx * 0.3, cy + bodyH * 0.05];
  const offs = run ? { LH: 0, LF: 0.1, RH: 0.5, RF: 0.6 } : { LH: 0, LF: 0.25, RH: 0.5, RF: 0.75 };
  const S = Lx * (run ? 0.55 : 0.32), lift = Hh * (run ? 0.18 : 0.09), sf = run ? 0.4 : 0.65;
  const legPos = (name) => {
    if (T.hop) { const q = moving ? p : 0; const tuck = moving ? Math.sin(q * Math.PI * 2) : 0; return { x: (name[1] === "F" ? 1 : -1) * Lx * 0.05 + tuck * Lx * 0.15 * (name[1] === "F" ? 1 : -1), y: -Math.max(0, tuck) * Hh * 0.1 }; }
    if (!moving) return { x: 0, y: 0 };
    const q = (p + offs[name]) % 1;
    if (q < sf) return { x: S / 2 - S * (q / sf), y: 0 };
    const u = (q - sf) / (1 - sf);
    return { x: -S / 2 + S * smooth(u), y: -lift * Math.sin(Math.PI * u) };
  };
  const drawLeg = (name, dark) => {
    const front = name[1] === "F";
    const hp = front ? hipF : hipH;
    const off = legPos(name);
    const side = name[0] === "L" ? -1 : 1;
    const fx = hp[0] + off.x + side * Lx * 0.025, fy = off.y - 1;
    const l1 = (legL + bodyH * 0.3) * 0.5, l2 = (legL + bodyH * 0.3) * 0.52;
    const s = ik2(hp[0], hp[1], fx, fy, l1, l2, front ? -1 : 1);
    const c = dark ? shade(col, -0.22) : col;
    limb(ctx, [hp, s.knee, s.foot], legW, c, ow);
    if (a.type === "horse" || a.type === "cow" || a.type === "goat" || a.type === "deer" || a.type === "buffalo" || a.type === "camel") {
      limb(ctx, [[s.foot[0], s.foot[1] - legW * 0.5], s.foot], legW * 1.05, "#3a2a20", 0);
    }
  };
  drawLeg("LH", true); drawLeg("LF", true);
  // poonchh
  drawTail(ctx, T, col, Lx, cy, bodyH, ow, st.t || 0, moving);
  // sharir
  if (T.hump === "camel") { ellipse(ctx, -Lx * 0.02, cy - bodyH * 0.55, Lx * 0.2, bodyH * 0.45); paint(ctx, col, ow); }
  ellipse(ctx, 0, cy, Lx * 0.5, bodyH * 0.5); paint(ctx, col, ow);
  ellipse(ctx, Lx * 0.02, cy + bodyH * 0.22, Lx * 0.36, bodyH * 0.2); ctx.fillStyle = T.belly; ctx.fill();
  if (T.stripes) {
    ctx.strokeStyle = T.stripes; ctx.lineWidth = Math.max(2, Lx * 0.025); ctx.lineCap = "round";
    for (let i = -3; i <= 3; i++) { const sx = i * Lx * 0.12; ctx.beginPath(); ctx.moveTo(sx - Lx * 0.03, cy - bodyH * 0.48); ctx.quadraticCurveTo(sx + Lx * 0.03, cy - bodyH * 0.15, sx - Lx * 0.01, cy + bodyH * 0.05); ctx.stroke(); }
  }
  if (T.spots) { ctx.fillStyle = T.spots; for (let i = 0; i < 6; i++) { ellipse(ctx, Math.sin(i * 2.3) * Lx * 0.32, cy + Math.cos(i * 1.7) * bodyH * 0.25 - bodyH * 0.05, Lx * (0.05 + (i % 3) * 0.02), bodyH * 0.12); ctx.fill(); } }
  if (T.hump === true) { ellipse(ctx, Lx * 0.3, cy - bodyH * 0.45, Lx * 0.1, bodyH * 0.18); paint(ctx, col, ow); }
  drawLeg("RH", false); drawLeg("RF", false);
  drawHead(ctx, a, T, col, Lx, cy, bodyH, Hh, ow, st, moving);
  ctx.restore();
}

function drawTail(ctx, T, col, Lx, cy, bodyH, ow, t, moving) {
  const bx = -Lx * 0.47, by = cy - bodyH * 0.2;
  const w = Math.sin(t * (T.tail === "wag" ? 12 : 3)) * (moving || T.tail === "wag" ? 1 : 0.4);
  const tw = Math.max(2.5, bodyH * 0.12);
  if (T.tail === "wag" || T.tail === "up") limb(ctx, [[bx, by], [bx - Lx * 0.12, by - bodyH * 0.4], [bx - Lx * 0.08 + w * Lx * 0.08, by - bodyH * 0.8]], tw, col, ow);
  else if (T.tail === "tuft" || T.tail === "long") { const tip = [bx - Lx * 0.18 + w * Lx * 0.04, by + bodyH * (T.tail === "long" ? 0.2 : 0.9)]; limb(ctx, [[bx, by], [bx - Lx * 0.15, by + bodyH * 0.1], tip], tw * 0.6, col, ow); if (T.tail === "tuft") { ellipse(ctx, tip[0], tip[1], tw * 0.9, tw * 1.4); paint(ctx, shade(col, -0.45), ow); } }
  else if (T.tail === "bushy") { ellipse(ctx, bx - Lx * 0.2, by + bodyH * 0.15 + w * 2, Lx * 0.22, bodyH * 0.2, 0.35 + w * 0.05); paint(ctx, col, ow); ellipse(ctx, bx - Lx * 0.36, by + bodyH * 0.28, Lx * 0.07, bodyH * 0.1, 0.3); ctx.fillStyle = "#fff"; ctx.fill(); }
  else if (T.tail === "horse") { ctx.beginPath(); ctx.moveTo(bx + 4, by - 4); ctx.quadraticCurveTo(bx - Lx * 0.2 + w * 4, by + bodyH * 0.3, bx - Lx * 0.1 + w * 6, by + bodyH * 1.2); ctx.lineTo(bx - Lx * 0.02, by + bodyH * 1.1); ctx.quadraticCurveTo(bx - Lx * 0.05, by + bodyH * 0.4, bx + 4, by + 6); paint(ctx, T.mane || shade(col, -0.4), ow); }
  else if (T.tail === "curl") limb(ctx, [[bx, by], [bx - Lx * 0.35, by - bodyH * 0.2], [bx - Lx * 0.4 + w * 3, by - bodyH * 1.0], [bx - Lx * 0.22, by - bodyH * 1.15]], tw * 0.6, col, ow);
  else if (T.tail === "pig") { ctx.strokeStyle = "#2b1d16"; ctx.lineWidth = tw * 0.35; ctx.beginPath(); ctx.arc(bx - tw * 0.9, by - tw * 0.4, tw * 0.6, 0, Math.PI * 1.7); ctx.stroke(); }
  else if (T.tail === "puff") { ellipse(ctx, bx, by - bodyH * 0.1, bodyH * 0.25, bodyH * 0.25); paint(ctx, "#fff", ow); }
  else if (T.tail === "short") { ellipse(ctx, bx - 2, by - bodyH * 0.15, bodyH * 0.12, bodyH * 0.2, -0.5); paint(ctx, col, ow); }
  else if (T.tail === "thin") limb(ctx, [[bx, by], [bx - Lx * 0.08, by + bodyH * 0.6 + w]], tw * 0.35, col, ow);
}

function drawHead(ctx, a, T, col, Lx, cy, bodyH, Hh, ow, st, moving) {
  const hr = T.head * (Hh / T.h) * 1.15;
  const nod = moving ? Math.sin((st.phase || 0) * Math.PI * 4) * hr * 0.06 : Math.sin((st.t || 0) * 1.3) * hr * 0.04;
  const neckUp = T.neck * Hh * 0.45;
  const hx = Lx * 0.48 + hr * 0.4, hy = cy - bodyH * 0.25 - neckUp + nod;
  if (a.type === "camel") limb(ctx, [[Lx * 0.35, cy], [Lx * 0.62, cy + bodyH * 0.15], [hx - hr * 0.2, hy + hr * 0.3]], bodyH * 0.3, col, ow);
  else if (T.neck > 0.2) limb(ctx, [[Lx * 0.32, cy - bodyH * 0.1], [hx - hr * 0.3, hy + hr * 0.2]], Math.max(bodyH * 0.45, hr * 0.9), col, ow);
  if (T.mane) { ctx.beginPath(); ctx.moveTo(Lx * 0.25, cy - bodyH * 0.45); ctx.quadraticCurveTo(Lx * 0.4, hy - hr * 0.2, hx - hr * 0.2, hy - hr * 0.85); ctx.lineTo(hx - hr * 0.6, hy - hr * 0.3); ctx.quadraticCurveTo(Lx * 0.35, cy - bodyH * 0.2, Lx * 0.2, cy - bodyH * 0.3); ctx.closePath(); paint(ctx, T.mane, ow); }
  if (T.maneLion) { ellipse(ctx, hx - hr * 0.15, hy + hr * 0.05, hr * 1.55, hr * 1.6); paint(ctx, T.maneLion, ow); }
  if (T.ears === "huge") { ellipse(ctx, hx - hr * 0.45, hy + hr * 0.1, hr * 0.7, hr * 0.95, Math.sin((st.t || 0) * 2) * 0.08); paint(ctx, shade(col, -0.08), ow); }
  if (T.ears === "long") for (const k of [0, 1]) { ellipse(ctx, hx - hr * 0.2 - k * hr * 0.25, hy - hr * 1.4, hr * 0.25, hr * 0.85, -0.15 - k * 0.2); paint(ctx, k ? shade(col, -0.1) : col, ow); }
  // sir
  ellipse(ctx, hx, hy, hr, hr * 0.92); paint(ctx, col, ow);
  if (T.face) { ellipse(ctx, hx + hr * 0.3, hy + hr * 0.1, hr * 0.65, hr * 0.6); paint(ctx, T.face, 0); }
  if (T.snout > 0) {
    const sl = hr * (0.4 + T.snout * 0.9), sh = hr * (0.45 + T.snout * 0.15);
    const tilt = a.type === "horse" || a.type === "deer" || a.type === "goat" || a.type === "camel" ? 0.55 : a.type === "cow" || a.type === "buffalo" ? 0.35 : 0.1;
    const mz = T.muzzle || (a.type === "pig" ? shade(col, 0.15) : col);
    ellipse(ctx, hx + hr * 0.35 + sl * 0.5 * Math.cos(tilt), hy + sl * 0.5 * Math.sin(tilt) + hr * 0.15, sl * 0.62, sh * 0.62, tilt); paint(ctx, mz, ow);
    ellipse(ctx, hx + hr * 0.35 + sl * 0.5 * Math.cos(tilt), hy + sl * 0.5 * Math.sin(tilt) + hr * 0.15, sl * 0.5, sh * 0.5, tilt); ctx.fillStyle = mz; ctx.fill();
    const nx = hx + hr * 0.35 + sl * Math.cos(tilt) * 1.05, ny = hy + sl * Math.sin(tilt) + hr * 0.15;
    ellipse(ctx, nx - hr * 0.04, ny - hr * 0.02, hr * 0.1, hr * 0.08); ctx.fillStyle = "#2a1d18"; ctx.fill();
  }
  if (T.trunk) {
    const sw = Math.sin((st.t || 0) * 1.6) * hr * 0.25;
    limb(ctx, [[hx + hr * 0.6, hy + hr * 0.1], [hx + hr * 1.0, hy + hr * 0.8], [hx + hr * 0.95 + sw, hy + hr * 1.6], [hx + hr * 1.2 + sw, hy + hr * 1.9]], hr * 0.38, col, ow);
    limb(ctx, [[hx + hr * 0.55, hy + hr * 0.55], [hx + hr * 0.95, hy + hr * 0.85]], hr * 0.12, "#f6f1e3", ow * 0.8);
  }
  if (T.beard) { ctx.beginPath(); ctx.moveTo(hx + hr * 0.6, hy + hr * 0.75); ctx.lineTo(hx + hr * 0.5, hy + hr * 1.3); ctx.lineTo(hx + hr * 0.8, hy + hr * 0.8); ctx.closePath(); paint(ctx, shade(col, -0.1), ow * 0.8); }
  // kaan
  if (T.ears === "pointy") { ctx.beginPath(); ctx.moveTo(hx - hr * 0.5, hy - hr * 0.5); ctx.lineTo(hx - hr * 0.35, hy - hr * 1.35); ctx.lineTo(hx + hr * 0.05, hy - hr * 0.7); ctx.closePath(); paint(ctx, shade(col, -0.05), ow); }
  if (T.ears === "floppy") { ellipse(ctx, hx - hr * 0.35, hy + hr * 0.15, hr * 0.28, hr * 0.62, 0.35 + Math.sin((st.t || 0) * 5) * 0.05); paint(ctx, shade(col, -0.2), ow); }
  if (T.ears === "round") { ellipse(ctx, hx - hr * 0.45, hy - hr * 0.7, hr * 0.3, hr * 0.28); paint(ctx, shade(col, -0.1), ow); }
  if (T.ears === "side") { ellipse(ctx, hx - hr * 0.6, hy - hr * 0.25, hr * 0.45, hr * 0.18, -0.4); paint(ctx, shade(col, -0.05), ow); }
  // seeng
  if (T.horns === "cow") { limb(ctx, [[hx - hr * 0.2, hy - hr * 0.7], [hx - hr * 0.05, hy - hr * 1.25], [hx + hr * 0.25, hy - hr * 1.4]], hr * 0.16, "#efe6cf", ow); }
  if (T.horns === "buffalo") { limb(ctx, [[hx - hr * 0.1, hy - hr * 0.7], [hx - hr * 0.9, hy - hr * 1.0], [hx - hr * 1.0, hy - hr * 0.4]], hr * 0.22, "#2a2a2e", ow); }
  if (T.horns === "goat") { limb(ctx, [[hx - hr * 0.1, hy - hr * 0.75], [hx - hr * 0.5, hy - hr * 1.4], [hx - hr * 0.9, hy - hr * 1.2]], hr * 0.15, "#8a7a62", ow); }
  if (T.horns === "antler") { const c = "#7a5a3a"; limb(ctx, [[hx - hr * 0.1, hy - hr * 0.8], [hx - hr * 0.3, hy - hr * 2.0], [hx - hr * 0.8, hy - hr * 2.6]], hr * 0.1, c, ow * 0.7); limb(ctx, [[hx - hr * 0.25, hy - hr * 1.6], [hx + hr * 0.3, hy - hr * 2.3]], hr * 0.09, c, ow * 0.7); limb(ctx, [[hx - hr * 0.4, hy - hr * 2.2], [hx - hr * 0.15, hy - hr * 2.8]], hr * 0.08, c, ow * 0.7); }
  // aankh
  const ex = hx + hr * 0.3, ey = hy - hr * 0.2;
  const blink = (((st.t || 0) + (a.seed || 0)) % 3.7) < 0.12;
  if (blink) { ctx.strokeStyle = OUTLINE; ctx.lineWidth = ow; ctx.beginPath(); ctx.moveTo(ex - hr * 0.13, ey); ctx.lineTo(ex + hr * 0.13, ey); ctx.stroke(); }
  else { ellipse(ctx, ex, ey, hr * 0.16, hr * 0.18); paint(ctx, "#fff", ow * 0.6); ellipse(ctx, ex + hr * 0.05, ey + hr * 0.02, hr * 0.1, hr * 0.12); ctx.fillStyle = "#1a120e"; ctx.fill(); ellipse(ctx, ex + hr * 0.08, ey - hr * 0.03, hr * 0.035, hr * 0.035); ctx.fillStyle = "#fff"; ctx.fill(); }
  if (T.maneLion || a.type === "tiger" || a.type === "cat" || a.type === "monkey" || a.type === "bear") { ellipse(ctx, hx + hr * 0.8, hy + hr * 0.15, hr * 0.12, hr * 0.09); ctx.fillStyle = "#2a1d18"; ctx.fill(); }
}

function drawSnake(ctx, a, x, y, ppm, st) {
  const col = a.color || "#4f8a3a", L = 1.4 * ppm, w = Math.max(4, ppm * 0.08), ow = Math.max(1.1, w * 0.18);
  ctx.save(); ctx.translate(x, y); if (st.dir < 0) ctx.scale(-1, 1);
  const pts = []; const tt = (st.t || 0) * 4;
  for (let i = 0; i <= 14; i++) { const k = i / 14; pts.push([-L * 0.5 + k * L, -w * 0.6 + Math.sin(k * 9 - tt) * w * 1.3 * (0.3 + k * 0.7)]); }
  softShadow(ctx, 0, 0, L * 0.5, w * 0.4, 0.2);
  limb(ctx, pts, w, col, ow);
  const h = pts[pts.length - 1];
  ellipse(ctx, h[0] + w * 0.3, h[1], w * 1.0, w * 0.75); paint(ctx, col, ow);
  ellipse(ctx, h[0] + w * 0.5, h[1] - w * 0.25, w * 0.18, w * 0.18); ctx.fillStyle = "#111"; ctx.fill();
  ctx.restore();
}

function drawChicken(ctx, a, x, y, ppm, st) {
  const duck = a.type === "duck";
  const col = a.color || (duck ? "#f4f1ea" : "#c8743c"), s = ppm * 0.35, ow = Math.max(1, s * 0.05);
  ctx.save(); ctx.translate(x, y); if (st.dir < 0) ctx.scale(-1, 1);
  softShadow(ctx, 0, 0, s * 0.4, s * 0.07, 0.25);
  const moving = st.mode === "walk" || st.mode === "run";
  const p = st.phase || 0;
  for (const k of [0, 0.5]) { const sw = moving ? Math.sin((p + k) * Math.PI * 2) * s * 0.12 : 0; limb(ctx, [[0, -s * 0.45], [sw, -2]], s * 0.06, "#e3a22a", ow * 0.7); }
  const peck = !moving ? Math.max(0, Math.sin((st.t || 0) * 2.5 + (a.seed || 0))) ** 6 : 0;
  ellipse(ctx, 0, -s * 0.65, s * 0.42, s * 0.3); paint(ctx, col, ow);
  limb(ctx, [[-s * 0.3, -s * 0.7], [-s * 0.55, -s * 1.0]], s * 0.15, shade(col, -0.25), ow);
  ctx.save(); ctx.translate(s * 0.3, -s * 0.85); ctx.rotate(peck * 1.1);
  ellipse(ctx, 0, -s * 0.15, s * 0.2, s * 0.22); paint(ctx, col, ow);
  if (!duck) { ellipse(ctx, 0, -s * 0.4, s * 0.1, s * 0.08); paint(ctx, "#d63a2a", ow * 0.6); }
  ctx.beginPath(); ctx.moveTo(s * 0.17, -s * 0.18); ctx.lineTo(s * (duck ? 0.42 : 0.33), -s * 0.12); ctx.lineTo(s * 0.17, -s * 0.06); ctx.closePath(); paint(ctx, "#f0a22a", ow * 0.6);
  ellipse(ctx, s * 0.07, -s * 0.2, s * 0.04, s * 0.04); ctx.fillStyle = "#111"; ctx.fill();
  ctx.restore();
  ellipse(ctx, -s * 0.05, -s * 0.65, s * 0.22, s * 0.14, -0.2); paint(ctx, shade(col, -0.12), ow * 0.7);
  ctx.restore();
}

// udne wale — pankh fadfadate
export function drawFlyer(ctx, a, x, y, ppm, st) {
  const col = a.color || FLYERS[a.type] || "#333";
  const s = ppm * (a.type === "eagle" ? 0.9 : a.type === "bat" ? 0.45 : 0.32), ow = Math.max(1, s * 0.04);
  const flap = Math.sin((st.t || 0) * (a.type === "eagle" ? 5 : 14) + (a.seed || 0));
  ctx.save(); ctx.translate(x, y); if (st.dir < 0) ctx.scale(-1, 1);
  const wing = (far) => {
    ctx.beginPath(); ctx.moveTo(-s * 0.1, 0);
    const tipY = -flap * s * 0.7 * (far ? 0.8 : 1);
    if (a.type === "bat") { ctx.lineTo(-s * 0.3, tipY); ctx.lineTo(-s * 0.15, tipY * 0.4 + s * 0.1); ctx.lineTo(-s * 0.45, tipY * 0.6 + s * 0.1); ctx.lineTo(s * 0.1, s * 0.05); }
    else ctx.quadraticCurveTo(-s * 0.25, tipY * 0.8, -s * 0.5, tipY), ctx.quadraticCurveTo(-s * 0.2, tipY * 0.2 + s * 0.08, s * 0.12, s * 0.02);
    ctx.closePath(); paint(ctx, far ? shade(col, -0.25) : shade(col, 0.08), ow);
  };
  wing(true);
  ellipse(ctx, 0, 0, s * 0.32, s * 0.13); paint(ctx, col, ow);
  ellipse(ctx, s * 0.3, -s * 0.06, s * 0.12, s * 0.11); paint(ctx, col, ow);
  if (a.type !== "bat") { ctx.beginPath(); ctx.moveTo(s * 0.4, -s * 0.08); ctx.lineTo(s * 0.52, -s * 0.03); ctx.lineTo(s * 0.4, -s * 0.0); ctx.closePath(); paint(ctx, a.type === "parrot" ? "#d63a2a" : "#e3a22a", ow * 0.6); ctx.beginPath(); ctx.moveTo(-s * 0.3, 0); ctx.lineTo(-s * 0.5, -s * 0.06); ctx.lineTo(-s * 0.5, s * 0.08); ctx.closePath(); paint(ctx, col, ow); }
  ellipse(ctx, s * 0.33, -s * 0.08, s * 0.03, s * 0.03); ctx.fillStyle = a.type === "bat" ? "#e33" : "#111"; ctx.fill();
  wing(false);
  ctx.restore();
}
