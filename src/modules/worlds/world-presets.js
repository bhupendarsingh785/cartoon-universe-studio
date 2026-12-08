// Duniya / jagah — background layers + mausam
export const WORLDS = {
  village:  { label: "गाँव",     sky: ["#1b2c46", "#2b415e"], ground: "#2a3242", far: "#141d2c", mid: "#0e1520", fog: 0.30, water: false },
  city:     { label: "शहर",      sky: ["#1a1e2e", "#2e3448"], ground: "#3a3a44", far: "#22283a", mid: "#161c2a", fog: 0.22, water: false },
  forest:   { label: "जंगल",     sky: ["#16261e", "#22382c"], ground: "#1e2a24", far: "#12211a", mid: "#0b1510", fog: 0.42, water: false },
  river:    { label: "नदी",      sky: ["#3a5a7a", "#7a9ab8"], ground: "#4a5a4a", far: "#5a7a8a", mid: "#3a4a44", fog: 0.26, water: true },
  mountain: { label: "पहाड़",    sky: ["#2a3a5a", "#6a8ab0"], ground: "#4a4a52", far: "#5a6a7a", mid: "#3a4452", fog: 0.34, water: false },
  desert:   { label: "रेगिस्तान", sky: ["#4a3a2a", "#a88858"], ground: "#b8a070", far: "#8a7050", mid: "#6a5538", fog: 0.20, water: false },
  beach:    { label: "समुद्र",   sky: ["#2a4a6a", "#7ab0d0"], ground: "#c8b890", far: "#4a7a9a", mid: "#3a6a7a", fog: 0.18, water: true },
  night_village: { label: "रात का गाँव", sky: ["#0b1024", "#1b2c46"], ground: "#0a1018", far: "#141d2c", mid: "#0e1520", fog: 0.34, water: false },
  room:     { label: "कमरा",     sky: ["#1a2028", "#2a3038"], ground: "#2a2f38", far: "#3a4048", mid: "#2a3038", fog: 0.10, water: false },
  school:   { label: "स्कूल",    sky: ["#2a3a5a", "#5a7aa0"], ground: "#4a5a4a", far: "#3a4a5a", mid: "#2a3a44", fog: 0.16, water: false },
  market:   { label: "बाज़ार",   sky: ["#2a2a3a", "#4a4a5e"], ground: "#3a3a44", far: "#2a2a38", mid: "#1e1e2a", fog: 0.18, water: false },
  hospital: { label: "अस्पताल",  sky: ["#3a4a5a", "#6a7a8a"], ground: "#5a6a6a", far: "#4a5a6a", mid: "#3a4a5a", fog: 0.12, water: false },
};

export function worldNames() { return Object.keys(WORLDS); }
