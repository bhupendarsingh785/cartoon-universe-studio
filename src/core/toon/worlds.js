// Duniya — kai shehar, gaon, jungle, pahad, samundar, registan. Har ek ki apni zameen, aasmaan aur imaratein.
import { rng, shade, mix, ellipse, rrect, poly, paint, limb } from "./util.js";

export const W = 1280, HGT = 720;
export const HORIZON = 455;
// gehraai: y se ppm (pixel per meter) — neeche = paas = bada
export const depth = (y) => 0.5 + 0.5 * (y - 470) / 180;
export const ppmAt = (y) => 150 * Math.max(0.2, depth(y));

export const WORLDS = {
  mumbai:   { label: "मुंबई (बड़ा शहर)", ground: "road", far: ["skyline", "skyline2"], rows: "city_modern", traffic: 6, crowd: 12, birds: 3 },
  delhi:    { label: "दिल्ली (पुराना शहर)", ground: "road_old", far: ["domes", "skyline2"], rows: "city_old", traffic: 4, crowd: 14, animals: ["cow", "dog"], birds: 5 },
  jaipur:   { label: "जयपुर (गुलाबी शहर)", ground: "road_old", far: ["hills_fort"], rows: "city_pink", traffic: 3, crowd: 10, animals: ["camel", "cow"], birds: 3 },
  shimla:   { label: "शिमला (पहाड़ी शहर)", ground: "hill_path", far: ["snow_mountains", "hills_pine"], rows: "hill_town", traffic: 1, crowd: 6, animals: ["dog", "goat"], birds: 3 },
  goa:      { label: "गोवा (समुद्री शहर)", ground: "beach", far: ["sea"], rows: "coastal", traffic: 0, crowd: 8, animals: ["dog"], birds: 4 },
  town:     { label: "क़स्बा बाज़ार", ground: "road_old", far: ["hills"], rows: "town", traffic: 3, crowd: 12, animals: ["cow", "dog", "goat"], birds: 4 },
  village:  { label: "गाँव", ground: "dirt", far: ["hills", "fields"], rows: "village", traffic: 1, crowd: 5, animals: ["cow", "goat", "chicken", "dog"], birds: 4 },
  jungle:   { label: "घना जंगल", ground: "forest", far: ["forest_far", "forest_mid"], rows: "jungle", traffic: 0, crowd: 0, animals: ["deer", "monkey", "elephant", "tiger", "rabbit"], birds: 5, canopy: true },
  river:    { label: "नदी किनारा", ground: "river", far: ["hills"], rows: "riverbank", traffic: 0, crowd: 4, animals: ["duck", "goat"], birds: 5 },
  desert:   { label: "रेगिस्तान", ground: "sand", far: ["dunes_fort"], rows: "desert", traffic: 0, crowd: 3, animals: ["camel"], birds: 2 },
  park:     { label: "पार्क", ground: "park", far: ["skyline2"], rows: "park", traffic: 0, crowd: 10, animals: ["dog", "rabbit"], birds: 6 },
  station:  { label: "रेलवे स्टेशन", ground: "platform", far: ["skyline2"], rows: "station", traffic: 0, crowd: 10, birds: 3 },
  farm:     { label: "खेत", ground: "farm", far: ["hills"], rows: "farm", traffic: 1, crowd: 3, animals: ["cow", "buffalo", "chicken"], birds: 5 },
  room:     { label: "कमरा", ground: "floor", far: [], rows: "room", traffic: 0, crowd: 0, interior: true },
};
// purani kahaniyon ke naam
export const LEGACY = {
  city: ["mumbai", "night"], village: ["village", "day"], night_village: ["village", "night"], forest: ["jungle", "night"],
  mountain: ["shimla", "day"], beach: ["goa", "day"], school: ["town", "day"], market: ["delhi", "day"], hospital: ["town", "day"],
};
export function resolveWorld(name, time) {
  if (WORLDS[name]) return { name, time: time || "day" };
  if (LEGACY[name]) return { name: LEGACY[name][0], time: time || LEGACY[name][1] };
  return { name: "village", time: time || "day" };
}

const SKY = {
  day:     { top: "#4ea9e6", bot: "#c4ebf8", haze: "#cbe8f2" },
  evening: { top: "#41428a", bot: "#ffcf96", haze: "#f0a888", mid: "#ec8a72" },
  night:   { top: "#070d26", bot: "#25376e", haze: "#2d4074" },
};
export const skyOf = (time) => SKY[time] || SKY.day;

// ---------------------------------------------------------------- background
export function makeBackdrop(name, time, seed) {
  const Wd = WORLDS[name];
  const r = rng(seed * 31 + 7);
  const sky = skyOf(time);
  const far = (Wd.far || []).map((k) => farLayer(k, r, sky, time));
  const clouds = Array.from({ length: 6 }, () => ({ x: r.range(-200, 2400), y: r.range(50, 220), s: r.range(0.6, 1.3), v: r.range(4, 12) }));
  const stars = Array.from({ length: 90 }, () => ({ x: r.range(0, W), y: r.range(0, 380), s: r.range(0.6, 1.9), p: r.range(0, 6) }));
  return { name, time, sky, far, clouds, stars, interior: !!Wd.interior };
}

function farLayer(k, r, sky, time) {
  const L = { k, par: 0.12, items: [] };
  const fade = time === "night" ? 0.55 : 0.5;
  switch (k) {
    case "skyline": case "skyline2": {
      L.par = k === "skyline" ? 0.18 : 0.1; L.period = 2600;
      L.col = mix(k === "skyline" ? "#7d93ad" : "#a3b4c6", sky.haze, k === "skyline" ? 0.35 : 0.55);
      if (time === "night") L.col = mix("#1c2748", sky.haze, k === "skyline" ? 0.25 : 0.45);
      let x = 0; while (x < L.period) { const w = r.range(50, 140); L.items.push({ x, w, h: r.range(k === "skyline" ? 120 : 70, k === "skyline" ? 330 : 190), ant: r.chance(0.2), dome: false }); x += w + r.range(-10, 20); }
      L.base = HORIZON + 5; break;
    }
    case "domes": {
      L.par = 0.15; L.period = 2400; L.col = mix("#c9a98a", sky.haze, 0.45); if (time === "night") L.col = mix("#2a2c48", sky.haze, 0.3);
      let x = 0; while (x < L.period) { const w = r.range(80, 160); const t = r.pick(["box", "box", "dome", "minar", "temple"]); L.items.push({ x, w, h: r.range(70, 170), t }); x += w + r.range(0, 30); }
      L.base = HORIZON + 5; break;
    }
    case "hills": case "hills_fort": case "hills_pine": case "snow_mountains": case "dunes_fort": case "forest_far": case "forest_mid": {
      const cfg = {
        hills: { col: "#7fb07a", amp: 70, base: HORIZON + 5, par: 0.12, n: 9 },
        hills_fort: { col: "#c99a6a", amp: 90, base: HORIZON + 5, par: 0.12, n: 7, fort: true },
        hills_pine: { col: "#4f8a5a", amp: 60, base: HORIZON + 5, par: 0.2, n: 8, pines: true },
        snow_mountains: { col: "#8496b8", amp: 200, base: HORIZON - 20, par: 0.06, n: 6, snow: true },
        dunes_fort: { col: "#e3b871", amp: 50, base: HORIZON + 5, par: 0.12, n: 6, fort: true },
        forest_far: { col: "#3f7a52", amp: 40, base: HORIZON - 30, par: 0.1, n: 30, trees: true },
        forest_mid: { col: "#2f6a3e", amp: 50, base: HORIZON + 10, par: 0.25, n: 22, trees: true },
      }[k];
      L.par = cfg.par; L.period = 2400; L.base = cfg.base;
      L.col = mix(cfg.col, sky.haze, k === "forest_mid" ? 0.15 : 0.35);
      if (time === "night") L.col = mix(shade(cfg.col, -0.6), sky.haze, 0.25);
      if (time === "evening") L.col = mix(cfg.col, "#b0708a", 0.35);
      L.pts = []; const n = cfg.n;
      for (let i = 0; i <= n; i++) L.pts.push([i * L.period / n, cfg.base - cfg.amp * (0.4 + r() * 0.6)]);
      L.pts[n][1] = L.pts[0][1];
      L.cfg = cfg;
      if (cfg.fort) L.fortX = r.range(300, 1600);
      if (cfg.pines || cfg.trees) L.trees = Array.from({ length: cfg.trees ? 70 : 40 }, () => ({ x: r.range(0, L.period), s: r.range(0.6, 1.3) }));
      break;
    }
    case "fields": { L.par = 0.3; L.period = 1800; L.base = HORIZON + 5; L.cols = ["#a8c95a", "#d9c35a", "#8fbf55", "#c7d670"].map((c) => (time === "night" ? shade(c, -0.6) : c)); break; }
    case "sea": { L.par = 0.05; L.base = HORIZON - 70; L.boats = Array.from({ length: 3 }, () => ({ x: r.range(0, 2400), s: r.range(0.5, 1) })); break; }
  }
  return L;
}

const wrapX = (x, off, period) => (((x - off) % period) + period) % period;

export function drawSky(ctx, B, camX, t) {
  const { sky, time } = B;
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
  g.addColorStop(0, sky.top);
  if (sky.mid) g.addColorStop(0.65, sky.mid);
  g.addColorStop(1, sky.bot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HGT);
  if (B.interior) return;
  if (time === "night") {
    for (const s of B.stars) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + s.p); ctx.fillStyle = "#fff"; ctx.fillRect(s.x, s.y, s.s, s.s); }
    ctx.globalAlpha = 1;
    const mg = ctx.createRadialGradient(1040, 110, 10, 1040, 110, 120); mg.addColorStop(0, "rgba(255,250,220,0.45)"); mg.addColorStop(1, "rgba(255,250,220,0)");
    ctx.fillStyle = mg; ctx.fillRect(900, 0, 280, 250);
    ellipse(ctx, 1040, 110, 38, 38); ctx.fillStyle = "#fbf6dc"; ctx.fill();
    ellipse(ctx, 1028, 100, 8, 8); ctx.fillStyle = "#e9e2c0"; ctx.fill(); ellipse(ctx, 1052, 122, 6, 6); ctx.fill();
  } else {
    const sx = time === "evening" ? 900 : 1060, sy = time === "evening" ? HORIZON - 70 : 105;
    const sr = time === "evening" ? 60 : 46;
    const sg = ctx.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * 3.2);
    sg.addColorStop(0, time === "evening" ? "rgba(255,170,90,0.6)" : "rgba(255,250,200,0.55)"); sg.addColorStop(1, "rgba(255,240,200,0)");
    ctx.fillStyle = sg; ctx.fillRect(sx - sr * 3.2, sy - sr * 3.2, sr * 6.4, sr * 6.4);
    ellipse(ctx, sx, sy, sr, sr); ctx.fillStyle = time === "evening" ? "#ff9a52" : "#fff4b0"; ctx.fill();
  }
  // baadal
  for (const c of B.clouds) {
    const x = wrapX(c.x + t * c.v, camX * 0.04, 2600) - 300, y = c.y, s = c.s;
    ctx.fillStyle = time === "night" ? "rgba(120,135,180,0.35)" : time === "evening" ? "rgba(255,214,200,0.85)" : "rgba(255,255,255,0.92)";
    for (const [dx, dy, rr] of [[0, 0, 34], [36, -14, 40], [76, 0, 32], [40, 10, 36], [-28, 8, 24]]) { ellipse(ctx, x + dx * s, y + dy * s, rr * s * 1.2, rr * s); ctx.fill(); }
  }
}

export function drawFar(ctx, B, camX, t) {
  for (const L of B.far) {
    const off = camX * L.par;
    if (L.k === "skyline" || L.k === "skyline2") {
      ctx.fillStyle = L.col;
      for (let rep = -1; rep <= 1; rep++) for (const b of L.items) {
        const x = b.x - (off % L.period) + rep * L.period - 200;
        if (x > W + 50 || x + b.w < -50) continue;
        ctx.fillRect(x, L.base - b.h, b.w, b.h);
        if (b.ant) ctx.fillRect(x + b.w / 2 - 2, L.base - b.h - 30, 4, 30);
        ctx.fillStyle = B.time === "night" ? "rgba(255,214,120,0.55)" : "rgba(255,255,255,0.18)";
        for (let wy = L.base - b.h + 12; wy < L.base - 10; wy += 18) for (let wx = x + 8; wx < x + b.w - 8; wx += 16) { if ((wx * 7 + wy * 13) % 5 < (B.time === "night" ? 2 : 3)) ctx.fillRect(wx, wy, 6, 8); }
        ctx.fillStyle = L.col;
      }
    } else if (L.k === "domes") {
      ctx.fillStyle = L.col;
      for (let rep = -1; rep <= 1; rep++) for (const b of L.items) {
        const x = b.x - (off % L.period) + rep * L.period - 200;
        if (x > W + 80 || x + b.w < -80) continue;
        const base = L.base;
        if (b.t === "box") ctx.fillRect(x, base - b.h * 0.6, b.w, b.h * 0.6);
        if (b.t === "dome") { ctx.fillRect(x, base - b.h * 0.5, b.w, b.h * 0.5); ellipse(ctx, x + b.w / 2, base - b.h * 0.5, b.w * 0.32, b.h * 0.35); ctx.fill(); ctx.fillRect(x + b.w / 2 - 2, base - b.h * 0.95, 4, b.h * 0.12); }
        if (b.t === "minar") { ctx.fillRect(x + b.w * 0.4, base - b.h * 1.3, b.w * 0.2, b.h * 1.3); ellipse(ctx, x + b.w / 2, base - b.h * 1.3, b.w * 0.13, b.w * 0.13); ctx.fill(); ctx.fillRect(x, base - b.h * 0.4, b.w, b.h * 0.4); }
        if (b.t === "temple") { ctx.fillRect(x, base - b.h * 0.45, b.w, b.h * 0.45); ctx.beginPath(); ctx.moveTo(x + b.w * 0.2, base - b.h * 0.45); ctx.quadraticCurveTo(x + b.w * 0.5, base - b.h * 1.4, x + b.w * 0.8, base - b.h * 0.45); ctx.fill(); }
      }
    } else if (L.pts) {
      const period = L.period;
      for (let rep = -1; rep <= 1; rep++) {
        const ox = -(off % period) + rep * period;
        if (ox > W || ox + period < 0) continue;
        ctx.fillStyle = L.col;
        ctx.beginPath(); ctx.moveTo(ox + L.pts[0][0], HGT);
        for (let i = 0; i < L.pts.length; i++) {
          const [px, py] = L.pts[i];
          if (i === 0) ctx.lineTo(ox + px, py);
          else { const [qx, qy] = L.pts[i - 1]; const mx = (qx + px) / 2; ctx.bezierCurveTo(ox + mx, qy, ox + mx, py, ox + px, py); }
        }
        ctx.lineTo(ox + period, HGT); ctx.closePath(); ctx.fill();
        if (L.cfg.snow) {
          ctx.fillStyle = B.time === "night" ? "#9aa8c8" : "#f4f8fc";
          for (let i = 1; i < L.pts.length; i++) {
            const [px, py] = L.pts[i - 1], [qx, qy] = L.pts[i];
            const top = py < qy ? [px, py] : [qx, qy];
            if (top[1] < L.base - 120) { ctx.beginPath(); ctx.moveTo(ox + top[0] - 40, top[1] + 45); ctx.quadraticCurveTo(ox + top[0], top[1] - 6, ox + top[0] + 40, top[1] + 45); ctx.lineTo(ox + top[0] + 20, top[1] + 35); ctx.lineTo(ox + top[0], top[1] + 50); ctx.lineTo(ox + top[0] - 18, top[1] + 36); ctx.closePath(); ctx.fill(); }
          }
        }
        if (L.trees) {
          ctx.fillStyle = shade(L.col, -0.12);
          for (const tr of L.trees) {
            const x = ox + tr.x; if (x < -40 || x > W + 40) continue;
            const y = L.cfg.trees ? L.base + 8 : yOnPts(L.pts, tr.x) + 10;
            const s = tr.s * (L.cfg.trees ? (L.k === "forest_mid" ? 70 : 45) : 30);
            if (L.cfg.pines) { ctx.beginPath(); ctx.moveTo(x - s * 0.35, y); ctx.lineTo(x, y - s * 1.3); ctx.lineTo(x + s * 0.35, y); ctx.fill(); }
            else { ellipse(ctx, x, y - s * 0.9, s * 0.55, s * 0.75); ctx.fill(); ctx.fillRect(x - s * 0.06, y - s * 0.3, s * 0.12, s * 0.4); }
          }
        }
        if (L.cfg.fort) {
          const fx = ox + L.fortX, fy = yOnPts(L.pts, L.fortX) + 6;
          if (fx > -300 && fx < W + 300) {
            ctx.fillStyle = shade(L.col, -0.12);
            ctx.fillRect(fx - 130, fy - 70, 260, 70);
            for (let i = 0; i < 13; i++) ctx.fillRect(fx - 130 + i * 20, fy - 82, 12, 14);
            for (const s of [-1, 1]) { ctx.fillRect(fx + s * 130 - 18, fy - 105, 36, 105); ellipse(ctx, fx + s * 130, fy - 105, 20, 14); ctx.fill(); }
            ctx.fillRect(fx - 40, fy - 120, 80, 50); ellipse(ctx, fx, fy - 120, 30, 24); ctx.fill();
          }
        }
      }
    } else if (L.k === "fields") {
      const yy = HORIZON + 2, hh = 26, period = L.period;
      for (let rep = -1; rep <= 1; rep++) {
        const ox = -(off % period) + rep * period;
        for (let i = 0; i < 8; i++) { ctx.fillStyle = L.cols[i % L.cols.length]; ctx.beginPath(); ctx.moveTo(ox + i * period / 8, yy); ctx.lineTo(ox + (i + 1) * period / 8, yy); ctx.lineTo(ox + (i + 1) * period / 8 + 20, yy + hh); ctx.lineTo(ox + i * period / 8 + 20, yy + hh); ctx.fill(); }
      }
    } else if (L.k === "sea") {
      const g = ctx.createLinearGradient(0, L.base, 0, HORIZON + 20);
      const night = B.time === "night";
      g.addColorStop(0, night ? "#1a3360" : "#2f8fc4"); g.addColorStop(1, night ? "#24477a" : "#5cc3e0");
      ctx.fillStyle = g; ctx.fillRect(0, L.base, W, HORIZON + 20 - L.base);
      ctx.strokeStyle = night ? "rgba(200,220,255,0.25)" : "rgba(255,255,255,0.55)"; ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) { const yy = L.base + 10 + i * 12; ctx.beginPath(); for (let x = -20; x <= W + 20; x += 20) { const yv = yy + Math.sin(x * 0.03 + t * 1.5 + i) * 2; if (x === -20) ctx.moveTo(x, yv); else ctx.lineTo(x, yv); } ctx.stroke(); }
      for (const b of L.boats) { const x = wrapX(b.x + t * 6, off, 2400) - 200; const y = L.base + 25 * b.s + Math.sin(t * 1.4 + b.x) * 2; ctx.fillStyle = "#6b4a2b"; ctx.beginPath(); ctx.moveTo(x - 30 * b.s, y); ctx.lineTo(x + 30 * b.s, y); ctx.lineTo(x + 22 * b.s, y + 8 * b.s); ctx.lineTo(x - 22 * b.s, y + 8 * b.s); ctx.fill(); ctx.fillStyle = "#f4f0e6"; ctx.beginPath(); ctx.moveTo(x, y - 34 * b.s); ctx.lineTo(x + 20 * b.s, y - 4); ctx.lineTo(x, y - 4); ctx.fill(); }
    }
  }
}
function yOnPts(pts, x) {
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const k = (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]); const s = k * k * (3 - 2 * k); return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * s; }
  return pts[pts.length - 1][1];
}

// ---------------------------------------------------------------- zameen
export function drawGround(ctx, name, time, camX, t, seed) {
  const Wd = WORLDS[name]; const night = time === "night";
  const dk = (c) => (night ? shade(c, -0.55) : time === "evening" ? mix(c, "#c0806a", 0.18) : c);
  const off = (y) => camX * depth(y);
  const band = (y0, y1, col) => { ctx.fillStyle = dk(col); ctx.fillRect(0, y0, W, y1 - y0); };
  const tiles = (y0, y1, step, col) => { ctx.strokeStyle = dk(col); ctx.lineWidth = 1.5; const o = off((y0 + y1) / 2) % step; for (let x = -o - step; x < W + step; x += step) { ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x - 18, y1); ctx.stroke(); } };
  const specks = (y0, y1, n, col, sz = 3) => { const r = rng(seed + y0); ctx.fillStyle = dk(col); for (let i = 0; i < n; i++) { const wx = r.range(0, 3000), y = r.range(y0, y1); const x = wrapX(wx, off(y), 3000) - 200; if (x < -10 || x > W + 10) continue; const s = sz * depth(y); ctx.fillRect(x, y, s * 2, s); } };
  const tufts = (y0, y1, n, col) => { const r = rng(seed + 99 + y0); ctx.strokeStyle = dk(col); ctx.lineWidth = 2; ctx.lineCap = "round"; for (let i = 0; i < n; i++) { const wx = r.range(0, 3000), y = r.range(y0, y1); const x = wrapX(wx, off(y), 3000) - 200; if (x < -10 || x > W + 10) continue; const s = 8 * depth(y); for (const d of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(x + d * s * 0.4, y); ctx.lineTo(x + d * s * 0.8, y - s * (1.2 - Math.abs(d) * 0.3)); ctx.stroke(); } } };
  switch (Wd.ground) {
    case "road": case "road_old": {
      const old = Wd.ground === "road_old";
      band(HORIZON, 505, old ? "#d8c4a0" : "#c9ccd2"); tiles(HORIZON, 505, 60, old ? "#c4ae88" : "#b3b7be");
      band(503, 512, "#8d9099");
      band(512, 605, old ? "#6f6a66" : "#55585f");
      specks(515, 600, 120, old ? "#7d7874" : "#62656c", 2);
      if (!old) { ctx.fillStyle = dk("#f2f2f2"); const o = off(558) % 120; for (let x = -o - 120; x < W + 120; x += 120) ctx.fillRect(x, 556, 60, 5); }
      band(605, 616, "#8d9099"); ctx.fillStyle = dk("#f0f0f0"); { const o = off(610) % 80; for (let x = -o - 80; x < W + 80; x += 80) ctx.fillRect(x, 605, 40, 11); }
      band(616, HGT, old ? "#cdb690" : "#bfc3c9"); tiles(616, HGT, 90, old ? "#b8a07a" : "#a9adb4");
      break;
    }
    case "dirt": case "farm": {
      band(HORIZON, HGT, "#8cc463");
      const r = rng(seed + 5);
      if (Wd.ground === "farm") { for (let i = 0; i < 7; i++) { const y = 480 + i * 12; ctx.strokeStyle = dk(i % 2 ? "#6fa64a" : "#a9cf5a"); ctx.lineWidth = 5 * depth(y); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } }
      // kachcha rasta
      ctx.fillStyle = dk("#cfa874");
      ctx.beginPath(); ctx.moveTo(0, 578);
      for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 578 + Math.sin((x + off(578)) * 0.013) * 6);
      for (let x = W; x >= 0; x -= 40) ctx.lineTo(x, 680 + Math.sin((x + off(680)) * 0.011 + 2) * 7);
      ctx.closePath(); ctx.fill();
      specks(585, 675, 60, "#b08a58", 3); tufts(HORIZON + 10, 575, 70, "#5f9e44"); tufts(685, HGT, 30, "#5f9e44");
      break;
    }
    case "forest": {
      band(HORIZON, HGT, "#3f7a3a");
      const g = ctx.createLinearGradient(0, HORIZON, 0, HGT); g.addColorStop(0, "rgba(20,40,20,0.35)"); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(0, HORIZON, W, HGT - HORIZON);
      ctx.fillStyle = dk("#8d6a44");
      ctx.beginPath(); ctx.moveTo(0, 600);
      for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 598 + Math.sin((x + off(600)) * 0.017) * 8);
      for (let x = W; x >= 0; x -= 40) ctx.lineTo(x, 672 + Math.sin((x + off(672)) * 0.013 + 1) * 8);
      ctx.closePath(); ctx.fill();
      specks(605, 668, 50, "#6b4f32", 3); tufts(HORIZON + 5, 596, 140, "#2c5e2a"); tufts(676, HGT, 60, "#2c5e2a");
      break;
    }
    case "hill_path": {
      band(HORIZON, HGT, "#7fb46a"); tufts(HORIZON + 5, 600, 80, "#5b9248");
      band(600, 690, "#a8a29a"); specks(602, 688, 80, "#8d877f", 4);
      ctx.fillStyle = dk("#7a746c"); { const o = off(600) % 70; for (let x = -o - 70; x < W + 70; x += 70) { ctx.fillRect(x, 597, 50, 6); } }
      tufts(692, HGT, 30, "#5b9248");
      break;
    }
    case "beach": {
      band(HORIZON, HGT, "#f1d9a2");
      ctx.fillStyle = night ? "rgba(200,220,255,0.15)" : "rgba(255,255,255,0.7)";
      for (let i = 0; i < 2; i++) { ctx.beginPath(); const y = HORIZON + 6 + i * 10; for (let x = 0; x <= W; x += 20) ctx.lineTo(x, y + Math.sin(x * 0.04 + t * 2 + i * 2) * 3); ctx.lineTo(W, y + 6); ctx.lineTo(0, y + 6); ctx.fill(); }
      specks(480, HGT, 90, "#d9bd82", 2);
      break;
    }
    case "sand": {
      band(HORIZON, HGT, "#ebc581");
      ctx.strokeStyle = dk("#d6aa62"); ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) { const y = 480 + i * 20; ctx.beginPath(); for (let x = -20; x <= W + 20; x += 30) { const yy = y + Math.sin((x + off(y)) * 0.02 + i) * 4; if (x < 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); } ctx.stroke(); }
      break;
    }
    case "river": {
      band(HORIZON, 505, "#8cc463"); tufts(HORIZON + 5, 500, 60, "#5f9e44");
      const g = ctx.createLinearGradient(0, 505, 0, 595); g.addColorStop(0, night ? "#1c3866" : "#4aa7d6"); g.addColorStop(1, night ? "#25487a" : "#7cc8e6");
      ctx.fillStyle = g; ctx.fillRect(0, 505, W, 92);
      ctx.strokeStyle = night ? "rgba(200,220,255,0.2)" : "rgba(255,255,255,0.6)"; ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) { const y = 515 + i * 14; ctx.beginPath(); for (let x = 0; x < W; x += 60) { const xx = (x + t * (20 + i * 4) + i * 37) % (W + 60) - 30; ctx.moveTo(xx, y); ctx.lineTo(xx + 26, y); } ctx.stroke(); }
      band(595, 612, "#b9a37a");
      band(612, HGT, "#9fcf6e"); tufts(615, HGT, 60, "#6aa64e");
      break;
    }
    case "park": {
      band(HORIZON, HGT, "#86c95e"); tufts(HORIZON + 5, HGT, 160, "#63a846");
      ctx.fillStyle = dk("#e6d2a6"); ctx.beginPath(); ctx.moveTo(0, 600); ctx.lineTo(W, 600); ctx.lineTo(W, 670); ctx.lineTo(0, 670); ctx.fill();
      specks(602, 668, 50, "#cdb68a", 3);
      break;
    }
    case "platform": {
      band(HORIZON, 470, "#9a8f86");
      band(470, 560, "#7d746c"); specks(472, 558, 150, "#6b625a", 3);
      ctx.fillStyle = dk("#5a4a3a"); { const o = off(515) % 34; for (let x = -o - 34; x < W + 34; x += 34) ctx.fillRect(x, 488, 14, 60); }
      ctx.fillStyle = dk("#a7adb5"); ctx.fillRect(0, 496, W, 6); ctx.fillRect(0, 534, W, 6);
      band(560, 576, "#d8c25a");
      band(576, HGT, "#b8b4ae"); tiles(576, HGT, 80, "#a19c95");
      break;
    }
    case "floor": {
      // kamra: deewar + farsh
      const wallC = dk("#e7d2b0");
      ctx.fillStyle = wallC; ctx.fillRect(0, 0, W, 470);
      ctx.fillStyle = dk("#d6bc94"); ctx.fillRect(0, 380, W, 90);
      ctx.fillStyle = dk("#c49a64"); ctx.fillRect(0, 372, W, 10);
      ctx.fillStyle = dk("#a3713f"); ctx.fillRect(0, 470, W, HGT - 470);
      ctx.strokeStyle = dk("#8a5c30"); ctx.lineWidth = 2;
      for (let y = 490; y < HGT; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      for (let i = 0; i < 30; i++) { const y = 470 + (i % 8) * 32, x = (i * 173) % W; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke(); }
      ctx.fillStyle = dk("#7a5230"); ctx.fillRect(0, 462, W, 12);
      break;
    }
  }
}

// kamre ki cheezein (deewar par)
export function drawRoomWall(ctx, time, t) {
  const night = time === "night", dk = (c) => (night ? shade(c, -0.55) : c);
  // khidki — bahar ka aasmaan
  const wx = 150, wy = 110, ww = 260, wh = 200;
  const S = skyOf(time); const g = ctx.createLinearGradient(0, wy, 0, wy + wh); g.addColorStop(0, S.top); g.addColorStop(1, S.bot);
  rrect(ctx, wx - 14, wy - 14, ww + 28, wh + 28, 6); paint(ctx, dk("#8a5a34"), 2);
  ctx.fillStyle = g; ctx.fillRect(wx, wy, ww, wh);
  if (night) { ellipse(ctx, wx + 190, wy + 60, 24, 24); ctx.fillStyle = "#fbf6dc"; ctx.fill(); }
  else { ctx.fillStyle = "#6fae5a"; ellipse(ctx, wx + 60, wy + wh, 80, 50); ctx.fill(); ellipse(ctx, wx + 200, wy + wh + 10, 90, 60); ctx.fill(); }
  ctx.fillStyle = dk("#8a5a34"); ctx.fillRect(wx + ww / 2 - 5, wy, 10, wh); ctx.fillRect(wx, wy + wh / 2 - 5, ww, 10);
  // parde
  for (const s of [0, 1]) { ctx.beginPath(); const cx = s ? wx + ww + 10 : wx - 10; ctx.moveTo(cx, wy - 24); ctx.quadraticCurveTo(cx + (s ? -60 : 60), wy + wh / 2, cx + (s ? -25 : 25) + Math.sin(t * 0.8) * 4, wy + wh + 30); ctx.lineTo(cx + (s ? 30 : -30), wy + wh + 30); ctx.lineTo(cx + (s ? 30 : -30), wy - 24); ctx.closePath(); paint(ctx, dk("#c0392b"), 2); }
  // darwaza
  rrect(ctx, 980, 150, 170, 312, 6); paint(ctx, dk("#7a4a2a"), 2.5);
  rrect(ctx, 1000, 175, 130, 120, 4); paint(ctx, dk("#8e5a34"), 1.5); rrect(ctx, 1000, 315, 130, 120, 4); paint(ctx, dk("#8e5a34"), 1.5);
  ellipse(ctx, 1125, 310, 7, 7); paint(ctx, "#e0b030", 1.5);
  // tasveer + calendar + almaari ki shelf
  rrect(ctx, 560, 120, 120, 92, 4); paint(ctx, dk("#a0703f"), 2); rrect(ctx, 572, 132, 96, 68, 2); paint(ctx, dk("#9fd0e8"), 1);
  ctx.fillStyle = dk("#6fae5a"); poly(ctx, [[572, 200], [610, 160], [640, 185], [668, 165], [668, 200]]); ctx.fill();
  rrect(ctx, 740, 130, 70, 90, 3); paint(ctx, dk("#fafafa"), 1.5); ctx.fillStyle = dk("#e2523b"); ctx.fillRect(740, 130, 70, 18);
  rrect(ctx, 700, 290, 200, 12, 2); paint(ctx, dk("#8a5a34"), 2);
  const pots = ["#c0392b", "#2e6fb5", "#e0a526"]; pots.forEach((c, i) => { ellipse(ctx, 730 + i * 60, 274, 16, 16); paint(ctx, dk(c), 1.5); });
}

// ---------------------------------------------------------------- aage ki patti (jungle ki bel)
export function drawCanopy(ctx, camX, t, time, seed) {
  const r = rng(seed + 404); const night = time === "night";
  const col = night ? "#10301a" : "#2f6e34", col2 = night ? "#0b2412" : "#255a2b";
  const off = camX * 1.15;
  for (let i = 0; i < 26; i++) {
    const wx = r.range(0, 2600), x = wrapX(wx, off, 2600) - 200, len = r.range(60, 260);
    const sw = Math.sin(t * 1.2 + i) * 6;
    ctx.strokeStyle = col2; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, -5); ctx.quadraticCurveTo(x + sw, len * 0.5, x + sw * 1.5, len); ctx.stroke();
    ctx.fillStyle = col; for (let k = 0; k < len; k += 22) { ellipse(ctx, x + sw * (k / len) * 1.5 + (k % 44 ? 7 : -7), k, 9, 5, k % 44 ? 0.6 : -0.6); ctx.fill(); }
  }
  ctx.fillStyle = col2;
  for (let i = 0; i < 40; i++) { const wx = r.range(0, 2600), x = wrapX(wx, off, 2600) - 200; ellipse(ctx, x, r.range(-30, 20), r.range(50, 110), r.range(30, 60)); ctx.fill(); }
}
