import { makeId } from "../utils/ids.js";
import { invalid, notFound } from "../utils/errors.js";

// Scene = objects ka list (character instances, buildings, props). Original
// character definition ko chhua nahi jaata — sirf instance banta hai.
export function createSceneEngine({ bus }) {
  const scenes = new Map();

  function createScene(project, opts = {}) {
    if (!project) throw invalid("project chahiye");
    const s = {
      id: makeId("scene"),
      name: opts.name || `Scene ${project.scenes.length + 1}`,
      width: opts.width ?? project.width,
      height: opts.height ?? project.height,
      background: opts.background ?? "#0b1024",
      objects: [],
      duration: opts.duration ?? 120,   // frames
      createdAt: Date.now(),
    };
    scenes.set(s.id, s);
    project.scenes.push(s.id);
    bus.emit("scene:created", { id: s.id });
    return s;
  }

  function getScene(id) {
    const s = scenes.get(id);
    if (!s) throw notFound(`scene nahi mila: ${id}`);
    return s;
  }

  function addObject(sceneId, obj) {
    const s = getScene(sceneId);
    if (!obj || !obj.kind) throw invalid("object.kind chahiye");
    const inst = {
      id: makeId("obj"),
      kind: obj.kind,                 // "character" | "building" | "prop" | "animal"
      ref: obj.ref || null,           // source definition id (copy nahi)
      x: obj.x ?? 0, y: obj.y ?? 0,
      scale: obj.scale ?? 1,
      flip: !!obj.flip,
      z: obj.z ?? s.objects.length,
      props: obj.props ? { ...obj.props } : {},
    };
    s.objects.push(inst);
    s.objects.sort((a, b) => a.z - b.z);
    bus.emit("scene:object-added", { scene: sceneId, id: inst.id });
    return inst;
  }

  function updateObject(sceneId, objId, changes) {
    const s = getScene(sceneId);
    const o = s.objects.find((x) => x.id === objId);
    if (!o) throw notFound(`object nahi mila: ${objId}`);
    for (const k of ["x", "y", "scale", "flip", "z", "props", "ref"]) {
      if (changes[k] !== undefined) o[k] = changes[k];
    }
    s.objects.sort((a, b) => a.z - b.z);
    bus.emit("scene:object-updated", { scene: sceneId, id: objId });
    return o;
  }

  function removeObject(sceneId, objId) {
    const s = getScene(sceneId);
    const i = s.objects.findIndex((x) => x.id === objId);
    if (i < 0) throw notFound(`object nahi mila: ${objId}`);
    const [gone] = s.objects.splice(i, 1);
    bus.emit("scene:object-removed", { scene: sceneId, id: objId });
    return gone;
  }

  function clear() { scenes.clear(); }

  return { createScene, getScene, addObject, updateObject, removeObject, clear, scenes };
}
