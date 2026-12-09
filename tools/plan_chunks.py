#!/usr/bin/env python3
"""Shot list ko N hisson me baanto — parallel render ke liye."""
import json, os, sys
from pathlib import Path

src = Path(sys.argv[1])
n = int(sys.argv[2]) if len(sys.argv) > 2 else 4
out_dir = Path(os.environ.get("CHUNK_DIR", "/tmp/chunks")); out_dir.mkdir(parents=True, exist_ok=True)

d = json.loads(src.read_text(encoding="utf-8"))
shots = d["shots"]
# barabar baanto, par shot ko todna nahi
size = max(1, (len(shots) + n - 1) // n)
for i in range(n):
    part = shots[i * size:(i + 1) * size]
    if not part:
        part = []
    p = out_dir / f"chunk{i}.json"
    p.write_text(json.dumps({"total": sum(s["dur"] for s in part), "shots": part},
                            ensure_ascii=False), encoding="utf-8")
    print(f"chunk{i}: {len(part)} shots, {sum(s['dur'] for s in part)}s -> {p}")
