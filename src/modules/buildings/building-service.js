import { makeId } from "../../utils/ids.js";
import { notFound, invalid } from "../../utils/errors.js";
import { BUILDINGS } from "./building-presets.js";

export function createBuildingService({ bus }) {
  const items = new Map();
  function createBuilding(config = {}) {
    const p = BUILDINGS[config.preset];
    if (!p) throw invalid(`building preset galat: ${config.preset}`);
    const b = { id: makeId("bldg"), preset: config.preset, name: config.name || p.label,
      scale: config.scale ?? 1, color: config.color || null };
    items.set(b.id, b);
    bus.emit("building:created", { id: b.id });
    return { ...b };
  }
  const getBuilding = (id) => { const b = items.get(id); return b ? { ...b } : null; };
  const list = () => [...items.values()].map((b) => ({ ...b }));
  function update(id, ch) { const b = items.get(id); if (!b) throw notFound(`building nahi mila: ${id}`); Object.assign(b, ch); return { ...b }; }
  const remove = (id) => items.delete(id);
  const clear = () => items.clear();
  return { createBuilding, getBuilding, update, remove, list, clear, presets: BUILDINGS };
}
