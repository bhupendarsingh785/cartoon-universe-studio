import { makeId } from "../../utils/ids.js";
import { notFound, invalid } from "../../utils/errors.js";
import { ANIMALS } from "./animal-presets.js";

export function createAnimalService({ bus }) {
  const items = new Map();
  function createAnimal(config = {}) {
    const preset = ANIMALS[config.preset];
    if (!preset) throw invalid(`animal preset galat: ${config.preset}`);
    const a = { id: makeId("animal"), preset: config.preset, name: config.name || preset.label,
      color: config.color || preset.color, scale: config.scale ?? 1, flip: !!config.flip };
    items.set(a.id, a);
    bus.emit("animal:created", { id: a.id });
    return { ...a };
  }
  const getAnimal = (id) => { const a = items.get(id); return a ? { ...a } : null; };
  const list = () => [...items.values()].map((a) => ({ ...a }));
  function update(id, ch) { const a = items.get(id); if (!a) throw notFound(`animal nahi mila: ${id}`); Object.assign(a, ch); return { ...a }; }
  const remove = (id) => items.delete(id);
  const clear = () => items.clear();
  return { createAnimal, getAnimal, update, remove, list, clear, presets: ANIMALS };
}
