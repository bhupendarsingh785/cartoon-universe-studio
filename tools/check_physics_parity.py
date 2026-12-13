#!/usr/bin/env python3
"""PHYSICS PARITY — Python aur JS dono ek hi number dein. Drift = fail."""
import json, subprocess, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import physics_core as P


class _S:
    def __init__(self, x, y, z=0.0): self.x, self.y, self.z = x, y, z


CASES = {
    "stepSpeedFromHeight": [[1.55], [1.65], [1.80]],
    "stepInterval":        [[1.2, 0.72], [2.0, 0.72], [0.9, 0.72]],
    "distanceGain":        [[1], [5], [20], [0.1]],
    "airCutoffHz":         [[1], [10], [50], [200]],
    "panGains":            [[-90], [0], [90], [30]],
    "rt60":                [[50, 40, 0.2], [120, 90, 0.15], [0.5, 0.5, 0.25]],
}
PYFN = {
    "stepSpeedFromHeight": P.step_speed_from_height,
    "stepInterval":        P.step_interval,
    "distanceGain":        lambda r, ref=1.0: P.distance_gain(_S(0, 0), _S(r, 0), ref),
    "airCutoffHz":         P.air_cutoff_hz,
    "panGains":            P.pan_gains,
    "rt60":                P.rt60_sabine,
}

js = """
import * as PH from '../plus2/core/physics.js';
const cases = %s;
const out = {};
for (const [fn, args] of Object.entries(cases)) {
  out[fn] = args.map(a => { const v = PH[fn](...a); return Array.isArray(v) ? v : [v]; });
}
console.log(JSON.stringify(out));
""" % json.dumps(CASES)

r = subprocess.run(["node", "-e", js], capture_output=True, text=True, cwd=str(Path(__file__).resolve().parent))
if r.returncode != 0:
    print("❌ node fail:", r.stderr[:200]); sys.exit(1)
jso = json.loads(r.stdout)

bad = 0
for fn, argsets in CASES.items():
    for i, a in enumerate(argsets):
        py = PYFN[fn](*a)
        py = list(py) if isinstance(py, (list, tuple)) else [py]
        js_ = jso[fn][i]
        for x, y in zip(py, js_):
            if abs(float(x) - float(y)) > 1e-6:
                print(f"❌ {fn}{tuple(a)}: python {x} vs js {y}")
                bad += 1
if bad:
    print(f"\n{bad} mismatch — physics drift ho gaya"); sys.exit(1)
print(f"✅ physics parity — {sum(len(v) for v in CASES.values())} case, python = js")
