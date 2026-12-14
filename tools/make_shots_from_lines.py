#!/usr/bin/env python3
"""Har audio line -> ek shot. Jo line bole, wahi frame me dikhe.

Arjun: "jaise script chal rahi hai, voice chal rahi hai, uske hisab se vision ho."
Yeh tool line ka text padhta hai, usme se cheezein nikalta hai, aur shot banata hai.
"""
import json, re, sys
from pathlib import Path

# ---- shabd -> asset (text me kya hai, video me kya dikhe) ----
WORDS = {
    # gaadi
    "ऑटो": ("vehicle", "auto"), "गाड़ी": ("vehicle", "auto"), "auto": ("vehicle", "auto"),
    # jaanwar
    "कुत्ता": ("animal", "dog"), "कुत्ते": ("animal", "dog"),
    # jagah
    "बस स्टैंड": ("world", "shehar2"), "स्टैंड": ("world", "shehar2"),
    "सड़क": ("world", "gaon2"), "खेत": ("world", "gaon2"), "गाँव": ("world", "gaon2"),
    "जंगल": ("world", "ghana_jungle"), "नदी": ("world", "nadi_ghat"),
    "घाट": ("world", "nadi_ghat"), "कमरा": ("world", "room"), "घर": ("world", "room"),
    "मकान": ("world", "gaon2"), "बस्ती": ("world", "gaon2"),
    # cheezein
    "कुआँ": ("prop", "well"), "कुएँ": ("prop", "well"),
    "तस्वीर": ("prop", "picture"), "रेडियो": ("prop", "radio"),
    "दीया": ("effect", "diyas"), "मशाल": ("effect", "torch"),
    "दरवाज़ा": ("prop", "frame"), "खिड़की": ("prop", "frame"),
    # jala
    "जला": ("building", "burnt_house"), "जली": ("building", "burnt_house"),
    "जले": ("building", "burnt_house"), "राख": ("building", "burnt_house"),
    # samay
    "रात": ("time", "night"), "सुबह": ("time", "day"), "दिन": ("time", "day"),
    "शाम": ("time", "evening"), "अंधेर": ("time", "night"),
    # --- "कमरा नंबर नौ" ke liye ---
    "लॉज": ("world", "shehar2"), "होटल": ("world", "shehar2"), "शहर": ("world", "shehar2"),
    "कमरा": ("world", "room"), "सीढ़ी": ("world", "room"), "गलियारा": ("world", "room"),
    "दरवाज़ा": ("prop", "frame"), "दरवाज़े": ("prop", "frame"),
    "खिड़की": ("prop", "frame"), "आईना": ("prop", "mirror"),
    "मेज़": ("prop", "table"), "पलंग": ("prop", "charpai"), "कुर्सी": ("prop", "chair"),
    "चाबी": ("prop", "radio"), "रजिस्टर": ("prop", "table"),
    "बत्ती": ("effect", "torch"), "दीया": ("effect", "diyas"),
    "बारिश": ("weather", "rain"), "बरसात": ("weather", "rain"),
    "परछाई": ("effect", "smoke"), "धुआँ": ("effect", "smoke"),
}

# kirdaar
PEOPLE = {
    "रमेश": ("ramesh", dict(name="रमेश", gender="m", age="adult", outfit="shirt_pants", top="#2e6fb5", bottom="#3e4a61", skin="#8c5838", hairStyle="short", mustache=True)),
    "औरत": ("aurat", dict(name="औरत", gender="f", age="adult", outfit="saree", top="#f4f4f0", skin="#cf9068", hairStyle="long")),
    "आदमी": ("aadmi", dict(name="आदमी", gender="m", age="adult", outfit="kurta", top="#f1ede3", skin="#cf9068", hairStyle="short", mustache=True)),
    "बेटी": ("beti", dict(name="बेटी", gender="f", age="child", outfit="school_f", top="#f4f4f0", skin="#e2a982", hairStyle="pigtails")),
    "चाचा": ("chacha", dict(name="चाचा", gender="m", age="elder", outfit="kurta", top="#e07b39", skin="#b0744e", hairStyle="bald_edge", glasses=True)),
    # "कमरा नंबर नौ"
    "विनोद": ("vinod", dict(name="विनोद", gender="m", age="adult", outfit="shirt_pants", top="#4a5568", bottom="#2d3748", skin="#b07a52", hairStyle="short")),
    "बूढ़ा": ("buddha", dict(name="बूढ़ा", gender="m", age="elder", outfit="kurta", top="#d9cbb0", skin="#a07048", hairStyle="bald_edge", glasses=True)),
    "बूढ़े": ("buddha", dict(name="बूढ़ा", gender="m", age="elder", outfit="kurta", top="#d9cbb0", skin="#a07048", hairStyle="bald_edge", glasses=True)),
}

def parse_line(text):
    """line me kya hai"""
    got = {"world": None, "time": None, "weather": None, "objects": [], "cast": [], "effects": [], "animals": []}
    for word, (kind, val) in WORDS.items():
        if word in text:
            if kind == "world" and not got["world"]:
                got["world"] = val
            elif kind == "time" and not got["time"]:
                got["time"] = val
            elif kind == "vehicle":
                got["objects"].append({"kind": "vehicle", "preset": val, "x": 560, "y": 690})
            elif kind == "building":
                got["objects"].append({"kind": "building", "preset": val, "x": 820, "y": 660})
            elif kind == "prop":
                got["objects"].append({"kind": "prop", "preset": val, "x": 700, "y": 620})
            elif kind == "effect":
                got["effects"].append({"type": val, "x": 600, "y": 620})
            elif kind == "weather":
                got["weather"] = val
            elif kind == "animal":
                got["animals"].append({"type": val, "x": 800, "y": 640, "action": "stand"})
    for name, (key, look) in PEOPLE.items():
        if name in text:
            got["cast"].append(dict(look))
    return got

def build(timeline_json, story_json, out_json):
    tl = json.loads(Path(timeline_json).read_text(encoding="utf-8"))
    lines = json.loads(Path(story_json).read_text(encoding="utf-8"))
    shots = []
    prev_world, prev_time = "gaon2", "night"
    for i, t in enumerate(tl["timeline"]):
        if t["who"] == "sfx":
            continue
        text = t["text"]
        got = parse_line(text)
        world = got["world"] or prev_world
        time = got["time"] or prev_time
        prev_world, prev_time = world, time
        # continuity — pichhle shot ka kirdaar/gaadi/cheez rakho
        cast = got["cast"]
        if not cast and shots:
            cast = shots[-1]["cast"]
        objs = got["objects"]
        if not objs and shots and shots[-1]["world"] == world and world != "room":
            # wahi jagah hai — pichhli cheezein wahi rahengi (auto, kuan, makaan)
            objs = [dict(o) for o in shots[-1]["objects"]]
        # ghar ke andar gaadi nahi ghusegi
        if world == "room":
            objs = [o for o in objs if o["kind"] != "vehicle"]
        elif objs and shots and shots[-1]["world"] == world:
            # naya + purana mila do (duplicate hatao)
            seen = {(o["kind"], o["preset"]) for o in objs}
            for o in shots[-1]["objects"]:
                if (o["kind"], o["preset"]) not in seen:
                    objs.append(dict(o)); seen.add((o["kind"], o["preset"]))
        # shot agle line ke shuru tak chale — gap bhi cover ho (NIYAM 1)
        nxt = None
        for t2 in tl["timeline"][i + 1:]:
            nxt = t2["start"]; break
        if nxt is None:
            nxt = tl["duration"]
        dur = max(1.0, nxt - t["start"])
        shots.append({
            "id": len(shots) + 1,
            "line": i,
            "start": t["start"],
            "dur": round(dur, 2),
            "world": world, "time": time,
            "weather": got["weather"] or ("fog" if time == "night" else "clear"),
            "desc": text[:60],
            "cast": cast,
            "objects": objs,
            "animals": got["animals"],
            "effects": got["effects"],
            "crowd": 0,
        })
    total = sum(s["dur"] for s in shots)
    Path(out_json).write_text(json.dumps({"total": round(total, 1), "shots": shots},
                                         ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"shots: {len(shots)} | total: {total:.1f}s -> {out_json}")
    return shots

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("make_shots_from_lines.py: Har audio line -> ek shot. Jo line bole, wahi frame me dikhe.")
        _s.exit(0)

    a = sys.argv[1:] or ["/tmp/aakhiri-sawaari.json", "stories/aakhiri-sawaari.json", "stories/sawaari-lines.json"]
    build(a[0], a[1], a[2])
