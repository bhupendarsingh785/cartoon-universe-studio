// Mausam — barish, barf, hawa, toofan. Sab physics se (terminal velocity, drift).
import { clamp } from "./util.js";

export const WEATHER = {
  clear:   { label: "साफ़",       drops: 0,    snow: 0,   wind: 0.0,  dark: 0.00, lightning: 0 },
  cloudy:  { label: "बादल",       drops: 0,    snow: 0,   wind: 0.6,  dark: 0.12, lightning: 0 },
  rain:    { label: "बारिश",      drops: 420,  snow: 0,   wind: 0.8,  dark: 0.20, lightning: 0 },
  heavy:   { label: "तेज़ बारिश", drops: 900,  snow: 0,   wind: 1.6,  dark: 0.30, lightning: 0 },
  storm:   { label: "तूफ़ान",      drops: 1100, snow: 0,   wind: 3.4,  dark: 0.42, lightning: 1 },
  snow:    { label: "बर्फ़",       drops: 0,    snow: 520, wind: 0.5,  dark: 0.10, lightning: 0 },
  windy:   { label: "तेज़ हवा",   drops: 0,    snow: 0,   wind: 2.4,  dark: 0.06, lightning: 0 },
  fog:     { label: "कोहरा",      drops: 0,    snow: 0,   wind: 0.2,  dark: 0.10, lightning: 0 },
};

const G = 9.81;              // m/s² — barish ki boond
const TERMINAL_RAIN = 9.0;   // m/s — 1 mm boond ka terminal velocity
const TERMINAL_SNOW = 1.1;   // m/s — barf dheemi girti hai

export function makeWeatherState(kind = "clear", seed = 1) {
  const w = WEATHER[kind] || WEATHER.clear;
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const drops = [];
  for (let i = 0; i < w.drops; i++) {
    drops.push({ x: rnd() * 1280, y: rnd() * 720, len: 10 + rnd() * 16, sp: 0.75 + rnd() * 0.5, a: 0.25 + rnd() * 0.45 });
  }
  const flakes = [];
  for (let i = 0; i < w.snow; i++) {
    flakes.push({ x: rnd() * 1280, y: rnd() * 720, r: 1.2 + rnd() * 2.6, sp: 0.5 + rnd() * 0.6, ph: rnd() * 6.28 });
  }
  return { kind, cfg: w, drops, flakes, seed, nextBolt: 2 + rnd() * 5 };
}

// t: seconds, dt: frame step
export function stepWeather(S, t, dt = 1 / 60) {
  const w = S.cfg;
  const windPx = w.wind * 26;                       // hawa ka jhonka
  for (const d of S.drops) {
    d.y += TERMINAL_RAIN * dt * 60 * d.sp * 0.9;    // terminal velocity
    d.x += windPx * dt * 60 * 0.35;
    if (d.y > 740) { d.y = -20; d.x = Math.random() * 1280; }
    if (d.x > 1300) d.x -= 1320;
  }
  for (const f of S.flakes) {
    f.y += TERMINAL_SNOW * dt * 60 * f.sp * 0.55;
    f.x += (Math.sin(t * 1.4 + f.ph) * 0.7 + windPx * 0.25) * dt * 60;
    if (f.y > 740) { f.y = -12; f.x = Math.random() * 1280; }
    if (f.x > 1300) f.x -= 1320;
  }
}

export function drawWeather(ctx, S, t, W = 1280, H = 720) {
  const w = S.cfg;
  if (w.dark > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(10,14,26,${w.dark})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  // barish — tirchhi lines (hawa ki disha me)
  if (S.drops.length) {
    const windPx = w.wind * 26;
    ctx.save();
    ctx.strokeStyle = "rgba(190,215,240,0.55)";
    ctx.lineCap = "round";
    for (const d of S.drops) {
      ctx.globalAlpha = d.a;
      ctx.lineWidth = 1 + d.sp;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - windPx * 0.10, d.y + d.len);
      ctx.stroke();
    }
    ctx.restore();
  }
  // barf
  if (S.flakes.length) {
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    for (const f of S.flakes) {
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 2 + f.ph);
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // bijli
  if (w.lightning) {
    const flash = lightningAt(t, S.nextBolt);
    if (flash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(220,235,255,${0.55 * flash})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }
}

// bijli — do-teen baar chamakti hai, phir chup
export function lightningAt(t, next) {
  const period = 6.5;
  const ph = (t + next) % period;
  if (ph > 0.55) return 0;
  if (ph < 0.08) return 1;
  if (ph < 0.16) return 0;
  if (ph < 0.24) return 0.75;
  if (ph < 0.30) return 0;
  if (ph < 0.42) return 0.45;
  return 0;
}

// zameen par barish ke chhinte
export function drawSplashes(ctx, S, t, groundY = 640, W = 1280) {
  if (!S.drops.length) return;
  ctx.save();
  ctx.strokeStyle = "rgba(200,225,245,0.45)";
  ctx.lineWidth = 1.2;
  const n = 26;
  for (let i = 0; i < n; i++) {
    const ph = (t * 2.2 + i * 0.37) % 1;
    const x = ((i * 53) % W) + Math.sin(i) * 20;
    const r = 2 + ph * 9;
    ctx.globalAlpha = (1 - ph) * 0.5;
    ctx.beginPath();
    ctx.ellipse(x, groundY + 2, r, r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
