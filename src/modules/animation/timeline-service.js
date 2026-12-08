import { invalid } from "../../utils/errors.js";
import { clamp } from "../../utils/math.js";

export function createTimelineService({ bus, keyframes }) {
  let fps = 12, duration = 120, frame = 0, playing = false;
  let raf = null, lastT = 0, acc = 0;

  function configure({ frameRate, totalFrames }) {
    if (frameRate) { if (frameRate < 1 || frameRate > 60) throw invalid("fps 1..60"); fps = frameRate; }
    if (totalFrames) { if (totalFrames < 1) throw invalid("duration >= 1"); duration = totalFrames; }
  }

  function seek(f) {
    frame = clamp(Math.round(f), 0, duration - 1);
    bus.emit("anim:seek", { frame });
    return frame;
  }

  function step(d = 1) { return seek(frame + d); }

  function play() {
    if (playing) return;
    playing = true; lastT = 0; acc = 0;
    const tick = (t) => {
      if (!playing) return;
      if (!lastT) lastT = t;
      const dt = (t - lastT) / 1000; lastT = t;
      acc += dt;
      const spf = 1 / fps;
      while (acc >= spf) {
        acc -= spf;
        frame = (frame + 1) % duration;
      }
      bus.emit("anim:frame", { frame });
      raf = requestAnimationFrame(tick);
    };
    if (typeof requestAnimationFrame === "function") raf = requestAnimationFrame(tick);
  }

  function pause() {
    playing = false;
    if (raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(raf);
    raf = null;
  }

  // scene ke objects par animation lagao (frame ke hisaab se)
  function apply(scene) {
    if (!scene) return scene;
    for (const o of scene.objects) {
      const x = keyframes.valueAt(o.id, "x", frame);
      const y = keyframes.valueAt(o.id, "y", frame);
      const s = keyframes.valueAt(o.id, "scale", frame);
      const r = keyframes.valueAt(o.id, "rotate", frame);
      if (x !== null) o.x = x;
      if (y !== null) o.y = y;
      if (s !== null) o.scale = s;
      if (r !== null) o.props = { ...o.props, rotate: r };
    }
    return scene;
  }

  function state() { return { frame, fps, duration, playing }; }
  function destroy() { pause(); }

  return { configure, seek, step, play, pause, apply, state, destroy,
           get frame() { return frame; } };
}
