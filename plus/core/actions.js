// PLUS — naye actions: haath hilana, ishara, taali, namaste, naachna, koodna, girna, sona, palthi maarke baithna,
// ghutno par, jhukna, phenkna, mukka, laat, rona, hansna, kaanpna, gussa, sochna, salaam, saaman uthana, angdaai, phone, khana.
// Chehra base engine ka hi (wahi kirdaar dikhe) — sirf sharir naye pose me banta hai.
import { drawPerson } from "../../src/core/toon/people.js";
import { paint, ellipse, rrect, limb, ik2, shade, softShadow, lerp, smooth, clamp, OUTLINE } from "../../src/core/toon/util.js";
import { jumpProfile, jumpDuration, topple, ballistic, bounce, G, hash01 } from "./physics2d.js";

// base engine wale anupaat (people.js jaise)
const BODY = {
  adult: { hr: 0.125, sh: 0.70, L: 0.36, sw: 0.27 }, teen: { hr: 0.135, sh: 0.69, L: 0.36, sw: 0.25 },
  child: { hr: 0.165, sh: 0.63, L: 0.33, sw: 0.25 }, elder: { hr: 0.128, sh: 0.69, L: 0.35, sw: 0.26 },
};

export const ACTIONS = ["wave", "cheer", "point", "clap", "namaste", "pray", "hips", "think", "salute", "dance", "bhangra",
  "jump", "fall", "lie", "sleep", "sit_ground", "kneel", "bend", "throw", "punch", "kick", "cry", "laugh", "shiver",
  "angry", "carry", "stretch", "phone", "eat"];
export const isPosed = (a) => ACTIONS.includes(a);

// kitni der chalta hai (agar timeline me dur na diya ho)
export function defaultDur(a) {
  return { jump: jumpDuration(0.45), fall: 2.2, throw: 1.6, wave: 2, clap: 2, point: 1.5 }[a] || 2.5;
}

const N = () => ({ rx: 0, ry: 0, rot: 0, crouch: 0, lean: 0, tilt: 0, la: [0.12, 0.08], ra: [0.12, 0.08], lf: [0, 0], rf: [0, 0], lk: null, rk: null, expr: null, talk: false, eyes: false, prop: null });

// u = action shuru hone ke baad ka samay (sec), o = options (dir, style, heightM)
export function poseOf(action, u, o = {}) {
  const p = N(); const s = Math.sin, PI = Math.PI;
  p.la = [0.12 + 0.03 * s(u * 1.3), 0.1]; p.ra = [0.12 + 0.03 * s(u * 1.3 + 1), 0.1];
  switch (action) {
    case "wave": p.ra = [2.5, -0.15 + 0.5 * s(u * 8.5)]; p.expr = "smile"; p.lean = -0.02; break;
    case "cheer": { const j = jumpProfile(u % 1.1, 0.18); p.ry = j.lift; p.crouch = 0.05 * j.crouch; p.la = [2.7, 0.2 * s(u * 9)]; p.ra = [2.7, -0.2 * s(u * 9)]; p.expr = "happy"; p.talk = true; break; }
    case "point": p.ra = [1.5, 0.02]; p.lean = 0.03; p.expr = "neutral"; break;
    case "clap": { const k = Math.pow(Math.abs(s(u * PI * 3)), 0.6); p.la = [-0.1, -1.2 - 0.5 * k]; p.ra = [-0.1, -1.2 - 0.5 * k]; p.expr = "happy"; p.ry = 0.004 * k; break; }
    case "namaste": case "pray": p.la = [-0.1, -2.2]; p.ra = [-0.1, -2.2]; p.crouch = 0.008; p.expr = "smile"; p.eyes = action === "pray"; break;
    case "hips": p.la = [0.75, -1.35]; p.ra = [0.75, -1.35]; p.expr = "smile"; break;
    case "think": p.ra = [-0.05, -2.85]; p.la = [0.1, -1.6]; p.tilt = 0.1 + 0.03 * s(u); p.expr = "neutral"; break;
    case "salute": p.ra = [2.2, -4.43]; p.expr = "neutral"; break;
    case "dance": {
      const w = 2 * PI * u * 1.1, a = s(w);
      p.ry = Math.abs(s(w)) * 0.018; p.lean = 0.08 * a; p.crouch = 0.015 * (1 + Math.cos(2 * w));
      p.la = [1.2 + 0.9 * a, -0.7]; p.ra = [1.2 - 0.9 * a, -0.7];
      p.lf = [-0.02 * a, Math.max(0, a) * 0.05]; p.rf = [-0.02 * a, Math.max(0, -a) * 0.05]; p.expr = "happy"; break;
    }
    case "bhangra": {
      const w = 2 * PI * u * 1.6, a = s(w);
      p.ry = Math.abs(a) * 0.03; p.la = [2.6 + 0.2 * a, 0.3]; p.ra = [2.6 - 0.2 * a, -0.3 + 0.4 * a];
      p.lf = [0, Math.max(0, a) * 0.09]; p.rf = [0, Math.max(0, -a) * 0.09]; p.lean = 0.05 * a; p.expr = "happy"; p.talk = true; break;
    }
    case "jump": {
      // asli kood: v0 = √(2gh), hawa me parabola, utarte waqt ghutne spring ki tarah dabte
      const h = o.jumpHeight || 0.45, T = jumpDuration(h) + 0.2, j = jumpProfile(u % T, h);
      p.ry = j.lift; p.crouch = 0.09 * j.crouch;
      if (j.phase === "prep") { p.la = [0.45, 0.2]; p.ra = [0.45, 0.2]; }
      else if (j.phase === "air") { const k = Math.sin(PI * j.u); p.la = [0.5 + 2.2 * k, 0.1]; p.ra = [0.5 + 2.2 * k, 0.1]; p.lf = [0.01, 0.05 * k]; p.rf = [0.01, 0.05 * k]; }
      else { p.la = [0.4, 0.2]; p.ra = [0.4, 0.2]; }
      p.expr = "happy"; break;
    }
    case "fall": {
      // gira hua khamba: θ'' = (3g/2L)·sinθ  — pehle dheere, phir tez, zameen par halka uchhal
      const T = topple(u, o.heightM || 1.6, 0.05, 0.5);
      p.rot = (o.dir || 1) * T.theta;
      if (!T.landed) { p.la = [1.6 + 0.5 * s(u * 14), 0.3]; p.ra = [1.6 - 0.5 * s(u * 14 + 1), 0.3]; p.expr = "scared"; p.lf = [0, 0.02]; }
      else { p.la = [2.8, 0.1]; p.ra = [2.6, 0.2]; p.expr = u - T.landedAt > 0.6 ? "sad" : "surprise"; p.lf = [-0.03, 0]; p.rf = [0.04, 0]; }
      break;
    }
    case "lie": case "sleep": {
      p.rot = (o.dir || 1) * PI / 2; p.la = [0.3, 0.2]; p.ra = [2.7, 0.3]; p.eyes = action === "sleep"; p.ry = 0.004 * s(u * 1.6);
      p.lf = [0.02, 0]; p.rf = [-0.02, 0]; p.zzz = action === "sleep"; break;
    }
    case "sit_ground": {
      p.crouch = 0.29; p.lk = [-0.2, -0.05]; p.rk = [0.2, -0.05]; p.lf = [0.17, 0.0]; p.rf = [-0.17, 0.01];
      p.la = [0.55, -0.35]; p.ra = [0.55, -0.35]; p.expr = "smile"; p.ry = 0.002 * s(u * 1.6); break;
    }
    case "kneel": p.crouch = 0.15; p.lk = [-0.1, -0.03]; p.rk = [0.12, -0.2]; p.rf = [0.12, 0]; p.la = [0.2, 0.1]; p.ra = [0.6, -0.2]; break;
    case "bend": { const k = smooth(clamp(u / 0.6, 0, 1)); p.crouch = 0.15 * k; p.la = [0.15 - 0.1 * k, 0]; p.ra = [0.15 - 0.1 * k, 0]; p.tilt = 0.08 * k; break; }
    case "throw": {
      if (u < 0.45) { const k = smooth(u / 0.45); p.ra = [0.2 + 2.7 * k, 0.3 * k]; p.lean = -0.06 * k; }
      else if (u < 0.6) { const k = smooth((u - 0.45) / 0.15); p.ra = [2.9 - 1.6 * k, 0.3 - 0.3 * k]; p.lean = -0.06 + 0.12 * k; }
      else { p.ra = [1.3, 0]; p.lean = 0.06; }
      p.la = [0.6, 0.2]; p.expr = "angry";
      p.ball = u > 0.55 ? u - 0.55 : null; break;
    }
    case "punch": {
      const c = (u * 2.4) % 1, ext = c < 0.25 ? smooth(c / 0.25) : c < 0.45 ? 1 : 1 - smooth((c - 0.45) / 0.3);
      const right = Math.floor(u * 2.4) % 2 === 0;
      const guard = [0.45, -2.3], hit = [1.55, 0];
      p.ra = right ? [lerp(guard[0], hit[0], ext), lerp(guard[1], hit[1], ext)] : guard;
      p.la = !right ? [lerp(guard[0], hit[0], ext), lerp(guard[1], hit[1], ext)] : guard;
      p.lean = 0.05 * ext * (right ? 1 : -1); p.crouch = 0.02; p.expr = "angry"; break;
    }
    case "kick": {
      const c = (u * 1.2) % 1, k = c < 0.3 ? smooth(c / 0.3) : c < 0.45 ? 1 : 1 - smooth((c - 0.45) / 0.35);
      p.rf = [0.2 * k, 0.3 * k]; p.lean = -0.12 * k; p.la = [0.9, 0.1]; p.ra = [0.9, 0.1]; p.expr = "angry"; break;
    }
    case "cry": p.la = [-0.05, -2.85]; p.ra = [-0.05, -2.85]; p.tilt = 0.12; p.rx = 0.003 * s(u * 22); p.expr = "sad"; p.tears = true; break;
    case "laugh": p.la = [0.35, -1.4]; p.ra = [0.35, -1.4]; p.ry = Math.abs(s(u * 10)) * 0.012; p.lean = 0.04 * s(u * 5); p.expr = "happy"; p.talk = true; break;
    case "shiver": p.la = [-0.05, -1.8]; p.ra = [-0.05, -1.8]; p.rx = 0.005 * s(u * 46); p.crouch = 0.02; p.expr = "scared"; break;
    case "angry": { p.la = [0.75, -1.35]; p.ra = [0.75, -1.35]; p.expr = "angry"; const st = Math.max(0, s(u * 5)); p.rf = [0, 0.04 * st]; p.talk = true; break; }
    case "carry": p.la = [2.85, -0.25]; p.ra = [2.85, -0.25]; p.prop = "box"; p.crouch = 0.01; break;
    case "stretch": { const k = 0.5 - 0.5 * Math.cos(u * 2); p.la = [0.2 + 2.7 * k, 0]; p.ra = [0.2 + 2.7 * k, 0]; p.ry = 0.01 * k; p.expr = k > 0.6 ? "surprise" : "neutral"; p.eyes = k > 0.8; break; }
    case "phone": p.ra = [-0.05, -2.9]; p.prop = "phone"; p.talk = true; p.tilt = 0.06; break;
    case "eat": { const k = Math.max(0, s(u * 3)); p.ra = [0.05, -0.6 - 2.2 * k]; p.prop = "roti"; p.talk = k < 0.3; break; }
  }
  return p;
}

export function blendPose(a, b, k) {
  const r = { ...b };
  for (const key of ["rx", "ry", "rot", "crouch", "lean", "tilt"]) r[key] = lerp(a[key], b[key], k);
  for (const key of ["la", "ra", "lf", "rf"]) r[key] = [lerp(a[key][0], b[key][0], k), lerp(a[key][1], b[key][1], k)];
  return r;
}

const longSkirt = (o) => o === "saree";
const kneeSkirt = (o) => ["salwar", "frock", "dress", "school_f", "kurta"].includes(o);
const longSleeve = (o) => ["kurta", "salwar", "shirt_pants"].includes(o);
function legCols(P) {
  if (P.outfit === "tshirt_shorts" || P.outfit === "school_m" || P.outfit === "dhoti") return [P.bottom, P.skin];
  if (["frock", "dress", "school_f"].includes(P.outfit)) return [P.skin, P.skin];
  return [P.bottom, P.bottom];
}

// ---------- pose me insaan banao (samne se) ----------
// P: makePerson ka look, (x,y) paanv, H pixel unchai, pose, t samay, o.heightM
// POSTURE — bhav se sharir badalta hai (knowledge/cs/video/body-language.md)
const POSTURE_P = {
  scared:   { lean: -0.10, crouch: 0.014, tilt: 0.05, armOut: 0.55 },
  surprise: { lean: -0.06, crouch: 0.008, tilt: 0.02, armOut: 0.40 },
  sad:      { lean:  0.13, crouch: 0.032, tilt: -0.08, armOut: -0.15 },
  angry:    { lean:  0.02, crouch: 0.010, tilt: 0.00, armOut: -0.30 },
  happy:    { lean: -0.035, crouch: -0.006, tilt: 0.03, armOut: 0.22 },
};

export function drawPosed(ctx, P, x, y, H, pose, t, o = {}) {
  // bhav ka posture — chehra pehle se lag raha hai, ab sharir
  const po = POSTURE_P[P.expression || ""];
  if (po) {
    pose = { ...pose,
      lean: (pose.lean || 0) + po.lean,
      tilt: (pose.tilt || 0) + po.tilt,
      crouch: (pose.crouch || 0) + po.crouch,
      la: [pose.la[0] + po.armOut, pose.la[1]],
      ra: [pose.ra[0] + po.armOut, pose.ra[1]],
    };
  }
  const B = BODY[P.age] || BODY.adult, fem = P.gender === "f";
  const ow = Math.max(1.2, H * 0.010);
  const r = H * B.hr, L = H * B.L, footH = H * 0.035, footLen = H * 0.085;
  const sw = H * B.sw * (fem ? 0.9 : 1), hw = H * 0.2 * (fem ? 1.08 : 1);
  const legW = H * 0.066, armW = H * 0.052, ua = H * 0.15, fa = H * 0.135;
  const l1 = L * 0.52, l2 = L * 0.48;
  const shY0 = -H * B.sh, hipY0 = -footH - L * 0.98;

  // parchhai zameen par rahti hai (kood me chhoti, feeki)
  const lift = pose.ry * (H / (o.heightM || P.heightM || 1.6));
  ctx.save();
  ctx.translate(x, y);
  const lying = Math.abs(pose.rot) > 0.6;
  softShadow(ctx, lying ? -Math.sign(pose.rot) * H * 0.45 : 0, 0, (lying ? H * 0.5 : H * 0.13) / (1 + lift / H * 3), H * 0.025, 0.25 / (1 + lift / H * 4));
  ctx.translate(pose.rx * H, -lift);
  if (pose.rot) {
    // girte waqt ek taraf ke paanv par ghoomta (pivot)
    const pv = Math.sign(pose.rot) * H * 0.04;
    ctx.translate(pv, 0); ctx.rotate(pose.rot); ctx.translate(-pv, 0);
    if (lying) ctx.translate(0, -H * 0.05 * (Math.abs(pose.rot) / (Math.PI / 2)));
  }
  const hipY = hipY0 + pose.crouch * H, hip = [0, hipY];
  const legX = hw * 0.27;
  const [thighC, shinC] = legCols(P);

  // --- taangein (IK, ghutne bahar ki taraf)
  const legs = [-1, 1].map((sd) => {
    const f = sd < 0 ? pose.lf : pose.rf;
    const hp = [sd * legX, hipY];
    const ft = [sd * legX * 1.05 + f[0] * H, -footH - f[1] * H];
    const kk = sd < 0 ? pose.lk : pose.rk;
    const knee = kk ? [kk[0] * H, kk[1] * H] : ik2(hp[0], hp[1], ft[0], ft[1], l1, l2, sd).knee;
    return { sd, hp, knee, foot: ft };
  });
  for (const lg of legs) {
    limb(ctx, [lg.hp, lg.knee], legW, thighC, ow);
    limb(ctx, [lg.knee, lg.foot], legW * 0.9, shinC, ow);
    rrect(ctx, lg.foot[0] - footLen * 0.32 + lg.sd * footLen * 0.08, lg.foot[1] - footH * 0.4, footLen * 0.64, footH * 1.6, footH * 0.7); paint(ctx, P.shoes, ow);
  }
  if (P.outfit === "salwar") for (const lg of legs) { const m = [(lg.knee[0] + lg.foot[0]) / 2, (lg.knee[1] + lg.foot[1]) / 2]; limb(ctx, [lg.knee, m], legW * 1.4, P.bottom, ow); }

  // --- ghaghra/saree/kurta ka neeche ka hissa
  if (longSkirt(P.outfit) || kneeSkirt(P.outfit) || P.outfit === "dhoti") {
    const col = P.outfit === "salwar" || P.outfit === "kurta" ? P.top : P.bottom;
    let hemY, minX, maxX;
    if (longSkirt(P.outfit)) { hemY = Math.max(legs[0].foot[1], legs[1].foot[1]) - footH * 0.3; minX = Math.min(legs[0].foot[0], legs[0].knee[0]) - legW * 0.6; maxX = Math.max(legs[1].foot[0], legs[1].knee[0]) + legW * 0.6; }
    else { const k = P.outfit === "kurta" ? 0.55 : P.outfit === "dhoti" ? 0.8 : 0.62; hemY = Math.min(-footH, hipY + L * k); minX = Math.min(-hw * 0.6, legs[0].knee[0] - legW * 0.7); maxX = Math.max(hw * 0.6, legs[1].knee[0] + legW * 0.7); }
    const wt = hw * 0.5;
    ctx.beginPath(); ctx.moveTo(-wt, hipY - L * 0.06); ctx.lineTo(wt, hipY - L * 0.06);
    ctx.quadraticCurveTo(maxX, (hipY + hemY) / 2, maxX, hemY);
    ctx.quadraticCurveTo(0, hemY + footH * 0.8, minX, hemY);
    ctx.quadraticCurveTo(minX, (hipY + hemY) / 2, -wt, hipY - L * 0.06); ctx.closePath();
    paint(ctx, col, ow);
    if (P.outfit === "saree") { ctx.strokeStyle = P.extra; ctx.lineWidth = footH * 0.7; ctx.beginPath(); ctx.moveTo(minX + 2, hemY - footH * 0.4); ctx.quadraticCurveTo(0, hemY + footH * 0.3, maxX - 2, hemY - footH * 0.4); ctx.stroke(); }
  }

  // --- dhad (lean ke saath ghoomta)
  const tl = hipY0 - shY0;  // dhad ki lambai (positive)
  const sh = [hip[0] + Math.sin(pose.lean) * tl, hip[1] - Math.cos(pose.lean) * tl];
  const topCol = P.outfit === "saree" ? P.extra : P.top;
  ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(pose.lean);
  if (P.hair.style === "long") { rrect(ctx, -r * 1.0, -tl - r * 0.2, r * 2.0, r * 1.7, r * 0.5); paint(ctx, P.hair.color, ow); }
  const botY = P.outfit === "saree" ? -L * 0.13 : L * 0.05;
  ctx.beginPath();
  ctx.moveTo(-sw * 0.5, -tl + sw * 0.18); ctx.quadraticCurveTo(-sw * 0.5, -tl - sw * 0.06, -sw * 0.25, -tl - sw * 0.08);
  ctx.lineTo(sw * 0.25, -tl - sw * 0.08); ctx.quadraticCurveTo(sw * 0.5, -tl - sw * 0.06, sw * 0.5, -tl + sw * 0.18);
  ctx.lineTo(hw * 0.5, botY); ctx.lineTo(-hw * 0.5, botY); ctx.closePath(); paint(ctx, topCol, ow);
  ctx.beginPath(); ctx.moveTo(-sw * 0.14, -tl - sw * 0.07); ctx.lineTo(0, -tl + sw * 0.2); ctx.lineTo(sw * 0.14, -tl - sw * 0.07); ctx.closePath(); paint(ctx, P.skin, ow * 0.7);
  if (P.outfit === "saree") {
    rrect(ctx, -hw * 0.48, botY - 1, hw * 0.96, L * 0.12, 2); paint(ctx, P.skin, 0);
    ctx.beginPath(); ctx.moveTo(sw * 0.5, -tl + sw * 0.05); ctx.lineTo(sw * 0.15, -tl - sw * 0.05); ctx.lineTo(-hw * 0.5, botY + L * 0.15); ctx.lineTo(-hw * 0.1, botY + L * 0.15); ctx.closePath(); paint(ctx, P.bottom, ow);
  }
  if (P.outfit === "salwar") { ctx.beginPath(); ctx.moveTo(-sw * 0.5, -tl); ctx.quadraticCurveTo(0, -tl + sw * 0.55, sw * 0.5, -tl); ctx.lineTo(sw * 0.56, -tl + sw * 0.5); ctx.quadraticCurveTo(0, -tl + sw * 0.95, -sw * 0.56, -tl + sw * 0.5); ctx.closePath(); paint(ctx, P.extra, ow); }
  if (["shirt_pants", "tshirt_jeans", "kurti_jeans", "tshirt_shorts", "school_m"].includes(P.outfit)) { ctx.fillStyle = shade(P.bottom, -0.35); ctx.fillRect(-hw * 0.5, 0, hw, L * 0.045); }
  if (["shirt_pants", "school_m", "school_f"].includes(P.outfit)) { ctx.fillStyle = shade(topCol, -0.3); for (let i = 0; i < 3; i++) { ellipse(ctx, 0, -tl + sw * 0.35 + i * L * 0.12, ow * 0.9, ow * 0.9); ctx.fill(); } }
  ctx.restore();

  // --- sir: base engine ka chehra (clip karke) — wahi kirdaar
  const neck = sh;
  const look = pose.expr ? { ...P, expression: pose.expr } : P;
  const tt = pose.eyes ? 0.05 - (P.blink || 0) : t;
  ctx.save(); ctx.translate(neck[0], neck[1]); ctx.rotate(pose.lean + pose.tilt);
  ctx.beginPath(); ctx.rect(-H, -H * 2, H * 2, H * 2 - sw * 0.085); ctx.clip();
  drawPerson(ctx, look, 0, H * B.sh, H, { mode: "stand", dir: 1, t: tt, talking: pose.talk && !pose.eyes, shadow: 0 });
  ctx.restore();

  // --- haath (FK: kandha kon + kohni kon)
  const ls = longSleeve(P.outfit);
  const hands = [];
  for (const sd of [-1, 1]) {
    const [a, e] = sd < 0 ? pose.la : pose.ra;
    const px = sd * sw * 0.46, py = sw * 0.12, cl = Math.cos(pose.lean), sl = Math.sin(pose.lean);
    const sp = [sh[0] + px * cl - py * sl, sh[1] + px * sl + py * cl];
    const a1 = sd * a + pose.lean, a2 = sd * (a + e) + pose.lean;
    const el = [sp[0] + Math.sin(a1) * ua, sp[1] + Math.cos(a1) * ua];
    const hd = [el[0] + Math.sin(a2) * fa, el[1] + Math.cos(a2) * fa];
    limb(ctx, [sp, el], armW, ls ? topCol : P.skin, ow);
    limb(ctx, [el, hd], armW * 0.9, ls ? topCol : P.skin, ow);
    if (!ls) limb(ctx, [sp, [(sp[0] + el[0]) / 2, (sp[1] + el[1]) / 2]], armW * 1.3, topCol, ow);
    ellipse(ctx, hd[0], hd[1], H * 0.03, H * 0.033); paint(ctx, P.skin, ow);
    hands.push(hd);
  }
  // --- haath me cheez
  if (pose.prop === "box") { const c = [(hands[0][0] + hands[1][0]) / 2, Math.min(hands[0][1], hands[1][1]) - H * 0.09]; rrect(ctx, c[0] - H * 0.13, c[1] - H * 0.07, H * 0.26, H * 0.15, 3); paint(ctx, "#c8945a", ow); ctx.strokeStyle = "#8a5a34"; ctx.lineWidth = ow; ctx.beginPath(); ctx.moveTo(c[0], c[1] - H * 0.07); ctx.lineTo(c[0], c[1] + H * 0.08); ctx.stroke(); }
  if (pose.prop === "phone") { const h = hands[1]; rrect(ctx, h[0] - H * 0.015, h[1] - H * 0.05, H * 0.03, H * 0.06, 3); paint(ctx, "#222831", ow * 0.7); }
  if (pose.prop === "roti") { const h = hands[1]; ellipse(ctx, h[0] + H * 0.02, h[1] - H * 0.01, H * 0.04, H * 0.035); paint(ctx, "#e3b067", ow * 0.7); }
  // --- aansu (gravity se girte)
  const headC = [neck[0] + Math.sin(pose.lean + pose.tilt) * (H - r - H * B.sh), neck[1] - Math.cos(pose.lean + pose.tilt) * (H - r - H * B.sh)];
  if (pose.tears) {
    const ppm = H / (P.heightM || 1.6);
    for (let k = 0; k < 4; k++) {
      const a = (t + k * 0.21) % 0.85, sd = k % 2 ? 1 : -1;
      const dy = 0.5 * G * a * a * ppm * 0.5;
      ctx.fillStyle = `rgba(120,190,255,${1 - a / 0.85})`;
      ellipse(ctx, headC[0] + sd * r * 0.42, headC[1] + r * 0.2 + dy, H * 0.009, H * 0.014); ctx.fill();
    }
  }
  ctx.restore();

  // --- screen space: Zzz, phenki gend
  if (pose.zzz) {
    for (let k = 0; k < 3; k++) {
      const a = (t * 0.5 + k / 3) % 1;
      ctx.save(); ctx.globalAlpha = Math.sin(Math.PI * a); ctx.fillStyle = "#e8eefc"; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2;
      ctx.font = `bold ${Math.round(H * (0.06 + a * 0.06))}px sans-serif`;
      const zx = x + Math.sign(pose.rot || 1) * H * 0.75 + a * H * 0.2 + Math.sin(a * 6) * H * 0.03, zy = y - H * 0.3 - a * H * 0.45;
      ctx.strokeText("Z", zx, zy); ctx.fillText("Z", zx, zy); ctx.restore();
    }
  }
  if (pose.ball !== null && pose.ball !== undefined) {
    // gend: v = 7 m/s, 40° — parabola, phir zameen par uchhalti (restitution 0.6)
    const ppm = H / (P.heightM || 1.6), dir = o.dir || 1;
    const v = 7, th = 0.7, vx = Math.cos(th) * v, vy = Math.sin(th) * v;
    const h0 = 1.75;                                    // haath ki unchai (m)
    const tt2 = pose.ball;
    // pehle neeche tak girna (h0 se), phir uchhal
    const tHit = (vy + Math.sqrt(vy * vy + 2 * G * h0)) / G;
    let bx, by;
    if (tt2 < tHit) { bx = vx * tt2; by = h0 + vy * tt2 - 0.5 * G * tt2 * tt2; }
    else { const vImp = Math.abs(vy - G * tHit) * 0.6; const b = bounce(tt2 - tHit, vImp, 0.6); bx = vx * tHit + vx * 0.8 * (tt2 - tHit); by = b.y; }
    const bxp = x + dir * bx * ppm, byp = y - by * ppm;
    softShadow(ctx, bxp, y, H * 0.03, H * 0.008, 0.25);
    ellipse(ctx, bxp, byp - H * 0.025, H * 0.025, H * 0.025); paint(ctx, "#e2523b", ow);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = ow * 0.8; ctx.beginPath(); ctx.arc(bxp, byp - H * 0.025, H * 0.016, 0, Math.PI); ctx.stroke();
  }
}

// ---------- timeline: kirdaar ek ke baad ek kaam kare ----------
// actions: [{do:"walk", toX:800}, {do:"wave", dur:2}, {do:"jump"}, {do:"walk", toX:200, speed:1.5}, {do:"sleep"}]
// returns segments with start time + start x (chaal ki doori nikaal ke)
export function planTimeline(list, x0, pxPerM, walkMs, runMs, dir0 = 1) {
  const segs = []; let t = 0, x = x0, dir = dir0;
  for (const a of list) {
    const act = a.do || a.action || "stand";
    if (act === "walk" || act === "run") {
      const sp = (a.speed || (act === "run" ? runMs : walkMs)) * pxPerM;
      const to = a.toX ?? x + (a.dir || dir) * sp * (a.dur || 3);
      dir = to >= x ? 1 : -1;
      const dur = Math.abs(to - x) / sp;
      segs.push({ act, t0: t, dur, x0: x, x1: to, dir, sp });
      t += dur; x = to;
    } else {
      const dur = a.dur ?? defaultDur(act);
      if (a.face) dir = a.face;
      segs.push({ act, t0: t, dur, x0: x, x1: x, dir, style: a.style, expression: a.expression });
      t += dur;
    }
  }
  return segs;
}
export function segmentAt(segs, t) {
  if (!segs.length) return null;
  for (let i = segs.length - 1; i >= 0; i--) if (t >= segs[i].t0) return { seg: segs[i], prev: segs[i - 1] || null, u: t - segs[i].t0, last: i === segs.length - 1 };
  return { seg: segs[0], prev: null, u: 0, last: false };
}
