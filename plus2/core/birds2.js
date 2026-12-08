// PLUS2 — panchhi: kauva, myna, gauraiya, kabootar, tota, kingfisher, bagula (egret), saras, cheel, ullu, batakh, maina
// Udaan ki physics: chhote panchhi tez pankh (10-14/sec) + "bounding" (pankh band karke uchhalna),
// kauva = flap + glide, saras/bagula = dheere gehre pankh, cheel = garam hawa (thermal) me gol chakkar, kam pankh.
import { OL, fillStroke, splinePath, hash, shade, ell, shadowEll } from "./geom.js";

export const BIRDS2 = {
  crow:     { s: 0.45, body: "#22232a", wing: "#16171c", head: "#3a3b44", beak: "#1a1a1a", leg: "#1a1a1a", flapHz: 4, glide: 0.4 },
  myna:     { s: 0.25, body: "#5a3a2a", wing: "#2a1a14", head: "#1a1412", beak: "#f2c11b", leg: "#f2c11b", flapHz: 9, patch: "#f2c11b", white: true },
  sparrow:  { s: 0.15, body: "#9a7050", wing: "#6a4a30", head: "#7a6a5a", beak: "#3a2a20", leg: "#c8a080", flapHz: 13, bound: true },
  pigeon:   { s: 0.32, body: "#8f96a8", wing: "#7a8294", head: "#6a7488", beak: "#3a3a40", leg: "#d86a6a", flapHz: 6, neck: "#5aa08a" },
  parrot:   { s: 0.3, body: "#2fae4a", wing: "#1f8a38", head: "#3ac25a", beak: "#d8302a", leg: "#8a8a8a", flapHz: 8, ring: "#1a1a1a", longTail: true },
  kingfisher:{ s: 0.22, body: "#1f8ad8", wing: "#1a6ab8", head: "#7a3a20", beak: "#d8302a", leg: "#d8302a", flapHz: 12, white: true, bigBeak: true },
  egret:    { s: 0.9, body: "#f8f8f4", wing: "#ececea", head: "#f8f8f4", beak: "#f2c11b", leg: "#2a2a2a", flapHz: 2.5, longLeg: true, longNeck: true },
  saras:    { s: 1.5, body: "#b8bcc4", wing: "#9aa0aa", head: "#d8302a", beak: "#5a5a5a", leg: "#d88a8a", flapHz: 2, longLeg: true, longNeck: true },
  kite:     { s: 1.1, body: "#7a5236", wing: "#5a3a24", head: "#9a7a5a", beak: "#2a2a2a", leg: "#e3b23c", flapHz: 2, soar: true, forkTail: true },
  owl:      { s: 0.4, body: "#9a7a5a", wing: "#7a5a3a", head: "#a8885a", beak: "#e3b23c", leg: "#c8a070", flapHz: 4, owl: true },
  duck:     { s: 0.45, body: "#f4f1ea", wing: "#e0dcd2", head: "#f4f1ea", beak: "#f0a22a", leg: "#f0a22a", flapHz: 6, duck: true },
  peahen:   { s: 0.8, body: "#7a6a4a", wing: "#6a5a3a", head: "#3a6a5a", beak: "#6a5a4a", leg: "#8a8a8a", flapHz: 4, crest: true },
};
export const isBird2 = (k) => !!BIRDS2[k];

// ek panchhi: pose = "fly" | "perch" | "walk" | "peck" | "stand" | "swim"; flap 0..1 chakra; dir
export function drawBird2(ctx, k, x, y, ppm, o = {}) {
  const B = BIRDS2[k]; if (!B) return;
  const s = B.s * ppm * (o.scale || 1), ow = Math.max(0.8, Math.min(2.2, s * 0.03));
  const pose = o.pose || "perch", t = o.t || 0, seed = o.seed || 1;
  ctx.save(); ctx.translate(x, y); if ((o.dir || 1) < 0) ctx.scale(-1, 1);
  const legL = B.longLeg ? s * 0.55 : s * 0.12;
  const neckL = B.longNeck ? s * 0.42 : 0;
  if (pose === "fly") {
    const ph = o.flap ?? (t * B.flapHz + seed) % 1;
    const glide = o.glide || 0;
    const wa = glide ? -0.15 : Math.sin(ph * Math.PI * 2);       // pankh ka kon
    const span = s * (B.soar ? 1.35 : B.longNeck ? 1.1 : 0.85);
    const wing = (far) => {
      // chauda pankh: aage ki mazboot dhaar, peeche pankhon ki "ungliyan" (bade panchhi), nok tak patla
      const k = far ? 0.85 : 1, tipY = -wa * span * 0.95 * k, tipX = -s * 0.05 + (far ? -s * 0.05 : 0);
      const chord = s * (B.soar || B.longNeck ? 0.34 : 0.26);
      ctx.beginPath(); ctx.moveTo(s * 0.12, -s * 0.03);
      ctx.quadraticCurveTo(s * 0.1, tipY * 0.55 - s * 0.04 * Math.sign(-wa || 1), tipX + s * 0.06, tipY);
      const fingers = B.soar || B.longNeck ? 5 : 3;
      for (let i = 1; i <= fingers; i++) { const f = i / fingers; const fx = tipX + s * 0.06 - f * chord, fy = tipY * (1 - f * 0.45); ctx.lineTo(fx + chord * 0.12, fy + (tipY > 0 ? -1 : 1) * s * 0.03); ctx.lineTo(fx, fy); }
      ctx.quadraticCurveTo(-s * 0.2, tipY * 0.3, -s * 0.16, s * 0.03); ctx.closePath();
      fillStroke(ctx, far ? shade(B.wing, -0.2) : B.wing, ow);
      if (!far) { ctx.strokeStyle = shade(B.wing, -0.3); ctx.lineWidth = Math.max(0.6, ow * 0.5); ctx.beginPath(); ctx.moveTo(s * 0.08, tipY * 0.35); ctx.lineTo(-s * 0.12, tipY * 0.3); ctx.stroke(); }
    };
    wing(true);
    // sharir: lamba, gardan aage, pair peeche (bagule ke)
    if (B.longLeg) { ctx.strokeStyle = B.leg; ctx.lineWidth = Math.max(1, s * 0.025); ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.04); ctx.lineTo(-s * 0.75, s * 0.08); ctx.stroke(); }
    ell(ctx, 0, 0, s * 0.3, s * 0.11); fillStroke(ctx, B.body, ow);
    const tail = B.forkTail ? [[-s * 0.25, -s * 0.03], [-s * 0.52, -s * 0.09], [-s * 0.45, 0], [-s * 0.52, s * 0.09], [-s * 0.25, s * 0.04]] : [[-s * 0.25, -s * 0.04], [-s * (B.longTail ? 0.65 : 0.42), 0], [-s * 0.25, s * 0.05]];
    ctx.beginPath(); ctx.moveTo(tail[0][0], tail[0][1]); for (const p of tail.slice(1)) ctx.lineTo(p[0], p[1]); ctx.closePath(); fillStroke(ctx, B.wing, ow);
    const hx = s * 0.3 + neckL * 0.9, hy = -s * 0.02;
    if (neckL) { ctx.strokeStyle = OL; ctx.lineWidth = s * 0.09 + ow * 2; ctx.beginPath(); ctx.moveTo(s * 0.2, 0); ctx.lineTo(hx, hy); ctx.stroke(); ctx.strokeStyle = B.body; ctx.lineWidth = s * 0.09; ctx.stroke(); }
    head(ctx, B, hx, hy, s, ow, false, t, seed);
    wing(false);
    ctx.restore(); return;
  }
  // ---- baitha/chalta/chugta
  const peck = pose === "peck" ? Math.pow(Math.max(0, Math.sin(t * 3 + seed)), 4) : 0;
  const step = pose === "walk" ? Math.sin(t * 8 + seed) : 0;
  const swim = pose === "swim";
  if (!swim) {
    shadowEll(ctx, 0, 0, s * 0.25, s * 0.04, 0.2);
    ctx.strokeStyle = B.leg; ctx.lineWidth = Math.max(1, s * (B.longLeg ? 0.03 : 0.04)); ctx.lineCap = "round";
    for (const ph of [0, 1]) { const sw = (ph ? -step : step) * s * 0.06; ctx.beginPath(); ctx.moveTo(s * 0.02, -legL); ctx.lineTo(sw, 0); ctx.lineTo(sw + s * 0.06, 0); ctx.stroke(); }
  }
  ctx.translate(0, swim ? Math.sin(t * 1.5 + seed) * s * 0.02 : -legL);
  const bodyTilt = pose === "peck" ? peck * 0.5 : B.owl ? -1.2 : B.longLeg ? -0.25 : -0.35;
  ctx.save(); ctx.rotate(bodyTilt);
  // poonchh
  ctx.beginPath(); ctx.moveTo(-s * 0.18, -s * 0.12); ctx.lineTo(-s * (B.longTail ? 0.6 : B.duck ? 0.32 : 0.42), -s * (B.duck ? 0.2 : 0.06)); ctx.lineTo(-s * 0.2, -s * 0.02); ctx.closePath(); fillStroke(ctx, B.wing, ow);
  if (swim) { ctx.beginPath(); ctx.ellipse(0, -s * 0.1, s * 0.32, s * 0.14, 0, 0, Math.PI * 2); fillStroke(ctx, B.body, ow); }
  else { ell(ctx, 0, -s * 0.13, s * (B.owl ? 0.2 : 0.26), s * (B.owl ? 0.22 : 0.14)); fillStroke(ctx, B.body, ow); }
  // pankh (band)
  ell(ctx, -s * 0.05, -s * 0.14, s * 0.18, s * 0.08, 0.1); fillStroke(ctx, B.wing, ow * 0.8);
  if (B.white) { ell(ctx, -s * 0.02, -s * 0.12, s * 0.05, s * 0.03); ctx.fillStyle = "#ffffff"; ctx.fill(); }
  ctx.restore();
  // gardan + sir
  let hx = s * 0.22, hy = -s * 0.26;
  if (B.longNeck) { const nx = s * 0.18 + (pose === "peck" ? s * 0.3 * peck : 0), ny = -s * 0.2 - neckL * (1 - peck * 1.6); ctx.strokeStyle = OL; ctx.lineWidth = s * 0.08 + ow * 2; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(s * 0.15, -s * 0.18); ctx.quadraticCurveTo(s * 0.05, ny * 0.6, nx, ny); ctx.stroke(); ctx.strokeStyle = B.body; ctx.lineWidth = s * 0.08; ctx.stroke(); hx = nx + s * 0.04; hy = ny; }
  if (B.owl) { hx = s * 0.05; hy = -s * 0.38; }
  if (pose === "peck" && !B.longNeck) { hx += peck * s * 0.12; hy += peck * s * 0.22; }
  head(ctx, B, hx, hy, s, ow, ((t + seed) % 3.3) < 0.12, t, seed, pose === "peck" ? peck : 0);
  ctx.restore();
}

function head(ctx, B, x, y, s, ow, blink, t, seed, down = 0) {
  const r = s * (B.owl ? 0.17 : B.longNeck ? 0.08 : 0.11);
  if (B.crest) for (let i = 0; i < 3; i++) { ctx.strokeStyle = B.head; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x - r * 0.3 + i * r * 0.3, y - r * 2); ctx.stroke(); }
  ell(ctx, x, y, r, r * 0.95); fillStroke(ctx, B.head, ow);
  if (B.neck) { ell(ctx, x - r * 0.6, y + r * 0.8, r * 0.7, r * 0.5); ctx.fillStyle = B.neck; ctx.fill(); }
  if (B.ring) { ctx.strokeStyle = B.ring; ctx.lineWidth = Math.max(1, r * 0.2); ctx.beginPath(); ctx.arc(x, y, r * 1.0, 0.6, 2.2); ctx.stroke(); }
  if (B.patch) { ell(ctx, x + r * 0.35, y + r * 0.05, r * 0.35, r * 0.3); ctx.fillStyle = B.patch; ctx.fill(); }
  // chonch
  const bl = B.longNeck ? r * 2.8 : B.bigBeak ? r * 2.2 : B.duck ? r * 1.3 : r * 1.1;
  const bw = B.duck ? r * 0.5 : r * 0.35;
  ctx.save(); ctx.translate(x + r * 0.8, y + r * 0.1); ctx.rotate(down * 0.6 + (B.kite || B.soar || B.owl ? 0.5 : 0));
  ctx.beginPath(); ctx.moveTo(0, -bw); ctx.lineTo(bl, B.soar || B.owl ? bw * 0.6 : 0); ctx.lineTo(0, bw); ctx.closePath(); fillStroke(ctx, B.beak, ow * 0.7);
  ctx.restore();
  if (B.owl) { for (const dx of [-0.4, 0.45]) { ell(ctx, x + r * dx, y - r * 0.1, r * 0.32, r * 0.32); fillStroke(ctx, "#f2c11b", ow * 0.6); ell(ctx, x + r * dx, y - r * 0.1, r * 0.15, r * 0.15); ctx.fillStyle = "#111"; ctx.fill(); } return; }
  if (blink) { ctx.strokeStyle = OL; ctx.lineWidth = ow; ctx.beginPath(); ctx.moveTo(x + r * 0.1, y - r * 0.15); ctx.lineTo(x + r * 0.55, y - r * 0.15); ctx.stroke(); }
  else { ell(ctx, x + r * 0.35, y - r * 0.15, r * 0.22, r * 0.22); ctx.fillStyle = "#fff"; ctx.fill(); ell(ctx, x + r * 0.4, y - r * 0.15, r * 0.13, r * 0.13); ctx.fillStyle = "#111"; ctx.fill(); }
}

// ---------------- jhund / vyavhaar (samay ka formula — har frame deterministic)
// door ke panchhi: asli jhund door se aise dikhte hain — gehri silhouette, "M" jaise mude pankh
// (kandhe se upar, kalai se neeche mud kar), lambi gardan aage aur pair peeche (saras/bagula)
export function drawFarBird(ctx, k, x, y, size, flap, dir, color = "#3c3f48") {
  const B = BIRDS2[k] || BIRDS2.crow, a = Math.sin(flap * Math.PI * 2);   // +1 = pankh upar, -1 = neeche
  ctx.save(); ctx.translate(x, y); if (dir < 0) ctx.scale(-1, 1);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = "round"; ctx.lineJoin = "round";
  const sp = size * 0.62, tipY = -a * size * 0.38, elbY = -a * size * 0.12 - size * 0.08;
  // "M" pankh: kandha -> kohni (upar) -> nok; neeche jaate waqt nok neeche
  ctx.lineWidth = Math.max(1.2, size * 0.09);
  ctx.beginPath();
  ctx.moveTo(-sp, tipY); ctx.quadraticCurveTo(-sp * 0.5, elbY - size * 0.12, 0, size * 0.02);
  ctx.quadraticCurveTo(sp * 0.5, elbY - size * 0.12, sp, tipY);
  ctx.stroke();
  // sharir + (saras/bagula) lambi gardan aage, pair peeche
  ctx.lineWidth = Math.max(1, size * 0.06);
  ctx.beginPath();
  if (B.longNeck) { ctx.moveTo(-size * 0.5, size * 0.06); ctx.lineTo(size * 0.45, 0); } else { ctx.moveTo(-size * 0.16, size * 0.03); ctx.lineTo(size * 0.18, 0); }
  ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, size * 0.03, size * 0.14, size * 0.055, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
// V-aakaar jhund (saras/bagule): netaa aage, baaki peeche dono taraf; har panchhi ka pankh thoda alag samay par
export function drawFlockV(ctx, k, cx, cy, n, ppm, t, dir, seed, color) {
  const size = BIRDS2[k].s * ppm * 1.3, gap = size * 1.25;
  for (let i = 0; i < n; i++) {
    const row = Math.ceil(i / 2), side = i === 0 ? 0 : (i % 2 ? 1 : -1);
    const x = cx - dir * row * gap, y = cy + side * row * gap * 0.32 + Math.sin(t * 1.3 + i * 1.7) * size * 0.08;
    drawFarBird(ctx, k, x, y, size, (t * BIRDS2[k].flapHz * 0.8 + i * 0.13 + hash(seed + i) * 0.2) % 1, dir, color);
  }
}
// cheel: thermal me gol chakkar, kabhi kabhi do-teen pankh
export function kitePos(t, cx, cy, R, seed) {
  const a = t * 0.35 + seed; return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R * 0.35, dir: -Math.sin(a) >= 0 ? 1 : -1, flap: ((t + seed) % 6) < 0.8 };
}
// baitha panchhi jo kabhi ud jaye aur laut aaye: perch -> fly away -> fly back
export function perchState(t, seed) {
  const per = 9 + hash(seed) * 6, u = ((t + hash(seed * 3) * per) % per);
  if (u < per - 2.6) return { mode: hash(seed * 7) < 0.5 ? "perch" : "peck", off: [0, 0] };
  const v = u - (per - 2.6); // 0..2.6: ud ke jaana aur aana
  const k = v < 1.3 ? v / 1.3 : (2.6 - v) / 1.3;
  return { mode: "fly", off: [k * 180 * (hash(seed * 5) < 0.5 ? 1 : -1), -k * 90 + Math.sin(k * Math.PI) * -40], dir: v < 1.3 ? (hash(seed * 5) < 0.5 ? 1 : -1) : (hash(seed * 5) < 0.5 ? -1 : 1) };
}
