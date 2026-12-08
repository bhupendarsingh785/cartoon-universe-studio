import { invalid, notFound } from "../../utils/errors.js";
import { sampleKeyframes } from "./interpolation.js";

// Track = ek object ki ek property (x, y, scale, rotate)
export function createKeyframeService({ bus }) {
  const tracks = new Map();   // `${objId}:${prop}` -> { keys: [] }

  const keyOf = (objId, prop) => `${objId}:${prop}`;

  function setKey(objId, prop, frame, value, easing = "smooth") {
    if (!objId || !prop) throw invalid("objId aur prop chahiye");
    if (!Number.isInteger(frame) || frame < 0) throw invalid("frame >= 0 integer");
    if (typeof value !== "number" || !Number.isFinite(value)) throw invalid("value number chahiye");
    const k = keyOf(objId, prop);
    if (!tracks.has(k)) tracks.set(k, { keys: [] });
    const tr = tracks.get(k);
    const existing = tr.keys.find((x) => x.frame === frame);
    if (existing) { existing.value = value; existing.easing = easing; }
    else tr.keys.push({ frame, value, easing });
    tr.keys.sort((a, b) => a.frame - b.frame);
    bus.emit("anim:key", { objId, prop, frame, value });
    return { objId, prop, frame, value };
  }

  function removeKey(objId, prop, frame) {
    const tr = tracks.get(keyOf(objId, prop));
    if (!tr) return false;
    const i = tr.keys.findIndex((x) => x.frame === frame);
    if (i < 0) return false;
    tr.keys.splice(i, 1);
    return true;
  }

  function valueAt(objId, prop, frame) {
    const tr = tracks.get(keyOf(objId, prop));
    if (!tr) return null;
    return sampleKeyframes(tr.keys, frame);
  }

  function tracksFor(objId) {
    const out = {};
    for (const [k, tr] of tracks) {
      const [id, prop] = k.split(":");
      if (id === objId) out[prop] = tr.keys;
    }
    return out;
  }

  function serialize() {
    const out = {};
    for (const [k, tr] of tracks) out[k] = tr.keys;
    return out;
  }

  function load(data) {
    tracks.clear();
    for (const [k, keys] of Object.entries(data || {})) {
      if (Array.isArray(keys)) tracks.set(k, { keys: keys.map((x) => ({ ...x })) });
    }
  }

  function clear() { tracks.clear(); }

  return { setKey, removeKey, valueAt, tracksFor, serialize, load, clear, tracks };
}
