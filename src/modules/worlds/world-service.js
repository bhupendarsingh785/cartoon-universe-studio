import { makeId } from "../../utils/ids.js";
import { notFound, invalid } from "../../utils/errors.js";
import { WORLDS } from "./world-presets.js";

export function createWorldService({ bus }) {
  const items = new Map();

  function createWorld(config = {}) {
    const p = WORLDS[config.preset];
    if (!p) throw invalid(`world preset galat: ${config.preset}`);
    const w = { id: makeId("world"), preset: config.preset, name: config.name || p.label,
      time: config.time || "day", weather: config.weather || "clear" };
    items.set(w.id, w);
    bus.emit("world:created", { id: w.id });
    return { ...w };
  }
  const getWorld = (id) => { const w = items.get(id); return w ? { ...w } : null; };
  const list = () => [...items.values()].map((w) => ({ ...w }));
  function update(id, ch) { const w = items.get(id); if (!w) throw notFound(`world nahi mila: ${id}`); Object.assign(w, ch); return { ...w }; }
  const remove = (id) => items.delete(id);
  const clear = () => items.clear();
  return { createWorld, getWorld, update, remove, list, clear, presets: WORLDS };
}
