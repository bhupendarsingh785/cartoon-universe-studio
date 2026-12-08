// Gaadi, ped, paudhe, saman — scene ke props
export const PROPS = {
  // gaadiyan
  car:        { label: "कार",      group: "vehicle", w: 190, h: 80,  color: "#c0392b" },
  bike:       { label: "बाइक",     group: "vehicle", w: 90,  h: 60,  color: "#2a2a30" },
  bus:        { label: "बस",       group: "vehicle", w: 300, h: 130, color: "#e8a020" },
  truck:      { label: "ट्रक",     group: "vehicle", w: 280, h: 140, color: "#3a6a8a" },
  train:      { label: "ट्रेन",    group: "vehicle", w: 520, h: 160, color: "#4a5a6a" },
  bullock_cart:{label: "बैलगाड़ी", group: "vehicle", w: 200, h: 100, color: "#8a6a48" },
  cycle:      { label: "साइकिल",   group: "vehicle", w: 100, h: 70,  color: "#3a4a5a" },
  boat:       { label: "नाव",      group: "vehicle", w: 220, h: 70,  color: "#7a5a3a" },
  // ped-paudhe
  tree_big:   { label: "बड़ा पेड़", group: "plant", w: 220, h: 380, color: "#2a4a2a", trunk: "#4a3524" },
  tree_small: { label: "छोटा पेड़", group: "plant", w: 130, h: 200, color: "#2f5230", trunk: "#4a3524" },
  palm:       { label: "ताड़",     group: "plant", w: 150, h: 340, color: "#3a6a3a", trunk: "#6a5030" },
  bush:       { label: "झाड़ी",    group: "plant", w: 120, h: 80,  color: "#2a5a32" },
  grass:      { label: "घास",      group: "plant", w: 90,  h: 40,  color: "#3a6a3a" },
  flower:     { label: "फूल",      group: "plant", w: 40,  h: 50,  color: "#c0392b" },
  // saman
  bench:      { label: "बेंच",     group: "furniture", w: 140, h: 60, color: "#6a4a2a" },
  chair:      { label: "कुर्सी",    group: "furniture", w: 70,  h: 90, color: "#5a4a3a" },
  table:      { label: "मेज़",      group: "furniture", w: 150, h: 80, color: "#6a5038" },
  lamp:       { label: "लैंप",     group: "furniture", w: 50,  h: 140, color: "#3a3a44", glow: "#ffd9a0" },
  well:       { label: "कुआँ",      group: "structure", w: 130, h: 110, color: "#7a7a78" },
  fence:      { label: "बाड़",     group: "structure", w: 200, h: 70, color: "#6a5038" },
  signboard:  { label: "साइनबोर्ड", group: "structure", w: 120, h: 110, color: "#d8c8a0" },
};

export const GROUPS = ["vehicle", "plant", "furniture", "structure"];
export function propNames() { return Object.keys(PROPS); }
export function propsByGroup(g) {
  return Object.entries(PROPS).filter(([, v]) => v.group === g).map(([k]) => k);
}
