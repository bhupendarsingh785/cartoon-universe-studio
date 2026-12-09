"""
sfx.py — VFX ke saath aawaz. Sab code se banti hai (koi download/copyright nahi), ya apni file do.

Shot YAML:
  sfx:
    - {name: boom, at: 2.0, vol: -2}              # code wali aawaz
    - {name: zap, at: 1.6, duration: 2.0, pan: 0.4}
    - {file: inputs/meri_aawaz.wav, at: 0.5}      # apni file (wav/mp3/ogg)
  audio: keep        # plate video ki apni aawaz bhi rakho (default keep), 'none' = sirf sfx

Physics (physics.py):
    - {name: thunder, at: "bijli.start", distance: 1200}   # 1200 m door: 3.5 s der, dheemi, sirf gadgadahat
    - {name: boom, at: "gend.impact"}                      # layer `id: gend` ki pehli takkar ke pal par
    - {name: punch, at: "gend.impact2+0.02"}               # doosri takkar, +20 ms
  distance (m): der = d/c (c = 343 m/s @ 20°C) + hawa oonchi aawaz sokh leti hai (door ki garaj = sirf gadgadahat).
                kitni tez — woh `vol` se (python -m vfx.physics sound 1200 asli dB fark bhi batata hai).

Aawazein:
  power/action : whoosh, boom, zap, beam, charge, laser, punch, shot, shockwave, sparkle, portal,
                 teleport, glitch, fire (bed), thunder, wind (bed), bats, rumble
  comedy       : rimshot (ba-dum-tss), record_scratch, boing, slide_up, slide_down, pop, ding,
                 dramatic (dun dun dunnn), cartoon_run, quack
"""
import os
import re

import numpy as np
from scipy import signal

SR = 44100


def _t(d):
    return np.arange(int(d * SR)) / SR


def _env(n, a, r):
    t = np.arange(n) / SR
    return (np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(r, 1e-4))).astype(np.float32)


def _bp(x, lo, hi, order=2):
    sos = signal.butter(order, [lo / (SR / 2), min(hi / (SR / 2), 0.99)], "band", output="sos")
    return signal.sosfilt(sos, x).astype(np.float32)


def _lp(x, f, order=2):
    sos = signal.butter(order, min(f / (SR / 2), 0.99), "low", output="sos")
    return signal.sosfilt(sos, x).astype(np.float32)


def _hp(x, f, order=2):
    sos = signal.butter(order, f / (SR / 2), "high", output="sos")
    return signal.sosfilt(sos, x).astype(np.float32)


def _noise(n, rng):
    return rng.standard_normal(n).astype(np.float32)


def _brown(n, rng):
    b = np.cumsum(rng.standard_normal(n)).astype(np.float32)
    b = _hp(b, 20)
    return b / (np.abs(b).max() + 1e-9)


def _sweep(f0, f1, d, harm=(1.0,), curve="exp"):
    t = _t(d)
    if curve == "exp":
        f = f0 * (f1 / f0) ** (t / d)
    else:
        f = f0 + (f1 - f0) * t / d
    ph = 2 * np.pi * np.cumsum(f) / SR
    return sum(a * np.sin(k * ph) for k, a in enumerate(harm, 1)).astype(np.float32)


# ------------------------------------------------------------ power / action
def whoosh(rng, duration=0.7, **_):
    n = int(duration * SR)
    x = _noise(n, rng)
    t = np.linspace(0, 1, n)
    out = np.zeros(n, np.float32)
    for i in range(0, n, 512):                       # chalta hua band-pass (hawa chirti hui)
        f = 300 + 2500 * np.sin(np.pi * t[i]) ** 2
        seg = x[i:i + 1024]
        out[i:i + 1024] += _bp(seg, f * 0.6, f * 1.4)[: len(out[i:i + 1024])] * 0.5
    return out * np.sin(np.pi * t) ** 2


def boom(rng, duration=2.5, **_):
    n = int(duration * SR)
    t = _t(duration)
    sub = np.sin(2 * np.pi * np.cumsum(55 * np.exp(-t * 2) + 28) / SR).astype(np.float32) * _env(n, 0.005, 0.9)
    crack = _hp(_noise(n, rng), 800) * _env(n, 0.001, 0.08) * 0.6
    rumble = _lp(_brown(n, rng), 220) * _env(n, 0.02, duration / 2.5) * 1.2
    debris = _bp(_noise(n, rng), 1500, 6000) * _env(n, 0.05, 0.4) * 0.15
    return np.tanh((sub * 1.2 + crack + rumble + debris) * 1.4)


def zap(rng, duration=0.6, **_):
    n = int(duration * SR)
    pulses = np.zeros(n, np.float32)
    k = 0
    while k < n:
        L = int(rng.integers(30, 400))
        pulses[k:k + L] = rng.uniform(0.3, 1.0) * np.sign(rng.standard_normal())
        k += L + int(rng.integers(20, 900))
    x = _bp(pulses + _noise(n, rng) * 0.3, 1200, 9000) * _env(n, 0.002, duration / 2)
    return np.tanh(x * 3) * 0.7


def beam(rng, duration=2.0, **_):
    """Lagataar power-beam: neeche ki gunjan + bijli jaisi bhinbhinahat + upar ki cheekh."""
    n = int(duration * SR)
    t = _t(duration)
    hum = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) / k
              for k, f in enumerate((70, 140, 211, 283), 1)).astype(np.float32)
    buzz = _bp(_noise(n, rng), 2000, 7000) * (0.5 + 0.5 * np.sin(2 * np.pi * 31 * t)) * 0.5
    whine = np.sin(2 * np.pi * np.cumsum(1800 + 60 * np.sin(2 * np.pi * 5 * t)) / SR).astype(np.float32) * 0.15
    env = np.minimum(1, t / 0.08) * np.minimum(1, (duration - t) / 0.25)
    return np.tanh((hum * 0.6 + buzz + whine) * env * 1.2).astype(np.float32)


def charge(rng, duration=1.2, **_):
    n = int(duration * SR)
    s = _sweep(120, 900, duration, (1, 0.5, 0.3, 0.2))
    sh = _hp(_noise(n, rng), 3000) * np.linspace(0, 1, n) ** 2 * 0.3
    return (s * 0.5 * np.linspace(0.1, 1, n) ** 1.5 + sh).astype(np.float32)


def laser(rng, duration=0.35, **_):
    n = int(duration * SR)
    return _sweep(2400, 300, duration, (1, 0.3)) * _env(n, 0.002, duration / 3) * 0.7


def punch(rng, duration=0.35, **_):
    n = int(duration * SR)
    t = _t(duration)
    thump = np.sin(2 * np.pi * np.cumsum(140 * np.exp(-t * 25) + 50) / SR).astype(np.float32) * _env(n, 0.001, 0.08)
    slap = _bp(_noise(n, rng), 1000, 5000) * _env(n, 0.0005, 0.02)
    return np.tanh((thump * 1.3 + slap) * 1.5)


def shot(rng, duration=0.8, **_):
    n = int(duration * SR)
    crack = _hp(_noise(n, rng), 400) * _env(n, 0.0005, 0.03)
    body = _lp(_noise(n, rng), 1200) * _env(n, 0.001, 0.12)
    tail = _lp(_brown(n, rng), 300) * _env(n, 0.01, 0.35) * 0.5
    return np.tanh((crack * 1.5 + body + tail) * 2) * 0.8


def shockwave(rng, duration=1.2, **_):
    return boom(rng, duration) * 0.6 + whoosh(rng, duration) * 0.6


def sparkle(rng, duration=1.2, **_):
    n = int(duration * SR)
    out = np.zeros(n, np.float32)
    for _ in range(18):
        a = int(rng.integers(0, int(n * 0.7)))
        f = rng.choice([1568, 1760, 2093, 2349, 2637, 3136])
        L = n - a
        tt = np.arange(L) / SR
        out[a:] += (np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.25) * rng.uniform(0.1, 0.3)).astype(np.float32)
    return out


def portal(rng, duration=2.5, **_):
    n = int(duration * SR)
    t = _t(duration)
    swirl = _bp(_noise(n, rng), 200, 1200) * (0.6 + 0.4 * np.sin(2 * np.pi * 2.5 * t))
    hum = (np.sin(2 * np.pi * 55 * t) + 0.5 * np.sin(2 * np.pi * 82.4 * t)).astype(np.float32) * 0.4
    env = np.minimum(1, t / 0.6) * np.minimum(1, (duration - t) / 0.5)
    return ((swirl + hum) * env).astype(np.float32)


def teleport(rng, duration=1.0, **_):
    return (_sweep(300, 2500, duration, (1, 0.4)) * _env(int(duration * SR), 0.05, duration / 2) * 0.4
            + sparkle(rng, duration) * 0.8)


def glitch(rng, duration=0.5, **_):
    n = int(duration * SR)
    out = np.zeros(n, np.float32)
    k = 0
    while k < n:
        L = int(rng.integers(200, 3000))
        kind = rng.integers(0, 3)
        seg = _t(L / SR)
        if kind == 0:
            out[k:k + L] = np.sign(np.sin(2 * np.pi * rng.uniform(200, 2000) * seg))[: n - k] * 0.4
        elif kind == 1:
            out[k:k + L] = _noise(L, rng)[: n - k] * 0.3
        k += L + int(rng.integers(0, 1500))
    return out


def fire(rng, duration=3.0, **_):
    n = int(duration * SR)
    base = _lp(_brown(n, rng), 400) * 0.6
    pops = np.zeros(n, np.float32)
    for i in rng.integers(0, max(1, n - 2000), int(duration * 15)):
        L = int(rng.integers(80, 1200))
        pops[i:i + L] += _noise(L, rng) * _env(L, 0.0003, L / SR / 5) * rng.uniform(0.2, 1)
    return base + _hp(pops, 1000) * 0.5


def thunder(rng, duration=4.0, **_):
    n = int(duration * SR)
    crack = _hp(_noise(n, rng), 1500) * _env(n, 0.002, 0.12) * 0.7
    roll = _lp(_brown(n, rng), 160)
    lfo = np.interp(np.arange(n), np.linspace(0, n, 20), rng.uniform(0.3, 1, 20)).astype(np.float32)
    return np.tanh((crack + roll * lfo * _env(n, 0.2, duration / 2.5) * 1.3) * 1.2)


def wind(rng, duration=4.0, **_):
    n = int(duration * SR)
    lfo = np.interp(np.arange(n), np.linspace(0, n, 8), rng.uniform(0.2, 1, 8)).astype(np.float32)
    return (_lp(_brown(n, rng), 500) * 0.7 + _bp(_noise(n, rng), 500, 1200) * 0.15) * lfo


def bats(rng, duration=2.0, **_):
    n = int(duration * SR)
    out = np.zeros(n, np.float32)
    for s in np.arange(0, duration, 1 / 11):
        a = int((s + rng.uniform(-0.01, 0.01)) * SR)
        L = int(0.05 * SR)
        if 0 <= a and a + L < n:
            out[a:a + L] += _bp(_noise(L, rng), 600, 3000) * _env(L, 0.004, 0.015) * rng.uniform(0.5, 1)
    for _ in range(int(duration * 3)):
        a = int(rng.integers(0, max(1, n - 2000)))
        L = 1500
        out[a:a + L] += _sweep(8000, 5500, L / SR) * _env(L, 0.002, 0.01) * 0.1
    return out


def rumble(rng, duration=3.0, **_):
    n = int(duration * SR)
    return _lp(_brown(n, rng), 90) * 1.2


# ------------------------------------------------------------ comedy
def rimshot(rng, **_):
    """Ba-dum-tss: do drum thok + cymbal."""
    d = 1.6
    n = int(d * SR)
    out = np.zeros(n, np.float32)

    def drum(f, at, decay=0.12, amp=1.0):
        L = int(0.4 * SR)
        tt = np.arange(L) / SR
        x = (np.sin(2 * np.pi * np.cumsum(f * (1 + 0.6 * np.exp(-tt * 30))) / SR) * np.exp(-tt / decay)).astype(np.float32)
        x += _bp(_noise(L, rng), 1500, 6000) * _env(L, 0.0005, 0.03) * 0.4
        s = int(at * SR)
        out[s:s + L] += x[: n - s] * amp
    drum(190, 0.0)
    drum(150, 0.22)
    L = int(1.3 * SR)
    cym = _hp(_noise(L, rng), 5000) * _env(L, 0.001, 0.35) * 0.45
    s = int(0.45 * SR)
    out[s:s + L] += cym[: n - s]
    drum(85, 0.45, 0.2, 0.8)
    return out


def record_scratch(rng, **_):
    d = 0.6
    n = int(d * SR)
    t = _t(d)
    rate = 1 + 3 * np.sin(2 * np.pi * 2.2 * t) * np.exp(-t * 2)
    pos = np.cumsum(rate) / SR
    x = _bp(np.interp(pos * SR * 0.3 % (n - 1), np.arange(n), _noise(n, rng)), 300, 4000)
    return np.tanh(x * 2 * _env(n, 0.005, 0.25)) * 0.6


def boing(rng, **_):
    d = 0.9
    n = int(d * SR)
    t = _t(d)
    f = 180 + 120 * np.sin(2 * np.pi * 9 * t) * np.exp(-t * 3) + 140 * np.exp(-t * 4)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(n, 0.005, 0.35)).astype(np.float32) * 0.8


def slide_up(rng, **_):
    d = 0.7
    t = _t(d)
    f = 400 * 3 ** (t / d) * (1 + 0.03 * np.sin(2 * np.pi * 7 * t))
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 0.5).astype(np.float32) * 0.5


def slide_down(rng, **_):
    return slide_up(rng)[::-1].copy()


def pop(rng, **_):
    d = 0.15
    n = int(d * SR)
    return (_sweep(900, 300, d) * _env(n, 0.001, 0.03) + _hp(_noise(n, rng), 2000) * _env(n, 0.0005, 0.008)) * 0.8


def ding(rng, **_):
    d = 1.5
    t = _t(d)
    x = sum(a * np.sin(2 * np.pi * 1318.5 * r * t) * np.exp(-t / dd)
            for r, a, dd in ((1, 1, 0.6), (2.76, 0.3, 0.2), (5.4, 0.15, 0.1)))
    return x.astype(np.float32) * 0.4


def dramatic(rng, **_):
    """Dun dun dunnn (dramatic meme): 3 neeche jaate sur, pital-baaje jaisa."""
    d = 2.6
    n = int(d * SR)
    out = np.zeros(n, np.float32)
    for at, f, L in ((0.0, 196.0, 0.32), (0.38, 185.0, 0.32), (0.76, 164.8, 1.8)):
        m = int(L * SR)
        tt = np.arange(m) / SR
        vib = 1 + 0.01 * np.sin(2 * np.pi * 5 * tt) * np.minimum(1, tt / 0.4)
        x = sum(np.sin(2 * np.pi * f * k * vib * tt) / k ** 0.9 for k in range(1, 9)).astype(np.float32)
        x = _lp(x, 2500) * np.minimum(1, tt / 0.02) * np.minimum(1, (L - tt) / 0.15)
        s = int(at * SR)
        out[s:s + m] += x[: n - s] * 0.35
    return np.tanh(out * 1.3)


def cartoon_run(rng, duration=1.0, **_):
    n = int(duration * SR)
    out = np.zeros(n, np.float32)
    for s in np.arange(0, duration, 0.07):
        a = int(s * SR)
        L = int(0.05 * SR)
        if a + L < n:
            out[a:a + L] += _sweep(500 + 200 * (int(s / 0.07) % 2), 300, L / SR) * _env(L, 0.001, 0.02)
    return out * 0.6


def quack(rng, **_):
    d = 0.3
    n = int(d * SR)
    t = _t(d)
    saw = signal.sawtooth(2 * np.pi * np.cumsum(420 - 200 * t / d) / SR).astype(np.float32)
    return _bp(saw, 600, 2500) * _env(n, 0.01, 0.12)


SOUNDS = {k: v for k, v in globals().items() if callable(v) and not k.startswith("_")
          and k not in ("build_audio", "load_file", "mix_in", "signal", "validate_sfx", "resolve_at")}

_AT = re.compile(r"^\s*([A-Za-z0-9_]+\.[A-Za-z0-9_]+)\s*([+-]\s*[0-9.]+)?\s*$")
SFX_KEYS = {"name", "file", "at", "vol", "pan", "duration", "pitch", "seed", "distance", "note"}


def resolve_at(ev, events, temp_c=20.0):
    """sfx ka asli samay: number, ya "id.event(+/-sec)", + doori ki der. Returns (sec, note)."""
    at = ev.get("at", 0)
    note = ""
    if isinstance(at, str):
        m = _AT.match(at)
        if not m or m.group(1) not in events:
            raise ValueError(f"sfx at '{at}' nahi mila. Events: {sorted(events) or 'koi nahi (layer ko id: do)'}")
        base = events[m.group(1)]
        at = base + (float(m.group(2).replace(" ", "")) if m.group(2) else 0.0)
        note = f"  (= {m.group(1)})"
    at = float(at)
    d = float(ev.get("distance", 0) or 0)
    if d > 0:
        from .physics import sound_delay
        dl = sound_delay(d, temp_c)
        note += f"  (+{dl:.2f}s: {d:g} m door)"
        at += dl
    return at, note


def validate_sfx(shot, events, absfn):
    """Render se PEHLE har sfx jaancho (naam, file, samay) — 10 min render ke baad error nahi."""
    evs = shot.get("sfx") or []
    if not isinstance(evs, list):
        raise ValueError("sfx: ek list honi chahiye")
    a = str(shot.get("audio", "keep")).lower()
    if a not in ("keep", "none"):
        raise ValueError(f"audio: '{a}' — keep ya none")
    for i, ev in enumerate(evs):
        if not isinstance(ev, dict):
            raise ValueError(f"sfx {i + 1}: {{name: ..., at: ...}} jaisa hona chahiye")
        bad = set(ev) - SFX_KEYS
        if bad:
            raise ValueError(f"sfx {i + 1}: anjaan {sorted(bad)}. Chalne wale: {sorted(SFX_KEYS)}")
        if "file" in ev:
            p = absfn(shot, ev["file"])
            if not p or not os.path.exists(p):
                raise ValueError(f"sfx {i + 1}: file nahi mili: {ev['file']}")
            ev["file"] = p
            try:                                  # kharab/khaali audio abhi pakdo, render ke baad nahi
                if len(load_file(p)) == 0:
                    raise ValueError("khaali")
            except Exception as e:  # noqa: BLE001
                raise ValueError(f"sfx {i + 1}: aawaz file padh nahi paaye ({ev['file']}): {e}") from None
        elif ev.get("name") not in SOUNDS:
            raise ValueError(f"sfx {i + 1}: '{ev.get('name')}' nahi hai. Chalne wale: {', '.join(sorted(SOUNDS))}")
        for k in ("vol", "pan", "duration", "pitch", "distance"):
            if k in ev and (isinstance(ev[k], bool) or not isinstance(ev[k], (int, float))):
                raise ValueError(f"sfx {i + 1}: {k} number hona chahiye")
        if "duration" in ev and not 0.02 <= float(ev["duration"]) <= 600:
            raise ValueError(f"sfx {i + 1}: duration 0.02..600 sec")
        if float(ev.get("distance", 0) or 0) < 0:
            raise ValueError(f"sfx {i + 1}: distance 0 ya zyada (metre)")
        resolve_at(ev, events)


def _air(clip, distance):
    """Hawa ka sokhna (har frequency alag) — FFT mein, ISO 9613 jaisa andaza."""
    from .physics import air_absorption_db
    n = clip.shape[0]
    f = np.fft.rfftfreq(n, 1 / SR)
    g = 10 ** (-air_absorption_db(f, distance) / 20)
    X = np.fft.rfft(clip, axis=0)
    X *= g[:, None] if clip.ndim == 2 else g
    # inverse-square se awaaz kam karna yahan nahi: kitni tez sunani hai woh aap `vol` se tay karte ho
    # (warna door ki garaj baaki mix ke saamne gayab ho jaati). Physics der + door ka 'rang' deti hai.
    return np.fft.irfft(X, n, axis=0).astype(np.float32)


# ------------------------------------------------------------ mixing
def load_file(path):
    from .io import extract_audio
    if path.lower().endswith(".wav"):
        from scipy.io import wavfile
        sr, d = wavfile.read(path)
        d = d.astype(np.float32) / (32768.0 if d.dtype == np.int16 else (2 ** 31 if d.dtype == np.int32 else 1.0))
        if d.ndim == 1:
            d = np.stack([d, d], 1)
        if sr != SR:
            from math import gcd
            g = gcd(SR, sr)
            d = signal.resample_poly(d, SR // g, sr // g, axis=0).astype(np.float32)
        return d
    a = extract_audio(path, SR)
    if a is None:
        raise ValueError(f"aawaz nahi padh paya: {path}")
    return a


def mix_in(canvas, clip, at, vol_db=0.0, pan=0.0):
    if clip.ndim == 1:
        ang = (np.clip(pan, -1, 1) + 1) * np.pi / 4
        clip = np.stack([clip * np.cos(ang), clip * np.sin(ang)], 1) * 1.41
    if at < 0:                                   # shuru se pehle wala hissa kaato (poori clip khiske nahi)
        clip = clip[int(-at * SR):]
        at = 0.0
    s = int(at * SR)
    if s >= len(canvas) or len(clip) == 0:
        return canvas
    e = min(len(canvas), s + len(clip))
    canvas[s:e] += clip[: e - s] * 10 ** (vol_db / 20)
    return canvas


def build_audio(shot, dur, plate_path, sr=SR, events=None, temp_c=20.0):
    """Plate ki aawaz (agar 'keep') + saare sfx -> (n, 2). Kuch na ho to None."""
    sfx_list = shot.get("sfx") or []
    keep = str(shot.get("audio", "keep")).lower() == "keep"
    base = None
    if keep and plate_path and not plate_path.lower().endswith((".png", ".jpg", ".jpeg", ".webp", ".bmp")):
        from .io import extract_audio
        base = extract_audio(plate_path, sr, 0.0, dur)
    if base is None and not sfx_list:
        return None
    n = int(dur * sr)
    canvas = np.zeros((n, 2), np.float32)
    if base is not None:
        canvas[: min(n, len(base))] += base[:n]
    for i, ev in enumerate(sfx_list):
        rng = np.random.default_rng(int(ev.get("seed", i * 17 + 3)))
        if "file" in ev:
            path = ev["file"]
            if not os.path.isabs(path):
                path = os.path.join(shot.get("_dir", "."), path)
            clip = load_file(path)
        else:
            name = ev.get("name")
            if name not in SOUNDS:
                raise SystemExit(f"sfx '{name}' nahi hai. Chalne wale: {sorted(SOUNDS)}")
            kw = {"duration": float(ev["duration"])} if "duration" in ev else {}
            clip = SOUNDS[name](rng, **kw)
            st = float(ev.get("pitch", 0))
            if abs(st) > 0.01:                     # pitch: tez/dheema chala kar (cartoon jaisa)
                r = 2 ** (st / 12)
                clip = signal.resample(clip, max(1, int(len(clip) / r))).astype(np.float32)
        clip = clip / (np.abs(clip).max() + 1e-9) * 0.7
        d = float(ev.get("distance", 0) or 0)
        if d > 0:
            clip = _air(clip, d)
        at, _ = resolve_at(ev, events or {}, temp_c)
        canvas = mix_in(canvas, clip, at, float(ev.get("vol", 0)), float(ev.get("pan", 0)))
    # loudness: -16 LUFS ke aas-paas + limiter (phati aawaz nahi)
    try:
        import pyloudnorm as pyln
        lufs = pyln.Meter(sr).integrated_loudness(canvas)
        if np.isfinite(lufs):
            canvas *= 10 ** ((-16 - lufs) / 20)
    except Exception:
        rms = np.sqrt(np.mean(canvas ** 2)) + 1e-9
        canvas *= 0.1 / rms
    peak = np.abs(canvas).max()
    if peak > 0.95:
        canvas = np.tanh(canvas / peak * 1.2) * 0.95 / np.tanh(1.2)
    return canvas
