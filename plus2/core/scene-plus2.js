// PLUS2 Scene engine — plus/scene-plus.js ki ALAG copy (base aur plus dono nahi badle).
// Joda: naye janwar (asli dhancha), insaan ka smooth rig + timeline, nayi duniyaayein, imaratein, ped, khambe-taar, panchhi.
// Joda: mausam, effects, naye actions + timeline, behtar jaanwar, hawa me ped jhukte, baarish me chhatri, bijli, kamera-hilna.
import { rng, hashStr, ellipse, rrect, poly, paint, limb, shade, softShadow, clamp } from "../../src/core/toon/util.js";
import { densityFor } from "../../src/core/toon/realdata.js";
import { drawPerson, makePerson, walkSpeed, cycleLength, SKIN_TONES } from "../../src/core/toon/people.js";
import { drawAnimal, ANIMAL_TYPES, FLYERS } from "../../src/core/toon/animals.js";
import { drawPlant, isPlant } from "../../src/core/toon/nature.js";
import { drawBuilding, drawVehicle, isBuilding, isVehicle, BUILDING_TYPES } from "../../src/core/toon/structures.js";
import { makeWeather, windAt, drawWeatherSky, drawWeatherGround, drawWeatherFront, drawLightning } from "../../plus/core/weather.js";
import { drawEffect, shakeFor } from "../../plus/core/effects.js";
import { drawPosed, poseOf, blendPose, isPosed, planTimeline, segmentAt } from "../../plus/core/actions.js";
import { drawAnimalPlus, SPECIES, isPlusAnimal } from "../../plus/core/animals-plus.js";
import { windLean } from "../../plus/core/physics2d.js";
import { drawAnimal2, isAnimal2, SPECIES2, speeds2 } from "./animals2.js";
import { drawRig, walkRig } from "./people2.js";
import { planTimeline2, stateAt2 } from "./timeline2.js";
import { drawBuilding2, isBuilding2, BUILD2, drawPole, drawWires } from "./buildings2.js";
import { drawPlant2, isPlant2, drawVinesFront } from "./plants2.js";
import { drawBird2, drawFlockV, kitePos, perchState, BIRDS2 } from "./birds2.js";
import { WORLDS2, drawBack2, drawGround2, drawMid2, drawFront2, rows2, extraRows, drawStalagmite, drawCrystal } from "./worlds2.js";
import { skyOf } from "../../src/core/toon/worlds.js";
import { WORLDS, resolveWorld, makeBackdrop, drawSky, drawFar, drawGround, drawRoomWall, drawCanopy, depth, ppmAt, W, HGT } from "../../src/core/toon/worlds.js";

const WRAP_PAD = 450;
const HF = "'Noto Sans Devanagari','FreeSans','Mangal',sans-serif";
const VSCALE = 0.62;   // gaadiyan cartoon me thodi chhoti
const ASCALE = 0.9;
const PIX = (y) => ppmAt(y);

// ---------------- purane preset -> naye
const OLD_SKIN = { skin_01: 0, skin_02: 1, skin_03: 2, skin_04: 3, skin_05: 4, skin_06: 5 };
const OLD_HAIR = { hair_01: "short", hair_02: "bun", hair_03: "long", hair_04: "short", hair_05: "bald_edge" };
const MALE_WORDS = ["मुखिया", "दादा", "चाचा", "बाबा", "राजा", "पिता", "मास्टर", "भैया", "वाला"];
const FEMALE_WORDS = ["दादी", "माँ", "औरत", "लड़की", "बहन", "चाची", "नानी", "रानी", "दीदी"];
function guessGender(name = "", hair) {
  if (FEMALE_WORDS.some((w) => name.includes(w))) return "f";
  if (MALE_WORDS.some((w) => name.includes(w))) return "m";
  if (/[ाीि]$/.test(name.trim())) return "f";
  if (hair === "hair_03") return "f";
  return "m";
}
export function legacyCast(o) {
  const p = o.preset || {};
  const age = { child_standard: "child", teen_standard: "teen", elder_standard: "elder" }[p.body] || "adult";
  const gender = p.gender || guessGender(p.name, p.hair);
  let hairStyle = OLD_HAIR[p.hair] || undefined;
  if (gender === "m" && (hairStyle === "long" || hairStyle === "bun")) hairStyle = "short";
  if (gender === "f" && (hairStyle === "short" || hairStyle === "bald_edge")) hairStyle = age === "elder" ? "bun" : "long";
  return {
    name: p.name || "", gender, age, hairStyle,
    hairColor: p.hair === "hair_04" ? "#c9c5bd" : undefined,
    skin: SKIN_TONES[OLD_SKIN[p.skin] ?? 2], expression: p.expression || "neutral",
    x: o.x, y: o.y, scale: o.scale, action: o.walking ? "walk" : (o.talking ? "talk" : "stand"), flip: o.flip,
  };
}

// ---------------- props (chhoti cheezein)
const PROPS = new Set(["bench", "chair", "table", "lamp", "street_lamp", "fence", "signboard", "haystack", "umbrella", "charpai", "diya", "pot", "fountain", "railing", "swing", "boat_prop",
  // kahani ke liye (9 Dec 2026)
  "picture", "frame", "radio", "well", "mirror", "clock_wall", "shelf", "door",
  "counter", "stool"]);
function drawProp(ctx, k, x, y, ppm, o, lights, t) {
  const ow = Math.max(1, ppm * 0.025 + 0.6), s = ppm;
  ctx.save(); ctx.translate(x, y); if (o.flip) ctx.scale(-1, 1);
  const wood = "#8a5a34";
  switch (k) {
    case "bench": softShadow(ctx, 0, 0, s * 0.9, s * 0.08); for (const d of [-0.7, 0.7]) limb(ctx, [[d * s, 0], [d * s, -s * 0.45]], s * 0.07, "#555b66", ow); rrect(ctx, -s * 0.9, -s * 0.5, s * 1.8, s * 0.1, 3); paint(ctx, wood, ow); rrect(ctx, -s * 0.9, -s * 0.85, s * 1.8, s * 0.1, 3); paint(ctx, wood, ow); rrect(ctx, -s * 0.9, -s * 0.7, s * 1.8, s * 0.1, 3); paint(ctx, wood, ow); break;
    case "chair": softShadow(ctx, 0, 0, s * 0.3, s * 0.05); limb(ctx, [[-s * 0.22, 0], [-s * 0.22, -s * 0.95]], s * 0.06, wood, ow); limb(ctx, [[s * 0.22, 0], [s * 0.22, -s * 0.48]], s * 0.06, wood, ow); rrect(ctx, -s * 0.28, -s * 0.52, s * 0.56, s * 0.08, 2); paint(ctx, shade(wood, 0.1), ow); rrect(ctx, -s * 0.28, -s * 0.95, s * 0.12, s * 0.45, 2); paint(ctx, wood, ow); break;
    case "counter": {
      // reception ka counter — ooncha takhta, register, ghanti
      const w = s * 1.9, hh = s * 0.95;
      softShadow(ctx, 0, 0, w * 0.55, s * 0.07);
      rrect(ctx, -w / 2, -hh, w, hh, 2); paint(ctx, "#5a4128", ow);          // aage ka panel
      rrect(ctx, -w / 2 - s * 0.06, -hh - s * 0.09, w + s * 0.12, s * 0.10, 2);
      paint(ctx, shade("#7a5a34", 0.12), ow);                               // takhta
      // register — khula, safed panna
      rrect(ctx, -w * 0.20, -hh - s * 0.055, w * 0.40, s * 0.05, 1);
      paint(ctx, "#efe7d2", ow * 0.6);
      ctx.strokeStyle = "#a89878"; ctx.lineWidth = Math.max(1, ow * 0.4);
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-w * 0.17, -hh - s * 0.045 + i * s * 0.011); ctx.lineTo(w * 0.17, -hh - s * 0.045 + i * s * 0.011); ctx.stroke(); }
      // ghanti
      ellipse(ctx, w * 0.32, -hh - s * 0.10, s * 0.045, s * 0.035); paint(ctx, "#c9a24a", ow * 0.6);
      break;
    }
    case "stool": {
      const w = s * 0.42;
      for (const d of [-0.5, 0.5]) limb(ctx, [[d * w, 0], [d * w * 1.3, -s * 0.34]], s * 0.05, "#4a3a26", ow);
      rrect(ctx, -w * 0.75, -s * 0.40, w * 1.5, s * 0.07, 2); paint(ctx, "#6a5032", ow);
      break;
    }
    case "table": softShadow(ctx, 0, 0, s * 0.7, s * 0.06); for (const d of [-0.55, 0.55]) limb(ctx, [[d * s, 0], [d * s, -s * 0.72]], s * 0.07, wood, ow); rrect(ctx, -s * 0.72, -s * 0.8, s * 1.44, s * 0.1, 3); paint(ctx, shade(wood, 0.1), ow); ellipse(ctx, s * 0.3, -s * 0.88, s * 0.08, s * 0.08); paint(ctx, "#c0392b", ow); rrect(ctx, -s * 0.4, -s * 0.86, s * 0.35, s * 0.06, 1); paint(ctx, "#f4efe0", ow * 0.7); break;
    case "lamp": case "street_lamp": {
      if (o.indoor) { rrect(ctx, -s * 0.08, -s * 0.12, s * 0.16, s * 0.12, 2); paint(ctx, "#b0703a", ow); ellipse(ctx, 0, -s * 0.18, s * 0.04, s * 0.07); ctx.fillStyle = "#ffcf5a"; ctx.fill(); if (lights) { const m = ctx.getTransform(); lights.push({ x: m.e, y: m.f - s * 0.18, r: s * 2.2, warm: true, flick: true }); } break; }
      softShadow(ctx, 0, 0, s * 0.2, s * 0.04);
      limb(ctx, [[0, 0], [0, -s * 3.6], [s * 0.45, -s * 3.85]], s * 0.08, "#4a5160", ow);
      rrect(ctx, s * 0.3, -s * 3.9, s * 0.38, s * 0.12, 3); paint(ctx, "#4a5160", ow);
      ellipse(ctx, s * 0.49, -s * 3.74, s * 0.14, s * 0.06); ctx.fillStyle = o.night ? "#fff1b8" : "#e8e8e0"; ctx.fill();
      if (lights && o.night) { const m = ctx.getTransform(); lights.push({ x: m.e + s * 0.49 * m.a, y: m.f - s * 3.7, r: s * 1.5, warm: true, cone: s * 3.7 }); }
      break;
    }
    case "fence": case "railing": { const n = 6; for (let i = 0; i < n; i++) limb(ctx, [[-s * 1.2 + i * s * 0.48, 0], [-s * 1.2 + i * s * 0.48, -s * 0.7]], s * 0.08, k === "railing" ? "#6a6f78" : wood, ow); for (const yy of [-0.25, -0.55]) limb(ctx, [[-s * 1.25, yy * s], [s * 1.25, yy * s]], s * 0.06, k === "railing" ? "#6a6f78" : wood, ow); break; }
    case "signboard": limb(ctx, [[0, 0], [0, -s * 1.4]], s * 0.07, "#555b66", ow); rrect(ctx, -s * 0.5, -s * 1.9, s, s * 0.55, 3); paint(ctx, "#2e8b57", ow); ctx.fillStyle = "#fff"; ctx.fillRect(-s * 0.35, -s * 1.72, s * 0.7, s * 0.05); ctx.fillRect(-s * 0.35, -s * 1.58, s * 0.5, s * 0.05); break;
    case "haystack": ctx.beginPath(); ctx.moveTo(-s * 0.9, 0); ctx.quadraticCurveTo(-s * 0.9, -s * 1.6, 0, -s * 1.8); ctx.quadraticCurveTo(s * 0.9, -s * 1.6, s * 0.9, 0); ctx.closePath(); paint(ctx, "#e3bf5a", ow); ctx.strokeStyle = "#c79e3a"; ctx.lineWidth = 1.5; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.6 + i * s * 0.24, -s * 0.2); ctx.lineTo(-s * 0.5 + i * s * 0.2, -s * 1.2); ctx.stroke(); } break;
    case "umbrella": limb(ctx, [[0, 0], [0, -s * 2.2]], s * 0.05, "#eee", ow); ctx.beginPath(); ctx.moveTo(-s * 1.1, -s * 1.9); ctx.quadraticCurveTo(0, -s * 2.8, s * 1.1, -s * 1.9); ctx.closePath(); paint(ctx, o.color || "#e2523b", ow); break;
    case "charpai": for (const d of [-0.9, 0.9]) limb(ctx, [[d * s, 0], [d * s, -s * 0.45]], s * 0.08, wood, ow); rrect(ctx, -s, -s * 0.5, s * 2, s * 0.12, 3); paint(ctx, wood, ow); ctx.strokeStyle = "#e8d8b0"; ctx.lineWidth = 1.5; for (let i = 1; i < 10; i++) { ctx.beginPath(); ctx.moveTo(-s + i * s * 0.2, -s * 0.5); ctx.lineTo(-s + i * s * 0.2 - 4, -s * 0.38); ctx.stroke(); } break;
    case "diya": ellipse(ctx, 0, -s * 0.05, s * 0.12, s * 0.05); paint(ctx, "#b0703a", ow); { const f = 1 + Math.sin(t * 9) * 0.15; ellipse(ctx, 0, -s * 0.15, s * 0.04, s * 0.08 * f); ctx.fillStyle = "#ffcf5a"; ctx.fill(); } if (lights) { const m = ctx.getTransform(); lights.push({ x: m.e, y: m.f - s * 0.15, r: s * 1.8, warm: true, flick: true }); } break;
    case "door": {
      // darwaza — dastak par hilega, khulega. (backdrop wala door static hai)
      const knock = o.knock || 0;               // 0..1 — dastak ki taakat
      const open = o.open || 0;                 // 0..1 — khula
      const sh = knock * Math.sin(t * 42) * s * 0.012;
      const dw = o.w || s * 0.62, dh = o.h || s * 1.30;   // backdrop ke barabar fit karne ke liye
      // chaukat
      rrect(ctx, -dw / 2 - 4 + sh, -dh, dw + 8, dh, 3); paint(ctx, "#4a3020", ow);
      // panel — khulta hua (perspective: chaurai kam hoti hai)
      const pw = dw * (1 - open * 0.62);
      rrect(ctx, -pw / 2 + sh, -dh + 4, pw, dh - 4, 2); paint(ctx, "#5e3c22", ow);
      // andar ka andhera jab khule
      if (open > 0.15) {
        ctx.globalAlpha = Math.min(1, open * 1.4); ctx.fillStyle = "#05060a";
        rrect(ctx, -pw / 2 + sh, -dh + 4, pw, dh - 4, 1); ctx.fill(); ctx.globalAlpha = 1;
      }
      // handle
      ellipse(ctx, pw / 2 - s * 0.10 + sh, -dh * 0.48, s * 0.035, s * 0.035);
      paint(ctx, "#c9a24a", ow * 0.6);
      // dastak ki roshni — jhatka
      if (knock > 0.2) {
        ctx.globalAlpha = knock * 0.20 * (0.6 + 0.4 * Math.sin(t * 30));
        ctx.fillStyle = "#ffd9a0"; rrect(ctx, -pw / 2, -dh, pw, dh, 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      break;
    }
    case "picture": case "frame": {
      const w = s * 0.7, h = s * 0.52;
      rrect(ctx, -w / 2, -s * 0.95, w, h, 2); paint(ctx, "#5a3f2a", ow);
      rrect(ctx, -w / 2 + s * 0.05, -s * 0.95 + s * 0.05, w - s * 0.1, h - s * 0.1, 1);
      paint(ctx, k === "picture" ? "#c8b89a" : "#8a9ab0", ow * 0.6);
      // do shakl — dulha-dulhan
      if (k === "picture") {
        ellipse(ctx, -w * 0.16, -s * 0.78, s * 0.06, s * 0.07); paint(ctx, "#e8c0a0", ow * 0.5);
        ellipse(ctx, w * 0.16, -s * 0.78, s * 0.06, s * 0.07); paint(ctx, "#e8c0a0", ow * 0.5);
        rrect(ctx, -w * 0.26, -s * 0.72, s * 0.20, s * 0.20, 2); paint(ctx, "#f4f4f0", ow * 0.5);
        rrect(ctx, w * 0.06, -s * 0.72, s * 0.20, s * 0.20, 2); paint(ctx, "#2a3a5a", ow * 0.5);
      }
      break;
    }
    case "radio": {
      rrect(ctx, -s * 0.30, -s * 0.26, s * 0.60, s * 0.26, 3); paint(ctx, "#6a4a2a", ow);
      ellipse(ctx, -s * 0.12, -s * 0.13, s * 0.08, s * 0.08); paint(ctx, "#3a2a1a", ow * 0.6);
      rrect(ctx, s * 0.04, -s * 0.22, s * 0.16, s * 0.06, 1); paint(ctx, "#d8c090", ow * 0.5);
      break;
    }
    case "well": {
      // kuan — gol deewar, upar chhat
      ellipse(ctx, 0, -s * 0.9, s * 0.55, s * 0.16); paint(ctx, "#8a7a68", ow);
      rrect(ctx, -s * 0.55, -s * 0.9, s * 1.1, s * 0.9, 3); paint(ctx, "#7a6a58", ow);
      ellipse(ctx, 0, 0, s * 0.55, s * 0.16); paint(ctx, "#5a4a3a", ow);
      ellipse(ctx, 0, -s * 0.02, s * 0.42, s * 0.12); paint(ctx, "#1a1410", ow * 0.6);
      // do khamba + chhat
      rrect(ctx, -s * 0.5, -s * 1.5, s * 0.08, s * 0.6, 2); paint(ctx, "#6a4a2a", ow);
      rrect(ctx, s * 0.42, -s * 1.5, s * 0.08, s * 0.6, 2); paint(ctx, "#6a4a2a", ow);
      poly(ctx, [[-s * 0.62, -s * 1.5], [0, -s * 1.75], [s * 0.62, -s * 1.5]]); paint(ctx, "#8a4a2a", ow);
      break;
    }
    case "pot": ellipse(ctx, 0, -s * 0.3, s * 0.3, s * 0.3); paint(ctx, "#b8653a", ow); rrect(ctx, -s * 0.13, -s * 0.66, s * 0.26, s * 0.1, 2); paint(ctx, "#a2552e", ow); break;
    case "fountain": ellipse(ctx, 0, -s * 0.2, s * 1.2, s * 0.3); paint(ctx, "#b9bec6", ow); ellipse(ctx, 0, -s * 0.28, s * 1.0, s * 0.2); paint(ctx, "#7cc8e6", 0); limb(ctx, [[0, -s * 0.3], [0, -s * 1.1]], s * 0.12, "#b9bec6", ow); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.4; ctx.strokeStyle = "rgba(160,220,250,0.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -s * 1.1); ctx.quadraticCurveTo(Math.cos(a) * s * 0.6, -s * 1.6, Math.cos(a) * s * 0.9, -s * 0.35); ctx.stroke(); } break;
    case "swing": limb(ctx, [[-s * 0.9, 0], [-s * 0.6, -s * 2.2], [s * 0.6, -s * 2.2], [s * 0.9, 0]], s * 0.07, "#c0392b", ow); { const a = Math.sin(t * 2) * 0.3; const sx = Math.sin(a) * s * 1.6; limb(ctx, [[0, -s * 2.2], [sx, -s * 0.6]], 2, "#555", 0); rrect(ctx, sx - s * 0.25, -s * 0.62, s * 0.5, s * 0.08, 2); paint(ctx, wood, ow); } break;
  }
  ctx.restore();
}

// ---------------- row generators (world ki sthir cheezein)
function genRows(rowKind, r, span, time) {
  const E = [];
  const add = (kind, type, x, y, o = {}) => E.push({ kind, type, x, y, o: { seed: r.int(1, 99999), ...o } });
  const fill = (y, step, fn) => { const d = depth(y); for (let x = span[0] * d - 300; x < span[1] * d + W + 300; x += step * (0.8 + r() * 0.5)) fn(x); };
  const night = time === "night";
  switch (rowKind) {
    case "city_modern":
      fill(462, 230, (x) => { const k = r.pick(["office", "apartment", "shop", "shop", "mall", "house", "apartment", "shop"]); add("building", k, x, 462, { night, scale: k === "office" || k === "apartment" ? r.range(0.3, 0.4) : r.range(0.55, 0.7) }); });
      fill(500, 520, (x) => add("plant", "neem", x, 498, { scale: 0.42 }));
      fill(612, 420, (x) => add("prop", "street_lamp", x, 612, { night }));
      fill(500, 1400, (x) => add("prop", "bus_stop_b", x, 500));
      break;
    case "city_old":
      fill(462, 200, (x) => { const k = r.pick(["haveli", "shop", "shop", "house", "haveli", "mosque", "temple", "shop"]); add("building", k, x, 462, { night, scale: k === "mosque" ? 0.45 : r.range(0.5, 0.62) }); });
      fill(498, 300, (x) => { if (r.chance(0.6)) add("building", "stall", x, 498, { night, scale: 0.75 }); });
      fill(612, 520, (x) => add("prop", "street_lamp", x, 612, { night }));
      break;
    case "city_pink":
      fill(462, 210, (x) => add("building", r.pick(["haveli", "haveli", "shop", "temple"]), x, 462, { night, scale: r.range(0.5, 0.6), color: r.pick(["#e9967a", "#f08a6a", "#e8a07a", "#f2b38a"]) }));
      fill(498, 340, (x) => { if (r.chance(0.5)) add("building", "stall", x, 498, { night, scale: 0.75 }); });
      fill(612, 520, (x) => add("prop", "street_lamp", x, 612, { night }));
      break;
    case "town":
      fill(462, 220, (x) => { const k = r.pick(["shop", "shop", "house", "school", "hospital", "temple", "shop", "house"]); add("building", k, x, 462, { night, scale: k === "school" || k === "hospital" ? 0.42 : r.range(0.55, 0.65) }); });
      fill(498, 430, (x) => add("plant", r.pick(["neem", "mango"]), x, 498, { scale: 0.42 }));
      fill(612, 560, (x) => add("prop", "street_lamp", x, 612, { night }));
      break;
    case "hill_town":
      fill(470, 170, (x) => add("building", "hill_house", x, 466 - r.range(0, 20), { night, scale: r.range(0.5, 0.65), lift: r.range(0, 110), color: r.pick(["#f2d7a6", "#cfe3e8", "#e7c1c9", "#f6efe2", "#d5e8c4"]), roof: r.pick(["#b5453a", "#3f6c8a", "#5a7a3a", "#8b2f2f"]) }));
      fill(500, 260, (x) => add("plant", "pine", x, 490 + r.range(0, 50), { scale: r.range(0.3, 0.42) }));
      fill(598, 260, (x) => add("prop", "railing", x, 598));
      fill(700, 420, (x) => add("plant", r.pick(["flowers", "grass", "grass"]), x, 714, { scale: 0.6 }));
      break;
    case "coastal":
      fill(468, 300, (x) => { if (r.chance(0.6)) add("building", "beach_house", x, 468, { night, scale: 0.6, color: r.pick(["#f6c1c1", "#bfe3f0", "#f8e3a0", "#c9f0c9"]) }); });
      fill(500, 260, (x) => add("plant", "palm", x, 480 + r.range(0, 60), { scale: r.range(0.4, 0.55) }));
      fill(620, 500, (x) => add("prop", "umbrella", x, 620, { color: r.pick(["#e2523b", "#2e86c1", "#f2c11b", "#3c9a5f"]) }));
      break;
    case "village":
      fill(466, 260, (x) => add("building", r.pick(["hut", "hut", "house", "hut"]), x, 466 + r.range(0, 14), { night, scale: r.range(0.6, 0.75) }));
      fill(500, 330, (x) => add("plant", r.pick(["neem", "mango", "banyan", "tree", "banana"]), x, 476 + r.range(0, 30), { scale: r.range(0.33, 0.45) }));
      fill(560, 600, (x) => add("prop", r.pick(["haystack", "charpai", "pot", "fence"]), x, 560 + r.range(0, 10)));
      fill(700, 380, (x) => add("plant", r.pick(["grass", "flowers", "grass"]), x, 714, { scale: 0.6 }));
      break;
    case "jungle":
      fill(472, 110, (x) => add("plant", r.pick(["jungle_tree", "jungle_tree", "banyan", "mango", "bamboo", "tree_big"]), x, 470 + r.range(0, 25), { scale: r.range(0.45, 0.65) }));
      fill(540, 240, (x) => add("plant", r.pick(["banana", "bamboo", "fern", "bush", "jungle_tree"]), x, 520 + r.range(0, 60), { scale: r.range(0.35, 0.5) }));
      fill(596, 130, (x) => add("plant", r.pick(["fern", "bush", "fern", "rock", "flowers"]), x, 590 + r.range(0, 8)));
      fill(712, 260, (x) => add("plant", r.pick(["fern", "grass", "fern"]), x, 718, { scale: r.range(0.45, 0.6) }));
      break;
    case "riverbank":
      fill(472, 200, (x) => add("plant", r.pick(["neem", "mango", "palm", "bush", "banyan"]), x, 470 + r.range(0, 25), { scale: r.range(0.32, 0.42) }));
      fill(472, 900, (x) => add("building", r.pick(["temple", "hut"]), x, 468, { night, scale: 0.7 }));
      fill(700, 420, (x) => add("plant", r.pick(["grass", "flowers"]), x, 714, { scale: 0.6 }));
      break;
    case "desert":
      fill(470, 380, (x) => add("plant", r.pick(["cactus", "rock", "cactus"]), x, 475 + r.range(0, 60)));
      fill(700, 520, (x) => add("plant", "rock", x, 716, { scale: 0.4 }));
      break;
    case "park":
      fill(480, 280, (x) => add("plant", r.pick(["neem", "mango", "tree", "pine"]), x, 478 + r.range(0, 30), { scale: r.range(0.35, 0.45) }));
      fill(585, 420, (x) => add("prop", r.pick(["bench", "bench", "fountain", "swing"]), x, 585));
      fill(600, 380, (x) => add("prop", "street_lamp", x, 598, { night }));
      fill(700, 300, (x) => add("plant", r.pick(["flowers", "grass", "flowers"]), x, 714, { scale: 0.6 }));
      break;
    case "station":
      fill(462, 900, (x) => add("building", "station", x, 465, { night, scale: 0.6 }));
      fill(590, 380, (x) => add("prop", r.pick(["bench", "street_lamp", "signboard"]), x, 588, { night }));
      break;
    case "farm":
      fill(470, 420, (x) => add("plant", r.pick(["neem", "mango", "tree"]), x, 470 + r.range(0, 20), { scale: 0.38 }));
      fill(470, 900, (x) => add("building", "hut", x, 468, { night, scale: 0.65 }));
      fill(560, 500, (x) => add("prop", r.pick(["haystack", "fence"]), x, 565));
      break;
    case "room": break;
  }
  return E;
}

// ---------------- scene banao
// viseme cue dhoondo — line ke andar ka waqt
const COART = 0.08;   // 80ms co-articulation (VisemeNet: viseme ek doosre me ghulta hai)

function visemeAt(cues, t) {
  // cues: [{t0, t1, shape, amp?}] — line ke andar (second)
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    if (t >= c.t0 && t < c.t1) {
      // shuru ke 80ms me pichhle viseme se ghulta hua aata hai
      const u = (t - c.t0) / Math.max(0.001, Math.min(COART, c.t1 - c.t0));
      return {
        shape: c.shape,
        prev: i > 0 ? cues[i - 1].shape : c.shape,
        blend: Math.max(0, Math.min(1, u)),
        amp: c.amp ?? 0.55,
      };
    }
  }
  return null;
}

export function buildScenePlus2(shot) {
  // SEED — JAGAH se, shot se nahi.
  // Pehle shot.id seed me tha -> har shot me poora kamra/gaon dobara banta tha
  // (Arjun: "kamre mein jo chijen dikh rahi hain vah dusre frame mein bhi honi chahiye")
  // Ek hi jagah = ek hi layout. Sirf camera/disha badalne se drishya badalta hai.
  const locKey = `${shot.world || ""}|${shot.place || shot.set || ""}`;
  const seed = (shot.seed ?? 0) + hashStr(locKey);
  const r = rng(seed);
  let wname = shot.world, wtime = shot.time;
  const legacyObjs = !shot.cast && Array.isArray(shot.objects);
  if (legacyObjs) {
    const pres = shot.objects.map((o) => (typeof o.preset === "string" ? o.preset : ""));
    if (pres.includes("station") || pres.includes("train")) wname = "station";
    const d = shot.desc || "";
    if (!wtime) wtime = /रात|अंधेर|दीया|अँधेर|चाँद|मशाल/.test(d) ? "night" : /शाम/.test(d) ? "evening" : /सुबह|धूप|दोपहर|दिन/.test(d) ? "day" : undefined;
    if (!wtime && (shot.world === "city" || shot.world === "station") && pres.includes("station")) wtime = "night";
  }
  const isNew = !!WORLDS2[shot.world];
  const res = isNew ? { name: shot.world, time: shot.time || "day" } : resolveWorld(wname, wtime);
  const world = res.name, time = res.time;
  const Wd = isNew ? { ...WORLDS2[world], ground: "__new", rows: null, interior: false } : WORLDS[world];
  const dur = shot.dur || 8;
  const night = time === "night";
  const legacy = !shot.cast && !!shot.objects;
  const ents = [];
  const castByName = new Map();

  // --- kirdaar (cast) ---
  const cast = [...(shot.cast || [])];
  const seatProps = [];
  for (const o of shot.objects || []) {
    if (o.kind === "character") cast.push(legacyCast(o));
  }
  cast.forEach((c, i) => {
    const look = makePerson(rng(hashStr(c.name || `c${i}`) + (c.seed || 0)), { age: "adult", ...c });
    // makePerson naye fields chhod deta hai — visemes (hoth) wapas jodo
    if (c.visemes) look.visemes = c.visemes;
    const y = c.y ?? (Wd.interior ? 660 : 650);
    let x = c.x ?? (300 + i * 300);
    // DISHA — kahani se: kisko/kaisee cheez ko dekh raha hai (screen position se nahi)
    let dir;
    if (c.dir !== undefined) dir = c.dir;
    else if (c.faceAt !== undefined) dir = (c.faceAt >= x) ? 1 : -1;   // us cheez ki taraf
    else if (c.flip) dir = -1;
    else dir = x < W / 2 ? 1 : -1;
    // PROFILE: faceAt side me ho (camera ki taraf nahi) to profile view me draw karo.
    // Warna dono kirdaar camera ki taraf dekhte hain — "ek doosre ki taraf" nahi lagta.
    const _faceSide = (c.faceAt !== undefined) && Math.abs((c.faceAt ?? x) - x) > 90;
    const action = c.action || "stand";
    let toX = c.toX;
    if ((action === "walk" || action === "run") && toX === undefined && legacy) toX = clamp(x + dir * 380, 90, W - 90);
    if (toX !== undefined) dir = toX >= x ? 1 : -1;
    const e = { kind: "person", look, x0: x, y, dir, action, toX, faceSide: _faceSide, at: c.at || 0,
      // ENTRY/EXIT — additive: na do to purana behaviour (hamesha dikhe)
      enterAt: c.enterAt, exitAt: c.exitAt, fadeIn: c.fadeIn ?? 0.4, fadeOut: c.fadeOut ?? 0.4, then: c.then || (legacy ? "stand" : "stand"),
      speed: c.speed ?? walkSpeed(look, action === "run"), scale: legacy ? 1 : (c.scale || 1), talkAt: c.talk || null, name: c.name, faceAfter: c.face,
      style: c.style, jumpHeight: c.jumpHeight };
    if (!legacy) {
      const acts = Array.isArray(c.actions) && c.actions.length ? c.actions : toActions(c);
      const pxm = PIX(y) * e.scale;
      e.tl2 = planTimeline2(acts, x, pxm, look, dir);
      // kursi/bench apne aap rakho jahan baithna hai
      for (const g of e.tl2) if (g.act === "sit_down" && g.seatM > 0.05 && c.autoSeat !== false) {
        const H = look.heightM * pxm; seatProps.push({ kind: "prop", type: (acts.find((q) => q.seat) || {}).seat === "bench" ? "bench" : "chair", x0: g.x0 - g.dir * H * 0.05, y: y - 0.5, o: { night, flip: g.dir < 0 } });
      }
    }
    ents.push(e); if (c.name) castByName.set(c.name, e);
  });

  // --- purane objects ---
  for (const o of shot.objects || []) {
    if (o.kind === "character") continue;
    const pre = typeof o.preset === "string" ? o.preset : o.preset && o.preset.type;
    if (o.kind === "animal" || ANIMAL_TYPES[pre] || FLYERS[pre] || isPlusAnimal(pre)) {
      if (FLYERS[pre] || pre === "bat" || pre === "bird" || pre === "crow") ents.push({ kind: "flyer", type: pre, x0: o.x, y: o.y < 450 ? o.y : 260, vx: o.walking ? 140 * (o.flip ? -1 : 1) : 0, circle: !o.walking ? 0 : 0, seed: r.int(1, 999), wrap: !!o.walking });
      else ents.push({ kind: "animal", type: pre, x0: o.x, y: Math.max(o.y, 600), dir: o.flip ? -1 : 1, action: o.walking ? "walk" : "stand", toX: o.walking ? clamp(o.x + (o.flip ? -1 : 1) * 350, 60, W - 60) : undefined, seed: r.int(1, 999) });
    } else if (o.kind === "building" || isBuilding(pre)) {
      ents.push({ kind: "building", type: pre, x0: o.x, y: Wd.interior ? 640 : 468, o: { night, scale: (o.scale || 1) * (pre === "station" || pre === "school" || pre === "hospital" || pre === "factory" ? 0.55 : 0.8), seed: r.int(1, 999) } });
    } else if (isVehicle(pre)) {
      ents.push({ kind: "vehicle", type: pre, x0: o.x, y: pre === "train" && Wd.ground === "platform" ? 548 : Math.max(o.y, 560), dir: o.flip ? -1 : 1, vx: 0, o: { night, seed: r.int(1, 999) } });
    } else if (isPlant(pre)) {
      ents.push({ kind: "plant", type: pre, x0: o.x, y: Wd.interior ? 660 : Math.min(o.y, 560), o: { scale: (o.scale || 1) * (pre.startsWith("tree") ? 0.8 : 1), seed: r.int(1, 999) } });
    } else if (PROPS.has(pre)) {
      // o ke apne fields (w/h/knock/open) bhi le jao — warna drop ho jaate hain
      ents.push({ kind: "prop", type: pre, x0: o.x, y: o.y + 15,
                  o: { night, indoor: Wd.interior, flip: o.flip,
                       w: o.w, h: o.h, knock: o.knock, open: o.open } });
    }
  }
  ents.push(...seatProps);
  for (const o of shot.extras || []) ents.push({ kind: o.kind, type: o.type, x0: o.x, y: o.y, dir: o.dir || 1, action: o.action || "stand", toX: o.toX, vx: o.vx || 0, o: { night, ...(o.o || {}) }, seed: r.int(1, 999) });

  // --- camera ---
  const cam = shot.camera || {};
  let follow = null;
  if (cam.follow !== undefined) follow = typeof cam.follow === "number" ? ents.filter((e) => e.kind === "person")[cam.follow] : castByName.get(cam.follow);
  const panV = cam.pan || 0;
  // camera ki range (taaki duniya utni banaayi jaye)
  let camMax = Math.abs(panV) * dur;
  if (follow) camMax = Math.max(camMax, follow.speed * PIX(follow.y) * dur / depth(follow.y) + 200);
  const span = [Math.min(0, -camMax) - 200, Math.max(0, camMax) + 200];

  // --- duniya ki sthir cheezein ---
  if (isNew && shot.scenery !== false) for (const s of rows2(world, span, time, rng(seed + 11))) {
    if (s.kind === "vehicle") { ents.push({ ...s, dir: 1, vx: s.o.vx || 0, wrap: true }); continue; }
    ents.push(s);
  }
  if (!isNew && !legacy && shot.scenery !== false && shot.dense !== false) for (const s of extraRows(world, span, time, rng(seed + 13))) ents.push(s);
  if (!isNew && shot.scenery !== false) for (const s of genRows(Wd.rows, rng(seed + 11), span, time)) {
    if (s.type === "bus_stop_b") { ents.push({ kind: "building", type: "bus_stop", x0: s.x, y: s.y, o: { night } }); continue; }
    ents.push({ kind: s.kind, type: s.type, x0: s.x, y: s.y, o: { ...s.o, night } });
  }

  // --- bheed ---
  const bands = isNew ? Wd.bands : { road: [[474, 500], [628, 712]], road_old: [[474, 500], [628, 712]], dirt: [[588, 672], [600, 712]], farm: [[588, 672]], forest: [[606, 664]],
    hill_path: [[606, 688]], beach: [[520, 712]], sand: [[520, 712]], river: [[620, 712]], park: [[604, 712]], platform: [[585, 712]], floor: [[600, 700]] }[Wd.ground] || [[600, 700]];
  const crowdBands = bands;
  // bheed asli density data se (Census + traffic surveys)
  const settle = shot.settlement || (Wd.label && /गाँव/.test(Wd.label) ? "village"
    : /शहर|मुंबई|दिल्ली/.test(Wd.label || "") ? "city" : "town");
  // weather string bhi ho sakta hai ("rain") ya object ({type:"rain"}) — dono chalein
  const wKind = typeof shot.weather === "string" ? shot.weather
    : (shot.weather && shot.weather.type) || "clear";
  const dens = densityFor(settle, time, wKind);
  // suraksha seema — 60 se zyada log frame ko dheema kar dete hain
  const CROWD_MAX = 60;
  const rawCrowd = shot.crowd;
  const wantCrowd = (typeof rawCrowd === "number" && Number.isFinite(rawCrowd))
    ? rawCrowd
    : (legacy ? 0 : (Wd.crowd ?? dens.crowd));
  const crowdN = Math.max(0, Math.min(CROWD_MAX, Math.round(wantCrowd)));
  for (let i = 0; i < crowdN; i++) {
    const [y0, y1] = r.pick(bands);
    const y = r.range(y0, y1);
    const look = makePerson(rng(seed * 7 + i * 131));
    const mode = r() < 0.72 ? "walk" : r() < 0.6 ? "talk" : "stand";
    const dir = r.chance(0.5) ? 1 : -1;
    ents.push({ kind: "person", look, x0: r.range(-200, W + 200), y, dir, action: mode, wrap: mode === "walk", speed: walkSpeed(look) * r.range(0.85, 1.1), scale: 1, crowd: true });
  }
  // --- traffic ---
  const trafficN = shot.traffic ?? (legacy ? 0 : Wd.traffic || 0);
  const lanes = isNew ? (Wd.road ? [[545, -1], [590, 1]] : null) : { road: [[545, -1], [590, 1]], road_old: [[545, -1], [590, 1]], dirt: [[640, 1]], farm: [[640, 1]], hill_path: [[650, -1]] }[Wd.ground];
  if (lanes) for (let i = 0; i < trafficN; i++) {
    const [y, dir] = lanes[i % lanes.length];
    const pool = Wd.ground === "road" || Wd.road ? ["car", "car", "auto", "bus", "taxi", "scooter", "truck", "car"] : Wd.ground === "road_old" ? ["auto", "auto", "scooter", "cycle", "car", "bike", "bus"] : Wd.ground === "hill_path" ? ["car"] : ["bullock_cart", "cycle", "tractor"];
    const type = r.pick(pool);
    const ms = { car: 7, taxi: 7, auto: 5, bus: 5, truck: 4.5, scooter: 6, bike: 7, cycle: 3.5, bullock_cart: 1.3, tractor: 2.5 }[type] || 5;
    ents.push({ kind: "vehicle", type, x0: r.range(-300, W + 300), y: y + r.range(-4, 4), dir, vx: dir * ms * r.range(0.8, 1.15), wrap: true, o: { night, seed: r.int(1, 999) } });
  }
  // --- jaanwar ---
  const EXTRA = { jungle: ["peacock", "squirrel"], river: ["crocodile"], village: ["peacock"], park: ["squirrel"] };
  const animalList = shot.animals ?? (legacy ? [] : [...(Wd.animals || []), ...(EXTRA[world] || [])]);
  animalList.forEach((a, i) => {
    const spec = typeof a === "string" ? { type: a } : a;
    const [y0, y1] = bands[bands.length - 1];
    const y = spec.y ?? r.range(Math.max(560, y0 - 20), y1);
    const still = ["stand", "graze", "sit", "lie", "sleep", "roar", "bark", "display"];
    const walking = spec.action ? !still.includes(spec.action) : r.chance(0.55);
    const dir = spec.dir ?? (r.chance(0.5) ? 1 : -1);
    ents.push({ kind: "animal", type: spec.type, x0: spec.x ?? r.range(80, W - 80), y, dir, action: spec.action || (walking ? "walk" : r.pick(["stand", "stand", "graze"])), wrap: walking && spec.toX === undefined && spec.x === undefined, toX: spec.toX, speed: spec.speed, seed: r.int(1, 999) });
  });
  // --- panchhi ---
  const birdN = typeof shot.birds === "number" ? shot.birds : (legacy || isNew ? 0 : Wd.interior ? 0 : Wd.birds || 0);
  const birdPool = world === "jungle" ? ["parrot", "bird", "parrot", "eagle"] : world === "goa" ? ["bird", "pigeon"] : night ? ["bat"] : ["crow", "pigeon", "sparrow", "bird"];
  for (let i = 0; i < birdN; i++) {
    const dir = r.chance(0.5) ? 1 : -1;
    ents.push({ kind: "flyer", type: r.pick(birdPool), x0: r.range(0, W), y: r.range(90, 330), vx: dir * r.range(90, 170), wrap: true, seed: r.int(1, 999) });
  }

  const backdrop = isNew ? { sky: skyOf(time), time, interior: world === "gufa_andar", far: [],
    clouds: Array.from({ length: 6 }, () => ({ x: r.range(-200, 2400), y: r.range(50, 220), s: r.range(0.6, 1.3), v: r.range(4, 12) })),
    stars: Array.from({ length: 90 }, () => ({ x: r.range(0, W), y: r.range(0, 380), s: r.range(0.6, 1.9), p: r.range(0, 6) })) } : makeBackdrop(world, time, seed);
  // --- PLUS2 panchhi: taar par, zameen par, jhund, cheel, bagule, batakh, tote, chamgaadad
  if (!legacy && shot.birds2 !== false) addBirds2(ents, isNew ? Wd.birds : (BASE_BIRDS2[world] || {}), shot.birds2, r, world, night, bands);
  for (const [i, fx] of (shot.effects || []).entries()) ents.push({ kind: "effect", fx: { seed: i * 17 + 3, ...fx }, x0: fx.x ?? 640, y: fx.y ?? 650 });
  const weather = makeWeather(shot.weather, seed % 997 + 1);
  return { shot, world, time, night, dur, ents, follow, panV, cam, backdrop, seed, Wd, fog: shot.fog ?? (legacy && night ? 0.25 : 0), legacy, weather, effects: (shot.effects || []), isNew };
}

// ---------------- samay t par har cheez kahan
function personState(e, t) {
  if (e.tl2) { const H = e.look.heightM * PIX(e.y) * e.scale; const st = stateAt2(e.tl2, t, e.look, H); return { x: st.x, mode: "tl2", st, dir: st.dir, phase: 0 }; }
  if (e.timeline) {
    const S = segmentAt(e.timeline, t);
    const g = S.seg, u = Math.min(S.u, g.dur);
    if (g.act === "walk" || g.act === "run") {
      if (S.u >= g.dur) return { x: g.x1, mode: "stand", phase: 0, dir: g.dir };
      const dist = g.sp * u;
      const cyc = cycleLength(e.look, g.act === "run") * PIX(e.y) * e.scale;
      return { x: g.x0 + g.dir * dist, mode: g.act, phase: dist / cyc, dir: g.dir };
    }
    const posed = isPosed(g.act);
    const out = { x: g.x0, mode: posed ? "posed" : g.act, act: g.act, u: S.u, dir: g.dir, phase: 0, style: g.style, expression: g.expression };
    if (posed && S.prev && isPosed(S.prev.act) && S.u < 0.3) out.blendFrom = { act: S.prev.act, u: S.prev.dur };
    return out;
  }
  if (isPosed(e.action)) return { x: e.x0, mode: "posed", act: e.action, u: t - (e.at || 0), dir: e.dir, phase: 0, style: e.style };
  const ppm = PIX(e.y) * e.scale;
  const moving = e.action === "walk" || e.action === "run";
  if (!moving) return { x: e.x0, mode: e.action === "talk" ? "talk" : e.action === "sit" ? "sit" : "stand", phase: 0, dir: e.dir };
  const v = e.speed * ppm;
  const tt = Math.max(0, t - (e.at || 0));
  let dist = v * tt, x = e.x0 + e.dir * dist;
  let mode = e.action;
  if (e.toX !== undefined) {
    const total = Math.abs(e.toX - e.x0);
    if (dist >= total) { x = e.toX; dist = total; mode = e.then === "talk" ? "talk" : e.then === "walk" ? "walk" : "stand"; }
  }
  if (t < (e.at || 0)) mode = "stand";
  const cyc = cycleLength(e.look, e.action === "run") * ppm;
  return { x, mode, phase: dist / cyc, dir: mode === "stand" || mode === "talk" ? (e.faceAfter ?? e.dir) : e.dir, raw: true };
}

export function cameraXPlus2(S, t) {
  if (S.follow) {
    const st = S.follow.kind === "person" ? personState(S.follow, t) : { x: S.follow.x0 };
    const lead = (S.cam.lead ?? 120) * (st.dir ?? S.follow.dir);
    return (st.x - W / 2 + lead) / depth(S.follow.y);
  }
  return (S.cam.x || 0) + S.panV * t;
}

function wrapScreen(sx) {
  const span = W + WRAP_PAD * 2;
  return ((((sx + WRAP_PAD) % span) + span) % span) - WRAP_PAD;
}

// ---------------- ek frame banao
// AMBIENT OCCLUSION (2D) — research se: jahan do rang milte hain (body ke jod),
// wahan thoda gehra karo. Isse flat parts me gehrai aati hai.
// Source: 2D ambient shadows (triangularpixels), yoyopixel passAO
export function aoPass(ctx, w, h, strength = 0.18) {
  // 2x2 block par chalta hai — 4x sasta. Har pixel par karna render timeout kar deta tha.
  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const d = img.data;
  const snap = new Uint8ClampedArray(d);
  const TH = 42, STEP = 2;
  for (let y = 2; y < h - 2; y += STEP) {
    for (let x = 2; x < w - 2; x += STEP) {
      const i = (y * w + x) << 2;
      const r = snap[i], g = snap[i + 1], b = snap[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum < 46) continue;                 // outline chhodo
      let diff = 0;
      for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) {
        const ni = ((y + dy) * w + (x + dx)) << 2;
        if (Math.abs(snap[ni] - r) + Math.abs(snap[ni + 1] - g) + Math.abs(snap[ni + 2] - b) > TH) diff++;
      }
      if (diff >= 2) {
        const k = 1 - strength * (diff / 4);
        // 2x2 block par lagao
        for (let oy = 0; oy < STEP; oy++) for (let ox = 0; ox < STEP; ox++) {
          const j = ((y + oy) * w + (x + ox)) << 2;
          d[j] *= k; d[j + 1] *= k; d[j + 2] *= k;
        }
      }
    }
  }

  // TONE LIFT — naap: 98% pixels 0-95 me the, p95 sirf 86. Sab range ke neeche daba hua.
  // Gamma lift: midtone uthta hai, kaala kaala rehta hai.
  const _lift = (typeof window !== "undefined" && window.__toneLift !== undefined) ? window.__toneLift : 0.80;
  if (_lift !== 1) {
    const lut = new Uint8ClampedArray(256);
    for (let k = 0; k < 256; k++) lut[k] = Math.round(255 * Math.pow(k / 255, _lift));
    for (let k = 0; k < d.length; k += 4) { d[k] = lut[d[k]]; d[k+1] = lut[d[k+1]]; d[k+2] = lut[d[k+2]]; }
  }
  ctx.putImageData(img, 0, 0);
}

export function drawSceneFramePlus2(ctx, S, t) {
  const camX = cameraXPlus2(S, t);
  const lights = [], glows = [], poleTops = [], perchBirds = [];
  ctx.save();
  const [shx, shy] = shakeFor(S.effects, t);
  if (shx || shy) ctx.translate(shx, shy);
  // zoom — bolte waqt chehra paas (NIYAM 3: hoth dikhne chahiye)
  const zc = S.shot && S.shot.zoom;
  const zf = typeof zc === "number" ? zc : (zc && zc.z) || 1;   // object {x,y,z} ya seedha number
  if (zf > 1) {
    const fx = (zc && zc.x) ?? W / 2, fy = (zc && zc.y) ?? HGT * 0.55;
    ctx.translate(fx, fy); ctx.scale(zf, zf); ctx.translate(-fx, -fy);
  }
  const wind = windAt(S.weather, t);
  drawSky(ctx, S.backdrop, camX, t);
  if (S.isNew) drawBack2(ctx, S.world, S.time, camX, t, S.seed); else drawFar(ctx, S.backdrop, camX, t);
  // ghar ke andar barish/badl nahi hoti — sirf khidki ke bahar (NIYAM 5)
  const indoor = !!(S.Wd && S.Wd.interior);
  if (!indoor) drawWeatherSky(ctx, S.weather, t, S.night);
  if (S.isNew) { drawGround2(ctx, S.world, S.time, camX, t, S.seed); drawMid2(ctx, S.world, S.time, camX, t, S.seed); } else drawGround(ctx, S.world, S.time, camX, t, S.seed);
  if (!indoor) drawWeatherGround(ctx, S.weather, t, camX);
  if (S.backdrop.interior && !S.isNew) drawRoomWall(ctx, S.time, t);

  const items = [];
  for (const e of S.ents) {
    let _alpha = 1;          // ENTRY/EXIT fade — 1 = poora dikhe
    const d = depth(e.y);
    const ppm = PIX(e.y);
    let sx, draw;
    if (e.kind === "person") {
      // ENTRY/EXIT window — bahar ho to draw hi nahi
      if (e.enterAt !== undefined && t < e.enterAt) continue;
      if (e.exitAt !== undefined && t > e.exitAt) continue;
      if (e.enterAt !== undefined && e.fadeIn > 0 && t < e.enterAt + e.fadeIn)
        _alpha = (t - e.enterAt) / e.fadeIn;
      if (e.exitAt !== undefined && e.fadeOut > 0 && t > e.exitAt - e.fadeOut)
        _alpha = Math.min(_alpha, (e.exitAt - t) / e.fadeOut);
      _alpha = Math.max(0, Math.min(1, _alpha));
      const st = personState(e, t);
      sx = st.x - camX * d;
      if (e.wrap) sx = wrapScreen(sx);
      const H = e.look.heightM * ppm * e.scale;
      if (sx < -200 || sx > W + 200) continue;
      const rainy = S.weather && S.weather.rain > 0.2 && e.crowd && (e.look.blink * 10 | 0) % 2 === 0;
      if (st.mode === "tl2") {
        const s2 = st.st, look = s2.expression ? { ...e.look, expression: s2.expression } : e.look;
        draw = () => {
          ctx.save();
          if (s2.view === "side") drawRig(ctx, look, sx, e.y, H, s2.pose, { dir: s2.dir, t: t + (e.look.blink || 0) * 0.1, talk: s2.talk, eyes: s2.eyes, scaleX: s2.scaleX, phase: s2.phase, mode: s2.mode });
          else {
            if (s2.scaleX !== undefined) { ctx.translate(sx, 0); ctx.scale(Math.max(0.05, s2.scaleX), 1); ctx.translate(-sx, 0); }
            if (s2.front && isPosed(s2.front)) { const o = { dir: s2.dir, style: s2.style, heightM: look.heightM }; drawPosed(ctx, look, sx, e.y, H, poseOf(s2.front, s2.fu, o), t, o); }
            else drawPerson(ctx, look, sx, e.y, H, { mode: s2.front === "talk" ? "talk" : "stand", dir: 1, t });
          }
          ctx.restore();
        };
      } else if (e.crowd && st.mode === "walk") {
        draw = () => { drawRig(ctx, e.look, sx, e.y, H, walkRig(e.look, H, st.phase, 1, false), { dir: st.dir, t: t + (e.look.blink || 0) * 0.1, phase: st.phase, mode: st.act || "walk" }); if (rainy) umbrella(ctx, sx, e.y, H, st.dir, e.look.top, t, wind); };
      } else if (st.mode === "posed") {
        const look = st.expression ? { ...e.look, expression: st.expression } : e.look;
        const o = { dir: st.dir, style: st.style, heightM: e.look.heightM, jumpHeight: e.jumpHeight };
        let pose = poseOf(st.act, st.u, o);
        if (st.blendFrom) pose = blendPose(poseOf(st.blendFrom.act, st.blendFrom.u, o), pose, st.u / 0.3);
        draw = () => drawPosed(ctx, look, sx, e.y, H, pose, t, o);
      } else draw = () => {
        // NIYAM 3: viseme — jo bol raha hai sirf usi ka munh, aur uske akshar ki shape
        const vs = e.look.visemes ? visemeAt(e.look.visemes, t) : null;
        drawPerson(ctx, e.look, sx, e.y, H, {
          mode: vs ? "talk" : st.mode, dir: st.dir, phase: st.phase,
          t: t + (e.look.blink || 0) * 0.1,
          rim: e.look.rim ?? (S.night ? 1 : 0),
          rimColor: S.night ? "rgba(255,190,110,0.5)" : "rgba(255,240,200,0.35)",
          viseme: vs ? vs.shape : null,
          visemePrev: vs ? vs.prev : null,
          visemeBlend: vs ? vs.blend : 1,
          amp: vs ? vs.amp : 0.55,
        });
        if (rainy) umbrella(ctx, sx, e.y, H, st.dir, e.look.top, t, wind);
      };
    } else if (e.kind === "animal") {
      const T = ANIMAL_TYPES[e.type];
      const moving = e.action === "walk" || e.action === "run" || e.action === "trot";
      const SP = SPECIES2[e.type] || SPECIES[e.type];
      const runK = e.action === "run" ? 2 : e.action === "trot" ? 1 : 0;
      const sp = (e.speed ?? (SP ? SP.spd[runK] * (runK ? 1 : 0.8) : (T ? T.spd : 1) * 0.6)) * ppm * ASCALE;
      let dist = moving ? sp * t : 0, x = e.x0 + e.dir * dist, mode = moving ? "walk" : "stand";
      if (e.toX !== undefined && moving) { const tot = Math.abs(e.toX - e.x0); if (dist >= tot) { x = e.toX; dist = tot; mode = "stand"; } }
      sx = x - camX * d; if (e.wrap) sx = wrapScreen(sx);
      if (sx < -400 || sx > W + 400) continue;
      const cyc = (T ? T.len * 1.1 : 1) * ppm;
      const pm = e.action && !["walk", "run", "trot", "stand"].includes(e.action) ? e.action : (mode === "walk" ? (e.action === "run" ? "run" : e.action === "trot" ? "trot" : "walk") : "stand");
      const fn = isAnimal2(e.type) ? drawAnimal2 : drawAnimalPlus;
      draw = () => fn(ctx, { type: e.type, seed: e.seed }, sx, e.y, ppm * ASCALE, { dir: e.dir, phase: dist / cyc, dist: dist / ASCALE, mode: pm, t: t + e.seed, wind });
    } else if (e.kind === "flyer") {
      let x = e.x0 + (e.vx || 0) * t;
      let y = e.y + Math.sin(t * 1.5 + e.seed) * 12;
      if (!e.vx) { x = e.x0 + Math.cos(t * 1.3 + e.seed) * 140; y = e.y + Math.sin(t * 2.6 + e.seed) * 40; }
      sx = x - camX * 0.3; if (e.wrap) sx = wrapScreen(sx);
      const dir = e.vx ? Math.sign(e.vx) : -Math.sin(t * 1.3 + e.seed) >= 0 ? 1 : -1;
      items.push({ z: 10000 + y, draw: () => drawAnimal(ctx, { type: e.type, seed: e.seed }, sx, y, 150, { dir, t }) });
      continue;
    } else if (e.kind === "vehicle") {
      const vpx = (e.vx || 0) * ppm;
      let x = e.x0 + vpx * t;
      sx = x - camX * d; if (e.wrap) sx = wrapScreen(sx);
      if (sx < -900 || sx > W + 900) continue;
      const spin = (vpx * t) / (ppm * VSCALE * 0.35);
      draw = () => drawVehicle(ctx, e.type, sx, e.y, ppm * VSCALE, { ...e.o, dir: e.dir, spin }, lights);
    } else if (e.kind === "building") {
      sx = e.x0 - camX * d;
      // plus2 ka building (lodge, ruined_house...) purane renderer ko pata nahi — wahan bhejo
      const isP2 = isBuilding2(e.type) && !BUILDING_TYPES[e.type];
      const bt = (isP2 ? BUILD2[e.type] : BUILDING_TYPES[e.type]) || {};
      const bw = (bt.w || 8) * ppm * ((e.o && e.o.scale) || 1);
      if (sx < -bw - 50 || sx > W + bw + 50) continue;
      const lift = (e.o && e.o.lift) || 0;
      draw = isP2
        ? () => drawBuilding2(ctx, e.type, sx, e.y - lift, ppm, e.o, lights)
        : () => drawBuilding(ctx, e.type, sx, e.y - lift, ppm, e.o, lights);
    } else if (e.kind === "plant") {
      sx = e.x0 - camX * d;
      if (sx < -500 || sx > W + 500) continue;
      const lean = S.weather ? windLean(Math.abs(wind), t, (e.o && e.o.seed) || 3, e.type === "palm" || e.type === "bamboo" ? 0.7 : e.type === "grass" || e.type === "fern" ? 0.5 : 1.4) * Math.sign(wind || 1) : 0;
      draw = () => { if (lean) { ctx.save(); ctx.translate(sx, e.y); ctx.transform(1, 0, -lean, 1, 0, 0); ctx.translate(-sx, -e.y); } drawPlant(ctx, e.type, sx, e.y, ppm, t, (e.o && e.o.seed) || 3, e.o || {}); if (lean) ctx.restore(); };
    } else if (e.kind === "prop") {
      sx = e.x0 - camX * d;
      if (sx < -300 || sx > W + 300) continue;
      draw = () => drawProp(ctx, e.type, sx, e.y, ppm, e.o || {}, lights, t);
    } else if (e.kind === "building2") {
      sx = e.x0 - camX * d; const bw = ((BUILD2[e.type] || {}).w || 8) * ppm * ((e.o && e.o.scale) || 1);
      if (sx < -bw - 50 || sx > W + bw + 50) continue;
      draw = () => drawBuilding2(ctx, e.type, sx, e.y, ppm, e.o, lights);
    } else if (e.kind === "plant2") {
      sx = e.x0 - camX * d; if (sx < -500 || sx > W + 500) continue;
      const lean2 = S.weather ? windLean(Math.abs(wind), t, (e.o && e.o.seed) || 3, 1.3) * Math.sign(wind || 1) : 0;
      draw = () => drawPlant2(ctx, e.type, sx, e.y, ppm, t, (e.o && e.o.seed) || 3, { ...e.o, lean: lean2 });
    } else if (e.kind === "pole") {
      sx = e.x0 - camX * d; const pp = ppm * 0.45, ph = 9 * pp;
      poleTops.push({ x: sx, tops: [[sx - 0.75 * pp, e.y - ph * 0.955], [sx, e.y - ph * 0.955], [sx + 0.75 * pp, e.y - ph * 0.955]] });
      if (sx < -300 || sx > W + 300) continue;
      draw = () => drawPole(ctx, sx, e.y, pp);
    } else if (e.kind === "flags") {
      sx = e.x0 - camX * d; if (sx < -400 || sx > W + 400) continue;
      draw = () => prayerFlags(ctx, sx, e.y, ppm, t);
    } else if (e.kind === "stalag") {
      sx = e.x0 - camX * d; if (sx < -200 || sx > W + 200) continue;
      draw = () => drawStalagmite(ctx, sx, e.y, ppm, (e.o && e.o.seed) || 1, (e.o && e.o.s) || 1);
    } else if (e.kind === "crystal") {
      sx = e.x0 - camX * d; if (sx < -200 || sx > W + 200) continue;
      draw = () => { drawCrystal(ctx, sx, e.y, ppm, t, (e.o && e.o.seed) || 1); };
      lights.push({ x: sx, y: e.y - ppm * 0.3, r: ppm * 0.8 });
    } else if (e.kind === "gbird") {      // zameen par chugte/chalte
      const B = BIRDS2[e.type]; const sp = e.vx * ppm;
      let x = e.x0 + sp * Math.max(0, Math.sin(t * 0.4 + e.seed)) * 2 + sp * t * 0.3;
      sx = wrapScreen(x - camX * d);
      const pose = Math.sin(t * 0.9 + e.seed) > 0.2 ? "peck" : "walk";
      draw = () => drawBird2(ctx, e.type, sx, e.y, ppm, { pose, t, seed: e.seed, dir: e.dir });
    } else if (e.kind === "wbird") {      // paani me: bagula khada, batakh tairti
      sx = e.x0 + (e.vx || 0) * ppm * t - camX * d; if (e.vx) sx = wrapScreen(sx);
      if (sx < -200 || sx > W + 200) continue;
      const pose = e.swim ? "swim" : (Math.sin(t * 0.7 + e.seed) > 0.4 ? "peck" : "stand");
      draw = () => drawBird2(ctx, e.type, sx, e.y, ppm, { pose, t, seed: e.seed, dir: e.dir });
    } else if (e.kind === "flock") {
      const fx = wrapScreen(e.x0 + e.vx * t - camX * 0.15);
      items.push({ z: 20000, draw: () => drawFlockV(ctx, e.type, fx, e.y + Math.sin(t * 0.5) * 6, e.n, e.ppm, t, Math.sign(e.vx) || 1, e.seed, S.night ? "#1c1e26" : "#3c3f48") });
      continue;
    } else if (e.kind === "kite") {
      const k = kitePos(t, e.x0 - camX * 0.1, e.y, e.R, e.seed);
      items.push({ z: 20001, draw: () => drawBird2(ctx, "kite", k.x, k.y, e.ppm, { pose: "fly", t, seed: e.seed, dir: k.dir, glide: !k.flap, flap: k.flap ? (t * 2.5) % 1 : 0.25 }) });
      continue;
    } else if (e.kind === "fbird") {      // udte tote/kingfisher: bounding flight
      const fx = wrapScreen(e.x0 + e.vx * t - camX * 0.3), fy = e.y + Math.sin(t * 3 + e.seed) * 10;
      items.push({ z: 20002, draw: () => drawBird2(ctx, e.type, fx, fy, e.ppm, { pose: "fly", t, seed: e.seed, dir: Math.sign(e.vx) }) });
      continue;
    } else if (e.kind === "perch") { perchBirds.push(e); continue;
    } else if (e.kind === "effect") {
      sx = e.x0 - camX * d;
      if (sx < -600 || sx > W + 600) continue;
      const dark = S.time !== "day" || (S.weather && S.weather.cloud > 0.45);
      if (dark) glows.push(() => drawEffect(ctx, e.fx, sx, e.y, ppm, t, wind, null, "glow"));
      draw = () => drawEffect(ctx, e.fx, sx, e.y, ppm, t, wind, lights, dark ? "base" : "all");
    } else continue;
    const pri = e.kind === "building" || e.kind === "building2" ? 0 : e.kind === "plant2" ? 1 : e.kind === "pole" ? 0.5 : e.kind === "plant" ? 1 : e.kind === "prop" ? 2 : 3;
    // alpha < 1 ho to fade ke saath draw
    if (_alpha < 0.999) {
      const _d0 = draw;
      items.push({ z: e.y * 10 + pri, draw: () => { ctx.save(); ctx.globalAlpha = _alpha; _d0(); ctx.restore(); } });
    } else items.push({ z: e.y * 10 + pri, draw });
  }
  // bijli ke taar + un par baithe panchhi
  poleTops.sort((a, b) => a.x - b.x);
  const wirePairs = [];
  for (let i = 0; i + 1 < poleTops.length; i++) if (poleTops[i + 1].x - poleTops[i].x < 760) wirePairs.push([poleTops[i], poleTops[i + 1]]);
  if (wirePairs.length) {
    items.push({ z: 5000 * 1 + 2.95, draw: () => { for (const [a, b] of wirePairs) drawWires(ctx, a.tops, b.tops, 18); } });
    for (const pb of perchBirds) {
      const [a, b] = wirePairs[pb.idx % wirePairs.length], w = pb.wire % 3, f = pb.f;
      const p = a.tops[w], q = b.tops[w];
      const x = p[0] + (q[0] - p[0]) * f, y = p[1] + (q[1] - p[1]) * f + 18 * 2 * f * (1 - f) * 2;
      const ps = perchState(t, pb.seed);
      items.push({ z: 5000 + 2.97, draw: () => drawBird2(ctx, pb.type, x + ps.off[0], y + ps.off[1], pb.ppm, { pose: ps.mode, t, seed: pb.seed, dir: ps.mode === "fly" ? ps.dir : pb.dir }) });
    }
  }
  items.sort((a, b) => a.z - b.z);
  for (const it of items) it.draw();

  if (S.Wd.canopy) drawCanopy(ctx, camX, t, S.time, S.seed);
  if (S.isNew) { if (S.Wd.vines) drawVinesFront(ctx, camX, t, S.night, S.seed); drawFront2(ctx, S.world, S.time, camX, t, S.seed); }
  if (!indoor) drawWeatherFront(ctx, S.weather, t, camX);

  // FOREGROUND — research: "flat images arise when cues are absent: a subject
  // against a plain wall, lit frontally, WITH NO FOREGROUND"
  // Ghar ke andar: deewar ka kinara / khidki ka parda neeche.
  // Bahar: deewaza / ped ka patta / barish ki boondein lens par.
  if (!indoor && S.night) {
    ctx.fillStyle = "rgba(6,8,16,0.55)";
    ctx.beginPath();                       // baayein kinare par andhera dhaancha
    ctx.moveTo(0, 0); ctx.lineTo(W * 0.10, 0);
    ctx.lineTo(W * 0.04, HGT); ctx.lineTo(0, HGT); ctx.closePath(); ctx.fill();
  }
  if (indoor) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();                       // neeche ka kinara
    ctx.moveTo(0, HGT); ctx.lineTo(0, HGT - 26); ctx.lineTo(W, HGT - 14);
    ctx.lineTo(W, HGT); ctx.closePath(); ctx.fill();
  }


  // ON-SCREEN TEXT — do reference videos se seekha:
  //  CBA CLI lecture: keyword ka rang alag, glow
  //  Beyond Quantum: LABEL BAR — rangeen patti, thoda tirchha, bada uppercase
  const cap = S.shot && S.shot.caption;
  if (cap) {
    const raw = typeof cap === "string" ? { text: cap } : cap;
    const label = String(raw.text || "");
    const style = raw.style || "label";          // "label" = patti, "plain" = sirf text
    const tone = raw.tone || "green";            // green = nateeja, red = concept/warning
    const BG = { green: "#1f9d55", red: "#e23b2e", white: "#f2f6f4", amber: "#d9a441" };

    ctx.save();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";

    const maxW = W * 0.80;
    let fs = HGT * 0.055;
    ctx.font = `bold ${fs}px ${HF}`;
    while (ctx.measureText(label).width > maxW && fs > 10) {
      fs -= 1; ctx.font = `bold ${fs}px ${HF}`;
    }
    const tw = ctx.measureText(label).width;
    const padX = fs * 0.55, padY = fs * 0.34;
    const bw = tw + padX * 2, bh = fs + padY * 2;
    const cx2 = W / 2, cy2 = HGT * 0.135;

    if (style === "label") {
      // PATTI — thoda tirchha (reference me har patti tirchhi hai)
      const tilt = (raw.tilt !== undefined ? raw.tilt : -0.018);
      ctx.save();
      ctx.translate(cx2, cy2); ctx.rotate(tilt);
      ctx.fillStyle = BG[tone] || BG.green;
      ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      // text — patti par kaala ya safed, rang ke hisaab se
      ctx.fillStyle = tone === "white" ? "#101010" : "#ffffff";
      ctx.font = `bold ${fs}px ${HF}`;
      ctx.fillText(label, 0, fs * 0.04);
      ctx.restore();
    } else {
      // plain — sirf text, glow ke saath (CBA lecture jaisa)
      const hi = raw.hi ? String(raw.hi) : null;
      const accent = raw.color || "#7dffb0";
      const words = label.split(/\s+/).filter(Boolean);
      const SP = () => ctx.measureText(" ").width;
      let total = 0;
      for (const wd of words) { ctx.font = `bold ${fs}px ${HF}`; total += ctx.measureText(wd).width + SP(); }
      total -= SP();
      let x = W / 2 - total / 2;
      for (const wd of words) {
        const isHi = hi && wd.replace(/[^\w\u0900-\u097F]/g, "") === hi.replace(/[^\w\u0900-\u097F]/g, "");
        ctx.font = `bold ${fs}px ${HF}`;
        const ww = ctx.measureText(wd).width + SP();
        ctx.shadowColor = isHi ? accent : "rgba(255,255,255,0.55)";
        ctx.shadowBlur = fs * (isHi ? 0.75 : 0.40);
        ctx.fillStyle = isHi ? accent : "#f2f6f4";
        ctx.textAlign = "left";
        ctx.fillText(wd, x, cy2);
        x += ww;
      }
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  // GRAIN — research (Zuhuri): "Fills are uniform... Nothing physical looks like that.
  // Paper has fibre." Grain 1-5%, midtone, fine. Tile pattern — poore frame par.
  if (S.grain !== false) {
    const gi = Math.floor(t * 24) % 3;
    const key = "__grain" + gi;
    if (!ctx[key]) {
      const c = document.createElement("canvas");
      c.width = c.height = 96;
      const g2 = c.getContext("2d");
      const id = g2.createImageData(96, 96);
      let seed = gi * 977 + 13;
      for (let i = 0; i < id.data.length; i += 4) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const v = 96 + ((seed >> 16) & 0x7f);      // 96-223 — midtone
        id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
        id.data[i + 3] = 255;
      }
      g2.putImageData(id, 0, 0);
      ctx[key] = ctx.createPattern(c, "repeat");
    }
    ctx.save();
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = 0.045;
    ctx.fillStyle = ctx[key];
    ctx.fillRect(0, 0, W, HGT);
    ctx.restore();
  }

  // ---- CINEMATIC GRADE (reference images se) ----
  // 1. VIGNETTE — kinare gehra (har reference me hai)
  {
    const g = ctx.createRadialGradient(W / 2, HGT * 0.52, HGT * 0.30,
                                       W / 2, HGT * 0.52, HGT * 0.95);
    g.addColorStop(0, "rgba(0,0,0,0)");
    // bahar ke wide shot me halka — warna raat me sab kaala ho jaata hai
    const edge = indoor ? 0.50 : 0.26;   // bahar raat me halka — warna sab kaala
    g.addColorStop(0.65, "rgba(0,0,0,0.14)");
    g.addColorStop(1, `rgba(0,0,0,${edge})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, HGT);
  }
  // 1b. SHADOW LIFT — raat me kaale hisse bilkul band na hon (grading ka basic)
  // Reference images me andhera hai par detail dikhti hai. Mere render me sab murky tha.
  if (S.night) {
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = indoor ? "rgba(26,22,34,1)" : "rgba(18,24,40,1)";
    ctx.globalAlpha = 0.10;
    ctx.fillRect(0, 0, W, HGT);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  // 2. WARM vs COLD — raat me neela, roshni me garam (reference ka core)
  if (S.night) {
    ctx.globalCompositeOperation = "soft-light";
    const c = ctx.createLinearGradient(0, 0, W, HGT);
    c.addColorStop(0, "rgba(30,60,120,0.30)");     // thanda
    c.addColorStop(0.55, "rgba(20,30,60,0.10)");
    c.addColorStop(1, "rgba(255,170,90,0.22)");    // garam (lamp/darwaza)
    ctx.fillStyle = c; ctx.fillRect(0, 0, W, HGT);
    ctx.globalCompositeOperation = "source-over";
  }
  // 3. FOG LAYER — door ke plane alag dikhein (depth)
  if (S.night && !indoor) {
    const HORIZ = 455; const f = ctx.createLinearGradient(0, HORIZ - 60, 0, HORIZ + 120);
    f.addColorStop(0, "rgba(120,140,180,0.00)");
    f.addColorStop(0.5, "rgba(120,140,180,0.07)");
    f.addColorStop(1, "rgba(120,140,180,0.00)");
    ctx.fillStyle = f; ctx.fillRect(0, HORIZ - 60, W, 180);
  }
  // --- roshni ---
  const overcast = (S.weather && S.weather.cloud > 0.45 && S.time === "day") || S.world === "gufa_andar";
  if (S.time !== "day" || overcast) {
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = S.world === "gufa_andar" ? "#b0a496" : S.night ? "#9aa8d8" : overcast ? (S.weather.dust > 0.5 ? "#e8c89a" : "#a9b2c0") : "#f3c4a8";
    ctx.fillRect(0, 0, W, HGT);
    ctx.globalCompositeOperation = "lighter";
    for (const L of lights) {
      const f = L.flick ? 0.85 + 0.15 * Math.sin(t * 11 + L.x) : 1;
      const rr = Math.min(90, Math.max(8, L.r * f));
      const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, rr);
      g.addColorStop(0, L.warm ? "rgba(255,190,110,0.42)" : "rgba(255,210,140,0.38)");
      g.addColorStop(1, "rgba(255,170,90,0)");
      ctx.fillStyle = g; ctx.fillRect(L.x - rr, L.y - rr, rr * 2, rr * 2);
      if (L.cone) { const cg = ctx.createLinearGradient(0, L.y, 0, L.y + L.cone); cg.addColorStop(0, "rgba(255,220,150,0.10)"); cg.addColorStop(1, "rgba(255,200,120,0.0)"); ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(L.x - 8, L.y); ctx.lineTo(L.x + 8, L.y); ctx.lineTo(L.x + L.cone * 0.45, L.y + L.cone); ctx.lineTo(L.x - L.cone * 0.45, L.y + L.cone); ctx.closePath(); ctx.fill(); }
    }
    ctx.globalCompositeOperation = "source-over";
  }
  if (S.fog > 0) {
    const g = ctx.createLinearGradient(0, 300, 0, HGT);
    g.addColorStop(0, "rgba(180,195,220,0)"); g.addColorStop(0.5, `rgba(180,195,220,${S.fog * 0.5})`); g.addColorStop(1, `rgba(180,195,220,${S.fog * 0.2})`);
    ctx.fillStyle = g; ctx.fillRect(0, 300, W, HGT - 300);
  }
  // LIGHT POOL dobara — sab ke UPAR. Pehle wala multiply se daba jaata tha,
  // isliye raat me koi highlight nahi bachta (max brightness 118).
  if (S.night) {
    const sp = indoor
      ? { x: 700, y: 640, r: 280, a: 0.40 }
      : { x: 980, y: 662, r: 330, a: 0.34 };
    ctx.globalCompositeOperation = "lighter";
    const gp = ctx.createRadialGradient(sp.x, sp.y, 3, sp.x, sp.y, sp.r);
    gp.addColorStop(0, `rgba(255,238,196,${Math.min(1, sp.a * 2.0)})`);
    gp.addColorStop(0.14, `rgba(255,212,146,${sp.a})`);
    gp.addColorStop(0.55, `rgba(255,180,100,${sp.a * 0.35})`);
    gp.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gp;
    ctx.save(); ctx.translate(sp.x, sp.y); ctx.scale(1, 0.30); ctx.translate(-sp.x, -sp.y);
    ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, 7); ctx.fill(); ctx.restore();
    ctx.globalCompositeOperation = "source-over";
  }

  for (const g of glows) g();     // lapten/chingari/aatishbaazi andhere ke baad — chamakti dikhen
  drawLightning(ctx, S.weather, t);
  // halka vignette
  const vg = ctx.createRadialGradient(W / 2, HGT / 2, HGT * 0.45, W / 2, HGT / 2, HGT * 0.95);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.22)");
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, HGT);
  ctx.restore();
}


// baarish me bheed ke kuch log chhatri liye — hawa se chhatri jhukti
function umbrella(ctx, x, y, H, dir, col, t, wind) {
  const tilt = Math.max(-0.5, Math.min(0.5, wind * 0.04)) + Math.sin(t * 3 + x) * 0.03;
  ctx.save(); ctx.translate(x + dir * H * 0.08, y - H * 0.55); ctx.rotate(tilt);
  limb(ctx, [[0, 0], [0, -H * 0.55]], Math.max(1.5, H * 0.012), "#3a3a40", Math.max(1, H * 0.006));
  ctx.beginPath(); ctx.moveTo(-H * 0.32, -H * 0.5);
  for (let i = 0; i <= 4; i++) { const xx = -H * 0.32 + i * H * 0.16; ctx.quadraticCurveTo(xx - H * 0.08, -H * 0.46, xx, -H * 0.5); }
  ctx.quadraticCurveTo(H * 0.3, -H * 0.82, 0, -H * 0.84); ctx.quadraticCurveTo(-H * 0.3, -H * 0.82, -H * 0.32, -H * 0.5); ctx.closePath();
  paint(ctx, shade(col, -0.05), Math.max(1, H * 0.008));
  ctx.restore();
}
export { WORLDS as WORLDS_PLUS };

// purane "action" field ko timeline me badlo
function toActions(c) {
  const a = c.action || "stand";
  if (a === "walk" || a === "run") return c.toX !== undefined ? [{ do: a, toX: c.toX, speed: c.speed }, { do: c.then || "stand", dur: 9999, front: c.face === 0 }] : [{ do: a, speed: c.speed }];
  if (a === "sit") return [{ do: "sit_down", seat: c.seat || "chair" }, { do: "sit", dur: 9999, talk: !!c.talk }];
  if (a === "stand" || a === "talk") return [{ do: a, dur: 9999, front: !c.side }];
  if (isPosed(a)) return [{ do: a, dur: 9999 }];
  return [{ do: "stand", dur: 9999, front: true }];
}

// base duniyaon ke liye PLUS2 panchhi
const BASE_BIRDS2 = {
  mumbai: { perched: 6, ground: 4, kite: 1 }, delhi: { perched: 6, ground: 5, kite: 2 }, jaipur: { perched: 4, ground: 3, kite: 1 }, town: { perched: 6, ground: 4, kite: 1 },
  village: { perched: 6, ground: 5, flock: "saras", egret: 0 }, farm: { perched: 5, ground: 5, flock: "saras" }, jungle: { parrot: 4, kite: 1 },
  river: { egret: 2, flock: "saras", kite: 1 }, goa: { kite: 2 }, park: { ground: 6, perched: 0, parrot: 2 }, shimla: { kite: 2 }, desert: { kite: 1 },
};
function addBirds2(ents, cfg, over, r, world, night, bands) {
  const C = { ...(cfg || {}), ...(over || {}) };
  if (night) { if (C.bats || world === "gufa_andar" || world === "gufa") for (let i = 0; i < (C.bats || 4); i++) ents.push({ kind: "flyer", type: "bat", x0: r.range(0, W), y: r.range(90, 330), vx: (r.chance(0.5) ? 1 : -1) * r.range(90, 170), wrap: true, seed: r.int(1, 999) }); return; }
  if (C.bats && world === "gufa_andar") for (let i = 0; i < C.bats; i++) ents.push({ kind: "flyer", type: "bat", x0: r.range(0, W), y: r.range(60, 260), vx: 0, wrap: false, seed: r.int(1, 999) });
  const perchPool = ["crow", "myna", "pigeon", "sparrow", "crow", "parrot"];
  for (let i = 0; i < (C.perched || 0); i++) ents.push({ kind: "perch", type: r.pick(perchPool), idx: r.int(0, 30), wire: r.int(0, 2), f: r.range(0.15, 0.85), seed: r.int(1, 999), ppm: 150 * 0.6, dir: r.chance(0.5) ? 1 : -1 });
  const gb = bands[bands.length - 1];
  for (let i = 0; i < (C.ground || 0); i++) ents.push({ kind: "gbird", type: r.pick(["pigeon", "myna", "crow", "sparrow", "pigeon"]), x0: r.range(-100, W + 100), y: r.range(gb[0], gb[1]), vx: (r.chance(0.5) ? 1 : -1) * 0.25, dir: r.chance(0.5) ? 1 : -1, seed: r.int(1, 999) });
  if (C.flock) ents.push({ kind: "flock", type: C.flock, x0: r.range(0, W), y: r.range(90, 180), vx: (r.chance(0.5) ? 1 : -1) * r.range(25, 45), n: 7, ppm: 18, seed: r.int(1, 999) });
  for (let i = 0; i < (C.kite || 0); i++) ents.push({ kind: "kite", x0: r.range(200, W - 200), y: r.range(80, 200), R: r.range(120, 260), ppm: 60, seed: r.int(1, 999) });
  for (let i = 0; i < (C.parrot || 0); i++) ents.push({ kind: "fbird", type: "parrot", x0: r.range(0, W), y: r.range(100, 300), vx: (r.chance(0.5) ? 1 : -1) * r.range(150, 230), ppm: 90, seed: r.int(1, 999) });
  for (let i = 0; i < (C.kingfisher || 0); i++) ents.push({ kind: "fbird", type: "kingfisher", x0: r.range(0, W), y: r.range(380, 470), vx: (r.chance(0.5) ? 1 : -1) * r.range(180, 260), ppm: 110, seed: r.int(1, 999) });
  const water = { jheel: [520, 615], nadi_ghat: [520, 600], jharna: [570, 625], river: [520, 590], nala: [600, 690] }[world];
  for (let i = 0; i < (C.egret || 0); i++) ents.push({ kind: "wbird", type: "egret", x0: r.range(100, W - 100), y: water ? r.range(water[0] + 30, water[1]) : r.range(gb[0], gb[1]), dir: r.chance(0.5) ? 1 : -1, seed: r.int(1, 999) });
  if (water) for (let i = 0; i < (C.ducks || 0); i++) ents.push({ kind: "wbird", type: "duck", swim: true, x0: r.range(0, W), y: r.range(water[0] + 10, water[1] - 5), vx: (r.chance(0.5) ? 1 : -1) * 0.25, dir: 1, seed: r.int(1, 999) });
}
// pahadi jhandiyan (rassi par rangin kapde, hawa me lehrate)
function prayerFlags(ctx, x, y, ppm, t) {
  const L = 6 * ppm, h = 3.2 * ppm;
  ctx.strokeStyle = "#5a4a3a"; ctx.lineWidth = Math.max(1.5, ppm * 0.04);
  ctx.beginPath(); ctx.moveTo(x - L / 2, y); ctx.lineTo(x - L / 2, y - h); ctx.moveTo(x + L / 2, y); ctx.lineTo(x + L / 2, y - h * 0.8); ctx.stroke();
  ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - L / 2, y - h); ctx.quadraticCurveTo(x, y - h * 0.65, x + L / 2, y - h * 0.8); ctx.stroke();
  const cols = ["#2e6fb5", "#ffffff", "#d8302a", "#3c9a5f", "#f2c11b"];
  for (let i = 1; i < 12; i++) { const k = i / 12; const fx = x - L / 2 + L * k, fy = (1 - k) * (1 - k) * (y - h) + 2 * (1 - k) * k * (y - h * 0.65) + k * k * (y - h * 0.8); const fl = Math.sin(t * 4 + i) * ppm * 0.06; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + ppm * 0.28 + fl, fy + 2); ctx.lineTo(fx + ppm * 0.26 + fl, fy + ppm * 0.35); ctx.lineTo(fx, fy + ppm * 0.33); ctx.closePath(); ctx.fillStyle = cols[i % 5]; ctx.fill(); ctx.strokeStyle = "rgba(0,0,0,0.3)"; ctx.stroke(); }
}
export { WORLDS as WORLDS_BASE, WORLDS2 };
