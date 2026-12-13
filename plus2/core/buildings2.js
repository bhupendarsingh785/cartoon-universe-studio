// PLUS2 — nayi imaratein (Bharat jaisi): chawl, kirana (Hindi board), chai tapri, dhaba, kachcha ghar (khaprail chhat),
// gaushala, gurudwara, girjaghar, dakshin mandir (gopuram), paani ki tanki, mobile tower, bijli ka khamba,
// thana, daakghar, bank, lighthouse, mahal, ghat ki seedhiyan, lakdi/patthar ka pul, tambu, dukaan-qataar
import { OL, fillStroke, hash, shade, ell, shadowEll } from "./geom.js";

const HF = "'Noto Sans Devanagari','FreeSans','Mangal',sans-serif";
export const BUILD2 = {
  chawl: { w: 14, h: 13 }, kirana: { w: 4.5, h: 4.2 }, chai: { w: 3, h: 3 }, dhaba: { w: 8, h: 4 }, mud_house: { w: 6, h: 4.5 },
  cowshed: { w: 7, h: 3.8 }, gurudwara: { w: 12, h: 13 }, church: { w: 9, h: 14 }, gopuram: { w: 9, h: 18 }, water_tank: { w: 5, h: 16 },
  mobile_tower: { w: 3, h: 26 }, thana: { w: 12, h: 7 }, post_office: { w: 9, h: 6.5 }, bank: { w: 11, h: 9 }, lighthouse: { w: 4, h: 18 },
  palace: { w: 26, h: 16 }, ghat: { w: 16, h: 3 }, bridge_wood: { w: 10, h: 2.4 }, bridge_stone: { w: 14, h: 5 }, tent: { w: 4, h: 2.6 },
  shop_row: { w: 16, h: 9 }, school2: { w: 15, h: 8 }, hospital2: { w: 16, h: 12 },
  // --- jala/khandar makaan (kahani ke liye) ---
  // purana lodge — 2 manzil, toota board, ek jalti khidki (focal point)
  lodge: { w: 13, h: 9.5 },
  mandir: { w: 8, h: 12 },        // shikhara, dhwaja, ghanti
  stall:  { w: 3.2, h: 2.6 },     // bazaar ki chhoti dukaan
  ruined_house: { w: 9, h: 5.5, ruined: true },
  burnt_house:  { w: 8, h: 5, ruined: true, burnt: true },
};
export const isBuilding2 = (k) => !!BUILD2[k];

const SIGNS = ["किराना स्टोर", "चाय", "मिठाई भंडार", "दवाई", "कपड़ा", "मोबाइल", "सब्ज़ी", "जूते", "बर्तन", "हलवाई", "आटा चक्की", "फोटो स्टूडियो"];
const sign = (ctx, txt, x, y, w, h, bg, fg = "#ffffff") => {
  ctx.beginPath(); ctx.rect(x, y, w, h); fillStroke(ctx, bg, Math.max(1, h * 0.06));
  ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  let fs = h * 0.62; ctx.font = `bold ${fs}px ${HF}`;
  while (ctx.measureText(txt).width > w * 0.9 && fs > 4) { fs -= 1; ctx.font = `bold ${fs}px ${HF}`; }
  ctx.fillText(txt, x + w / 2, y + h * 0.55); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
};
const rect = (ctx, x, y, w, h, fill, ow) => { ctx.beginPath(); ctx.rect(x, y, w, h); fillStroke(ctx, fill, ow); };
const poly = (ctx, pts, fill, ow) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]); ctx.closePath(); fillStroke(ctx, fill, ow); };

// o: {seed, night, scale, color, label}
export function drawBuilding2(ctx, k, x, y, ppm, o = {}, lights = null) {
  const B = BUILD2[k]; if (!B) return false;
  const sc = o.scale || 1, w = B.w * ppm * sc, h = B.h * ppm * sc;
  const ow = Math.max(1, Math.min(3, ppm * sc * 0.03 + 0.6)), seed = o.seed || 3;
  const R = (i) => hash(seed * 13.1 + i);
  const lit = o.night ? 0.55 : 0;
  ctx.save(); ctx.translate(x, y);
  shadowEll(ctx, 0, 0, w * 0.55, Math.max(3, h * 0.03), 0.2);
  const win = (wx, wy, ww, wh, i, frame = "#6b4a2b") => {
    const on = R(i + 50) < lit; rect(ctx, wx, wy, ww, wh, on ? "#ffd27a" : "#7fb3d1", ow * 0.7);
    if (!on) { ctx.fillStyle = "rgba(255,255,255,0.3)"; ctx.fillRect(wx + ww * 0.1, wy + wh * 0.1, ww * 0.15, wh * 0.7); }
    ctx.strokeStyle = frame; ctx.lineWidth = Math.max(1, ow * 0.6); ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2); ctx.stroke();
    if (on && lights) { const m = ctx.getTransform(); lights.push({ x: m.e + (wx + ww / 2) * m.a, y: m.f + (wy + wh / 2) * m.d, r: Math.min(70, Math.max(ww, wh) * 1.5 * Math.abs(m.a)) }); }
  };
  const door = (dx, dw, dh, col = "#6b4a2b") => { rect(ctx, dx - dw / 2, -dh, dw, dh, col, ow); ell(ctx, dx + dw * 0.3, -dh * 0.5, Math.max(1, dw * 0.05), Math.max(1, dw * 0.05)); ctx.fillStyle = "#e3b23c"; ctx.fill(); };
  const pal = ["#f2d7a6", "#cfe3e8", "#f5c6a5", "#d5e8c4", "#e7c1c9", "#f0cf8f", "#c9dcf2", "#f6efe2"];
  const wall = o.color || pal[Math.floor(R(1) * pal.length)];
  switch (k) {
    case "chawl": {
      rect(ctx, -w / 2, -h, w, h, wall, ow);
      const fl = 4, fh = h / fl;
      for (let f = 0; f < fl; f++) {
        const fy = -h + f * fh;
        for (let i = 0; i < 5; i++) { const cx = -w / 2 + w * 0.1 + i * w * 0.18; win(cx, fy + fh * 0.18, w * 0.09, fh * 0.42, f * 10 + i); }
        if (f > 0) { // balcony + railing + sukhte kapde
          rect(ctx, -w / 2 - w * 0.02, fy + fh * 0.72, w * 1.04, fh * 0.06, shade(wall, -0.25), ow * 0.8);
          ctx.strokeStyle = "#5a5a62"; ctx.lineWidth = Math.max(1, ow * 0.5); for (let i = 0; i < 24; i++) { const xx = -w / 2 + i * w / 23; ctx.beginPath(); ctx.moveTo(xx, fy + fh * 0.72); ctx.lineTo(xx, fy + fh * 0.6); ctx.stroke(); }
          ctx.beginPath(); ctx.moveTo(-w / 2, fy + fh * 0.6); ctx.lineTo(w / 2, fy + fh * 0.6); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-w * 0.45, fy + fh * 0.12); ctx.lineTo(w * 0.45, fy + fh * 0.14); ctx.stroke();
          const cl = ["#e2523b", "#2e6fb5", "#f5d33b", "#ffffff", "#3c9a5f", "#c2185b"];
          for (let i = 0; i < 6; i++) { if (R(f * 7 + i) < 0.4) continue; const cx = -w * 0.4 + i * w * 0.15; rect(ctx, cx, fy + fh * 0.13, w * 0.05, fh * (0.18 + R(i) * 0.12), cl[(f + i) % cl.length], ow * 0.5); }
        }
      }
      rect(ctx, -w * 0.52, -h - h * 0.02, w * 1.04, h * 0.03, shade(wall, -0.3), ow);
      door(0, w * 0.1, fh * 0.8);
      rect(ctx, w * 0.3, -h - h * 0.12, w * 0.12, h * 0.1, "#5f8fb5", ow); // tanki
      break;
    }
    case "kirana": case "shop_row": {
      const n = k === "shop_row" ? 3 : 1, sw = w / n;
      for (let i = 0; i < n; i++) {
        const sx = -w / 2 + i * sw, c = o.color && n === 1 ? o.color : pal[Math.floor(R(i + 2) * pal.length)];
        if (k === "shop_row") { rect(ctx, sx, -h, sw, h * 0.5, c, ow); for (let j = 0; j < 2; j++) win(sx + sw * 0.15 + j * sw * 0.42, -h + h * 0.1, sw * 0.28, h * 0.25, i * 3 + j); }
        const by = k === "shop_row" ? -h * 0.5 : -h;
        const bh = k === "shop_row" ? h * 0.5 : h;
        rect(ctx, sx, by, sw, bh, shade(c, -0.05), ow);
        sign(ctx, o.label || SIGNS[Math.floor(R(i + 7) * SIGNS.length)], sx + sw * 0.06, by + bh * 0.04, sw * 0.88, bh * 0.2, ["#c0392b", "#1f6fb5", "#2e8b57", "#8e44ad", "#d35400"][Math.floor(R(i + 9) * 5)]);
        // shutter khula + andar saman
        rect(ctx, sx + sw * 0.08, by + bh * 0.3, sw * 0.84, bh * 0.7, "#5a3c28", ow);
        ctx.fillStyle = "#8c8c94"; ctx.fillRect(sx + sw * 0.08, by + bh * 0.3, sw * 0.84, bh * 0.08);
        const goods = ["#e2523b", "#f5d33b", "#3c9a5f", "#ff9a3c", "#9b59d0", "#f06a8a", "#ffffff", "#6b4a2b"];
        for (let r2 = 0; r2 < 3; r2++) { rect(ctx, sx + sw * 0.1, by + bh * (0.45 + r2 * 0.17), sw * 0.8, bh * 0.015, "#3a2a1a", 0); for (let j = 0; j < 6; j++) { const gx = sx + sw * (0.14 + j * 0.12); rect(ctx, gx, by + bh * (0.36 + r2 * 0.17), sw * 0.08, bh * 0.09, goods[(j + r2 + i) % goods.length], ow * 0.4); } }
        // taraazu wali counter
        rect(ctx, sx + sw * 0.05, -bh * 0.22, sw * 0.9, bh * 0.22, "#a0703f", ow);
        if (o.night && lights) { const m = ctx.getTransform(); lights.push({ x: m.e + (sx + sw / 2) * m.a, y: m.f + (by + bh * 0.5) * m.d, r: Math.min(80, sw * 0.7 * Math.abs(m.a)), warm: true }); }
      }
      break;
    }
    case "chai": {
      for (const s of [-1, 1]) rect(ctx, s * w * 0.42 - w * 0.03, -h, w * 0.06, h, "#6b4a2b", ow);
      poly(ctx, [[-w * 0.55, -h * 0.85], [w * 0.55, -h * 0.85], [w * 0.62, -h * 0.7], [-w * 0.62, -h * 0.7]], "#3a7bd5", ow);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? "#ffffff" : "#3a7bd5"; ctx.fillRect(-w * 0.6 + i * w * 0.2, -h * 0.7, w * 0.2, h * 0.08); }
      sign(ctx, o.label || "चाय", -w * 0.3, -h * 1.02, w * 0.6, h * 0.17, "#f5d33b", "#7a1e1e");
      rect(ctx, -w * 0.45, -h * 0.42, w * 0.9, h * 0.42, "#a0703f", ow);
      rect(ctx, -w * 0.2, -h * 0.58, w * 0.18, h * 0.16, "#5a5a62", ow * 0.7); // bhagona
      rect(ctx, w * 0.05, -h * 0.52, w * 0.06, h * 0.1, "#f8f4ea", ow * 0.5); rect(ctx, w * 0.15, -h * 0.52, w * 0.06, h * 0.1, "#f8f4ea", ow * 0.5);
      // bench
      rect(ctx, w * 0.55, -h * 0.22, w * 0.6, h * 0.05, "#8a5a34", ow);
      for (const xx of [0.6, 1.1]) rect(ctx, w * xx - w * 0.02, -h * 0.17, w * 0.04, h * 0.17, "#6b4a2b", ow * 0.6);
      if (o.night && lights) { const m = ctx.getTransform(); lights.push({ x: m.e, y: m.f - h * 0.6 * m.d, r: 70, warm: true, flick: true }); }
      break;
    }
    case "dhaba": {
      rect(ctx, -w / 2, -h * 0.8, w, h * 0.8, "#e9c08a", ow);
      poly(ctx, [[-w * 0.6, -h * 0.78], [w * 0.6, -h * 0.78], [w * 0.5, -h], [-w * 0.5, -h]], "#7a5636", ow);
      sign(ctx, o.label || "शेर-ए-पंजाब ढाबा", -w * 0.38, -h * 0.74, w * 0.76, h * 0.16, "#c0392b");
      for (let i = 0; i < 3; i++) win(-w * 0.38 + i * w * 0.28, -h * 0.5, w * 0.18, h * 0.22, i);
      // khaat (charpai) bahar
      for (const cx of [-w * 0.3, w * 0.25]) { rect(ctx, cx - w * 0.14, -h * 0.13, w * 0.28, h * 0.035, "#8a5a34", ow * 0.8); ctx.strokeStyle = "#e8d8b0"; ctx.lineWidth = 1; for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(cx - w * 0.14 + i * w * 0.035, -h * 0.13); ctx.lineTo(cx - w * 0.14 + i * w * 0.035 - 3, -h * 0.095); ctx.stroke(); } for (const s of [-1, 1]) rect(ctx, cx + s * w * 0.12 - 1, -h * 0.1, 3, h * 0.1, "#6b4a2b", 0); }
      break;
    }
    case "mud_house": {
      rect(ctx, -w * 0.46, -h * 0.62, w * 0.92, h * 0.62, o.color || "#c99266", ow);
      ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(-w * 0.46, -h * 0.62, w * 0.92, h * 0.12);
      // khaprail (mitti ke khapre)
      poly(ctx, [[-w * 0.56, -h * 0.58], [w * 0.56, -h * 0.58], [w * 0.3, -h], [-w * 0.3, -h]], "#b5523a", ow);
      ctx.strokeStyle = "#8a3a28"; ctx.lineWidth = Math.max(1, ow * 0.6);
      for (let i = 1; i < 5; i++) { const yy = -h * 0.58 - i * h * 0.084; const xx = w * 0.56 - (w * 0.26) * i / 5; ctx.beginPath(); for (let j = -xx; j <= xx; j += w * 0.06) { ctx.moveTo(j, yy); ctx.arc(j + w * 0.03, yy, w * 0.03, Math.PI, 0); } ctx.stroke(); }
      door(-w * 0.12, w * 0.16, h * 0.42, "#5a3420"); win(w * 0.12, -h * 0.45, w * 0.14, h * 0.16, 1);
      // aangan ki deewar pe chitrakari
      ctx.strokeStyle = "#f6efe2"; ctx.lineWidth = Math.max(1, ow * 0.6); for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-w * 0.4 + i * w * 0.14, -h * 0.08, w * 0.025, 0, Math.PI * 2); ctx.stroke(); }
      break;
    }
    case "mandir": {
      // shikhara (tirchha pyramid), kalash, dhwaja, darwaza, ghanti
      const wall = "#d9c9a8", wall2 = "#c4b090", trim = "#8a6a3a", gold = "#d9a441";
      rect(ctx, -w / 2, -h * 0.55, w, h * 0.55, wall, ow);              // mandir ka base
      // shikhara — tirchhi chhat
      poly(ctx, [[-w * 0.40, -h * 0.55], [0, -h * 0.98], [w * 0.40, -h * 0.55]], wall2, ow);
      // sीढ़ीनुमा kinare
      for (let i = 1; i <= 4; i++) {
        const t = i / 5, y = -h * 0.55 - (h * 0.43) * t, halfW = w * 0.40 * (1 - t);
        ctx.beginPath(); ctx.moveTo(-halfW, y); ctx.lineTo(halfW, y);
        ctx.strokeStyle = trim; ctx.lineWidth = Math.max(1, ow * 0.6); ctx.stroke();
      }
      // kalash
      ell(ctx, 0, -h * 1.00, w * 0.05, h * 0.035); fillStroke(ctx, gold, ow * 0.6);
      // dhwaja
      ctx.strokeStyle = trim; ctx.lineWidth = Math.max(1, ow * 0.5);
      ctx.beginPath(); ctx.moveTo(0, -h * 1.02); ctx.lineTo(0, -h * 1.16); ctx.stroke();
      poly(ctx, [[0, -h * 1.16], [w * 0.16, -h * 1.12], [0, -h * 1.07]], "#c8402a", ow * 0.4);
      // darwaza (mehrab)
      ctx.beginPath(); ctx.moveTo(-w * 0.10, 0); ctx.lineTo(-w * 0.10, -h * 0.22);
      ctx.arc(0, -h * 0.22, w * 0.10, Math.PI, 0); ctx.lineTo(w * 0.10, 0); ctx.closePath();
      fillStroke(ctx, "#6a4423", ow);
      // ghanti
      ell(ctx, 0, -h * 0.40, w * 0.045, h * 0.045); fillStroke(ctx, gold, ow * 0.5);
      // chabutra
      rect(ctx, -w * 0.58, -h * 0.04, w * 1.16, h * 0.04, wall2, ow * 0.8);
      break;
    }
    case "stall": {
      // bazaar ki chhoti dukaan — chhatri, saamaan, dukaandaar ki jagah
      rect(ctx, -w / 2, -h * 0.75, w, h * 0.75, "#b8a684", ow);        // peeche ki deewar
      // chhatri (tirchhi)
      poly(ctx, [[-w * 0.58, -h * 0.75], [0, -h * 1.02], [w * 0.58, -h * 0.75]], "#8a5a34", ow);
      // saamaan — rangeen dibbe
      const cols = ["#c8402a", "#3a7ac8", "#d9a441", "#4a9a4a", "#a04a9a"];
      for (let i = 0; i < 5; i++) {
        rect(ctx, -w * 0.40 + i * w * 0.17, -h * 0.34, w * 0.14, h * 0.16, cols[i], ow * 0.5);
        rect(ctx, -w * 0.40 + i * w * 0.17, -h * 0.16, w * 0.14, h * 0.12, cols[(i + 2) % 5], ow * 0.5);
      }
      // counter
      rect(ctx, -w * 0.52, -h * 0.10, w * 1.04, h * 0.10, "#6a4a2a", ow * 0.7);
      break;
    }
    case "lodge": {
      // research: ek focal point (jalti khidki), baaki shaant; deewar purani
      const wall = "#4a4238", wall2 = "#3b342c", trim = "#2c2620", roof = "#2e2a26";
      rect(ctx, -w / 2, -h * 0.92, w, h * 0.92, wall, ow);
      // chhat — ek hissa toota
      poly(ctx, [[-w / 2 - w * 0.05, -h * 0.92], [-w * 0.18, -h * 1.06],
                 [w / 2 + w * 0.05, -h * 1.02], [w / 2 + w * 0.05, -h * 0.92]], roof, ow);
      rect(ctx, w * 0.10, -h * 1.02, w * 0.12, h * 0.10, wall2, ow);
      // manzil ke beech ki patti
      rect(ctx, -w / 2, -h * 0.48, w, h * 0.03, trim, ow * 0.8);
      // khidki — ek hi jalti (focal point)
      const winL = (x0, y0, isLit) => {
        rect(ctx, x0, y0, w * 0.12, h * 0.17, isLit ? "#f0c070" : "#20242c", ow);
        if (isLit) {
          ctx.globalAlpha = 0.35; ctx.fillStyle = "#fff0c0";
          ctx.fillRect(x0 + w * 0.01, y0 + h * 0.02, w * 0.10, h * 0.05); ctx.globalAlpha = 1;
        }
        rect(ctx, x0 + w * 0.055, y0, w * 0.012, h * 0.17, trim, ow * 0.5);
      };
      winL(-w * 0.34, -h * 0.80, false);
      winL(-w * 0.08, -h * 0.80, true);      // <<< FOCAL POINT
      winL(w * 0.20, -h * 0.80, false);
      winL(-w * 0.34, -h * 0.38, false);
      winL(w * 0.16, -h * 0.38, false);
      // darwaza
      rect(ctx, -w * 0.06, -h * 0.30, w * 0.14, h * 0.30, "#1a1c20", ow);
      rect(ctx, -w * 0.055, -h * 0.26, w * 0.12, h * 0.26, "#241f1a", ow * 0.6);
      // latakta toota board — "शांति निवास"
      rect(ctx, -w * 0.46, -h * 0.62, w * 0.05, h * 0.20, "#5a4a32", ow);
      ctx.save();
      ctx.translate(-w * 0.44, -h * 0.60); ctx.rotate(0.10);
      rect(ctx, 0, 0, w * 0.22, h * 0.10, "#6b5638", ow);
      ctx.fillStyle = "#d8c9a8"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      let fs = h * 0.055; ctx.font = `bold ${fs}px ${HF}`;
      while (ctx.measureText("शांति निवास").width > w * 0.20 && fs > 3) { fs -= 0.5; ctx.font = `bold ${fs}px ${HF}`; }
      ctx.fillText("शांति निवास", w * 0.11, h * 0.05);
      ctx.restore();
      // neeche gehra — depth
      rect(ctx, -w / 2, -h * 0.04, w, h * 0.04, wall2, ow * 0.7);
      break;
    }
    case "chawl": {
      rect(ctx, -w / 2, -h, w, h, wall, ow);
      const fl = 4, fh = h / fl;
      for (let f = 0; f < fl; f++) {
        const fy = -h + f * fh;
        for (let i = 0; i < 5; i++) { const cx = -w / 2 + w * 0.1 + i * w * 0.18; win(cx, fy + fh * 0.18, w * 0.09, fh * 0.42, f * 10 + i); }
        if (f > 0) { // balcony + railing + sukhte kapde
          rect(ctx, -w / 2 - w * 0.02, fy + fh * 0.72, w * 1.04, fh * 0.06, shade(wall, -0.25), ow * 0.8);
          ctx.strokeStyle = "#5a5a62"; ctx.lineWidth = Math.max(1, ow * 0.5); for (let i = 0; i < 24; i++) { const xx = -w / 2 + i * w / 23; ctx.beginPath(); ctx.moveTo(xx, fy + fh * 0.72); ctx.lineTo(xx, fy + fh * 0.6); ctx.stroke(); }
          ctx.beginPath(); ctx.moveTo(-w / 2, fy + fh * 0.6); ctx.lineTo(w / 2, fy + fh * 0.6); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-w * 0.45, fy + fh * 0.12); ctx.lineTo(w * 0.45, fy + fh * 0.14); ctx.stroke();
          const cl = ["#e2523b", "#2e6fb5", "#f5d33b", "#ffffff", "#3c9a5f", "#c2185b"];
          for (let i = 0; i < 6; i++) { if (R(f * 7 + i) < 0.4) continue; const cx = -w * 0.4 + i * w * 0.15; rect(ctx, cx, fy + fh * 0.13, w * 0.05, fh * (0.18 + R(i) * 0.12), cl[(f + i) % cl.length], ow * 0.5); }
        }
      }
      rect(ctx, -w * 0.52, -h - h * 0.02, w * 1.04, h * 0.03, shade(wall, -0.3), ow);
      door(0, w * 0.1, fh * 0.8);
      rect(ctx, w * 0.3, -h - h * 0.12, w * 0.12, h * 0.1, "#5f8fb5", ow); // tanki
      break;
    }
    case "kirana": case "shop_row": {
      const n = k === "shop_row" ? 3 : 1, sw = w / n;
      for (let i = 0; i < n; i++) {
        const sx = -w / 2 + i * sw, c = o.color && n === 1 ? o.color : pal[Math.floor(R(i + 2) * pal.length)];
        if (k === "shop_row") { rect(ctx, sx, -h, sw, h * 0.5, c, ow); for (let j = 0; j < 2; j++) win(sx + sw * 0.15 + j * sw * 0.42, -h + h * 0.1, sw * 0.28, h * 0.25, i * 3 + j); }
        const by = k === "shop_row" ? -h * 0.5 : -h;
        const bh = k === "shop_row" ? h * 0.5 : h;
        rect(ctx, sx, by, sw, bh, shade(c, -0.05), ow);
        sign(ctx, o.label || SIGNS[Math.floor(R(i + 7) * SIGNS.length)], sx + sw * 0.06, by + bh * 0.04, sw * 0.88, bh * 0.2, ["#c0392b", "#1f6fb5", "#2e8b57", "#8e44ad", "#d35400"][Math.floor(R(i + 9) * 5)]);
        // shutter khula + andar saman
        rect(ctx, sx + sw * 0.08, by + bh * 0.3, sw * 0.84, bh * 0.7, "#5a3c28", ow);
        ctx.fillStyle = "#8c8c94"; ctx.fillRect(sx + sw * 0.08, by + bh * 0.3, sw * 0.84, bh * 0.08);
        const goods = ["#e2523b", "#f5d33b", "#3c9a5f", "#ff9a3c", "#9b59d0", "#f06a8a", "#ffffff", "#6b4a2b"];
        for (let r2 = 0; r2 < 3; r2++) { rect(ctx, sx + sw * 0.1, by + bh * (0.45 + r2 * 0.17), sw * 0.8, bh * 0.015, "#3a2a1a", 0); for (let j = 0; j < 6; j++) { const gx = sx + sw * (0.14 + j * 0.12); rect(ctx, gx, by + bh * (0.36 + r2 * 0.17), sw * 0.08, bh * 0.09, goods[(j + r2 + i) % goods.length], ow * 0.4); } }
        // taraazu wali counter
        rect(ctx, sx + sw * 0.05, -bh * 0.22, sw * 0.9, bh * 0.22, "#a0703f", ow);
        if (o.night && lights) { const m = ctx.getTransform(); lights.push({ x: m.e + (sx + sw / 2) * m.a, y: m.f + (by + bh * 0.5) * m.d, r: Math.min(80, sw * 0.7 * Math.abs(m.a)), warm: true }); }
      }
      break;
    }
    case "chai": {
      for (const s of [-1, 1]) rect(ctx, s * w * 0.42 - w * 0.03, -h, w * 0.06, h, "#6b4a2b", ow);
      poly(ctx, [[-w * 0.55, -h * 0.85], [w * 0.55, -h * 0.85], [w * 0.62, -h * 0.7], [-w * 0.62, -h * 0.7]], "#3a7bd5", ow);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? "#ffffff" : "#3a7bd5"; ctx.fillRect(-w * 0.6 + i * w * 0.2, -h * 0.7, w * 0.2, h * 0.08); }
      sign(ctx, o.label || "चाय", -w * 0.3, -h * 1.02, w * 0.6, h * 0.17, "#f5d33b", "#7a1e1e");
      rect(ctx, -w * 0.45, -h * 0.42, w * 0.9, h * 0.42, "#a0703f", ow);
      rect(ctx, -w * 0.2, -h * 0.58, w * 0.18, h * 0.16, "#5a5a62", ow * 0.7); // bhagona
      rect(ctx, w * 0.05, -h * 0.52, w * 0.06, h * 0.1, "#f8f4ea", ow * 0.5); rect(ctx, w * 0.15, -h * 0.52, w * 0.06, h * 0.1, "#f8f4ea", ow * 0.5);
      // bench
      rect(ctx, w * 0.55, -h * 0.22, w * 0.6, h * 0.05, "#8a5a34", ow);
      for (const xx of [0.6, 1.1]) rect(ctx, w * xx - w * 0.02, -h * 0.17, w * 0.04, h * 0.17, "#6b4a2b", ow * 0.6);
      if (o.night && lights) { const m = ctx.getTransform(); lights.push({ x: m.e, y: m.f - h * 0.6 * m.d, r: 70, warm: true, flick: true }); }
      break;
    }
    case "dhaba": {
      rect(ctx, -w / 2, -h * 0.8, w, h * 0.8, "#e9c08a", ow);
      poly(ctx, [[-w * 0.6, -h * 0.78], [w * 0.6, -h * 0.78], [w * 0.5, -h], [-w * 0.5, -h]], "#7a5636", ow);
      sign(ctx, o.label || "शेर-ए-पंजाब ढाबा", -w * 0.38, -h * 0.74, w * 0.76, h * 0.16, "#c0392b");
      for (let i = 0; i < 3; i++) win(-w * 0.38 + i * w * 0.28, -h * 0.5, w * 0.18, h * 0.22, i);
      // khaat (charpai) bahar
      for (const cx of [-w * 0.3, w * 0.25]) { rect(ctx, cx - w * 0.14, -h * 0.13, w * 0.28, h * 0.035, "#8a5a34", ow * 0.8); ctx.strokeStyle = "#e8d8b0"; ctx.lineWidth = 1; for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(cx - w * 0.14 + i * w * 0.035, -h * 0.13); ctx.lineTo(cx - w * 0.14 + i * w * 0.035 - 3, -h * 0.095); ctx.stroke(); } for (const s of [-1, 1]) rect(ctx, cx + s * w * 0.12 - 1, -h * 0.1, 3, h * 0.1, "#6b4a2b", 0); }
      break;
    }
    case "mud_house": {
      rect(ctx, -w * 0.46, -h * 0.62, w * 0.92, h * 0.62, o.color || "#c99266", ow);
      ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(-w * 0.46, -h * 0.62, w * 0.92, h * 0.12);
      // khaprail (mitti ke khapre)
      poly(ctx, [[-w * 0.56, -h * 0.58], [w * 0.56, -h * 0.58], [w * 0.3, -h], [-w * 0.3, -h]], "#b5523a", ow);
      ctx.strokeStyle = "#8a3a28"; ctx.lineWidth = Math.max(1, ow * 0.6);
      for (let i = 1; i < 5; i++) { const yy = -h * 0.58 - i * h * 0.084; const xx = w * 0.56 - (w * 0.26) * i / 5; ctx.beginPath(); for (let j = -xx; j <= xx; j += w * 0.06) { ctx.moveTo(j, yy); ctx.arc(j + w * 0.03, yy, w * 0.03, Math.PI, 0); } ctx.stroke(); }
      door(-w * 0.12, w * 0.16, h * 0.42, "#5a3420"); win(w * 0.12, -h * 0.45, w * 0.14, h * 0.16, 1);
      // aangan ki deewar pe chitrakari
      ctx.strokeStyle = "#f6efe2"; ctx.lineWidth = Math.max(1, ow * 0.6); for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-w * 0.4 + i * w * 0.14, -h * 0.08, w * 0.025, 0, Math.PI * 2); ctx.stroke(); }
      break;
    }
    case "mandir": {
      // shikhara (tirchha pyramid), kalash, dhwaja, darwaza, ghanti
      const wall = "#d9c9a8", wall2 = "#c4b090", trim = "#8a6a3a", gold = "#d9a441";
      rect(ctx, -w / 2, -h * 0.55, w, h * 0.55, wall, ow);              // mandir ka base
      // shikhara — tirchhi chhat
      poly(ctx, [[-w * 0.40, -h * 0.55], [0, -h * 0.98], [w * 0.40, -h * 0.55]], wall2, ow);
      // sीढ़ीनुमा kinare
      for (let i = 1; i <= 4; i++) {
        const t = i / 5, y = -h * 0.55 - (h * 0.43) * t, halfW = w * 0.40 * (1 - t);
        ctx.beginPath(); ctx.moveTo(-halfW, y); ctx.lineTo(halfW, y);
        ctx.strokeStyle = trim; ctx.lineWidth = Math.max(1, ow * 0.6); ctx.stroke();
      }
      // kalash
      ellipse(ctx, 0, -h * 1.00, w * 0.05, h * 0.035); paint(ctx, gold, ow * 0.6);
      // dhwaja
      ctx.strokeStyle = trim; ctx.lineWidth = Math.max(1, ow * 0.5);
      ctx.beginPath(); ctx.moveTo(0, -h * 1.02); ctx.lineTo(0, -h * 1.16); ctx.stroke();
      poly(ctx, [[0, -h * 1.16], [w * 0.16, -h * 1.12], [0, -h * 1.07]], "#c8402a", ow * 0.4);
      // darwaza (mehrab)
      ctx.beginPath(); ctx.moveTo(-w * 0.10, 0); ctx.lineTo(-w * 0.10, -h * 0.22);
      ctx.arc(0, -h * 0.22, w * 0.10, Math.PI, 0); ctx.lineTo(w * 0.10, 0); ctx.closePath();
      paint(ctx, "#6a4423", ow);
      // ghanti
      ellipse(ctx, 0, -h * 0.40, w * 0.045, h * 0.045); paint(ctx, gold, ow * 0.5);
      // chabutra
      rect(ctx, -w * 0.58, -h * 0.04, w * 1.16, h * 0.04, wall2, ow * 0.8);
      break;
    }
    case "stall": {
      // bazaar ki chhoti dukaan — chhatri, saamaan, dukaandaar ki jagah
      rect(ctx, -w / 2, -h * 0.75, w, h * 0.75, "#b8a684", ow);        // peeche ki deewar
      // chhatri (tirchhi)
      poly(ctx, [[-w * 0.58, -h * 0.75], [0, -h * 1.02], [w * 0.58, -h * 0.75]], "#8a5a34", ow);
      // saamaan — rangeen dibbe
      const cols = ["#c8402a", "#3a7ac8", "#d9a441", "#4a9a4a", "#a04a9a"];
      for (let i = 0; i < 5; i++) {
        rect(ctx, -w * 0.40 + i * w * 0.17, -h * 0.34, w * 0.14, h * 0.16, cols[i], ow * 0.5);
        rect(ctx, -w * 0.40 + i * w * 0.17, -h * 0.16, w * 0.14, h * 0.12, cols[(i + 2) % 5], ow * 0.5);
      }
      // counter
      rect(ctx, -w * 0.52, -h * 0.10, w * 1.04, h * 0.10, "#6a4a2a", ow * 0.7);
      break;
    }
    case "lodge": {
      // research: ek focal point (jalti khidki), baaki shaant; deewar purani
      const wall = "#4a4238", wall2 = "#3b342c", trim = "#2c2620", roof = "#2e2a26";
      rect(ctx, -w / 2, -h * 0.92, w, h * 0.92, wall, ow);
      // chhat — ek hissa toota
      poly(ctx, [[-w / 2 - w * 0.05, -h * 0.92], [-w * 0.18, -h * 1.06],
                 [w / 2 + w * 0.05, -h * 1.02], [w / 2 + w * 0.05, -h * 0.92]], roof, ow);
      rect(ctx, w * 0.10, -h * 1.02, w * 0.12, h * 0.10, wall2, ow);
      // manzil ke beech ki patti
      rect(ctx, -w / 2, -h * 0.48, w, h * 0.03, trim, ow * 0.8);
      // khidki — ek hi jalti (focal point)
      const winL = (x0, y0, isLit) => {
        rect(ctx, x0, y0, w * 0.12, h * 0.17, isLit ? "#f0c070" : "#20242c", ow);
        if (isLit) {
          ctx.globalAlpha = 0.35; ctx.fillStyle = "#fff0c0";
          ctx.fillRect(x0 + w * 0.01, y0 + h * 0.02, w * 0.10, h * 0.05); ctx.globalAlpha = 1;
        }
        rect(ctx, x0 + w * 0.055, y0, w * 0.012, h * 0.17, trim, ow * 0.5);
      };
      winL(-w * 0.34, -h * 0.80, false);
      winL(-w * 0.08, -h * 0.80, true);      // <<< FOCAL POINT
      winL(w * 0.20, -h * 0.80, false);
      winL(-w * 0.34, -h * 0.38, false);
      winL(w * 0.16, -h * 0.38, false);
      // darwaza
      rect(ctx, -w * 0.06, -h * 0.30, w * 0.14, h * 0.30, "#1a1c20", ow);
      rect(ctx, -w * 0.055, -h * 0.26, w * 0.12, h * 0.26, "#241f1a", ow * 0.6);
      // latakta toota board — "शांति निवास"
      rect(ctx, -w * 0.46, -h * 0.62, w * 0.05, h * 0.20, "#5a4a32", ow);
      ctx.save();
      ctx.translate(-w * 0.44, -h * 0.60); ctx.rotate(0.10);
      rect(ctx, 0, 0, w * 0.22, h * 0.10, "#6b5638", ow);
      ctx.fillStyle = "#d8c9a8"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      let fs = h * 0.055; ctx.font = `bold ${fs}px ${HF}`;
      while (ctx.measureText("शांति निवास").width > w * 0.20 && fs > 3) { fs -= 0.5; ctx.font = `bold ${fs}px ${HF}`; }
      ctx.fillText("शांति निवास", w * 0.11, h * 0.05);
      ctx.restore();
      // neeche gehra — depth
      rect(ctx, -w / 2, -h * 0.04, w, h * 0.04, wall2, ow * 0.7);
      break;
    }
    case "ruined_house": case "burnt_house": {
      const burnt = k === "burnt_house";
      const wall = burnt ? "#3a2a22" : "#8a7a68";
      const dark = burnt ? "#22160f" : "#6a5a48";
      // toota hua front wall — beech me suraakh
      const gapL = w * 0.30, gapR = w * 0.52;
      rect(ctx, -w / 2, -h * 0.85, gapL, h * 0.85, wall, ow);
      rect(ctx, -w / 2 + gapR, -h * 0.62, w / 2 - gapR + w / 2, h * 0.62, wall, ow);
      // tooti deewar ka upar ka kinara (aadha girа)
      poly(ctx, [[-w / 2, -h * 0.85], [-w / 2 + gapL * 0.6, -h * 0.95], [-w / 2 + gapL, -h * 0.70], [-w / 2 + gapL, -h * 0.85]], dark, ow);
      // jali hui khidki — kaali
      rect(ctx, -w * 0.36, -h * 0.62, w * 0.16, h * 0.26, burnt ? "#0a0705" : "#2a2420", ow);
      // chhat gir chuki — sirf shahbal
      rect(ctx, -w * 0.42, -h * 0.90, w * 0.30, h * 0.06, dark, ow);
      // malba — zameen par eente
      for (let j = 0; j < 7; j++) {
        const bx = -w * 0.45 + j * w * 0.15, by = -h * 0.05 - (j % 3) * h * 0.04;
        rect(ctx, bx, by, w * 0.09, h * 0.05, burnt ? "#4a3428" : "#7a6a58", ow * 0.7);
      }
      // jale nishan — kaali patti
      if (burnt) {
        ctx.globalAlpha = 0.45; ctx.fillStyle = "#0a0604";
        ctx.fillRect(-w / 2, -h * 0.85, w, h * 0.30); ctx.globalAlpha = 1;
      }
      // sookha peepal jaisa ped
      rect(ctx, w * 0.38, -h * 0.55, ow * 1.6, h * 0.55, burnt ? "#2a1e16" : "#4a3a2a", ow);
      break;
    }
    case "cowshed": {
      for (const s of [-1, -0.33, 0.33, 1]) rect(ctx, s * w * 0.46 - w * 0.02, -h * 0.85, w * 0.04, h * 0.85, "#6b4a2b", ow);
      poly(ctx, [[-w * 0.56, -h * 0.82], [w * 0.56, -h * 0.82], [w * 0.4, -h], [-w * 0.4, -h]], "#d8b25c", ow);
      ctx.strokeStyle = "#b08a3a"; for (let i = -8; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(i * w * 0.06, -h * 0.83); ctx.lineTo(i * w * 0.045, -h * 0.99); ctx.stroke(); }
      rect(ctx, -w * 0.45, -h * 0.25, w * 0.9, h * 0.1, "#9a8a76", ow * 0.8); // naand
      ctx.fillStyle = "#7fb04a"; for (let i = 0; i < 10; i++) { ell(ctx, -w * 0.4 + i * w * 0.09, -h * 0.26, w * 0.04, h * 0.04); ctx.fill(); }
      break;
    }
    case "gurudwara": {
      rect(ctx, -w / 2, -h * 0.5, w, h * 0.5, "#f8f4ea", ow);
      for (let i = 0; i < 5; i++) { const cx = -w * 0.4 + i * w * 0.2; ctx.beginPath(); ctx.moveTo(cx - w * 0.06, -h * 0.05); ctx.lineTo(cx - w * 0.06, -h * 0.32); ctx.arc(cx, -h * 0.32, w * 0.06, Math.PI, 0); ctx.lineTo(cx + w * 0.06, -h * 0.05); ctx.closePath(); fillStroke(ctx, i === 2 ? "#6b4a2b" : "#9ec9e0", ow * 0.8); }
      rect(ctx, -w * 0.3, -h * 0.72, w * 0.6, h * 0.22, "#f8f4ea", ow);
      ell(ctx, 0, -h * 0.74, w * 0.2, h * 0.17); ctx.closePath(); fillStroke(ctx, "#e8c05a", ow);
      for (const s of [-1, 1]) { ell(ctx, s * w * 0.38, -h * 0.55, w * 0.07, h * 0.07); fillStroke(ctx, "#e8c05a", ow); rect(ctx, s * w * 0.38 - w * 0.008, -h * 0.68, w * 0.016, h * 0.06, "#c8a032", 0); }
      rect(ctx, -w * 0.006, -h * 0.98, w * 0.012, h * 0.08, "#c8a032", 0);
      // nishan sahib
      rect(ctx, w * 0.6, -h * 1.05, w * 0.015, h * 1.05, "#c8c8c8", ow * 0.6);
      poly(ctx, [[w * 0.615, -h * 1.02], [w * 0.75, -h * 0.97], [w * 0.615, -h * 0.92]], "#ff8c1a", ow * 0.6);
      break;
    }
    case "church": {
      rect(ctx, -w * 0.4, -h * 0.5, w * 0.8, h * 0.5, "#f2efe8", ow);
      poly(ctx, [[-w * 0.46, -h * 0.5], [w * 0.46, -h * 0.5], [0, -h * 0.72]], "#8a3a2a", ow);
      rect(ctx, -w * 0.14, -h * 0.85, w * 0.28, h * 0.36, "#f2efe8", ow);
      poly(ctx, [[-w * 0.17, -h * 0.85], [w * 0.17, -h * 0.85], [0, -h * 1.0]], "#8a3a2a", ow);
      rect(ctx, -w * 0.01, -h * 1.08, w * 0.02, h * 0.1, "#c8a032", 0); rect(ctx, -w * 0.04, -h * 1.055, w * 0.08, h * 0.018, "#c8a032", 0);
      ell(ctx, 0, -h * 0.7, w * 0.07, w * 0.07); fillStroke(ctx, "#6fb0d8", ow * 0.8);
      ctx.beginPath(); ctx.moveTo(-w * 0.08, 0); ctx.lineTo(-w * 0.08, -h * 0.2); ctx.arc(0, -h * 0.2, w * 0.08, Math.PI, 0); ctx.lineTo(w * 0.08, 0); ctx.closePath(); fillStroke(ctx, "#6b4a2b", ow);
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * w * 0.26 - w * 0.04, -h * 0.15); ctx.lineTo(s * w * 0.26 - w * 0.04, -h * 0.32); ctx.arc(s * w * 0.26, -h * 0.32, w * 0.04, Math.PI, 0); ctx.lineTo(s * w * 0.26 + w * 0.04, -h * 0.15); ctx.closePath(); fillStroke(ctx, "#6fb0d8", ow * 0.7); }
      break;
    }
    case "gopuram": {
      // dakshin bharat ka mandir dwar: seedhiyon jaisi parten, upar gol shikhar
      const tiers = 7;
      for (let i = 0; i < tiers; i++) {
        const tw = w * (1 - i * 0.11), th = h * 0.11, ty = -h * 0.3 - i * th;
        rect(ctx, -tw / 2, ty - th, tw, th, i % 2 ? "#e8b86a" : "#d89a52", ow * 0.8);
        ctx.fillStyle = ["#e2523b", "#3c9a5f", "#2e6fb5", "#f5d33b"][i % 4]; for (let j = 0; j < 6; j++) { ell(ctx, -tw * 0.4 + j * tw * 0.16, ty - th * 0.5, tw * 0.03, th * 0.3); ctx.fill(); }
      }
      rect(ctx, -w * 0.5, -h * 0.3, w, h * 0.3, "#e8c88a", ow);
      ctx.beginPath(); ctx.moveTo(-w * 0.12, 0); ctx.lineTo(-w * 0.12, -h * 0.18); ctx.arc(0, -h * 0.18, w * 0.12, Math.PI, 0); ctx.lineTo(w * 0.12, 0); ctx.closePath(); fillStroke(ctx, "#5a3420", ow);
      ell(ctx, 0, -h * 0.3 - tiers * h * 0.11 - h * 0.04, w * 0.22, h * 0.06); fillStroke(ctx, "#d89a52", ow);
      for (let j = -2; j <= 2; j++) { rect(ctx, j * w * 0.08 - w * 0.01, -h * 0.3 - tiers * h * 0.11 - h * 0.14, w * 0.02, h * 0.06, "#e3b23c", ow * 0.5); }
      break;
    }
    case "water_tank": {
      for (const s of [-1, 1]) { ctx.strokeStyle = OL; ctx.lineWidth = w * 0.08 + ow * 2; ctx.beginPath(); ctx.moveTo(s * w * 0.3, 0); ctx.lineTo(s * w * 0.18, -h * 0.72); ctx.stroke(); ctx.strokeStyle = "#b8b8b0"; ctx.lineWidth = w * 0.08; ctx.stroke(); }
      ctx.strokeStyle = "#8a8a84"; ctx.lineWidth = Math.max(1, w * 0.02); for (let i = 1; i < 4; i++) { const yy = -h * 0.18 * i; ctx.beginPath(); ctx.moveTo(-w * 0.3 + i * w * 0.03, yy); ctx.lineTo(w * 0.3 - i * w * 0.03, yy); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-w * 0.5, -h * 0.72); ctx.lineTo(-w * 0.5, -h * 0.92); ctx.quadraticCurveTo(0, -h * 1.02, w * 0.5, -h * 0.92); ctx.lineTo(w * 0.5, -h * 0.72); ctx.quadraticCurveTo(0, -h * 0.66, -w * 0.5, -h * 0.72); fillStroke(ctx, "#d8d8cc", ow);
      ctx.fillStyle = "#3a7bd5"; ctx.font = `bold ${h * 0.05}px ${HF}`; ctx.textAlign = "center"; ctx.fillText(o.label || "जल ही जीवन है", 0, -h * 0.8); ctx.textAlign = "start";
      break;
    }
    case "mobile_tower": {
      ctx.strokeStyle = "#c0392b"; ctx.lineWidth = Math.max(1.5, w * 0.06);
      ctx.beginPath(); ctx.moveTo(-w * 0.5, 0); ctx.lineTo(-w * 0.08, -h); ctx.moveTo(w * 0.5, 0); ctx.lineTo(w * 0.08, -h); ctx.stroke();
      ctx.lineWidth = Math.max(1, w * 0.03);
      for (let i = 0; i < 9; i++) { const y1 = -h * i / 9, y2 = -h * (i + 1) / 9, x1 = w * 0.5 - (w * 0.42) * i / 9, x2 = w * 0.5 - (w * 0.42) * (i + 1) / 9; ctx.strokeStyle = i % 2 ? "#ffffff" : "#c0392b"; ctx.beginPath(); ctx.moveTo(-x1, y1); ctx.lineTo(x2, y2); ctx.moveTo(x1, y1); ctx.lineTo(-x2, y2); ctx.stroke(); }
      for (const s of [-1, 1]) rect(ctx, s * w * 0.15 - w * 0.06, -h * 0.95, w * 0.12, h * 0.07, "#e8e8e8", ow * 0.6);
      ell(ctx, 0, -h * 1.01, w * 0.05, w * 0.05); ctx.fillStyle = o.night ? "#ff3030" : "#c0392b"; ctx.fill();
      if (o.night && lights) { const m = ctx.getTransform(); lights.push({ x: m.e, y: m.f - h * 1.01 * m.d, r: 30 }); }
      break;
    }
    case "thana": case "post_office": case "bank": case "school2": case "hospital2": {
      const cfg = { thana: ["#f2e6c8", "#1f3a6b", "पुलिस थाना"], post_office: ["#d8423a", "#8a2a22", "डाकघर"], bank: ["#e6ecf2", "#2e5a8a", "भारतीय बैंक"], school2: ["#f2d7a6", "#b5453a", "सरकारी विद्यालय"], hospital2: ["#f4f6f6", "#2e86c1", "सरकारी अस्पताल"] }[k];
      rect(ctx, -w / 2, -h * 0.85, w, h * 0.85, o.color || cfg[0], ow);
      rect(ctx, -w * 0.53, -h * 0.92, w * 1.06, h * 0.08, cfg[1], ow);
      sign(ctx, o.label || cfg[2], -w * 0.3, -h * 0.82, w * 0.6, h * 0.12, cfg[1]);
      const rows = h > w * 0.7 ? 2 : 1;
      for (let r = 0; r < rows; r++) for (let i = 0; i < 6; i++) { if (i === 2 || i === 3) continue; win(-w * 0.44 + i * w * 0.15, -h * 0.62 + r * h * 0.28, w * 0.09, h * 0.16, r * 6 + i); }
      for (const s of [-1, 1]) rect(ctx, s * w * 0.12 - w * 0.02, -h * 0.62, w * 0.04, h * 0.62, shade(o.color || cfg[0], -0.08), ow * 0.8);
      door(0, w * 0.14, h * 0.3, k === "bank" ? "#7fb2d6" : "#6b4a2b");
      if (k === "hospital2") { ctx.fillStyle = "#e23b3b"; ctx.fillRect(-w * 0.025, -h * 1.12, w * 0.05, h * 0.16); ctx.fillRect(-w * 0.07, -h * 1.065, w * 0.14, h * 0.05); }
      if (k === "school2" || k === "thana") { rect(ctx, w * 0.42, -h * 1.35, w * 0.008, h * 0.45, "#666", 0); poly(ctx, [[w * 0.428, -h * 1.35], [w * 0.52, -h * 1.33], [w * 0.52, -h * 1.27], [w * 0.428, -h * 1.29]], "#ff9933", 0); ctx.fillStyle = "#fff"; ctx.fillRect(w * 0.428, -h * 1.3, w * 0.092, h * 0.02); ctx.fillStyle = "#138808"; ctx.fillRect(w * 0.428, -h * 1.28, w * 0.092, h * 0.012); }
      if (k === "post_office") { rect(ctx, w * 0.55, -h * 0.35, w * 0.08, h * 0.35, "#d8423a", ow); ell(ctx, w * 0.59, -h * 0.35, w * 0.04, h * 0.03); fillStroke(ctx, "#d8423a", ow); }
      break;
    }
    case "lighthouse": {
      poly(ctx, [[-w * 0.4, 0], [w * 0.4, 0], [w * 0.22, -h * 0.82], [-w * 0.22, -h * 0.82]], "#f6f6f2", ow);
      ctx.save(); ctx.beginPath(); ctx.moveTo(-w * 0.4, 0); ctx.lineTo(w * 0.4, 0); ctx.lineTo(w * 0.22, -h * 0.82); ctx.lineTo(-w * 0.22, -h * 0.82); ctx.closePath(); ctx.clip();
      ctx.fillStyle = "#d8423a"; for (let i = 0; i < 4; i++) ctx.fillRect(-w, -h * (0.12 + i * 0.2), w * 2, h * 0.1); ctx.restore();
      rect(ctx, -w * 0.26, -h * 0.92, w * 0.52, h * 0.1, "#ffe9a0", ow);
      poly(ctx, [[-w * 0.3, -h * 0.92], [w * 0.3, -h * 0.92], [0, -h]], "#2a2a30", ow);
      if (o.night && lights) { const m = ctx.getTransform(); lights.push({ x: m.e, y: m.f - h * 0.87 * m.d, r: 120 }); }
      break;
    }
    case "palace": {
      rect(ctx, -w / 2, -h * 0.55, w, h * 0.55, o.color || "#f1d9b0", ow);
      for (let i = 0; i < 7; i++) { const cx = -w * 0.42 + i * w * 0.14; ctx.beginPath(); ctx.moveTo(cx - w * 0.04, -h * 0.05); ctx.lineTo(cx - w * 0.04, -h * 0.3); ctx.arc(cx, -h * 0.3, w * 0.04, Math.PI, 0); ctx.lineTo(cx + w * 0.04, -h * 0.05); ctx.closePath(); fillStroke(ctx, i === 3 ? "#6b4a2b" : "#c98a5a", ow * 0.7); }
      for (const s of [-1, 0, 1]) { const cx = s * w * 0.35, bw = s === 0 ? w * 0.22 : w * 0.14; rect(ctx, cx - bw / 2, -h * 0.82, bw, h * 0.27, o.color || "#f1d9b0", ow); ell(ctx, cx, -h * 0.84, bw * 0.55, h * (s === 0 ? 0.16 : 0.1)); fillStroke(ctx, "#e8c05a", ow); rect(ctx, cx - 1, -h * (s === 0 ? 1.06 : 0.98), 2, h * 0.06, "#c8a032", 0); }
      for (let i = 0; i < 9; i++) { const cx = -w * 0.46 + i * w * 0.115; ell(ctx, cx, -h * 0.57, w * 0.025, h * 0.03); fillStroke(ctx, "#e8c05a", ow * 0.6); }
      for (let i = 0; i < 5; i++) win(-w * 0.17 + i * w * 0.07, -h * 0.75, w * 0.04, h * 0.1, i, "#8a5a34");
      break;
    }
    case "ghat": {
      for (let i = 0; i < 6; i++) rect(ctx, -w / 2 + i * w * 0.02, -h * (i + 1) / 6, w - i * w * 0.04, h / 6, shade("#c8b090", -i * 0.03), ow * 0.7);
      for (const s of [-1, 1]) { rect(ctx, s * w * 0.42 - w * 0.03, -h * 2.6, w * 0.06, h * 1.6, "#e0c8a0", ow); ell(ctx, s * w * 0.42, -h * 2.65, w * 0.05, h * 0.25); fillStroke(ctx, "#e8913a", ow); }
      break;
    }
    case "bridge_wood": {
      for (let i = 0; i <= 5; i++) rect(ctx, -w / 2 + i * w / 5 - w * 0.012, -h, w * 0.024, h * 1.6, "#6b4a2b", ow * 0.8);
      rect(ctx, -w * 0.52, -h * 0.45, w * 1.04, h * 0.14, "#8a5a34", ow);
      ctx.strokeStyle = "#6b4a2b"; ctx.lineWidth = Math.max(1, ow * 0.6); for (let i = 0; i < 30; i++) { const xx = -w * 0.5 + i * w / 30; ctx.beginPath(); ctx.moveTo(xx, -h * 0.45); ctx.lineTo(xx, -h * 0.31); ctx.stroke(); }
      ctx.lineWidth = Math.max(1.5, ow); ctx.strokeStyle = "#a08060"; ctx.beginPath(); ctx.moveTo(-w * 0.5, -h); ctx.quadraticCurveTo(0, -h * 0.75, w * 0.5, -h); ctx.stroke();
      break;
    }
    case "bridge_stone": {
      ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2, -h); ctx.lineTo(w / 2, -h); ctx.lineTo(w / 2, 0);
      for (let i = 2; i >= 0; i--) { const cx = -w / 3 + i * w / 3; ctx.lineTo(cx + w * 0.13, 0); ctx.arc(cx, 0, w * 0.13, 0, Math.PI, true); }
      ctx.closePath(); fillStroke(ctx, "#a09a8e", ow);
      ctx.strokeStyle = "#7a746a"; ctx.lineWidth = Math.max(1, ow * 0.5); for (let r = 0; r < 3; r++) for (let i = 0; i < 14; i++) { ctx.strokeRect(-w / 2 + i * w / 14 + (r % 2) * w / 28, -h + r * h * 0.15, w / 14, h * 0.15); }
      rect(ctx, -w * 0.52, -h * 1.12, w * 1.04, h * 0.12, "#8a847a", ow);
      break;
    }
    case "tent": {
      poly(ctx, [[-w / 2, 0], [0, -h], [w / 2, 0]], o.color || "#e0a526", ow);
      poly(ctx, [[-w * 0.12, 0], [0, -h * 0.6], [w * 0.12, 0]], "#5a3a20", ow);
      ctx.strokeStyle = OL; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w * 0.7, 0); ctx.moveTo(0, -h); ctx.lineTo(-w * 0.7, 0); ctx.stroke();
      break;
    }
  }
  ctx.restore();
  return true;
}

// bijli ke khambe + taar (scene me qataar banti hai). poles: [[x,y,ppm],...] screen me
export function drawPole(ctx, x, y, ppm) {
  const h = 9 * ppm, ow = Math.max(1, ppm * 0.03 + 0.6);
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.rect(-ppm * 0.09, -h, ppm * 0.18, h); fillStroke(ctx, "#8a8a84", ow);
  ctx.beginPath(); ctx.rect(-ppm * 0.9, -h * 0.94, ppm * 1.8, ppm * 0.12); fillStroke(ctx, "#6a6a64", ow);
  for (const s of [-0.75, 0, 0.75]) { ctx.beginPath(); ctx.rect(s * ppm - ppm * 0.05, -h * 0.97, ppm * 0.1, ppm * 0.12); ctx.fillStyle = "#e8e8e0"; ctx.fill(); }
  ctx.restore();
  return [[x - 0.75 * ppm, y - h * 0.955], [x, y - h * 0.955], [x + 0.75 * ppm, y - h * 0.955]];
}
export function drawWires(ctx, a, b, sag = 18) {
  ctx.strokeStyle = "rgba(30,30,34,0.85)"; ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) { const p = a[i], q = b[i]; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + sag, q[0], q[1]); ctx.stroke(); }
}
