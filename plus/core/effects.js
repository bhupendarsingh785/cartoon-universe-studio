// PLUS — effects: aag, alaav (campfire), dhuaan, dhamaka, chingari, bhaap, dhool, chheente, aatishbaazi, diye
// Har kan (particle) physics se chalta hai: garam hawa upar uthati (buoyancy), hawa ka rukawat (drag),
// gravity, hawa (wind) ka bahaav. Sab closed-form — frame kisi bhi kram me bane, nateeja same.
import { hash01, dragMotion, bounce, springDecay, noise1, G } from "./physics2d.js";

export const EFFECTS = ["fire", "campfire", "smoke", "chimney", "explosion", "sparks", "steam", "dust", "splash", "fireworks", "diyas", "torch"];

// e: { type, x, y, size(1=normal), at(start sec), dur }
// ppm: is gehraai par pixel/meter ; wind: m/s ; lights: raat ki roshni list
// pass: "all" (din me), "base" (raat: dhuaan/lakdi — andhere me), "glow" (raat: lapat/chingari — roshni ke baad, chamakti)
export function drawEffect(ctx, e, sx, y, ppm, t, wind, lights, pass = "all") {
  const lt = t - (e.at || 0);
  if (lt < 0) return;
  if (e.dur !== undefined && lt > e.dur && e.type !== "explosion") return;
  const s = (e.size || 1) * ppm;
  const seed = e.seed || 1;
  const B = pass !== "glow", Gl = pass !== "base";
  switch (e.type) {
    case "fire": if (B) smoke(ctx, sx, y - s * 0.9, s * 0.8, lt, wind, seed + 9, 14); if (Gl) fire(ctx, sx, y, s, lt, wind, seed, pass === "all" ? lights : null, 1); if (pass === "base") lightOnly(lights, sx, y - s * 0.3, s * 2.6, lt); break;
    case "campfire": if (B) { logs(ctx, sx, y, s); smoke(ctx, sx, y - s * 0.7, s * 0.5, lt, wind, seed + 3, 10); } if (Gl) { fire(ctx, sx, y - s * 0.08, s * 0.6, lt, wind, seed, pass === "all" ? lights : null, 0.9); sparks(ctx, sx, y - s * 0.3, s * 0.5, lt, wind, seed, 10); } if (pass === "base") lightOnly(lights, sx, y - s * 0.25, s * 1.6, lt); break;
    case "torch": if (B) torchStick(ctx, sx, y, s); if (Gl) { fire(ctx, sx, y - s * 1.1, s * 0.45, lt, wind, seed, pass === "all" ? lights : null, 0.8); } if (B) smoke(ctx, sx, y - s * 1.5, s * 0.25, lt, wind, seed, 8); if (pass === "base") lightOnly(lights, sx, y - s * 1.2, s * 1.2, lt); break;
    case "smoke": if (B) smoke(ctx, sx, y, s, lt, wind, seed, 22); break;
    case "chimney": if (B) smoke(ctx, sx, y, s * 0.5, lt, wind, seed, 14, true); break;
    case "steam": if (B) steam(ctx, sx, y, s, lt, wind, seed); break;
    case "sparks": if (Gl) sparks(ctx, sx, y, s, lt, wind, seed, 26); break;
    case "dust": if (B) dust(ctx, sx, y, s, lt, wind, seed); break;
    case "splash": if (B) splash(ctx, sx, y, s, lt, seed); break;
    case "explosion": if (pass === "all" || pass === "base") explosion(ctx, sx, y, s, lt, wind, seed, lights, pass === "base"); if (pass === "glow") explosionGlow(ctx, sx, y, s, lt, wind, seed); break;
    case "fireworks": if (Gl) fireworks(ctx, sx, y, s, lt, seed, pass === "all" ? lights : null); if (pass === "base") fireworksLight(lights, sx, y, lt, seed); break;
    case "diyas": if (B) diyaPots(ctx, sx, y, s, e.count || 5); if (Gl) diyaFlames(ctx, sx, y, s, lt, pass === "all" ? lights : null, e.count || 5); if (pass === "base") for (let i = 0; i < (e.count || 5); i++) lights.push({ x: sx + (i - ((e.count || 5) - 1) / 2) * s * 0.35, y: y - s * 0.12, r: s * 1.2, warm: true, flick: true }); break;
  }
}
function lightOnly(lights, x, y, r, t) { if (lights) lights.push({ x, y, r: r * (1 + 0.1 * Math.sin(t * 17)), warm: true, flick: true, fire: true }); }

// kamera hilna (dhamaka) — scene-plus isko lagata hai
export function shakeFor(effects, t) {
  let sx = 0, sy = 0;
  for (const e of effects || []) {
    if (e.type !== "explosion") continue;
    const a = t - (e.at || 0);
    if (a < 0 || a > 1.2) continue;
    const amp = 14 * (e.size || 1);
    sx += springDecay(a, amp, 11, 0.3); sy += springDecay(a + 0.03, amp * 0.7, 13, 0.3);
  }
  return [sx, sy];
}

// ---------- aag: lapten = garam gas ke kan, buoyancy se tez upar, thande hokar rang badalte
function fire(ctx, x, y, s, t, wind, seed, lights, k) {
  const n = 46;
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const life = 0.55 + hash01(i * 1.7 + seed) * 0.5;
    const a = (t + hash01(i * 3.1 + seed) * life) % life, u = a / life;
    const b = 4.5;                                           // buoyancy tvaran (m/s²)
    const rise = dragMotion(a, 0.4, b, 1.2) * s * 0.55 * k;   // upar
    const drift = dragMotion(a, 0, wind * 2.2, 2.0) * s * 0.35;  // hawa se jhukav
    const wob = (noise1(t * 6 + i) - 0.5) * s * 0.12 * u;
    const px = x + (hash01(i * 5.3 + seed) - 0.5) * s * 0.42 * (1 - u * 0.6) + drift + wob;
    const py = y - rise;
    const r = s * 0.16 * k * Math.pow(1 - u, 0.6) + 1;
    const col = u < 0.18 ? [255, 250, 210] : u < 0.42 ? [255, 205, 70] : u < 0.7 ? [255, 130, 30] : [210, 55, 25];
    const al = (u < 0.7 ? 0.55 : 0.55 * (1 - (u - 0.7) / 0.3)) * 0.9;
    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${al})`); g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
    ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }
  ctx.restore();
  // pakka cartoon lapat (outline wali) — beech me
  const fl = 1 + 0.12 * Math.sin(t * 17 + seed) + 0.08 * Math.sin(t * 29);
  const lean = Math.max(-0.5, Math.min(0.5, wind * 0.06));
  ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, -lean, 1, 0, 0);
  for (const [c, sc] of [["#e8501f", 1], ["#ffb32c", 0.66], ["#fff1a8", 0.36]]) {
    const h = s * 0.75 * k * fl * sc, w = s * 0.26 * k * sc;
    ctx.beginPath(); ctx.moveTo(-w, 0);
    ctx.quadraticCurveTo(-w * 1.15, -h * 0.45, -w * 0.25 + Math.sin(t * 13) * w * 0.2, -h * 0.7);
    ctx.quadraticCurveTo(0, -h * 0.85, Math.sin(t * 9 + seed) * w * 0.35, -h);
    ctx.quadraticCurveTo(w * 0.35, -h * 0.6, w * 0.55, -h * 0.55);
    ctx.quadraticCurveTo(w * 1.2, -h * 0.3, w, 0); ctx.closePath();
    ctx.fillStyle = c; ctx.fill();
    if (sc === 1) { ctx.lineWidth = Math.max(1, s * 0.012); ctx.strokeStyle = "#8a2410"; ctx.stroke(); }
  }
  ctx.restore();
  if (lights) lights.push({ x, y: y - s * 0.3 * k, r: s * 2.6 * k * fl, warm: true, flick: true, fire: true });
}

function logs(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y);
  for (const [a, c] of [[0.35, "#6b3e22"], [-0.35, "#7a4a2a"], [0.05, "#5a321c"]]) {
    ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-s * 0.32, -s * 0.06, s * 0.64, s * 0.1, s * 0.04) : ctx.rect(-s * 0.32, -s * 0.06, s * 0.64, s * 0.1);
    ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = Math.max(1, s * 0.012); ctx.strokeStyle = "#2b1d16"; ctx.stroke(); ctx.restore();
  }
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse((i - 2.5) * s * 0.11, s * 0.02, s * 0.07, s * 0.04, 0, 0, Math.PI * 2); ctx.fillStyle = "#7d7a76"; ctx.fill(); ctx.strokeStyle = "#2b1d16"; ctx.stroke(); }
  ctx.restore();
}

function torchStick(ctx, x, y, s) {
  ctx.save(); ctx.lineCap = "round"; ctx.strokeStyle = "#5a3a22"; ctx.lineWidth = s * 0.07;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - s * 1.1); ctx.stroke(); ctx.restore();
}

// ---------- dhuaan: dheere uthta, phailta (diffusion r ∝ √t), hawa me bahta, feeka hota
function smoke(ctx, x, y, s, t, wind, seed, n, chimney = false) {
  for (let i = 0; i < n; i++) {
    const life = 2.6 + hash01(i * 2.3 + seed) * 1.6;
    const a = (t + hash01(i * 4.1 + seed) * life) % life, u = a / life;
    const rise = dragMotion(a, 0.9, 0.6, 0.5) * s * 0.55;
    const drift = dragMotion(a, 0, wind * 0.9, 0.35) * s * 0.4 + Math.sin(a * 1.7 + i) * s * 0.08;
    const r = s * (0.12 + 0.55 * Math.sqrt(u));
    const al = 0.38 * Math.sin(Math.PI * Math.min(1, u * 1.4)) * (chimney ? 0.8 : 1);
    const c = Math.round(chimney ? 205 - u * 40 : 120 + u * 70);
    ctx.fillStyle = `rgba(${c},${c},${c + 6},${al})`;
    ctx.beginPath(); ctx.arc(x + drift, y - rise, r, 0, Math.PI * 2); ctx.fill();
  }
}

function steam(ctx, x, y, s, t, wind, seed) {
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.6 + i / 3) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * Math.sin(Math.PI * ph)})`; ctx.lineWidth = s * 0.03;
    ctx.beginPath();
    for (let k = 0; k <= 10; k++) {
      const v = k / 10, py = y - (ph * 0.5 + v * 0.35) * s, px = x + (i - 1) * s * 0.07 + Math.sin(v * 6 + t * 3 + i) * s * 0.04 + wind * v * s * 0.02;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
}

// ---------- chingari: projectile + gravity + drag, garam = peela, thanda = laal
function sparks(ctx, x, y, s, t, wind, seed, n) {
  ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const life = 0.8 + hash01(i * 6.1 + seed) * 0.9;
    const a = (t + hash01(i * 2.9 + seed) * life) % life, u = a / life;
    const ang = -Math.PI / 2 + (hash01(i * 8.8 + seed) - 0.5) * 1.6, sp = 2.5 + hash01(i * 1.1) * 3;
    const vx = Math.cos(ang) * sp, vy = -Math.sin(ang) * sp;   // vy + = upar
    const px = x + dragMotion(a, vx, wind * 1.5, 0.8) * s * 0.5;
    const py = y - dragMotion(a, vy, -G * 0.35, 0.8) * s * 0.5;
    const pvx = (vx) * 0.05 * s * 0.5, pvy = (vy - G * 0.35 * a) * 0.05 * s * 0.5;
    ctx.strokeStyle = u < 0.5 ? `rgba(255,230,140,${1 - u})` : `rgba(255,120,40,${1 - u})`; ctx.lineWidth = Math.max(1, s * 0.012);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - pvx, py + pvy); ctx.stroke();
  }
  ctx.restore();
}

// ---------- dhool ka gubaar (daudte paanv / gaadi): phailta aur baith jata
function dust(ctx, x, y, s, t, wind, seed) {
  const a = t % 1.6;
  for (let i = 0; i < 12; i++) {
    const ang = Math.PI + (i / 11) * Math.PI, sp = 0.6 + hash01(i + seed) * 0.8;
    const px = x + dragMotion(a, Math.cos(ang) * sp, wind * 0.5, 2.2) * s * 0.6;
    const py = y - Math.max(0, dragMotion(a, -Math.sin(ang) * sp * 0.5, -1.2, 2.2)) * s * 0.6;
    const r = s * (0.06 + 0.12 * Math.sqrt(a));
    ctx.fillStyle = `rgba(190,160,120,${0.4 * Math.max(0, 1 - a / 1.6)})`;
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------- paani ke chheente: taaj (crown) + boonden parabola me
function splash(ctx, x, y, s, t, seed) {
  const a = t % 1.4; if (a > 0.9) return;
  ctx.fillStyle = `rgba(160,210,240,${0.8 * (1 - a / 0.9)})`;
  for (let i = 0; i < 14; i++) {
    const ang = Math.PI * (0.15 + 0.7 * hash01(i * 3.7 + seed)), sp = 2 + hash01(i) * 2.5;
    const px = x + Math.cos(ang) * sp * a * s * 0.5, py = y - (Math.sin(ang) * sp * a - 0.5 * G * a * a) * s * 0.5;
    if (py > y) continue;
    ctx.beginPath(); ctx.arc(px, py, s * 0.025, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = `rgba(220,240,255,${0.7 * (1 - a / 0.9)})`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(x, y, s * 0.15 + a * s * 0.6, (s * 0.15 + a * s * 0.6) * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
}

// ---------- dhamaka: chamak -> aag ka gola -> shockwave -> malba (uchhalta) -> dhuen ka khamba
function explosionGlow(ctx, x, y, s, t, wind, seed) {
  if (t < 0.9) { const R = s * 1.3 * (1 - Math.exp(-t * 9)), al = Math.max(0, 1 - t / 0.9); ctx.save(); ctx.globalCompositeOperation = "lighter"; const g = ctx.createRadialGradient(x, y - R * 0.5, 0, x, y - R * 0.5, R); g.addColorStop(0, `rgba(255,250,200,${al})`); g.addColorStop(0.4, `rgba(255,170,40,${al * 0.9})`); g.addColorStop(1, "rgba(220,60,20,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - R * 0.5, R, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  if (t < 0.12) { ctx.fillStyle = `rgba(255,250,230,${0.85 * (1 - t / 0.12)})`; ctx.fillRect(-50, -50, 1380, 820); }
  if (t < 2) sparks(ctx, x, y - s * 0.2, s * 0.8, t, wind, seed, 16);
}
function explosion(ctx, x, y, s, t, wind, seed, lights, baseOnly = false) {
  if (t < 0.12 && !baseOnly) { ctx.fillStyle = `rgba(255,250,230,${0.85 * (1 - t / 0.12)})`; ctx.fillRect(0, 0, 1280, 720); }
  // dhuaan (baad me, neeche se upar)
  for (let i = 0; i < 26; i++) {
    const born = 0.15 + hash01(i * 2.2 + seed) * 1.2; const a = t - born; if (a < 0 || a > 5) continue;
    const rise = dragMotion(a, 2.2, 0.8, 0.6) * s * 0.6, drift = dragMotion(a, (hash01(i) - 0.5) * 2, wind, 0.4) * s * 0.5;
    const r = s * (0.25 + 0.5 * Math.sqrt(a)), al = 0.5 * Math.max(0, 1 - a / 5);
    const c = Math.round(70 + a * 25);
    ctx.fillStyle = `rgba(${c},${c - 4},${c - 8},${al})`; ctx.beginPath(); ctx.arc(x + drift, y - s * 0.3 - rise, r, 0, Math.PI * 2); ctx.fill();
  }
  // aag ka gola
  if (t < 0.9 && baseOnly && lights) lights.push({ x, y: y - s * 0.6, r: s * 4 * Math.max(0, 1 - t / 0.9) + 10, warm: true });
  if (t < 0.9 && !baseOnly) {
    const R = s * 1.3 * (1 - Math.exp(-t * 9)), al = Math.max(0, 1 - t / 0.9);
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(x, y - R * 0.5, 0, x, y - R * 0.5, R);
    g.addColorStop(0, `rgba(255,250,200,${al})`); g.addColorStop(0.4, `rgba(255,170,40,${al * 0.9})`); g.addColorStop(1, "rgba(220,60,20,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - R * 0.5, R, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    if (lights) lights.push({ x, y: y - R * 0.5, r: s * 4 * al + 10, warm: true });
  }
  // shockwave (zameen par phailta chhalla, raftaar ~ 12 m/s cartoon)
  if (t < 0.7) { ctx.strokeStyle = `rgba(255,240,220,${0.7 * (1 - t / 0.7)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, y, t * s * 8, t * s * 1.6, 0, 0, Math.PI * 2); ctx.stroke(); }
  // malba: projectile + uchhal (restitution 0.45)
  for (let i = 0; i < 18; i++) {
    const ang = Math.PI * (0.1 + 0.8 * hash01(i * 5.5 + seed)), sp = 4 + hash01(i * 1.9) * 6;
    const vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp;
    const b = bounce(t, vy, 0.45);
    const flight = Math.min(t, 0.2 + (2 * vy) / G * 1.6);
    const px = x + vx * flight * s * 0.35, py = y - b.y * s * 0.35;
    ctx.save(); ctx.translate(px, py); ctx.rotate(b.rest ? hash01(i) * 3 : t * (6 + i));
    ctx.fillStyle = i % 3 ? "#4a3a30" : "#7a6a5a"; ctx.fillRect(-s * 0.04, -s * 0.03, s * 0.08, s * 0.06); ctx.restore();
  }
  // jalti chingari
  if (t < 2 && !baseOnly) sparks(ctx, x, y - s * 0.2, s * 0.8, t, wind, seed, 16);
}

// ---------- aatishbaazi (Diwali): rocket upar (projectile), phatkar rangin kan (gravity + drag)
function fireworks(ctx, x, y, s, t, seed, lights) {
  const cols = ["#ff4d4d", "#ffd84d", "#4dff88", "#4db8ff", "#ff6bf0", "#ffffff"];
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (let k = 0; k < 4; k++) {
    const per = 2.4, off = hash01(k * 3.3 + seed) * per;
    const a = (t + off) % per, cyc = Math.floor((t + off) / per);
    const bx = x + (hash01(k * 9 + cyc * 1.7) - 0.5) * 520, v0 = 15 + hash01(k + cyc) * 3, up = v0 / G;   // ruk jane tak
    const col = cols[(k + cyc) % cols.length];
    if (a < up) {
      const hy = v0 * a - 0.5 * G * a * a;
      ctx.fillStyle = "#ffe9b0"; ctx.beginPath(); ctx.arc(bx, y - hy * 30, 3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "rgba(255,200,120,0.5)"; for (let q = 1; q < 6; q++) { const aa = Math.max(0, a - q * 0.03); const hq = v0 * aa - 0.5 * G * aa * aa; ctx.beginPath(); ctx.arc(bx, y - hq * 30, 2.5 - q * 0.35, 0, Math.PI * 2); ctx.fill(); }
      continue;
    }
    const hy = (v0 * v0) / (2 * G) * 30, b = a - up; if (b > 1.6) continue;
    for (let i = 0; i < 34; i++) {
      const ang = (i / 34) * Math.PI * 2, sp = 3.2;
      for (let q = 0; q < 4; q++) {   // har kan ki poonchh (trail)
        const bb = Math.max(0, b - q * 0.04);
        const px = bx + dragMotion(bb, Math.cos(ang) * sp, 0, 1.2) * 90;
        const py = y - hy - dragMotion(bb, Math.sin(ang) * sp, -3.5, 1.2) * 90;
        ctx.fillStyle = col; ctx.globalAlpha = Math.max(0, 1 - b / 1.6) * (1 - q * 0.22);
        ctx.beginPath(); ctx.arc(px, py, 3.2 - q * 0.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    if (lights && b < 0.5) lights.push({ x: bx, y: y - hy, r: 220 * (1 - b / 0.5), warm: false });
  }
  ctx.restore();
}

function diyaPots(ctx, x, y, s, n) {
  for (let i = 0; i < n; i++) { const dx = x + (i - (n - 1) / 2) * s * 0.35; ctx.beginPath(); ctx.ellipse(dx, y - s * 0.04, s * 0.11, s * 0.05, 0, 0, Math.PI); ctx.fillStyle = "#b8653a"; ctx.fill(); ctx.strokeStyle = "#2b1d16"; ctx.lineWidth = 1.2; ctx.stroke(); }
}
function diyaFlames(ctx, x, y, s, t, lights, n) {
  for (let i = 0; i < n; i++) {
    const dx = x + (i - (n - 1) / 2) * s * 0.35;
    const f = 1 + 0.18 * Math.sin(t * 13 + i * 2) + 0.1 * Math.sin(t * 23 + i);
    ctx.beginPath(); ctx.ellipse(dx, y - s * 0.12 * f, s * 0.03, s * 0.075 * f, Math.sin(t * 5 + i) * 0.15, 0, Math.PI * 2); ctx.fillStyle = "#ffcf4a"; ctx.fill();
    ctx.beginPath(); ctx.ellipse(dx, y - s * 0.1, s * 0.012, s * 0.03, 0, 0, Math.PI * 2); ctx.fillStyle = "#fff6d0"; ctx.fill();
    if (lights) lights.push({ x: dx, y: y - s * 0.12, r: s * 1.2, warm: true, flick: true });
  }
}
function fireworksLight(lights, x, y, t, seed) {
  for (let k = 0; k < 4; k++) { const per = 2.4, off = hash01(k * 3.3 + seed) * per, a = (t + off) % per, cyc = Math.floor((t + off) / per); const v0 = 15 + hash01(k + cyc) * 3, up = v0 / G, b = a - up; if (b < 0 || b > 0.5) continue; const bx = x + (hash01(k * 9 + cyc * 1.7) - 0.5) * 520; lights.push({ x: bx, y: y - (v0 * v0) / (2 * G) * 30, r: 220 * (1 - b / 0.5) }); }
}
