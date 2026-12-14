#!/usr/bin/env python3
"""Kahani ki shot list -> plus2 format (actions timeline, weather, effects)."""
import json
from pathlib import Path

PEOPLE = {
  "नैना": dict(gender="f", age="adult", outfit="saree", top="#c0392b", skin="#cf9068", hairStyle="long"),
  "दादी": dict(gender="f", age="elder", outfit="saree", top="#8e4fb3", skin="#b0744e", hairStyle="bun", glasses=True),
  "आर्यन": dict(gender="m", age="adult", outfit="shirt_pants", top="#1f3a5f", bottom="#1a1a22", skin="#f6d2b4", hairStyle="side"),
  "स्टेशन मास्टर": dict(gender="m", age="elder", outfit="kurta", top="#f1ede3", skin="#cf9068", hairStyle="bald_edge", glasses=True, mustache=True),
  "विरेंद्र": dict(gender="m", age="adult", outfit="shirt_pants", top="#2e6fb5", bottom="#3e4a61", skin="#8c5838", hairStyle="short", mustache=True),
  "मुखिया": dict(gender="m", age="elder", outfit="dhoti", top="#f1ede3", skin="#b0744e", hairStyle="bald_edge", mustache=True),
  "गाँव वाला": dict(gender="m", age="adult", outfit="kurta", top="#e07b39", skin="#b0744e", hairStyle="short"),
  "गाँव की औरत": dict(gender="f", age="adult", outfit="salwar", top="#2aa198", skin="#cf9068", hairStyle="bun"),
}

def pick_world(desc, idx):
    d = desc
    if any(k in d for k in ["जंगल", "भेड़िय", "झाड़ी", "शिकार", "पेड़"]): return ("ghana_jungle", "night")
    if any(k in d for k in ["नदी", "पानी", "घाट", "लहर"]): return ("nadi_ghat", "day")
    if any(k in d for k in ["स्टेशन", "ट्रेन", "प्लेटफ़ॉर्म", "पटरी", "सीटी"]): return ("station", "night")
    if any(k in d for k in ["बाज़ार", "दुकान", "गली"]): return ("shehar2", "day")
    if any(k in d for k in ["कुएँ", "कुआँ"]): return ("gaon2", "night")
    if any(k in d for k in ["डायरी", "संदूक"]): return ("room", "evening")
    if "कमरा" in d or "दरवाज़" in d or "खिड़की" in d: return ("room", "night")
    return ("gaon2", "night")

WEATHER = {**{i: "clear" for i in range(1, 73)}}
for i in list(range(1, 11)) + list(range(26, 43)) + [71, 72]: WEATHER[i] = "fog"
for i in list(range(50, 66)): WEATHER[i] = "storm"

def act_from(expr, walking, x):
    a = []
    if walking:
        d = 1 if x < 700 else -1
        a.append({"do": "walk", "toX": int(min(1180, max(100, x + d * 240)))})
    if expr == "scared": a.append({"do": "shiver", "dur": 1.4})
    elif expr == "sad": a.append({"do": "cry", "dur": 1.6})
    elif expr == "surprise": a.append({"do": "think", "dur": 1.2})
    elif expr == "angry": a.append({"do": "angry", "dur": 1.2})
    elif expr == "smile": a.append({"do": "wave", "dur": 1.2})
    if not a: a.append({"do": "stand", "dur": 1})
    return a

def convert(src_path, out_path):
    src = json.loads(Path(src_path).read_text(encoding="utf-8"))
    shots = []
    for sh in src["shots"]:
        world, time = pick_world(sh["desc"], sh["id"])
        cast, animals, effects = [], [], []
        for o in sh["objects"]:
            kind, preset = o["kind"], o["preset"]
            x, y = o["x"], o["y"]
            if kind == "character":
                name = preset["name"] if isinstance(preset, dict) else "किरदार"
                base = dict(PEOPLE.get(name, dict(gender="m", age="adult", outfit="kurta", top="#5d6d7e", skin="#cf9068", hairStyle="short")))
                expr = preset.get("expression", "neutral") if isinstance(preset, dict) else "neutral"
                c = dict(base); c.update(name=name, x=int(x), y=int(y), expression=expr,
                                         actions=act_from(expr, bool(o.get("walking")), x))
                cast.append(c)
            elif kind == "animal":
                animals.append({"type": preset, "x": int(x), "y": int(y),
                                "action": "walk" if o.get("walking") else "stand", "dir": 1})
            elif kind == "prop" and preset == "lamp":
                effects.append({"type": "torch", "x": int(x), "y": int(y) - 30, "size": 0.9})
        if sh["id"] in (46, 47, 71, 72):
            effects.append({"type": "campfire", "x": 640, "y": 660, "size": 1})
        if sh["id"] in (17, 57):
            effects.append({"type": "diyas", "x": 640, "y": 655, "count": 7})
        shots.append(dict(id=sh["id"], dur=sh["dur"], world=world, time=time,
                          weather=WEATHER.get(sh["id"], "clear"), desc=sh["desc"],
                          cast=cast, animals=animals, effects=effects))
    # duniya santulan — koi ek jagah 18 se zyada nahi
    pools = [("gaon2", "day"), ("shehar2", "day"), ("station", "night"),
             ("ghana_jungle", "night"), ("nadi_ghat", "day"), ("parvat", "day"),
             ("jheel", "day"), ("nala", "evening"), ("gaon2", "evening")]
    seen = {}
    k = 0
    for s in shots:
        seen[s["world"]] = seen.get(s["world"], 0) + 1
        if seen[s["world"]] > 18:
            w, t = pools[k % len(pools)]; k += 1
            s["world"], s["time"] = w, t
    # mausam bhi santulit
    fog_i = [s["id"] for s in shots if s["weather"] == "fog"]
    for sid in fog_i[15:]:
        next(x for x in shots if x["id"] == sid)["weather"] = "clear"
    Path(out_path).write_text(json.dumps(dict(shots=shots), ensure_ascii=False, indent=1), encoding="utf-8")
    return len(shots)

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("convert_to_plus2.py: Kahani ki shot list -> plus2 format (actions timeline, weather, effect")
        _s.exit(0)

    n = convert("stories/kali-raat-shots.json", "stories/kali-raat-plus2.json")
    print(f"{n} shot -> stories/kali-raat-plus2.json")
