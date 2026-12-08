import { clamp, lerp, smoothstep, easeInOut } from "../../utils/math.js";

export const EASINGS = {
  linear: (t) => clamp(t, 0, 1),
  smooth: smoothstep,
  easeInOut,
  easeIn: (t) => { const u = clamp(t, 0, 1); return u * u; },
  easeOut: (t) => { const u = clamp(t, 0, 1); return 1 - (1 - u) * (1 - u); },
  step: (t) => (t >= 1 ? 1 : 0),
};

export function interpNumber(a, b, t, easing = "smooth") {
  const e = EASINGS[easing] || EASINGS.smooth;
  return lerp(a, b, e(t));
}

// keyframes: [{frame, value, easing}] — frame ke hisaab se value
export function sampleKeyframes(keys, frame) {
  if (!keys || !keys.length) return null;
  const sorted = [...keys].sort((x, y) => x.frame - y.frame);
  if (frame <= sorted[0].frame) return sorted[0].value;
  if (frame >= sorted[sorted.length - 1].frame) return sorted[sorted.length - 1].value;
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i], b = sorted[i + 1];
    if (frame >= a.frame && frame <= b.frame) {
      const span = b.frame - a.frame || 1;
      const t = (frame - a.frame) / span;
      return interpNumber(a.value, b.value, t, b.easing || a.easing || "smooth");
    }
  }
  return sorted[sorted.length - 1].value;
}
