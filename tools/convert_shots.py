#!/usr/bin/env python3
"""Purani shot list -> naye toon engine ka format."""
import json
from pathlib import Path

# kirdaar -> naya look
PEOPLE = {
  "नैना":        dict(gender="f", age="adult", outfit="saree", top="#c0392b", skin="#cf9068", hairStyle="long", expression="scared"),
  "दादी":        dict(gender="f", age="elder", outfit="saree", top="#8e4fb3", skin="#b0744e", hairStyle="bun", glasses=True, expression="neutral"),
  "आर्यन":       dict(gender="m", age="adult", outfit="shirt_pants", top="#1f3a5f", bottom="#1a1a22", skin="#f6d2b4", hairStyle="side", expression="neutral"),
  "स्टेशन मास्टर": dict(gender="m", age="elder", outfit="kurta", top="#f1ede3", skin="#cf9068", hairStyle="bald_edge", glasses=True, mustache=True),
  "विरेंद्र":     dict(gender="m", age="adult", outfit="shirt_pants", top="#2e6fb5", bottom="#3e4a61", skin="#8c5838", hairStyle="short", mustache=True),
  "मुखिया":      dict(gender="m", age="elder", outfit="dhoti", top="#f1ede3", skin="#b0744e", hairStyle="bald_edge", mustache=True, expression="angry"),
  "गाँव वाला":    dict(gender="m", age="adult", outfit="kurta", top="#e07b39", skin="#b0744e", hairStyle="short"),
  "गाँव की औरत":  dict(gender="f", age="adult", outfit="salwar", top="#2aa198", skin="#cf9068", hairStyle="bun"),
}

# purani duniya -> nayi duniya + samay
WORLD = {
  "night_village": ("village", "night"), "village": ("village", "day"),
  "room": ("room", "night"), "river": ("river", "day"),
  "forest": ("jungle", "night"), "city": ("station", "night"),
  "market": ("town", "day"), "hospital": ("room", "day"),
  "station": ("station", "night"),
}

# vakya ke shabdon se duniya — kamra ek hi na rahe
def pick_world(desc, old, idx):
    d = desc
    if any(k in d for k in ["जंगल", "भेड़िय", "पेड़", "झाड़ी", "शिकार"]):
        return ("jungle", "night")
    if any(k in d for k in ["नदी", "पानी", "घाट", "लहर"]):
        return ("river", "day")
    if any(k in d for k in ["स्टेशन", "ट्रेन", "प्लेटफ़ॉर्म", "पटरी", "सीटी"]):
        return ("station", "night")
    if any(k in d for k in ["बाज़ार", "दुकान", "गली", "गाँव सुनसान", "गाँव खाली"]):
        return ("town", "day")
    if any(k in d for k in ["कुएँ", "कुआँ"]):
        return ("village", "night")
    if any(k in d for k in ["डायरी", "संदूक"]):
        return ("room", "evening")
    # kamra — har teesri baar hi, warna gaon
    if "कमरा" in d or "दरवाज़" in d or "खिड़की" in d:
        return ("room", "night") if idx % 3 != 0 else ("village", "night")
    return WORLD.get(old, ("village", "day"))

# purane prop -> naya extra
PROP = {"car":"car","train":"train","bike":"bike","cycle":"cycle","boat":"boat",
        "tree_big":"tree_big","tree_small":"tree_small","bush":"bush","grass":"grass",
        "lamp":"lamp","well":"well","fence":"fence","bench":"bench","table":"table",
        "chair":"chair","flower":"flowers","palm":"palm"}
ANIMAL = {"dog":"dog","cat":"cat","cow":"cow","buffalo":"buffalo","goat":"goat","horse":"horse",
          "wolf":"wolf","elephant":"elephant","monkey":"monkey","bird":"bird","crow":"crow",
          "bat":"bat","snake":"snake","fish":"fish"}
BUILD = {"hut":"hut","house":"house","shop":"shop","school":"school","hospital":"hospital",
         "temple":"temple","tower":"tower","apartment":"apartment","factory":"factory","station":"station"}

# mausam: kahani ke hisaab se
WEATHER = {
  1:"fog", 2:"fog", 3:"clear", 4:"clear", 5:"clear", 6:"clear", 7:"clear", 8:"clear",
  9:"clear", 10:"clear", 11:"clear", 12:"clear", 13:"clear", 14:"clear", 15:"clear",
  16:"clear", 17:"clear", 18:"clear", 19:"clear", 20:"clear", 21:"clear", 22:"clear",
  23:"clear", 24:"clear", 25:"clear", 26:"fog", 27:"fog", 28:"fog", 29:"fog", 30:"fog",
  31:"fog", 32:"fog", 33:"fog", 34:"fog", 35:"fog", 36:"fog", 37:"fog", 38:"fog",
  39:"fog", 40:"fog", 41:"fog", 42:"fog", 43:"clear", 44:"clear", 45:"clear",
  46:"clear", 47:"clear", 48:"clear", 49:"clear", 50:"rain", 51:"rain", 52:"rain",
  53:"storm", 54:"storm", 55:"storm", 56:"storm", 57:"storm", 58:"storm", 59:"storm",
  60:"storm", 61:"storm", 62:"storm", 63:"storm", 64:"storm", 65:"storm",
  66:"clear", 67:"clear", 68:"clear", 69:"clear", 70:"clear", 71:"fog", 72:"fog",
}

def convert(src_path, out_path):
    src = json.loads(Path(src_path).read_text(encoding="utf-8"))
    shots = []
    for sh in src["shots"]:
        world, time = pick_world(sh["desc"], sh["world"], sh["id"])
        cast, extras, torches = [], [], []
        for o in sh["objects"]:
            kind, preset = o["kind"], o["preset"]
            x, y, sc = o["x"], o["y"], o.get("scale", 1)
            if kind == "character":
                name = preset["name"] if isinstance(preset, dict) else "किरदार"
                base = dict(PEOPLE.get(name, dict(gender="m", age="adult", outfit="kurta", top="#5d6d7e", skin="#cf9068", hairStyle="short")))
                expr = preset.get("expression", "neutral") if isinstance(preset, dict) else "neutral"
                walking = bool(o.get("walking"))
                dirn = 1 if x < 700 else -1
                toX = int(min(1180, max(100, x + dirn * 260))) if walking else None
                c = dict(base); c.update(name=name, x=int(x), y=int(y), scale=sc,
                                         action="walk" if walking else "stand",
                                         dir=dirn, expression=expr)
                if toX is not None: c["toX"] = toX
                cast.append(c)
            elif kind == "animal":
                extras.append(dict(kind="animal", type=ANIMAL.get(preset, "dog"), x=int(x), y=int(y),
                                   action="walk" if o.get("walking") else "stand", dir=1))
            elif kind == "building":
                extras.append(dict(kind="building", type=BUILD.get(preset, "house"), x=int(x), y=int(y), o=dict(scale=sc)))
            elif kind == "prop":
                t = PROP.get(preset)
                if preset == "lamp":
                    torches.append(dict(x=int(x), y=int(y) - 40, scale=sc))
                elif t:
                    extras.append(dict(kind="prop", type=t, x=int(x), y=int(y), o=dict(scale=sc)))
        shots.append(dict(id=sh["id"], dur=sh["dur"], world=world, time=time,
                          weather=WEATHER.get(sh["id"], "clear"),
                          desc=sh["desc"], cast=cast, extras=extras, torches=torches))
    # kamre ki seema — 72 me se 14 se zyada nahi
    room_ids = [x["id"] for x in shots if x["world"] == "room"]
    spare = [("village", "night"), ("market", "day"), ("station", "night"),
             ("jungle", "night"), ("village", "day"), ("river", "day")]
    k = 0
    for sid in room_ids[14:]:
        sh = next(x for x in shots if x["id"] == sid)
        w, t = spare[k % len(spare)]; k += 1
        sh["world"], sh["time"] = w, t

    # bahar wale shot me kirdaar chalein
    for sh in shots:
        if sh["world"] == "room":
            continue
        for c in sh["cast"]:
            if c.get("action") == "stand" and c["y"] > 620:
                c["action"] = "walk"
                d = 1 if c["x"] < 700 else -1
                c["dir"] = d
                c["toX"] = int(min(1180, max(100, c["x"] + d * 240)))

    data = dict(total=src.get("total"), shots=shots)
    Path(out_path).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    return len(shots)

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("convert_shots.py: Purani shot list -> naye toon engine ka format.")
        _s.exit(0)

    n = convert("stories/kali-raat-shots.json", "stories/kali-raat-toon.json")
    print(f"{n} shot convert ho gaye -> stories/kali-raat-toon.json")
