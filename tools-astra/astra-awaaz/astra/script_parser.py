"""
script_parser.py — kahani (.story file) ko 'events' ki list mein badalta hai.

.story file phone par aaram se likhne ke liye banayi gayi hai. Niyam:

  # ...                         -> comment, chhod diya jaata hai
  @title Kaali Raat             -> episode ka naam
  @scene haveli_aangan          -> jagah badlo (config/locations.yaml ki key)
  @gap 0.4                      -> do dialogue ke beech ka default gap (seconds)

  NARRATOR: text                -> dialogue
  MEERA (dar, left, paas): text -> dialogue + tags (kaise, kahan se, kitni door)

  [AMB hawa jhingur]            -> background bed shuru (jab tak agla AMB na aaye)
  [AMB off]                     -> bed band
  [MUSIC dark_drone vol=-20]    -> music bed
  [MUSIC off]
  [SFX kadam surface=stone count=5 pan=right dist=door at=-0.5 vol=-4 wait]
  [PAUSE 1.5]                   -> chuppi

Dialogue ke tags (comma se alag, kisi bhi kram mein):
  emotion   : normal, dar/scared, gussa/angry, dukh/sad, khushi/happy,
              rahasya/mysterious, kamzor/weak, chillana/shout
  style     : whisper/fusfusahat, phone, echo
  disha     : left/baayein, right/daayein, center/beech, ya number -1..1
              chalti hui disha: left->right
  doori     : paas/near, beech/mid, door/far, bahut_door/very_far
  overlap   : overlap=0.3  (pichhli line khatam hone se 0.3s pehle shuru)
"""
import re

EMOTIONS = {
    "normal": "normal", "dar": "scared", "scared": "scared", "darr": "scared",
    "gussa": "angry", "angry": "angry", "dukh": "sad", "sad": "sad",
    "khushi": "happy", "happy": "happy", "rahasya": "mysterious",
    "mysterious": "mysterious", "kamzor": "weak", "weak": "weak",
    "chillana": "shout", "shout": "shout", "cheekh": "shout",
    "hansi": "evil_laugh", "evil": "evil_laugh", "evil_laugh": "evil_laugh",
}
STYLES = {"whisper": "whisper", "fusfusahat": "whisper", "phone": "phone",
          "echo": "echo"}
PANS = {"left": -0.7, "baayein": -0.7, "right": 0.7, "daayein": 0.7,
        "center": 0.0, "beech": 0.0, "far_left": -1.0, "far_right": 1.0}
DISTANCES = {"paas": "near", "near": "near", "mid": "mid", "beech_mein": "mid",
             "door": "far", "far": "far", "bahut_door": "very_far",
             "very_far": "very_far"}

LINE_RE = re.compile(r"^([A-Za-z_ऀ-ॿ][\wऀ-ॿ ]*?)\s*(\(([^)]*)\))?\s*:\s*(.+)$")
CUE_RE = re.compile(r"^\[(\w+)\s*(.*?)\]$")


def _parse_pan(v):
    """'left' -> -0.7 ; '0.3' -> 0.3 ; 'left->right' -> (-0.7, 0.7) chalti hui aawaz"""
    if "->" in v:
        a, b = v.split("->", 1)
        return (_parse_pan(a.strip()), _parse_pan(b.strip()))
    if v in PANS:
        return PANS[v]
    try:
        return max(-1.0, min(1.0, float(v)))
    except ValueError:
        return None


def _parse_kv(args):
    """'kadam surface=stone count=5 wait' -> (['kadam'], {'surface':'stone','count':'5','wait':True})"""
    pos, kv = [], {}
    for tok in args.split():
        if "=" in tok:
            k, v = tok.split("=", 1)
            kv[k.lower()] = v
        elif tok.lower() in ("wait", "loop"):
            kv[tok.lower()] = True
        else:
            pos.append(tok)
    return pos, kv


def _parse_tags(tagstr):
    tags = {"emotion": "normal", "style": None, "pan": 0.0,
            "distance": "near", "overlap": 0.0}
    if not tagstr:
        return tags
    for raw in tagstr.split(","):
        t = raw.strip().lower().replace(" ", "_")
        if not t:
            continue
        if t.startswith("overlap="):
            tags["overlap"] = float(t.split("=", 1)[1])
        elif t.startswith("pan="):
            tags["pan"] = _parse_pan(t.split("=", 1)[1])
        elif t in EMOTIONS:
            tags["emotion"] = EMOTIONS[t]
        elif t in STYLES:
            tags["style"] = STYLES[t]
        elif t in DISTANCES:
            tags["distance"] = DISTANCES[t]
        elif _parse_pan(t) is not None:
            tags["pan"] = _parse_pan(t)
        else:
            print(f"  [chetavni] anjaan tag '{t}' chhod diya")
    return tags


def parse_story(path):
    """Story file padh kar (meta, events) lautata hai."""
    meta = {"title": "Untitled", "gap": 0.4}
    events = []
    line_no = 0
    with open(path, encoding="utf-8") as f:
        for n, raw in enumerate(f, 1):
            s = raw.strip()
            if not s or s.startswith("#"):
                continue
            if s.startswith("@"):
                key, _, val = s[1:].partition(" ")
                key, val = key.lower(), val.strip()
                if key == "title":
                    meta["title"] = val
                elif key == "gap":
                    meta["gap"] = float(val)
                elif key == "scene":
                    events.append({"type": "scene", "location": val, "src": n})
                continue
            m = CUE_RE.match(s)
            if m:
                cue, args = m.group(1).upper(), m.group(2)
                pos, kv = _parse_kv(args)
                if cue == "PAUSE":
                    events.append({"type": "pause", "seconds": float(pos[0]) if pos else 1.0, "src": n})
                elif cue in ("AMB", "MUSIC"):
                    off = pos[:1] == ["off"]
                    events.append({"type": cue.lower(), "names": [] if off else pos,
                                   "vol": float(kv.get("vol", -18 if cue == "MUSIC" else -22)),
                                   "fade": float(kv.get("fade", 2.0)), "src": n})
                elif cue == "SFX":
                    if not pos:
                        raise ValueError(f"line {n}: SFX ka naam nahi diya")
                    ev = {"type": "sfx", "name": pos[0], "params": {}, "src": n,
                          "at": float(kv.pop("at", 0.0)),
                          "vol": float(kv.pop("vol", 0.0)),
                          "pan": _parse_pan(kv.pop("pan", "center")),
                          "distance": DISTANCES.get(kv.pop("dist", "near"), "near"),
                          "wait": bool(kv.pop("wait", False))}
                    ev["params"] = kv  # baaki sab generator ko (count, surface, seed...)
                    events.append(ev)
                else:
                    raise ValueError(f"line {n}: anjaan cue [{cue}]")
                continue
            m = LINE_RE.match(s)
            if m:
                line_no += 1
                speaker = m.group(1).strip().upper().replace(" ", "_")
                ev = {"type": "line", "id": f"L{line_no:03d}", "speaker": speaker,
                      "text": m.group(4).strip(), "src": n}
                ev.update(_parse_tags(m.group(3)))
                events.append(ev)
                continue
            raise ValueError(f"line {n} samajh nahi aayi: {s}")
    return meta, events
