#!/usr/bin/env python3
"""Kahani ko shot list me todo — asset ids studio se match karte hue."""
import json, sys
from pathlib import Path

# 9 adhyay, 860 second, ~70 shot
CH = [
  # (seconds, world, description, objects)
  (60, "night_village", "देवगढ़ गाँव, रात, बारह बजे की आवाज़", [
     ("building","hut",760,640,1.1), ("building","hut",1050,640,0.9),
     ("prop","tree_big",140,640,1.2), ("prop","tree_small",420,640,0.9),
     ("prop","lamp",620,620,0.9), ("animal","dog",520,650,0.8)]),
  (55, "night_village", "नैना खिड़की के पास, दादी चेताती हैं", [
     ("character",{"name":"नैना","body":"adult_standard","skin":"skin_02","hair":"hair_02","expression":"scared"},430,640,1.1),
     ("character",{"name":"दादी","body":"elder_standard","skin":"skin_03","hair":"hair_04","expression":"angry"},640,640,1.0),
     ("building","hut",900,640,1.0), ("prop","tree_big",150,640,1.1)]),
  (60, "night_village", "दरवाज़े पर दस्तक — टक टक टक", [
     ("character",{"name":"नैना","body":"adult_standard","skin":"skin_02","hair":"hair_02","expression":"scared"},520,640,1.2),
     ("building","house",880,640,1.1), ("prop","lamp",380,620,1.0),
     ("prop","fence",250,650,1.0)]),
  (55, "river", "सुबह नदी किनारे, नैना पानी भरने आई", [
     ("character",{"name":"नैना","body":"adult_standard","skin":"skin_02","hair":"hair_03","expression":"neutral"},380,650,1.2),
     ("prop","boat",900,660,1.0), ("prop","bush",180,650,1.0),
     ("prop","tree_big",1120,640,1.0), ("animal","bird",700,300,0.8)]),
  (55, "room", "रात, कमरे में चमगादड़ — खिड़की खुली", [
     ("character",{"name":"नैना","body":"adult_standard","skin":"skin_02","hair":"hair_02","expression":"scared"},420,650,1.2),
     ("animal","bat",760,300,1.2), ("animal","bat",900,220,0.9),
     ("prop","chair",250,650,0.9), ("prop","table",1000,650,1.0)]),
  (60, "station", "रेलवे स्टेशन, स्टेशन मास्टर और खाली प्लेटफॉर्म", [
     ("building","station",640,640,1.2), ("prop","train",980,650,1.0),
     ("character",{"name":"स्टेशन मास्टर","body":"adult_standard","skin":"skin_04","hair":"hair_04","expression":"neutral"},380,650,1.0),
     ("prop","bench",560,650,0.9), ("prop","lamp",820,620,1.0)]),
  (60, "forest", "घना जंगल, भेड़िये की आवाज़", [
     ("prop","tree_big",120,640,1.4), ("prop","tree_big",1050,640,1.3),
     ("prop","tree_small",400,640,1.0), ("prop","bush",720,650,1.1),
     ("animal","wolf",880,650,1.1), ("character",{"name":"वीरेंद्र","body":"adult_standard","skin":"skin_05","hair":"hair_01","expression":"angry"},300,650,1.1)]),
  (55, "night_village", "डायरी के पन्ने — पुराना राज़", [
     ("character",{"name":"नैना","body":"adult_standard","skin":"skin_02","hair":"hair_02","expression":"surprise"},460,650,1.2),
     ("prop","table",820,650,1.1), ("prop","lamp",940,620,1.0),
     ("building","hut",180,640,1.0)]),
  (60, "night_village", "दरवाज़ा खुलता है — अंधेरा", [
     ("character",{"name":"आर्यन","body":"adult_standard","skin":"skin_01","hair":"hair_05","expression":"angry"},700,640,1.3),
     ("character",{"name":"नैना","body":"adult_standard","skin":"skin_02","hair":"hair_02","expression":"scared"},420,640,1.1),
     ("building","house",1000,640,1.1), ("prop","lamp",300,620,0.9)]),
  (55, "night_village", "दो आर्यन — एक सामने, एक पीछे", [
     ("character",{"name":"आर्यन","body":"adult_standard","skin":"skin_01","hair":"hair_05","expression":"angry"},340,640,1.2),
     ("character",{"name":"आर्यन","body":"adult_standard","skin":"skin_06","hair":"hair_05","expression":"surprise"},900,640,1.2),
     ("character",{"name":"नैना","body":"adult_standard","skin":"skin_02","hair":"hair_02","expression":"scared"},620,650,1.0),
     ("prop","tree_big",150,640,1.2)]),
  (60, "night_village", "सुनसान गाँव, जीप की रोशनी", [
     ("prop","car",980,655,1.1), ("building","hut",300,640,1.0),
     ("building","hut",620,640,0.9), ("prop","tree_big",1180,640,1.0),
     ("character",{"name":"नैना","body":"adult_standard","skin":"skin_02","hair":"hair_02","expression":"sad"},500,650,1.1)]),
]

def build():
    shots, t = [], 0.0
    for i, (dur, world, desc, objs) in enumerate(CH):
        objects = []
        for kind, preset, x, y, sc in objs:
            o = {"kind": kind, "preset": preset, "x": x, "y": y, "scale": sc}
            if kind in ("character", "animal"):
                o["walking"] = True
            objects.append(o)
        shots.append({"id": i + 1, "start": round(t, 1), "dur": dur, "world": world,
                      "desc": desc, "objects": objects})
        t += dur
    return {"total": round(t, 1), "shots": shots}

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("make_shots.py: Kahani ko shot list me todo — asset ids studio se match karte hue.")
        _s.exit(0)

    out = Path(sys.argv[1] if len(sys.argv) > 1 else "stories/kali-raat-shots.json")
    out.parent.mkdir(parents=True, exist_ok=True)
    data = build()
    out.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"shots: {len(data['shots'])} | total: {data['total']}s -> {out}")
