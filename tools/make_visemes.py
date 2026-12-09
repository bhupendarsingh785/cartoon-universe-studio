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

def build(text, start_ms, end_ms, min_cue_ms=55):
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
        cues.append({"timeMs": round(t0), "endMs": round(t1),
                     "grapheme": tok, "shape": grapheme_to_viseme(tok), "confidence": 0.25})
    return cues

def main(timeline_json, out_json):
    d = json.loads(Path(timeline_json).read_text(encoding="utf-8"))
    lines = []
    for t in d["timeline"]:
        cues = build(t["text"], int(t["start"] * 1000), int(t["end"] * 1000))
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
    a = sys.argv[1:] or ["/tmp/aakhiri-sawaari.json", "stories/visemes.json"]
    sys.exit(main(a[0], a[1]))
