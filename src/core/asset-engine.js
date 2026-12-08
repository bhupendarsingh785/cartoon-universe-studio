import { invalid } from "../utils/errors.js";

// Asset packs lazy load — sirf zaroorat par memory me
export function createAssetEngine({ bus }) {
  const packs = new Map();       // packId -> { manifest, loaded: Map(name->value) }
  const cache = new Map();
  let bytesUsed = 0;
  const LIMIT = 96 * 1024 * 1024; // 96 MB — 2GB phone ke liye safe

  function registerPack(manifest) {
    if (!manifest || !manifest.id) throw invalid("manifest.id chahiye");
    if (!Array.isArray(manifest.assets)) throw invalid("manifest.assets array chahiye");
    packs.set(manifest.id, { manifest, loaded: new Map() });
    bus.emit("asset:pack-registered", { id: manifest.id, count: manifest.assets.length });
    return manifest.id;
  }

  function listPacks() {
    return [...packs.values()].map((p) => ({
      id: p.manifest.id, name: p.manifest.name || p.manifest.id,
      assets: p.manifest.assets.length, loaded: p.loaded.size,
    }));
  }

  function findEntry(packId, name) {
    const p = packs.get(packId);
    if (!p) throw invalid(`pack nahi mila: ${packId}`);
    return p.manifest.assets.find((a) => a.name === name) || null;
  }

  async function get(packId, name) {
    const key = `${packId}/${name}`;
    if (cache.has(key)) return cache.get(key);
    const p = packs.get(packId);
    if (!p) throw invalid(`pack nahi mila: ${packId}`);
    if (p.loaded.has(name)) return p.loaded.get(name);

    const entry = findEntry(packId, name);
    if (!entry) throw invalid(`asset nahi mila: ${key}`);
    const value = entry.data ?? null;   // pack JSON me hi data hai (offline)
    const size = entry.bytes || 0;
    if (bytesUsed + size > LIMIT) evict(size);
    p.loaded.set(name, value);
    cache.set(key, value);
    bytesUsed += size;
    bus.emit("asset:loaded", { key, bytes: size });
    return value;
  }

  function evict(need) {
    // sabse purana pehle (LRU-ish)
    while (bytesUsed + need > LIMIT && cache.size) {
      const firstKey = cache.keys().next().value;
      cache.delete(firstKey);
      const [pid, nm] = firstKey.split("/");
      const p = packs.get(pid);
      if (p) p.loaded.delete(nm);
      bytesUsed = Math.max(0, bytesUsed - 4096);
    }
  }

  function stats() { return { packs: packs.size, cached: cache.size, bytesUsed, limit: LIMIT }; }
  function clear() { cache.clear(); for (const p of packs.values()) p.loaded.clear(); bytesUsed = 0; }

  return { registerPack, listPacks, get, findEntry, stats, clear };
}
