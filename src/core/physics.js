/**
 * PHYSICS — har motion asli formula se, andaaze se nahi.
 * Insaan ki chaal, jaanwar ki chaal, ped ka jhoolna, paani ki lehar.
 */

export const G = 9.81;          // m/s²
export const C_AIR = 343;       // m/s (20°C)

// ---------- insaan ----------
// Kadam: speed = stride / interval  ->  interval = stride / speed
export function stepInterval(speedMps = 1.2, strideM = 0.72) {
  return Math.max(0.28, strideM / Math.max(0.2, speedMps));
}

// Kadam ki raftaar (steps per minute) — insaan 90-120 chalte hain
export function cadence(speedMps = 1.2, strideM = 0.72) {
  return 60 / stepInterval(speedMps, strideM);
}

// Lambai se chaal ka andaza (lambi taang = tez)
export function speedFromHeight(heightM = 1.65) {
  return 1.05 + 0.24 * (heightM - 1.55);
}

// Umar se chaal (budhe dheere, bachche tez-chhote kadam)
export function speedFromAge(age = 30) {
  if (age < 8) return 0.95;
  if (age < 16) return 1.15;
  if (age < 55) return 1.35;
  if (age < 70) return 1.05;
  return 0.80;
}

// chalne ka phase — 0..1 ek stride
export function walkPhase(t, speedMps = 1.2, strideM = 0.72) {
  return (t / stepInterval(speedMps, strideM)) % 1;
}

// taang ka kon (radian) — aage/peeche jhoolna
export function legSwing(phase, amp = 0.55) {
  return Math.sin(phase * Math.PI * 2) * amp;
}

// ghutna — sirf peeche mudta hai (0 = seedha, + = muda)
export function kneeBend(phase) {
  const p = ((phase % 1) + 1) % 1;
  // swing me ghutna muda, stance me seedha
  return p < 0.6 ? 0.06 * Math.sin(p * Math.PI) : 0.55 * Math.sin(((p - 0.6) / 0.4) * Math.PI);
}

// haath — taang ke ulta
export function armSwing(phase, amp = 0.42) {
  return -Math.sin(phase * Math.PI * 2) * amp;
}

// dhad ka uchhalna — ek stride me DO baar (yeh asli hai, ek baar nahi)
export function hipBob(phase, amp = 2.4) {
  return Math.abs(Math.sin(phase * Math.PI * 2)) * amp;
}

// kandhe ka halka jhoolna (counter-rotation)
export function torsoTwist(phase, amp = 0.05) {
  return Math.sin(phase * Math.PI * 2) * amp;
}

// pair zameen par fisle nahi: scroll = stride / (stance * interval)
export function groundScrollPerStep(strideM = 0.72, stance = 0.6) {
  return strideM / stance;
}

// bolne ka munh — shabd ki raftaar se (Hindi ~4.2 shabd/second)
export function mouthOpen(t, wordsPerSec = 4.2, seed = 0) {
  const f = wordsPerSec;
  const a = Math.sin(t * f * Math.PI * 2 + seed);
  const b = Math.sin(t * f * Math.PI * 2 * 1.7 + seed * 2.1);
  return Math.max(0, (a * 0.7 + b * 0.3) * 0.5 + 0.5);
}

// ---------- jaanwar ----------
// Chaar-pair wale: 4-beat walk (LH, LF, RH, RF) — asli gait
export const QUAD_GAIT = { LH: 0.0, LF: 0.25, RH: 0.5, RF: 0.75 };
export function quadLegPhase(phase, leg) {
  const off = QUAD_GAIT[leg] ?? 0;
  return ((phase + off) % 1 + 1) % 1;
}
export function quadLegAngle(phase, leg, amp = 0.45) {
  return Math.sin(quadLegPhase(phase, leg) * Math.PI * 2) * amp;
}

// Chalne ki raftaar jaanwar ke size se (bada = dheema kadam, lamba)
export function animalSpeed(size = 0.5) {
  // chhote jaanwar tez kadam, bade dheeme
  return Math.max(0.6, 2.2 - size * 1.3);
}

// Puchh ka jhoolna — peeche lag kar aata hai (lag)
export function tailSway(t, lag = 0.18, amp = 0.28) {
  return Math.sin((t - lag) * Math.PI * 2 * 0.9) * amp;
}

// Chidiya ka fudakna (hop) — dono pair saath
export function birdHop(phase) {
  const p = phase % 1;
  return p < 0.5 ? Math.sin(p * 2 * Math.PI) * 0.35 : 0;
}

// Saanp ka rerna — sinusoidal body
export function snakeWave(t, amp = 0.22, freq = 1.6) {
  return Math.sin(t * freq * Math.PI * 2) * amp;
}

// ---------- ped / paudhe ----------
// Hawa se jhoolna — pendulum, chhota ped tez, bada dheema
export function swayAngle(t, windMps = 2.0, heightM = 6) {
  const natural = Math.sqrt(G / Math.max(0.5, heightM));   // pendulum frequency
  const force = Math.min(1, windMps / 8);
  return Math.sin(t * natural) * force * 0.09;
}

// ---------- paani ----------
export function waterRipple(t, x, wavelength = 1.6, amp = 0.03) {
  return Math.sin((x / wavelength) * Math.PI * 2 + t * 2.1) * amp;
}

// ---------- awaaz (duri/disha) ----------
export function soundDelayMs(distanceM = 1) { return (distanceM / C_AIR) * 1000; }
export function soundGain(distanceM = 1, ref = 1) { return ref / Math.max(0.3, distanceM); }
export function panFromAzimuth(deg = 0) {
  const th = (Math.max(-90, Math.min(90, deg)) * Math.PI) / 180;
  const g = (Math.sin(th) + 1) * Math.PI / 4;
  return { left: Math.cos(g), right: Math.sin(g) };
}

// ---------- jaanch ----------
export function physicsReport() {
  return {
    human: {
      "1.2 m/s par kadam": `${stepInterval(1.2).toFixed(2)} s`,
      "cadence": `${cadence(1.2).toFixed(0)} steps/min`,
      "1.65 m aadmi ki chaal": `${speedFromHeight(1.65).toFixed(2)} m/s`,
      "budha (75 saal)": `${speedFromAge(75).toFixed(2)} m/s`,
    },
    animal: {
      "kutta (0.42)": `${animalSpeed(0.42).toFixed(2)} m/s`,
      "hathi (1.3)": `${animalSpeed(1.3).toFixed(2)} m/s`,
      "4-beat gait": "LH 0 · LF 0.25 · RH 0.5 · RF 0.75",
    },
    sound: {
      "10 m doori": `${soundDelayMs(10).toFixed(1)} ms deri, gain ${soundGain(10).toFixed(3)}`,
      "90° daayein": JSON.stringify(panFromAzimuth(90)),
    },
  };
}
