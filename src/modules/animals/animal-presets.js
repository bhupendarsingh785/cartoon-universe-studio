// Jaanwar — shape, rang, size
export const ANIMALS = {
  dog:      { label: "कुत्ता",   size: 0.42, color: "#8a5a3a", belly: "#c89a72", legs: 4, tail: "up",   ears: "floppy" },
  cat:      { label: "बिल्ली",   size: 0.34, color: "#3a3a44", belly: "#6a6a78", legs: 4, tail: "curl", ears: "pointy" },
  cow:      { label: "गाय",     size: 0.80, color: "#e8e2d8", belly: "#f4efe6", legs: 4, tail: "down", ears: "round" },
  buffalo:  { label: "भैंस",    size: 0.85, color: "#2a2a30", belly: "#3a3a42", legs: 4, tail: "down", ears: "round" },
  goat:     { label: "बकरी",    size: 0.48, color: "#b8a890", belly: "#d8ccb8", legs: 4, tail: "up",   ears: "floppy" },
  horse:    { label: "घोड़ा",   size: 0.90, color: "#6b4a2f", belly: "#8a6440", legs: 4, tail: "down", ears: "pointy" },
  wolf:     { label: "भेड़िया", size: 0.60, color: "#4a4a52", belly: "#6a6a72", legs: 4, tail: "down", ears: "pointy" },
  elephant: { label: "हाथी",    size: 1.30, color: "#6a6a70", belly: "#7a7a80", legs: 4, tail: "thin", ears: "huge" },
  monkey:   { label: "बंदर",    size: 0.40, color: "#7a5a3a", belly: "#a88a68", legs: 4, tail: "curl", ears: "round" },
  bird:     { label: "चिड़िया", size: 0.16, color: "#c0392b", belly: "#e8a0a0", legs: 2, tail: "fan",  ears: "none" },
  crow:     { label: "कौआ",     size: 0.20, color: "#16161c", belly: "#26262e", legs: 2, tail: "fan",  ears: "none" },
  bat:      { label: "चमगादड़", size: 0.22, color: "#1a1418", belly: "#2a2228", legs: 2, tail: "none", ears: "pointy", wings: true },
  snake:    { label: "साँप",     size: 0.55, color: "#3a5a3a", belly: "#5a7a5a", legs: 0, tail: "none", ears: "none" },
  fish:     { label: "मछली",    size: 0.22, color: "#4a7a9a", belly: "#8ab8c8", legs: 0, tail: "fin",  ears: "none" },
};
export function animalNames() { return Object.keys(ANIMALS); }
