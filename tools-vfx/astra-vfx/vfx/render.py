"""
render.py — shot YAML -> mp4. System ka darwaza.

  python -m vfx.render shots/power_blast.yaml
  python -m vfx.render shots/power_blast.yaml --scale 0.5          # aadha size, 4x tez (jaanch)
  python -m vfx.render shots/power_blast.yaml --preview 6          # sirf 6 frames ki tasveer-sheet
  python -m vfx.render --list                                      # saare effects + params

Shot YAML:
  output: output/power_blast.mp4
  plate: inputs/meri_video.mp4        # ya photo, ya {color: "#101820"} / {gradient: [a, b]}
  resolution: [1280, 720]             # na do to plate se
  fps: 24                             # na do to plate se (photo/rang ho to 24)
  duration: 4                         # na do to plate ki lambaai
  audio: keep                         # keep (plate ki aawaz) / none
  layers:                             # upar se neeche kram mein lagte hain
    - fx: fire
      start: 0.5
      pos: [0.5, 0.9]
  sfx:
    - {name: boom, at: 1.0, vol: -3}

Har frame: plate -> har layer.apply() -> tonemap (tez roshni naram) -> likho.
"""
import argparse
import os
import sys
import time

import numpy as np
import yaml

from .img import tonemap, resize, to_u8
from .io import probe, read_frames, Writer, make_plate, extract_audio, mux_audio, IMAGE_EXT
from .effects import REGISTRY, catalog

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Ctx:
    """Har effect ko milne wali jaankari: size, samay, asli plate, insaan ka matte, trackers."""

    def __init__(self, W, H, fps, shot_dir, needs_person=False, needs_face=False, matte_model="rvm",
                 points=None, matte_opts=None):
        self.W, self.H, self.fps = W, H, fps
        self.shot_dir = shot_dir
        self.i = 0
        self.t = 0.0
        self.plate = None
        self.shared = {}                  # effects aapas mein cheezein baant sakein
        self._person = None
        self._matter = None
        self.matte_model = matte_model
        self.matte_opts = matte_opts or {}
        self.needs_person = needs_person
        self._tracker = None
        self.needs_face = needs_face
        self.points = points or {}

    def begin_frame(self, i, t, plate):
        self.i, self.t, self.plate = i, t, plate
        self._person = None
        if self.needs_person:             # har frame (RVM ko lagataar frames chahiye)
            self.person_alpha()
        if self._tracker is not None or self.needs_face or self.points:
            self.tracker().update(plate, i)

    def person_alpha(self):
        """Insaan/mukhya cheez ka matte (H, W) 0..1. Pehli baar model load."""
        if self._person is None:
            if self._matter is None:
                from .matte import Matter
                self._matter = Matter(self.matte_model, **self.matte_opts)
            self._person = self._matter.alpha(self.plate)
        return self._person

    def tracker(self):
        if self._tracker is None:
            from .track import Tracker
            self._tracker = Tracker(self.W, self.H, self.points, self)
        return self._tracker

    def track(self, name):
        return self.tracker().get(name)


def load_shot(path):
    with open(path, encoding="utf-8") as f:
        shot = yaml.safe_load(f) or {}
    shot["_dir"] = os.path.dirname(os.path.abspath(path))
    shot["_name"] = os.path.splitext(os.path.basename(path))[0]
    return shot


def _abs(shot, p):
    if p is None or os.path.isabs(p):
        return p
    for base in (shot["_dir"], ROOT, os.getcwd()):
        q = os.path.join(base, p)
        if os.path.exists(q):
            return q
    return os.path.join(ROOT, p)


def build(shot, scale=1.0):
    """Shot -> (W, H, fps, n_frames, frame_source, effects, ctx, plate_path)"""
    plate = shot.get("plate", {"color": "#000000"})
    plate_path = _abs(shot, plate) if isinstance(plate, str) else None
    if plate_path and not os.path.exists(plate_path):
        raise SystemExit(f"plate nahi mili: {plate_path}")
    info = probe(plate_path) if plate_path and not plate_path.lower().endswith(IMAGE_EXT) else None
    W, H = shot.get("resolution") or ((info["w"], info["h"]) if info else (1280, 720))
    fps = float(shot.get("fps") or (info["fps"] if info else 24))
    dur = float(shot.get("duration") or (info["duration"] if info else 4.0))
    W, H = int(W * scale) // 2 * 2, int(H * scale) // 2 * 2     # H.264 ko even size chahiye
    n = max(1, int(round(dur * fps)))
    effects = []
    for i, L in enumerate(shot.get("layers") or []):
        name = L.get("fx")
        if name not in REGISTRY:
            raise SystemExit(f"layer {i + 1}: effect '{name}' nahi hai. `python -m vfx.render --list` dekho")
        L = dict(L)
        for k in ("image", "background", "file"):
            if isinstance(L.get(k), str):
                L[k] = _abs(shot, L[k])
        try:
            effects.append(REGISTRY[name](L, dur))
        except ValueError as e:
            raise SystemExit(f"layer {i + 1} ({name}): {e}")
    # teleport/ghost/invisible saaf background (clean_plate) se insaan mitaate hain. Agar inke pehle
    # chroma_key ke baad portal/circle jaise layer hain to woh mitne wali jagah se kat jaate (kaali parchhaai).
    # Isliye inhe apne-aap key layer ke turant baad le jaate hain.
    keys = [i for i, e in enumerate(effects) if e.name in ("chroma_key", "bg_replace")]
    if keys:
        k = keys[-1]
        movers = [e for i, e in enumerate(effects) if i > k + 1 and e.name in ("teleport", "ghost", "invisible")]
        if movers:
            rest = [e for e in effects if e not in movers]
            effects = rest[:k + 1] + movers + rest[k + 1:]
    def _uses(prefix):
        txt = yaml.safe_dump(shot.get("layers") or [])
        return f"'{prefix}" in txt or f" {prefix}" in txt
    matte = dict(shot.get("matte") or {})
    model = matte.pop("model", shot.get("matte_model", "rvm"))
    needs_person = any(e.needs_person for e in effects) or _uses("person.")
    needs_face = any(e.needs_face and str(e.p.get("pos", e.p.get("left_eye", "face"))).startswith("face")
                     for e in effects) or _uses("face")
    ctx = Ctx(W, H, fps, shot["_dir"], needs_person, needs_face, model, shot.get("points") or {}, matte)
    if plate_path:
        src = read_frames(plate_path, W, H, fps, max_frames=n)
    else:
        img = make_plate({k: (_abs(shot, v) if k == "image" else v) for k, v in plate.items()}, W, H)
        src = (img.copy() for _ in range(n))
    return W, H, fps, n, src, effects, ctx, plate_path, dur


def render(shot_path, scale=1.0, preview=0, out=None, quiet=False):
    shot = load_shot(shot_path)
    W, H, fps, n, src, effects, ctx, plate_path, dur = build(shot, scale)
    out = out or _abs(shot, shot.get("output")) or os.path.join(ROOT, "output", shot["_name"] + ".mp4")
    if out and not os.path.isabs(out):
        out = os.path.join(ROOT, out)
    log = (lambda *a: None) if quiet else print
    log(f"== {shot['_name']}: {W}x{H} @ {fps:g}fps, {dur:.1f}s ({n} frames), {len(effects)} layers ==")
    want = set(np.linspace(0, n - 1, preview).astype(int)) if preview else None
    shots_png = []
    writer = None if preview else Writer(out + ".video.mp4", W, H, fps)
    t0 = time.time()
    for i, plate in enumerate(src):
        if i >= n:
            break
        t = i / fps
        ctx.begin_frame(i, t, plate)
        frame = plate.copy()
        for e in effects:
            if e.active(t):
                frame = e.apply(frame, ctx, e.local(t))
                if not np.isfinite(frame).all():
                    raise RuntimeError(f"{e.name}: frame {i} par NaN/inf aaya")
        frame = np.clip(tonemap(np.maximum(frame, 0)), 0, 1)
        if writer:
            writer.write(frame)
        if want is not None and i in want:
            shots_png.append((i, t, frame))
        if not quiet and (i % max(1, n // 10) == 0 or i == n - 1):
            el = time.time() - t0
            log(f"  frame {i + 1}/{n}  ({(i + 1) / max(el, 1e-6):.1f} fps)")
    if preview:
        return contact_sheet(shots_png, out.replace(".mp4", "_preview.png"))
    writer.close()
    # aawaz: plate ki (keep) + sfx
    from .sfx import build_audio
    audio = build_audio(shot, dur, plate_path, sr=44100)
    if audio is not None:
        mux_audio(out + ".video.mp4", audio, 44100, out)
        os.remove(out + ".video.mp4")
    else:
        os.replace(out + ".video.mp4", out)
    log(f"TAIYAAR: {out}  ({time.time() - t0:.0f}s)")
    return out


def contact_sheet(frames, path, cols=3, width=480):
    """Kuch frames ek tasveer mein (jaldi dekhne ke liye)."""
    from PIL import Image, ImageDraw
    if not frames:
        return None
    h0, w0 = frames[0][2].shape[:2]
    th = int(width * h0 / w0)
    rows = (len(frames) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * width, rows * (th + 22)), (20, 20, 20))
    d = ImageDraw.Draw(sheet)
    for k, (i, t, fr) in enumerate(frames):
        im = Image.fromarray(to_u8(resize(fr, (width, th))))
        x, y = (k % cols) * width, (k // cols) * (th + 22)
        sheet.paste(im, (x, y + 22))
        d.text((x + 6, y + 4), f"frame {i}  t={t:.2f}s", fill=(230, 230, 230))
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    sheet.save(path)
    return path


def main(argv=None):
    ap = argparse.ArgumentParser(description="ASTRA VFX — CPU par video effects")
    ap.add_argument("shot", nargs="?")
    ap.add_argument("--scale", type=float, default=1.0, help="0.5 = aadha size (jaldi jaanch)")
    ap.add_argument("--preview", type=int, default=0, help="sirf N frames ki tasveer-sheet")
    ap.add_argument("--out")
    ap.add_argument("--list", action="store_true", help="saare effects aur unke params")
    a = ap.parse_args(argv)
    if a.list or not a.shot:
        for name, (doc, d) in catalog().items():
            print(f"{name:<16} {doc}")
            print(f"{'':<16} params: {', '.join(f'{k}={v}' for k, v in d.items())}\n")
        return
    r = render(a.shot, a.scale, a.preview, a.out)
    if a.preview:
        print(f"preview: {r}")


if __name__ == "__main__":
    try:
        main()
    except BrokenPipeError:            # `... --list | head` jaisa
        sys.stderr.close()
