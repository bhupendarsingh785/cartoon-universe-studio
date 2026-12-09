"""
sfx.py — sound effects aur ambience.

Do raaste:
  1. LIBRARY: assets/sfx/ mein asli recording rakho (wav/mp3/ogg/flac).
     Naam = effect ka naam. Ek se zyada versions: kadam_1.wav, kadam_2.wav ...
     (system har baar alag chunta hai, taaki dohraav na lage).
  2. PROCEDURAL: file na mile to numpy se aawaz 'banayi' jaati hai.
     Ye asli recording jitni achhi nahi hoti, par system kabhi rukta nahi,
     aur internet/GPU ki zaroorat nahi.

Asli realism ke liye: Freesound.org (CC0 filter) se downloads assets/sfx mein daalo.
Procedural wale tab bhi beds (hawa, jhingur, baarish) ke liye kaafi achhe hain.

get_sound(name, duration, params, seed) -> mono ya stereo float32
"""
import glob
import os

import numpy as np
from scipy import signal

from .utils import SR, sec, load_audio, lowpass, highpass, bandpass, fade, to_stereo, peak_normalize

ASSET_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "assets", "sfx")

# Hindi naam -> generator naam
ALIASES = {
    "hawa": "wind", "jhingur": "crickets", "baarish": "rain", "bijli": "thunder",
    "dhadkan": "heartbeat", "kadam": "footsteps", "darwaza": "door_creak",
    "chamgadad": "bat_wings", "bhediya": "wolf_howl", "ullu": "owl",
    "ghanta": "bell", "aag": "fire", "ghadi": "clock", "jhatka": "scare_hit",
    "tanav": "tension_rise", "sannata": "room_tone", "dar_dhun": "dark_drone",
    "saans": "breath", "kutta": "dog_bark",
    "rail": "train", "dibba": "train", "seeti": "train_horn", "horn": "train_horn",
    "station_ghanti": "chime", "brake": "train_brake",
}


# ------------------------------------------------------------ helpers
def _rng(seed):
    return np.random.default_rng(seed)


def _white(n, rng):
    return rng.standard_normal(n).astype(np.float32)


def _brown(n, rng):
    b = np.cumsum(rng.standard_normal(n)).astype(np.float32)
    b = highpass(b, 20)
    return b / (np.abs(b).max() + 1e-9)


def _pink(n, rng):
    # Paul Kellet ka seedha filter
    b, a = [0.049922035, -0.095993537, 0.050612699, -0.004408786], [1, -2.494956002, 2.017265875, -0.522189400]
    p = signal.lfilter(b, a, _white(n, rng)).astype(np.float32)
    return p / (np.abs(p).max() + 1e-9)


def _slow_lfo(n, rng, speed=0.15, lo=0.3, hi=1.0):
    """Dheere-dheere badalti random line (hawa ke jhonke ke liye)."""
    pts = max(4, int(n / SR * speed * 4) + 2)
    y = rng.uniform(lo, hi, pts)
    x = np.linspace(0, n, pts)
    return np.interp(np.arange(n), x, y).astype(np.float32)


def _env(n, attack, decay):
    t = np.arange(n) / SR
    e = np.minimum(1.0, t / max(attack, 1e-4)) * np.exp(-t / max(decay, 1e-4))
    return e.astype(np.float32)


def _tone(freq_curve, harmonics=(1.0,)):
    """freq_curve: har sample ki frequency (array). Harmonics ke saath tone."""
    ph = 2 * np.pi * np.cumsum(freq_curve) / SR
    y = np.zeros_like(ph, dtype=np.float32)
    for k, amp in enumerate(harmonics, 1):
        y += amp * np.sin(k * ph).astype(np.float32)
    return y


# ------------------------------------------------------------ beds (lambi aawazein)
def gen_wind(duration=10, rng=None, strength=1.0, **_):
    n = sec(duration)
    out = []
    for ch in range(2):
        low = lowpass(_brown(n, rng), 500) * _slow_lfo(n, rng, 0.2, 0.2, 1.0)
        mid = bandpass(_pink(n, rng), 300, 1500) * _slow_lfo(n, rng, 0.3, 0.0, 0.6)
        whistle = bandpass(_white(n, rng), 700, 900, order=4) * _slow_lfo(n, rng, 0.25, 0.0, 1.0) ** 3 * 4
        out.append(low * 0.8 + mid * 0.5 + whistle * 0.3 * strength)
    return np.stack(out, axis=1) * 0.6


def gen_crickets(duration=10, rng=None, count=4, **_):
    n = sec(duration)
    out = np.zeros((n, 2), np.float32)
    t = np.arange(n) / SR
    for i in range(int(count)):
        f = rng.uniform(3800, 5200)
        carrier = np.sin(2 * np.pi * f * t).astype(np.float32)
        gate = np.zeros(n, np.float32)
        period, pos = rng.uniform(0.6, 1.1), rng.uniform(0, 0.5)
        pulses = int(rng.integers(2, 5))
        while pos < duration:
            for p in range(pulses):
                a = sec(pos + p * 0.045)
                b = min(n, a + sec(0.022))
                if a < n:
                    gate[a:b] = np.hanning(b - a) if b > a else 0
            pos += period * rng.uniform(0.85, 1.15)
        sig = carrier * gate * rng.uniform(0.2, 0.5)
        pan = rng.uniform(-0.8, 0.8)
        ang = (pan + 1) * np.pi / 4
        out[:, 0] += sig * np.cos(ang)
        out[:, 1] += sig * np.sin(ang)
    return out * 0.5


def gen_rain(duration=10, rng=None, heavy=0.5, **_):
    n = sec(duration)
    out = []
    for ch in range(2):
        hiss = highpass(_pink(n, rng), 600) * (0.25 + 0.35 * float(heavy))
        drops = np.zeros(n, np.float32)
        k = int(duration * (150 + 400 * float(heavy)))
        idx = rng.integers(0, n - 200, k)
        drops[idx] = rng.uniform(0.2, 1.0, k)
        drops = bandpass(signal.lfilter([1], [1, -0.85], drops).astype(np.float32), 1500, 8000)
        out.append(hiss + drops * 0.4)
    return np.stack(out, axis=1)


def gen_fire(duration=10, rng=None, **_):
    n = sec(duration)
    base = lowpass(_brown(n, rng), 300) * 0.5
    pops = np.zeros(n, np.float32)
    k = int(duration * 12)
    idx = rng.integers(0, n - 2000, k)
    for i in idx:
        L = int(rng.integers(100, 1500))
        pops[i:i + L] += _white(L, rng) * _env(L, 0.0005, L / SR / 5) * rng.uniform(0.2, 1)
    return to_stereo(base + highpass(pops, 1000) * 0.6)


def gen_room_tone(duration=10, rng=None, **_):
    n = sec(duration)
    return np.stack([lowpass(_pink(n, rng), 800) * 0.15 for _ in range(2)], axis=1)


def gen_clock(duration=10, rng=None, **_):
    n = sec(duration)
    y = np.zeros(n, np.float32)
    for i, s in enumerate(np.arange(0, duration, 0.5)):
        a = sec(s)
        L = sec(0.02)
        if a + L < n:
            click = bandpass(_white(L, rng), 2500 if i % 2 else 3200, 6000) * _env(L, 0.0003, 0.004)
            y[a:a + L] += click
    return to_stereo(y * 0.8)


# ------------------------------------------------------------ ek-baar wali aawazein
def gen_footsteps(count=6, surface="stone", pace=0.55, rng=None, **_):
    count, pace = int(count), float(pace)
    n = sec(pace * count + 0.5)
    y = np.zeros(n, np.float32)
    for i in range(count):
        a = sec(i * pace + rng.uniform(-0.04, 0.04) + 0.05)
        L = sec(0.25)
        heel = lowpass(_white(L, rng), 600) * _env(L, 0.001, 0.025)
        heel += np.sin(2 * np.pi * 75 * np.arange(L) / SR).astype(np.float32) * _env(L, 0.001, 0.04) * 0.6
        if surface == "stone":
            toe = bandpass(_white(L, rng), 1500, 6000) * _env(L, 0.0005, 0.012)
            step = heel * 0.6 + toe * 0.8
        elif surface == "wood":
            t = np.arange(L) / SR
            res = (np.sin(2 * np.pi * 180 * t) + 0.5 * np.sin(2 * np.pi * 410 * t)).astype(np.float32)
            step = heel * 0.8 + res * _env(L, 0.001, 0.06) * 0.4
        elif surface == "gravel":
            g = np.zeros(L, np.float32)
            g[rng.integers(0, sec(0.12), 60)] = rng.uniform(0.3, 1, 60)
            step = heel * 0.5 + bandpass(g, 1500, 7000) * 1.5
        else:  # grass / mitti
            step = heel * 0.4 + highpass(_white(L, rng), 2000) * _env(L, 0.01, 0.05) * 0.5
        step *= rng.uniform(0.75, 1.0) * (1.0 if i % 2 else 0.85)
        b = min(n, a + L)
        y[a:b] += step[: b - a]
    return y * 0.9


def gen_door_creak(duration=2.2, rng=None, **_):
    n = sec(float(duration))
    walk = np.cumsum(rng.standard_normal(n) * 0.02)
    walk = lowpass(walk.astype(np.float32), 8)
    f = 110 + 60 * (walk - walk.min()) / (np.ptp(walk) + 1e-9)
    ph = np.cumsum(f / SR)
    pulses = ((ph % 1.0) < 0.08).astype(np.float32)
    y = bandpass(pulses, 500, 800) * 1.0 + bandpass(pulses, 1200, 1700) * 0.6 + bandpass(pulses, 2500, 3200) * 0.3
    amp = _slow_lfo(n, rng, 2.0, 0.3, 1.0)
    return fade(y * amp, 0.05, 0.2) * 3


def gen_heartbeat(count=6, bpm=80, rng=None, **_):
    count, bpm = int(count), float(bpm)
    beat = 60.0 / bpm
    n = sec(beat * count + 0.5)
    y = np.zeros(n, np.float32)
    L = sec(0.2)
    t = np.arange(L) / SR
    for i in range(count):
        for off, amp in ((0.0, 1.0), (0.13, 0.7)):
            a = sec(i * beat + off)
            f = 60 * np.exp(-t * 8) + 35
            thump = np.sin(2 * np.pi * np.cumsum(f) / SR).astype(np.float32) * _env(L, 0.004, 0.05) * amp
            b = min(n, a + L)
            y[a:b] += thump[: b - a]
    return lowpass(y, 200) * 1.2


def gen_thunder(rng=None, duration=6, **_):
    n = sec(float(duration))
    crack = highpass(_white(n, rng), 1500) * _env(n, 0.002, 0.15) * 0.6
    rumble = lowpass(_brown(n, rng), 180) * _slow_lfo(n, rng, 3.0, 0.3, 1.0)
    rumble *= _env(n, 0.25, float(duration) / 3)
    out = np.stack([crack + rumble, np.roll(crack, sec(0.01)) + rumble * 0.9], axis=1)
    return out * 1.3


def gen_bat_wings(duration=2.0, rng=None, **_):
    n = sec(float(duration))
    y = np.zeros(n, np.float32)
    rate = rng.uniform(9, 13)
    for s in np.arange(0, float(duration), 1 / rate):
        a = max(0, sec(s + rng.uniform(-0.01, 0.01)))
        L = sec(0.06)
        if a + L >= n:
            break
        flap = bandpass(_white(L, rng), 700, 3500) * _env(L, 0.004, 0.018)
        flap += lowpass(_white(L, rng), 300) * _env(L, 0.002, 0.01) * 0.5
        y[a:a + L] += flap * rng.uniform(0.6, 1.0)
    # beech-beech mein patli cheekh
    for _ in range(int(float(duration) * 2)):
        L = sec(0.04)
        if n <= L + 1:
            break
        a = int(rng.integers(0, n - L - 1))
        t = np.arange(L) / SR
        f = np.linspace(rng.uniform(7000, 9000), rng.uniform(5000, 6500), L)
        y[a:a + L] += np.sin(2 * np.pi * np.cumsum(f) / SR).astype(np.float32) * _env(L, 0.003, 0.012) * 0.15
    return fade(y, 0.2, 0.3) * 1.5


def gen_wolf_howl(rng=None, base=None, **_):
    n = sec(4.0)
    t = np.arange(n) / SR
    b = float(base) if base else rng.uniform(380, 460)
    f = np.interp(t, [0, 0.7, 2.6, 4.0], [b * 0.75, b * 1.35, b * 1.30, b * 0.7])
    f = f * (1 + 0.012 * np.sin(2 * np.pi * 5.5 * t))
    y = _tone(f, (1.0, 0.45, 0.2, 0.1))
    y = bandpass(y, 350, 2200) + bandpass(_white(n, rng), 600, 3000) * 0.05
    env = np.interp(t, [0, 0.4, 2.6, 4.0], [0, 1, 0.8, 0]).astype(np.float32)
    return y * env * 0.7


def gen_dog_bark(count=3, rng=None, **_):
    count = int(count)
    n = sec(0.45 * count + 0.3)
    y = np.zeros(n, np.float32)
    for i in range(count):
        L = sec(0.18)
        t = np.arange(L) / SR
        f = np.interp(t, [0, 0.04, 0.18], [350, 650, 300])
        bark = _tone(f, (1, 0.6, 0.4, 0.3, 0.2)) * _env(L, 0.005, 0.06)
        bark = bandpass(bark + _white(L, rng) * 0.3 * _env(L, 0.003, 0.04), 300, 3000)
        a = sec(i * 0.45 + rng.uniform(0, 0.05))
        y[a:a + L] += bark
    return y


def gen_owl(rng=None, **_):
    n = sec(2.2)
    y = np.zeros(n, np.float32)
    for s, L in ((0.0, 0.35), (0.6, 0.18), (0.85, 0.5)):
        Ln = sec(L)
        t = np.arange(Ln) / SR
        f = np.linspace(400, 360, Ln)
        hoo = _tone(f, (1, 0.15)) * np.abs(np.sin(np.pi * t / L)) ** 1.5
        a = sec(s)
        y[a:a + Ln] += hoo.astype(np.float32)
    return lowpass(y, 1200) * 0.6


def gen_bell(rng=None, freq=220, **_):
    n = sec(6)
    t = np.arange(n) / SR
    y = np.zeros(n, np.float32)
    for ratio, amp, dec in ((1, 1, 3.5), (2.0, 0.5, 2.5), (2.4, 0.4, 2.0), (3.0, 0.25, 1.5), (4.2, 0.2, 1.0), (5.4, 0.1, 0.7)):
        y += (amp * np.sin(2 * np.pi * float(freq) * ratio * t) * np.exp(-t / dec)).astype(np.float32)
    return y * _env(n, 0.002, 10) * 0.4


def gen_breath(rng=None, count=2, **_):
    count = int(count)
    n = sec(1.2 * count)
    y = np.zeros(n, np.float32)
    for i in range(count):
        L = sec(0.9)
        t = np.arange(L) / SR
        b = bandpass(_white(L, rng), 500, 4000) * (np.sin(np.pi * t / 0.9) ** 2).astype(np.float32)
        y[sec(i * 1.2):sec(i * 1.2) + L] += b * 0.3
    return y


def gen_scare_hit(rng=None, **_):
    n = sec(3.5)
    t = np.arange(n) / SR
    boom = np.sin(2 * np.pi * np.cumsum(55 * np.exp(-t * 1.5) + 30) / SR).astype(np.float32) * _env(n, 0.003, 0.9)
    screech = np.zeros(n, np.float32)
    for f in (1830, 2290, 2750, 3410):
        screech += np.sin(2 * np.pi * f * t * (1 + 0.003 * np.sin(2 * np.pi * 6 * t))).astype(np.float32)
    screech *= _env(n, 0.005, 0.5) * 0.08
    noise = highpass(_white(n, rng), 3000) * _env(n, 0.001, 0.2) * 0.3
    return np.stack([boom + screech + noise, boom + np.roll(screech, 300) + noise], axis=1)


def gen_tension_rise(duration=6, rng=None, **_):
    n = sec(float(duration))
    t = np.arange(n) / SR
    y = np.zeros(n, np.float32)
    for k, f0 in enumerate((110, 116.5, 164.8, 220)):
        f = f0 * (1 + 0.5 * t / float(duration))
        y += np.sin(2 * np.pi * np.cumsum(f) / SR).astype(np.float32) * (0.3 if k else 0.5)
    y += highpass(_pink(n, rng), 2000) * 0.4
    y *= (t / float(duration)) ** 2
    return fade(to_stereo(y), 0.05, 0.08) * 0.6


def gen_dark_drone(duration=20, rng=None, root=55.0, **_):
    """Darr wala dheema music bed: neeche ke notes + dheere hilta filter."""
    n = sec(float(duration))
    t = np.arange(n) / SR
    root = float(root)
    out = []
    for ch, det in ((0, 0.997), (1, 1.003)):
        y = np.zeros(n, np.float32)
        for ratio, amp in ((1, 1.0), (1.5, 0.5), (2, 0.4), (2.38, 0.25), (3, 0.15)):  # minor feel
            y += (amp * np.sin(2 * np.pi * root * ratio * det * t + rng.uniform(0, 6))).astype(np.float32)
        y *= _slow_lfo(n, rng, 0.1, 0.5, 1.0)
        y += lowpass(_brown(n, rng), 250) * 0.4
        out.append(lowpass(y, 900))
    return np.stack(out, axis=1) * 0.25


# ------------------------------------------------------------ train
def gen_train(duration=10, rng=None, speed=1.0, inside=1, **_):
    """
    Chalti train (dibbe ke andar se): neeche ki gadgadahat + pahiyon ki 'da-dum ... da-dum'
    (har patri ke jod par 2 jodi thok) + kabhi-kabhi lohe ki cheekh.
    """
    n = sec(float(duration))
    speed = float(speed)
    out = []
    for ch in range(2):
        rumble = lowpass(_brown(n, rng), 160) * (0.9 + 0.1 * _slow_lfo(n, rng, 0.5))
        rattle = bandpass(_pink(n, rng), 400, 2500) * 0.12 * _slow_lfo(n, rng, 1.5, 0.4, 1.0)
        y = rumble * 0.8 + rattle
        out.append(y)
    y = np.stack(out, axis=1)
    period = 1.25 / speed                       # ek patri jod se agle tak
    L = sec(0.09)
    t = np.arange(L) / SR
    clack = (lowpass(_white(L, rng), 1200) * _env(L, 0.001, 0.02) +
             np.sin(2 * np.pi * 95 * t).astype(np.float32) * _env(L, 0.001, 0.05) * 0.8)
    pos = rng.uniform(0, period)
    while pos < float(duration) - 0.5:
        for off in (0.0, 0.11, 0.48 / speed, 0.59 / speed):   # do pahiye x do dibbe
            a = sec(pos + off + rng.uniform(-0.006, 0.006))
            if a + L < n:
                g = rng.uniform(0.6, 1.0)
                y[a:a + L, 0] += clack * g
                y[a:a + L, 1] += clack * g * rng.uniform(0.8, 1.0)
        pos += period * rng.uniform(0.97, 1.03)
    for _ in range(int(float(duration) / 15)):       # lohe ki cheekh
        a = int(rng.integers(0, max(1, n - sec(1.5))))
        Ls = sec(rng.uniform(0.6, 1.4))
        tt = np.arange(Ls) / SR
        f = rng.uniform(2500, 3800) * (1 + 0.01 * np.sin(2 * np.pi * 3 * tt))
        sq = np.sin(2 * np.pi * np.cumsum(f) / SR).astype(np.float32) * np.sin(np.pi * tt / tt[-1]) * 0.05
        y[a:a + Ls] += sq[:, None]
    if int(inside):
        y = lowpass(y, 5000)
    return y * 0.7


def gen_train_horn(rng=None, duration=2.6, far=0, **_):
    """Diesel engine ki do-sur wali seeti (door ho to dabi hui aur gunj wali)."""
    n = sec(float(duration))
    t = np.arange(n) / SR
    y = np.zeros(n, np.float32)
    for f0 in (311.0, 370.0, 466.0):
        ph = 2 * np.pi * f0 * t
        y += sum((0.6 / k) * np.sin(k * ph) for k in range(1, 8)).astype(np.float32)
    env = np.interp(t, [0, 0.12, float(duration) - 0.35, float(duration)], [0, 1, 0.95, 0]).astype(np.float32)
    y = bandpass(y * env, 250, 3000) * 0.5
    if int(far):
        y = lowpass(y, 1500)
    return y


def gen_train_brake(rng=None, duration=3.0, **_):
    n = sec(float(duration))
    t = np.arange(n) / SR
    f = 3200 - 900 * t / float(duration)
    sq = np.sin(2 * np.pi * np.cumsum(f) / SR).astype(np.float32)
    sq *= np.interp(t, [0, 0.3, float(duration) - 0.6, float(duration)], [0, 1, 0.8, 0]).astype(np.float32)
    hiss = highpass(_white(n, rng), 3000) * _env(n, 0.05, float(duration) / 2) * 0.3
    return (sq * 0.25 + hiss) * 0.8


def gen_chime(rng=None, **_):
    """Station announcement se pehle ki 3-sur ghanti."""
    n = sec(2.2)
    y = np.zeros(n, np.float32)
    for i, f in enumerate((659.3, 523.3, 392.0)):
        a = sec(i * 0.45)
        L = n - a
        tt = np.arange(L) / SR
        tone = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt)) * np.exp(-tt / 0.6)
        y[a:] += tone.astype(np.float32) * 0.4
    return y


def _rng_safe(fn):
    """rng=None se crash na ho. Kuch generators me rng pehla argument hai
    (gen_thunder(rng=None, duration=6)), kuch me duration — dono sambhalo."""
    import functools, inspect
    params = list(inspect.signature(fn).parameters)
    rng_first = params and params[0] == "rng"

    @functools.wraps(fn)
    def wrap(*a, **kw):
        if kw.get("rng") is None:
            kw["rng"] = _rng(kw.get("seed"))
        if rng_first and a and not isinstance(a[0], (np.random.Generator, type(None))):
            # pehla positional rng me chala jayega — use duration banao
            a = tuple(a[1:])
            if len(params) > 1 and params[1] == "duration":
                kw.setdefault("duration", a[0] if a else 10)
                a = tuple(a[1:]) if a else ()
        return fn(*a, **kw)
    return wrap


GENERATORS = {name[4:]: _rng_safe(fn) for name, fn in globals().items() if name.startswith("gen_")}
BEDS = {"wind", "crickets", "rain", "fire", "room_tone", "clock", "dark_drone", "train"}


# ------------------------------------------------------------ library + loop
def _library_file(name, rng):
    if not os.path.isdir(ASSET_DIR):
        return None
    files = []
    for ext in ("wav", "mp3", "ogg", "flac"):
        files += glob.glob(os.path.join(ASSET_DIR, f"{name}.{ext}"))
        files += glob.glob(os.path.join(ASSET_DIR, f"{name}_*.{ext}"))
    return files[int(rng.integers(0, len(files)))] if files else None


def loop_to(x, duration, xfade=1.5):
    """Chhoti recording ko crossfade ke saath ghuma kar lamba bed banao (jod sunai na de)."""
    x = to_stereo(x)
    n = sec(duration)
    if len(x) >= n:
        return x[:n]
    xf = min(sec(xfade), len(x) // 3)
    out = x.copy()
    ramp_in = np.linspace(0, 1, xf, dtype=np.float32)[:, None]
    while len(out) < n:
        tail = out[-xf:] * (1 - ramp_in) + x[:xf] * ramp_in
        out = np.concatenate([out[:-xf], tail, x[xf:]])
    return out[:n]


def known(name):
    """Ye SFX naam chalega? (library file ya generator)"""
    key = ALIASES.get(name, name)
    rng = _rng(0)
    return key in GENERATORS or bool(_library_file(name, rng) or _library_file(key, rng))


def get_sound(name, duration=None, params=None, seed=0):
    """
    name    : 'kadam', 'hawa', 'wolf_howl' ... (Hindi ya English)
    duration: beds ke liye zaroori (kitni der chale)
    params  : story ke [SFX ...] se aaye extra (count=5 surface=wood ...)
    """
    params = dict(params or {})
    key = ALIASES.get(name, name)
    rng = _rng(seed)
    path = _library_file(name, rng) or _library_file(key, rng)
    if path:
        x = load_audio(path)
        if duration and key in BEDS:
            x = loop_to(x, duration)
        return peak_normalize(x, -3)
    if key not in GENERATORS:
        raise KeyError(f"SFX '{name}' na library mein mila na generator hai. "
                       f"assets/sfx/{name}.wav daalo. Uplabdh: {sorted(GENERATORS)}")
    if duration is not None and "duration" not in params:
        params["duration"] = duration
    x = GENERATORS[key](rng=rng, **params)
    return peak_normalize(np.asarray(x, np.float32), -3)
