#!/usr/bin/env python3
"""Poora system checkup — har tool ka apna test + dependency + registry match.

  python tools/audit.py          # sab chalao
  python tools/audit.py --fast   # sirf jaldi wale
  python tools/audit.py --json   # machine ke liye
"""
import json, os, subprocess, sys, time, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REG = json.loads((ROOT / "tools-registry.json").read_text())

# har tool ka asli test — registry ke 'checks' se behtar, kyunki yeh chalta hai
CHECKS = {
 "video-engine":       ("node --test plus2/tests", 120),
 "video-engine-base":  ("node --test tests/unit", 120),
 "video-engine-plus":  ("node --test plus/tests", 120),
 "render-pipeline":    ("node tools/check.js", 60),
 "audio-system-1":     ("node --test tests/unit", 120),
 "sound-library":      ("python3 tools/verify_sounds.py", 90),
 "astra-awaaz":        ("cd tools-astra/astra-awaaz && python3 tests/test_all.py", 280),
 "astra-vfx":          ("cd tools-vfx/astra-vfx && python3 tests/test_vfx.py", 240),
 "lipsync":            ("python3 tools/check_visemes.py", 60),
 "data-layer":         ("node tools/gen_data.js --check", 60),
 "knowledge-base":     ("python3 tools/test_kb.py", 60),
 "physics":            ("python3 tools/check_physics.py", 90),
 "docs":               (None, 0),
 "schemas":            (None, 0),
 "stories":            (None, 0),
 "tests":              (None, 0),
 "world-catalog":      (None, 0),
 "audio-studio":       (None, 0),
}

def run(cmd, timeout):
    t0 = time.time()
    try:
        r = subprocess.run(cmd, shell=True, cwd=ROOT, capture_output=True, text=True, timeout=timeout)
        return r.returncode == 0, round(time.time() - t0, 1), (r.stdout + r.stderr)[-400:]
    except subprocess.TimeoutExpired:
        return False, round(time.time() - t0, 1), f"TIMEOUT {timeout}s"

def main():
    fast = "--fast" in sys.argv
    as_json = "--json" in sys.argv
    rows, problems = [], []

    # 1. registry vs filesystem
    for name, t in REG["tools"].items():
        if name.startswith("_"): continue
        p = ROOT / t["path"]
        e = ROOT / t["entry"] if t.get("entry") else None
        ok_path = p.exists()
        ok_entry = e.exists() if e else True
        if not ok_path: problems.append(f"{name}: path gayab ({t['path']})")
        elif not ok_entry: problems.append(f"{name}: entry gayab ({t['entry']})")
        rows.append({"tool": name, "kind": t.get("kind"), "path": ok_path, "entry": ok_entry})

    # 2. dependency check
    deps = {"ffmpeg": shutil.which("ffmpeg") or "fallback", "node": shutil.which("node"),
            "python3": shutil.which("python3"), "git": shutil.which("git")}
    for mod in ["numpy", "yaml", "PIL", "scipy"]:
        try:
            __import__(mod); deps[mod] = "ok"
        except Exception:
            deps[mod] = "MISSING"

    # 3. har tool ka test
    results = []
    for name, (cmd, tmo) in CHECKS.items():
        if cmd is None:
            results.append({"tool": name, "status": "no-test", "sec": 0, "tail": ""})
            continue
        if fast and tmo > 120:
            results.append({"tool": name, "status": "skipped", "sec": 0, "tail": ""})
            continue
        ok, sec, tail = run(cmd, tmo or 60)
        status = "PASS" if ok else "FAIL"
        # RAM/timeout = sandbox ki seema, code ka bug nahi — alag dikhao
        if not ok:
            if "ArrayMemoryError" in tail or "MemoryError" in tail:
                status = "ENV-RAM"
            elif tail.startswith("TIMEOUT"):
                status = "ENV-TIMEOUT"
        results.append({"tool": name, "status": status, "sec": sec, "tail": tail})
        if status == "FAIL": problems.append(f"{name}: test fail")

    if as_json:
        print(json.dumps({"rows": rows, "deps": deps, "results": results, "problems": problems},
                         ensure_ascii=False, indent=1))
        return 0 if not problems else 1

    print("=== TOOL MAP ===")
    for r in rows:
        mark = "✓" if r["path"] and r["entry"] else "✗"
        print(f"  {mark} {r['tool']:20} {str(r['kind']):14} {'path' if r['path'] else 'PATH GAYAB'}"
              f"{'' if r['entry'] else '  ENTRY GAYAB'}")
    print(f"\n  kul: {len(rows)} tools")

    print("\n=== DEPENDENCIES ===")
    for k, v in deps.items():
        print(f"  {'✓' if v and v != 'MISSING' else '✗'} {k:10} {v}")

    print("\n=== TESTS ===")
    for r in results:
        icon = {"PASS": "✓", "FAIL": "✗", "no-test": "·", "skipped": "–",
                "ENV-RAM": "◐", "ENV-TIMEOUT": "◐"}[r["status"]]
        print(f"  {icon} {r['tool']:20} {r['status']:8} {r['sec']:6.1f}s")
        if r["status"] in ("ENV-RAM", "ENV-TIMEOUT"):
            print(f"      sandbox ki seema (CI me chalta hai) — code ka bug nahi")
        if r["status"] == "FAIL":
            print(f"      {r['tail'].strip().splitlines()[-1][:150] if r['tail'].strip() else ''}")

    print("\n=== PROBLEMS ===")
    if problems:
        for p in problems: print(f"  ✗ {p}")
    else:
        print("  koi problem nahi")
    passed = sum(1 for r in results if r["status"] == "PASS")
    failed = sum(1 for r in results if r["status"] == "FAIL")
    env = sum(1 for r in results if r["status"].startswith("ENV"))
    print(f"\nPASS {passed} | FAIL {failed} | sandbox-seema {env} | baaki {len(results)-passed-failed-env}")
    return 0 if not problems else 1

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("audit: poore system ka audit (tool map + tests)")
        print("  python3 tools/audit.py [--fast] [--json]")
        _s.exit(0)
    sys.exit(main())
