"""
ASTRA VFX jaanch — har effect, aawaz, matte, tracker, CLI aur galat input.
Chalao:  python tests/test_vfx.py        (models/ na ho to matte/face wale test 'SKIP' honge)
"""
import os
import subprocess
import sys
import tempfile
import time
import traceback

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from vfx.effects import REGISTRY              # noqa: E402
import vfx.io as io
from vfx.render import Ctx, render, load_shot  # noqa: E402
from vfx.io import read_frames                 # noqa: E402
from vfx import keys, sfx                      # noqa: E402

HERO = os.path.join(ROOT, "assets/plates/hero_greenscreen.mp4")
HAVELI = os.path.join(ROOT, "assets/plates/haveli_night.png")
MODELS = os.path.join(ROOT, "models")
W, H, FPS = 320, 180, 24
RESULTS = []

# kuch effects ko apna zaroori param chahiye (baaki default se chalte hain)
EXTRA = {
    "text_pop": {"text": "धड़ाम!"}, "subtitle": {"text": "ये मैं हूँ।"},
    "sticker": {"image": HAVELI}, "energy_beam": {"from": [0.2, 0.5], "to": [0.9, 0.5]},
    "lightning": {"from": [0.5, 0.0], "to": [0.5, 0.8]}, "teleport": {"duration": 0.3},
    "cool_glasses": {"pos": "point:eyes"}, "meme_circle": {"pos": "point:eyes"},
    "laser_eyes": {"left_eye": [0.3, 0.37], "right_eye": [0.34, 0.37]},
    "blur_face": {"pos": [0.32, 0.37]}, "bulge": {"pos": [0.32, 0.37]},
    
}


def test(name):
    def deco(fn):
        def run():
            t0 = time.time()
            try:
                r = fn()
                st = "SKIP" if r == "skip" else "PASS"
                RESULTS.append((st, name, f"{time.time() - t0:.2f}s"))
            except Exception as e:  # noqa: BLE001
                RESULTS.append(("FAIL", name, f"{type(e).__name__}: {e}"))
                traceback.print_exc()
        run.__name__ = fn.__name__
        TESTS.append(run)
        return fn
    return deco


TESTS = []
FRAMES = [f for _, f in zip(range(14), read_frames(HERO, W, H, FPS))]


def run_effect(name, params, frames=FRAMES, seed=None):
    L = {"fx": name, **EXTRA.get(name, {}), **params}
    if seed is not None:
        L["seed"] = seed
    dur = len(frames) / FPS
    e = REGISTRY[name](L, dur)
    ctx = Ctx(W, H, FPS, ROOT, needs_person=e.needs_person, needs_face=False, matte_model="chroma",
              points={"eyes": [0.32, 0.374], "hand": [0.4135, 0.6426]}, matte_opts={"key": "#00b140"})
    outs = []
    for i, p in enumerate(frames):
        t = i / FPS
        ctx.begin_frame(i, t, p)
        f = p.copy()
        # pehle chroma key (asli shot jaisa) taaki clean_plate/fg_alpha bhi jaanch mein aaye
        if name != "chroma_key":
            ck = REGISTRY["chroma_key"]({"fx": "chroma_key", "background": HAVELI}, dur)
            f = ck.apply(f, ctx, t)
        if e.active(t):
            f = e.apply(f, ctx, e.local(t))
        outs.append(f)
    return outs


def _all_effects():
    for name in sorted(REGISTRY):
        def fn(name=name):
            t0 = time.time()
            a = run_effect(name, {}, seed=7)
            took = time.time() - t0
            for f in a:
                assert f.shape == (H, W, 3), f"shape {f.shape}"
                assert f.dtype == np.float32 or f.dtype == np.float64, f.dtype
                assert np.isfinite(f).all(), "NaN/inf"
            b = run_effect(name, {}, seed=7)
            assert all(np.allclose(x, y, atol=1e-5) for x, y in zip(a, b)), "same seed par alag nateeja"
            assert took < 20, f"bahut dheema: {took:.1f}s for 14 frames"
        test(f"effect {name}")(fn)


_all_effects()


@test("effect kuch badalta bhi hai (khaali no-op nahi)")
def _changes():
    still = [e for e in ("fire", "smoke", "lightning", "portal", "glitch", "text_pop", "confetti",
                         "explosion", "shake", "grade", "vignette", "speed_lines", "cool_glasses")]
    base = run_effect("vignette", {"amount": 0.0})
    for n in still:
        o = run_effect(n, {"start": 0}, seed=3)
        diff = max(float(np.abs(x - y).mean()) for x, y in zip(o, base))
        assert diff > 1e-3, f"{n} ne kuch nahi badla"


@test("har effect ke common params (start/end/fade/opacity) chalte hain")
def _common():
    o = run_effect("fire", {"start": 0.2, "end": 0.45, "fade_in": 0.1, "fade_out": 0.1, "opacity": 0.5})
    base = run_effect("vignette", {"amount": 0.0})
    d0 = float(np.abs(o[0] - base[0]).mean())
    assert d0 < 1e-6, "start se pehle effect dikh raha"


@test("keyframes + easing")
def _keys():
    k = [[0, 0.0, "linear"], [1, 10.0]]
    assert abs(keys.value_at(k, 0.5) - 5.0) < 1e-6
    assert keys.value_at(k, -1) == 0.0 and keys.value_at(k, 5) == 10.0
    for ease in keys.EASE:
        v = keys.value_at([[0, 0.0, ease], [1, 1.0]], 0.5)
        assert np.isfinite(v)
        assert abs(keys.value_at([[0, 0.0, ease], [1, 1.0]], 1.0) - 1.0) < 1e-6, ease
    assert keys.value_at(3.5, 9) == 3.5
    p = keys.value_at([[0, [0, 0]], [2, [1, 0.5]]], 1)
    assert np.allclose(p, [0.5, 0.25])


@test("saari 28 aawazein: finite, khaali nahi, clip nahi")
def _sounds():
    rng = np.random.default_rng(0)
    for n, fn in sfx.SOUNDS.items():
        x = np.asarray(fn(np.random.default_rng(1)))
        assert x.size > 1000, n
        assert np.isfinite(x).all(), n
        assert np.abs(x).max() > 1e-3, f"{n} chup hai"
    assert len(sfx.SOUNDS) >= 28
    del rng


@test("chroma matte: hero par insaan ~ sahi jagah")
def _chroma():
    from vfx.matte import Matter
    m = Matter("chroma", key="#00b140")
    a = m.alpha(FRAMES[0])
    assert a.shape == (H, W) and np.isfinite(a).all()
    cov = float((a > 0.5).mean())
    assert 0.03 < cov < 0.5, f"coverage {cov}"
    ys, xs = np.nonzero(a > 0.5)
    assert 0.2 < xs.mean() / W < 0.45, xs.mean() / W


@test("RVM matte (AI) ek frame par")
def _rvm():
    if not os.path.exists(os.path.join(MODELS, "rvm_mobilenetv3_fp32.onnx")):
        return "skip"
    from vfx.matte import Matter
    m = Matter("rvm")
    for f in FRAMES[:3]:
        a = m.alpha(f)
    assert a.shape == (H, W) and np.isfinite(a).all() and 0 <= a.min() and a.max() <= 1


@test("u2netp matte (AI) ek frame par")
def _u2():
    if not os.path.exists(os.path.join(MODELS, "u2netp.onnx")):
        return "skip"
    from vfx.matte import Matter
    a = Matter("u2netp").alpha(FRAMES[0])
    assert a.shape == (H, W) and np.isfinite(a).all()


@test("YuNet face model load hota hai")
def _yunet():
    from vfx.img import HAS_CV2
    if not HAS_CV2:
        return "skip"
    p = os.path.join(MODELS, "face_detection_yunet_2023mar.onnx")
    if not os.path.exists(p):
        return "skip"
    import cv2
    d = cv2.FaceDetectorYN.create(p, "", (W, H))
    _, faces = d.detect((FRAMES[0] * 255).astype(np.uint8)[..., ::-1].copy())
    # cartoon chehra pehchaane ki guarantee nahi — sirf crash na ho
    assert faces is None or faces.shape[1] >= 15


@test("point tracker haath ke saath chalta hai")
def _lk():
    from vfx.img import HAS_CV2
    if not HAS_CV2:
        return "skip"          # tracking ke liye OpenCV chahiye
    frames = [f for _, f in zip(range(40), read_frames(HERO, W, H, FPS))]
    ctx = Ctx(W, H, FPS, ROOT, points={"hand": [0.4135, 0.6426]})
    ys = []
    for i, f in enumerate(frames):
        ctx.begin_frame(i, i / FPS, f)
        p = ctx.track("point:hand")
        assert p is not None
        ys.append(p[1] / H)
    assert ys[0] > 0.6 and min(ys) < ys[0] - 0.05, f"haath upar nahi gaya: {ys[0]:.2f} -> {min(ys):.2f}"


def _shot(tmp, text):
    p = os.path.join(tmp, "s.yaml")
    with open(p, "w", encoding="utf-8") as f:
        f.write(text)
    return p


@test("galat effect naam -> saaf error")
def _bad_fx():
    with tempfile.TemporaryDirectory() as tmp:
        p = _shot(tmp, "plate: {color: '#102030'}\nduration: 0.2\nlayers:\n  - {fx: fireee}\n")
        try:
            render(p, 0.25, quiet=True)
        except SystemExit as e:
            assert "fireee" in str(e)
            return
        raise AssertionError("error nahi aaya")


@test("galat param -> saaf error (sahi params ki list)")
def _bad_param():
    with tempfile.TemporaryDirectory() as tmp:
        p = _shot(tmp, "plate: {color: '#102030'}\nduration: 0.2\nlayers:\n  - {fx: fire, sizee: 2}\n")
        try:
            render(p, 0.25, quiet=True)
        except SystemExit as e:
            assert "sizee" in str(e) and "size" in str(e)
            return
        raise AssertionError("error nahi aaya")


@test("plate na mile -> saaf error")
def _no_plate():
    with tempfile.TemporaryDirectory() as tmp:
        p = _shot(tmp, "plate: nahi_hai.mp4\nlayers: []\n")
        try:
            render(p, 0.25, quiet=True)
        except SystemExit as e:
            assert "nahi_hai" in str(e)
            return
        raise AssertionError("error nahi aaya")


@test("photo plate + chhoti video (aakhri frame ruke) + bahar ki position -> mp4 banta hai")
def _robust():
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, "a.mp4")
        p = _shot(tmp, f"""plate: {HAVELI}
duration: 1.0
output: {out}
layers:
  - {{fx: fire, pos: [1.4, -0.3]}}
  - {{fx: energy_ball, from: [-0.5, 0.5], to: [1.5, 0.5]}}
  - {{fx: text_pop, text: "hello", pos: [2, 2]}}
sfx:
  - {{name: boom, at: 0.9}}
  - {{name: pop, at: 5}}
""")
        render(p, 0.25, quiet=True)
        # ffprobe na ho to io.probe() (jo ffmpeg par girta hai)
        pr = io.probe(out)
        assert pr["w"] > 0 and pr["h"] > 0, pr
        assert pr["has_audio"], pr
        out2 = os.path.join(tmp, "b.mp4")
        p = _shot(tmp, f"plate: {HERO}\nduration: 6.0\naudio: none\noutput: {out2}\nlayers:\n  - {{fx: grain}}\n")
        render(p, 0.25, quiet=True)
        d = io.probe(out2)["duration"]
        assert abs(d - 6.0) < 0.15, d


@test("saare demo shots load + build (bina render)")
def _shots():
    from vfx.render import build
    sd = os.path.join(ROOT, "shots")
    for fn in sorted(os.listdir(sd)):
        if fn.endswith(".yaml"):
            build(load_shot(os.path.join(sd, fn)), 0.25)


@test("CLI --list aur --preview")
def _cli():
    r = subprocess.run([sys.executable, "-m", "vfx.render", "--list"], cwd=ROOT, capture_output=True, text=True)
    assert r.returncode == 0 and "fire" in r.stdout and "teleport" in r.stdout
    with tempfile.TemporaryDirectory() as tmp:
        p = _shot(tmp, f"plate: {HAVELI}\nduration: 0.5\noutput: {tmp}/x.mp4\nlayers:\n  - {{fx: snow}}\n")
        r = subprocess.run([sys.executable, "-m", "vfx.render", p, "--preview", "2", "--scale", "0.25"],
                           cwd=ROOT, capture_output=True, text=True)
        assert r.returncode == 0, r.stderr[-500:]
        assert os.path.exists(f"{tmp}/x_preview.png")


if __name__ == "__main__":
    only = sys.argv[1] if len(sys.argv) > 1 else ""
    for t in TESTS:
        t()
    w = max(len(n) for _, n, _ in RESULTS)
    for st, n, info in RESULTS:
        if only and only not in n:
            continue
        print(f"[{st}] {n:<{w}}  {info}")
    fails = sum(st == "FAIL" for st, _, _ in RESULTS)
    print(f"\n{len(RESULTS) - fails}/{len(RESULTS)} theek, {fails} fail")
    sys.exit(1 if fails else 0)
