#!/usr/bin/env python3
"""NIYAM 2 — script ko timeline table me badlo.

| Start sec | End sec | Start frame | End frame | Kaun | Kya | Awaaz | Camera |
"""
import json, sys
from pathlib import Path

FPS = 24

# line me se: kaun, kya kar raha, camera
def camera_for(text, who):
    t = text
    if any(w in t for w in ["ऑटो", "गाड़ी", "स्टीयरिंग", "मीटर"]):
        return "wide — auto, driver"
    if any(w in t for w in ["तस्वीर", "दीवार", "डायरी"]):
        return "close-up — deewar/tasveer"
    if any(w in t for w in ["कुआँ", "कुएँ"]):
        return "medium — kuan"
    if any(w in t for w in ["आँख", "चेहरा", "मुँह"]):
        return "close-up — chehra"
    if any(w in t for w in ["दरवाज़ा", "खिड़की"]):
        return "medium — darwaza/khidki"
    if who in ("ramesh", "aurat", "aadmi", "beti", "chacha"):
        return f"close-up — {who}"
    return "wide — mahol"

def action_for(text):
    t = text
    if "बोल" in t or "कहा" in t or "पूछा" in t: return "bolta hai"
    if "देख" in t: return "dekhta hai"
    if "चल" in t or "भाग" in t: return "chalta hai"
    if "बैठ" in t: return "baithta hai"
    if "उठ" in t: return "uthta hai"
    if "खोल" in t: return "kholta hai"
    if "बंद" in t: return "band karta hai"
    return "—"

def main(timeline_json, out_md, out_csv):
    d = json.loads(Path(timeline_json).read_text(encoding="utf-8"))
    rows = []
    for t in d["timeline"]:
        s, e = t["start"], t["end"]
        rows.append({
            "start": s, "end": e,
            "f0": int(round(s * FPS)), "f1": int(round(e * FPS)),
            "who": t["who"], "text": t["text"],
            "voice": t["who"],
            "camera": camera_for(t["text"], t["who"]),
            "action": action_for(t["text"]),
            "dur": round(e - s, 2),
        })

    md = ["# आखिरी सवारी — Timeline Table", "",
          f"**Audio:** {d['duration']}s · **FPS:** {FPS} · **Lines:** {len(rows)}",
          f"**Formula:** frame = second × {FPS}", "",
          "| # | Start | End | F0 | F1 | Kaun | Kya bol/kar raha | Awaaz | Camera |",
          "|---|-------|-----|----|----|------|------------------|-------|--------|"]
    for i, r in enumerate(rows, 1):
        txt = r["text"].replace("|", "/")[:58]
        md.append(f"| {i} | {r['start']:.1f} | {r['end']:.1f} | {r['f0']} | {r['f1']} | "
                  f"{r['who']} | {txt} | {r['voice']} | {r['camera']} |")
    Path(out_md).write_text("\n".join(md), encoding="utf-8")

    csv = ["start_sec,end_sec,start_frame,end_frame,who,text,voice,camera,action,dur"]
    for r in rows:
        csv.append(f"{r['start']},{r['end']},{r['f0']},{r['f1']},{r['who']},"
                   f"\"{r['text'].replace(chr(34), '')}\",{r['voice']},\"{r['camera']}\",{r['action']},{r['dur']}")
    Path(out_csv).write_text("\n".join(csv), encoding="utf-8")

    # jaanch
    gaps = []
    for a, b in zip(rows, rows[1:]):
        g = b["start"] - a["end"]
        if g > 0.05:
            gaps.append((a["end"], b["start"], round(g, 2)))
    print(f"rows: {len(rows)} | md: {out_md} | csv: {out_csv}")
    print(f"lines ke beech gaps: {len(gaps)}")
    if gaps[:3]:
        for g in gaps[:3]: print(f"  gap {g[2]}s @ {g[0]:.1f}s")
    return rows

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("make_timeline_table.py: NIYAM 2 — script ko timeline table me badlo.")
        _s.exit(0)

    a = sys.argv[1:] or ["/tmp/aakhiri-sawaari.json", "docs/timeline-table.md", "docs/timeline-table.csv"]
    main(a[0], a[1], a[2])
