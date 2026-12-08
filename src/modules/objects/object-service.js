import { makeId } from "../../utils/ids.js";
import { notFound, invalid } from "../../utils/errors.js";
import { PROPS } from "./object-presets.js";

export function createObjectService({ bus }) {
  const items = new Map();

  function createObject(config = {}) {
    const p = PROPS[config.preset];
    if (!p) throw invalid(`prop preset galat: ${config.preset}`);
    const o = { id: makeId("prop"), preset: config.preset, name: config.name || p.label,
      color: config.color || p.color, scale: config.scale ?? 1, flip: !!config.flip };
    items.set(o.id, o);
    bus.emit("object:created", { id: o.id });
    return { ...o };
  }
  const getObject = (id) => { const o = items.get(id); return o ? { ...o } : null; };
  const list = () => [...items.values()].map((o) => ({ ...o }));
  function update(id, ch) { const o = items.get(id); if (!o) throw notFound(`prop nahi mila: ${id}`); Object.assign(o, ch); return { ...o }; }
  const remove = (id) => items.delete(id);
  const clear = () => items.clear();
  return { createObject, getObject, update, remove, list, clear, presets: PROPS };
}
