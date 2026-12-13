// PHYSICS — ek hi sach. Python `tools/physics_core.py` ka mirror (signature bilkul same).
// Pehle do jagah physics thi: yahan hardcoded, wahan tested-par-unused. Ab ek.
// `tools/check_physics_parity.py` dono ko milata hai — drift = CI fail.

export const C = 343;          // hawa me aawaz (m/s, 20C)
export const G = 9.81;

/** speed = stride / interval -> interval = stride / speed */
export const stepInterval = (speedMps = 1.2, strideM = 0.72) =>
  Math.max(0.28, strideM / Math.max(0.2, speedMps));

/** Lambi taang = tez chaal */
export const stepSpeedFromHeight = (heightM = 1.65) => 1.1 + 0.22 * (heightM - 1.55);

/** Inverse distance law: 1 m par 1.0, 2 m par 0.5, 10 m par 0.1 */
export const distanceGain = (distM, refM = 1.0) => refM / Math.max(0.3, distM);

/** Doori ke saath HF katti hai. 1 m ~ 20 kHz, 50 m ~ 5 kHz */
export const airCutoffHz = (distM) => Math.min(19500.0, 20000.0 / (1.0 + 0.155 * Math.max(0.3, distM)));

/** Disha — x daayein, y aage */
export const azimuthDeg = (dx, dy) => (Math.atan2(dx, dy) * 180) / Math.PI;

/** Equal-power pan: -90 = poora baayein, 0 = beech, +90 = poora daayein */
export const panGains = (azDeg) => {
  const th = (Math.max(-90.0, Math.min(90.0, azDeg)) * Math.PI) / 180;
  const g = ((Math.sin(th) + 1.0) * Math.PI) / 4.0;
  return [Math.cos(g), Math.sin(g)];
};

/** Sabine: RT60 = 0.161 * V / (S * alpha) */
export const rt60 = (volumeM3, surfaceM2, absorption = 0.25) =>
  (0.161 * Math.max(1.0, volumeM3)) / Math.max(1.0, surfaceM2 * absorption);

/** Zameen ka material -> kadam ki awaaz ka band (Hz) */
export const GROUND_BAND = {
  mitti: 613, patthar: 4466, patte: 8079, ghaas: 1945,
  lakdi: 1027, keechad: 507, kankad: 3198, simenti: 2600,
};
