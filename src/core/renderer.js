import { BODY_TEMPLATES, SKINS, HAIRS, EYES, EXPRESSIONS } from "../modules/characters/character-presets.js";
import { ANIMALS } from "../modules/animals/animal-presets.js";
import { BUILDINGS } from "../modules/buildings/building-presets.js";
import { PROPS } from "../modules/objects/object-presets.js";
import { WORLDS } from "../modules/worlds/world-presets.js";
import * as PH from "./physics.js";

// Canvas 2D renderer — data se drawing, koi hardcoded art nahi.
export function createRenderer({ bus } = {}) {
  let ctx = null, canvas = null;

  function attach(cv) {
    canvas = cv;
    ctx = cv.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("canvas 2d context nahi mila");
    return ctx;
  }

  function clear(w, h, color = "#0b1024") {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
  }

  // --- character: ek hi jagah se poori drawing ---
  function drawCharacter(c, obj, t = 0, moving = false) {
    const body = BODY_TEMPLATES[c.body.template] || BODY_TEMPLATES.adult_standard;
    const H = 300 * (c.body.height || 1) * (obj.scale || 1);   // pixel height
    const headH = H / body.headUnits;
    const skin = SKINS[c.appearance.skin] || "#e8b48c";
    const hair = HAIRS[c.appearance.hair] || HAIRS.hair_01;
    const eye = EYES[c.appearance.eyes] || EYES.eyes_01;
    const ex = EXPRESSIONS[c.appearance.expression] || EXPRESSIONS.neutral;

    ctx.save();
    ctx.translate(obj.x, obj.y);
    if (obj.flip) ctx.scale(-1, 1);
    if (obj.props && obj.props.rotate) ctx.rotate(obj.props.rotate);

    const hipY = -H * 0.42;
    const shoulderY = -H * 0.72;
    const headY = -H * 0.84;
    const shoulderW = headH * body.shoulderW * 0.95;
    const hipW = headH * body.hipW * 0.82;

    // parchhai
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(0, 0, headH * 0.62, headH * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // --- PHYSICS: chaal ---
    const spd = c.gait ? c.gait.speed : PH.speedFromHeight((c.body.height || 1) * 1.65);
    const stride = c.gait ? c.gait.stride : 0.72;
    const ph = moving ? PH.walkPhase(t, spd, stride) : 0;
    const bob = moving ? PH.hipBob(ph, H * 0.012) : 0;
    const legA = moving ? PH.legSwing(ph, 0.38) : 0;
    const armA = moving ? PH.armSwing(ph, 0.26) : 0;
    const twist = moving ? PH.torsoTwist(ph) : 0;
    ctx.translate(0, -bob);

    // taang — peeche wali pehle (depth sahi)
    ctx.fillStyle = shade(skin, -0.30);
    const legW = headH * 0.26;
    const drawLeg = (side) => {
      const ang = side === 1 ? legA : -legA;
      ctx.save();
      ctx.translate(side * hipW * 0.34, hipY);
      ctx.rotate(ang);
      roundRect(-legW / 2, 0, legW, H * 0.42, legW * 0.4);
      const kn = moving ? PH.kneeBend(ph + (side === 1 ? 0 : 0.5)) : 0;
      if (kn > 0.02) {
        ctx.translate(0, H * 0.24);
        ctx.rotate(kn);
        roundRect(-legW / 2, 0, legW, H * 0.18, legW * 0.4);
      }
      ctx.restore();
    };
    drawLeg(-1);

    // gardan — sir ko dhad se jodta hai
    ctx.fillStyle = shade(skin, -0.15);
    roundRect(-headH * 0.12, headY + headH * 0.30, headH * 0.24, headH * 0.24, headH * 0.06);

    // dhad (torso)
    ctx.fillStyle = obj.props && obj.props.color ? obj.props.color : "#c0392b";
    ctx.beginPath();
    const tW = twist * headH;
    ctx.moveTo(-shoulderW * 0.88 + tW, shoulderY);
    ctx.lineTo(shoulderW * 0.88 + tW, shoulderY);
    ctx.lineTo(hipW, hipY + headH * 0.1);
    ctx.lineTo(-hipW, hipY + headH * 0.1);
    ctx.closePath();
    ctx.fill();

    // baazu — kandhe ke BAHAR, peeche wala pehle
    const armW = headH * 0.20;
    const sleeve = shade(obj.props && obj.props.color ? obj.props.color : "#c0392b", -0.28);
    const drawArm = (side) => {
      const ang = side === 1 ? armA : -armA;
      ctx.fillStyle = sleeve;
      ctx.save();
      ctx.translate(side * shoulderW * 0.98, shoulderY + headH * 0.02);
      ctx.rotate(ang);
      roundRect(-armW / 2, 0, armW, H * 0.30, armW * 0.5);
      ctx.fillStyle = skin;
      roundRect(-armW * 0.42, H * 0.30, armW * 0.84, H * 0.10, armW * 0.42);
      ctx.restore();
    };
    drawArm(-1);
    drawLeg(1);

    drawArm(1);

    // sir
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(0, headY + headH * 0.2, headH * 0.30, headH * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    // baal
    ctx.fillStyle = hair.color;
    ctx.beginPath();
    ctx.ellipse(0, headY + headH * 0.1, headH * 0.32, headH * 0.26, 0, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    if (hair.style === "bun") {
      ctx.beginPath();
      ctx.arc(-headH * 0.26, headY + headH * 0.1, headH * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
    if (hair.style === "long") {
      ctx.beginPath();
      ctx.ellipse(-headH * 0.22, headY + headH * 0.32, headH * 0.1, headH * 0.28, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(headH * 0.22, headY + headH * 0.32, headH * 0.1, headH * 0.28, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // aankhein
    const eyeY = headY + headH * 0.2;
    const eyeDX = headH * 0.115;
    const eyeR = headH * 0.055 * eye.size;
    for (const s of [-1, 1]) {
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.ellipse(s * eyeDX, eyeY, eyeR * 1.15, eyeR * ex.eyeOpen, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = eye.iris;
      ctx.beginPath();
      ctx.arc(s * eyeDX, eyeY, eyeR * 0.62 * ex.eyeOpen, 0, Math.PI * 2);
      ctx.fill();
    }

    // bhaunh
    ctx.strokeStyle = hair.color;
    ctx.lineWidth = Math.max(1, headH * 0.028);
    ctx.lineCap = "round";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * (eyeDX - eyeR), eyeY - headH * 0.11 - ex.brow * headH * 0.04);
      ctx.lineTo(s * (eyeDX + eyeR), eyeY - headH * 0.13);
      ctx.stroke();
    }

    // munh
    const mY = headY + headH * 0.38;
    const mW = headH * 0.11;
    ctx.strokeStyle = "#8e3b34";
    ctx.lineWidth = Math.max(1, headH * 0.024);
    ctx.beginPath();
    if (ex.mouth === "smile") ctx.arc(0, mY - headH * 0.03, mW, 0.15 * Math.PI, 0.85 * Math.PI);
    else if (ex.mouth === "frown") ctx.arc(0, mY + headH * 0.05, mW, 1.15 * Math.PI, 1.85 * Math.PI);
    else if (ex.mouth === "open" || (obj.props && obj.props.talking)) {
      const mo = obj.props && obj.props.talking ? PH.mouthOpen(t, 4.2) : 1;
      ctx.ellipse(0, mY, mW * 0.6, mW * (0.3 + 0.7 * mo), 0, 0, Math.PI * 2);
      ctx.fillStyle = "#5a2420"; ctx.fill();
    }
    else { ctx.moveTo(-mW, mY); ctx.lineTo(mW, mY); }
    ctx.stroke();

    ctx.restore();
    return { headY, H, headH };
  }

  function roundRect(x, y, w, h, r) {
    const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
    ctx.fill();
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = (v) => Math.max(0, Math.min(255, Math.round(v + (amt < 0 ? v * amt : (255 - v) * amt))));
    return `#${((f(r) << 16) | (f(g) << 8) | f(b)).toString(16).padStart(6, "0")}`;
  }


  // ---------------- jaanwar ----------------
  function drawAnimal(a, obj, t = 0, moving = false) {
    const p = ANIMALS[a.preset] || ANIMALS.dog;
    const S = 300 * p.size * (a.scale || 1) * (obj.scale || 1);
    const col = a.color || p.color;
    ctx.save();
    ctx.translate(obj.x, obj.y);
    if (obj.flip) ctx.scale(-1, 1);

    // parchhai
    ctx.save(); ctx.globalAlpha = 0.4; ctx.fillStyle = "#000";
    ctx.beginPath(); ctx.ellipse(0, 0, S * 0.42, S * 0.09, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();

    const bodyH = S * 0.30, bodyW = S * 0.62, legH = S * 0.30;
    // --- PHYSICS: jaanwar ki chaal ---
    const aspd = PH.animalSpeed(p.size);
    const aphase = moving ? PH.walkPhase(t, aspd, 0.5 * p.size + 0.25) : 0;
    const hop = p.legs === 2 && moving ? PH.birdHop(aphase) * S * 0.10 : 0;
    ctx.translate(0, -hop);

    // taang — chaar-pair wale 4-beat gait (LH, LF, RH, RF)
    if (p.legs >= 2) {
      ctx.fillStyle = shade(col, -0.25);
      const lw = S * 0.055;
      const legs4 = [["LH", -bodyW * 0.32], ["LF", -bodyW * 0.12], ["RH", bodyW * 0.12], ["RF", bodyW * 0.32]];
      for (const [name, dx] of legs4) {
        if (p.legs === 2 && Math.abs(dx) > bodyW * 0.2) continue;
        const ang = moving ? PH.quadLegAngle(aphase, name, 0.42) : 0;
        ctx.save();
        ctx.translate(dx, -legH);
        ctx.rotate(ang);
        ctx.fillRect(-lw / 2, 0, lw, legH);
        ctx.restore();
      }
    }
    // dhad (saanp ke liye lehar)
    ctx.fillStyle = col;
    if (p.legs === 0 && a.preset === "snake") {
      const w = moving ? PH.snakeWave(t, 0.22, 1.6) : 0;
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.5, -bodyH * 0.5);
      ctx.quadraticCurveTo(0, -bodyH * (0.9 + w), bodyW * 0.5, -bodyH * 0.5);
      ctx.quadraticCurveTo(0, -bodyH * (0.1 - w), -bodyW * 0.5, -bodyH * 0.5);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, -legH - bodyH * 0.45, bodyW * 0.5, bodyH * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // pet
    ctx.fillStyle = p.belly;
    ctx.beginPath();
    ctx.ellipse(0, -legH - bodyH * 0.30, bodyW * 0.34, bodyH * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    // sir
    const hx = bodyW * 0.46, hy = -legH - bodyH * 0.72;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(hx, hy, bodyH * 0.46, 0, Math.PI * 2); ctx.fill();
    // kaan
    ctx.fillStyle = shade(col, -0.15);
    if (p.ears === "pointy") {
      ctx.beginPath(); ctx.moveTo(hx - bodyH * 0.16, hy - bodyH * 0.34);
      ctx.lineTo(hx - bodyH * 0.05, hy - bodyH * 0.72); ctx.lineTo(hx + bodyH * 0.10, hy - bodyH * 0.34); ctx.closePath(); ctx.fill();
    } else if (p.ears === "floppy") {
      ctx.beginPath(); ctx.ellipse(hx - bodyH * 0.34, hy + bodyH * 0.06, bodyH * 0.13, bodyH * 0.26, 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (p.ears === "huge") {
      ctx.beginPath(); ctx.ellipse(hx - bodyH * 0.40, hy, bodyH * 0.34, bodyH * 0.46, 0, 0, Math.PI * 2); ctx.fill();
    } else if (p.ears === "round") {
      ctx.beginPath(); ctx.arc(hx - bodyH * 0.30, hy - bodyH * 0.24, bodyH * 0.16, 0, Math.PI * 2); ctx.fill();
    }
    // aankh
    ctx.fillStyle = "#0a0a0e";
    ctx.beginPath(); ctx.arc(hx + bodyH * 0.18, hy - bodyH * 0.08, bodyH * 0.075, 0, Math.PI * 2); ctx.fill();
    // puchh
    ctx.strokeStyle = shade(col, -0.2); ctx.lineWidth = Math.max(2, S * 0.035); ctx.lineCap = "round";
    const sway = moving ? PH.tailSway(t, 0.18, 0.18) : 0;
    ctx.beginPath(); ctx.moveTo(-bodyW * 0.48, -legH - bodyH * 0.5);
    if (p.tail === "up") ctx.quadraticCurveTo(-bodyW * (0.75 + sway), -legH - bodyH * 1.2, -bodyW * (0.55 + sway), -legH - bodyH * 1.5);
    else if (p.tail === "curl") ctx.quadraticCurveTo(-bodyW * 0.85, -legH - bodyH * 0.9, -bodyW * 0.6, -legH - bodyH * 0.2);
    else if (p.tail === "fan") ctx.lineTo(-bodyW * 0.85, -legH - bodyH * 0.3);
    else ctx.quadraticCurveTo(-bodyW * 0.7, -legH - bodyH * 0.2, -bodyW * 0.62, -legH - bodyH * 0.05);
    ctx.stroke();
    // pankh (chamgadad)
    if (p.wings) {
      ctx.fillStyle = shade(col, -0.1);
      ctx.beginPath(); ctx.moveTo(hx - bodyH * 0.1, hy);
      ctx.quadraticCurveTo(hx + bodyH * 1.5, hy - bodyH * 1.1, hx + bodyH * 1.9, hy + bodyH * 0.4);
      ctx.quadraticCurveTo(hx + bodyH * 0.9, hy + bodyH * 0.5, hx - bodyH * 0.1, hy + bodyH * 0.2);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // ---------------- imarat ----------------
  function drawBuilding(b, obj) {
    const p = BUILDINGS[b.preset] || BUILDINGS.house;
    const w = p.w * (b.scale || 1) * (obj.scale || 1);
    const h = p.h * (b.scale || 1) * (obj.scale || 1);
    const wall = b.color || p.wall;
    ctx.save();
    ctx.translate(obj.x, obj.y);
    if (obj.flip) ctx.scale(-1, 1);

    ctx.save(); ctx.globalAlpha = 0.38; ctx.fillStyle = "#000";
    ctx.beginPath(); ctx.ellipse(0, 0, w * 0.56, h * 0.07, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();

    // deewar
    ctx.fillStyle = wall;
    ctx.fillRect(-w / 2, -h, w, h);
    // chhat
    ctx.fillStyle = p.roofColor;
    if (p.roof === "sloped" || p.roof === "thatched") {
      ctx.beginPath();
      ctx.moveTo(-w / 2 - w * 0.08, -h);
      ctx.lineTo(0, -h - h * 0.38);
      ctx.lineTo(w / 2 + w * 0.08, -h);
      ctx.closePath(); ctx.fill();
    } else if (p.roof === "dome") {
      ctx.beginPath();
      ctx.arc(0, -h, w * 0.34, Math.PI, 0); ctx.fill();
      ctx.fillRect(-w * 0.02, -h - h * 0.6, w * 0.04, h * 0.3);
    } else if (p.roof === "arched") {
      ctx.beginPath(); ctx.ellipse(0, -h, w * 0.5, h * 0.16, 0, Math.PI, 0); ctx.fill();
    } else if (p.roof === "sawtooth") {
      for (let i = 0; i < 4; i++) {
        const sx = -w / 2 + (i * w) / 4;
        ctx.beginPath(); ctx.moveTo(sx, -h); ctx.lineTo(sx + w / 8, -h - h * 0.22);
        ctx.lineTo(sx + w / 4, -h); ctx.closePath(); ctx.fill();
      }
    } else {
      ctx.fillRect(-w / 2 - w * 0.03, -h - h * 0.06, w * 1.06, h * 0.06);
    }

    // khidkiyan
    const nWin = p.windows || (p.cross ? 4 : 2);
    ctx.fillStyle = "#ffd9a0";
    for (let i = 0; i < nWin; i++) {
      const cols = Math.min(nWin, 3);
      const row = Math.floor(i / cols), col = i % cols;
      const ww = w * 0.16, wh = h * 0.14;
      const gx = -w / 2 + w * 0.12 + col * (w * 0.26);
      const gy = -h + h * 0.12 + row * (h * 0.24);
      if (gy + wh > -h * 0.12) continue;
      ctx.fillRect(gx, gy, ww, wh);
    }
    // darwaza
    ctx.fillStyle = shade(wall, -0.42);
    ctx.fillRect(-w * 0.09, -h * 0.30, w * 0.18, h * 0.30);
    // cross (hospital)
    if (p.cross) {
      ctx.fillStyle = "#e8e8e8";
      ctx.fillRect(-w * 0.03, -h * 0.82, w * 0.06, h * 0.18);
      ctx.fillRect(-w * 0.09, -h * 0.76, w * 0.18, h * 0.06);
    }
    // chimney
    if (p.chimney) {
      ctx.fillStyle = shade(p.roofColor, -0.2);
      ctx.fillRect(w * 0.28, -h - h * 0.5, w * 0.08, h * 0.5);
    }
    ctx.restore();
  }

  // ---------------- props ----------------
  function drawProp(pr, obj, t = 0) {
    const p = PROPS[pr.preset] || PROPS.tree_small;
    const w = p.w * (pr.scale || 1) * (obj.scale || 1);
    const h = p.h * (pr.scale || 1) * (obj.scale || 1);
    const col = pr.color || p.color;
    ctx.save();
    ctx.translate(obj.x, obj.y);
    if (obj.flip) ctx.scale(-1, 1);

    if (p.group === "plant") {
      // PHYSICS: hawa se jhoolna (pendulum)
      const swayA = PH.swayAngle(t, 2.0, Math.max(1, h / 60));
      ctx.rotate(swayA);
      ctx.save(); ctx.globalAlpha = 0.34; ctx.fillStyle = "#000";
      ctx.beginPath(); ctx.ellipse(0, 0, w * 0.34, h * 0.05, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      if (p.trunk) {
        ctx.fillStyle = p.trunk;
        ctx.fillRect(-w * 0.05, -h * 0.55, w * 0.10, h * 0.55);
      }
      ctx.fillStyle = col;
      const cy = p.trunk ? -h * 0.72 : -h * 0.45;
      const rx = p.preset === "grass" || p.preset === "bush" ? w * 0.5 : w * 0.42;
      const ry = p.preset === "grass" || p.preset === "bush" ? h * 0.45 : h * 0.30;
      ctx.beginPath(); ctx.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = shade(col, 0.18);
      ctx.beginPath(); ctx.ellipse(-rx * 0.22, cy - ry * 0.28, rx * 0.55, ry * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(-swayA);
    } else if (p.group === "vehicle") {
      ctx.save(); ctx.globalAlpha = 0.4; ctx.fillStyle = "#000";
      ctx.beginPath(); ctx.ellipse(0, 0, w * 0.5, h * 0.09, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      const bodyH = h * 0.62;
      ctx.fillStyle = col;
      if (pr.preset === "cycle") {
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, w * 0.04);
        ctx.beginPath(); ctx.arc(-w * 0.28, -h * 0.28, h * 0.26, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(w * 0.28, -h * 0.28, h * 0.26, 0, Math.PI * 2); ctx.stroke();
      } else {
        roundRect(-w / 2, -bodyH, w, bodyH, w * 0.06);
        ctx.fillStyle = shade(col, 0.25);
        roundRect(-w * 0.34, -bodyH - h * 0.24, w * 0.5, h * 0.26, w * 0.05);
        ctx.fillStyle = "#1a1a1e";
        for (const dx of [-w * 0.30, w * 0.30]) {
          ctx.beginPath(); ctx.arc(dx, 0, h * 0.16, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = "#ffe9b0";
        ctx.beginPath(); ctx.arc(w * 0.47, -bodyH * 0.6, h * 0.07, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = col;
      ctx.fillRect(-w / 2, -h, w, h);
      if (p.glow) {
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        const g = ctx.createRadialGradient(0, -h, 0, 0, -h, w * 2);
        g.addColorStop(0, "rgba(255,217,160,0.55)"); g.addColorStop(1, "rgba(255,180,90,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -h, w * 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }
    ctx.restore();
  }

  // ---------------- duniya (background) ----------------
  function drawWorld(worldPreset, t = 0) {
    const w = WORLDS[worldPreset] || WORLDS.village;
    const { width, height } = canvas;
    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, w.sky[0]); g.addColorStop(1, w.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);

    // door ki pahadi
    ctx.fillStyle = w.far;
    ctx.beginPath(); ctx.moveTo(0, height * 0.62);
    for (let i = 0; i <= 12; i++) {
      ctx.lineTo((i * width) / 12, height * 0.62 - 40 * Math.sin(i * 1.7) - 22 * Math.cos(i * 0.9));
    }
    ctx.lineTo(width, height); ctx.lineTo(0, height); ctx.closePath(); ctx.fill();

    // paani (nadi/samudra)
    if (w.water) {
      ctx.fillStyle = w.mid;
      ctx.fillRect(0, height * 0.66, width, height * 0.12);
      for (let i = 0; i < 26; i++) {
        const rx = (i * width) / 26;
        const ry = height * 0.68 + PH.waterRipple(t, rx, 220, 9) + (i % 3) * 12;
        ctx.fillStyle = `rgba(255,255,255,${0.07 + 0.05 * Math.sin(t * 2 + i)})`;
        ctx.fillRect(rx, ry, width / 26, 3);
      }
    }

    // zameen
    ctx.fillStyle = w.ground;
    ctx.fillRect(0, height * 0.74, width, height * 0.26);

    // dhundh
    const fg = ctx.createLinearGradient(0, height * 0.55, 0, height * 0.85);
    fg.addColorStop(0, "rgba(150,175,205,0)");
    fg.addColorStop(0.5, `rgba(150,175,205,${w.fog * 0.35})`);
    fg.addColorStop(1, "rgba(150,175,205,0)");
    ctx.fillStyle = fg; ctx.fillRect(0, height * 0.55, width, height * 0.30);
  }

  function drawScene(scene, characters, others = {}, t = 0) {
    if (scene.world) drawWorld(scene.world, t);
    else clear(scene.width, scene.height, scene.background);
    for (const o of scene.objects) {
      if (o.kind === "character") {
        const c = characters.get(o.ref);
        if (c) drawCharacter(c, o, t, !!o.props.walking);
      } else if (o.kind === "animal") {
        const a = others.animals && others.animals.get(o.ref);
        if (a) drawAnimal(a, o, t, !!o.props.walking);
      } else if (o.kind === "building") {
        const b = others.buildings && others.buildings.get(o.ref);
        if (b) drawBuilding(b, o);
      } else if (o.kind === "prop") {
        const pr = others.props && others.props.get(o.ref);
        if (pr) drawProp(pr, o, t);
      }
    }
    if (bus) bus.emit("renderer:drawn", { objects: scene.objects.length });
  }

  function detach() { ctx = null; canvas = null; }
  function context() { return ctx; }

  return { attach, detach, clear, drawCharacter, drawAnimal, drawBuilding, drawProp, drawWorld,
           drawScene, context, shade, roundRect };
}
