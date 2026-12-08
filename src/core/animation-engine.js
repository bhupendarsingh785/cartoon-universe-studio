// Animation engine — keyframes + timeline ko ek saath chalata hai
import { createKeyframeService } from "../modules/animation/keyframe-service.js";
import { createTimelineService } from "../modules/animation/timeline-service.js";

export function createAnimationEngine({ bus }) {
  const keyframes = createKeyframeService({ bus });
  const timeline = createTimelineService({ bus, keyframes });

  function key(objId, prop, frame, value, easing) { return keyframes.setKey(objId, prop, frame, value, easing); }
  function remove(objId, prop, frame) { return keyframes.removeKey(objId, prop, frame); }
  function value(objId, prop, frame) { return keyframes.valueAt(objId, prop, frame); }
  function apply(scene) { return timeline.apply(scene); }
  function serialize() { return keyframes.serialize(); }
  function load(data) { keyframes.load(data); }

  return { key, remove, value, apply, serialize, load, timeline, keyframes };
}
