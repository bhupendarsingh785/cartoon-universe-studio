#!/usr/bin/env python3
"""BRAIN — system ko pata ho ki kya hai, kitna hai, aur KAB kaunsa use karna hai.

Arjun: "kitna data hai, kab kaun sa data kab kaise use karna hai, yeh batana nahi padna chahiye."

Yeh tool poore repo ko scan karta hai aur ek index banata hai: BRAIN.json
Phir `brain.py use <context>` poochhne par batata hai ki kya lena hai.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "BRAIN.json"


def scan_sounds():
    """Asli recordings + generated SFX — dono."""
    out = []
    man = ROOT / "assets/sounds/manifest.json"
    if man.exists():
        for k, v in json.loads(man.read_text(encoding="utf-8")).items():
            f = ROOT / "assets/sounds" / v["file"]
            if f.exists():
                out.append({"id": k, "file": str(f.relative_to(ROOT)), "kind": "real",
                            "bytes": v.get("bytes"), "license": v.get("license", ""),
                            "title": v.get("title", ""), "dur": v.get("analysis", {}).get("dur")})
    sfx = ROOT / "tools-astra/astra-awaaz/astra/sfx.py"
    if sfx.exists():
        for m in re.finditer(r"^def gen_([a-z_0-9]+)\(", sfx.read_text(), re.M):
            out.append({"id": m.group(1), "kind": "generated", "file": "astra/sfx.py"})
    return out


def scan_worlds():
    p = ROOT / "plus2/core/worlds2.js"
    if not p.exists():
        return []
    s = p.read_text()
    m = re.search(r"export const WORLDS2 = \{(.*?)\n\};", s, re.S)
    if not m:
        return []
    return [{"id": k, "label": v} for k, v in re.findall(r'(\w+):\s*\{\s*label:\s*"([^"]*)"', m.group(1))]


def scan_buildings():
    p = ROOT / "plus2/core/buildings2.js"
    if not p.exists():
        return []
    m = re.search(r"export const BUILD2 = \{(.*?)\n\};", p.read_text(), re.S)
    return [k for k in re.findall(r"(\w+):\s*\{", m.group(1))] if m else []


def scan_effects():
    p = ROOT / "plus/core/effects.js"
    if not p.exists():
        return []
    return sorted(set(re.findall(r'case "([a-z_]+)"', p.read_text())))


def scan_actions():
    p = ROOT / "plus/core/actions.js"
    if not p.exists():
        return []
    m = re.search(r"export const ACTIONS = \[(.*?)\];", p.read_text(), re.S)
    return sorted(set(re.findall(r'"([a-z_]+)"', m.group(1)))) if m else []


def scan_tools():
    return sorted(p.stem for p in (ROOT / "tools").glob("*.py") if p.stem != "__init__")


def scan_stories():
    return [{"file": str(p.relative_to(ROOT)), "lines": None}
            for p in (ROOT / "stories").glob("*.json") if "cine" in p.name or "shots" in p.name]


# KAB KAUNSA — yahi asli intelligence hai
USE_WHEN = {
    "rain":     ["baarish", "बारिश", "बरसात", "बौछार"],
    "thunder":  ["बिजली", "गरज", "तूफान", "बादल"],
    "wind":     ["हवा", "हवाएँ", "झोंका", "सनसन"],
    "fire":     ["आग", "जल", "दीया", "मशाल", "अलाव"],
    "crickets": ["रात", "झींगुर", "सन्नाटा", "टिड्डे"],
    "birds":    ["सुबह", "चिड़िया", "पक्षी", "दिन"],
    "river":    ["नदी", "पानी", "बहता", "घाट", "झरना"],
    "village":  ["गाँव", "बस्ती", "गली", "मोहल्ला"],
    "bell":     ["मंदिर", "घंटी", "आरती", "प्रार्थना"],
    "footsteps":["चला", "कदम", "दौड़", "गया", "आया"],
}


def main():
    brain = {
        "version": 1,
        "sounds": scan_sounds(),
        "worlds": scan_worlds(),
        "buildings": scan_buildings(),
        "effects": scan_effects(),
        "actions": scan_actions(),
        "tools": scan_tools(),
        "stories": scan_stories(),
        "use_when": USE_WHEN,
    }
    counts = {k: len(v) for k, v in brain.items() if isinstance(v, list)}
    brain["counts"] = counts
    OUT.write_text(json.dumps(brain, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"BRAIN.json — {OUT.stat().st_size // 1024} KB")
    for k, v in counts.items():
        print(f"  {k:12} {v}")
    # kya use nahi ho raha
    used = set()
    fx = ROOT / "tools/audio_fx.py"
    if fx.exists():
        src = fx.read_text()
        for s in brain["sounds"]:
            if s["id"] in src:
                used.add(s["id"])
    unused = [s["id"] for s in brain["sounds"] if s["kind"] == "real" and s["id"] not in used]
    print(f"\nSOUND jo use NAHI ho rahe: {len(unused)} -> {', '.join(unused)}")
    return 0


def use(context):
    """Context se batao kya lena hai."""
    b = json.loads(OUT.read_text(encoding="utf-8"))
    ctx = context.lower()
    picks = []
    for sid, keys in b["use_when"].items():
        if any(k in context for k in keys):
            picks.append(sid)
    print(f"context: {context}")
    print(f"sounds : {', '.join(picks) if picks else '(koi nahi — chup)'}")
    return 0


if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("brain.py: BRAIN — system ko pata ho ki kya hai, kitna hai, aur KAB kaunsa use ka")
        _s.exit(0)

    if len(sys.argv) > 2 and sys.argv[1] == "use":
        sys.exit(use(" ".join(sys.argv[2:])))
    sys.exit(main())
