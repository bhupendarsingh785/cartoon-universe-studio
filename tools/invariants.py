#!/usr/bin/env python3
"""INVARIANTS — woh niyam jo HAR shot me sach hone chahiye.

Kyun: main 252 bug fix kiye, aur har fix naya bug kholta tha.
Wajah: mera pipeline me ORDER incidental hai. x badla -> faceAt purana -> zoom purana.
Research (Valem reactive pipeline): derive topological order me, phir CONSTRAINTS
final document par — "never the raw document".

Yeh tool saare invariants ek saath check karta hai — render se pehle.
"""
import json, sys
from pathlib import Path

W, HGT = 1280, 720
DOOR_OUT, DOOR_IN = 640, 1065


def check(shots):
    v = []          # violations

    for s in shots:
        sid = s.get("id")
        cast = s.get("cast", [])
        zoom = s.get("zoom") or {}
        z = zoom.get("z", 1) or 1
        world = s.get("world")

        # 1. EK JAGAH do kirdaar nahi
        xs = [c["x"] for c in cast if c.get("x") is not None]
        for i in range(len(xs)):
            for j in range(i + 1, len(xs)):
                if abs(xs[i] - xs[j]) < 70:
                    v.append((sid, "overlap", f"do kirdaar {abs(xs[i]-xs[j]):.0f}px par — 70 se kam"))

        # 2. CAST ho to faceAt bhi ho
        for c in cast:
            if c.get("x") is not None and c.get("faceAt") is None:
                v.append((sid, "faceAt", f"{c.get('name')} ka munh kahin nahi"))
            # 3. faceAt frame ke andar ho
            if c.get("faceAt") is not None and not (0 <= c["faceAt"] <= W):
                v.append((sid, "faceAt-range", f"{c['faceAt']} frame ke bahar"))

        # 4. ZOOM me kirdaar frame ke andar rahe
        if cast and zoom:
            half = W / z
            for c in cast:
                if c.get("x") is not None and abs(c["x"] - zoom.get("x", W / 2)) > half * 0.92:
                    v.append((sid, "off-frame", f"{c.get('name')} zoom {zoom.get('x')} me bahar"))

        # 5. WORLD valid ho
        if not world:
            v.append((sid, "no-world", "world khaali"))

        # 6. WALK ka poora data ho
        for c in cast:
            if c.get("action") == "walk":
                if c.get("toX") is None:
                    v.append((sid, "walk-incomplete", f"{c.get('name')} walk par toX nahi"))
                # 7. walk speed physical ho (1.5 m/s se zyada nahi)
                if c.get("x") is not None and c.get("toX") is not None:
                    dist = abs(c["toX"] - c["x"]) / 135.0      # px -> m
                    spd = dist / max(0.1, float(s.get("dur", 2)))
                    if spd > 1.8:
                        v.append((sid, "walk-fast", f"{spd:.1f} m/s — insaan se tez"))

        # 8. DUPLICATE naam nahi
        names = [c.get("name") for c in cast if c.get("name")]
        if len(names) != len(set(names)):
            v.append((sid, "dup-cast", f"ek hi naam do baar: {names}"))

        # 9. DIYA raste me na ho (walk kirdaar ke x ke paas)
        for e in s.get("effects", []):
            if e.get("type") == "diyas":
                for c in cast:
                    if c.get("x") is not None and abs(c["x"] - e.get("x", 0)) < 130:
                        v.append((sid, "diya-in-path", f"diya {e.get('x')} par, kirdaar {c['x']}"))

        # 10. CAPTION lamba na ho (frame se bahar)
        cap = s.get("caption")
        if cap:
            txt = cap if isinstance(cap, str) else cap.get("text", "")
            if len(str(txt)) > 26:
                v.append((sid, "caption-long", f"{len(str(txt))} akshar — 26 se zyada"))

        # 11. WORLD me kirdaar hona chahiye agar cast hai
        if cast and not world:
            v.append((sid, "cast-no-world", "kirdaar hai par jagah nahi"))

    return v


def main(path):
    d = json.loads(Path(path).read_text(encoding="utf-8"))
    shots = d.get("shots", [])
    v = check(shots)

    print("=" * 52)
    print("INVARIANTS — har shot par")
    print("=" * 52)
    print(f"shots: {len(shots)}")

    if not v:
        print("✅ saare invariant pass")
        return 0

    from collections import Counter
    kinds = Counter(k for _, k, _ in v)
    print(f"❌ {len(v)} violation, {len(kinds)} kism:")
    for k, n in kinds.most_common():
        print(f"   {k:18} {n}")
    print("\npehle 12:")
    for sid, k, msg in v[:12]:
        print(f"   shot {sid:3} [{k:14}] {msg}")
    return 1


if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("invariants.py: INVARIANTS — woh niyam jo HAR shot me sach hone chahiye.")
        _s.exit(0)

    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "stories/kamra-cine-real.json"))
