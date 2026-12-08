// PLUS2 — kirdaar ki timeline: kaam ek ke baad ek, beech ke badlav APNE AAP:
//   baitha hai aur "walk" kaha -> pehle uthega; ulti disha -> pehle mudega; "wave" -> saamne ghoomega (squash-turn)
//   chalna: raftaar 0 se badhti (0.5s), aakhir me dheere rukti (0.6s); kadam ki lambai raftaar ke saath, paanv fisalte nahi
import { standRig, walkRig, seatedRig, lyingRig, sitDownRig, standUpRig, lieDownRig, getUpLyingRig, blendRig, cycleLength, walkSpeed } from "./people2.js";
import { isPosed, defaultDur } from "../../plus/core/actions.js";

const SEAT = { chair: 0.5, bench: 0.5, stool: 0.42, charpai: 0.45, ground: 0 };
const TA = 0.5, TD = 0.6, SQ = 0.3;

export function planTimeline2(list, x0, pxPerM, look, dir0 = 1) {
  const segs = []; let t = 0, x = x0, dir = dir0, posture = "stand", seatM = 0.45, view = "side";
  const push = (s) => { s.t0 = t; s.x0 = s.x0 ?? x; s.x1 = s.x1 ?? s.x0; s.dir = s.dir ?? dir; segs.push(s); t += s.dur; x = s.x1; };
  const ensureStand = () => {
    if (posture === "seated") { push({ act: "stand_up", dur: 1.35, seatM, from: "seated", view: "side" }); posture = "stand"; }
    else if (posture === "ground") { push({ act: "stand_up", dur: 1.35, seatM: 0, from: "ground", view: "side" }); posture = "stand"; }
    else if (posture === "lying") { push({ act: "get_up", dur: 2.25, view: "side" }); posture = "stand"; }
  };
  const turnTo = (d) => { if (d !== dir) { push({ act: "turn", dur: 0.3, dirFrom: dir, dir: d, view: "side" }); dir = d; } };
  for (const a of list) {
    const act = a.do || a.action || "stand";
    if (act === "walk" || act === "run") {
      ensureStand();
      const run = act === "run";
      const vmax = (a.speed || walkSpeed(look, run)) * pxPerM;
      const to = a.toX ?? x + (a.dir || dir) * vmax * (a.dur || 3);
      const d = to >= x ? 1 : -1; turnTo(d);
      const D = Math.abs(to - x);
      let vpk = vmax; if (D < vmax * (TA + TD) / 2) vpk = (2 * D) / (TA + TD);
      const tc = Math.max(0, (D - vpk * (TA + TD) / 2) / vpk);
      const cyc = cycleLength(look, run) * pxPerM;
      push({ act, dur: TA + tc + TD, x0: x, x1: to, dir: d, vmax, vpk, tc, cyc, run, view: "side", endless: a.toX === undefined && !a.dur });
      if (segs[segs.length - 1].endless) segs[segs.length - 1].dur = 9999;
    } else if (act === "sit_down" || act === "sit") {
      if (posture === "stand") {
        const s = a.seat ?? "chair"; seatM = typeof s === "number" ? s : SEAT[s] ?? 0.45;
        push({ act: "sit_down", dur: seatM > 0.05 ? 1.3 : 1.25, seatM, view: "side" }); posture = seatM > 0.05 ? "seated" : "ground";
      }
      if (act === "sit") push({ act: "sit", dur: a.dur ?? 3, seatM, talk: !!a.talk, view: "side" });
    } else if (act === "stand_up" || act === "get_up") { ensureStand(); }
    else if (act === "lie_down" || act === "lie" || act === "sleep") {
      if (posture !== "lying") {
        if (posture === "seated") { push({ act: "stand_up", dur: 1.35, seatM, from: "seated", view: "side" }); posture = "stand"; }
        push({ act: "lie_down", dur: posture === "ground" ? 0.9 : 2.15, fromGround: posture === "ground", view: "side" }); posture = "lying";
      }
      if (act !== "lie_down") push({ act: "lie", dur: a.dur ?? 3, sleep: act === "sleep", view: "side" });
    } else if (act === "turn") { turnTo(-dir); }
    else if (act === "face") { turnTo(a.dir || -dir); }
    else if (act === "talk" || act === "stand") {
      if (posture === "seated" || posture === "ground") { push({ act: "sit", dur: a.dur ?? 3, seatM: posture === "ground" ? 0 : seatM, talk: act === "talk", view: "side" }); continue; }
      ensureStand();
      push({ act: act === "talk" ? "talk" : "stand", dur: a.dur ?? 3, view: a.front ? "front" : "side", expression: a.expression });
    } else if (isPosed(act)) {
      ensureStand();
      push({ act, dur: a.dur ?? defaultDur(act), view: "front", style: a.style, expression: a.expression });
    } else push({ act: "stand", dur: a.dur ?? 2, view: "side" });
  }
  return segs;
}

// chalne ki doori s(u) aur raftaar v(u) — trapezoid (badhna, ek-saar, ghatna)
function walkSD(g, u) {
  const { vpk, tc } = g;
  if (u <= TA) { const s = 0.5 * (vpk / TA) * u * u; return { s, v: (vpk / TA) * u }; }
  if (u <= TA + tc) return { s: 0.5 * vpk * TA + vpk * (u - TA), v: vpk };
  const ud = Math.min(TD, u - TA - tc); const s0 = 0.5 * vpk * TA + vpk * tc;
  return { s: s0 + vpk * ud - 0.5 * (vpk / TD) * ud * ud, v: Math.max(0, vpk - (vpk / TD) * ud) };
}
// kadam ka chakra: cadence = c0·(0.45 + 0.55k) — dheere chalne par kadam kam bhi, chhote bhi (asli jaisa)
function walkPhase(g, u) {
  const c0 = g.vmax / g.cyc, N = 40, du = u / N; let ph = 0;
  for (let i = 0; i < N; i++) { const k = walkSD(g, (i + 0.5) * du).v / g.vmax; ph += c0 * (0.45 + 0.55 * k) * du; }
  return ph;
}

function sidePose(g, u, look, H, t) {
  switch (g.act) {
    case "walk": case "run": {
      const uu = g.endless ? u : Math.min(u, g.dur);
      const { s, v } = g.endless && u > TA ? { s: 0.5 * g.vpk * TA + g.vpk * (u - TA), v: g.vpk } : walkSD(g, uu);
      const k = Math.min(1, v / g.vmax), sig = k / (0.45 + 0.55 * k);
      const ph = g.endless && u > TA ? walkPhase(g, TA) + (g.vmax / g.cyc) * (u - TA) : walkPhase(g, uu);
      return { pose: walkRig(look, H, ph, Math.max(0.0001, sig), g.run), x: g.x0 + g.dir * s };
    }
    case "sit_down": return { pose: sitDownRig(look, H, g.seatM, u, t) };
    case "sit": return { pose: seatedRig(look, H, g.seatM, t), talk: g.talk };
    case "stand_up": return { pose: standUpRig(look, H, g.seatM, u, t) };
    case "lie_down": return { pose: g.fromGround ? lieDownRig(look, H, 1.25 + u, t) : lieDownRig(look, H, u, t) };
    case "lie": return { pose: lyingRig(look, H, t), eyes: g.sleep };
    case "get_up": return { pose: getUpLyingRig(look, H, u, t) };
    case "talk": return { pose: talkRig(look, H, t), talk: true };
    default: return { pose: standRig(look, H, t) };
  }
}
// side me baat karna: ek haath ishaare karta
function talkRig(look, H, t) {
  const R = standRig(look, H, t); const g = Math.sin(t * 2.6) * 0.25 + Math.sin(t * 4.1) * 0.1;
  return { ...R, arms: [{ a: 0.7 + g, e: 1.1 + g * 0.6 }, R.arms[1]], tilt: Math.sin(t * 1.7) * 0.03 };
}

// samay t par: { x, dir, view, pose|front, scaleX, talk, eyes }
export function stateAt2(segs, t, look, H) {
  let i = segs.length - 1; while (i > 0 && t < segs[i].t0) i--;
  const g = segs[i], u = Math.max(0, t - g.t0), prev = segs[i - 1];
  const endOf = (s) => (s.view === "front" ? { front: s.act, fu: s.dur, x: s.x1, dir: s.dir } : { ...sidePose(s, s.dur, look, H, t), x: s.x1, dir: s.dir });
  if (g.act === "turn") {
    const k = Math.min(1, u / g.dur), base = standRig(look, H, t);
    return { x: g.x0, dir: k < 0.5 ? g.dirFrom : g.dir, view: "side", pose: base, scaleX: Math.abs(1 - 2 * k) };
  }
  // saamne/bagal badalna (squash)
  if (prev && prev.view !== g.view && u < SQ) {
    const k = u / SQ;
    if (k < 0.5) { const e = endOf(prev); return { x: g.x0, dir: g.dir, view: prev.view, pose: e.pose, front: e.front, fu: e.fu, scaleX: 1 - 2 * k, talk: e.talk }; }
    const cur = g.view === "front" ? { front: g.act, fu: u } : sidePose(g, u, look, H, t);
    return { x: g.x0, dir: g.dir, view: g.view, pose: cur.pose, front: cur.front, fu: cur.fu, scaleX: 2 * k - 1, talk: cur.talk, expression: g.expression };
  }
  if (g.view === "front") return { x: g.x0, dir: g.dir, view: "front", front: g.act, fu: u, expression: g.expression, style: g.style };
  const cur = sidePose(g, u, look, H, t);
  let pose = cur.pose;
  // pichhle side-kaam se 0.25s me ghul-mil kar badlo (jhatka nahi)
  if (prev && prev.view === "side" && prev.act !== "turn" && u < 0.25 && !["sit_down", "stand_up", "lie_down", "get_up"].includes(g.act)) {
    const e = sidePose(prev, prev.dur, look, H, t); pose = blendRig(e.pose, pose, u / 0.25);
  }
  return { x: cur.x ?? g.x0, dir: g.dir, view: "side", pose, talk: cur.talk, eyes: cur.eyes };
}
export function timelineEnd(segs) { const g = segs[segs.length - 1]; return g ? g.t0 + g.dur : 0; }
