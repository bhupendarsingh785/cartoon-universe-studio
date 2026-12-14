#!/usr/bin/env python3
"""Mausam aur effects ki awaaz — shot list se sync, physics se level.

Asli CC0/PD sample mile to wahi, warna khud banata hai (numpy).
"""

import sys as _sys, os as _os
_d = _os.path.dirname(_os.path.abspath(__file__))
while _d != _os.path.dirname(_d) and not _os.path.exists(_os.path.join(_d, "tools", "ffmpeg_bin.py")):
    _d = _os.path.dirname(_d)
_sys.path.insert(0, _d)
from tools.ffmpeg_bin import FFMPEG  # ek jagah se ffmpeg
  # ek jagah se ffmpeg
import json, math, subprocess, sys
from pathlib import Path
import numpy as np

SR = 44100
SOUNDS = Path("assets/sounds")
_real = None


# ---------------- asli samples (CC0 / Public Domain) ----------------
def real_bank():
    global _real
    if _real is not None:
        return _real
    _real = {}
    mp = SOUNDS / "manifest.json"
    if not mp.exists():
        return _real
    try:
        man = json.loads(mp.read_text(encoding="utf-8"))
    except Exception:
        return _real
    for k, v in man.items():
        f = SOUNDS / v["file"]
        if f.exists():
            _real[k] = str(f)
    return _real


def load_sample(path, dur):
    try:
        r = subprocess.run([FFMPEG, "-v", "quiet", "-i", str(path), "-f", "s16le",
                            "-ac", "1", "-ar", str(SR), "-t", str(dur), "-"],
                           capture_output=True, timeout=90)
        y = np.frombuffer(r.stdout, dtype=np.int16).astype("float32") / 32768
        return y if len(y) > SR // 4 else None
    except Exception:
        return None


def loop_to(y, n):
    if y is None or len(y) == 0:
        return np.zeros(n, dtype="float32")
    reps = int(np.ceil(n / len(y))) + 1
    out = np.tile(y, reps)[:n].copy()
    xf = min(len(y) // 4, SR // 2)
    if xf > 100:
        out[:xf] *= np.linspace(0, 1, xf)
        out[-xf:] *= np.linspace(1, 0, xf)
    return out.astype("float32")


def real_layer(key, dur):
    b = real_bank()
    if key not in b:
        return None
    y = load_sample(b[key], max(dur, 2))
    if y is None:
        return None
    return loop_to(y, int(dur * SR))


# ---------------- synthetic layers ----------------
def rng(seed):
    s = seed & 0xFFFFFFFF
    def f():
        nonlocal s
        s = (s * 1664525 + 1013904223) & 0xFFFFFFFF
        return s / 4294967296
    return f


def white(n, r):
    return np.array([r() * 2 - 1 for _ in range(n)], dtype="float32")


def pink(n, r):
    w = white(n, r)
    out = np.empty_like(w)
    b0 = b1 = b2 = 0.0
    for i in range(n):
        x = w[i]
        b0 = 0.99765 * b0 + x * 0.0990460
        b1 = 0.96300 * b1 + x * 0.2965164
        b2 = 0.57000 * b2 + x * 1.0526913
        out[i] = (b0 + b1 + b2 + x * 0.1848) * 0.25
    return out


def band(x, lo, hi):
    n = len(x)
    if n < 16:
        return x
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    X[(f < lo) | (f > hi)] = 0
    return np.fft.irfft(X, n).astype("float32")


def norm(x, peak=0.85):
    m = float(np.max(np.abs(x))) or 1.0
    return (x / m * peak).astype("float32")


def rain_layer(dur, intensity=1.0, seed=1):
    r = rng(seed)
    n = int(dur * SR)
    base = band(pink(n, r), 300, 9000)
    base = norm(base, 1.0) * 0.55 * intensity
    drops = np.zeros(n, dtype="float32")
    for _ in range(int(dur * 60 * intensity)):
        pos = int(r() * (n - 400))
        amp = 0.05 + r() * 0.15
        ln = int(180 + r() * 500)
        env = np.exp(-np.linspace(0, 6, ln)).astype("float32")
        seg = band(white(ln, r), 900, 6000) * env * amp
        drops[pos:pos + ln] += seg[:max(0, min(ln, n - pos))]
    return (base + drops).astype("float32")


def wind_layer(dur, strength=1.0, seed=2):
    r = rng(seed)
    n = int(dur * SR)
    w = band(pink(n, r), 150, 2600)
    w = norm(w, 1.0) - band(norm(w, 1.0), 20, 140) * 0.6
    t = np.arange(n) / SR
    lfo = 0.55 + 0.45 * np.sin(2 * math.pi * 0.13 * t + r() * 6)
    return (w * lfo * 0.55 * strength).astype("float32")


def thunder(dur=4.0, seed=3, distance=1.0):
    r = rng(seed)
    n = int(dur * SR)
    crack = band(white(int(0.25 * SR), r), 200, 6000)
    crack *= np.exp(-np.linspace(0, 9, len(crack))).astype("float32")
    rumble = norm(band(pink(n, r), 25, 220), 1.0)
    env = np.exp(-np.linspace(0, 2.4, n)).astype("float32")
    out = np.zeros(n, dtype="float32")
    d = int(0.08 * SR * distance)
    out[d:d + len(crack)] += crack * 2.4
    out += rumble * env * 0.55 / max(0.4, distance)
    cut = max(900.0, 6000.0 / max(0.5, distance))
    return band(out, 20, cut)


def fire_layer(dur, size=1.0, seed=4):
    r = rng(seed)
    n = int(dur * SR)
    base = norm(band(pink(n, r), 60, 900), 1.0) * 0.16
    crackle = np.zeros(n, dtype="float32")
    for _ in range(int(dur * 22 * size)):
        pos = int(r() * (n - 300))
        ln = int(60 + r() * 200)
        amp = 0.35 + r() * 0.55
        seg = band(white(ln, r), 1400, 8000) * np.exp(-np.linspace(0, 7, ln)).astype("float32") * amp
        crackle[pos:pos + ln] += seg[:max(0, min(ln, n - pos))]
    return (base + crackle * 1.6).astype("float32")


def crickets(dur, seed=5):
    r = rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    carrier = np.sin(2 * math.pi * 4200 * t).astype("float32")
    pulse = (np.sin(2 * math.pi * 11 * t) > 0.2).astype("float32")
    return (carrier * pulse * 0.035).astype("float32")


# ---------------- mixing ----------------
def place(buf, at_sec, out, gain=1.0):
    i = int(at_sec * SR)
    if i >= len(out) or i < 0:
        return
    n = min(len(buf), len(out) - i)
    out[i:i + n] += buf[:n] * gain


def build(shots_path, dur_total, out_path):
    data = json.loads(Path(shots_path).read_text(encoding="utf-8"))
    n = int(dur_total * SR)
    bed = np.zeros(n, dtype="float32")
    t = 0.0
    for sh in data["shots"]:
        d = float(sh["dur"])
        wx = sh.get("weather", "clear")
        if isinstance(wx, dict):
            wx = wx.get("type", "clear")
        if wx in ("rain", "heavy", "drizzle", "storm"):
            inten = 1.0 if wx in ("rain", "drizzle") else 1.6
            rl = real_layer("rain", d)
            place(norm(rl if rl is not None else rain_layer(d, inten, seed=sh["id"])), t, bed, 0.34)
            if wx == "storm":
                place(norm(wind_layer(d, 1.4, seed=sh["id"] + 7)), t, bed, 0.22)
                if sh["id"] % 3 == 0:
                    place(norm(thunder(3.5, sh["id"], 1.0)), t + d * 0.4, bed, 0.5)
        elif wx in ("snow", "blizzard"):
            place(norm(wind_layer(d, 0.7, seed=sh["id"])), t, bed, 0.20)
        elif wx in ("wind", "windy", "dust"):
            place(norm(wind_layer(d, 1.2, seed=sh["id"])), t, bed, 0.28)
        elif wx == "fog":
            rl = real_layer("crickets", d)
            place(norm(rl if rl is not None else crickets(d, sh["id"]), 0.7), t, bed, 0.5)
        if sh.get("time") == "night" and wx == "clear":
            rl = real_layer("crickets", d)
            place(norm(rl if rl is not None else crickets(d, sh["id"] + 11), 0.6), t, bed, 0.45)
        # ---- baaki asli samples bhi context se (pehle 5 bekaar pade the) ----
        world = sh.get("world", "")
        text_l = (sh.get("desc") or "").lower()
        tm = sh.get("time")
        # birds — din, bahar, barish nahi
        if tm != "night" and wx not in ("rain", "storm", "heavy") and world != "room":
            rl = real_layer("birds", min(d, 8))
            if rl is not None:
                place(norm(rl, 0.5), t, bed, 0.18)
        # village — gaon/basti ki awaaz
        if world in ("gaon2", "nala", "purani_sadak"):
            rl = real_layer("village", min(d, 8))
            if rl is not None:
                place(norm(rl, 0.5), t, bed, 0.16)
        # river — paani ki jagah
        if world in ("nadi_ghat", "jheel", "jharna", "nala"):
            rl = real_layer("river", min(d, 8))
            if rl is not None:
                place(norm(rl, 0.6), t, bed, 0.26)
        # bell — mandir/ghanti ka zikr
        if any(k in text_l for k in ("मंदिर", "घंटी", "आरती", "mandir")):
            rl = real_layer("bell", 3)
            if rl is not None:
                place(norm(rl, 0.7), t + d * 0.3, bed, 0.30)
        # footsteps — asli recording, walk shots me (physics ke saath)
        for c in sh.get("cast", []):
            if (c.get("action") or "") in ("walk", "run"):
                rl = real_layer("footsteps", min(d, 4))
                if rl is not None:
                    place(norm(rl, 0.6), t, bed, 0.20)
                break

        for fx in sh.get("effects", []):
            if fx.get("type") in ("campfire", "fire", "torch", "diyas"):
                rl = real_layer("fire", min(d, 6))
                place(norm(rl if rl is not None else fire_layer(min(d, 6), fx.get("size", 1))),
                      t + fx.get("at", 0), bed, 0.30)
        t += d
    pk = float(np.max(np.abs(bed))) or 1.0
    bed = bed / pk * 0.55
    import wave
    wav = str(out_path)
    if not wav.endswith(".wav"):
        wav = wav + "_fx.wav"
    with wave.open(wav, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(bed, -1, 1) * 32767).astype("int16").tobytes())
    print("fx wav:", wav, round(len(bed) / SR, 1), "s")
    return wav


def mix_with_narration(fx_wav, narration_mp3, out_mp3, fx_db=-17.0, ffmpeg=None):
    ffmpeg = ffmpeg or FFMPEG
    subprocess.run([ffmpeg, "-v", "quiet", "-y",
                    "-i", narration_mp3, "-i", fx_wav,
                    "-filter_complex",
                    f"[1:a]volume={fx_db}dB,highpass=f=60[fx];"
                    f"[0:a][fx]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[a]",
                    "-map", "[a]", "-b:a", "192k", "-ac", "2", out_mp3], check=True)
    return out_mp3


if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("audio_fx.py: Mausam aur effects ki awaaz — shot list se sync, physics se level.")
        _s.exit(0)

    sp, dur, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
    build(sp, dur, out)
