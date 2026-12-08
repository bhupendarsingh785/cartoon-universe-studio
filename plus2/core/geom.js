// PLUS2 — geometry helpers: smooth spline shapes, tapered limbs, 3-bone legs
export const OL = "#2b1d16";

// Catmull-Rom closed spline (centripetal-ish, tension 0.5) -> canvas path
export function splinePath(ctx, pts, closed = true, tension = 0.5) {
  const n = pts.length;
  if (n < 2) return;
  const P = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  ctx.moveTo(pts[0][0], pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const k = tension / 3 * 2;
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * k / 2, p1[1] + (p2[1] - p0[1]) * k / 2,
      p2[0] - (p3[0] - p1[0]) * k / 2, p2[1] - (p3[1] - p1[1]) * k / 2, p2[0], p2[1]);
  }
  if (closed) ctx.closePath();
}

export function fillStroke(ctx, fill, ow, stroke = OL) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (ow > 0) { ctx.lineWidth = ow; ctx.strokeStyle = stroke; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.stroke(); }
}

// patli hoti taang: joints [[x,y],...], widths [w,...] -> ek hi smooth outline
export function taperedPath(ctx, joints, widths) {
  const L = [], R = [];
  for (let i = 0; i < joints.length; i++) {
    const a = joints[Math.max(0, i - 1)], b = joints[Math.min(joints.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = widths[i] / 2;
    L.push([joints[i][0] - dy * w, joints[i][1] + dx * w]);
    R.push([joints[i][0] + dy * w, joints[i][1] - dx * w]);
  }
  const pts = [...L, ...R.reverse()];
  ctx.beginPath(); splinePath(ctx, pts, true, 0.35);
}

// 2-haddi IK: joint kis taraf mude: bend=+1 => joint +x taraf (screen)
export function ik2(ax, ay, bx, by, l1, l2, bend) {
  let dx = bx - ax, dy = by - ay; let d = Math.hypot(dx, dy);
  const mx = (l1 + l2) * 0.999;
  if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; }
  d = Math.max(d, Math.abs(l1 - l2) + 0.01);
  const base = Math.atan2(dy, dx);
  const c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const g = Math.acos(c);
  const k1 = [ax + Math.cos(base - g) * l1, ay + Math.sin(base - g) * l1];
  const k2 = [ax + Math.cos(base + g) * l1, ay + Math.sin(base + g) * l1];
  const joint = (k1[0] - k2[0]) * bend > 0 ? k1 : k2;
  return { joint, end: [ax + dx, ay + dy] };
}

export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
export const easeInOut = (k) => { k = clamp(k, 0, 1); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
export const easeOut = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
export const easeIn = (k) => Math.pow(clamp(k, 0, 1), 3);
export function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16); let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return `#${((f(r) << 16) | (f(g) << 8) | f(b)).toString(16).padStart(6, "0")}`;
}
export function ell(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); }
export function shadowEll(ctx, x, y, rx, ry, a = 0.25) { ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = "#000"; ell(ctx, x, y, rx, ry); ctx.fill(); ctx.restore(); }
// rotate point around origin
export const rot = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
