#!/usr/bin/env python3
"""Visemes ko shots ke cast me jodo — sirf bolne wale ko.

NIYAM 3: jo kirdaar bol raha hai, sirf usi ke hoth hilen, theek us frame se.
"""
import json, sys
from pathlib import Path

def main(shots_json, visemes_json, out_json):
    shots = json.loads(Path(shots_json).read_text(encoding="utf-8"))
    vis = json.loads(Path(visemes_json).read_text(encoding="utf-8"))
    by_line = {l["i"]: l for l in vis["data"]}

    attached = 0
    for sh in shots["shots"]:
        li = sh.get("line")
        if li is None or li not in by_line:
            continue
        line = by_line[li]
        # cue ka ABSOLUTE waqt minus SHOT ka absolute start = shot ke andar ka waqt
        off = sh["start"]
        cues = []
        for c in line["cues"]:
            t0 = c["timeMs"] / 1000.0 - off
            t1 = c["endMs"] / 1000.0 - off
            if t1 <= 0 or t0 >= sh["dur"]:
                continue
            a = max(0.0, round(t0, 3))
            b = min(sh["dur"], round(t1, 3))
            if b - a < 0.004:      # shot ke kinare par zero-length cue — chhod do
                continue
            cues.append({"t0": a, "t1": b, "shape": c["shape"]})
        if not cues:
            continue
        # sirf bolne wale kirdaar par
        speaker = line["who"]
        # speaker key -> screen naam
        ALIAS = {"ramesh": "रमेश", "aurat": "औरत", "aadmi": "आदमी",
                 "beti": "बेटी", "chacha": "चाचा", "narrator": None,
                 "vinod": "विनोद", "buddha": "बूढ़ा", "ghost": None}
        want = ALIAS.get(speaker, speaker)
        target = None
        for c in sh.get("cast", []):
            if want and c.get("name") == want:
                target = c
                break
        # NARRATOR ke waqt screen par koi bol nahi raha — hoth nahi hilenge (NIYAM 3)
        # bhooth ki awaaz bhi bina jism ke aati hai — uska munh nahi hai
        # narrator / ghost — screen par koi bol nahi raha (bhooth ka jism nahi)
        if want is None or speaker in ("narrator", "ghost") or want == "ghost":
            continue
        if target is None:
            continue
        if target is None and sh.get("cast"):
            target = sh["cast"][0]   # narrator line — pahla kirdaar (jo scene me hai)
        if target is None:
            continue
        target["visemes"] = cues
        # bolte waqt zoom — warna hoth itne chhote ki dikhte hi nahi
        if sh.get("cam") in (None, "wide", "wide_low"):
            sh["cam"] = "close"
        # zoom ka centre = bolne wale ka chehra (scene ka default x = 300 + i*300)
        try:
            idx = sh["cast"].index(target)
        except ValueError:
            idx = 0
        cx = target.get("x", 300 + idx * 300)
        cy = target.get("y", 650)
        sh["zoom"] = {"x": cx, "y": max(120, cy - 215), "z": 2.6}
        attached += 1

    Path(out_json).write_text(json.dumps(shots, ensure_ascii=False, indent=1), encoding="utf-8")
    total = sum(len(c.get("visemes", [])) for sh in shots["shots"] for c in sh.get("cast", []))
    print(f"shots: {len(shots['shots'])} | viseme wale: {attached} | cues: {total} -> {out_json}")
    return 0

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("attach_visemes.py: Visemes ko shots ke cast me jodo — sirf bolne wale ko.")
        _s.exit(0)

    a = sys.argv[1:] or ["stories/sawaari-final.json", "stories/visemes.json", "stories/sawaari-viseme.json"]
    sys.exit(main(a[0], a[1], a[2]))
