#!/usr/bin/env python3
"""Viseme system ki jaanch — cues hain, shapes sahi, waqt shot ke andar."""
import json, sys
from pathlib import Path

VALID = {"closed", "teeth", "round", "open", "wide", "small", "rest"}

def main(path="stories/sawaari-viseme.json"):
    p = Path(path)
    if not p.exists():
        print(f"nahi mila: {p}"); return 1
    d = json.loads(p.read_text())
    shots = d["shots"]
    errs = []
    n_cues = 0
    with_v = 0
    for s in shots:
        dur = s["dur"]
        for c in s.get("cast", []):
            v = c.get("visemes")
            if not v: continue
            with_v += 1
            for cue in v:
                n_cues += 1
                if cue["shape"] not in VALID:
                    errs.append(f"shot {s['id']}: galat shape {cue['shape']}")
                if cue["t0"] < 0 or cue["t1"] > dur + 0.01:
                    errs.append(f"shot {s['id']}: cue {cue['t0']}-{cue['t1']} shot ({dur}) ke bahar")
                if cue["t1"] <= cue["t0"]:
                    errs.append(f"shot {s['id']}: cue ka end <= start")
    print(f"shots: {len(shots)} | viseme wale cast: {with_v} | cues: {n_cues}")
    if errs:
        print(f"❌ {len(errs)} galti:")
        for e in errs[:5]: print("  -", e)
        return 1
    print("✅ sab cue sahi — shapes valid, waqt shot ke andar")
    return 0

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("check_visemes.py: Viseme system ki jaanch — cues hain, shapes sahi, waqt shot ke andar.")
        _s.exit(0)

    sys.exit(main(*sys.argv[1:]))
