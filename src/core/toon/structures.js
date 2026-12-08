// Imaratein aur gaadiyan — cartoon outline style, raat me khidkiyan jalti hain
import { paint, ellipse, rrect, poly, limb, shade, rng, softShadow, mix } from "./util.js";

// w,h meter me
export const BUILDING_TYPES = {
  hut:       { w: 4.5, h: 3.4 }, house: { w: 6, h: 5.5 }, shop: { w: 5, h: 4.6 }, school: { w: 12, h: 7 },
  hospital:  { w: 13, h: 10 }, temple: { w: 6, h: 9.5 }, tower: { w: 9, h: 42 }, apartment: { w: 10, h: 22 },
  factory:   { w: 14, h: 8 }, station: { w: 16, h: 6.5 }, haveli: { w: 10, h: 10 }, mosque: { w: 12, h: 13 },
  hill_house:{ w: 6, h: 6.5 }, fort: { w: 18, h: 14 }, office: { w: 11, h: 28 }, mall: { w: 18, h: 12 },
  beach_house: { w: 6, h: 5 }, stall: { w: 3.2, h: 3 }, well: { w: 1.8, h: 1.2 }, bus_stop: { w: 4, h: 3 },
};
export function isBuilding(k) { return !!BUILDING_TYPES[k]; }

const WALLS = ["#f2d7a6", "#e8b48c", "#cfe3e8", "#f5e6c8", "#e7c1c9", "#d5e8c4", "#f0cf8f", "#d9d3f0", "#f6efe2", "#c9dcf2"];
const ROOFS = ["#b5453a", "#8a4a32", "#3f6c8a", "#5a7a3a", "#8b2f2f", "#6b5040"];

// lights: raat ke liye roshni list (khidkiyan)
export function drawBuilding(ctx, k, x, y, ppm, o = {}, lights = null) {
  const B = BUILDING_TYPES[k] || BUILDING_TYPES.house;
  const r = rng(o.seed || 7);
  const w = (o.w || B.w) * ppm * (o.scale || 1), h = (o.h || B.h) * ppm * (o.scale || 1);
  const ow = Math.max(1, Math.min(3, ppm * 0.03 + 0.6));
  const wall = o.color || r.pick(WALLS), roof = o.roof || r.pick(ROOFS);
  const lit = o.night ? (o.litChance ?? 0.55) : 0;
  ctx.save(); ctx.translate(x, y);
  if (o.flip) ctx.scale(-1, 1);
  softShadow(ctx, 0, 0, w * 0.55, Math.max(3, h * 0.03), 0.2);
  const win = (wx, wy, ww, wh, shutters = true) => {
    rrect(ctx, wx, wy, ww, wh, Math.min(ww, wh) * 0.1);
    const on = r() < lit;
    paint(ctx, on ? "#ffd27a" : "#8fc3e0", ow * 0.8);
    if (!on) { ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(wx + ww * 0.12, wy + wh * 0.1, ww * 0.18, wh * 0.6); }
    ctx.strokeStyle = shade(wall, -0.5); ctx.lineWidth = Math.max(1, ow * 0.6);
    ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.stroke();
    if (shutters && ww > 6) { ctx.fillStyle = shade(roof, 0.1); ctx.fillRect(wx - ww * 0.22, wy, ww * 0.18, wh); ctx.fillRect(wx + ww * 1.04, wy, ww * 0.18, wh); }
    if (on && lights) { const m = ctx.getTransform(); lights.push({ x: m.e + (wx + ww / 2) * m.a, y: m.f + (wy + wh / 2) * m.d, r: Math.max(ww, wh) * 1.6 * Math.abs(m.a) }); }
  };
  const door = (dx, dw, dh, col = shade(roof, -0.15)) => { rrect(ctx, dx - dw / 2, -dh, dw, dh, dw * 0.12); paint(ctx, col, ow); ellipse(ctx, dx + dw * 0.3, -dh * 0.5, Math.max(1, dw * 0.06), Math.max(1, dw * 0.06)); ctx.fillStyle = "#f2c94c"; ctx.fill(); };

  switch (k) {
    case "hut": {
      rrect(ctx, -w * 0.42, -h * 0.6, w * 0.84, h * 0.6, 3); paint(ctx, o.color || "#c9925a", ow);
      ctx.strokeStyle = "#9c6a3a"; ctx.lineWidth = Math.max(1, ow * 0.6);
      for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-w * 0.42, -h * 0.6 + i * h * 0.1); ctx.lineTo(w * 0.42, -h * 0.6 + i * h * 0.1); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-w * 0.58, -h * 0.55); ctx.quadraticCurveTo(-w * 0.2, -h * 1.05, 0, -h); ctx.quadraticCurveTo(w * 0.2, -h * 1.05, w * 0.58, -h * 0.55); ctx.closePath(); paint(ctx, "#d8b25c", ow);
      ctx.strokeStyle = "#b08a3a"; for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * w * 0.12, -h * 0.57); ctx.lineTo(i * w * 0.04, -h * 0.95); ctx.stroke(); }
      door(-w * 0.1, w * 0.2, h * 0.42, "#5a3a22"); win(w * 0.14, -h * 0.45, w * 0.16, h * 0.16, false);
      break;
    }
    case "house": case "beach_house": case "hill_house": {
      const bh = h * 0.65;
      rrect(ctx, -w / 2, -bh, w, bh, 2); paint(ctx, wall, ow);
      ctx.beginPath(); ctx.moveTo(-w * 0.58, -bh + 2); ctx.lineTo(-w * 0.2, -h); ctx.lineTo(w * 0.2, -h); ctx.lineTo(w * 0.58, -bh + 2); ctx.closePath(); paint(ctx, roof, ow);
      ctx.strokeStyle = shade(roof, -0.25); ctx.lineWidth = Math.max(1, ow * 0.5); for (let i = 1; i < 4; i++) { const yy = -bh - (h - bh) * i / 4; const xx = w * 0.58 - (w * 0.38) * i / 4; ctx.beginPath(); ctx.moveTo(-xx, yy); ctx.lineTo(xx, yy); ctx.stroke(); }
      door(0, w * 0.18, bh * 0.55); win(-w * 0.36, -bh * 0.7, w * 0.16, bh * 0.3); win(w * 0.2, -bh * 0.7, w * 0.16, bh * 0.3);
      if (k === "hill_house") { rrect(ctx, w * 0.25, -h * 1.02, w * 0.08, h * 0.22, 1); paint(ctx, "#8a8a8a", ow); }
      if (k === "beach_house") { ctx.fillStyle = shade(wall, -0.1); for (let i = 0; i < 7; i++) ctx.fillRect(-w / 2 + i * w / 7, -bh * 0.12, w / 14, bh * 0.12); }
      break;
    }
    case "shop": case "stall": {
      const bh = h * 0.85;
      rrect(ctx, -w / 2, -bh, w, bh, 2); paint(ctx, wall, ow);
      rrect(ctx, -w * 0.52, -h, w * 1.04, h * 0.2, 2); paint(ctx, roof, ow);
      ctx.fillStyle = "#fff"; ctx.fillRect(-w * 0.35, -h * 0.94, w * 0.7, h * 0.08);
      // dhaariyon wala tirpal
      const aw = w * 1.1, ay = -bh * 0.78;
      for (let i = 0; i < 8; i++) { poly(ctx, [[-aw / 2 + i * aw / 8, ay], [-aw / 2 + (i + 1) * aw / 8, ay], [-aw / 2 + (i + 1) * aw / 8, ay + h * 0.12], [-aw / 2 + i * aw / 8, ay + h * 0.12]]); paint(ctx, i % 2 ? "#fff" : o.awning || r.pick(["#e2523b", "#2e6fb5", "#3c9a5f", "#e0a526"]), ow * 0.5); }
      rrect(ctx, -w * 0.42, ay + h * 0.14, w * 0.84, bh * 0.55, 2); paint(ctx, "#5a3a26", ow);
      // saman
      const goods = ["#e2523b", "#f5d33b", "#3c9a5f", "#ff9a3c", "#9b59d0", "#f06a8a"];
      for (let i = 0; i < 8; i++) { ellipse(ctx, -w * 0.33 + (i % 4) * w * 0.22, ay + h * 0.28 + Math.floor(i / 4) * h * 0.2, w * 0.07, w * 0.06); paint(ctx, goods[(i + (o.seed || 0)) % goods.length], ow * 0.6); }
      rrect(ctx, -w * 0.5, -h * 0.2, w, h * 0.2, 2); paint(ctx, "#a0703f", ow);
      if (lights && o.night) { const m = ctx.getTransform(); lights.push({ x: m.e, y: m.f + ay * m.d + h * 0.3 * m.d, r: w * 0.9 * m.a, warm: true }); }
      break;
    }
    case "tower": case "office": case "apartment": {
      const glass = k !== "apartment";
      rrect(ctx, -w / 2, -h, w, h, 2); paint(ctx, glass ? (o.color || r.pick(["#8fb8d8", "#a9c7de", "#7aa6c8", "#b9cfe0", "#9cb4c8"])) : wall, ow);
      const cols = glass ? 5 : 4, rows = Math.max(3, Math.floor(h / (ppm * (glass ? 3.2 : 3))));
      const gw = w / cols, gh = h / (rows + 1);
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
        const wx = -w / 2 + j * gw + gw * 0.18, wy = -h + gh * 0.5 + i * gh;
        if (glass) { rrect(ctx, wx, wy, gw * 0.64, gh * 0.6, 1); const on = r() < lit; ctx.fillStyle = on ? "#ffd27a" : shade("#5f8fb5", (i + j) % 3 * 0.08); ctx.fill(); if (on && lights) { const m = ctx.getTransform(); lights.push({ x: m.e + (wx + gw * 0.32) * m.a, y: m.f + (wy + gh * 0.3) * m.d, r: gw * 0.9 * Math.abs(m.a) }); } }
        else { win(wx, wy, gw * 0.64, gh * 0.55, false); ctx.fillStyle = shade(wall, -0.25); ctx.fillRect(wx - gw * 0.1, wy + gh * 0.6, gw * 0.84, Math.max(1, gh * 0.08)); }
      }
      if (glass) { ctx.fillStyle = "rgba(255,255,255,0.18)"; poly(ctx, [[-w / 2, -h], [-w * 0.1, -h], [-w / 2, -h * 0.55]]); ctx.fill(); }
      rrect(ctx, -w * 0.12, -gh * 0.55, w * 0.24, gh * 0.55, 2); paint(ctx, "#4a5a6a", ow);
      if (k === "office") { rrect(ctx, -w * 0.05, -h - h * 0.06, w * 0.1, h * 0.06, 1); paint(ctx, "#8a8f99", ow); }
      break;
    }
    case "temple": {
      rrect(ctx, -w * 0.5, -h * 0.08, w, h * 0.08, 1); paint(ctx, "#d9c7a6", ow);
      rrect(ctx, -w * 0.38, -h * 0.45, w * 0.76, h * 0.37, 2); paint(ctx, o.color || "#f3e2c0", ow);
      ctx.beginPath(); ctx.moveTo(-w * 0.32, -h * 0.45); ctx.quadraticCurveTo(-w * 0.3, -h * 0.8, 0, -h * 0.93); ctx.quadraticCurveTo(w * 0.3, -h * 0.8, w * 0.32, -h * 0.45); ctx.closePath(); paint(ctx, o.roof || "#e8913a", ow);
      ctx.strokeStyle = "#b8661c"; ctx.lineWidth = Math.max(1, ow * 0.6); for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-w * 0.3 + i * w * 0.02, -h * 0.45 - i * h * 0.09); ctx.lineTo(w * 0.3 - i * w * 0.02, -h * 0.45 - i * h * 0.09); ctx.stroke(); }
      limb(ctx, [[0, -h * 0.93], [0, -h * 1.0]], Math.max(2, w * 0.02), "#c8a032", ow * 0.6);
      poly(ctx, [[0, -h], [w * 0.12, -h * 0.97], [0, -h * 0.94]]); paint(ctx, "#ff7a1a", ow * 0.6);
      ctx.beginPath(); ctx.moveTo(-w * 0.12, 0); ctx.lineTo(-w * 0.12, -h * 0.22); ctx.arc(0, -h * 0.22, w * 0.12, Math.PI, 0); ctx.lineTo(w * 0.12, 0); ctx.closePath(); paint(ctx, "#6b3a22", ow);
      for (const s of [-1, 1]) { limb(ctx, [[s * w * 0.3, -h * 0.08], [s * w * 0.3, -h * 0.4]], Math.max(3, w * 0.05), "#fff3dc", ow); }
      break;
    }
    case "mosque": {
      rrect(ctx, -w * 0.4, -h * 0.45, w * 0.8, h * 0.45, 2); paint(ctx, o.color || "#f6efe2", ow);
      ellipse(ctx, 0, -h * 0.5, w * 0.22, h * 0.22); paint(ctx, "#f6efe2", ow);
      ellipse(ctx, 0, -h * 0.47, w * 0.24, h * 0.06); paint(ctx, "#e7dccb", ow);
      limb(ctx, [[0, -h * 0.72], [0, -h * 0.82]], Math.max(2, w * 0.015), "#c8a032", ow * 0.6);
      for (const s of [-1, 1]) {
        rrect(ctx, s * w * 0.45 - w * 0.04, -h * 0.95, w * 0.08, h * 0.95, 2); paint(ctx, "#efe4d2", ow);
        ellipse(ctx, s * w * 0.45, -h * 0.97, w * 0.05, h * 0.05); paint(ctx, "#f6efe2", ow);
        rrect(ctx, s * w * 0.45 - w * 0.06, -h * 0.7, w * 0.12, h * 0.03, 1); paint(ctx, "#e0d2bc", ow);
      }
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * w * 0.22 - w * 0.07, 0); ctx.lineTo(i * w * 0.22 - w * 0.07, -h * 0.2); ctx.arc(i * w * 0.22, -h * 0.2, w * 0.07, Math.PI, 0); ctx.lineTo(i * w * 0.22 + w * 0.07, 0); ctx.closePath(); paint(ctx, i === 0 ? "#6b4a3a" : "#8fc3e0", ow); }
      break;
    }
    case "haveli": case "fort": {
      const sand = o.color || (k === "fort" ? "#d8a05a" : r.pick(["#e9a77a", "#f0c27a", "#e7b38f"]));
      rrect(ctx, -w / 2, -h * 0.9, w, h * 0.9, 1); paint(ctx, sand, ow);
      // kangoore
      for (let i = 0; i < 10; i++) { rrect(ctx, -w / 2 + i * w / 10 + w * 0.01, -h, w * 0.08, h * 0.1, 1); paint(ctx, sand, ow * 0.8); }
      if (k === "fort") for (const s of [-1, 1]) { rrect(ctx, s * w * 0.5 - w * 0.1, -h * 1.05, w * 0.2, h * 1.05, 3); paint(ctx, shade(sand, -0.05), ow); ellipse(ctx, s * w * 0.5, -h * 1.08, w * 0.11, h * 0.06); paint(ctx, "#c7703a", ow); }
      // jharokhe
      const n = k === "fort" ? 3 : 4;
      for (let i = 0; i < n; i++) {
        const cx = -w * 0.32 + i * (w * 0.64 / (n - 1)), cy = -h * 0.62;
        ctx.beginPath(); ctx.moveTo(cx - w * 0.06, cy + h * 0.16); ctx.lineTo(cx - w * 0.06, cy); ctx.arc(cx, cy, w * 0.06, Math.PI, 0); ctx.lineTo(cx + w * 0.06, cy + h * 0.16); ctx.closePath();
        const on = r() < lit; paint(ctx, on ? "#ffd27a" : "#7a4a3a", ow);
        if (on && lights) { const m = ctx.getTransform(); lights.push({ x: m.e + cx * m.a, y: m.f + (cy + h * 0.06) * m.d, r: w * 0.1 * Math.abs(m.a) }); }
        rrect(ctx, cx - w * 0.08, cy + h * 0.16, w * 0.16, h * 0.03, 1); paint(ctx, shade(sand, -0.15), ow);
      }
      ctx.beginPath(); ctx.moveTo(-w * 0.1, 0); ctx.lineTo(-w * 0.1, -h * 0.25); ctx.arc(0, -h * 0.25, w * 0.1, Math.PI, 0); ctx.lineTo(w * 0.1, 0); ctx.closePath(); paint(ctx, "#5a3420", ow);
      break;
    }
    case "station": case "school": case "hospital": case "factory": case "mall": {
      rrect(ctx, -w / 2, -h * 0.82, w, h * 0.82, 2); paint(ctx, o.color || (k === "hospital" ? "#f4f6f6" : k === "school" ? "#f2d7a6" : k === "station" ? "#e8c38a" : k === "mall" ? "#dfe8f0" : "#b8b8b4"), ow);
      if (k === "station") { ctx.beginPath(); ctx.moveTo(-w * 0.55, -h * 0.8); ctx.lineTo(0, -h); ctx.lineTo(w * 0.55, -h * 0.8); ctx.closePath(); paint(ctx, "#b5453a", ow); }
      else if (k === "factory") { for (let i = 0; i < 4; i++) { poly(ctx, [[-w / 2 + i * w / 4, -h * 0.82], [-w / 2 + (i + 1) * w / 4, -h * 0.82], [-w / 2 + (i + 1) * w / 4, -h]]); paint(ctx, "#7a7f88", ow); } rrect(ctx, w * 0.3, -h * 1.4, w * 0.07, h * 0.6, 1); paint(ctx, "#8b4a3a", ow); }
      else { rrect(ctx, -w * 0.52, -h * 0.88, w * 1.04, h * 0.07, 1); paint(ctx, k === "hospital" ? "#2e86c1" : k === "mall" ? "#8e4fb3" : "#b5453a", ow); }
      const rows = k === "station" ? 1 : 2, cols = 5;
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { if (j === 2 && i === rows - 1) continue; win(-w * 0.42 + j * w * 0.18, -h * 0.72 + i * h * 0.3, w * 0.1, h * 0.18, false); }
      door(0, w * 0.12, h * 0.32, k === "mall" ? "#7fb2d6" : "#6b4a2b");
      if (k === "hospital") { ctx.fillStyle = "#e23b3b"; ctx.fillRect(-w * 0.03, -h * 0.98, w * 0.06, h * 0.14); ctx.fillRect(-w * 0.07, -h * 0.94, w * 0.14, h * 0.06); }
      if (k === "school") { limb(ctx, [[w * 0.45, -h * 0.88], [w * 0.45, -h * 1.25]], 2, "#555", ow * 0.5); poly(ctx, [[w * 0.45, -h * 1.25], [w * 0.58, -h * 1.21], [w * 0.45, -h * 1.17]]); paint(ctx, "#ff9933", 0); }
      break;
    }
    case "well": {
      rrect(ctx, -w / 2, -h * 0.55, w, h * 0.55, 3); paint(ctx, "#9a9690", ow);
      ctx.strokeStyle = "#6e6a64"; ctx.lineWidth = Math.max(1, ow * 0.6); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-w / 2, -h * 0.15 - i * h * 0.14); ctx.lineTo(w / 2, -h * 0.15 - i * h * 0.14); ctx.stroke(); }
      for (const s of [-1, 1]) limb(ctx, [[s * w * 0.42, -h * 0.55], [s * w * 0.42, -h * 1.5]], Math.max(2, w * 0.06), "#7a5236", ow);
      limb(ctx, [[-w * 0.5, -h * 1.5], [w * 0.5, -h * 1.5]], Math.max(2, w * 0.06), "#7a5236", ow);
      break;
    }
    case "bus_stop": {
      for (const s of [-1, 1]) limb(ctx, [[s * w * 0.45, 0], [s * w * 0.45, -h]], Math.max(2, w * 0.03), "#6a6f78", ow);
      rrect(ctx, -w * 0.55, -h * 1.08, w * 1.1, h * 0.1, 2); paint(ctx, "#2e86c1", ow);
      rrect(ctx, -w * 0.4, -h * 0.42, w * 0.8, h * 0.06, 1); paint(ctx, "#8a6a4a", ow);
      break;
    }
  }
  ctx.restore();
}

// ---------------- gaadiyan ----------------
export const VEHICLES = {
  car: { w: 4.2, h: 1.5 }, auto: { w: 2.8, h: 1.9 }, bus: { w: 10, h: 3.2 }, truck: { w: 8, h: 3.3 },
  scooter: { w: 1.8, h: 1.2 }, bike: { w: 2.0, h: 1.2 }, cycle: { w: 1.7, h: 1.05 }, bullock_cart: { w: 4.5, h: 1.9 },
  train: { w: 22, h: 4 }, boat: { w: 5, h: 1.4 }, taxi: { w: 4.2, h: 1.5 }, tractor: { w: 3.6, h: 2.6 },
};
export function isVehicle(k) { return !!VEHICLES[k]; }

export function drawVehicle(ctx, k, x, y, ppm, o = {}, lights = null) {
  const V = VEHICLES[k] || VEHICLES.car;
  const w = V.w * ppm, h = V.h * ppm, ow = Math.max(1, ppm * 0.03 + 0.6);
  const r = rng(o.seed || 3);
  const col = o.color || (k === "auto" ? "#f2c11b" : k === "taxi" ? "#f2c11b" : k === "bus" ? r.pick(["#e2523b", "#2e86c1", "#3c9a5f"]) : r.pick(["#e2523b", "#2e6fb5", "#f2f2f2", "#3c3c44", "#3c9a5f", "#e0a526", "#8e4fb3", "#c0c6cc"]));
  const spin = o.spin || 0;
  ctx.save(); ctx.translate(x, y); if (o.dir < 0) ctx.scale(-1, 1);
  softShadow(ctx, 0, 0, w * 0.5, h * 0.06, 0.28);
  const wheel = (wx, wr) => {
    ellipse(ctx, wx, -wr, wr, wr); paint(ctx, "#26262c", ow);
    ellipse(ctx, wx, -wr, wr * 0.5, wr * 0.5); paint(ctx, "#b9bec6", ow * 0.6);
    ctx.strokeStyle = "#6a6f78"; ctx.lineWidth = Math.max(1, wr * 0.12);
    for (let i = 0; i < 3; i++) { const a = spin + i * Math.PI * 2 / 3; ctx.beginPath(); ctx.moveTo(wx, -wr); ctx.lineTo(wx + Math.cos(a) * wr * 0.45, -wr + Math.sin(a) * wr * 0.45); ctx.stroke(); }
  };
  const headlight = (hx, hy) => { ellipse(ctx, hx, hy, h * 0.07, h * 0.06); paint(ctx, "#fff3b0", ow * 0.6); if (lights && o.night) { const m = ctx.getTransform(); lights.push({ x: m.e + hx * m.a, y: m.f + hy * m.d, r: h * 0.6, warm: true }); } };
  if (k === "car" || k === "taxi") {
    const wr = h * 0.22;
    ctx.beginPath(); ctx.moveTo(-w * 0.48, -wr * 0.9); ctx.lineTo(-w * 0.5, -h * 0.5); ctx.quadraticCurveTo(-w * 0.48, -h * 0.58, -w * 0.3, -h * 0.6);
    ctx.lineTo(-w * 0.2, -h * 0.95); ctx.lineTo(w * 0.15, -h * 0.95); ctx.lineTo(w * 0.3, -h * 0.6); ctx.quadraticCurveTo(w * 0.5, -h * 0.58, w * 0.5, -h * 0.4); ctx.lineTo(w * 0.48, -wr * 0.9); ctx.closePath(); paint(ctx, col, ow);
    poly(ctx, [[-w * 0.18, -h * 0.88], [-w * 0.02, -h * 0.88], [-w * 0.02, -h * 0.62], [-w * 0.26, -h * 0.62]]); paint(ctx, "#a8d4ee", ow * 0.7);
    poly(ctx, [[w * 0.02, -h * 0.88], [w * 0.13, -h * 0.88], [w * 0.26, -h * 0.62], [w * 0.02, -h * 0.62]]); paint(ctx, "#a8d4ee", ow * 0.7);
    if (k === "taxi") { ctx.fillStyle = "#26262c"; ctx.fillRect(-w * 0.5, -h * 0.5, w, h * 0.06); }
    headlight(w * 0.47, -h * 0.45); ctx.fillStyle = "#d63a2a"; ctx.fillRect(-w * 0.5, -h * 0.48, w * 0.03, h * 0.08);
    wheel(-w * 0.3, wr); wheel(w * 0.3, wr);
  } else if (k === "auto") {
    const wr = h * 0.13;
    ctx.beginPath(); ctx.moveTo(-w * 0.45, -wr); ctx.lineTo(-w * 0.48, -h * 0.85); ctx.quadraticCurveTo(-w * 0.2, -h * 1.02, w * 0.1, -h * 0.98); ctx.quadraticCurveTo(w * 0.42, -h * 0.9, w * 0.47, -h * 0.4); ctx.lineTo(w * 0.42, -wr); ctx.closePath(); paint(ctx, "#2f8a3a", ow);
    ctx.beginPath(); ctx.moveTo(-w * 0.45, -wr); ctx.lineTo(-w * 0.46, -h * 0.5); ctx.lineTo(w * 0.46, -h * 0.5); ctx.lineTo(w * 0.42, -wr); ctx.closePath(); paint(ctx, col, ow);
    poly(ctx, [[-w * 0.38, -h * 0.82], [-w * 0.05, -h * 0.85], [-w * 0.05, -h * 0.52], [-w * 0.38, -h * 0.52]]); paint(ctx, "#2b2b30", ow * 0.6);
    poly(ctx, [[w * 0.18, -h * 0.85], [w * 0.38, -h * 0.75], [w * 0.42, -h * 0.52], [w * 0.18, -h * 0.52]]); paint(ctx, "#a8d4ee", ow * 0.6);
    headlight(w * 0.45, -h * 0.38); wheel(-w * 0.3, wr); wheel(w * 0.32, wr);
  } else if (k === "bus" || k === "truck") {
    const wr = h * 0.15;
    if (k === "bus") {
      rrect(ctx, -w / 2, -h, w, h - wr * 0.8, h * 0.1); paint(ctx, col, ow);
      ctx.fillStyle = "#fff"; ctx.fillRect(-w / 2 + 2, -h * 0.42, w - 4, h * 0.06);
      for (let i = 0; i < 7; i++) { rrect(ctx, -w * 0.46 + i * w * 0.12, -h * 0.88, w * 0.1, h * 0.36, 3); paint(ctx, "#a8d4ee", ow * 0.6); }
      rrect(ctx, w * 0.38, -h * 0.88, w * 0.1, h * 0.5, 3); paint(ctx, "#a8d4ee", ow * 0.6);
    } else {
      rrect(ctx, -w / 2, -h, w * 0.7, h - wr * 0.8, 4); paint(ctx, col, ow);
      ctx.fillStyle = shade(col, -0.2); for (let i = 1; i < 6; i++) ctx.fillRect(-w / 2 + i * w * 0.115, -h * 0.95, 2, h * 0.7);
      rrect(ctx, w * 0.22, -h * 0.78, w * 0.27, h * 0.78 - wr * 0.8, 6); paint(ctx, "#f2a52a", ow);
      rrect(ctx, w * 0.3, -h * 0.7, w * 0.15, h * 0.25, 3); paint(ctx, "#a8d4ee", ow * 0.6);
    }
    headlight(w * 0.48, -h * 0.3);
    wheel(-w * 0.32, wr); wheel(w * 0.32, wr); if (k === "truck") wheel(-w * 0.18, wr);
  } else if (k === "scooter" || k === "bike" || k === "cycle") {
    const wr = h * 0.3;
    if (k === "cycle") {
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, h * 0.06); ctx.lineCap = "round";
      ellipse(ctx, -w * 0.33, -wr, wr, wr); ctx.strokeStyle = "#26262c"; ctx.lineWidth = Math.max(2, h * 0.05); ctx.stroke();
      ellipse(ctx, w * 0.33, -wr, wr, wr); ctx.stroke();
      limb(ctx, [[-w * 0.33, -wr], [-w * 0.05, -wr * 2.1], [w * 0.25, -wr * 2.1], [w * 0.33, -wr]], Math.max(2, h * 0.06), col, ow * 0.5);
      limb(ctx, [[-w * 0.05, -wr * 2.1], [0, -wr], [-w * 0.33, -wr]], Math.max(2, h * 0.06), col, ow * 0.5);
      limb(ctx, [[w * 0.25, -wr * 2.1], [w * 0.22, -wr * 2.5], [w * 0.32, -wr * 2.55]], Math.max(2, h * 0.05), "#333", 0);
    } else {
      wheel(-w * 0.32, wr); wheel(w * 0.32, wr);
      ctx.beginPath(); ctx.moveTo(-w * 0.45, -wr * 1.6); ctx.quadraticCurveTo(-w * 0.2, -wr * 2.3, w * 0.05, -wr * 1.5); ctx.lineTo(w * 0.15, -wr * 1.1); ctx.lineTo(-w * 0.35, -wr * 1.0); ctx.closePath(); paint(ctx, col, ow);
      limb(ctx, [[w * 0.12, -wr * 1.2], [w * 0.28, -wr * 2.6]], Math.max(3, h * 0.08), col, ow);
      limb(ctx, [[w * 0.22, -wr * 2.6], [w * 0.35, -wr * 2.65]], Math.max(2, h * 0.05), "#26262c", 0);
      rrect(ctx, -w * 0.3, -wr * 2.05, w * 0.3, wr * 0.3, 3); paint(ctx, "#2b2b30", ow);
      headlight(w * 0.3, -wr * 2.3);
    }
  } else if (k === "bullock_cart") {
    const wr = h * 0.4;
    poly(ctx, [[-w * 0.5, -h * 0.55], [w * 0.05, -h * 0.55], [w * 0.05, -h * 0.75], [-w * 0.5, -h * 0.75]]); paint(ctx, "#a0703f", ow);
    limb(ctx, [[w * 0.05, -h * 0.6], [w * 0.5, -h * 0.65]], Math.max(2, h * 0.05), "#7a5236", ow);
    ellipse(ctx, -w * 0.22, -wr, wr, wr); ctx.strokeStyle = "#6b4a2b"; ctx.lineWidth = Math.max(3, h * 0.07); ctx.stroke();
    for (let i = 0; i < 4; i++) { const a = spin + i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(-w * 0.22 - Math.cos(a) * wr, -wr - Math.sin(a) * wr); ctx.lineTo(-w * 0.22 + Math.cos(a) * wr, -wr + Math.sin(a) * wr); ctx.lineWidth = Math.max(1, h * 0.03); ctx.stroke(); }
  } else if (k === "train") {
    const wr = h * 0.1, cars = 3, cw = w / cars;
    for (let c = 0; c < cars; c++) {
      const cx = -w / 2 + c * cw;
      rrect(ctx, cx + 3, -h, cw - 6, h - wr * 1.2, h * 0.08); paint(ctx, c === cars - 1 ? "#c0392b" : col, ow);
      ctx.fillStyle = "#f2c94c"; ctx.fillRect(cx + 3, -h * 0.35, cw - 6, h * 0.05);
      for (let i = 0; i < 5; i++) win2(ctx, cx + cw * 0.08 + i * cw * 0.18, -h * 0.85, cw * 0.12, h * 0.3, ow, o.night, lights);
      wheel(cx + cw * 0.2, wr); wheel(cx + cw * 0.8, wr);
    }
    headlight(w * 0.49, -h * 0.5);
  } else if (k === "boat") {
    ctx.beginPath(); ctx.moveTo(-w * 0.5, -h * 0.7); ctx.quadraticCurveTo(-w * 0.3, 0, 0, 0); ctx.quadraticCurveTo(w * 0.3, 0, w * 0.5, -h * 0.7); ctx.closePath(); paint(ctx, col === "#f2f2f2" ? "#8a5a34" : "#8a5a34", ow);
    ctx.fillStyle = "#e2523b"; ctx.fillRect(-w * 0.4, -h * 0.62, w * 0.8, h * 0.08);
  } else if (k === "tractor") {
    ellipse(ctx, -w * 0.28, -h * 0.32, h * 0.32, h * 0.32); paint(ctx, "#26262c", ow);
    rrect(ctx, -w * 0.45, -h * 0.75, w * 0.85, h * 0.35, 4); paint(ctx, "#d63a2a", ow);
    rrect(ctx, -w * 0.42, -h, w * 0.3, h * 0.3, 3); paint(ctx, "#a8d4ee", ow);
    wheel(-w * 0.28, h * 0.32); wheel(w * 0.32, h * 0.18);
  }
  ctx.restore();
}
function win2(ctx, x, y, w, h, ow, night, lights) {
  rrect(ctx, x, y, w, h, 2); paint(ctx, night ? "#ffd27a" : "#a8d4ee", ow * 0.6);
  if (night && lights) { const m = ctx.getTransform(); lights.push({ x: m.e + (x + w / 2) * m.a, y: m.f + (y + h / 2) * m.d, r: w * 1.2 }); }
}
export { mix };
