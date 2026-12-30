// PLUS — 2D physics: asli formule, andaaze nahi. Sab "closed form" ya fixed-step,
// isliye har frame alag se bhi banao to wahi nateeja (render deterministic rahe).
export const G = 9.81;            // m/s²

// --- feka hua cheez (projectile) bina hawa ---
export function ballistic(t, v0x, v0y, g = G) {
  return { x: v0x * t, y: v0y * t - 0.5 * g * t * t, vy: v0y - g * t };
}

// --- hawa ka rukawat (linear drag k) + gravity: exact hal ---
// x(t) = (v0 - a/k)(1-e^{-kt})/k + a t/k ,  a = bahari tvaran (gravity/hawa)
export function dragMotion(t, v0, a, k) {
  if (k < 1e-6) return v0 * t + 0.5 * a * t * t;
  const e = Math.exp(-k * t);
  return (v0 - a / k) * (1 - e) / k + (a / k) * t;
}
export function dragVel(t, v0, a, k) {
  if (k < 1e-6) return v0 + a * t;
  return a / k + (v0 - a / k) * Math.exp(-k * t);
}
// girne ki antim raftaar: barish ~9 m/s, barf ~1 m/s
export const terminalVel = (g, k) => g / k;

// --- uchhalti gend: har tappe par energy kam (restitution e) ---
export function bounce(t, v0y, e = 0.55, g = G) {
  let tt = t, v = v0y, y0 = 0, n = 0;
  while (n < 12) {
    const flight = (2 * v) / g;
    if (tt <= flight || v < 0.15) {
      if (v < 0.15) return { y: 0, rest: true, bounces: n };
      return { y: y0 + v * tt - 0.5 * g * tt * tt, rest: false, bounces: n };
    }
    tt -= flight; v *= e; n++;
  }
  return { y: 0, rest: true, bounces: n };
}

// --- spring-damper (ghutno ka dhakka, ped ka jhoolna, poonchh) ---
// x(t) = A e^{-ζωt} cos(ω_d t)
export function springDecay(t, A, freqHz = 2, zeta = 0.25) {
  if (t < 0) return 0;
  const w = 2 * Math.PI * freqHz, wd = w * Math.sqrt(Math.max(0.0001, 1 - zeta * zeta));
  return A * Math.exp(-zeta * w * t) * Math.cos(wd * t);
}

// --- pendulum (chhota kon): T = 2π√(L/g) ---
export function pendulum(t, L = 1, amp = 0.2, damp = 0) {
  const w = Math.sqrt(G / Math.max(0.05, L));
  return amp * Math.exp(-damp * t) * Math.cos(w * t);
}

// --- girta hua khamba / insaan (rigid rod pivot on feet) ---
// θ'' = (3g / 2L) sin θ  -> fixed-step RK nahi, semi-implicit Euler 1/480s (stable, deterministic)
export function topple(t, Lm = 1.6, theta0 = 0.06, w0 = 0.6) {
  const k = (3 * G) / (2 * Lm);
  let th = theta0, w = w0; const dt = 1 / 480;
  const steps = Math.min(4000, Math.floor(Math.max(0, t) / dt));
  let landedAt = -1;
  for (let i = 0; i < steps; i++) {
    w += k * Math.sin(th) * dt; th += w * dt;
    if (th >= Math.PI / 2) { th = Math.PI / 2; landedAt = i * dt; break; }
  }
  if (landedAt >= 0) {
    // zameen par lagkar halka rebound (spring)
    th = Math.PI / 2 - Math.abs(springDecay(t - landedAt, 0.12, 4, 0.45));
  }
  return { theta: th, landed: landedAt >= 0, landedAt };
}

// --- jump: jhukna -> uchhaal -> hawa -> utarna (squash) ---
// heightM = kitna ooncha (m). return: lift (m), crouch (0..1), phase
export function jumpProfile(t, heightM = 0.45) {
  const v0 = Math.sqrt(2 * G * heightM), air = (2 * v0) / G;
  const prep = 0.22, land = 0.28;
  if (t < prep) return { lift: 0, crouch: Math.sin((t / prep) * Math.PI / 2), phase: "prep", air };
  const ta = t - prep;
  if (ta < air) return { lift: v0 * ta - 0.5 * G * ta * ta, crouch: Math.max(0, 1 - ta / 0.08) * 0.6, phase: "air", u: ta / air, air };
  const tl = ta - air;
  if (tl < land) return { lift: 0, crouch: Math.max(0, springDecay(tl, 0.9, 3, 0.55)), phase: "land", air };
  return { lift: 0, crouch: 0, phase: "done", air };
}
export const jumpDuration = (h = 0.45) => 0.22 + (2 * Math.sqrt(2 * G * h)) / G + 0.28;

// --- hawa ke jhonke (gust): smooth noise ---
export function gust(t, seed = 0) {
  return 0.55 + 0.25 * Math.sin(t * 0.7 + seed) + 0.15 * Math.sin(t * 1.9 + seed * 2.3) + 0.05 * Math.sin(t * 5.3 + seed * 0.7);
}
// ped/tana hawa me: drag ∝ v² , jhukav = C·v² (spring ki tarah sambhalta hai)
export function windLean(windMs, t, seed = 0, stiffness = 1) {
  const v = windMs * gust(t, seed);
  return Math.min(0.35, (0.0018 * v * v) / stiffness) + Math.sin(t * 2.4 + seed) * 0.004 * windMs / stiffness;
}

// --- deterministic hash noise ---
export function hash01(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
export function noise1(x) { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return hash01(i) * (1 - s) + hash01(i + 1) * s; }

// ===== UPGRADE (30 Dec 2026): collision, angular, wind =====

// --- 1D takkar (collision) with restitution e: momentum + energy ---
// m1 v1 + m2 v2 = m1 v1' + m2 v2' ;  v1' - v2' = -e (v1 - v2)
export function collide(m1, v1, m2, v2, e = 1) {
  const M = m1 + m2;
  const v1n = (m1 * v1 + m2 * v2 - m2 * e * (v1 - v2)) / M;
  const v2n = (m1 * v1 + m2 * v2 + m1 * e * (v1 - v2)) / M;
  return { v1: v1n, v2: v2n };
}

// --- angular motion (torque se) ---
// alpha = tau / I ;  omega(t) = w0 + alpha t ;  theta(t) = th0 + w0 t + 0.5 alpha t^2
export function angular(t, tau, I = 1, w0 = 0, th0 = 0) {
  const alpha = tau / Math.max(1e-9, I);
  return { theta: th0 + w0 * t + 0.5 * alpha * t * t, omega: w0 + alpha * t, alpha };
}

// --- hawa (wind) ke saath drag: relative velocity se ---
// dv/dt = a - k (v - vw)  ->  v(t) = vw + (v0 - vw) e^{-kt} + (a/k)(1 - e^{-kt})
// x(t) = vw t + (v0 - vw)(1 - e^{-kt})/k + (a/k)(t - (1 - e^{-kt})/k)
export function dragWind(t, v0, a, k, vw = 0) {
  const rel = v0 - vw;
  if (k < 1e-6) return vw * t + rel * t + 0.5 * a * t * t;
  const e = Math.exp(-k * t);
  return vw * t + (rel * (1 - e)) / k + (a / k) * (t - (1 - e) / k);
}
export function dragWindVel(t, v0, a, k, vw = 0) {
  const rel = v0 - vw;
  if (k < 1e-6) return vw + rel + a * t;
  const e = Math.exp(-k * t);
  return vw + rel * e + (a / k) * (1 - e);
}

// --- momentum / kinetic energy / potential energy ---
export const momentum = (m, v) => m * v;
export const ke = (m, v) => 0.5 * m * v * v;
export const pe = (m, h, g = G) => m * g * h;
