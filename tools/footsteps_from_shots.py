#!/usr/bin/env python3
"""KADAM — physics se. Har walk shot me kadmon ki awaaz, rukne par band.

Arjun: "kadam… jab vah roke to honge lekin background me steps ki awaaz lagatar a rahi thi"
Yani: awaaz drishya ko follow kare. Chalne par kadam, rukne par chup.

Physics: interval = stride / speed (physics_core.step_interval)
         speed    = step_speed_from_height(height)
"""
import json, math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import physics_core as P


class _Pt:
    """physics_core ko {x,y,z} chahiye — chhota wrapper."""
    def __init__(self, x=0.0, y=0.0, z=0.0): self.x, self.y, self.z = x, y, z


def main(shots_json, out_json, fps=24):
    d = json.loads(Path(shots_json).read_text(encoding="utf-8"))
    events = []
    for s in d["shots"]:
        for c in s.get("cast", []):
            act = c.get("action") or ""
            if act not in ("walk", "run"):
                continue
            h = c.get("heightM", 1.65)
            speed = P.step_speed_from_height(h) * (2.6 if act == "run" else 1)
            stride = 1.2 if act == "run" else 0.72
            gap = P.step_interval(speed, stride)
            # shot ke andar kitne kadam
            t = s["start"]
            end = s["start"] + s["dur"]
            n = 0
            while t < end - 0.05:
                events.append({
                    "t": round(t, 3),
                    "shot": s["id"],
                    "surface": "simenti" if s.get("world") in ("room",) else "mitti",
                    "gain": round(min(1.0, P.distance_gain(_Pt(0, 0), _Pt(0, 3))), 3),
                    "band_hz": P.GROUND_BAND.get("simenti" if s.get("world") == "room" else "mitti", 600),
                    "foot": "left" if n % 2 == 0 else "right",
                })
                t += gap
                n += 1
    out = {"count": len(events), "events": events}
    Path(out_json).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    walks = sum(1 for s in d["shots"] if any((c.get("action") or "") in ("walk", "run") for c in s.get("cast", [])))
    print(f"walk shots: {walks} | kadam: {len(events)} -> {out_json}")
    if events:
        gaps = [round(events[i+1]["t"] - events[i]["t"], 2) for i in range(min(5, len(events)-1))]
        print(f"pehle kadmon ka gap: {gaps} (physics: stride/speed)")
    return 0


if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("footsteps_from_shots.py: KADAM — physics se. Har walk shot me kadmon ki awaaz, rukne par band.")
        _s.exit(0)

    a = sys.argv[1:] or ["stories/kamra-cine-real.json", "stories/kamra-steps.json"]
    sys.exit(main(*a))
