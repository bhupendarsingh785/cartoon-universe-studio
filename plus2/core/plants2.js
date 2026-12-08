// PLUS2 — naye ped-paudhe. Har ped ki pehchaan wali banawat:
// peepal (dil-aakaar patte, chaudi chhatri), gulmohar (laal phool, chhatri jaisa phailav), amaltas (peele latakte gucche),
// ashok (patla lamba khamba jaisa), saal/sagwan (seedha tana, bade patte), jungle giant (jad ke parde/buttress + belein),
// ganna, gehun, dhaan, surajmukhi, gulab, tulsi chaura, kamal, kumudini patte, sarkande (reeds), kukurmutte, latthe, deemak ka teela, ghaas
import { OL, fillStroke, splinePath, taperedPath, hash, shade, ell, shadowEll } from "./geom.js";

export const PLANTS2 = {
  peepal: 12, gulmohar: 9, amaltas: 8, ashoka: 10, sal: 18, teak: 14, giant: 26, coconut2: 12, bamboo2: 10,
  sugarcane: 2.6, wheat: 1.0, paddy: 0.8, sunflower: 1.8, rose: 1.0, tulsi: 1.3, lotus: 0.5, lilypad: 0.1,
  reeds: 1.6, mushroom: 0.15, log: 0.6, termite: 1.4, hedge: 1.1, potted: 0.9, fern2: 1.0, vine: 6, stone: 0.5, boulder: 1.6,
};
export const isPlant2 = (k) => k in PLANTS2;

// blob-chhatri: kai gol gucche, ek outline (aage-peeche ki chhaya ke saath)
function canopy(ctx, cx, cy, R, wide, col, ow, seed, n = 9, flowers = null) {
  const bl = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + hash(seed + i) * 0.4; bl.push([cx + Math.cos(a) * R * 0.62 * wide, cy + Math.sin(a) * R * 0.42, R * (0.42 + hash(seed * 3 + i) * 0.2)]); }
  bl.push([cx, cy - R * 0.2, R * 0.6]); bl.push([cx - R * 0.3 * wide, cy - R * 0.1, R * 0.5]); bl.push([cx + R * 0.3 * wide, cy, R * 0.5]);
  for (const [x, y, r] of bl) { ell(ctx, x, y, r * wide * 0.85, r); ctx.lineWidth = ow * 2.2; ctx.strokeStyle = OL; ctx.stroke(); }
  for (const [x, y, r] of bl) { ell(ctx, x, y, r * wide * 0.85, r); ctx.fillStyle = col; ctx.fill(); }
  ctx.fillStyle = shade(col, -0.18); for (const [x, y, r] of bl.slice(0, Math.ceil(n / 2))) { ell(ctx, x + r * 0.15, y + r * 0.35, r * 0.6 * wide, r * 0.32); ctx.fill(); }
  ctx.fillStyle = shade(col, 0.16); for (const [x, y, r] of bl.slice(-3)) { ell(ctx, x - r * 0.25, y - r * 0.3, r * 0.45 * wide, r * 0.3); ctx.fill(); }
  if (flowers) { ctx.fillStyle = flowers; for (let i = 0; i < 40; i++) { const a = hash(seed * 7 + i) * Math.PI * 2, rr = Math.sqrt(hash(seed * 11 + i)) * R; ell(ctx, cx + Math.cos(a) * rr * wide * 0.9, cy + Math.sin(a) * rr * 0.6, R * 0.05, R * 0.045); ctx.fill(); } }
}
function trunk(ctx, h, w, col, ow, bends = 0) {
  ctx.beginPath(); ctx.moveTo(-w * 0.75, 0); ctx.quadraticCurveTo(-w * 0.45 + bends, -h * 0.5, -w * 0.4 + bends * 1.5, -h);
  ctx.lineTo(w * 0.4 + bends * 1.5, -h); ctx.quadraticCurveTo(w * 0.45 + bends, -h * 0.5, w * 0.75, 0); ctx.closePath(); fillStroke(ctx, col, ow);
  ctx.strokeStyle = shade(col, -0.25); ctx.lineWidth = Math.max(1, ow * 0.5);
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-w * 0.2 + i * w * 0.15, -h * 0.1); ctx.quadraticCurveTo(-w * 0.25 + i * w * 0.15 + bends, -h * 0.5, -w * 0.18 + i * w * 0.12 + bends * 1.4, -h * 0.85); ctx.stroke(); }
}
const branch = (ctx, pts, w, col, ow) => { taperedPath(ctx, pts, pts.map((_, i) => w * (1 - 0.6 * i / (pts.length - 1)))); fillStroke(ctx, col, ow); };

export function drawPlant2(ctx, k, x, y, ppm, t = 0, seed = 1, o = {}) {
  if (!(k in PLANTS2)) return false;
  const H = PLANTS2[k] * ppm * (o.scale || 1), ow = Math.max(1, Math.min(3, H * 0.006 + 0.8));
  const sway = Math.sin(t * 1.2 + seed) * 0.015 + Math.sin(t * 2.6 + seed * 2) * 0.006 + (o.lean || 0);
  const R = (i) => hash(seed * 3.7 + i);
  ctx.save(); ctx.translate(x, y); if (o.flip) ctx.scale(-1, 1);
  const bark = "#6e4a30";
  switch (k) {
    case "peepal": {
      shadowEll(ctx, 0, 0, H * 0.4, H * 0.03, 0.2);
      trunk(ctx, H * 0.42, H * 0.09, "#8a7560", ow);
      branch(ctx, [[0, -H * 0.38], [H * 0.18, -H * 0.5], [H * 0.3, -H * 0.58]], H * 0.04, "#8a7560", ow);
      branch(ctx, [[0, -H * 0.36], [-H * 0.2, -H * 0.48], [-H * 0.32, -H * 0.55]], H * 0.04, "#8a7560", ow);
      ctx.save(); ctx.translate(0, -H * 0.42); ctx.rotate(sway); ctx.translate(0, H * 0.42);
      canopy(ctx, 0, -H * 0.68, H * 0.34, 1.35, "#4f9a3a", ow, seed, 11);
      // dil-aakaar patte (pehchaan)
      ctx.fillStyle = "#6cb84a"; for (let i = 0; i < 26; i++) { const a = R(i) * Math.PI * 2, rr = Math.sqrt(R(i + 40)) * H * 0.38; const lx = Math.cos(a) * rr * 1.25, ly = -H * 0.68 + Math.sin(a) * rr * 0.55; ctx.save(); ctx.translate(lx, ly); ctx.rotate(Math.sin(t * 3 + i) * 0.3 + 0.4); ctx.beginPath(); ctx.moveTo(0, H * 0.022); ctx.bezierCurveTo(-H * 0.03, 0, -H * 0.012, -H * 0.022, 0, -H * 0.01); ctx.bezierCurveTo(H * 0.012, -H * 0.022, H * 0.03, 0, 0, H * 0.022); ctx.fill(); ctx.restore(); }
      ctx.restore();
      // chabutra (chaupal)
      if (o.platform !== false) { ctx.beginPath(); ctx.rect(-H * 0.2, -H * 0.04, H * 0.4, H * 0.04); fillStroke(ctx, "#d8c8a8", ow); ctx.strokeStyle = "#c0392b"; ctx.lineWidth = Math.max(1, ow); ctx.beginPath(); ctx.moveTo(-H * 0.045, -H * 0.2); ctx.lineTo(H * 0.045, -H * 0.22); ctx.stroke(); }
      break;
    }
    case "gulmohar": case "amaltas": {
      shadowEll(ctx, 0, 0, H * 0.45, H * 0.03, 0.2);
      trunk(ctx, H * 0.4, H * 0.07, "#7a5a44", ow);
      for (const s of [-1, 1]) branch(ctx, [[0, -H * 0.36], [s * H * 0.22, -H * 0.52], [s * H * 0.42, -H * 0.6]], H * 0.035, "#7a5a44", ow);
      ctx.save(); ctx.translate(0, -H * 0.4); ctx.rotate(sway); ctx.translate(0, H * 0.4);
      if (k === "gulmohar") canopy(ctx, 0, -H * 0.66, H * 0.3, 1.7, "#5a9a3a", ow, seed, 12, "#e8401f");
      else {
        canopy(ctx, 0, -H * 0.7, H * 0.28, 1.4, "#6aa64a", ow, seed, 10);
        // amaltas: peele latakte gucche (gravity se seedhe neeche, hawa me jhoolte)
        for (let i = 0; i < 18; i++) { const bx = (R(i) - 0.5) * H * 0.75, by = -H * (0.55 + R(i + 9) * 0.25), L = H * (0.1 + R(i + 3) * 0.08); const sw = Math.sin(t * 2 + i) * L * 0.15; for (let j = 0; j < 7; j++) { const k2 = j / 6; ell(ctx, bx + sw * k2, by + L * k2, H * 0.014 * (1 - k2 * 0.4), H * 0.012); ctx.fillStyle = j % 2 ? "#f6d22a" : "#e9b80f"; ctx.fill(); } }
      }
      ctx.restore();
      if (k === "gulmohar") { ctx.fillStyle = "#e8401f"; for (let i = 0; i < 8; i++) { ell(ctx, (R(i + 70) - 0.5) * H * 0.8, -R(i + 80) * H * 0.02, H * 0.008, H * 0.005); ctx.fill(); } }
      break;
    }
    case "ashoka": {
      shadowEll(ctx, 0, 0, H * 0.1, H * 0.02, 0.2);
      ctx.save(); ctx.rotate(sway * 0.6);
      ctx.beginPath(); ctx.rect(-H * 0.012, -H * 0.15, H * 0.024, H * 0.15); fillStroke(ctx, bark, ow);
      const pts = [[0, -H], [H * 0.08, -H * 0.85], [H * 0.12, -H * 0.6], [H * 0.11, -H * 0.35], [H * 0.06, -H * 0.12], [-H * 0.06, -H * 0.12], [-H * 0.11, -H * 0.35], [-H * 0.12, -H * 0.6], [-H * 0.08, -H * 0.85]];
      ctx.beginPath(); splinePath(ctx, pts, true, 0.5); fillStroke(ctx, "#2f6e2e", ow);
      ctx.strokeStyle = "#245a24"; ctx.lineWidth = Math.max(1, ow * 0.6); for (let i = 0; i < 14; i++) { const yy = -H * (0.15 + i * 0.058), ww = H * 0.1 * Math.sin(Math.PI * (0.1 + i / 15)); ctx.beginPath(); ctx.moveTo(-ww, yy); ctx.quadraticCurveTo(0, yy + H * 0.03, ww, yy); ctx.stroke(); }
      ctx.restore(); break;
    }
    case "sal": case "teak": {
      shadowEll(ctx, 0, 0, H * 0.22, H * 0.02, 0.2);
      trunk(ctx, H * 0.62, H * 0.05, k === "sal" ? "#5a4636" : "#8a6a4c", ow);
      ctx.save(); ctx.translate(0, -H * 0.6); ctx.rotate(sway); ctx.translate(0, H * 0.6);
      if (k === "sal") { canopy(ctx, 0, -H * 0.72, H * 0.17, 1.1, "#3f7a32", ow, seed, 8); canopy(ctx, H * 0.06, -H * 0.88, H * 0.12, 1.0, "#4a8a3a", ow, seed + 5, 7); }
      else { // sagwan: bade chaude patte
        canopy(ctx, 0, -H * 0.76, H * 0.18, 1.3, "#5a8a3a", ow, seed, 8);
        ctx.fillStyle = "#6a9a42"; for (let i = 0; i < 12; i++) { const a = R(i) * Math.PI * 2; ell(ctx, Math.cos(a) * H * 0.16, -H * 0.76 + Math.sin(a) * H * 0.1, H * 0.05, H * 0.035, a); ctx.fill(); ctx.strokeStyle = "#4a7a2a"; ctx.lineWidth = 1; ctx.stroke(); }
      }
      ctx.restore(); break;
    }
    case "giant": {
      // jungle ka vishaal ped: jad ke parde (buttress), mota tana, upar ghani chhatri, latakti belein
      shadowEll(ctx, 0, 0, H * 0.22, H * 0.02, 0.25);
      const tw = H * 0.07, col = "#6a5440";
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * tw * 0.4, -H * 0.18); ctx.quadraticCurveTo(s * tw * 0.8, -H * 0.04, s * tw * 2.2, 0); ctx.lineTo(s * tw * 0.4, 0); ctx.closePath(); fillStroke(ctx, shade(col, -0.08), ow); }
      ctx.beginPath(); ctx.moveTo(0, -H * 0.14); ctx.quadraticCurveTo(tw * 0.3, -H * 0.04, tw * 1.2, 0); ctx.lineTo(-tw * 0.2, 0); ctx.closePath(); fillStroke(ctx, shade(col, 0.06), ow);
      trunk(ctx, H * 0.7, tw, col, ow);
      ctx.save(); ctx.translate(0, -H * 0.7); ctx.rotate(sway * 0.7); ctx.translate(0, H * 0.7);
      for (const s of [-1, 1]) branch(ctx, [[0, -H * 0.66], [s * H * 0.12, -H * 0.76], [s * H * 0.22, -H * 0.8]], H * 0.03, col, ow);
      canopy(ctx, 0, -H * 0.84, H * 0.18, 1.6, "#2f6a30", ow, seed, 12);
      // belein
      for (let i = 0; i < 5; i++) { const bx = (R(i) - 0.5) * H * 0.45, L = H * (0.2 + R(i + 5) * 0.3); const sw = Math.sin(t * 1.3 + i) * H * 0.008; ctx.strokeStyle = "#3a5a2a"; ctx.lineWidth = Math.max(1.5, H * 0.004); ctx.beginPath(); ctx.moveTo(bx, -H * 0.76); ctx.quadraticCurveTo(bx + sw, -H * 0.76 + L * 0.5, bx + sw * 2, -H * 0.76 + L); ctx.stroke(); ctx.fillStyle = "#4a8a3a"; for (let j = 1; j < 6; j++) { ell(ctx, bx + sw * 2 * j / 6 + (j % 2 ? 4 : -4), -H * 0.76 + L * j / 6, H * 0.008, H * 0.005, j % 2 ? 0.6 : -0.6); ctx.fill(); } }
      ctx.restore(); break;
    }
    case "coconut2": {
      // jhuka hua naariyal — tana patla, chhalle, upar patte + naariyal
      shadowEll(ctx, H * 0.1, 0, H * 0.1, H * 0.015, 0.2);
      const top = [H * 0.22 + sway * H * 0.3, -H * 0.95];
      const pts = [[0, 0], [H * 0.02, -H * 0.3], [H * 0.09, -H * 0.62], top];
      taperedPath(ctx, pts, [H * 0.045, H * 0.04, H * 0.035, H * 0.03]); fillStroke(ctx, "#9a7a52", ow);
      ctx.strokeStyle = "#7a5a36"; ctx.lineWidth = Math.max(1, ow * 0.6); for (let i = 1; i < 14; i++) { const k2 = i / 14; const px = k2 < 0.5 ? H * 0.04 * k2 : H * 0.02 + (top[0] - H * 0.02) * (k2 - 0.3) * 1.4, py = -H * 0.95 * k2; ctx.beginPath(); ctx.moveTo(px - H * 0.02, py); ctx.lineTo(px + H * 0.02, py + 2); ctx.stroke(); }
      ctx.save(); ctx.translate(top[0], top[1]);
      for (let i = 0; i < 9; i++) { const a = -Math.PI + (i / 8) * Math.PI + (R(i) - 0.5) * 0.25 + Math.sin(t * 1.5 + i) * 0.04; const L = H * (0.3 + R(i + 9) * 0.08); const ex = Math.cos(a) * L, ey = Math.sin(a) * L * 0.45 + L * 0.42; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(ex * 0.5, ey - L * 0.5, ex, ey); ctx.quadraticCurveTo(ex * 0.45, ey - L * 0.25, 0, H * 0.02); fillStroke(ctx, i % 2 ? "#4f9a3c" : "#3e8030", ow); ctx.strokeStyle = "#2e6a24"; ctx.lineWidth = 1; for (let j = 1; j < 8; j++) { const k2 = j / 8; const qx = ex * k2, qy = (ey - L * 0.5 * Math.sin(Math.PI * k2) * 0.9) * k2; ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(qx + Math.cos(a + 1.4) * H * 0.03, qy + H * 0.03); ctx.stroke(); } }
      for (const [dx, dy] of [[-0.02, 0.03], [0.02, 0.035], [0, 0.055]]) { ell(ctx, dx * H, dy * H, H * 0.024, H * 0.026); fillStroke(ctx, "#5a7a2a", ow); }
      ctx.restore(); break;
    }
    case "bamboo2": {
      for (let i = 0; i < 9; i++) {
        const bx = (i - 4) * H * 0.025 + (R(i) - 0.5) * H * 0.02, h = H * (0.6 + R(i + 3) * 0.4), lean = (R(i + 6) - 0.5) * 0.2 + sway * 2;
        const tip = [bx + Math.sin(lean) * h, -h * Math.cos(lean)];
        taperedPath(ctx, [[bx, 0], [(bx + tip[0]) / 2, tip[1] / 2], tip], [H * 0.022, H * 0.018, H * 0.012]); fillStroke(ctx, i % 2 ? "#8ab04a" : "#7aa03a", ow * 0.8);
        for (let j = 1; j < 8; j++) { const k2 = j / 8; ctx.fillStyle = "#5a7a2a"; ctx.fillRect(bx + (tip[0] - bx) * k2 - H * 0.012, tip[1] * k2, H * 0.024, Math.max(1, H * 0.004)); }
        for (let j = 0; j < 4; j++) { const k2 = 0.55 + j * 0.12, lx = bx + (tip[0] - bx) * k2, ly = tip[1] * k2; for (const s of [-1, 1]) { ell(ctx, lx + s * H * 0.045, ly + H * 0.01, H * 0.045, H * 0.01, s * 0.5 + Math.sin(t * 2 + i + j) * 0.1); fillStroke(ctx, "#5c9a3a", ow * 0.5); } }
      }
      break;
    }
    case "sugarcane": case "wheat": case "paddy": {
      const n = k === "sugarcane" ? 10 : 18, col = k === "sugarcane" ? "#8a9a4a" : k === "wheat" ? "#d8b84a" : "#6ab04a";
      for (let i = 0; i < n; i++) {
        const bx = (i - n / 2) * H * (k === "sugarcane" ? 0.06 : 0.04), h = H * (0.75 + R(i) * 0.25), lean = sway * 3 + (R(i + 20) - 0.5) * 0.15;
        const tip = [bx + Math.sin(lean) * h, -h];
        ctx.strokeStyle = k === "sugarcane" ? "#7a6a3a" : col; ctx.lineWidth = k === "sugarcane" ? Math.max(2, H * 0.025) : Math.max(1, H * 0.012);
        ctx.beginPath(); ctx.moveTo(bx, 0); ctx.quadraticCurveTo(bx, -h * 0.5, tip[0], tip[1]); ctx.stroke();
        if (k === "sugarcane") { for (let j = 0; j < 4; j++) { const s = j % 2 ? 1 : -1; ctx.strokeStyle = "#6a9a3a"; ctx.lineWidth = Math.max(1.5, H * 0.01); ctx.beginPath(); ctx.moveTo(tip[0] * 0.9 + bx * 0.1, tip[1] * (0.6 + j * 0.1)); ctx.quadraticCurveTo(tip[0] + s * H * 0.12, tip[1] * (0.7 + j * 0.1), tip[0] + s * H * 0.18, tip[1] * (0.5 + j * 0.1)); ctx.stroke(); } }
        else if (k === "wheat") { ell(ctx, tip[0], tip[1] - H * 0.06, H * 0.018, H * 0.07, lean); fillStroke(ctx, "#e8c45a", ow * 0.5); }
        else { ctx.strokeStyle = "#5aa03a"; ctx.lineWidth = Math.max(1, H * 0.01); ctx.beginPath(); ctx.moveTo(bx, -h * 0.3); ctx.quadraticCurveTo(bx + H * 0.1, -h * 0.6, bx + H * 0.15, -h * 0.5); ctx.stroke(); }
      }
      break;
    }
    case "sunflower": {
      for (let i = 0; i < 3; i++) {
        const bx = (i - 1) * H * 0.25, h = H * (0.8 + R(i) * 0.2), hx = bx + sway * 30;
        ctx.strokeStyle = "#4a8a2a"; ctx.lineWidth = Math.max(2, H * 0.03); ctx.beginPath(); ctx.moveTo(bx, 0); ctx.quadraticCurveTo(bx, -h * 0.6, hx, -h); ctx.stroke();
        for (const s of [-1, 1]) { ell(ctx, bx + s * H * 0.08, -h * 0.45, H * 0.08, H * 0.035, s * 0.4); fillStroke(ctx, "#5a9a3a", ow * 0.6); }
        for (let j = 0; j < 14; j++) { const a = (j / 14) * Math.PI * 2; ell(ctx, hx + Math.cos(a) * H * 0.09, -h + Math.sin(a) * H * 0.09, H * 0.05, H * 0.022, a); fillStroke(ctx, "#f6c71a", ow * 0.5); }
        ell(ctx, hx, -h, H * 0.07, H * 0.07); fillStroke(ctx, "#6a4020", ow * 0.6);
      }
      break;
    }
    case "rose": case "hedge": {
      const pts = [[-H * 0.8, 0], [-H * 0.85, -H * 0.5], [-H * 0.4, -H * 0.95], [H * 0.2, -H], [H * 0.8, -H * 0.6], [H * 0.85, 0]];
      ctx.beginPath(); splinePath(ctx, pts, true, 0.5); fillStroke(ctx, k === "hedge" ? "#3f7a32" : "#4a8a3a", ow);
      ctx.fillStyle = shade(k === "hedge" ? "#3f7a32" : "#4a8a3a", 0.15); for (let i = 0; i < 10; i++) { ell(ctx, (R(i) - 0.5) * H * 1.3, -R(i + 4) * H * 0.85, H * 0.08, H * 0.05); ctx.fill(); }
      if (k === "rose") for (let i = 0; i < 7; i++) { const fx = (R(i + 10) - 0.5) * H * 1.3, fy = -H * (0.25 + R(i + 20) * 0.6); ell(ctx, fx, fy, H * 0.07, H * 0.065); fillStroke(ctx, ["#d81b3c", "#f06a8a", "#fff0f0"][i % 3], ow * 0.6); ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(fx, fy, H * 0.03, 0, Math.PI * 1.5); ctx.stroke(); }
      break;
    }
    case "tulsi": {
      // tulsi chaura: chaukor chabutra + paudha
      ctx.beginPath(); ctx.rect(-H * 0.25, -H * 0.45, H * 0.5, H * 0.45); fillStroke(ctx, "#e8d8b8", ow);
      ctx.beginPath(); ctx.rect(-H * 0.29, -H * 0.5, H * 0.58, H * 0.06); fillStroke(ctx, "#d8c098", ow);
      ctx.fillStyle = "#c0392b"; ctx.beginPath(); ctx.arc(0, -H * 0.25, H * 0.06, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.25 + sway * 2; const L = H * (0.35 + R(i) * 0.15); ctx.strokeStyle = "#4a6a2a"; ctx.lineWidth = Math.max(1, H * 0.015); ctx.beginPath(); ctx.moveTo(0, -H * 0.5); ctx.lineTo(Math.cos(a) * L, -H * 0.5 + Math.sin(a) * L); ctx.stroke(); for (let j = 1; j < 4; j++) { ell(ctx, Math.cos(a) * L * j / 4 + 3, -H * 0.5 + Math.sin(a) * L * j / 4, H * 0.03, H * 0.018, a); ctx.fillStyle = "#3e7a2a"; ctx.fill(); } }
      break;
    }
    case "lotus": case "lilypad": {
      // paani par: patta + kamal (dheere hilta)
      const bob = Math.sin(t * 1.4 + seed) * H * 0.04;
      for (let i = 0; i < 3; i++) { const px = (i - 1) * H * 0.9 + R(i) * H * 0.3, py = (R(i + 3) - 0.5) * H * 0.2; ctx.beginPath(); ctx.ellipse(px, py + bob, H * 0.42, H * 0.12, 0, 0.2, Math.PI * 2 - 0.2); ctx.lineTo(px, py + bob); ctx.closePath(); fillStroke(ctx, i % 2 ? "#4a9a3a" : "#3e8a32", ow * 0.7); }
      if (k === "lotus") { const fy = -H * 0.25 + bob; for (let j = 0; j < 7; j++) { const a = -Math.PI / 2 + (j - 3) * 0.32; ctx.save(); ctx.translate(0, fy + H * 0.15); ctx.rotate(a + Math.PI / 2); ell(ctx, 0, -H * 0.2, H * 0.07, H * 0.2); fillStroke(ctx, j % 2 ? "#f49ab8" : "#f8b8cc", ow * 0.6); ctx.restore(); } ell(ctx, 0, fy + H * 0.05, H * 0.06, H * 0.04); ctx.fillStyle = "#f2c94c"; ctx.fill(); }
      break;
    }
    case "reeds": {
      for (let i = 0; i < 12; i++) { const bx = (i - 6) * H * 0.05, h = H * (0.6 + R(i) * 0.4), lean = sway * 4 + (R(i + 9) - 0.5) * 0.25, tip = [bx + Math.sin(lean) * h, -h * Math.cos(lean)]; ctx.strokeStyle = "#6a8a3a"; ctx.lineWidth = Math.max(1, H * 0.018); ctx.beginPath(); ctx.moveTo(bx, 0); ctx.quadraticCurveTo(bx, -h * 0.5, tip[0], tip[1]); ctx.stroke(); if (i % 3 === 0) { ell(ctx, tip[0], tip[1] + H * 0.08, H * 0.025, H * 0.09, lean); fillStroke(ctx, "#7a4a2a", ow * 0.5); } }
      break;
    }
    case "mushroom": {
      for (let i = 0; i < 3; i++) { const bx = (i - 1) * H * 1.2, s = 0.7 + R(i) * 0.5; ctx.beginPath(); ctx.rect(bx - H * 0.15 * s, -H * 0.6 * s, H * 0.3 * s, H * 0.6 * s); fillStroke(ctx, "#f2ead8", ow * 0.6); ctx.beginPath(); ctx.ellipse(bx, -H * 0.6 * s, H * 0.55 * s, H * 0.4 * s, 0, Math.PI, 0); ctx.closePath(); fillStroke(ctx, i % 2 ? "#c0392b" : "#b5784a", ow * 0.6); if (i % 2) { ctx.fillStyle = "#fff"; for (let j = 0; j < 3; j++) { ell(ctx, bx + (j - 1) * H * 0.22 * s, -H * 0.8 * s, H * 0.06 * s, H * 0.05 * s); ctx.fill(); } } }
      break;
    }
    case "log": {
      ctx.beginPath(); ctx.rect(-H * 2.2, -H, H * 4.4, H); fillStroke(ctx, "#6a4a30", ow);
      ell(ctx, H * 2.2, -H / 2, H * 0.3, H * 0.5); fillStroke(ctx, "#c8a070", ow); ctx.strokeStyle = "#8a6a40"; ctx.lineWidth = 1; for (let i = 1; i < 3; i++) { ell(ctx, H * 2.2, -H / 2, H * 0.1 * i, H * 0.16 * i); ctx.stroke(); }
      ctx.fillStyle = "#5a8a3a"; for (let i = 0; i < 6; i++) { ell(ctx, -H * 1.8 + i * H * 0.7, -H, H * 0.25, H * 0.1); ctx.fill(); }
      break;
    }
    case "termite": {
      ctx.beginPath(); ctx.moveTo(-H * 0.4, 0); ctx.quadraticCurveTo(-H * 0.35, -H * 0.6, -H * 0.08, -H); ctx.lineTo(H * 0.05, -H * 0.85); ctx.quadraticCurveTo(H * 0.25, -H * 0.5, H * 0.45, 0); ctx.closePath(); fillStroke(ctx, "#b8784a", ow);
      ctx.strokeStyle = "#9a5a30"; ctx.lineWidth = 1; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-H * 0.3 + i * H * 0.12, -H * 0.05); ctx.lineTo(-H * 0.2 + i * H * 0.08, -H * 0.5); ctx.stroke(); }
      break;
    }
    case "potted": {
      ctx.beginPath(); ctx.moveTo(-H * 0.2, -H * 0.4); ctx.lineTo(H * 0.2, -H * 0.4); ctx.lineTo(H * 0.15, 0); ctx.lineTo(-H * 0.15, 0); ctx.closePath(); fillStroke(ctx, "#b8653a", ow);
      canopy(ctx, 0, -H * 0.62, H * 0.22, 1.0, "#4a9a3a", ow, seed, 6);
      break;
    }
    case "fern2": {
      for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.3 + sway * 3, L = H * (0.8 + R(i) * 0.3); const pts = []; for (let j = 0; j <= 6; j++) { const k2 = j / 6; pts.push([Math.cos(a + k2 * 0.5 * Math.sign(i - 4)) * L * k2, Math.sin(a) * L * k2 + L * k2 * k2 * 0.3]); } ctx.strokeStyle = "#2e6a2a"; ctx.lineWidth = Math.max(1, H * 0.02); ctx.beginPath(); ctx.moveTo(0, 0); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.stroke(); for (let j = 1; j < 6; j++) for (const s of [-1, 1]) { ell(ctx, pts[j][0] + s * H * 0.05, pts[j][1], H * 0.06, H * 0.02, a + s * 0.8); ctx.fillStyle = i % 2 ? "#3f9a4a" : "#358a3e"; ctx.fill(); } }
      break;
    }
    case "stone": case "boulder": {
      const pts = [[-H * 1.0, 0], [-H * 0.9, -H * 0.55], [-H * 0.4, -H * 0.95], [H * 0.2, -H], [H * 0.75, -H * 0.6], [H * 0.95, 0]];
      ctx.beginPath(); splinePath(ctx, pts, true, 0.5); fillStroke(ctx, o.color || "#8f8a84", ow);
      ctx.fillStyle = "rgba(255,255,255,0.18)"; ell(ctx, -H * 0.3, -H * 0.7, H * 0.3, H * 0.12, -0.3); ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.12)"; ell(ctx, H * 0.3, -H * 0.2, H * 0.5, H * 0.15); ctx.fill();
      if (k === "boulder") { ctx.fillStyle = "#6a9a4a"; ell(ctx, -H * 0.5, -H * 0.62, H * 0.25, H * 0.08, -0.4); ctx.fill(); }
      break;
    }
  }
  ctx.restore();
  return true;
}

// upar latakti belein (ghane jungle ki aage wali parat)
export function drawVinesFront(ctx, camX, t, night, seed, W = 1280) {
  const col = night ? "#123018" : "#2a5e2c", leaf = night ? "#18401f" : "#3f8a3a";
  for (let i = 0; i < 14; i++) {
    const wx = hash(seed + i) * 2600, x = ((wx - camX * 1.1) % 2600 + 2600) % 2600 - 200, L = 120 + hash(seed + i * 3) * 260;
    const sw = Math.sin(t * 1.1 + i) * 8;
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, -5); ctx.bezierCurveTo(x + sw * 0.3, L * 0.3, x + sw, L * 0.7, x + sw * 1.4, L); ctx.stroke();
    ctx.fillStyle = leaf; for (let k = 14; k < L; k += 18) { const kk = k / L; ell(ctx, x + sw * kk * 1.4 + (k % 36 ? 8 : -8), k, 10, 5, k % 36 ? 0.6 : -0.6); ctx.fill(); }
  }
  ctx.fillStyle = col;
  for (let i = 0; i < 30; i++) { const wx = hash(seed * 2 + i) * 2600, x = ((wx - camX * 1.1) % 2600 + 2600) % 2600 - 200; ell(ctx, x, hash(i) * 30 - 10, 60 + hash(i * 5) * 70, 30 + hash(i * 7) * 30); ctx.fill(); }
}
