#!/usr/bin/env python3
"""WORLD AUTO — script padh kar KHUD jagah chuno. Kisi ek kahani ke liye nahi.

Arjun: "permanent bol raha hun... script ke hisaab se hona chahiye.
Akela ghar nahi hota is group mein — jab likha ho akela hi hai to banana hai,
nahi to colony to hoti hai na."

Yani niyam:
  script me 'akela / sunsaan / veeran / koi nahi'  -> akela ghar (lodge_bahar)
  script me 'colony / bazaar / bheed / log / gaon' -> colony
  'kamra / andar / bistar'                          -> room
  'counter / register / reception'                  -> lodge_andar
  warna -> pichhli jagah hi rahegi (continuity)
"""
import json, re, sys
from pathlib import Path

# shabd -> jagah (kitna strong, utna pehle)
RULES = [
    # ANDAR ke sign — sabse pehle (kahani ke andar ka hissa)
    (("काउंटर", "रजिस्टर", "रिसेप्शन", "चाबी", "किराया", "कमरा दिया"), "lodge_andar", 9),
    # "कमरा चाहिए / किराए पर" = COUNTER par bola jaata hai, kamre ke andar nahi
    (("कमरा चाहिए", "कमरा दीजिए", "किराए पर", "किराया"), "lodge_andar", 9),
    # "कमरा नंबर नौ खाली है" = counter par zikr, kamre ke andar nahi
    (("कमरा नंबर", "नंबर नौ", "चाबी"), "lodge_andar", 8),
    (("कमरा", "कमरे", "बिस्तर", "पलंग", "चारपाई", "खिड़की"), "room", 6),
    # AKELA — yeh sabse strong negative signal hai
    (("अकेला", "सुनसान", "वीरान", "कोई नहीं", "खाली सड़क", "आखिरी छोर"), "lodge_bahar", 10),
    # COLONY — aabaad jagah
    (("कॉलोनी", "बस्ती", "मोहल्ला", "बाज़ार", "भीड़", "लोगों से भरी", "गली"), "colony", 8),
    (("गाँव", "खेत", "गांव"), "gaon2", 5),
    (("नदी", "घाट", "पानी"), "nadi_ghat", 5),
    (("जंगल",), "ghana_jungle", 5),
    (("पहाड़", "पर्वत"), "parvat", 5),
    (("शहर", "सड़क", "बाज़ार"), "shehar2", 4),
]

MOOD_WEATHER = [
    (("बारिश", "बरसात", "बौछार"), "rain"),
    (("धूप", "गर्मी"), "clear"),
    (("कोहरा", "धुंध"), "fog"),
    (("तूफान", "आंधी"), "storm"),
]
MOOD_TIME = [
    (("रात", "अंधेरा", "आधी रात", "दो बजे"), "night"),
    (("सुबह", "भोर"), "morning"),
    (("शाम", "ढलती"), "evening"),
    (("दिन", "दोपहर"), "day"),
]


def score(text, table):
    """kaun sa rule sabse zyada lagta hai — 2 ya 3 field wali row chalti hai"""
    best, bestw = None, 0
    for row in table:
        keys, val = row[0], row[1]
        w = row[2] if len(row) > 2 else 5
        if any(k in text for k in keys) and w > bestw:
            best, bestw = val, w
    return best, bestw


def main(lines_json, out_json):
    d = json.loads(Path(lines_json).read_text(encoding="utf-8"))
    # agar pehle se shots hain (cast ke saath) to unhi ko world do —
    # cast kabhi na khoye
    if "shots" in d:
        shots = d["shots"]
        alltext = " ".join(str(s.get("desc", "")) for s in shots)
        LONE_KEYS = ("अकेला", "सुनसान", "वीरान", "कोई नहीं", "खाली सड़क", "आखिरी छोर", "अकेली")
        lone_hits = sum(1 for k in LONE_KEYS if k in alltext)
        prev = shots[0].get("world", "lodge_bahar") if shots else "lodge_bahar"
        for s2 in shots:
            text = str(s2.get("desc", ""))
            w, ww = score(text, RULES)
            # kuch match na ho to PICHHLE world me raho — context na kho
            world = w if (w and ww >= 4) else prev
            if lone_hits and world in ("colony", "shehar2", "gaon2", "nala"):
                world = "lodge_bahar"
            s2["world"] = world
            prev = world
        out = {"duration": d.get("duration", sum(x["dur"] for x in shots)),
               "default_world": "lodge_bahar" if lone_hits else "shehar2",
               "total": round(sum(x["dur"] for x in shots), 2), "shots": shots}
        Path(out_json).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
        from collections import Counter
        print(f"script mood: {'AKELA GHAR' if lone_hits else 'aabaad'} ({lone_hits} akela-shabd)")
        print(f"worlds: {dict(Counter(x['world'] for x in shots))}")
        print(f"cast bacha: {sum(len(x.get('cast', [])) for x in shots)}")
        return 0
    lines = d["timeline"] if "timeline" in d else d.get("lines", d)
    shots, prev_world = [], "lodge_bahar"
    prev_time, prev_wx = "night", "rain"

    # poore script ka mood — akela hai ya aabaad?
    alltext = " ".join(str(l.get("text", "")) for l in lines)
    # SIRF akela-rule dekho — koi bhi strong rule nahi
    LONE_KEYS = ("अकेला", "सुनसान", "वीरान", "कोई नहीं", "खाली सड़क", "आखिरी छोर", "अकेली")
    lone_hits = sum(1 for k in LONE_KEYS if k in alltext)
    lone_w = 10 if lone_hits else 0
    lone = "lodge_bahar" if lone_hits else None

    for i, t in enumerate(lines):
        text = str(t.get("text", ""))
        w, ww = score(text, RULES)
        # line me kuch na mile to poore script ka mood
        # kuch match na ho to PICHHLE world me raho — context na kho
        world = w if (w and ww >= 4) else prev_world

        # AKELA GHAR ki kahani me colony/gaon/shehar NAHI dikhega.
        # Script me 'bazaar' ka zikr ho sakta hai — par dikhana zaroori nahi.
        if lone_w >= 8 and world in ("colony", "shehar2", "gaon2", "nala"):
            world = "lodge_bahar"

        tm, _ = score(text, MOOD_TIME)
        wx, _ = score(text, MOOD_WEATHER)
        time = tm or prev_time
        weather = wx or prev_wx
        prev_world, prev_time, prev_wx = world, time, weather

        shots.append({"i": i, "text": text, "world": world, "time": time,
                      "weather": weather, "start": t.get("start", 0),
                      "dur": t.get("dur", 2), "who": t.get("who")})

    # aage ke tools `shots` padhte hain — wahi shape do
    outshots = [{"id": k + 1, "line": s["i"], "start": s["start"], "dur": s["dur"],
                 "desc": s["text"], "world": s["world"], "time": s["time"],
                 "weather": s["weather"], "cast": [], "objects": []}
                for k, s in enumerate(shots)]
    out = {"duration": d.get("duration", sum(s["dur"] for s in shots)),
           "default_world": lone if lone_w >= 8 else "shehar2",
           "total": round(sum(x["dur"] for x in outshots), 2),
           "shots": outshots, "timeline": shots}
    Path(out_json).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")

    from collections import Counter
    c = Counter(s["world"] for s in shots)
    print(f"script mood: {'AKELA GHAR' if lone_w >= 8 else 'aabaad'} ({lone_hits} akela-shabd)")
    print(f"worlds: {dict(c)}")
    return 0


if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("set_worlds_auto.py: WORLD AUTO — script padh kar KHUD jagah chuno. Kisi ek kahani ke liye ")
        _s.exit(0)

    a = sys.argv[1:] or ["stories/kamra-timeline-real.json", "stories/kamra-world-auto.json"]
    sys.exit(main(*a))
