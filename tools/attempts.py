#!/usr/bin/env python3
"""Loop guard — ek sub-task me kitni koshish hui, ginti rakho.

Niyam: 2 attempt per tool, 3 option per sub-task. Uske baad rukna.
Istemal:
  python tools/attempts.py start "<sub-task>"
  python tools/attempts.py try "<sub-task>" "<tool>"   -> exit 1 agar limit cross
  python tools/attempts.py done "<sub-task>"
  python tools/attempts.py show
"""
import json, sys
from pathlib import Path

F = Path("/tmp/orchestrator_attempts.json")
MAX_PER_TOOL = 2
MAX_OPTIONS = 3

def load():
    return json.loads(F.read_text()) if F.exists() else {}

def save(d):
    F.write_text(json.dumps(d, indent=1))

def main():
    a = sys.argv[1:]
    if not a:
        print(__doc__); return 0
    cmd = a[0]; d = load()
    if cmd == "start":
        d.setdefault(a[1], {"tools": {}, "count": 0})
        save(d); print(f"shuru: {a[1]}")
    elif cmd == "try":
        task, tool = a[1], a[2]
        t = d.setdefault(task, {"tools": {}, "count": 0})
        n = t["tools"].get(tool, 0) + 1
        t["tools"][tool] = n
        if tool not in t["tools"] or n == 1:
            t["count"] = len(t["tools"])
        save(d)
        if n > MAX_PER_TOOL:
            print(f"❌ RUKO: '{tool}' {n} baar — limit {MAX_PER_TOOL}. Doosra raasta chuno.")
            return 1
        if t["count"] > MAX_OPTIONS:
            print(f"❌ RUKO: {t['count']} option ho gaye — limit {MAX_OPTIONS}. Arjun ko batao.")
            return 1
        print(f"ok: {tool} {n}/{MAX_PER_TOOL}")
    elif cmd == "done":
        d.pop(a[1], None); save(d); print(f"poora: {a[1]}")
    elif cmd == "show":
        if not d: print("koi khula kaam nahi")
        for k, v in d.items():
            print(f"{k}: " + ", ".join(f"{t}×{n}" for t, n in v["tools"].items()))
    return 0

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("attempts.py: Loop guard — ek sub-task me kitni koshish hui, ginti rakho.")
        _s.exit(0)

    sys.exit(main())
