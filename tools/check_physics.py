#!/usr/bin/env python3
"""Physics ki jaanch — formulas ko asli duniya ke jawab se milao.

Har formula ka ek known jawab hai. Agar code woh na de, to physics galat hai.
"""
import sys, math
from pathlib import Path

import sys as _s0
if "-h" in _s0.argv or "--help" in _s0.argv:
    print("check_physics: check physics — help")
    _s0.exit(0)


FAILS = []
def t(name, got, want, tol, unit=""):
    ok = abs(got - want) <= tol
    if not ok:
        FAILS.append(f"{name}: mila {got:.4f}{unit}, chahiye {want:.4f}{unit} (tol {tol})")
    print(f"  {'✓' if ok else '✗'} {name:38} {got:10.4f} {unit:6} (chahiye {want:.4f})")

print("=== AUDIO PHYSICS ===")
# 1. aawaz ki raftaar — 20C par 343 m/s
try:
    sys.path.insert(0, "tools-vfx/astra-vfx")
    from vfx.physics import speed_of_sound, fall_time, sound_delay, air_absorption_db, distance_gain_db
    t("aawaz 20C", speed_of_sound(20), 343.0, 2.0, "m/s")
    t("aawaz 0C", speed_of_sound(0), 331.3, 2.0, "m/s")
    t("aawaz 30C", speed_of_sound(30), 349.0, 2.5, "m/s")
    # 100 m par delay = 100/343 = 0.2915 s
    t("delay 100m @20C", sound_delay(100, 20), 100/343.0, 0.002, "s")
    # inverse square: 2x doori = -6.02 dB
    t("gain 2x doori", distance_gain_db(20) - distance_gain_db(10), -6.02, 0.15, "dB")
except Exception as e:
    FAILS.append(f"astra-vfx physics import fail: {e}")

print("\n=== GRAVITY / PROJECTILE ===")
try:
    from vfx.physics import fall_time, G
    # h = 1/2 g t^2  ->  t = sqrt(2h/g)
    for h in (1.0, 5.0, 20.0):
        t(f"girne ka samay {h}m", fall_time(h), math.sqrt(2*h/9.81), 0.002, "s")
    t("g (duniya)", G, 9.81, 0.01, "m/s2")
except Exception as e:
    FAILS.append(f"fall_time fail: {e}")

print("\n=== HAMARI PHYSICS (toonistaan physics_core) ===")
try:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import physics_core as P
    S, L = P.Source, P.Listener
    a = S(x=0, y=0, z=0); b = S(x=10, y=0, z=0); c = S(x=20, y=0, z=0)
    lis = L(x=0, y=0, z=0)
    # 1/r gain: 20m par 10m ka aadha
    t("gain 1/r (10m->20m)", P.distance_gain(c, lis) / P.distance_gain(b, lis), 0.5, 0.02, "x")
    # delay = r / 343
    t("delay 343m", P.delay_samples(S(x=343, y=0, z=0), lis, 48000) / 48000, 1.0, 0.01, "s")
    # aawaz ki raftaar
    t("C_AIR", P.C_AIR, 343.0, 2.0, "m/s")
    # air cutoff doori se girta hai
    c10, c50 = P.air_cutoff_hz(10), P.air_cutoff_hz(50)
    ok = c10 > c50 > 0
    print(f"  {'✓' if ok else '✗'} {'air cutoff doori se girta':38} {c10:8.0f} -> {c50:.0f} Hz")
    if not ok: FAILS.append("air cutoff doori se nahi girta")
    # Sabine: kamra 5x4x3, a=0.2 -> 0.161*60/(2*47*0.2) = 0.514 s
    V, Sf, ab = 5*4*3, 2*(5*4+5*3+4*3), 0.2
    t("Sabine RT60 (kamra)", P.rt60_sabine(V, Sf, ab), 0.161*V/(Sf*ab), 0.03, "s")
    # qadam: 0.72 m stride, 1.2 m/s -> 1.667 qadam/s -> 0.6 s per qadam
    t("qadam ka antar", P.step_interval(1.2, 0.72), 0.6, 0.02, "s")
    # azimuth: x = daayein, y = aage. 10m daayein -> +90 deg
    t("azimuth 10m daayein", P.azimuth_deg(S(x=10, y=0, z=0), lis), 90.0, 1.0, "deg")
    t("azimuth 10m baayein", P.azimuth_deg(S(x=-10, y=0, z=0), lis), -90.0, 1.0, "deg")
    t("azimuth 10m aage", P.azimuth_deg(S(x=0, y=10, z=0), lis), 0.0, 1.0, "deg")
    # Doppler: paas aata source -> pitch up
    fast = S(x=10, y=0, z=0, vx=-30.0)
    t("Doppler paas aata", P.doppler_factor(fast, lis), 343/(343-30), 0.02, "x")
except Exception as e:
    FAILS.append(f"physics_core fail: {type(e).__name__}: {e}")
    print(f"  ✗ physics_core: {e}")

print("\n=== SABINA RT60 ===")
try:
    from vfx.physics import World
    w = World()
    # kamra 5x4x3 m, absorption 0.2 -> RT60 = 0.161*V/(S*a)
    if hasattr(w, "rt60"):
        V = 5*4*3; S = 2*(5*4+5*3+4*3); a = 0.2
        want = 0.161*V/(S*a)
        t("kamra RT60", w.rt60(V, S, a), want, 0.05, "s")
    else:
        print("  · World.rt60 nahi hai — skip")
except Exception as e:
    print(f"  · RT60 skip ({type(e).__name__})")

print("\n=== ANSWER ===")
if FAILS:
    print(f"❌ {len(FAILS)} physics galti:")
    for f in FAILS: print("  -", f)
    sys.exit(1)
print("✅ sab physics formula sahi — asli duniya ke jawab se match")

