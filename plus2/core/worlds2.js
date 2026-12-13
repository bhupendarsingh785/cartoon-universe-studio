// PLUS2 — nayi duniyaayein: parvat, gufa (bahar), gufa (andar), jharna, jheel, nala (gaon), nadi + ghaat, ghana jungle, ghana shehar, gaon2
// Har duniya: door ki parten (parallax), zameen, paani (behta), aur sthir cheezon ki qataar (rows)
import { OL, fillStroke, splinePath, hash, shade, ell, lerp } from "./geom.js";

const W = 1280, HG = 720, HOR = 455;
export const depth2 = (y) => 0.5 + 0.5 * (y - 470) / 180;

export const WORLDS2 = {
  parvat:      { label: "पर्वत (पहाड़ी रास्ता)", crowd: 3, bands: [[600, 690]], animals: ["goat", "goat", "donkey"], birds: { kite: 2, flock: "saras", perched: 0, ground: 0 } },
  gufa:        { label: "गुफ़ा (बाहर से)", crowd: 0, bands: [[610, 700]], animals: ["bear"], birds: { kite: 1, perched: 0, ground: 2 } },
  gufa_andar:  { label: "गुफ़ा (अंदर)", crowd: 0, bands: [[600, 700]], animals: [], birds: { bats: 6 }, dark: true },
  jharna:      { label: "झरना", crowd: 2, bands: [[640, 705]], animals: ["deer", "monkey"], birds: { kingfisher: 2, perched: 3, kite: 1 } },
  jheel:       { label: "झील / तालाब", crowd: 3, bands: [[640, 712]], animals: ["buffalo"], birds: { egret: 3, ducks: 5, kingfisher: 1, perched: 2 } },
  // purana lodge, khamosh sadak, raat — kahani ke liye (koi bus/car/dukaan nahi)
  lodge_bahar: { label: "पुराना लॉज (बाहर, रात)", crowd: 0, bands: [[600, 700]], animals: [], birds: {},
                 quiet: true, interior: false },
  // LODGE ANDAR — reception: counter, register, kamre ki chaabi, ek lamp
  lodge_andar: { label: "लॉज (अंदर, काउंटर)", crowd: 0, bands: [[600, 700]], animals: [], birds: {},
                 quiet: true, interior: true },
  // COLONY — kai ghar, log, jaanwar, ped. Zinda jagah.
  // research: basti ghani hoti hai — tang galiyan, mili-juli quality, 3 depth layer
  colony:      { label: "कॉलोनी (आबाद)", crowd: 12,
                 bands: [[500, 556], [556, 622], [622, 704]],
                 animals: ["dog", "dog", "dog", "cat", "cat", "cow", "goat", "goat", "chicken", "chicken", "chicken"],
                 birds: { sparrow: 6, pigeon: 5, crow: 3, kite: 2, parrot: 2, perched: 8, ground: 5 } },
  purani_sadak:{ label: "पुरानी सड़क (वीरान)", crowd: 0, bands: [[605, 705]], animals: [], birds: {},
                 quiet: true, interior: false },
  nala:        { label: "गाँव का नाला", crowd: 4, bands: [[610, 700]], animals: ["cow", "goat", "dog"], birds: { egret: 2, ground: 4, perched: 4 } },
  nadi_ghat:   { label: "नदी और घाट", crowd: 6, bands: [[628, 712]], animals: ["cow"], birds: { flock: "saras", perched: 3, ducks: 3, kite: 1 } },
  ghana_jungle:{ label: "घना जंगल", crowd: 0, bands: [[610, 680]], animals: ["elephant", "deer", "tiger", "monkey", "leopard"], birds: { parrot: 4, perched: 4, kite: 1 }, vines: true },
  shehar2:     { label: "भीड़ वाला शहर", crowd: 18, bands: [[478, 500], [630, 712]], traffic: 8, animals: ["cow", "dog"], birds: { perched: 8, ground: 4, kite: 1 }, road: true },
  gaon2:       { label: "भरा-पूरा गाँव", crowd: 8, bands: [[590, 680]], animals: ["cow", "buffalo", "goat", "dog", "pig"], birds: { perched: 6, ground: 5, egret: 1, flock: "saras" } },
};
export const isWorld2 = (k) => !!WORLDS2[k];

const night = (time) => time === "night";
const dk = (c, time) => (time === "night" ? shade(c, -0.55) : time === "evening" ? shade(c, -0.12) : c);
const wrap = (x, off, P) => ((((x - off) % P) + P) % P);

// ---------- pahad ki qataar: chotiyan, roshni wala aur chhaya wala pehlu, barf
function range(ctx, camX, par, baseY, amp, col, time, seed, o = {}) {
  const P = 2600, off = camX * par, n = o.n || 9;
  const peaks = []; for (let i = 0; i < n; i++) peaks.push([(i / n) * P + hash(seed + i) * P / n * 0.5, baseY - amp * (0.45 + hash(seed * 3 + i) * 0.55)]);
  for (let rep = -1; rep <= 1; rep++) {
    const ox = -(off % P) + rep * P;
    if (ox > W + 200 || ox + P < -200) continue;
    const pts = [[ox - 100, HG]];
    for (let i = 0; i < n; i++) { const [px, py] = peaks[i]; const vx = ox + px; pts.push([vx - P / n * 0.45, baseY - amp * 0.15 * hash(seed + i * 7)]); pts.push([vx, py]); }
    pts.push([ox + P + 100, baseY]); pts.push([ox + P + 100, HG]);
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]); ctx.closePath();
    ctx.fillStyle = dk(col, time); ctx.fill();
    // chhaya wala pehlu (dhoop baayein se)
    for (let i = 0; i < n; i++) {
      const [px, py] = peaks[i], vx = ox + px;
      ctx.beginPath(); ctx.moveTo(vx, py); ctx.lineTo(vx + P / n * 0.5, baseY); ctx.lineTo(vx + P / n * 0.08, baseY); ctx.closePath();
      ctx.fillStyle = dk(shade(col, -0.18), time); ctx.fill();
      if (o.strata) { ctx.strokeStyle = dk(shade(col, -0.25), time); ctx.lineWidth = 1.2; for (let k = 1; k < 4; k++) { const yy = py + (baseY - py) * k / 4; ctx.beginPath(); ctx.moveTo(vx - (yy - py) * 0.6, yy); ctx.lineTo(vx + (yy - py) * 0.4, yy + 6); ctx.stroke(); } }
      if (o.snow && py < baseY - amp * 0.55) {
        const sh = (baseY - py) * 0.28;
        ctx.beginPath(); ctx.moveTo(vx, py); ctx.lineTo(vx + sh * 0.7, py + sh); ctx.lineTo(vx + sh * 0.3, py + sh * 0.8); ctx.lineTo(vx, py + sh * 1.1); ctx.lineTo(vx - sh * 0.35, py + sh * 0.75); ctx.lineTo(vx - sh * 0.8, py + sh); ctx.closePath();
        ctx.fillStyle = night(time) ? "#9aa6c4" : "#f6f9fc"; ctx.fill();
      }
      if (o.pines) { ctx.fillStyle = dk(shade(col, -0.35), time); for (let k = 0; k < 12; k++) { const tx = vx - P / n * 0.4 + hash(seed + i * 13 + k) * P / n * 0.9, ty = baseY - hash(seed + k * 3 + i) * amp * 0.25; const s = 10 + hash(k + i) * 10; ctx.beginPath(); ctx.moveTo(tx - s * 0.35, ty); ctx.lineTo(tx, ty - s * 1.4); ctx.lineTo(tx + s * 0.35, ty); ctx.fill(); } }
    }
  }
}

// ---------- behta paani (patti): lehar, chamak, parchhai
function waterBand(ctx, y0, y1, camX, t, time, o = {}) {
  const n = night(time);
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, n ? "#16305a" : o.top || "#4aa3d0"); g.addColorStop(1, n ? "#22467a" : o.bot || "#7cc8e2");
  ctx.fillStyle = g; ctx.fillRect(0, y0, W, y1 - y0);
  if (o.reflect) { // kinare ke pedon ki parchhai (ulta, laharon se kaanpti)
    ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = n ? "#0a1a30" : "#2a6a3a";
    for (let i = 0; i < 18; i++) { const x = ((hash(i * 3.3) * 2600 - camX * 0.5) % 2600 + 2600) % 2600 - 200; const h = 30 + hash(i) * 50; ctx.beginPath(); ctx.ellipse(x + Math.sin(t * 2 + i) * 3, y0 + h * 0.5, 30 + hash(i * 7) * 30, h * 0.6, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  const flow = o.flow ?? 0;   // + = daayein behna (m/s, cartoon)
  ctx.strokeStyle = n ? "rgba(200,220,255,0.22)" : "rgba(255,255,255,0.55)"; ctx.lineWidth = 2; ctx.lineCap = "round";
  const rows = Math.max(3, Math.round((y1 - y0) / 14));
  for (let r = 0; r < rows; r++) {
    const yy = y0 + 6 + r * (y1 - y0 - 10) / rows, d = depth2(yy);
    const sp = flow * 40 * d, len = 14 + 20 * d;
    for (let i = 0; i < 9; i++) {
      const x = ((hash(r * 17 + i) * 1500 + sp * t - camX * d) % 1500 + 1500) % 1500 - 110;
      ctx.beginPath(); ctx.moveTo(x, yy + Math.sin(t * 2 + i) * 1.5); ctx.lineTo(x + len, yy + Math.sin(t * 2 + i + 1) * 1.5); ctx.stroke();
    }
  }
  // chamak (sparkle)
  if (!n) { ctx.fillStyle = "rgba(255,255,255,0.8)"; for (let i = 0; i < 20; i++) { const a = (t * 2 + hash(i) * 6) % 2; if (a > 0.3) continue; ell(ctx, hash(i * 9) * W, y0 + hash(i * 4) * (y1 - y0), 3 * (1 - a / 0.3), 1); ctx.fill(); } }
  // kinare ki jhaag
  ctx.fillStyle = n ? "rgba(200,220,255,0.15)" : "rgba(255,255,255,0.5)";
  ctx.beginPath(); ctx.moveTo(0, y1); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, y1 - 3 + Math.sin(x * 0.05 + t * 3) * 2); ctx.lineTo(W, y1 + 3); ctx.lineTo(0, y1 + 3); ctx.fill();
}

// ---------- chattan ki deewar (cliff) — gufa aur jharne ke liye
function cliff(ctx, x0, x1, top, bottom, col, time, seed) {
  const pts = [[x0, bottom]];
  for (let i = 0; i <= 12; i++) { const x = lerp(x0, x1, i / 12); pts.push([x + (hash(seed + i) - 0.5) * 20, top + hash(seed * 2 + i) * 50 - (i > 2 && i < 10 ? 20 : 0)]); }
  pts.push([x1, bottom]);
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]); ctx.closePath(); fillStroke(ctx, dk(col, time), 2.5);
  // parten (strata) aur daraar
  ctx.save(); ctx.clip();
  ctx.strokeStyle = dk(shade(col, -0.22), time); ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) { const yy = top + 40 + i * (bottom - top) / 9; ctx.beginPath(); ctx.moveTo(x0, yy + hash(i) * 10); for (let x = x0; x < x1; x += 60) ctx.lineTo(x, yy + Math.sin(x * 0.02 + i) * 8); ctx.stroke(); }
  for (let i = 0; i < 10; i++) { const cx = lerp(x0, x1, hash(seed + i * 5)), cy = lerp(top, bottom, hash(seed + i * 7)); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 12, cy + 30); ctx.lineTo(cx + 4, cy + 60); ctx.stroke(); }
  ctx.fillStyle = dk(shade(col, 0.12), time); for (let i = 0; i < 14; i++) { ell(ctx, lerp(x0, x1, hash(i * 3 + seed)), lerp(top, bottom, hash(i * 11 + seed)), 30, 12, -0.2); ctx.fill(); }
  // kai (moss) aur ghaas
  ctx.fillStyle = dk("#4a7a3a", time); for (let i = 0; i < 18; i++) { ell(ctx, lerp(x0, x1, hash(i * 13 + seed)), top + 10 + hash(i * 17) * 30, 25, 8); ctx.fill(); }
  ctx.restore();
}

// ---------------------------------------------------------------- BACK (sky ke baad)
export function drawBack2(ctx, name, time, camX, t, seed) {
  switch (name) {
    case "parvat":
      range(ctx, camX, 0.04, HOR - 40, 260, "#8696b6", time, seed, { snow: true, n: 6 });
      range(ctx, camX, 0.1, HOR - 5, 170, "#7a7066", time, seed + 5, { strata: true, pines: true, n: 8 });
      range(ctx, camX, 0.22, HOR + 15, 70, "#6a9a5a", time, seed + 9, { pines: true, n: 10 });
      break;
    case "gufa": case "jharna":
      range(ctx, camX, 0.05, HOR - 20, 200, "#8a9aba", time, seed, { snow: name === "gufa", n: 6 });
      range(ctx, camX, 0.15, HOR + 10, 90, "#5f8f55", time, seed + 3, { pines: true, n: 9 });
      break;
    case "gufa_andar": {
      const g = ctx.createLinearGradient(0, 0, 0, HG); g.addColorStop(0, "#1a1410"); g.addColorStop(1, "#2e241c");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, HG);
      // peechhe ki deewar: ubhri chattanein
      ctx.fillStyle = "#3a2e24"; for (let i = 0; i < 16; i++) { const x = wrap(hash(i) * 2600, camX * 0.3, 2600) - 300; ell(ctx, x, 200 + hash(i * 5) * 260, 120 + hash(i * 3) * 120, 90 + hash(i * 7) * 60); ctx.fill(); }
      ctx.fillStyle = "#4a3a2c"; for (let i = 0; i < 10; i++) { const x = wrap(hash(i * 9) * 2600, camX * 0.45, 2600) - 300; ell(ctx, x, 300 + hash(i) * 200, 90, 50); ctx.fill(); }
      break;
    }
    case "jheel": case "nadi_ghat": case "nala": case "gaon2":
      range(ctx, camX, 0.06, HOR - 10, 120, "#7f9fb0", time, seed, { n: 7 });
      range(ctx, camX, 0.14, HOR + 8, 60, "#79aa62", time, seed + 4, { n: 9, pines: false });
      if (name === "gaon2" || name === "nala") { // door ke khet
        for (let i = 0; i < 9; i++) { const ox = wrap(i * 260, camX * 0.3, 2340) - 200; ctx.fillStyle = dk(["#a8c95a", "#d9c35a", "#8fbf55", "#c7d670"][i % 4], time); ctx.beginPath(); ctx.moveTo(ox, HOR + 2); ctx.lineTo(ox + 260, HOR + 2); ctx.lineTo(ox + 280, HOR + 26); ctx.lineTo(ox + 20, HOR + 26); ctx.fill(); }
      }
      break;
    case "ghana_jungle":
      // tanon ki kai parten — door feeke, paas gehre (atmospheric perspective)
      for (let L = 0; L < 3; L++) {
        const par = 0.12 + L * 0.15, col = night(time) ? ["#0e2016", "#0b1a12", "#08140e"][L] : ["#7aa888", "#4f8a5e", "#2f6a40"][L];
        ctx.fillStyle = col; ctx.fillRect(0, 0, W, HOR + 30);
        for (let i = 0; i < 22; i++) { const x = wrap(hash(L * 50 + i) * 2600, camX * par, 2600) - 200, w = 14 + L * 10 + hash(i) * 14; ctx.fillStyle = night(time) ? shade(col, -0.3) : shade(col, -0.25); ctx.fillRect(x, 0, w, HOR + 40); }
        ctx.fillStyle = night(time) ? shade(col, 0.05) : shade(col, 0.08);
        for (let i = 0; i < 26; i++) { const x = wrap(hash(L * 70 + i) * 2600, camX * par, 2600) - 200; ell(ctx, x, 40 + hash(i * 3 + L) * 160, 90, 60); ctx.fill(); }
      }
      if (!night(time)) { // roshni ki kirne (god rays)
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 5; i++) { const x = wrap(hash(i * 4.4) * 2000, camX * 0.2, 2000) - 300; const a = 0.06 + 0.03 * Math.sin(t * 0.6 + i); const g = ctx.createLinearGradient(x, 0, x + 180, HOR + 200); g.addColorStop(0, `rgba(255,250,200,${a})`); g.addColorStop(1, "rgba(255,250,200,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 70, 0); ctx.lineTo(x + 260, HOR + 230); ctx.lineTo(x + 140, HOR + 230); ctx.fill(); }
        ctx.restore();
      }
      break;
    case "lodge_bahar": case "purani_sadak": {
      // AKELA GHAR — Arjun: "aaspaas koi market nahi, koi colony nahi, akela ghar hai"
      // Isliye: koi skyline nahi, koi padosi imarat nahi. Sirf khamosh raat, dhundh, aur zameen.
      // Door ki dhundaar — bas ek halki silhoutte, koi dukaan/bank nahi.
      if (night(time)) {
        const g = ctx.createLinearGradient(0, HOR - 150, 0, HOR + 20);
        g.addColorStop(0, "rgba(0,0,0,0)");
        g.addColorStop(1, "rgba(40,52,80,0.55)");
        ctx.fillStyle = g; ctx.fillRect(0, HOR - 150, W, 172);
      }
      break;
    }
    case "lodge_andar": {
      // reception ki deewar — purana plaster, chaabi ka board, ek bulb
      const g = ctx.createLinearGradient(0, 0, 0, HOR + 40);
      g.addColorStop(0, "#3a3229"); g.addColorStop(1, "#4a4034");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, HOR + 40);
      // peeling patches
      ctx.fillStyle = "#322b23";
      for (let i = 0; i < 14; i++) {
        const x = wrap(hash(i * 7.3) * 2400, camX * 0.15, 2400) - 200;
        ell(ctx, x, 140 + hash(i * 3.1) * 240, 26 + hash(i) * 40, 18 + hash(i * 5) * 26); ctx.fill();
      }
      // ek bulb chhat se latakta — warna reception me kuch dikhta hi nahi
      const bx0 = wrap(700, camX * 0.2, 2600) - 200;
      ctx.strokeStyle = "#2a2018"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx0, 0); ctx.lineTo(bx0, 96); ctx.stroke();
      ctx.beginPath(); ctx.arc(bx0, 108, 13, 0, 7); ctx.fillStyle = "#ffe9a8"; ctx.fill();
      const gg = ctx.createRadialGradient(bx0, 108, 6, bx0, 108, 300);
      gg.addColorStop(0, "rgba(255,225,150,0.42)");
      gg.addColorStop(0.45, "rgba(255,205,120,0.16)");
      gg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gg; ctx.fillRect(bx0 - 320, 0, 640, 420);

      // chaabi ka board — kamre 1..9
      const bx = wrap(980, camX * 0.22, 2600) - 200;
      ctx.fillStyle = "#5a4a34"; ctx.fillRect(bx, 150, 150, 120);
      ctx.strokeStyle = "#2a2018"; ctx.lineWidth = 2; ctx.strokeRect(bx, 150, 150, 120);
      for (let r = 0; r < 3; r++) for (let c2 = 0; c2 < 3; c2++) {
        ctx.fillStyle = "#c9b48a";
        ctx.fillRect(bx + 14 + c2 * 46, 164 + r * 36, 10, 22);      // latakti chaabi
        ctx.fillStyle = "#8a7a5a";
        ctx.fillRect(bx + 8 + c2 * 46, 190 + r * 36, 24, 5);
      }
      break;
    }
    case "colony": {
      // aabaad colony — kai chhoti imaratein, darwaze, khidkiyan, bijli ke taar
      const P = 3000;
      for (let L = 0; L < 2; L++) {
        const par = 0.10 + L * 0.09;
        const col = night(time) ? ["#2b3450", "#232b42"][L] : ["#c8cfd6", "#aab4c0"][L];
        ctx.fillStyle = col;
        for (let i = 0; i < 30; i++) {
          const w = 80 + hash(L * 91 + i) * 110;
          const h = 110 + hash(L * 53 + i) * (L ? 130 : 90);
          const sx = wrap(i * 130 + hash(i * 3) * 50, camX * par, P) - 200;
          ctx.fillRect(sx, HOR + 6 - h, w, h);
          if (night(time)) {
            ctx.fillStyle = "rgba(255,205,120,0.55)";
            for (let k = 0; k < 8; k++)
              if (hash(i * 31 + k + L) < 0.45)
                ctx.fillRect(sx + 8 + (k % 3) * (w / 3.4), HOR - h + 18 + Math.floor(k / 3) * 26, 7, 9);
            ctx.fillStyle = col;
          }
        }
      }
      break;
    }
    case "shehar2": {
      // door ka skyline + dhundh
      const P = 2600;
      for (let L = 0; L < 2; L++) {
        const par = 0.08 + L * 0.08, col = night(time) ? ["#1e2a4a", "#18223e"][L] : ["#a9b8c8", "#8fa0b4"][L];
        let x = 0; ctx.fillStyle = col;
        for (let i = 0; i < 40; i++) { const w = 60 + hash(L * 100 + i) * 90, h = 90 + hash(L * 50 + i) * (L ? 230 : 160); const sx = wrap(x, camX * par, P) - 200; ctx.fillRect(sx, HOR + 5 - h, w, h); if (night(time)) { ctx.fillStyle = "rgba(255,210,120,0.6)"; for (let k = 0; k < 10; k++) if (hash(i * 31 + k + L) < 0.4) ctx.fillRect(sx + 6 + (k % 4) * (w / 4.5), HOR - h + 14 + Math.floor(k / 4) * 22, 6, 8); ctx.fillStyle = col; } x += w + 8; }
      }
      break;
    }
  }
}

// ---------------------------------------------------------------- GROUND (zameen)
export function drawGround2(ctx, name, time, camX, t, seed) {
  const off = (y) => camX * depth2(y);
  const band = (y0, y1, c) => { ctx.fillStyle = dk(c, time); ctx.fillRect(0, y0, W, y1 - y0); };
  const tufts = (y0, y1, n, c) => { ctx.strokeStyle = dk(c, time); ctx.lineWidth = 2; ctx.lineCap = "round"; for (let i = 0; i < n; i++) { const y = y0 + hash(seed + i * 3.1) * (y1 - y0), x = wrap(hash(seed + i * 7.3) * 3000, off(y), 3000) - 200, s = 8 * depth2(y); if (x < -10 || x > W + 10) continue; for (const d of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(x + d * s * 0.4, y); ctx.lineTo(x + d * s * 0.8, y - s * (1.2 - Math.abs(d) * 0.3)); ctx.stroke(); } } };
  const pebbles = (y0, y1, n, c) => { ctx.fillStyle = dk(c, time); for (let i = 0; i < n; i++) { const y = y0 + hash(seed + i * 5.7) * (y1 - y0), x = wrap(hash(seed + i * 2.9) * 3000, off(y), 3000) - 200; ell(ctx, x, y, 5 * depth2(y), 2.5 * depth2(y)); ctx.fill(); } };
  const path = (y0, y1, c) => { ctx.fillStyle = dk(c, time); ctx.beginPath(); ctx.moveTo(0, y0); for (let x = 0; x <= W; x += 40) ctx.lineTo(x, y0 + Math.sin((x + off(y0)) * 0.012) * 6); for (let x = W; x >= 0; x -= 40) ctx.lineTo(x, y1 + Math.sin((x + off(y1)) * 0.01 + 2) * 7); ctx.closePath(); ctx.fill(); };
  switch (name) {
    case "parvat": band(HOR, HG, "#7a9a5a"); band(HOR, 520, "#8aa86a"); path(598, 690, "#a89880"); pebbles(600, 688, 90, "#8a7a66"); tufts(HOR + 5, 595, 90, "#5a7a42"); tufts(692, HG, 30, "#5a7a42"); break;
    case "gufa": band(HOR, HG, "#8a8070"); path(608, 702, "#a89a86"); pebbles(470, HG, 140, "#6a6258"); tufts(HOR + 5, 600, 50, "#5a7a42"); break;
    case "gufa_andar": {
      band(470, HG, "#3e3228");
      const g = ctx.createLinearGradient(0, 470, 0, HG); g.addColorStop(0, "rgba(0,0,0,0.4)"); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(0, 470, W, 250);
      pebbles(480, HG, 120, "#5a4a3a");
      // paani ka gaddha (tapakti boondon se chhalle)
      const px = wrap(700, off(660), 2600) - 300; ctx.fillStyle = "#2a3a4a"; ell(ctx, px, 665, 170, 26); ctx.fill();
      for (let k = 0; k < 3; k++) { const a = ((t + k * 0.5) % 1.5) / 1.5; ctx.strokeStyle = `rgba(160,200,230,${0.6 * (1 - a)})`; ctx.lineWidth = 1.5; ell(ctx, px - 40 + k * 40, 665, 6 + a * 40, (6 + a * 40) * 0.2); ctx.stroke(); }
      break;
    }
    case "jharna": band(HOR, HG, "#6a9a52"); waterBand(ctx, 560, 630, camX, t, time, { flow: 1.5, top: "#3f9ac8", bot: "#6cc0de" }); band(630, 642, "#a8987a"); band(642, HG, "#7aac5a"); tufts(645, HG, 60, "#4f8a3a"); pebbles(632, 642, 40, "#7a6a56"); break;
    case "jheel": band(HOR, 490, "#7aaa5a"); waterBand(ctx, 490, 628, camX, t, time, { reflect: true, flow: 0.15, top: "#3a8fbe", bot: "#6ab8d8" }); band(628, 642, "#b8a47a"); band(642, HG, "#88bb62"); tufts(645, HG, 70, "#5a9a42"); break;
    case "nadi_ghat": band(HOR, 505, "#9a8a70"); waterBand(ctx, 505, 610, camX, t, time, { flow: 2.2, top: "#4a96b8", bot: "#78bcd4" }); band(610, 628, "#c8b48a"); band(628, HG, "#d8c49a"); pebbles(630, HG, 60, "#a8946a"); break;
    case "nala": {
      band(HOR, HG, "#8cc463"); path(600, 690, "#cfa874"); tufts(HOR + 5, HG, 160, "#5f9e44");
      // nala tirchha bahta: peechhe-baayein se aage-daayein
      const n = night(time);
      ctx.fillStyle = n ? "#1c3a60" : "#5aa8d0";
      const off0 = off(560) % 900;
      ctx.beginPath();
      const cx = (y) => 300 + (y - 470) * 2.1 - off(y) * 0.0 + Math.sin(y * 0.03) * 20 - camX * depth2(y);
      for (let y = 470; y <= HG; y += 10) ctx.lineTo(cx(y) - 20 - (y - 470) * 0.28, y);
      for (let y = HG; y >= 470; y -= 10) ctx.lineTo(cx(y) + 20 + (y - 470) * 0.28, y);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = n ? "rgba(200,220,255,0.25)" : "rgba(255,255,255,0.6)"; ctx.lineWidth = 2;
      for (let i = 0; i < 26; i++) { const k = ((hash(i) + t * 0.12) % 1), y = 470 + k * 250, x = cx(y) + (hash(i * 3) - 0.5) * (20 + (y - 470) * 0.4); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 10 * depth2(y), y + 5 * depth2(y)); ctx.stroke(); }
      ctx.fillStyle = dk("#8a8478", time); for (let i = 0; i < 10; i++) { const y = 480 + hash(i * 7) * 230; ell(ctx, cx(y) + (hash(i) - 0.5) * (30 + (y - 470) * 0.5), y, 9 * depth2(y), 5 * depth2(y)); ctx.fill(); }
      break;
    }
    case "ghana_jungle": band(HOR, HG, "#2f6a30"); { const g = ctx.createLinearGradient(0, HOR, 0, HG); g.addColorStop(0, "rgba(10,30,10,0.5)"); g.addColorStop(1, "rgba(0,0,0,0.05)"); ctx.fillStyle = g; ctx.fillRect(0, HOR, W, HG - HOR); } path(606, 676, "#7a5a3a"); tufts(HOR + 5, 600, 220, "#1f5a22"); tufts(680, HG, 80, "#1f5a22"); ctx.fillStyle = dk("#8a6a2a", time); for (let i = 0; i < 60; i++) { const y = 470 + hash(i * 2.2) * 250, x = wrap(hash(i * 5.5) * 3000, off(y), 3000) - 200; ell(ctx, x, y, 4 * depth2(y), 2 * depth2(y), hash(i)); ctx.fill(); } break;
    case "lodge_andar": {
      band(HOR, 512, "#3d342a");          // deewar ka neeche
      band(512, 600, "#4a3f32");          // farsh
      band(600, HG, "#42382c");
      break;
    }
    case "colony": {
      band(HOR, 540, "#4a4a44");            // aangan
      band(540, 620, "#3f3f3a");
      band(620, HG, "#45453f");             // gali
      tufts(HOR + 8, 545, 60, "#4a6a3c");
      pebbles(628, 706, 40, "#55554e");
      break;
    }
    case "shehar2": band(HOR, 505, "#c9ccd2"); band(503, 512, "#8d9099"); band(512, 605, "#55585f"); { ctx.fillStyle = dk("#f2f2f2", time); const o = off(558) % 120; for (let x = -o - 120; x < W + 120; x += 120) ctx.fillRect(x, 556, 60, 5); } band(605, 616, "#8d9099"); band(616, HG, "#bfc3c9"); { ctx.strokeStyle = dk("#a9adb4", time); ctx.lineWidth = 1.5; const o = off(668) % 90; for (let x = -o - 90; x < W + 90; x += 90) { ctx.beginPath(); ctx.moveTo(x, 616); ctx.lineTo(x - 18, HG); ctx.stroke(); } } break;
    case "gaon2": band(HOR, HG, "#8cc463"); path(585, 685, "#cfa874"); pebbles(590, 682, 50, "#b08a58"); tufts(HOR + 5, 580, 90, "#5f9e44"); tufts(688, HG, 40, "#5f9e44"); break;
    case "lodge_bahar": case "purani_sadak": {
      // research: near plane sabse dark; geele raste par roshni ka aks
      band(HOR, 512, "#3a4152");              // aangan / deewar ke neeche
      band(512, 600, "#454b57");              // geele raste ka kinara
      band(600, HG, "#383e48");               // sadak
      // horizon par halki roshni — depth ka pehla step
      { const g = ctx.createLinearGradient(0, HOR - 30, 0, 512);
        g.addColorStop(0, night(time) ? "rgba(120,140,180,0.16)" : "rgba(255,255,255,0.10)");
        g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(0, HOR - 30, W, 542 - HOR); }
      // puddle — do-teen, halki roshni ka aks
      for (let i = 0; i < 5; i++) {
        const px = wrap(i * 320 + hash(i * 7) * 200, off(640) * 0.9, 2600) - 200;
        const py = 630 + hash(i * 3) * 55, rw = 40 + hash(i * 11) * 55;
        ctx.fillStyle = night(time) ? "rgba(120,150,190,0.16)" : "rgba(200,220,240,0.35)";
        ell(ctx, px, py, rw, rw * 0.22); ctx.fill();
        // lamp ka peela aks
        if (night(time)) {
          ctx.fillStyle = "rgba(255,196,110,0.10)";
          ell(ctx, px + rw * 0.3, py + 2, rw * 0.5, rw * 0.12); ctx.fill();
        }
      }
      pebbles(612, 700, 26, "#3a4048");
      // ghaas — natural zameen, khaali maidan nahi
      tufts(HOR + 10, 596, 70, "#3d5240");
      tufts(700, HG, 34, "#34462f");
      break;
    }
  }
}

// ---------------------------------------------------------------- MID (gufa ka munh, jharna — cheezon se pehle)
export function drawMid2(ctx, name, time, camX, t, seed) {
  if (name === "gufa") {
    const d = depth2(470), ox = 640 - camX * d * 0.9;
    cliff(ctx, ox - 900, ox + 900, 90, 480, "#8a7f72", time, seed);
    // gufa ka munh: andhera gehra hota jaata
    const mx = ox + 60, my = 480;
    ctx.beginPath(); ctx.moveTo(mx - 170, my); ctx.bezierCurveTo(mx - 190, my - 180, mx - 80, my - 250, mx + 10, my - 245); ctx.bezierCurveTo(mx + 120, my - 240, mx + 190, my - 150, mx + 170, my); ctx.closePath();
    const g = ctx.createRadialGradient(mx, my - 60, 10, mx, my - 80, 230); g.addColorStop(0, "#050404"); g.addColorStop(0.6, "#120e0a"); g.addColorStop(1, "#2e2620");
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = OL; ctx.stroke();
    // munh ke kinare par latakti nukeeli chattanein (stalactites) + belein
    ctx.fillStyle = dk("#7a6f62", time);
    for (let i = 0; i < 9; i++) { const x = mx - 130 + i * 32, top = my - 235 + Math.abs(i - 4) * 18; ctx.beginPath(); ctx.moveTo(x - 10, top); ctx.lineTo(x, top + 25 + hash(i) * 25); ctx.lineTo(x + 10, top); ctx.fill(); }
    ctx.strokeStyle = dk("#3a6a2a", time); ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) { const x = mx - 150 + i * 50, L = 60 + hash(i * 3) * 90, sw = Math.sin(t * 1.2 + i) * 5; ctx.beginPath(); ctx.moveTo(x, my - 240 + Math.abs(i - 3) * 20); ctx.quadraticCurveTo(x + sw, my - 200, x + sw * 1.5, my - 240 + L); ctx.stroke(); }
    // andar se aati thandi hawa / do aankhen (kabhi kabhi chamakti)
    if (((t + seed) % 7) < 0.4) { ctx.fillStyle = "#ffdd55"; ell(ctx, mx - 15, my - 70, 4, 3); ctx.fill(); ell(ctx, mx + 8, my - 70, 4, 3); ctx.fill(); }
  }
  if (name === "jharna") {
    const d = depth2(470), ox = 640 - camX * d * 0.7;
    cliff(ctx, ox - 1000, ox + 1000, 60, 572, "#7a7268", time, seed);
    // jharna: upar se girta paani (gravity: v = √(2gh) — neeche tez, dhaariyan lambi)
    const fx = ox, top = 120, bot = 575, w0 = 80, w1 = 150;
    const g = ctx.createLinearGradient(0, top, 0, bot); g.addColorStop(0, night(time) ? "#3a5a8a" : "#bfe6f6"); g.addColorStop(1, night(time) ? "#5a7aa8" : "#eaf8ff");
    ctx.beginPath(); ctx.moveTo(fx - w0 / 2, top); ctx.lineTo(fx + w0 / 2, top); ctx.lineTo(fx + w1 / 2, bot); ctx.lineTo(fx - w1 / 2, bot); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = night(time) ? "rgba(200,220,255,0.35)" : "rgba(255,255,255,0.9)"; ctx.lineCap = "round";
    for (let i = 0; i < 30; i++) {
      const lane = hash(i * 3.3) - 0.5;
      const u = ((t * 0.9 + hash(i)) % 1);          // 0..1 girne ka hissa
      const y = top + (bot - top) * u * u;           // y ∝ t² (gravity)
      const vy = 2 * u;                              // raftaar badhti
      const w = lerp(w0, w1, (y - top) / (bot - top));
      ctx.lineWidth = 2 + hash(i) * 2;
      ctx.beginPath(); ctx.moveTo(fx + lane * w, y); ctx.lineTo(fx + lane * w, y + 10 + vy * 30); ctx.stroke();
    }
    // neeche jhaag aur dhundh (mist)
    for (let i = 0; i < 16; i++) { const a = (t * 0.6 + hash(i)) % 1; ctx.fillStyle = `rgba(255,255,255,${0.35 * (1 - a)})`; ell(ctx, fx + (hash(i * 5) - 0.5) * w1 * 1.6, bot - a * 70, 20 + a * 40, 12 + a * 20); ctx.fill(); }
    if (!night(time)) { ctx.save(); ctx.globalAlpha = 0.25; const cols = ["#ff4d4d", "#ffb84d", "#fff04d", "#4dff6a", "#4db8ff", "#9b59ff"]; cols.forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(fx + 40, bot + 40, 150 + i * 6, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke(); }); ctx.restore(); }
  }
}

// ---------------------------------------------------------------- FRONT (sabke upar)
export function drawFront2(ctx, name, time, camX, t, seed) {
  if (name === "gufa_andar") {
    // chhat se latakti chattanein (stalactites) — paas wali tez parallax
    ctx.fillStyle = "#2a2018";
    ctx.fillRect(0, 0, W, 40);
    for (let i = 0; i < 26; i++) { const x = wrap(hash(i * 2.7) * 2600, camX * 1.05, 2600) - 200, L = 60 + hash(i * 5) * 150, w = 18 + hash(i * 3) * 26; ctx.beginPath(); ctx.moveTo(x - w, 30); ctx.quadraticCurveTo(x - w * 0.3, L * 0.6, x, L); ctx.quadraticCurveTo(x + w * 0.3, L * 0.6, x + w, 30); ctx.closePath(); fillStroke(ctx, i % 2 ? "#4a3a2c" : "#3e3024", 2); }
    // tapakti boondein (gravity)
    for (let i = 0; i < 6; i++) { const x = wrap(hash(i * 2.7) * 2600, camX * 1.05, 2600) - 200, L = 60 + hash(i * 5) * 150; const a = (t * 0.8 + hash(i * 9)) % 1.2; if (a < 1) { const y = L + 0.5 * 9.81 * a * a * 120; if (y < 700) { ctx.fillStyle = "rgba(150,200,230,0.9)"; ell(ctx, x, y, 2, 4); ctx.fill(); } } }
    // munh se aati roshni ki kiran
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const g = ctx.createLinearGradient(100, 0, 500, 700); g.addColorStop(0, "rgba(255,240,200,0.22)"); g.addColorStop(1, "rgba(255,240,200,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(60 - camX * 0.2, 0); ctx.lineTo(260 - camX * 0.2, 0); ctx.lineTo(700 - camX * 0.2, 720); ctx.lineTo(300 - camX * 0.2, 720); ctx.fill();
    ctx.restore();
    // kinaron par andhera (vignette tez)
    const v = ctx.createRadialGradient(W / 2, HG / 2, 150, W / 2, HG / 2, 780); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.75)"); ctx.fillStyle = v; ctx.fillRect(0, 0, W, HG);
  }
}

// gufa ke andar ki zameen par ubhri chattanein (stalagmites) — row se
export function drawStalagmite(ctx, x, y, ppm, seed, sc = 1) {
  const h = (0.6 + hash(seed) * 1.0) * ppm * sc, w = h * 0.35;
  ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w * 0.3, y - h * 0.6, x, y - h); ctx.quadraticCurveTo(x + w * 0.3, y - h * 0.6, x + w, y); ctx.closePath(); fillStroke(ctx, "#5a4a3a", Math.max(1, ppm * 0.02));
  ctx.strokeStyle = "#4a3a2c"; ctx.lineWidth = 1; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - w * (1 - i * 0.22), y - h * i * 0.2); ctx.lineTo(x + w * (1 - i * 0.22), y - h * i * 0.2); ctx.stroke(); }
}
export function drawCrystal(ctx, x, y, ppm, t, seed) {
  const s = (0.3 + hash(seed) * 0.3) * ppm, glow = 0.5 + 0.5 * Math.sin(t * 2 + seed);
  for (let i = 0; i < 3; i++) { const a = -0.4 + i * 0.4; ctx.save(); ctx.translate(x + (i - 1) * s * 0.3, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-s * 0.12, 0); ctx.lineTo(-s * 0.12, -s * 0.8); ctx.lineTo(0, -s); ctx.lineTo(s * 0.12, -s * 0.8); ctx.lineTo(s * 0.12, 0); ctx.closePath(); fillStroke(ctx, `rgba(${120 + glow * 60},${200 + glow * 40},255,0.85)`, 1.2); ctx.restore(); }
}

// ---------------------------------------------------------------- ROWS: is duniya ki sthir cheezein
// add(kind, type, x, y, o)  kind: building2 | plant2 | plant (base) | building (base) | prop (base) | pole | stalag | crystal | water_ent
export function rows2(name, span, time, R) {
  const E = []; const nt = night(time);
  const add = (kind, type, x, y, o = {}) => E.push({ kind, type, x0: x, y, o: { seed: Math.floor(R() * 99999), night: nt, ...o } });
  const fill = (y, step, fn) => { const d = depth2(y); for (let x = span[0] * d - 400; x < span[1] * d + W + 400; x += step * (0.75 + R() * 0.5)) fn(x); };
  const pick = (arr) => arr[Math.floor(R() * arr.length)];
  switch (name) {
    case "parvat":
      fill(480, 170, (x) => add("plant", "pine", x, 478 + R() * 40, { scale: 0.3 + R() * 0.15 }));
      fill(560, 260, (x) => add("plant2", pick(["boulder", "stone", "fern2"]), x, 560 + R() * 30, { scale: 0.3 + R() * 0.3, color: "#8a847c" }));
      fill(470, 1100, (x) => add("building", "hill_house", x, 470, { scale: 0.55, roof: "#b5453a", color: "#e8dcc8" }));
      fill(596, 900, (x) => add("prop", "railing", x, 596));
      fill(706, 240, (x) => add("plant2", pick(["stone", "fern2"]), x, 716, { scale: 0.5 }));
      fill(470, 1300, (x) => add("flags", "flags", x, 520, {}));
      break;
    case "gufa":
      fill(520, 260, (x) => add("plant2", pick(["boulder", "stone", "stone"]), x, 520 + R() * 60, { scale: 0.25 + R() * 0.3, color: "#857a6e" }));
      fill(705, 220, (x) => add("plant2", pick(["stone", "fern2", "mushroom"]), x, 716, { scale: 0.6 }));
      fill(500, 700, (x) => add("plant", "pine", x, 495, { scale: 0.32 }));
      break;
    case "gufa_andar":
      fill(520, 230, (x) => add("stalag", "stalag", x, 500 + R() * 60, { s: 0.5 }));
      fill(690, 380, (x) => add("stalag", "stalag", x, 716, { s: 0.6 }));
      fill(560, 380, (x) => add("crystal", "crystal", x, 560 + R() * 80, {}));
      break;
    case "jharna":
      fill(640, 200, (x) => add("plant2", pick(["stone", "stone", "fern2", "reeds"]), x, 636 + R() * 6, { scale: 0.35 + R() * 0.3, color: "#7a756c" }));
      fill(700, 200, (x) => add("plant2", pick(["fern2", "stone", "fern2"]), x, 716, { scale: 0.6 }));
      fill(560, 700, (x) => add("plant2", "boulder", x, 590, { scale: 0.45, color: "#6e6a62" }));
      break;
    case "jheel":
      fill(480, 210, (x) => add("plant", pick(["neem", "palm", "mango", "banyan"]), x, 478 + R() * 12, { scale: 0.32 + R() * 0.1 }));
      fill(470, 1200, (x) => add("building", "temple", x, 470, { scale: 0.45 }));
      fill(540, 260, (x) => add("plant2", pick(["lotus", "lilypad", "lilypad"]), x, 520 + R() * 90, { scale: 0.8 }));
      fill(630, 170, (x) => add("plant2", pick(["reeds", "reeds", "stone"]), x, 632, { scale: 0.6 }));
      fill(705, 240, (x) => add("plant2", pick(["fern2", "reeds"]), x, 716, { scale: 0.5 }));
      fill(560, 1100, (x) => add("vehicle", "boat", x, 560, { vx: 0.6 }));
      break;
    case "nadi_ghat":
      fill(470, 420, (x) => add("building2", "ghat", x, 506, { scale: 0.42 }));
      fill(470, 340, (x) => add("building", pick(["temple", "haveli", "temple", "house"]), x, 470, { scale: 0.48 }));
      fill(470, 700, (x) => add("building2", "gopuram", x, 470, { scale: 0.4 }));
      fill(540, 640, (x) => add("vehicle", "boat", x, 540 + R() * 25, { vx: 1.2 }));
      fill(620, 560, (x) => add("prop", pick(["umbrella", "pot"]), x, 626));
      fill(470, 900, (x) => add("plant", "banyan", x, 480, { scale: 0.32 }));
      break;
    case "nala":
      fill(470, 300, (x) => add("building2", pick(["mud_house", "mud_house", "cowshed"]), x, 470 + R() * 10, { scale: 0.6 }));
      fill(490, 280, (x) => add("plant2", pick(["peepal", "gulmohar", "amaltas", "coconut2"]), x, 486 + R() * 20, { scale: 0.32 + R() * 0.1, platform: false }));
      
      fill(700, 200, (x) => add("plant2", pick(["reeds", "stone", "fern2"]), x, 716, { scale: 0.5 }));
      fill(470, 440, (x) => add("pole", "pole", x, 500, {}));
      break;
    case "ghana_jungle":
      fill(470, 85, (x) => add("plant2", pick(["giant", "sal", "teak", "giant", "bamboo2"]), x, 468 + R() * 25, { scale: 0.32 + R() * 0.16 }));
      fill(530, 120, (x) => add("plant2", pick(["fern2", "giant", "bamboo2", "sal"]), x, 520 + R() * 60, { scale: 0.28 + R() * 0.14 }));
      fill(596, 110, (x) => add("plant2", pick(["fern2", "mushroom", "log", "fern2", "fern2", "stone", "fern2", "termite"]), x, 594 + R() * 8, { scale: R() < 0.2 ? 0.3 : 0.5 + R() * 0.3 }));
      fill(712, 150, (x) => add("plant2", pick(["fern2", "fern2", "stone"]), x, 718, { scale: 0.45 }));
      break;
    case "lodge_andar": {
      // COUNTER — ghar ke andar, jahan malik baithta hai
      add("prop", "counter", 700, 560, {});
      add("prop", "stool", 700, 600, {});
      add("prop", "frame", 300, 470, {});
      add("prop", "shelf", 1100, 500, {});
      break;
    }
    case "colony": {
      // kai chhote ghar, ped, khambhe, kuaan
      // mandir ek — colony ka beech
      add("building2", "mandir", 780, 470, { scale: 0.40 });
      // school ek
      add("building2", "school2", 320, 470, { scale: 0.34 });
      // GHANI basti — research: 'houses are cramped together along small lanes'
      fill(470, 250, (x) => add("building2", pick(["chawl", "shop_row", "kirana", "dhaba", "thana",
                                                    "post_office", "ruined_house", "bank"]), x, 470,
                                { scale: 0.38 + R() * 0.12 }));
      // doosri pankt — gali ke paar, chhote ghar (mili-juli quality)
      fill(498, 300, (x) => add("building2", pick(["mud_house", "kirana", "chai", "shop_row", "ruined_house"]),
                                x, 498, { scale: 0.30 + R() * 0.12 }));
      // bazaar ki chhoti chhatri wali dukaanein
      fill(500, 900, (x) => add("building2", "stall", x, 500, { scale: 0.44 }));  // 3-4 bas
      fill(492, 420, (x) => add("plant", pick(["neem", "mango", "tree_small", "bush"]), x, 492,
                                { scale: 0.34 + R() * 0.16 }));
      fill(505, 620, (x) => add("pole", "pole", x, 505, {}));
      fill(540, 900, (x) => add("plant", pick(["grass", "flower", "bush", "rock"]), x, 542, { scale: 0.7 }));
      fill(706, 620, (x) => add("plant", pick(["grass", "flower"]), x, 706, { scale: 0.7 }));
      fill(710, 900, (x) => add("plant", "rock", x, 710, { scale: 0.30 }));
      if (R() < 0.5) add("prop", "well", 300 + R() * 600, 500, {});
      // gaadiyan — scooter, car, cycle
      fill(608, 1200, (x) => add("vehicle", pick(["scooter", "car", "scooter"]), x, 608, { flip: R() < 0.5 }));
      break;
    }
    case "lodge_bahar": case "purani_sadak": {
      // research: "anavashyak hospital, bazaar, sadak, ped, vaahan, log mat jodo"
      // isliye: 1 lodge + 2 lamp + 1 sookha ped + deewar. Bas.
      // AKELA GHAR — ek hi lodge, ek lamp, ek deewar. Bas.
      add("building2", "lodge", 640, 470, { scale: 0.46 });
      add("prop", "street_lamp", 980, 620, { night: nt });     // ek hi lamp, darwaze ke paas
      add("prop", "fence", 200, 470, {});
      add("plant", "tree_dead", 1120, 492, { scale: 0.52 });   // purana sookha ped
      if (name === "purani_sadak") add("plant", "tree_dead", 180, 492, { scale: 0.40 });
      break;
    }
    case "shehar2":
      fill(462, 210, (x) => { const k = pick(["chawl", "shop_row", "kirana", "chawl", "bank", "post_office", "shop_row", "water_tank", "gurudwara", "church", "mobile_tower", "thana", "hospital2", "school2"]); add("building2", k, x, 462, { scale: k === "chawl" || k === "shop_row" ? 0.5 : k === "water_tank" || k === "mobile_tower" ? 0.35 : 0.48 }); });
      fill(498, 260, (x) => add(R() < 0.6 ? "building2" : "plant2", R() < 0.6 ? "chai" : "gulmohar", x, 498, { scale: R() < 0.6 ? 0.7 : 0.3, platform: false }));
      fill(500, 380, (x) => add("pole", "pole", x, 500, {}));
      fill(612, 430, (x) => add("prop", "street_lamp", x, 612, { night: nt }));
      fill(700, 520, (x) => add("plant2", "potted", x, 712, { scale: 0.8 }));
      break;
    case "gaon2":
      fill(466, 190, (x) => add("building2", pick(["mud_house", "mud_house", "cowshed", "mud_house", "dhaba"]), x, 466 + R() * 14, { scale: 0.55 }));
      fill(470, 900, (x) => add("building", "temple", x, 470, { scale: 0.5 }));
      fill(488, 230, (x) => add("plant2", pick(["peepal", "gulmohar", "amaltas", "coconut2", "ashoka"]), x, 484 + R() * 30, { scale: 0.3 + R() * 0.1 }));
      fill(540, 280, (x) => add("plant2", pick(["sugarcane", "wheat", "sunflower", "tulsi", "rose"]), x, 548 + R() * 20, { scale: 0.7 }));
      fill(560, 600, (x) => add("prop", pick(["haystack", "charpai", "pot"]), x, 568));
      fill(470, 360, (x) => add("pole", "pole", x, 500, {}));
      fill(700, 220, (x) => add("plant2", pick(["fern2", "rose", "stone"]), x, 716, { scale: 0.5 }));
      fill(560, 1200, (x) => add("building", "well", x, 572, {}));
      break;
  }
  return E;
}

// base duniyaon me bhi ghanapan (zyada ped, imaratein, paudhe, khambe) — base row ke saath extra
export function extraRows(baseName, span, time, R) {
  const E = []; const nt = night(time);
  const add = (kind, type, x, y, o = {}) => E.push({ kind, type, x0: x, y, o: { seed: Math.floor(R() * 99999), night: nt, ...o } });
  const fill = (y, step, fn) => { const d = depth2(y); for (let x = span[0] * d - 400; x < span[1] * d + W + 400; x += step * (0.75 + R() * 0.5)) fn(x); };
  const pick = (arr) => arr[Math.floor(R() * arr.length)];
  switch (baseName) {
    case "mumbai": case "delhi": case "town": case "jaipur":
      fill(458, 380, (x) => add("building2", pick(["chawl", "shop_row", "water_tank", "kirana", "mobile_tower"]), x, 458, { scale: 0.42 }));
      fill(500, 420, (x) => add("pole", "pole", x, 500, {}));
      fill(498, 600, (x) => add("building2", "chai", x, 498, { scale: 0.7 }));
      break;
    case "village": case "farm":
      fill(470, 420, (x) => add("building2", pick(["mud_house", "cowshed"]), x, 470, { scale: 0.55 }));
      fill(486, 380, (x) => add("plant2", pick(["peepal", "gulmohar", "amaltas", "coconut2"]), x, 484, { scale: 0.32, platform: false }));
      fill(545, 300, (x) => add("plant2", pick(["sugarcane", "wheat", "sunflower", "tulsi"]), x, 550, { scale: 0.7 }));
      fill(470, 420, (x) => add("pole", "pole", x, 500, {}));
      break;
    case "jungle":
      fill(470, 160, (x) => add("plant2", pick(["giant", "sal", "teak"]), x, 470 + R() * 20, { scale: 0.3 + R() * 0.12 }));
      fill(596, 150, (x) => add("plant2", pick(["fern2", "mushroom", "log", "termite"]), x, 596, { scale: 0.5 }));
      break;
    case "river": case "goa": case "park":
      fill(486, 320, (x) => add("plant2", pick(["coconut2", "gulmohar", "peepal"]), x, 484, { scale: 0.32, platform: false }));
      fill(700, 300, (x) => add("plant2", pick(["rose", "fern2", "potted"]), x, 716, { scale: 0.5 }));
      break;
    case "shimla":
      fill(500, 260, (x) => add("plant2", pick(["boulder", "stone"]), x, 560, { scale: 0.6 }));
      break;
  }
  return E;
}
