#!/usr/bin/env python3
"""Download ki hui awaaz ko naap kar jaancho — category se match karti hai ya nahi."""
import json, subprocess, sys
from pathlib import Path
import numpy as np

SR = 22050
SOUNDS = Path("assets/sounds")

# har category ka asli spectrum profile (naap se)
PROFILE = {
    # key: (band%, min, max) — kaun sa band sabse zyada hona chahiye
    "rain":       ("broadband", 0.10, 0.99),   # barish + garaj me bass hota hai
    "rain_heavy": ("broadband", 0.20, 0.95),
    "thunder":    ("low", 0.45, 1.0),          # <300 Hz
    "wind":       ("low", 0.35, 1.0),
    "fire":       ("crackle", 0.03, 0.6),      # 2-8k me kuch
    "crickets":   ("tonal_high", 0.35, 1.0),   # 3-6k
    "birds":      ("mid_high", 0.15, 0.9),     # 2-6k
    "river":      ("broadband", 0.15, 0.95),
    "village":    ("broadband", 0.10, 0.95),
    "footsteps":  ("broadband", 0.05, 0.99),
    "bell":       ("tonal", 0.10, 1.0),
}

def load(path):
    ff = None
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
        ff = get_ffmpeg_exe()
    except Exception:
        ff = "ffmpeg"
    r = subprocess.run([ff, "-v", "quiet", "-i", str(path), "-f", "s16le",
                        "-ac", "1", "-ar", str(SR), "-t", "8", "-"], capture_output=True)
    y = np.frombuffer(r.stdout, dtype=np.int16).astype("float32") / 32768
    return y

def analyse(y):
    if len(y) < SR:
        return None
    X = np.abs(np.fft.rfft(y * np.hanning(len(y)))) ** 2
    f = np.fft.rfftfreq(len(y), 1 / SR)
    t = X.sum() + 1e-12
    bands = {
        "low": X[(f >= 20) & (f < 300)].sum() / t,
        "mid": X[(f >= 300) & (f < 2000)].sum() / t,
        "high": X[(f >= 2000) & (f < 6000)].sum() / t,
        "top": X[(f >= 6000) & (f < 10000)].sum() / t,
    }
    # tonality — sabse tez peak kitna prabal
    spec = X / (X.max() + 1e-12)
    peak = float(np.sort(spec)[-40:].mean())
    # rhythm — envelope ka variation (crickets pulsing)
    env = np.abs(y)
    win = int(SR * 0.02)
    e = np.array([env[i:i + win].mean() for i in range(0, len(env) - win, win)])
    rhythm = float(np.std(e) / (np.mean(e) + 1e-9)) if len(e) else 0
    return {"bands": {k: round(float(v), 3) for k, v in bands.items()},
            "peak": round(peak, 3), "rhythm": round(rhythm, 2), "dur": round(len(y) / SR, 1)}

def judge(key, a):
    kind, lo, hi = PROFILE.get(key, ("broadband", 0, 1))
    b = a["bands"]
    if kind == "broadband":
        share = b["mid"] + b["high"] + b["top"]
        return lo <= share <= hi, f"broadband share {share:.2f}"
    if kind == "low":
        return lo <= b["low"] <= hi, f"low {b['low']:.2f}"
    if kind == "crackle":
        return lo <= b["high"] + b["top"] <= hi, f"high {b['high']+b['top']:.2f}"
    if kind == "tonal_high":
        return (lo <= b["high"] + b["top"] <= hi) and a["rhythm"] > 0.3, f"high {b['high']+b['top']:.2f} rhythm {a['rhythm']}"
    if kind == "mid_high":
        return lo <= b["high"] + b["top"] <= hi, f"high {b['high']+b['top']:.2f}"
    if kind == "tonal":
        return a["peak"] > 0.05, f"tonal peak {a['peak']}"
    return True, "?"

def main():
    man_p = SOUNDS / "manifest.json"
    man = json.loads(man_p.read_text()) if man_p.exists() else {}
    keep, drop = {}, []
    for key, info in man.items():
        p = SOUNDS / info["file"]
        if not p.exists():
            continue
        y = load(p)
        a = analyse(y)
        if not a:
            drop.append((key, "bahut chhoti")); continue
        ok, why = judge(key, a)
        print(f"{key:12} {why:34} {'✓' if ok else '✗'}")
        if ok:
            info.update(analysis=a)
            keep[key] = info
        else:
            drop.append((key, why))
    man_p.write_text(json.dumps(keep, ensure_ascii=False, indent=1))
    print(f"\nrakhe: {len(keep)} | hataye: {len(drop)}")
    for k, w in drop:
        print(f"  - {k}: {w}")
        f = SOUNDS / f"{k}.mp3"
        if f.exists():
            f.unlink()

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("verify_sounds.py: Download ki hui awaaz ko naap kar jaancho — category se match karti ha")
        _s.exit(0)

    main()
