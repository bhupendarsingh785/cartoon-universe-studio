#!/usr/bin/env python3
"""Continuity checker — kahani aur shot list match karte hain ya nahi.

Arjun ki shikayat: "auto me aurat baithi nahi, jala makan jala nahi lagta,
story ke hisaab se hona chahiye."

Yeh tool kahani padhta hai, zaroori cheezein nikalta hai, aur dekhta hai ki
shot list me woh cheez maujood hai ya nahi.
"""
import json, re, sys
from pathlib import Path

# kahani ki cheez -> shot list me kaise dikhni chahiye
# (kind, type) — plus2 ke asset naam
REQUIRED = {
    "ऑटो":        [("vehicle", "auto"), ("vehicle", "car")],
    "auto":       [("vehicle", "auto")],
    "औरत":        [("cast", "*")],
    "सफ़ेद साड़ी": [("cast", "*")],
    "कुआँ":       [("building", "well"), ("prop", "well")],
    "जला":        [("building", "burnt_house"), ("building", "ruined_house")],
    "जली":        [("building", "burnt_house"), ("building", "ruined_house")],
    "मकान":       [("building", "*")],
    "तस्वीर":     [("prop", "picture"), ("prop", "frame")],
    "दीया":       [("effect", "diyas"), ("effect", "fire")],
    "मशाल":       [("effect", "torch"), ("effect", "fire")],
    "रेडियो":     [("prop", "radio")],
    "बेटी":       [("cast", "*")],
    "बस स्टैंड":  [("world", "shehar2"), ("building", "*")],
    "ट्रेन":      [("vehicle", "train")],
    "चाय":        [("building", "chai")],
}

def load_story(p):
    return Path(p).read_text(encoding="utf-8")

def load_shots(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))

def shot_elements(sh):
    """shot me kya kya hai"""
    out = set()
    out.add(("world", sh.get("world", "")))
    for c in sh.get("cast", []) or []:
        out.add(("cast", c.get("name", "*")))
    for a in sh.get("animals", []) or []:
        out.add(("animal", a.get("type", "")))
    for e in sh.get("effects", []) or []:
        out.add(("effect", e.get("type", "")))
    for o in sh.get("objects", []) or []:
        out.add((o.get("kind", ""), o.get("preset") or o.get("type") or ""))
    for f in sh.get("props", []) or []:
        out.add(("prop", f.get("type", "")))
    for b in sh.get("buildings", []) or []:
        out.add(("building", b.get("type", "")))
    for v in sh.get("vehicles", []) or []:
        out.add(("vehicle", v.get("type", "")))
    return out

def has(elems, want):
    kind, typ = want
    for k, t in elems:
        if k != kind:
            continue
        if typ == "*" or t == typ:
            return True
    return False

def main(story_p, shots_p):
    story = load_story(story_p)
    data = load_shots(shots_p)
    shots = data["shots"]
    all_elems = set()
    for sh in shots:
        all_elems |= shot_elements(sh)

    print(f"kahani: {story_p}")
    print(f"shots : {len(shots)}\n")

    missing = []
    for word, wants in REQUIRED.items():
        if word not in story:
            continue
        found = any(has(all_elems, w) for w in wants)
        mark = "✓" if found else "✗"
        if not found:
            missing.append((word, wants))
        print(f"  {mark} {word:14} -> {', '.join(f'{k}:{t}' for k,t in wants)}")

    print()
    if missing:
        print(f"❌ {len(missing)} cheez kahani me hai par video me nahi:")
        for w, wants in missing:
            print(f"   - {w}  (chahiye: {wants[0][0]}:{wants[0][1]})")
        return 1
    print("✅ sab match — kahani ki har cheez video me hai")
    return 0

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("check_continuity.py: Continuity checker — kahani aur shot list match karte hain ya nahi.")
        _s.exit(0)

    a = sys.argv[1:] or ["/scratch/output/aakhiri-sawaari.md", "stories/sawaari-shots.json"]
    sys.exit(main(a[0], a[1]))
