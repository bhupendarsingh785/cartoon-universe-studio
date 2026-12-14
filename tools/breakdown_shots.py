#!/usr/bin/env python3
"""NIYAM 4 — ek still 3 second se zyada nahi.

Har line ko chhote shots me todo. Har shot alag camera angle + thodi harkat.
91 lines -> ~200 shots, koi bhi 3s se lamba nahi.
"""
import json, sys
from pathlib import Path

MAX = 3.0           # ek shot ki max lambai (NIYAM 4)
CAMS = ["wide", "medium", "close", "wide_low", "over_shoulder", "detail"]

def split_shot(sh, cam_cycle):
    """ek shot ko 3s ke tukdo me todo, har tukde ko alag camera"""
    dur = sh["dur"]
    if dur <= MAX:
        return [dict(sh, cam=cam_cycle(0), sub=0, subof=1)]
    import math
    n = max(1, math.ceil(dur / MAX))
    while dur / n > MAX:
        n += 1
    out = []
    t0 = sh["start"]
    t1 = sh["start"] + dur
    for k in range(n):
        s = dict(sh)
        # exact boundaries — rounding se drift na ho
        st = t0 + (t1 - t0) * k / n
        en = t0 + (t1 - t0) * (k + 1) / n if k < n - 1 else t1
        s["start"] = round(st, 4)
        s["dur"] = round(en - st, 4)
        s["cam"] = cam_cycle(k)
        s["sub"] = k
        s["subof"] = n
        # aakhri tukde me thoda movement badhao (thakan/emotion)
        s["motion"] = "slow" if k == 0 else ("drift" if k < n - 1 else "settle")
        out.append(s)
    return out

def main(src, out):
    d = json.loads(Path(src).read_text(encoding="utf-8"))
    shots = d["shots"]
    res = []
    for sh in shots:
        base = len(res)
        def cam_cycle(k, _sh=sh, _b=base):
            # camera line ke text se + sub-shot number se
            t = _sh.get("desc", "")
            if any(w in t for w in ["ऑटो", "गाड़ी", "स्टीयरिंग"]):  pref = ["wide", "detail", "medium"]
            elif any(w in t for w in ["तस्वीर", "दीवार"]):          pref = ["detail", "close", "medium"]
            elif any(w in t for w in ["कुआँ", "कुएँ"]):              pref = ["wide", "medium", "detail"]
            elif any(w in t for w in ["आँख", "चेहरा"]):             pref = ["close", "medium", "wide"]
            elif any(w in t for w in ["दरवाज़ा", "खिड़की"]):         pref = ["medium", "detail", "wide"]
            else:                                                   pref = CAMS
            return pref[k % len(pref)]
        res.extend(split_shot(sh, cam_cycle))

    # audio 2.5s baad shuru hota hai — utna hi lead-in video me bhi (NIYAM 1)
    lead = shots[0].get("start", 0.0) if shots else 0.0
    if lead > 0.1:
        first = dict(shots[0])
        opening = []
        t = 0.0
        while t < lead:
            d = min(MAX, lead - t)
            o = dict(first)
            o.update(start=round(t, 2), dur=round(d, 2), cam="wide",
                     sub=0, subof=1, motion="slow", desc="(opening) raat, kohra, chand")
            o["objects"] = []
            o["cast"] = []
            opening.append(o)
            t += d
        res = opening + res
        print(f"lead-in: {len(opening)} shot ({lead:.1f}s)")

    # unique ids (warna chunk me duplicate dikhte hain)
    for i, s in enumerate(res, 1):
        s["id"] = i

    total = sum(s["dur"] for s in res)
    longest = max(s["dur"] for s in res)
    Path(out).write_text(json.dumps({"total": round(total, 1), "shots": res},
                                    ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"lines: {len(shots)} -> shots: {len(res)} | total {total:.1f}s | longest {longest:.2f}s")
    over = [s for s in res if s["dur"] > MAX + 0.01]
    print(f"3s se lambe shots: {len(over)}  (0 hona chahiye)")
    from collections import Counter
    print("camera:", dict(Counter(s["cam"] for s in res)))

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("breakdown_shots.py: NIYAM 4 — ek still 3 second se zyada nahi.")
        _s.exit(0)

    a = sys.argv[1:] or ["stories/sawaari-lines.json", "stories/sawaari-final.json"]
    main(a[0], a[1])
