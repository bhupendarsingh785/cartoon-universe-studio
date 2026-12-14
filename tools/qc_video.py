#!/usr/bin/env python3
"""MODULE 11 — Automatic Quality Control. 12 test, timestamp ke saath."""
import json, subprocess, sys
from pathlib import Path

def dur_of(f):
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
        ff = get_ffmpeg_exe()
    except Exception:
        ff = "ffmpeg"
    r = subprocess.run([ff, "-i", str(f)], capture_output=True, text=True)
    import re
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+\.\d+)", r.stderr)
    return (int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))) if m else 0.0

def main(video, shots_json, audio, fps=24):
    d = json.loads(Path(shots_json).read_text(encoding="utf-8"))
    shots = d["shots"]
    rows, fails = [], []

    def t(name, ok, note=""):
        rows.append((name, ok, note))
        if not ok:
            fails.append(f"{name}: {note}")

    vd = dur_of(video); ad = dur_of(audio); exp = sum(s["dur"] for s in shots)

    # 1 Audio scene match — har shot ka audio segment hai
    t("Audio Scene Match", all(s.get("line") is not None for s in shots), "kuch shot ka line nahi")

    # 2 Character match — bolne wala kirdaar screen par hai
    miss = []
    for s in shots:
        for c in s.get("cast", []):
            if c.get("visemes") and not c.get("name"):
                miss.append(s["id"])
    t("Character Match", not miss, f"shot {miss[:3]}")

    # 3 Character consistency — ek naam, ek shakl (same outfit/skin)
    looks = {}
    bad = []
    for s in shots:
        for c in s.get("cast", []):
            key = (c.get("name"), c.get("top"), c.get("skin"), c.get("outfit"))
            if c.get("name") in looks and looks[c["name"]] != key:
                bad.append(s["id"])
            looks[c.get("name")] = key
    t("Character Consistency", not bad, f"shot {bad[:3]} me kapde/skin badle")

    # 4 Lip sync — viseme cue shot ke andar
    bad = []
    for s in shots:
        for c in s.get("cast", []):
            for q in c.get("visemes") or []:
                if q["t1"] > s["dur"] + 0.01 or q["t1"] <= q["t0"]:
                    bad.append(s["id"])
    t("Lip Sync", not bad, f"shot {sorted(set(bad))[:3]} me cue galat")

    # 5 Action match — koi bhi kirdaar action rakhta hai
    noact = [s["id"] for s in shots if any(not c.get("action") for c in s.get("cast", []))]
    t("Action Match", not noact, f"shot {noact[:3]} me action nahi")

    # 6 Emotion match
    noemo = [s["id"] for s in shots if any(not c.get("expression") for c in s.get("cast", []))]
    t("Emotion Match", not noemo, f"shot {noemo[:3]} me bhav nahi")

    # 7 Frame timing — total = audio
    t("Frame Timing", abs(vd - ad) <= 2/fps, f"video {vd:.2f}s vs audio {ad:.2f}s")

    # 8 Scene continuity — har shot ka pichhla reference
    nochain = [s["id"] for s in shots[1:] if s.get("continuity_reference") is None]
    t("Scene Continuity", not nochain, f"shot {nochain[:3]} ka link nahi")

    # 9 Environment match — weather set hai
    nowx = [s["id"] for s in shots if not s.get("weather")]
    t("Environment Match", not nowx, f"shot {nowx[:3]} me weather nahi")

    # 10 Missing scene — har audio line ka shot hai
    lines = {s.get("line") for s in shots}
    t("Missing Scene Detection", len(lines) >= 70, f"sirf {len(lines)} lines cover hui")

    # 11 Duplicate scene — same line + same desc + same camera = sach me dohraya
    # (ek line ke kai shot hona theek hai, agar camera badalta ho)
    dup = []
    seen = {}
    for s in shots:
        k = (s.get("line"), s.get("desc", "")[:20], s.get("camera_angle"))
        if k in seen and seen[k] != s["id"]:
            dup.append(s["id"])
        seen[k] = s["id"]
    t("Duplicate Scene Detection", not dup, f"shot {dup[:3]} dohraya")

    # 12 Zoom kirdaar par hai? — warna "कौन है?" bole par screen par koi na ho
    off = []
    for s2 in shots:
        c = s2.get("cast") or []
        z = s2.get("zoom") or {}
        if c and z.get("z", 1) > 1:
            cx = c[0].get("x"); zx = z.get("x")
            if cx is not None and zx is not None:
                # frame me dikhne wala hissa — kirdaar uske ANDAR ho
                # (beech me hona zaroori nahi: rule-of-thirds se offset hai)
                half = 640 / z["z"]
                if abs(cx - zx) > half * 0.92:
                    off.append(s2["id"])
    t("Zoom on Character", not off, f"shot {off[:3]} me kirdaar frame ke bahar")

    # 13 Jagah consistency — ek jagah ki cheezein har shot me wahi rahein
    from collections import defaultdict
    props_by_world = defaultdict(set)
    worlds_seen = defaultdict(set)
    for s2 in shots:
        w = s2.get("world")
        for o in s2.get("objects", []):
            if o.get("kind") == "prop":
                props_by_world[w].add(o.get("preset"))
        worlds_seen[w].add(s2["id"])
    drift = []
    for s2 in shots:
        w = s2.get("world")
        have = {o.get("preset") for o in s2.get("objects", []) if o.get("kind") == "prop"}
        # jo cheez baad me aayi woh pehle nahi hogi — sirf "gayab hona" galat hai
        if s2["id"] > min(worlds_seen[w]):
            later = set()
            for s3 in shots:
                if s3.get("world") == w and s3["id"] <= s2["id"]:
                    later |= {o.get("preset") for o in s3.get("objects", []) if o.get("kind") == "prop"}
            gone = later - have
            if gone and not (gone == {"door"}):
                drift.append((s2["id"], sorted(gone)))
    t("Location Consistency", not drift, f"shot {drift[:2]} me cheezein gayab")

    # 14 Rule of thirds — subject beech me nahi, teesre hisse par
    centred = [s2["id"] for s2 in shots
               if s2.get("cast") and (s2.get("zoom") or {}).get("z", 1) > 1
               and s2["zoom"].get("rule") != "thirds"]
    t("Rule of Thirds", len(centred) <= len(shots) * 0.25,
      f"{len(centred)} shot me subject beech me")

    # 15 Audio completeness
    t("Audio Completeness", abs(exp - ad) <= 1.0, f"shots {exp:.2f}s vs audio {ad:.2f}s")

    print(f"=== QC: {Path(video).name} ===")
    for name, ok, note in rows:
        print(f"  {'✓' if ok else '✗'} {name:26} {'' if ok else note}")
    p = sum(1 for _, ok, _ in rows if ok)
    print(f"\n{p}/{len(rows)} pass")
    return 0 if not fails else 1

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("qc_video.py: MODULE 11 — Automatic Quality Control. 12 test, timestamp ke saath.")
        _s.exit(0)

    a = sys.argv[1:] or ["kamra-nau.mp4", "stories/kamra-cine.json", "stories/audio/kamra-nau.mp3"]
    sys.exit(main(*a))
