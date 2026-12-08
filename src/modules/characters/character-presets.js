// Body templates + appearance options — pure data, koi draw code nahi
export const BODY_TEMPLATES = {
  child_standard: { headUnits: 5.0, shoulderW: 0.85, hipW: 0.7, legLen: 1.05 },
  teen_standard:  { headUnits: 6.0, shoulderW: 0.95, hipW: 0.78, legLen: 1.22 },
  adult_standard: { headUnits: 6.8, shoulderW: 1.05, hipW: 0.82, legLen: 1.32 },
  elder_standard: { headUnits: 6.4, shoulderW: 0.98, hipW: 0.8, legLen: 1.22 },
};

export const SKINS = {
  skin_01: "#f2c9a6", skin_02: "#e8b48c", skin_03: "#d29b74",
  skin_04: "#b87c52", skin_05: "#8d5a38", skin_06: "#5f3a24",
};

export const HAIRS = {
  hair_01: { color: "#1b1410", style: "short" },
  hair_02: { color: "#2b1d14", style: "bun" },
  hair_03: { color: "#3a2418", style: "long" },
  hair_04: { color: "#4a4a4a", style: "grey_short" },
  hair_05: { color: "#0e0b09", style: "bald_edge" },
};

export const EYES = {
  eyes_01: { iris: "#3a2418", size: 1.0 },
  eyes_02: { iris: "#2a4a6a", size: 1.1 },
  eyes_03: { iris: "#1a1a1a", size: 0.95 },
};

export const EXPRESSIONS = {
  neutral: { brow: 0, mouth: "line", eyeOpen: 1.0 },
  smile:   { brow: 0.1, mouth: "smile", eyeOpen: 0.9 },
  sad:     { brow: -0.25, mouth: "frown", eyeOpen: 0.8 },
  angry:   { brow: 0.35, mouth: "flat", eyeOpen: 1.05 },
  scared:  { brow: -0.15, mouth: "open", eyeOpen: 1.25 },
  surprise:{ brow: 0.3, mouth: "open", eyeOpen: 1.3 },
};

export function presetNames() {
  return { bodies: Object.keys(BODY_TEMPLATES), skins: Object.keys(SKINS),
           hairs: Object.keys(HAIRS), eyes: Object.keys(EYES),
           expressions: Object.keys(EXPRESSIONS) };
}
