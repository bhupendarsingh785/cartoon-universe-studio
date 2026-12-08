// Toon engine ke chhote helper — rang, random, outline wali drawing
export const OUTLINE = "#2b1d16";

// seeded random — ek hi seed = har baar wahi scene
export function rng(seed = 1) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  r.pick = (arr) => arr[Math.floor(r() * arr.length) % arr.length];
  r.chance = (p) => r() < p;
  return r;
}

export function hashStr(str) {
  let h = 2166136261;
  for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHex([r, g, b]) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${((c(r) << 16) | (c(g) << 8) | c(b)).toString(16).padStart(6, "0")}`;
}
// amt -1..1 : minus = gehra, plus = halka
export function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const f = (v) => (amt < 0 ? v * (1 + amt) : v + (255 - v) * amt);
  return rgbToHex([f(r), f(g), f(b)]);
}
export function mix(a, b, k) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex([A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k]);
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => k * k * (3 - 2 * k);

// fill + outline ek saath
export function paint(ctx, fill, ow, outline = OUTLINE) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (ow > 0) { ctx.lineWidth = ow; ctx.strokeStyle = outline; ctx.lineJoin = "round"; ctx.stroke(); }
}

export function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
}
export function rrect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y); ctx.lineTo(x + w - rr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr); ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr); ctx.quadraticCurveTo(x, y, x + rr, y); ctx.closePath();
}
export function poly(ctx, pts) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

// haath/pair jaise mote ang — pehle outline, phir rang (jod me darar nahi)
export function limb(ctx, pts, w, color, ow) {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); };
  if (ow > 0) { path(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = w + ow * 2; ctx.stroke(); }
  path(); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
}

// 2-haddi IK: kulha (hx,hy) se pair (fx,fy), ghutna kis taraf mude (bend=+1 aage)
export function ik2(hx, hy, fx, fy, l1, l2, bend = 1) {
  let dx = fx - hx, dy = fy - hy;
  let d = Math.hypot(dx, dy);
  const max = (l1 + l2) * 0.999;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; fx = hx + dx; fy = hy + dy; }
  d = Math.max(d, Math.abs(l1 - l2) + 0.01);
  const a = Math.atan2(dy, dx);
  const cosB = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const b = Math.acos(cosB);
  // screen me y neeche badhta hai; bend=+1 => ghutna +x taraf
  const k1 = a - b, k2 = a + b;
  const p1 = [hx + Math.cos(k1) * l1, hy + Math.sin(k1) * l1];
  const p2 = [hx + Math.cos(k2) * l1, hy + Math.sin(k2) * l1];
  const knee = (p1[0] - p2[0]) * bend > 0 ? p1 : p2;
  return { knee, foot: [fx, fy] };
}

export function softShadow(ctx, x, y, rx, ry, a = 0.28) {
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = "#000";
  ellipse(ctx, x, y, rx, ry); ctx.fill(); ctx.restore();
}
