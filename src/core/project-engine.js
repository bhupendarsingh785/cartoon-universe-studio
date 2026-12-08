import { makeId } from "../utils/ids.js";
import { invalid, notFound } from "../utils/errors.js";

export const SCHEMA_VERSION = 1;

export function createProjectEngine({ bus, history, store }) {
  const projects = new Map();   // memory cache
  let activeId = null;

  function defaults(opts = {}) {
    const now = Date.now();
    return {
      id: makeId("project"),
      name: String(opts.name || "Untitled Cartoon").slice(0, 80),
      schemaVersion: SCHEMA_VERSION,
      width: opts.width ?? 1280,
      height: opts.height ?? 720,
      frameRate: opts.frameRate ?? 12,
      createdAt: now,
      updatedAt: now,
      scenes: [],
      characters: [],
      outfits: [],
      assets: [],
      meta: { background: "#0b1024" },
    };
  }

  function validateProject(p) {
    if (!p || typeof p !== "object") throw invalid("project object chahiye");
    if (!p.name) throw invalid("project name chahiye");
    if (!(p.width >= 64 && p.width <= 4096)) throw invalid("width 64..4096");
    if (!(p.height >= 64 && p.height <= 4096)) throw invalid("height 64..4096");
    if (!(p.frameRate >= 1 && p.frameRate <= 60)) throw invalid("frameRate 1..60");
    if (!Array.isArray(p.scenes)) throw invalid("scenes array chahiye");
    return true;
  }

  async function createProject(options = {}) {
    const p = defaults(options);
    validateProject(p);
    // transactional save: pehle naya likho, fail ho to purana waisa hi
    await store.saveProject(p);
    projects.set(p.id, p);
    activeId = p.id;
    bus.emit("project:created", { id: p.id });
    return { ...p };
  }

  async function openProject(id) {
    if (projects.has(id)) { activeId = id; return { ...projects.get(id) }; }
    const p = await store.loadProject(id);
    if (!p) throw notFound(`project nahi mila: ${id}`);
    validateProject(p);
    projects.set(id, p);
    activeId = id;
    bus.emit("project:opened", { id });
    return { ...p };
  }

  async function saveProject(id) {
    const p = projects.get(id);
    if (!p) throw notFound(`project khula nahi: ${id}`);
    validateProject(p);
    p.updatedAt = Date.now();
    await store.saveProject(p);           // atomic (storage layer)
    bus.emit("project:saved", { id, at: p.updatedAt });
    return { ok: true, updatedAt: p.updatedAt };
  }

  async function closeProject(id) {
    if (!projects.has(id)) return { ok: false };
    await saveProject(id);
    projects.delete(id);
    if (activeId === id) activeId = null;
    bus.emit("project:closed", { id });
    return { ok: true };
  }

  async function duplicateProject(id) {
    const src = await openProject(id);
    const copy = { ...JSON.parse(JSON.stringify(src)), id: makeId("project"),
      name: `${src.name} copy`.slice(0, 80), createdAt: Date.now(), updatedAt: Date.now() };
    await store.saveProject(copy);
    projects.set(copy.id, copy);
    bus.emit("project:duplicated", { from: id, to: copy.id });
    return { ...copy };
  }

  async function deleteProject(id) {
    projects.delete(id);
    if (activeId === id) activeId = null;
    await store.deleteProject(id);
    bus.emit("project:deleted", { id });
    return { ok: true };
  }

  function getProject(id) {
    const p = projects.get(id);
    return p ? { ...p } : null;
  }

  function active() { return activeId; }

  // undo ke saath edit
  async function mutate(id, label, fn) {
    const p = projects.get(id);
    if (!p) throw notFound(`project khula nahi: ${id}`);
    const before = JSON.parse(JSON.stringify(p));
    fn(p);
    p.updatedAt = Date.now();
    validateProject(p);
    await store.saveProject(p);
    history.push({
      label,
      undo: async () => { const r = JSON.parse(JSON.stringify(before)); projects.set(id, r); await store.saveProject(r); bus.emit("project:changed", { id }); },
      redo: async () => { await store.saveProject(p); projects.set(id, p); bus.emit("project:changed", { id }); },
    });
    bus.emit("project:changed", { id, label });
    return { ...p };
  }

  return { createProject, openProject, saveProject, closeProject, duplicateProject,
           deleteProject, getProject, active, mutate, validateProject, SCHEMA_VERSION };
}
