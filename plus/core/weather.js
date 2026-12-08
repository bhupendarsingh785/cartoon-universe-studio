// PLUS — mausam: barish, toofan (bijli), barf, hawa/aandhi, dhool, kohra, baadal
// Har boond/barf ka kan apni gehraai (z) par asli raftaar se girta hai:
//   barish ~9 m/s (antim raftaar), barf ~1 m/s + jhoolna, hawa = tirchha girna.
import { hash01, gust, dragMotion, G } from "./physics2d.js";

const W = 1280, H = 720;
const PPM = 150;   // base engine jaisa: 1 meter = 150px (paas wali gehraai par)

const DEF = {
  clear:  { rain: 0, snow: 0, fog: 0, cloud: 0, dust: 0, leaves: 0, wind: 0.5 },
  cloudy: { rain: 0, snow: 0, fog: 0.05, cloud: 0.55, dust: 0, leaves: 0, wind: 2 },
  drizzle:{ rain: 0.3, snow: 0, fog: 0.15, cloud: 0.6, dust: 0, leaves: 0, wind: 1 },
  rain:   { rain: 0.75, snow: 0, fog: 0.2, cloud: 0.8, dust: 0, leaves: 0, wind: 2.5 },
  storm:  { rain: 1.0, snow: 0, fog: 0.25, cloud: 1.0, dust: 0, leaves: 0.4, wind: 9, lightning: true },
  snow:   { rain: 0, snow: 0.8, fog: 0.25, cloud: 0.6, dust: 0, leaves: 0, wind: 1.2 },
  blizzard:{ rain: 0, snow: 1.0, fog: 0.5, cloud: 0.9, dust: 0, leaves: 0, wind: 10 },
  wind:   { rain: 0, snow: 0, fog: 0, cloud: 0.3, dust: 0.15, leaves: 0.8, wind: 8 },
  dust:   { rain: 0, snow: 0, fog: 0.15, cloud: 0.3, dust: 1.0, leaves: 0.3, wind: 12 },   // aandhi
  fog:    { rain: 0, snow: 0, fog: 0.8, cloud: 0.4, dust: 0, leaves: 0, wind: 0.5 },
};

// spec: "rain" ya { type, intensity 0..1, wind m/s (minus = baayein) }
export function makeWeather(spec, seed = 1) {
  if (!spec) return null;
  const s = typeof spec === "string" ? { type: spec } : spec;
  const base = DEF[s.type] || DEF.clear;
  const k = s.intensity ?? 1;
  const dir = s.wind !== undefined ? Math.sign(s.wind) || 1 : 1;
  return {
    type: s.type, seed,
    rain: base.rain * k, snow: base.snow * k, fog: (s.fog ?? base.fog) * Math.max(0.4, k), cloud: base.cloud * Math.max(0.5, k),
    dust: base.dust * k, leaves: base.leaves * k, lightning: s.lightning ?? !!base.lightning,
    windMs: Math.abs(s.wind ?? base.wind * dir) , windDir: dir,
  };
}

// kisi bhi samay hawa ki raftaar (m/s, + = daayein) — ped, dhuaan, poonchh isse jhukte hain
export function windAt(Wx, t) {
  if (!Wx) return 0;
  return Wx.windDir * Wx.windMs * gust(t, Wx.seed);
}

// ---------------- aasmaan par (sky + door ke pahad ke baad)
export function drawWeatherSky(ctx, Wx, t, night) {
  if (!Wx) return;
  if (Wx.cloud > 0) {
    // baadal chha gaye — aasmaan dhusar
    const a = Wx.cloud * (night ? 0.35 : 0.55);
    const g = ctx.createLinearGradient(0, 0, 0, 470);
    g.addColorStop(0, `rgba(${night ? "20,24,34" : "92,100,112"},${a})`);
    g.addColorStop(1, `rgba(${night ? "30,34,44" : "150,156,164"},${a * 0.7})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 470);
    // bhaari baadal — hawa ke saath bahte
    const n = Math.round(5 + Wx.cloud * 7);
    for (let i = 0; i < n; i++) {
      const sp = 6 + hash01(i + Wx.seed) * 10 + Wx.windMs * 2;
      const x = ((hash01(i * 3.1 + Wx.seed) * 2200 + Wx.windDir * sp * t) % 2200 + 2200) % 2200 - 400;
      const y = 30 + hash01(i * 7.7) * 170, s = 0.9 + hash01(i * 1.3) * 1.2;
      const c = night ? `rgba(40,44,58,${0.6 * Wx.cloud})` : `rgba(${118 - i * 3},${124 - i * 3},${134 - i * 3},${0.75 * Wx.cloud})`;
      ctx.fillStyle = c;
      for (const [dx, dy, r] of [[0, 0, 60], [55, -22, 70], [120, 0, 58], [60, 18, 64], [-50, 12, 44], [170, 14, 40]]) {
        ctx.beginPath(); ctx.ellipse(x + dx * s, y + dy * s, r * s * 1.25, r * s * 0.8, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  if (Wx.dust > 0) {
    ctx.fillStyle = `rgba(196,150,90,${0.35 * Wx.dust})`; ctx.fillRect(0, 0, W, H);
  }
}

// ---------------- zameen par (zameen ke baad, cheezon se pehle)
export function drawWeatherGround(ctx, Wx, t, camX) {
  if (!Wx) return;
  if (Wx.rain > 0) {
    // geeli zameen: chamak + paani ke gaddhe me chhallon wali lehar
    ctx.fillStyle = `rgba(40,60,90,${0.12 * Wx.rain})`; ctx.fillRect(0, 470, W, H - 470);
    for (let i = 0; i < 9; i++) {
      const y = 520 + hash01(i * 5.3 + Wx.seed) * 190, d = 0.5 + 0.5 * (y - 470) / 180;
      const x = ((hash01(i * 9.1) * 2600 - camX * d) % 2600 + 2600) % 2600 - 300;
      const rx = 50 * d + hash01(i) * 50 * d;
      ctx.fillStyle = `rgba(150,175,205,${0.35 * Wx.rain})`;
      ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.18, 0, 0, Math.PI * 2); ctx.fill();
      // boond girne se chhalle (ripple) — har 0.6s naya
      for (let k = 0; k < 2; k++) {
        const age = ((t + hash01(i * 4 + k) * 0.6) % 0.6) / 0.6;
        ctx.strokeStyle = `rgba(230,240,255,${0.5 * (1 - age) * Wx.rain})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(x + (hash01(i + k * 2) - 0.5) * rx, y, 4 + age * 16 * d, (4 + age * 16 * d) * 0.25, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }
  if (Wx.snow > 0) {
    // barf jamti hai: samay ke saath safedi badhti (pehle 6 sec me)
    const cover = Math.min(1, 0.35 + t / 6) * Wx.snow;
    ctx.fillStyle = `rgba(245,248,255,${0.75 * cover})`; ctx.fillRect(0, 462, W, H - 462);
    ctx.fillStyle = `rgba(255,255,255,${0.9 * cover})`;
    for (let i = 0; i < 30; i++) {
      const y = 480 + hash01(i * 2.7) * 240, d = 0.5 + 0.5 * (y - 470) / 180;
      const x = ((hash01(i * 6.1) * 2600 - camX * d) % 2600 + 2600) % 2600 - 300;
      ctx.beginPath(); ctx.ellipse(x, y, 40 * d, 8 * d, 0, Math.PI, 0); ctx.fill();
    }
  }
}

// ---------------- aage (sab cheezon ke upar, roshni se pehle)
export function drawWeatherFront(ctx, Wx, t, camX) {
  if (!Wx) return;
  const wind = windAt(Wx, t);
  // --- barish: boond antim raftaar 9 m/s, hawa se tirchhi
  if (Wx.rain > 0) {
    const n = Math.round(520 * Wx.rain);
    ctx.lineCap = "round";
    for (let i = 0; i < n; i++) {
      const z = 0.3 + 0.9 * hash01(i * 1.37 + Wx.seed);        // gehraai
      const vy = 9.0 * PPM * z, vx = wind * 0.9 * PPM * z;
      const span = H + 120;
      const y = ((hash01(i * 2.11) * span + vy * t) % span) - 60;
      const x = ((hash01(i * 3.71) * (W + 300) + vx * t - camX * z * 0.6) % (W + 300) + (W + 300)) % (W + 300) - 150;
      const len = 0.028;                                         // motion blur ~ 1/36 s
      ctx.strokeStyle = `rgba(205,220,240,${0.22 + 0.35 * z})`; ctx.lineWidth = 0.6 + z * 1.1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - vx * len, y - vy * len); ctx.stroke();
    }
    // zameen par chhinte: chhoti boonden parabola (projectile) me uchhalti
    const m = Math.round(70 * Wx.rain);
    for (let i = 0; i < m; i++) {
      const per = 0.35 + hash01(i * 8.3) * 0.3, cyc = Math.floor((t + hash01(i) * per) / per);
      const a = (t + hash01(i) * per) % per;
      if (a > 0.22) continue;
      const gy = 478 + hash01(i * 13.1 + cyc * 0.77) * 240, d = 0.5 + 0.5 * (gy - 470) / 180;
      const gx = hash01(i * 17.3 + cyc * 1.31) * W;
      ctx.fillStyle = `rgba(220,232,250,${0.7 * (1 - a / 0.22)})`;
      for (const s of [-1, 1]) {
        const px = gx + s * 0.9 * PPM * d * a * 0.6, py = gy - (1.2 * a - 0.5 * G * a * a) * PPM * d * 0.5;
        ctx.beginPath(); ctx.arc(px, py, 1.2 * d + 0.3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // --- barf: 1 m/s + hawa me jhoolna (har kan ki apni lay)
  if (Wx.snow > 0) {
    const n = Math.round(420 * Wx.snow);
    for (let i = 0; i < n; i++) {
      const z = 0.3 + 0.9 * hash01(i * 1.91 + Wx.seed);
      const vy = 1.0 * PPM * z, vx = wind * 0.8 * PPM * z * 0.6;
      const span = H + 40;
      const y = ((hash01(i * 2.9) * span + vy * t) % span) - 20;
      const sway = Math.sin(t * (1.2 + hash01(i) * 1.5) + i) * 18 * z;
      const x = ((hash01(i * 4.3) * (W + 200) + vx * t + sway - camX * z * 0.6) % (W + 200) + (W + 200)) % (W + 200) - 100;
      ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.4 * z})`;
      ctx.beginPath(); ctx.arc(x, y, 1 + z * 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // --- patte udte (hawa / aandhi): ghoomte, hawa ki raftaar se tez
  if (Wx.leaves > 0) {
    const n = Math.round(60 * Wx.leaves);
    const cols = ["#6aa84f", "#93c47d", "#b45f06", "#e69138", "#bf9000"];
    for (let i = 0; i < n; i++) {
      const z = 0.4 + 0.8 * hash01(i * 5.5);
      const vx = (wind * 0.9 + Math.sign(wind || 1) * 1.5) * PPM * z;
      const x = ((hash01(i * 7.7) * (W + 400) + vx * t - camX * z) % (W + 400) + (W + 400)) % (W + 400) - 200;
      const y = 120 + hash01(i * 3.3) * 560 + Math.sin(t * 2.2 + i) * 40 * z + Math.sin(t * 5 + i * 2) * 8;
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * (3 + hash01(i) * 6) * (i % 2 ? 1 : -1));
      ctx.scale(1, Math.abs(Math.sin(t * 4 + i)) * 0.8 + 0.2);
      ctx.fillStyle = cols[i % cols.length]; ctx.beginPath(); ctx.ellipse(0, 0, 6 * z, 3 * z, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  // --- dhool ki dhaariyan (aandhi)
  if (Wx.dust > 0) {
    for (let i = 0; i < 40; i++) {
      const z = 0.4 + hash01(i * 2.2) * 0.8, vx = wind * PPM * z * 1.2;
      const x = ((hash01(i * 9.9) * (W + 600) + vx * t) % (W + 600) + (W + 600)) % (W + 600) - 300;
      const y = 200 + hash01(i * 4.4) * 500;
      const g = ctx.createLinearGradient(x - 200, 0, x + 200, 0);
      g.addColorStop(0, "rgba(200,150,90,0)"); g.addColorStop(0.5, `rgba(205,160,100,${0.25 * Wx.dust * z})`); g.addColorStop(1, "rgba(200,150,90,0)");
      ctx.fillStyle = g; ctx.fillRect(x - 200, y - 10 * z, 400, 20 * z);
    }
  }
  // --- kohra: dheere bahti parten
  if (Wx.fog > 0) {
    for (let i = 0; i < 5; i++) {
      const y = 330 + i * 80, off = ((t * (8 + i * 4) * (Wx.windDir || 1) + i * 300) % 1600 + 1600) % 1600;
      for (let k = -1; k < 2; k++) {
        const x = k * 1600 - off + 800;
        const g = ctx.createRadialGradient(x, y, 20, x, y, 700);
        g.addColorStop(0, `rgba(205,214,228,${0.32 * Wx.fog})`); g.addColorStop(1, "rgba(205,214,228,0)");
        ctx.fillStyle = g; ctx.fillRect(x - 700, y - 200, 1400, 400);
      }
    }
  }
}

// ---------------- bijli (roshni ke baad, sabse upar)
export function lightningAt(Wx, t) {
  if (!Wx || !Wx.lightning) return null;
  // har 4-9 sec me ek chamak; do baar timtimaati
  let tt = 0, k = 0;
  while (k < 200) {
    const gap = 3.5 + hash01(k * 3.3 + Wx.seed) * 5;
    if (t < tt + gap) { const a = t - tt; return a < 0.6 ? { a, k, x: 150 + hash01(k * 7.1) * 980 } : null; }
    tt += gap; k++;
  }
  return null;
}
export function drawLightning(ctx, Wx, t) {
  const L = lightningAt(Wx, t);
  if (!L) return;
  const flick = L.a < 0.08 ? 1 : L.a < 0.14 ? 0.2 : L.a < 0.22 ? 0.8 : Math.exp(-(L.a - 0.22) * 9) * 0.6;
  ctx.fillStyle = `rgba(225,232,255,${0.45 * flick})`; ctx.fillRect(0, 0, W, H);
  if (L.a < 0.25) {
    // tedhi-medhi bijli (random walk, har chamak ka apna raasta)
    ctx.strokeStyle = `rgba(255,255,255,${flick})`; ctx.lineWidth = 3; ctx.lineJoin = "round";
    ctx.shadowColor = "#b8c8ff"; ctx.shadowBlur = 18;
    let x = L.x, y = 0; ctx.beginPath(); ctx.moveTo(x, y);
    for (let i = 1; i <= 14; i++) { x += (hash01(L.k * 31 + i) - 0.5) * 60; y = i * 28; ctx.lineTo(x, y); }
    ctx.stroke(); ctx.shadowBlur = 0;
  }
}
