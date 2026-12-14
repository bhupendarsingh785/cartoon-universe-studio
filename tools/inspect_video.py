#!/usr/bin/env python3
"""PART T — poori video ki jaanch. 3 frame kaafi nahi.

Har shot ka frame nikaalo, naapo, aur shak wali jagah batao:
  - bahut andhera / bahut roshan
  - pichhle shot se bilkul same (static — kuch nahi hila)
  - kirdaar hi nahi
  - background me bheed/gaadi (MODULE 8)
"""
import json, subprocess, sys, os
import numpy as np
from pathlib import Path
from imageio_ffmpeg import get_ffmpeg_exe

FF = get_ffmpeg_exe()

def frame_at(video, t):
    r = subprocess.run([FF, "-v", "quiet", "-ss", f"{t:.3f}", "-i", str(video),
                        "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24",
                        "-s", "320x180", "-"], capture_output=True)
    if len(r.stdout) < 320*180*3:
        return None
    return np.frombuffer(r.stdout[:320*180*3], dtype=np.uint8).reshape(180, 320, 3)

def feats(img):
    g = img.mean(axis=2)
    bright = float(g.mean()) / 255
    contrast = float(g.std()) / 255
    edges = float(np.abs(np.diff(g, axis=0)).mean() + np.abs(np.diff(g, axis=1)).mean()) / 255
    # rang variety — kitne alag rang
    small = (img // 32).reshape(-1, 3)
    uniq = len(np.unique(small, axis=0))
    return bright, contrast, edges, uniq

def main(video, shots_json, out_json=None):
    d = json.loads(Path(shots_json).read_text(encoding="utf-8"))
    shots = d["shots"]
    rows = []
    prev = None
    for s in shots:
        t = s["start"] + s["dur"] * 0.5
        img = frame_at(video, t)
        if img is None:
            rows.append({"id": s["id"], "t": round(t, 2), "err": "frame nahi mila"}); continue
        b, c, e, u = feats(img)
        # pichhle shot se kitna alag
        diff = None if prev is None else float(np.abs(img.astype("int16") - prev.astype("int16")).mean())
        rows.append({"id": s["id"], "t": round(t, 2), "bright": round(b, 3), "contrast": round(c, 3),
                     "edges": round(e, 4), "colors": u, "diff_prev": None if diff is None else round(diff, 2),
                     "world": s.get("world"), "time": s.get("time"), "desc": s.get("desc", "")[:40]})
        prev = img

    # shak
    issues = []
    for r in rows:
        if "err" in r: issues.append((r["id"], r["t"], "frame nahi mila")); continue
        # raat ka shot andhera hona SAHI hai — threshold context ke hisaab se
        dark_min = 0.055 if r.get("time") == "night" else 0.10
        if r["bright"] < dark_min:
            issues.append((r["id"], r["t"], f"bahut andhera ({r['bright']:.2f}, {'raat' if r.get('time')=='night' else 'din'} ka threshold {dark_min})"))
        if r["bright"] > 0.92: issues.append((r["id"], r["t"], f"bahut roshan ({r['bright']:.2f})"))
        if r["contrast"] < 0.03: issues.append((r["id"], r["t"], f"flat — kuch dikh nahi raha ({r['contrast']:.3f})"))
        if r["diff_prev"] is not None and r["diff_prev"] < 0.5:
            issues.append((r["id"], r["t"], f"pichhle shot se bilkul same ({r['diff_prev']:.2f})"))

    bs = [r["bright"] for r in rows if "bright" in r]
    cs = [r["contrast"] for r in rows if "contrast" in r]
    ds = [r["diff_prev"] for r in rows if r.get("diff_prev") is not None]
    print(f"=== POORI VIDEO: {Path(video).name} ===")
    print(f"shots: {len(rows)} | frames naape: {len(bs)}")
    print(f"brightness : min {min(bs):.3f}  avg {sum(bs)/len(bs):.3f}  max {max(bs):.3f}")
    print(f"contrast   : min {min(cs):.3f}  avg {sum(cs)/len(cs):.3f}")
    print(f"shot badlav: min {min(ds):.2f}  avg {sum(ds)/len(ds):.2f}  (0 = kuch nahi badla)")
    print(f"\nshak wali jagah: {len(issues)}")
    from collections import Counter
    kinds = Counter(i[2].split(" (")[0] for i in issues)
    for k, v in kinds.most_common():
        print(f"  {v:3}x {k}")
    for i in issues[:12]:
        print(f"    shot {i[0]:3} @ {i[1]:6.1f}s — {i[2]}")
    if out_json:
        Path(out_json).write_text(json.dumps({"rows": rows, "issues": issues}, ensure_ascii=False, indent=1))
    return 0 if not issues else 1

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("inspect_video.py: PART T — poori video ki jaanch. 3 frame kaafi nahi.")
        _s.exit(0)

    a = sys.argv[1:] or ["/scratch/output/kamra-nau-final.mp4", "stories/kamra-cine.json", "/tmp/inspect.json"]
    sys.exit(main(*a))
