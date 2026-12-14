#!/usr/bin/env python3
"""Kahani ke acts ke hisaab se world set karo — shabd match se zyada sahi."""
import json
from pathlib import Path

# (line se, line tak, world, weather, kaun scene me)
ACTS = [
    (0,  12, "lodge_bahar", "rain",  ["vinod", "buddha"]),   # bahar, lodge ka darwaza
    (12, 16, "lodge_andar", "clear", ["vinod", "buddha"]),   # ANDAR — counter par malik
    (13, 18, "room",    "clear", ["vinod"]),             # seedhi, kamra
    (19, 24, "room",    "rain",  ["vinod"]),             # kamre ke andar
    (25, 44, "room",    "rain",  ["vinod"]),             # dastak
    (45, 49, "room",    "clear", ["vinod"]),             # galiyara, bhoot ki awaaz
    (50, 58, "room",    "clear", ["vinod"]),             # aaina
    (59, 69, "lodge_bahar", "rain",  ["vinod", "buddha"]),   # bhag kar counter
    (70, 76, "lodge_bahar", "clear", ["vinod", "buddha"]),   # bahar, chhat par parchhai
]

def main(src, out):
    d = json.loads(Path(src).read_text(encoding="utf-8"))
    for sh in d["shots"]:
        i = sh["line"]
        for a, b, world, wx, cast in ACTS:
            if a <= i <= b:
                sh["world"] = world
                sh["weather"] = wx
                # sirf woh kirdaar jo US SCENE me hain — boodha neeche counter par hai,
                # Vinod upar kamre me; dono ek saath kabhi nahi (MODULE 4/10)
                keep = {"vinod": "विनोद", "buddha": "बूढ़ा"}
                want = {keep[k] for k in cast}
                allowed = [c for c in sh.get("cast", []) if c["name"] in want]
                if not allowed and sh.get("cast"):
                    # line me jiska naam hai wahi rakho, warna scene ka pehla
                    allowed = [c for c in sh["cast"] if c["name"] in keep.values()][:1]
                sh["cast"] = allowed
                break
    Path(out).write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    from collections import Counter
    print("shots:", len(d["shots"]), "| total:", d["total"])
    print("world:", dict(Counter(s["world"] for s in d["shots"])))
    print("weather:", dict(Counter(s["weather"] for s in d["shots"])))

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("set_worlds_kamra.py: Kahani ke acts ke hisaab se world set karo — shabd match se zyada sahi")
        _s.exit(0)

    import sys
    a = sys.argv[1:] or ["stories/kamra-shots.json", "stories/kamra-world.json"]
    main(a[0], a[1])
