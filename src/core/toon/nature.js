// Ped-paudhe, jhaadi, phool, ghaas, chattan — hawa me halke jhoolte
import { paint, ellipse, limb, shade, rng, softShadow } from "./util.js";

export const PLANTS = {
  neem:   { h: 7.5, col: "#4f9a3e" }, mango: { h: 7, col: "#2f7a36" }, banyan: { h: 9, col: "#3e8a3a" },
  pine:   { h: 9, col: "#2c6b4a" }, palm: { h: 9, col: "#4e9a3c" }, bamboo: { h: 7, col: "#7fb24a" },
  tree:   { h: 6, col: "#5aa645" }, tree_big: { h: 8, col: "#3f8a3a" }, tree_small: { h: 4.5, col: "#5aa645" },
  bush:   { h: 1.1, col: "#4f9a3e" }, fern: { h: 1.0, col: "#3f9a4a" }, grass: { h: 0.45, col: "#5fae46" },
  flower: { h: 0.6, col: "#e2523b" }, flowers: { h: 0.6, col: "#e2523b" }, rock: { h: 0.8, col: "#8d8a86" },
  cactus: { h: 2.2, col: "#5a9a4a" }, tree_dead: { h: 6.5, col: "#5a4a38" }, banana: { h: 4, col: "#6cb24a" }, jungle_tree: { h: 12, col: "#2e7a3a" },
};
export function isPlant(k) { return !!PLANTS[k]; }

// k: type, ppm: pixel per meter, t: samay, seed
export function drawPlant(ctx, k, x, y, ppm, t = 0, seed = 1, o = {}) {
  const P = PLANTS[k] || PLANTS.tree;
  const H = (o.h || P.h) * ppm * (o.scale || 1);
  // RAAT — ped/paudhe gehere (pehle din ka bright green raat me bhi rehta tha)
  const base = o.color || P.col;
  const col = o.night ? shade(base, -0.62) : base;
  const ow = Math.max(1, H * 0.006 + 0.8);
  const r = rng(seed);
  const sway = Math.sin(t * 1.3 + seed) * 0.02 + Math.sin(t * 2.7 + seed * 2) * 0.008;
  ctx.save(); ctx.translate(x, y);
  if (o.flip) ctx.scale(-1, 1);
  switch (k) {
    case "palm": return palm(ctx, H, col, ow, sway, r), ctx.restore();
    case "pine": return pine(ctx, H, col, ow, sway), ctx.restore();
    case "bamboo": return bamboo(ctx, H, col, ow, sway, r), ctx.restore();
    case "banana": return banana(ctx, H, col, ow, sway, r), ctx.restore();
    case "bush": return bush(ctx, H, col, ow, r, sway), ctx.restore();
    case "fern": return fern(ctx, H, col, ow, sway, r), ctx.restore();
    case "grass": return grass(ctx, H, col, sway, r), ctx.restore();
    case "flower": case "flowers": return flowers(ctx, H, o.color, ow, sway, r), ctx.restore();
    case "rock": return rock(ctx, H, col, ow, r), ctx.restore();
    case "cactus": return cactus(ctx, H, col, ow), ctx.restore();
    default: return roundTree(ctx, k, H, col, ow, sway, r), ctx.restore();
  }
}

function roundTree(ctx, k, H, col, ow, sway, r) {
  const wide = k === "banyan" ? 1.5 : k === "mango" ? 1.05 : k === "jungle_tree" ? 0.8 : 0.9;
  const trunkH = H * (k === "jungle_tree" ? 0.62 : 0.45), tw = H * (k === "banyan" ? 0.09 : 0.06);
  const trunk = "#7a5236";
  softShadow(ctx, 0, 0, H * 0.32 * wide, H * 0.035, 0.22);
  // tana
  ctx.beginPath(); ctx.moveTo(-tw * 0.9, 0); ctx.quadraticCurveTo(-tw * 0.5, -trunkH * 0.5, -tw * 0.45, -trunkH);
  ctx.lineTo(tw * 0.45, -trunkH); ctx.quadraticCurveTo(tw * 0.5, -trunkH * 0.5, tw * 0.9, 0); ctx.closePath(); paint(ctx, trunk, ow);
  limb(ctx, [[0, -trunkH * 0.75], [H * 0.12 * wide, -trunkH * 1.05]], tw * 0.45, trunk, ow);
  limb(ctx, [[0, -trunkH * 0.65], [-H * 0.13 * wide, -trunkH * 1.0]], tw * 0.45, trunk, ow);
  if (k === "banyan") { ctx.strokeStyle = shade(trunk, -0.1); ctx.lineWidth = Math.max(1, tw * 0.12); for (let i = 0; i < 9; i++) { const rx = (r() - 0.5) * H * 1.0; ctx.beginPath(); ctx.moveTo(rx, -H * 0.62); ctx.lineTo(rx + Math.sin(i) * 3, -r() * H * 0.2); ctx.stroke(); } }
  // patte — gucche
  ctx.save(); ctx.translate(0, -trunkH); ctx.rotate(sway); ctx.translate(0, trunkH);
  const cy = -H * 0.68, R = H * 0.3;
  const blobs = [];
  const n = k === "jungle_tree" ? 9 : 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    blobs.push([Math.cos(a) * R * 0.75 * wide, cy + Math.sin(a) * R * 0.55, R * (0.5 + r() * 0.2)]);
  }
  blobs.push([0, cy - R * 0.25, R * 0.7]);
  for (const [bx, by, br] of blobs) { ellipse(ctx, bx, by, br * wide * 0.9, br); paint(ctx, null, ow * 2.2); }
  for (const [bx, by, br] of blobs) { ellipse(ctx, bx, by, br * wide * 0.9, br); ctx.fillStyle = col; ctx.fill(); }
  ctx.fillStyle = shade(col, 0.18);
  for (const [bx, by, br] of blobs.slice(0, 4)) { ellipse(ctx, bx - br * 0.2, by - br * 0.3, br * 0.5 * wide, br * 0.4); ctx.fill(); }
  ctx.fillStyle = shade(col, -0.2);
  for (const [bx, by, br] of blobs.slice(4, 7)) { ellipse(ctx, bx + br * 0.15, by + br * 0.35, br * 0.5 * wide, br * 0.3); ctx.fill(); }
  if (k === "mango") { ctx.fillStyle = "#f2b62c"; for (let i = 0; i < 6; i++) { ellipse(ctx, (r() - 0.5) * R * 1.4, cy + (r() - 0.2) * R * 0.6, H * 0.018, H * 0.024); ctx.fill(); } }
  ctx.restore();
}

function palm(ctx, H, col, ow, sway, r) {
  softShadow(ctx, 0, 0, H * 0.12, H * 0.02, 0.22);
  const top = [H * 0.12, -H * 0.92];
  ctx.strokeStyle = "#2b1d16"; ctx.lineCap = "round";
  limb(ctx, [[0, 0], [H * 0.02, -H * 0.4], [top[0], top[1]]], H * 0.045, "#9a7246", ow);
  ctx.strokeStyle = "#7a5636"; ctx.lineWidth = Math.max(1, H * 0.004);
  for (let i = 1; i < 12; i++) { const k = i / 12, px = H * 0.02 * k * 2 + (top[0] - H * 0.02) * k * k, py = -H * 0.92 * k; ctx.beginPath(); ctx.moveTo(px - H * 0.02, py); ctx.lineTo(px + H * 0.02, py - 2); ctx.stroke(); }
  ctx.save(); ctx.translate(top[0], top[1]); ctx.rotate(sway * 2);
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI + (i / 6) * Math.PI + (r() - 0.5) * 0.2;
    const L = H * (0.32 + r() * 0.08);
    const ex = Math.cos(a) * L, ey = Math.sin(a) * L * 0.5 + L * 0.35;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(ex * 0.5, ey - L * 0.45, ex, ey);
    ctx.quadraticCurveTo(ex * 0.45, ey - L * 0.2, 0, H * 0.02);
    paint(ctx, i % 2 ? col : shade(col, -0.12), ow);
  }
  ctx.fillStyle = "#6b4a2b"; for (const d of [[-6, 6], [6, 8], [0, 12]]) { ellipse(ctx, d[0] * H / 300, d[1] * H / 300, H * 0.03, H * 0.03); paint(ctx, "#6b4a2b", ow); }
  ctx.restore();
}

function pine(ctx, H, col, ow, sway) {
  softShadow(ctx, 0, 0, H * 0.16, H * 0.02, 0.22);
  ctx.fillStyle = "#6b4a2b"; ctx.beginPath(); ctx.rect(-H * 0.025, -H * 0.2, H * 0.05, H * 0.2); paint(ctx, "#6b4a2b", ow);
  ctx.save(); ctx.translate(0, -H * 0.2); ctx.rotate(sway); ctx.translate(0, H * 0.2);
  for (let i = 0; i < 4; i++) {
    const by = -H * 0.15 - i * H * 0.2, w = H * (0.22 - i * 0.04);
    ctx.beginPath(); ctx.moveTo(-w, by); ctx.lineTo(0, by - H * 0.33); ctx.lineTo(w, by); ctx.quadraticCurveTo(0, by + H * 0.04, -w, by);
    paint(ctx, i % 2 ? col : shade(col, 0.1), ow);
  }
  ctx.restore();
}

function bamboo(ctx, H, col, ow, sway, r) {
  for (let i = 0; i < 5; i++) {
    const bx = (i - 2) * H * 0.04, h = H * (0.7 + r() * 0.3), lean = (r() - 0.5) * 0.15 + sway * 2;
    const tip = [bx + Math.sin(lean) * h, -h];
    limb(ctx, [[bx, 0], tip], H * 0.025, shade(col, i % 2 ? 0 : -0.1), ow);
    for (let j = 1; j < 6; j++) { const k = j / 6; ctx.fillStyle = shade(col, -0.35); ctx.fillRect(bx + (tip[0] - bx) * k - H * 0.014, -h * k, H * 0.028, Math.max(1, H * 0.006)); }
    for (let j = 0; j < 3; j++) { const k = 0.6 + j * 0.15, lx = bx + (tip[0] - bx) * k, ly = -h * k; ellipse(ctx, lx + H * 0.05, ly, H * 0.06, H * 0.015, -0.4); paint(ctx, "#5c9a3a", ow * 0.7); }
  }
}

function banana(ctx, H, col, ow, sway, r) {
  limb(ctx, [[0, 0], [0, -H * 0.55]], H * 0.07, "#8aa64a", ow);
  ctx.save(); ctx.translate(0, -H * 0.55); ctx.rotate(sway * 1.5);
  for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.5; ctx.save(); ctx.rotate(a + Math.PI / 2); ellipse(ctx, 0, -H * 0.25, H * 0.09, H * 0.27); paint(ctx, i % 2 ? col : shade(col, -0.12), ow); ctx.restore(); }
  ctx.restore();
}

function bush(ctx, H, col, ow, r, sway) {
  softShadow(ctx, 0, 0, H * 0.9, H * 0.08, 0.2);
  const b = [[-H * 0.5, -H * 0.38, H * 0.42], [H * 0.45, -H * 0.36, H * 0.42], [0, -H * 0.55, H * 0.55], [-H * 0.15, -H * 0.3, H * 0.4], [H * 0.2, -H * 0.3, H * 0.4]];
  ctx.save(); ctx.translate(0, 0); ctx.transform(1, 0, sway * 2, 1, 0, 0);
  for (const [x, y, rr] of b) { ellipse(ctx, x, y, rr, rr * 0.85); paint(ctx, null, ow * 2.2); }
  for (const [x, y, rr] of b) { ellipse(ctx, x, y, rr, rr * 0.85); ctx.fillStyle = col; ctx.fill(); }
  ctx.fillStyle = shade(col, 0.2); ellipse(ctx, -H * 0.1, -H * 0.7, H * 0.25, H * 0.12); ctx.fill();
  if (r() < 0.4) { ctx.fillStyle = r() < 0.5 ? "#f06a8a" : "#f5d33b"; for (let i = 0; i < 5; i++) { ellipse(ctx, (r() - 0.5) * H * 1.4, -H * (0.25 + r() * 0.5), H * 0.05, H * 0.05); ctx.fill(); } }
  ctx.restore();
}

function fern(ctx, H, col, ow, sway, r) {
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.32 + sway * 3;
    const L = H * (0.8 + r() * 0.3);
    const ex = Math.cos(a) * L, ey = Math.sin(a) * L;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(ex * 0.3 - ey * 0.12, ey * 0.6, ex, ey);
    ctx.quadraticCurveTo(ex * 0.3 + ey * 0.12, ey * 0.6, 0, 0); paint(ctx, i % 2 ? col : shade(col, -0.15), ow * 0.8);
  }
}

function grass(ctx, H, col, sway, r) {
  ctx.strokeStyle = col; ctx.lineCap = "round"; ctx.lineWidth = Math.max(1, H * 0.06);
  for (let i = 0; i < 7; i++) { const bx = (i - 3) * H * 0.18, h = H * (0.6 + r() * 0.5); ctx.beginPath(); ctx.moveTo(bx, 0); ctx.quadraticCurveTo(bx + sway * 30, -h * 0.6, bx + (i - 3) * H * 0.08 + sway * 40, -h); ctx.stroke(); }
}

function flowers(ctx, H, c, ow, sway, r) {
  const cols = ["#e2523b", "#f5d33b", "#f06a8a", "#ffffff", "#9b59d0", "#ff9a3c"];
  for (let i = 0; i < 5; i++) {
    const bx = (i - 2) * H * 0.35 + (r() - 0.5) * H * 0.2, h = H * (0.6 + r() * 0.5), tip = [bx + sway * 25, -h];
    limb(ctx, [[bx, 0], tip], Math.max(1.2, H * 0.04), "#4f9a3e", 0);
    ellipse(ctx, bx + H * 0.08, -h * 0.4, H * 0.1, H * 0.04, -0.5); ctx.fillStyle = "#4f9a3e"; ctx.fill();
    const fc = c || cols[Math.floor(r() * cols.length)];
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; ellipse(ctx, tip[0] + Math.cos(a) * H * 0.09, tip[1] + Math.sin(a) * H * 0.09, H * 0.08, H * 0.08); paint(ctx, fc, ow * 0.5); }
    ellipse(ctx, tip[0], tip[1], H * 0.06, H * 0.06); ctx.fillStyle = "#f2b62c"; ctx.fill();
  }
}

function rock(ctx, H, col, ow, r) {
  ctx.beginPath(); ctx.moveTo(-H * 0.9, 0); ctx.quadraticCurveTo(-H * 0.85, -H * 0.8, -H * 0.1, -H); ctx.quadraticCurveTo(H * 0.7, -H * 0.9, H * 0.9, 0); ctx.closePath(); paint(ctx, col, ow);
  ctx.fillStyle = shade(col, 0.2); ellipse(ctx, -H * 0.3, -H * 0.7, H * 0.3, H * 0.12, -0.3); ctx.fill();
}

function cactus(ctx, H, col, ow) {
  limb(ctx, [[0, 0], [0, -H]], H * 0.16, col, ow);
  limb(ctx, [[0, -H * 0.45], [H * 0.22, -H * 0.5], [H * 0.22, -H * 0.75]], H * 0.1, col, ow);
  limb(ctx, [[0, -H * 0.6], [-H * 0.2, -H * 0.62], [-H * 0.2, -H * 0.85]], H * 0.09, col, ow);
}
