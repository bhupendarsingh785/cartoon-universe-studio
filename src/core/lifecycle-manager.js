// Editor band hone par sab release — memory leak rok
export function createLifecycleManager({ bus }) {
  const cleanups = new Set();
  let started = false;

  function register(fn) {
    if (typeof fn !== "function") throw new TypeError("cleanup function chahiye");
    cleanups.add(fn);
    return () => cleanups.delete(fn);
  }

  function start() {
    if (started) return;
    started = true;
    if (typeof window !== "undefined") {
      window.addEventListener("pagehide", dispose);
      window.addEventListener("beforeunload", dispose);
    }
  }

  function dispose() {
    for (const fn of [...cleanups]) { try { fn(); } catch (e) { console.error("[lifecycle]", e); } }
    cleanups.clear();
    if (bus) bus.clear();
    started = false;
  }

  function count() { return cleanups.size; }

  return { register, start, dispose, count };
}
