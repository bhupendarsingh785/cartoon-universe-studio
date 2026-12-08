// IndexedDB wrapper + memory fallback (Node tests ke liye)
export function createDatabase({ name = "cartoon-universe", version = 1 } = {}) {
  let db = null;
  const memory = new Map();          // fallback
  let usingMemory = false;

  const STORES = ["projects", "assets", "backups", "settings"];

  function open() {
    if (typeof indexedDB === "undefined") { usingMemory = true; return Promise.resolve(null); }
    return new Promise((res, rej) => {
      const req = indexedDB.open(name, version);
      req.onupgradeneeded = () => {
        const d = req.result;
        for (const s of STORES) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: "id" });
      };
      req.onsuccess = () => { db = req.result; res(db); };
      req.onerror = () => { usingMemory = true; res(null); };
    });
  }

  function tx(store, mode = "readonly") {
    if (!db) return null;
    return db.transaction(store, mode).objectStore(store);
  }

  async function put(store, value) {
    if (!db) { memory.set(`${store}:${value.id}`, structuredCloneSafe(value)); return true; }
    return new Promise((res, rej) => {
      const r = tx(store, "readwrite").put(value);
      r.onsuccess = () => res(true);
      r.onerror = () => rej(r.error);
    });
  }

  async function get(store, id) {
    if (!db) { const v = memory.get(`${store}:${id}`); return v ? structuredCloneSafe(v) : null; }
    return new Promise((res, rej) => {
      const r = tx(store).get(id);
      r.onsuccess = () => res(r.result || null);
      r.onerror = () => rej(r.error);
    });
  }

  async function del(store, id) {
    if (!db) { memory.delete(`${store}:${id}`); return true; }
    return new Promise((res, rej) => {
      const r = tx(store, "readwrite").delete(id);
      r.onsuccess = () => res(true);
      r.onerror = () => rej(r.error);
    });
  }

  async function all(store) {
    if (!db) return [...memory.entries()].filter(([k]) => k.startsWith(`${store}:`)).map(([, v]) => structuredCloneSafe(v));
    return new Promise((res, rej) => {
      const r = tx(store).getAll();
      r.onsuccess = () => res(r.result || []);
      r.onerror = () => rej(r.error);
    });
  }

  function structuredCloneSafe(v) {
    return typeof structuredClone === "function" ? structuredClone(v) : JSON.parse(JSON.stringify(v));
  }

  function close() { if (db) { db.close(); db = null; } }
  function mode() { return usingMemory ? "memory" : "indexeddb"; }

  return { open, put, get, delete: del, all, close, mode };
}
