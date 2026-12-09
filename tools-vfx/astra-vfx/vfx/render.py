"""
render.py — shot YAML -> mp4. System ka darwaza.

  python -m vfx.render shots/power_blast.yaml
  python -m vfx.render shots/power_blast.yaml --scale 0.5          # aadha size, 4x tez (jaanch)
  python -m vfx.render shots/power_blast.yaml --preview 6          # sirf 6 frames ki tasveer-sheet
  python -m vfx.render shots/power_blast.yaml --physics            # sirf andaza: takkar/garaj kab (bina render)
  python -m vfx.render --list                                      # saare effects + params

Shot YAML:
  output: output/power_blast.mp4
  plate: inputs/meri_video.mp4        # ya photo, ya {color: "#101820"} / {gradient: [a, b]}
  resolution: [1280, 720]             # na do to plate se (4K plate apne-aap 1920 tak chhoti, phone na atke)
  fps: 24                             # na do to plate se (photo/rang ho to 24)
  duration: 4                         # na do to plate ki lambaai
  audio: keep                         # keep (plate ki aawaz) / none
  world: {height_m: 2.5, ground: 0.93}   # physics ka paimaana (physics.py)
  layers:                             # upar se neeche kram mein lagte hain
    - fx: fire
      start: 0.5
      pos: [0.5, 0.9]
  sfx:
    - {name: boom, at: 1.0, vol: -3}

Har frame: plate -> har layer.apply() -> tonemap (camera jaisa) -> likho.
Render shuru hone se PEHLE sab jaancha jaata hai: effect/param/rang/jagah, files, sfx naam, points, matte.
"""
import argparse
import os
import re
import sys
import time

import numpy as np
import yaml

from .img import tonemap, resize, to_u8
from .io import probe, read_frames, Writer, make_plate, mux_audio, IMAGE_EXT, FFMPEG
from .effects import REGISTRY, catalog
from .effects.base import track_refs
from .physics import World

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = re.compile(r"^\s*([A-Za-z0-9_]+\.[A-Za-z0-9_]+)\s*([+-]\s*[0-9.]+)?\s*$")
MAX_SIDE = 1920          # isse badi plate (4K) apne-aap chhoti — 4K float frame ~100 MB, phone atak jaata


class Ctx:
    """Har effect ko milne wali jaankari: size, samay, asli plate, insaan ka matte, trackers, physics."""

    def __init__(self, W, H, fps, shot_dir, needs_person=False, needs_face=False, matte_model="rvm",
                 points=None, matte_opts=None, world=None):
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
        self.world = world or World(W, H, fps)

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
    if not os.path.exists(path):
        raise SystemExit(f"shot file nahi mili: {path}")
    try:
        with open(path, encoding="utf-8") as f:
            shot = yaml.safe_load(f) or {}
    except yaml.YAMLError as e:
        raise SystemExit(f"{path}: YAML mein galti — {e}") from None
    if not isinstance(shot, dict):
        raise SystemExit(f"{path}: shot ek YAML dictionary honi chahiye (output:, plate:, layers: ...)")
    shot["_dir"] = os.path.dirname(os.path.abspath(path))
    shot["_name"] = os.path.splitext(os.path.basename(path))[0]
    return shot


def _abs(shot, p):
    if p is None or not isinstance(p, str) or os.path.isabs(p):
        return p
    for base in (shot["_dir"], ROOT, os.getcwd()):
        q = os.path.join(base, p)
        if os.path.exists(q):
            return q
    return os.path.join(ROOT, p)


def _num(shot, key, default, lo=None, hi=None):
    v = shot.get(key, default)
    if v is None:
        return default
    try:
        v = float(v)
    except (TypeError, ValueError):
        raise SystemExit(f"shot '{key}: {v!r}' number hona chahiye") from None
    if not np.isfinite(v) or (lo is not None and v < lo) or (hi is not None and v > hi):
        raise SystemExit(f"shot '{key}: {v:g}' sahi range mein nahi ({lo}..{hi})")
    return v


def _is_file_value(k, v):
    return k in ("image", "background", "inside", "file") and isinstance(v, str) and v and \
        not v.startswith("#") and v != "blur"


def build(shot, scale=1.0):
    """Shot -> (W, H, fps, n_frames, frame_source, effects, ctx, plate_path, dur). Sab pehle se jaanch."""
    plate = shot.get("plate", {"color": "#000000"})
    if not isinstance(plate, (str, dict)):
        raise SystemExit("plate: video/photo ka path, ya {color: ...} / {gradient: [a, b]} / {image: ...}")
    plate_path = _abs(shot, plate) if isinstance(plate, str) else None
    if plate_path and not os.path.exists(plate_path):
        raise SystemExit(f"plate nahi mili: {plate_path}")
    info = None
    if plate_path and not plate_path.lower().endswith(IMAGE_EXT):
        try:
            info = probe(plate_path)
        except Exception as e:  # noqa: BLE001
            raise SystemExit(f"plate video padh nahi paaye ({plate_path}): {e}") from None
    if not (scale > 0):
        raise SystemExit("--scale 0 se bada hona chahiye")
    res = shot.get("resolution")
    if res is not None:
        if not (isinstance(res, (list, tuple)) and len(res) == 2 and all(isinstance(q, (int, float)) and q >= 16
                                                                           for q in res)):
            raise SystemExit(f"resolution: [chaudaai, unchaai] chahiye, mila {res!r}")
        W, H = res
    elif info:
        W, H = info["w"], info["h"]
        if max(W, H) > MAX_SIDE:                 # 4K phone video: chhoti karo (phone/GitHub ki RAM bache)
            k = MAX_SIDE / max(W, H)
            print(f"  [note] plate {W}x{H} badi hai -> {int(W * k)}x{int(H * k)} par kaam "
                  f"(poori chahiye to shot mein resolution: [{W}, {H}] likho)")
            W, H = W * k, H * k
    else:
        W, H = 1280, 720
    fps = _num(shot, "fps", info["fps"] if info else 24, 1, 120)
    dur = _num(shot, "duration", (info["duration"] or None) if info else 4.0, 0.04, 3600)
    if dur is None:
        raise SystemExit("plate ki lambaai pata nahi chali — shot mein duration: likho")
    W, H = max(16, int(W * scale) // 2 * 2), max(16, int(H * scale) // 2 * 2)   # H.264 ko even size chahiye
    n = max(1, int(round(dur * fps)))
    layers = shot.get("layers") or []
    if not isinstance(layers, list):
        raise SystemExit("layers: ek list honi chahiye (har line '- {fx: ...}')")
    effects = []
    for i, L in enumerate(layers):
        if not isinstance(L, dict):
            raise SystemExit(f"layer {i + 1}: '{{fx: naam, ...}}' jaisa hona chahiye, mila {L!r}")
        name = L.get("fx")
        if name not in REGISTRY:
            near = [k for k in REGISTRY if name and (k.startswith(str(name)[:3]) or str(name) in k)]
            hint = f" Shayad: {', '.join(near[:4])}." if near else ""
            raise SystemExit(f"layer {i + 1}: effect '{name}' nahi hai.{hint} `python -m vfx.render --list` dekho")
        L = dict(L)
        # start/end/hits kisi doosri layer ke event se (jaise start: "gend.impact") — baad mein hal hote hain
        refs = {k: L.pop(k) for k in ("start", "end") if isinstance(L.get(k), str) and REF.match(L[k])}
        if isinstance(L.get("hits"), list) and any(isinstance(h, str) for h in L["hits"]):
            refs["hits"] = L.pop("hits")
            L["hits"] = [0.0]
        for k in list(L):
            if _is_file_value(k, L[k]):
                L[k] = _abs(shot, L[k])
                if not os.path.exists(L[k]):
                    raise SystemExit(f"layer {i + 1} ({name}): {k} file nahi mili: {L[k]}")
        try:
            eff = REGISTRY[name](L, dur)
        except ValueError as e:
            raise SystemExit(f"layer {i + 1} ({name}): {e}") from None
        eff._refs = refs
        eff._layer_no = i + 1
        eff._end_given = "end" in L or "end" in refs
        effects.append(eff)
    ids = [e.p.get("id") for e in effects if e.p.get("id")]
    dup = {x for x in ids if ids.count(x) > 1}
    if dup:
        raise SystemExit(f"ek hi id do layers mein: {sorted(dup)}")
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
    # trackers: kaun se naam istemaal hue (yaml ke text mein dhoondhne ki jagah asli values se)
    refs = set()
    for e in effects:
        for k, v in e.p.items():
            refs.update(track_refs(v))
    points = shot.get("points") or {}
    if not isinstance(points, dict):
        raise SystemExit("points: {naam: [x, y]} hona chahiye")
    for pn, pv in points.items():
        if not (isinstance(pv, (list, tuple)) and len(pv) == 2 and all(isinstance(q, (int, float)) for q in pv)
                and all(-0.5 <= q <= 1.5 for q in pv)):
            raise SystemExit(f"points.{pn}: [x, y] (0..1) chahiye, mila {pv!r}")
    for r in sorted(refs):
        if r.startswith("point:") and r[6:] not in points:
            raise SystemExit(f"'{r}' istemaal hua par shot ke points: mein '{r[6:]}' nahi hai. "
                             f"Hai: {sorted(points) or 'kuch nahi'}")
    # matte: na diya ho aur chroma_key layer hai to wahi green screen (AI model download/onnx ki zaroorat nahi)
    matte = shot.get("matte")
    if matte is not None and not isinstance(matte, dict):
        raise SystemExit("matte: {model: chroma/rvm/u2netp, ...} hona chahiye")
    matte = dict(matte or {})
    ck = next((e for e in effects if e.name == "chroma_key"), None)
    if "model" not in matte and "matte_model" not in shot and ck is not None:
        matte = {"model": "chroma", "key": ck.p["key"], "tolerance": float(ck.p["tolerance"]),
                 "softness": float(ck.p["softness"])}
    model = matte.pop("model", shot.get("matte_model", "rvm"))
    if model not in ("rvm", "u2netp", "chroma"):
        raise SystemExit(f"matte model '{model}' nahi hai (rvm / u2netp / chroma)")
    bad = set(matte) - ({"key", "tolerance", "softness", "spill"} if model == "chroma" else {"work_width"})
    if bad:
        raise SystemExit(f"matte ({model}): anjaan {sorted(bad)}")
    needs_person = any(e.needs_person for e in effects) or any(r.startswith("person") for r in refs)
    needs_face = any(r.startswith("face") for r in refs)
    if needs_person and model != "chroma":
        try:
            import onnxruntime  # noqa: F401
        except Exception:
            raise SystemExit(f"matte '{model}' (AI) ke liye onnxruntime chahiye: pip install onnxruntime. "
                             f"Green screen ho to shot mein matte: {{model: chroma}} likho") from None
    try:
        world = World.from_shot(shot.get("world"), W, H, fps)
    except (TypeError, ValueError) as e:
        raise SystemExit(f"world: {e}") from None
    ctx = Ctx(W, H, fps, shot["_dir"], needs_person, needs_face, model, points, matte, world)
    ctx.events = {}
    _prepare_all(effects, ctx, dur)
    from .sfx import validate_sfx
    try:
        validate_sfx(shot, ctx.events, _abs)
    except ValueError as ex:
        raise SystemExit(str(ex)) from None
    if plate_path:
        src = read_frames(plate_path, W, H, fps, max_frames=n)
    else:
        try:
            img = make_plate({k: (_abs(shot, v) if k == "image" else v) for k, v in plate.items()}, W, H)
        except (ValueError, OSError) as ex:
            raise SystemExit(f"plate: {ex}") from None
        src = (img.copy() for _ in range(n))
    return W, H, fps, n, src, effects, ctx, plate_path, dur


def _ref_time(ref, events, who):
    m = REF.match(ref)
    if m.group(1) not in events:
        raise SystemExit(f"{who}: '{ref}' — event nahi mila. Hain: {sorted(events) or 'koi nahi (layer ko id: do)'}")
    return events[m.group(1)] + (float(m.group(2).replace(" ", "")) if m.group(2) else 0.0)


def _prepare_all(effects, ctx, dur):
    """Har layer ka prepare() + events. Jo layer doosri ke event par tiki hai, woh uske baad (chain bhi chalti)."""
    pending = list(effects)
    while pending:
        progress = False
        for e in list(pending):
            refs = getattr(e, "_refs", {})
            needed = [REF.match(v).group(1) for k, v in refs.items() if k != "hits"]
            needed += [REF.match(h).group(1) for h in refs.get("hits", []) if isinstance(h, str) and REF.match(h)]
            if any(n not in ctx.events for n in needed):
                continue
            who = f"layer {getattr(e, '_layer_no', '?')} ({e.name})"
            if "start" in refs:
                e.start = _ref_time(refs["start"], ctx.events, who)
                if not getattr(e, "_end_given", True) and "end" not in refs:
                    e.end = max(dur, e.start + 1e-3)
            if "end" in refs:
                e.end = _ref_time(refs["end"], ctx.events, who)
            if refs.get("start") or refs.get("end"):
                e.p["start"], e.p["end"] = e.start, e.end
                if e.end <= e.start:
                    raise SystemExit(f"{who}: end ({e.end:.2f}) start ({e.start:.2f}) ke baad hona chahiye")
            if "hits" in refs:              # shake ki takkar: shot ka samay -> layer ka apna samay
                hs = []
                for h in refs["hits"]:
                    if isinstance(h, str):
                        if not REF.match(h):
                            raise SystemExit(f"{who}: hits mein '{h}' samajh nahi aaya")
                        hs.append(_ref_time(h, ctx.events, who) - e.start)
                    elif isinstance(h, (int, float)):
                        hs.append(float(h))
                    else:
                        raise SystemExit(f"{who}: hits mein {h!r}")
                e.p["hits"] = hs
            try:
                e.prepare(ctx)
            except ValueError as ex:
                raise SystemExit(f"{who}: {ex}") from None
            if e.p.get("id"):
                for k, v in e.events().items():
                    ctx.events[f"{e.p['id']}.{k}"] = float(v)
            pending.remove(e)
            progress = True
        if not progress:
            bad = [f"layer {getattr(e, '_layer_no', '?')} ({e.name}): {list(getattr(e, '_refs', {}).values())}"
                   for e in pending]
            raise SystemExit("ye layers aise event par tiki hain jo kabhi nahi banta (galat id ya ek-doosre par "
                             f"tiki): {'; '.join(bad)}. Events: {sorted(ctx.events)}")


def physics_report(shot, ctx, effects):
    lines = [f"world: {ctx.world.describe()}"]
    for e in effects:
        r = e.report()
        if r:
            lines.append(f"  {e.p.get('id') or e.name}: {r}")
    for k, v in sorted(ctx.events.items(), key=lambda kv: kv[1]):
        lines.append(f"  event {k} = {v:.3f}s")
    from .sfx import resolve_at
    for ev in shot.get("sfx") or []:
        at, note = resolve_at(ev, ctx.events, ctx.world.temp_c)
        lines.append(f"  sfx {ev.get('name') or os.path.basename(str(ev.get('file')))} -> {at:.3f}s{note}")
    return "\n".join(lines)


def render(shot_path, scale=1.0, preview=0, out=None, quiet=False, physics_only=False):
    shot = load_shot(shot_path)
    W, H, fps, n, src, effects, ctx, plate_path, dur = build(shot, scale)
    log = (lambda *a: None) if quiet else print
    if physics_only:
        rep = physics_report(shot, ctx, effects)
        log(rep)
        return rep
    out = out or _abs(shot, shot.get("output")) or os.path.join(ROOT, "output", shot["_name"] + ".mp4")
    if out and not os.path.isabs(out):
        out = os.path.join(ROOT, out)
    log(f"== {shot['_name']}: {W}x{H} @ {fps:g}fps, {dur:.1f}s ({n} frames), {len(effects)} layers ==")
    rep = [e.report() for e in effects if e.report()]
    for r in rep:
        log(f"  [physics] {r}")
    want = set(np.linspace(0, n - 1, preview).astype(int)) if preview else None
    shots_png = []
    tmp_video = out + ".video.mp4"
    writer = None if preview else Writer(tmp_video, W, H, fps)
    t0 = time.time()
    done = 0
    try:
        for i, plate in enumerate(src):
            if i >= n:
                break
            t = i / fps
            ctx.begin_frame(i, t, plate)
            frame = plate.copy()
            for e in effects:
                if e.active(t):
                    try:
                        frame = e.apply(frame, ctx, e.local(t))
                    except Exception as ex:  # noqa: BLE001
                        raise RuntimeError(f"layer '{e.p.get('id') or e.name}' frame {i} (t={t:.2f}s) par fail: "
                                           f"{type(ex).__name__}: {ex}") from ex
                    if frame.shape != (H, W, 3):
                        raise RuntimeError(f"{e.name}: frame ka size badal gaya {frame.shape}")
                    if not np.isfinite(frame).all():
                        raise RuntimeError(f"{e.name}: frame {i} par NaN/inf aaya")
            frame = np.clip(tonemap(np.maximum(frame, 0)), 0, 1)
            if writer:
                writer.write(frame)
            if want is not None and i in want:
                shots_png.append((i, t, frame))
            done = i + 1
            if not quiet and (i % max(1, n // 10) == 0 or i == n - 1):
                el = time.time() - t0
                rate = done / max(el, 1e-6)
                log(f"  frame {done}/{n}  ({rate:.1f} fps, ~{(n - done) / max(rate, 1e-6):.0f}s baaki)")
        if done == 0:
            raise RuntimeError(f"plate se ek bhi frame nahi aaya: {plate_path} (video kharab/khaali?)")
        if preview:
            return contact_sheet(shots_png, os.path.splitext(out)[0] + "_preview.png")
        writer.close()
        writer = None
        # aawaz: plate ki (keep) + sfx
        from .sfx import build_audio
        audio = build_audio(shot, dur, plate_path, sr=44100, events=ctx.events, temp_c=ctx.world.temp_c)
        if audio is not None:
            mux_audio(tmp_video, audio, 44100, out)
            os.remove(tmp_video)
        else:
            os.replace(tmp_video, out)
    except BaseException:
        if writer is not None:
            writer.abort()
        for f in (tmp_video, out + ".tmp.mp4", out + ".tmp.wav"):
            if os.path.exists(f):
                os.remove(f)
        raise
    log(f"TAIYAAR: {out}  ({time.time() - t0:.0f}s)")
    return out


def contact_sheet(frames, path, cols=3, width=480):
    """Kuch frames ek tasveer mein (jaldi dekhne ke liye)."""
    from PIL import Image, ImageDraw
    if not frames:
        return None
    h0, w0 = frames[0][2].shape[:2]
    th = int(width * h0 / w0)
    cols = min(cols, len(frames))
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
    ap.add_argument("--physics", action="store_true", help="sirf andaza: world, takkar, aawaz ka samay (bina render)")
    ap.add_argument("--out")
    ap.add_argument("--list", action="store_true", help="saare effects aur unke params")
    a = ap.parse_args(argv)
    if a.list or not a.shot:
        for name, (doc, d) in catalog().items():
            print(f"{name:<16} {doc}")
            print(f"{'':<16} params: {', '.join(f'{k}={v}' for k, v in d.items())}\n")
        return
    if a.preview < 0:
        raise SystemExit("--preview 0 ya usse bada")
    if not os.path.exists(FFMPEG) and not a.physics:
        import shutil
        if shutil.which("ffmpeg") is None:
            raise SystemExit("ffmpeg nahi mila. Termux: pkg install ffmpeg | Ubuntu: sudo apt install ffmpeg")
    r = render(a.shot, a.scale, a.preview, a.out, physics_only=a.physics)
    if a.preview:
        print(f"preview: {r}")


if __name__ == "__main__":
    try:
        main()
    except BrokenPipeError:            # `... --list | head` jaisa
        sys.stderr.close()
    except KeyboardInterrupt:
        print("\nroka gaya (adhuri files saaf kar di)")
        sys.exit(130)
    except RuntimeError as e:
        print(f"\nGALTI: {e}", file=sys.stderr)
        sys.exit(1)
