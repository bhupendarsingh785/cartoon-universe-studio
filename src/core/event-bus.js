// Modules ke beech sirf yahi se baat hoti hai — direct import nahi
export function createEventBus() {
  const map = new Map();     // event -> Set(handler)
  const any = new Set();
  let muted = false;

  function on(event, fn) {
    if (typeof fn !== "function") throw new TypeError("handler function chahiye");
    if (!map.has(event)) map.set(event, new Set());
    map.get(event).add(fn);
    return () => off(event, fn);
  }

  function once(event, fn) {
    const un = on(event, (p) => { un(); fn(p); });
    return un;
  }

  function off(event, fn) {
    const s = map.get(event);
    if (s) { s.delete(fn); if (!s.size) map.delete(event); }
  }

  function emit(event, payload) {
    if (muted) return;
    const s = map.get(event);
    if (s) for (const fn of [...s]) { try { fn(payload); } catch (e) { console.error(`[bus] ${event}`, e); } }
    for (const fn of [...any]) { try { fn(event, payload); } catch (e) { console.error("[bus:any]", e); } }
  }

  function onAny(fn) { any.add(fn); return () => any.delete(fn); }

  // editor band hone par saaf
  function clear() { map.clear(); any.clear(); }

  return {
    on, once, off, emit, onAny, clear,
    mute(v = true) { muted = v; },
    listeners() { let n = 0; for (const s of map.values()) n += s.size; return n + any.size; },
  };
}
