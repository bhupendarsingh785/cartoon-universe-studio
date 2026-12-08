import { makeId } from "../../utils/ids.js";
import { notFound } from "../../utils/errors.js";
import { validateCharacter } from "./character-validator.js";

export function createCharacterService({ bus }) {
  const items = new Map();

  function createCharacter(config) {
    const c = {
      id: makeId("char"),
      type: config.type || "human",
      name: config.name || "Character",
      body: { template: "adult_standard", height: 1, width: 1, ...(config.body || {}) },
      appearance: {
        skin: "skin_02", hair: "hair_01", eyes: "eyes_01",
        expression: "neutral", ...(config.appearance || {}),
      },
      outfitId: config.outfitId || null,
      accessories: config.accessories ? [...config.accessories] : [],
      createdAt: Date.now(),
    };
    validateCharacter(c);
    items.set(c.id, c);
    bus.emit("character:created", { id: c.id });
    return { ...c };
  }

  function updateCharacter(id, changes) {
    const c = items.get(id);
    if (!c) throw notFound(`character nahi mila: ${id}`);
    const next = {
      ...c,
      ...changes,
      body: { ...c.body, ...(changes.body || {}) },
      appearance: { ...c.appearance, ...(changes.appearance || {}) },
    };
    validateCharacter(next);
    items.set(id, next);
    bus.emit("character:updated", { id });
    return { ...next };
  }

  function getCharacter(id) {
    const c = items.get(id);
    return c ? { ...c } : null;
  }

  function duplicateCharacter(id) {
    const c = items.get(id);
    if (!c) throw notFound(`character nahi mila: ${id}`);
    return createCharacter({ ...c, name: `${c.name} copy` });
  }

  function deleteCharacter(id) {
    const ok = items.delete(id);
    if (ok) bus.emit("character:deleted", { id });
    return ok;
  }

  function list() { return [...items.values()].map((c) => ({ ...c })); }
  function clear() { items.clear(); }

  return { createCharacter, updateCharacter, getCharacter, duplicateCharacter,
           deleteCharacter, list, clear, validateCharacter };
}
