// Unique IDs — crypto se, warna fallback
export function makeId(prefix = "id") {
  const rnd = (globalThis.crypto && crypto.randomUUID)
    ? crypto.randomUUID().replace(/-/g, "").slice(0, 16)
    : Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  return `${prefix}_${rnd}`;
}

export function isId(v) {
  return typeof v === "string" && /^[a-z]+_[a-z0-9]{6,}$/i.test(v);
}
