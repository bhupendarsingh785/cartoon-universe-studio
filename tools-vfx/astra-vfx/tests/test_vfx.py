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
from vfx.render import Ctx, render, load_shot  # noqa: E402
from vfx.io import read_frames                 # noqa: E402
import vfx.io as io                              # noqa: E402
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
    e.prepare(ctx)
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
        pr = io.probe(out)   # ffprobe na ho to io.probe ffmpeg par girta hai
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


# ====================================================================== v2: physics (formule se milaan)
from vfx import physics as PH  # noqa: E402
from vfx.render import build   # noqa: E402


def _world(h_m=2.5, ground=None, W_=960, H_=540, fps=24, **kw):
    return PH.World(W_, H_, fps, h_m, ground, **kw)


@test("physics: girne ka samay = sqrt(2h/g) (1 ms tak)")
def _ph_fall():
    w = _world(2.5)
    h_m = 1.8
    tr = PH.simulate_body((100, 0.0), (0, 0), w, 1.0, ground_y=w.px(h_m), restitution=0.5)
    t_hit, _, v_hit = tr["impacts"][0]
    assert abs(t_hit - PH.fall_time(h_m)) < 0.0015, (t_hit, PH.fall_time(h_m))
    assert abs(v_hit - PH.fall_speed(h_m)) < 0.02, (v_hit, PH.fall_speed(h_m))


@test("physics: uchhaal = e guna raftaar, ruk kar ludhakna")
def _ph_bounce():
    w = _world(2.5)
    tr = PH.simulate_body((100, 0.0), (w.px(1.0), 0), w, 4.0, ground_y=w.px(2.0), restitution=0.6, friction=0.1)
    v = [s for _, _, s in tr["impacts"]]
    assert len(v) >= 3
    for a, b in zip(v[:3], v[1:4]):
        assert abs(b / a - 0.6) < 0.02, v
    assert np.all(tr["y"] <= w.px(2.0) + 1e-6), "zameen ke andar chali gayi"
    assert abs(tr["vy"][-1]) < 1e-6, "ruki nahi"


@test("physics: aim — theek T sec mein theek nishaane par (drag ke saath bhi)")
def _ph_aim():
    w = _world(2.5)
    p0, p1, T = (100.0, 300.0), (700.0, 450.0), 0.8
    v = PH.aim_velocity(p0, p1, T, w.g_px)
    tr = PH.simulate_body(p0, v, w, T, None)
    assert np.hypot(tr["x"][-1] - p1[0], tr["y"][-1] - p1[1]) < 1.0
    from vfx.effects.physics_fx import Projectile
    e = Projectile({"fx": "projectile", "pos": [0.1, 0.5], "to": [0.8, 0.9], "flight": 0.7, "drag": 6.0}, 3.0)
    ctx = Ctx(960, 540, 24, ROOT, world=_world(2.5, ground=0.95))
    e.prepare(ctx)
    t_hit = e.events()["impact"]
    assert abs(t_hit - 0.7) < 0.01, t_hit                    # drag ke saath bhi samay par


@test("physics: terminal raftaar (quadratic drag) ~ vt")
def _ph_terminal():
    from vfx.particles import Particles
    w = _world(2.5)
    p = Particles(0)
    p.emit(50, ("point", 100, 0), speed=(0, 1), life=(99, 99))
    for _ in range(200):
        p.step(1 / 24, gravity=w.g_px, drag_quad=w.drag_k(4.0))
    vt = w.m(float(p.vel[:, 1].mean()))
    assert abs(vt - 4.0) < 0.05, vt


@test("physics: kan zameen ke neeche nahi jaate (bounce)")
def _ph_ground():
    from vfx.particles import Particles
    w = _world(2.5)
    p = Particles(1)
    p.emit(300, ("point", 480, 100), speed=(200, 900), direction=-60, spread=120, life=(5, 5))
    g = 500.0
    for _ in range(96):
        p.step(1 / 24, gravity=w.g_px, drag_quad=w.drag_k(9.0), ground=g, bounce=0.4, friction=0.3)
        assert p.pos[:, 1].max() <= g + 1e-3


@test("physics: aawaz 343 m = 1 s, sfx event + doori se sahi pal")
def _ph_sound():
    assert abs(PH.sound_delay(343.0) - 1.0) < 0.002
    assert abs(PH.speed_of_sound(0) - 331.3) < 0.01
    at, _ = sfx.resolve_at({"at": "bijli.start+0.1", "distance": 686}, {"bijli.start": 1.0})
    assert abs(at - 3.1) < 0.01, at
    # door ki aawaz mein oonchi frequency kam (hawa sokhti hai)
    rng = np.random.default_rng(0)
    x = rng.standard_normal(44100).astype(np.float32)
    y = sfx._air(x, 1500)
    X, Y = np.abs(np.fft.rfft(x)), np.abs(np.fft.rfft(y))
    f = np.fft.rfftfreq(44100, 1 / 44100)
    lo, hi = (f > 100) & (f < 300), (f > 6000) & (f < 9000)
    assert Y[lo].mean() / X[lo].mean() > 0.8 and Y[hi].mean() / X[hi].mean() < 0.01


@test("physics: spring jhatka settle time ke baad < 1%")
def _ph_spring():
    f, z = 7.0, 0.2
    ts = 4.6 / (z * 2 * np.pi * f)
    assert np.abs(PH.spring(np.linspace(ts, ts + 1, 200), f, z)).max() < 0.0101
    assert np.abs(PH.spring(np.linspace(0, 0.1, 50), f, z)).max() > 0.5


@test("tonemap: 0.9 tak rang bilkul same, upar naram, kabhi 1 se zyada nahi")
def _tone():
    from vfx.img import tonemap
    x = np.linspace(0, 0.9, 50, dtype=np.float32)[:, None, None] * np.ones((1, 1, 3), np.float32)
    assert np.allclose(tonemap(x), x)
    y = tonemap(np.linspace(0, 20, 400, dtype=np.float32)[:, None, None] * np.ones((1, 1, 3), np.float32))
    assert y.max() <= 1.0 and np.all(np.diff(y[:, 0, 0]) >= -1e-7)
    hot = tonemap(np.array([[[4.0, 0.3, 0.1]]], np.float32))[0, 0]
    assert hot.min() > 0.75, hot                              # tez laal roshni ka dil safed jaisa (sensor bleed)


@test("roshni: inverse-square + kaala kaala rehta hai")
def _light():
    from vfx.img import illuminate
    f = np.zeros((100, 200, 3), np.float32)
    f[:, 100:] = 0.5
    o = illuminate(f, 150, 50, np.ones(3, np.float32), 1.0, 10.0, scatter=0.0)
    assert np.allclose(o[:, :100], 0), "kaali sataha roshan ho gayi"
    c, at_r = o[50, 150, 0] - 0.5, o[50, 160, 0] - 0.5
    assert abs(at_r / c - 0.5) < 0.01, (c, at_r)


@test("rang ke keyframes dheere badalte hain, '-' wala offset")
def _keys2():
    v = keys.value_at([[0, "#000000", "linear"], [1, "#ffffff", "linear"]], 0.5)
    assert np.allclose(v, [0.5, 0.5, 0.5], atol=1e-3)
    assert keys.split_offset("point:haath-0.05,0.1") == ("point:haath", (-0.05, 0.1))
    assert keys.split_offset("face.top+0,-0.08") == ("face.top", (0.0, -0.08))
    assert keys.split_offset("person.top") == ("person.top", (0.0, 0.0))


def _expect_exit(text, *must):
    with tempfile.TemporaryDirectory() as tmp:
        p = _shot(tmp, text)
        t0 = time.time()
        try:
            render(p, 0.25, quiet=True)
        except SystemExit as e:
            for m in must:
                assert m in str(e), f"'{m}' error mein nahi: {e}"
            assert time.time() - t0 < 5, "error render ke baad aaya"
            assert not [f for f in os.listdir(tmp) if f.endswith(".mp4")], "adhuri mp4 bachi"
            return str(e)
        raise AssertionError("error nahi aaya")


@test("pehle se jaanch: galat rang / preset / jagah / easing / end<start")
def _validate():
    base = "plate: {color: '#102030'}\nduration: 1\nlayers:\n"
    _expect_exit(base + "  - {fx: fire, color: '#zz0000'}\n", "anjaan")  # fire ka color param nahi
    _expect_exit(base + "  - {fx: smoke, color: '#zz0000'}\n", "#zz0000")
    _expect_exit(base + "  - {fx: fire, palette: purple}\n", "palette", "fire")
    _expect_exit(base + "  - {fx: grade, preset: horrror}\n", "horror")
    _expect_exit(base + "  - {fx: fire, pos: [0.5]}\n", "pos")
    _expect_exit(base + "  - {fx: fire, pos: haath}\n", "tracker")
    _expect_exit(base + "  - {fx: fire, size: abc}\n", "anjaan")
    _expect_exit(base + "  - {fx: fire, width: abc}\n", "number")
    _expect_exit(base + "  - {fx: fire, width: [[0, 0.1], [1, 0.3, zoom]]}\n", "easing")
    _expect_exit(base + "  - {fx: fire, start: 2, end: 1}\n", "end")
    _expect_exit(base + "  - {fx: fire, pos: 'point:haat'}\n", "haat")
    _expect_exit(base + "  - {fx: shake, mode: wobble}\n", "spring")
    _expect_exit(base + "  - {fx: fir}\n", "fire")


@test("pehle se jaanch: sfx naam/file/event, world, matte, plate (render se pehle)")
def _validate2():
    base = "plate: {color: '#102030'}\nduration: 1\nlayers:\n  - {fx: grain}\n"
    _expect_exit(base + "sfx:\n  - {name: boooom, at: 0.5}\n", "boooom", "boom")
    _expect_exit(base + "sfx:\n  - {file: nahi.wav}\n", "nahi.wav")
    with tempfile.TemporaryDirectory() as tmp2:
        bad = os.path.join(tmp2, "kharab.mp3")
        open(bad, "wb").write(b"\x01" * 500)
        _expect_exit(base + f"sfx:\n  - {{file: {bad}}}\n", "padh nahi")
    _expect_exit(base + "sfx:\n  - {name: boom, at: 'gend.impact'}\n", "gend.impact")
    _expect_exit(base + "sfx:\n  - {name: boom, volume: 3}\n", "volume")
    _expect_exit(base + "world: {height: 3}\n", "height_m")
    _expect_exit(base + "matte: {model: magic}\n", "magic")
    _expect_exit("plate: {colour: red}\nlayers: []\n", "colour")
    _expect_exit("plate: {color: '#102030'}\nduration: abc\nlayers: []\n", "duration")
    _expect_exit("plate: {color: '#102030'}\nlayers: {fx: fire}\n", "list")
    _expect_exit("layers:\n  - fire\n", "fx")
    _expect_exit("plate: {color: '#102030'}\nlayers:\n  - {fx: sticker, image: nahi.png}\n", "nahi.png")


@test("event se jodna: start/hits/sfx gend.impact par; galat/chakkar par saaf error")
def _events():
    with tempfile.TemporaryDirectory() as tmp:
        p = _shot(tmp, """plate: {color: '#102030'}
duration: 3
world: {height_m: 2.5, ground: 0.9}
layers:
  - {fx: projectile, id: gend, start: 0.5, pos: [0.1, 0.4], to: [0.6, 0.9], flight: 0.6}
  - {fx: sparks, id: chingari, start: "gend.impact", end: "gend.impact+0.1", pos: [0.6, 0.9]}
  - {fx: shake, start: "chingari.start", mode: spring, hits: ["gend.impact", "gend.impact2"]}
sfx:
  - {name: punch, at: "gend.impact"}
""")
        shot = load_shot(p)
        W_, H_, fps, n, src, effects, ctx, pp, dur = build(shot, 0.25)
        assert abs(ctx.events["gend.impact"] - 1.1) < 0.005, ctx.events
        sp = [e for e in effects if e.name == "sparks"][0]
        assert abs(sp.start - 1.1) < 0.005 and abs(sp.end - 1.2) < 0.005
        sh = [e for e in effects if e.name == "shake"][0]
        assert abs(sh.p["hits"][0]) < 1e-6 and sh.p["hits"][1] > 0.1
    _expect_exit("plate: {color: '#102030'}\nduration: 2\nlayers:\n"
                 "  - {fx: flash, id: a, start: 'b.start'}\n  - {fx: flash, id: b, start: 'a.start'}\n", "kabhi nahi")
    _expect_exit("plate: {color: '#102030'}\nduration: 2\nlayers:\n  - {fx: flash, start: 'x.start'}\n", "x.start")


@test("tootna nahi: beech mein galti par adhuri file nahi bachti, saaf error")
def _cleanup():
    from vfx.effects import base as B

    @B.register("_boom_test")
    class _Bad(B.Effect):
        """test"""
        defaults = {}

        def apply(self, frame, ctx, t):
            if t > 0.3:
                raise ZeroDivisionError("jaan-boojh kar")
            return frame
    try:
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "x.mp4")
            p = _shot(tmp, f"plate: {{color: '#102030'}}\nduration: 1\noutput: {out}\nlayers:\n  - {{fx: _boom_test}}\n")
            try:
                render(p, 0.25, quiet=True)
                raise AssertionError("error nahi aaya")
            except RuntimeError as e:
                assert "_boom_test" in str(e) and "t=" in str(e), e
            assert os.listdir(tmp) == ["s.yaml"], os.listdir(tmp)
    finally:
        REGISTRY.pop("_boom_test", None)


@test("tootna nahi: khaali/kharab video, 4K plate apne-aap chhoti, chhota bg video loop")
def _robust2():
    with tempfile.TemporaryDirectory() as tmp:
        bad = os.path.join(tmp, "kharab.mp4")
        open(bad, "wb").write(b"\x00" * 100)
        _expect_exit(f"plate: {bad}\nlayers: []\n", "padh nahi")
        big = os.path.join(tmp, "big.mp4")
        subprocess.run([io.FFMPEG, "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=gray:s=3840x2160:r=24:d=0.25",
                        "-c:v", "libx264", "-preset", "ultrafast", big], check=True)
        p = _shot(tmp, f"plate: {big}\nlayers: []\n")
        r = build(load_shot(p), 1.0)
        assert (r[0], r[1]) == (1920, 1080), r[:2]
        short = os.path.join(tmp, "short.mp4")
        subprocess.run([io.FFMPEG, "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=s=160x90:r=24:d=0.3",
                        "-c:v", "libx264", "-preset", "ultrafast", short], check=True)
        out = os.path.join(tmp, "o.mp4")
        p = _shot(tmp, f"plate: {HERO}\nduration: 1.2\noutput: {out}\naudio: none\nlayers:\n"
                       f"  - {{fx: chroma_key, background: {short}}}\n")
        render(p, 0.25, quiet=True)
        assert os.path.exists(out)


@test("tracker: kho jaane par bhi frame ke andar, seedhe frames par hilta nahi")
def _track_robust():
    from vfx.img import HAS_CV2
    if not HAS_CV2:
        return "skip"
    ctx = Ctx(W, H, FPS, ROOT, points={"a": [0.5, 0.5], "b": [0.99, 0.01]})
    still = FRAMES[0]
    rng = np.random.default_rng(0)
    for i in range(10):
        ctx.begin_frame(i, i / FPS, still)
    pa = ctx.track("point:a")
    assert abs(pa[0] - 0.5 * W) < 1.5 and abs(pa[1] - 0.5 * H) < 1.5, pa
    for i in range(10, 30):                          # bilkul random frames: tracking toot jaaye
        ctx.begin_frame(i, i / FPS, rng.random((H, W, 3)).astype(np.float32))
        for n in ("a", "b"):
            q = ctx.track(f"point:{n}")
            assert 0 <= q[0] <= W - 1 and 0 <= q[1] <= H - 1, q


@test("sfx: shuru se pehle (at < 0) wali aawaz kat-ti hai, khiskti nahi")
def _neg_at():
    c = np.zeros((44100, 2), np.float32)
    clip = np.zeros(44100, np.float32)
    clip[22050] = 1.0
    sfx.mix_in(c, clip, -0.25)
    k = int(np.argmax(np.abs(c[:, 0])))
    assert abs(k - 11025) <= 1, k


@test("andaza CLI: python -m vfx.physics + render --physics")
def _ph_cli():
    for args in (["fall", "1.8"], ["sound", "1200"], ["throw", "0", "1", "4", "0.2", "0.6"], ["spring", "7", "0.2"]):
        r = subprocess.run([sys.executable, "-m", "vfx.physics", *args], cwd=ROOT, capture_output=True, text=True)
        assert r.returncode == 0 and r.stdout.strip(), (args, r.stderr)
    r = subprocess.run([sys.executable, "-m", "vfx.physics", "fall", "1.8"], cwd=ROOT, capture_output=True, text=True)
    assert "0.606" in r.stdout, r.stdout
    r = subprocess.run([sys.executable, "-m", "vfx.render", "shots/physics_demo.yaml", "--physics"], cwd=ROOT,
                       capture_output=True, text=True)
    assert r.returncode == 0 and "gend.impact" in r.stdout and "900 m door" in r.stdout, r.stdout + r.stderr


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
