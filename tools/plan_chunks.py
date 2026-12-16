#!/usr/bin/env python3
"""Shot list ko N hisson me baanto — parallel render ke liye."""
import json, os, sys
from pathlib import Path

import sys as _s0
if "-h" in _s0.argv or "--help" in _s0.argv:
    print("plan_chunks: plan chunks — help")
    _s0.exit(0)


src = Path(sys.argv[1])
n = int(sys.argv[2]) if len(sys.argv) > 2 else 4
out_dir = Path(os.environ.get("CHUNK_DIR", "/tmp/chunks")); out_dir.mkdir(parents=True, exist_ok=True)

d = json.loads(src.read_text(encoding="utf-8"))
shots = d["shots"]
# barabar baanto, par shot ko todna nahi
# CONTIGUOUS slices — order kabhi na toote (round-robin se scenes ulte-pulte ho gaye the)
total = len(shots)
size = total // n
extra = total % n
buckets, pos = [], 0
for i in range(n):
    take = size + (1 if i < extra else 0)
    buckets.append(shots[pos:pos + take])
    pos += take
for i in range(n):
    part = buckets[i]
    if not part:
        print(f"chunk{i}: khaali — skip")
        (out_dir / f"chunk{i}.json").write_text('{"total":0,"shots":[]}', encoding="utf-8")
        continue
    p = out_dir / f"chunk{i}.json"
    p.write_text(json.dumps({"total": sum(s["dur"] for s in part), "shots": part},
                            ensure_ascii=False), encoding="utf-8")
    print(f"chunk{i}: {len(part)} shots, {sum(s['dur'] for s in part)}s -> {p}")

