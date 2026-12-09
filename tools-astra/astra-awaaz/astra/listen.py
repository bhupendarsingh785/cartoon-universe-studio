"""
listen.py — koi bhi audio 'suno' aur bataao kaisa hai. Ya pasandeeda audio se 'profile' seekho.

  # kisi bhi file ki report (apni ya kisi aur ki)
  python -m astra.listen output/kaali_raat_ep1.wav
  python -m astra.listen meri_recording.mp3 --profile profiles/mera_style.json --deep

  # pasandeeda kahaniyon se lakshya seekhna (1 ya zyada files)
  python -m astra.listen --make-profile ref1.mp3 ref2.mp3 -o profiles/mera_style.json

Profile mein sirf NAAP hote hain (loudness, gap, speed, gunj...). Shabd ya aawaz copy nahi hoti.
Reference audio wahi use karo jo aapke paas jaayaz taur par hai.
"""
import argparse
import json
import os

import numpy as np

from .utils import SR, load_audio, to_mono
from .listener.features import analyze
from .listener.critic import build_profile, save_profile, load_profile, report_hinglish, score


def chunks(x, sec_len=60, min_len=20):
    n = int(sec_len * SR)
    out = [x[i:i + n] for i in range(0, len(x), n)]
    return [c for c in out if len(c) >= min_len * SR] or [x]


def deep_report(x):
    from .listener import deep
    av = deep.available()
    rep = {"available": av}
    m = to_mono(x)
    pieces = [m[i:i + 10 * SR] for i in range(0, min(len(m), 120 * SR), 30 * SR)]
    if av.get("mos"):
        rep["mos_median"] = float(np.median([deep.mos(p) for p in pieces]))
    if av.get("squim"):
        sq = [deep.squim(p) for p in pieces]
        rep["stoi_median"] = float(np.median([s["stoi"] for s in sq]))
        rep["pesq_median"] = float(np.median([s["pesq"] for s in sq]))
    if av.get("asr"):
        rep["asr_sample"] = deep.transcribe(pieces[0])
    return rep


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--profile", help="lakshya profile JSON")
    ap.add_argument("--make-profile", action="store_true")
    ap.add_argument("-o", "--out")
    ap.add_argument("--deep", action="store_true", help="MOS/Squim/ASR bhi (torch chahiye)")
    ap.add_argument("--json", help="poore numbers JSON mein save")
    a = ap.parse_args(argv)

    if a.make_profile:
        analyses = []
        for f in a.files:
            x = load_audio(f)
            for c in chunks(x):
                analyses.append(analyze(c))
            print(f"  suna: {f} ({len(x)/SR/60:.1f} min)")
        prof = build_profile(analyses)
        out = a.out or os.path.join("profiles", "my_profile.json")
        os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
        save_profile(prof, out, {"files": [os.path.basename(f) for f in a.files], "chunks": len(analyses)})
        print(f"\nProfile bana: {out}")
        for k, (t, tol, _, name) in prof.items():
            print(f"  {name:<28} {t} (+/- {tol})")
        return

    target = load_profile(a.profile)
    results = {}
    for f in a.files:
        x = load_audio(f)
        an = analyze(x)
        print(report_hinglish(an, target, title=os.path.basename(f)))
        if a.deep:
            dr = deep_report(x)
            an["deep"] = dr
            print("Deep kaan:", dr)
        results[f] = {"analysis": an, "score": score(an, target)[0]}
        print()
    if a.json:
        with open(a.json, "w", encoding="utf-8") as fh:
            json.dump(results, fh, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
