#!/usr/bin/env python3
"""Line text -> hoth ki shape (viseme). NIYAM 3: sirf bolne wale ke hoth hilen.

v0.2 pack ke graphemeToViseme() ka Python roop — wahi niyam, wahi 7 shapes.
"""
import json, re, sys
from pathlib import Path

# v0.2 ka wahi logic (Hindi + English)
CLOSED = set("bmpबमपभ")
TEETH  = set("fvफव")
ROUND  = set("ouओऔउऊ")
OPEN   = set("aआअ")
WIDE   = set("eiyइईएऐएँ")
SMALL  = set("कखगघचछजझटठडढतथदधनलरयसशषहक़ख़ग़ज़ड़ढ़")
SKIP   = set(" ,.;!?।॥\n\t")

def grapheme_to_viseme(ch):
    g = ch.lower()
    if g in CLOSED: return "closed"
    if g in TEETH:  return "teeth"
    if g in ROUND:  return "round"
    if g in OPEN:   return "open"
    if g in WIDE:   return "wide"
    if g in SMALL:  return "small"
    return "rest"

def energy_envelope(audio_path, sr=22050, hop_ms=10):
    """audio ki loudness envelope — kis waqt awaaz hai, kis waqt chup."""
    import subprocess, numpy as np
    from imageio_ffmpeg import get_ffmpeg_exe
    r = subprocess.run([get_ffmpeg_exe(), "-v", "quiet", "-i", str(audio_path),
                        "-f", "s16le", "-ac", "1", "-ar", str(sr), "-"], capture_output=True)
    y = np.frombuffer(r.stdout, dtype=np.int16).astype("float32") / 32768
    hop = int(sr * hop_ms / 1000)
    n = len(y) // hop
    env = np.array([float(np.sqrt((y[i*hop:(i+1)*hop] ** 2).mean() + 1e-12)) for i in range(n)])
    return env, hop_ms


def build(text, start_ms, end_ms, min_cue_ms=55, env=None):
    """har akshar ko barabar waqt — v0.2 jaisa"""
    if end_ms <= start_ms:
        raise ValueError(f"end <= start: {start_ms} -> {end_ms}")
    tokens = [c for c in re.sub(r"\s+", " ", str(text or "")).strip() if c not in SKIP]
    if not tokens:
        return []
    step = (end_ms - start_ms) / len(tokens)
    cues = []
    for i, tok in enumerate(tokens):
        t0 = start_ms + i * step
        t1 = min(end_ms, start_ms + (i + 1) * step)
        if t1 - t0 < min(min_cue_ms, (end_ms - start_ms) / len(tokens)):
            continue
        # asli awaaz se: chup jagah par hoth band + JAW ki taakat (amp)
        amp = 0.55
        if env is not None:
            e0, hop = env
            i0, i1 = int(t0 / hop), max(int(t0 / hop) + 1, int(t1 / hop))
            seg = e0[max(0, i0):min(len(e0), i1)]
            loud = float(seg.max()) if len(seg) else 0.0
            if loud < 0.012:          # is waqt awaaz hi nahi — munh band
                continue
            # 0.012..0.35 -> 0..1 (jaw kitna khulega)
            amp = max(0.0, min(1.0, (loud - 0.012) / 0.34))
        cues.append({"timeMs": round(t0), "endMs": round(t1),
                     "grapheme": tok, "shape": grapheme_to_viseme(tok),
                     "amp": round(amp, 3), "confidence": 0.25})
    return cues

def main(timeline_json, out_json, audio=None):
    d = json.loads(Path(timeline_json).read_text(encoding="utf-8"))
    env = None
    if audio and Path(audio).exists():
        env = energy_envelope(audio)
        print(f"audio envelope: {len(env[0])} frames ({env[1]} ms hop)")
    lines = []
    for t in d["timeline"]:
        cues = build(t["text"], int(t["start"] * 1000), int(t["end"] * 1000), env=env)
        lines.append({"i": t["i"], "who": t["who"],
                      "start": t["start"], "end": t["end"], "cues": cues})
    total = sum(len(l["cues"]) for l in lines)
    Path(out_json).write_text(json.dumps({"lines": len(lines), "cues": total, "data": lines},
                                         ensure_ascii=False), encoding="utf-8")
    from collections import Counter
    shapes = Counter(c["shape"] for l in lines for c in l["cues"])
    print(f"lines: {len(lines)} | cues: {total} -> {out_json}")
    print("shapes:", dict(shapes))
    return 0

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("make_visemes.py: Line text -> hoth ki shape (viseme). NIYAM 3: sirf bolne wale ke hoth ")
        _s.exit(0)

    a = sys.argv[1:] or ["/tmp/aakhiri-sawaari.json", "stories/visemes.json",
                         "stories/audio/aakhiri-sawaari.mp3"]
    sys.exit(main(a[0], a[1], a[2] if len(a) > 2 else None))
