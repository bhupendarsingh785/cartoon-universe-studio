import { BODY_TEMPLATES, SKINS, HAIRS, EYES, EXPRESSIONS } from "../modules/characters/character-presets.js";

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
  function drawCharacter(c, obj, t = 0) {
    const body = BODY_TEMPLATES[c.body.template] || BODY_TEMPLATES.adult_standard;
    const H = 240 * (c.body.height || 1) * (obj.scale || 1);   // pixel height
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
    const shoulderW = headH * body.shoulderW * 0.55;
    const hipW = headH * body.hipW * 0.5;

    // parchhai
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(0, 0, headH * 0.62, headH * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // taang
    ctx.fillStyle = shade(skin, -0.22);
    const legW = headH * 0.17;
    roundRect(-hipW * 0.55 - legW / 2, hipY, legW, H * 0.42, legW * 0.4);
    roundRect(hipW * 0.55 - legW / 2, hipY, legW, H * 0.42, legW * 0.4);

    // dhad (torso)
    ctx.fillStyle = obj.props && obj.props.color ? obj.props.color : "#c0392b";
    ctx.beginPath();
    ctx.moveTo(-shoulderW, shoulderY);
    ctx.lineTo(shoulderW, shoulderY);
    ctx.lineTo(hipW, hipY + headH * 0.1);
    ctx.lineTo(-hipW, hipY + headH * 0.1);
    ctx.closePath();
    ctx.fill();

    // baazu
    ctx.fillStyle = shade(obj.props && obj.props.color ? obj.props.color : "#c0392b", -0.12);
    const armW = headH * 0.15;
    roundRect(-shoulderW - armW * 0.3, shoulderY, armW, H * 0.3, armW * 0.5);
    roundRect(shoulderW - armW * 0.7, shoulderY, armW, H * 0.3, armW * 0.5);

    // gardan
    ctx.fillStyle = shade(skin, -0.15);
    roundRect(-headH * 0.09, headY + headH * 0.34, headH * 0.18, headH * 0.16, headH * 0.05);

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
    else if (ex.mouth === "open") { ctx.ellipse(0, mY, mW * 0.6, mW * 0.85, 0, 0, Math.PI * 2); ctx.fillStyle = "#5a2420"; ctx.fill(); }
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

  function drawScene(scene, characters) {
    clear(scene.width, scene.height, scene.background);
    for (const o of scene.objects) {
      if (o.kind === "character") {
        const c = characters.get(o.ref);
        if (c) drawCharacter(c, o);
      } else if (o.kind === "prop") {
        ctx.fillStyle = o.props.color || "#3a4048";
        ctx.fillRect(o.x - 20, o.y - 40, 40, 40);
      }
    }
    if (bus) bus.emit("renderer:drawn", { objects: scene.objects.length });
  }

  function detach() { ctx = null; canvas = null; }
  function context() { return ctx; }

  return { attach, detach, clear, drawCharacter, drawScene, context, shade, roundRect };
}
