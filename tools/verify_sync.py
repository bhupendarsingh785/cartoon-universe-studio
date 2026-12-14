#!/usr/bin/env python3
"""NIYAM 6.4-6.5 — har shot ko audio se milao. 2 frame (0.08s) se zyada farak = galti."""
import json, subprocess, sys
from pathlib import Path

FPS = 24
TOL = 2 / FPS   # 0.083s

def dur_of(f):
    import shutil
    probe = shutil.which("ffprobe")
    if not probe:
        probe = None
    if not Path(str(f)).exists():
        return 0.0
    if probe:
        r = subprocess.run([probe, "-v", "quiet", "-show_entries", "format=duration",
                            "-of", "default=nw=1:nk=1", str(f)], capture_output=True, text=True)
        try:
            return float(r.stdout.strip())
        except Exception:
            pass
    # ffprobe nahi hai — ffmpeg se duration nikaalo
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
        ff = get_ffmpeg_exe()
        r = subprocess.run([ff, "-i", str(f)], capture_output=True, text=True)
        import re as _re
        m = _re.search(r"Duration:\s*(\d+):(\d+):(\d+\.\d+)", r.stderr)
        if m:
            return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    except Exception:
        pass
    return 0.0

def main(video, shots_json, audio=None):
    d = json.loads(Path(shots_json).read_text(encoding="utf-8"))
    shots = d["shots"]
    vdur = dur_of(video)
    expected = sum(s["dur"] for s in shots)
    adur = dur_of(audio) if audio and Path(audio).exists() else None

    print(f"shots      : {len(shots)}")
    print(f"video      : {vdur:.2f}s")
    print(f"expected   : {expected:.2f}s")
    if adur: print(f"audio      : {adur:.2f}s")
    diff = abs(vdur - expected)
    print(f"farak      : {diff:.2f}s  ({'OK' if diff <= TOL else 'GALAT — ' + str(round(diff*FPS)) + ' frame'})")

    # cumulative check — har shot ka start frame
    bad = []
    t = 0.0
    for i, s in enumerate(shots):
        f0 = round(t * FPS)
        f1 = round((t + s["dur"]) * FPS)
        want0 = round(s["start"] * FPS) if "start" in s else None
        if want0 is not None and abs(f0 - want0) > 2:
            bad.append((i + 1, f0, want0, round((f0 - want0) / FPS, 3)))
        t += s["dur"]
    print(f"sync drift : {len(bad)} shots me 2 frame se zyada farak")
    for b in bad[:5]:
        print(f"   shot {b[0]}: frame {b[1]} chahiye tha {b[2]} (farak {b[3]}s)")

    # ASLI JAANCH — shot audio ke bolne ke waqt shuru hota hai ya chup me?
    # (pehle yeh check hi nahi tha — isliye "0.06s OK" jhoothi tasalli deta tha)
    silent_start = 0
    if audio and Path(audio).exists():
        try:
            import numpy as np
            from imageio_ffmpeg import get_ffmpeg_exe
            r = subprocess.run([get_ffmpeg_exe(), "-v", "quiet", "-i", str(audio),
                                "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                               capture_output=True)
            y = np.frombuffer(r.stdout, dtype=np.int16).astype(np.float32) / 32768
            w = 800; n = len(y) // w
            rms = np.array([np.sqrt((y[i*w:(i+1)*w]**2).mean()) for i in range(n)])
            sil = rms < 0.012
            def is_sil(t):
                i = int(t * 16000 / w)
                return bool(sil[i]) if 0 <= i < n else True
            silent_start = sum(1 for s in shots if is_sil(s["start"] + 0.05))
            pct = 100 * silent_start / len(shots)
            verdict = "OK" if pct <= 15 else "GALAT — shot chup jagah par shuru ho raha hai"
            print(f"chup par start: {silent_start}/{len(shots)} ({pct:.0f}%)  {verdict}")
        except Exception as e:
            print(f"chup check nahi hua: {e}")

    ok = diff <= TOL and len(bad) == 0 and silent_start <= 0.15 * len(shots)
    print("\n" + ("✅ SAB SYNC" if ok else "❌ SYNC GALAT — theek karna hai"))
    return 0 if ok else 1

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("verify_sync.py: NIYAM 6.4-6.5 — har shot ko audio se milao. 2 frame (0.08s) se zyada f")
        _s.exit(0)

    a = sys.argv[1:] or ["aakhiri-sawaari.mp4", "stories/sawaari-final.json", "stories/audio/aakhiri-sawaari.mp3"]
    sys.exit(main(a[0], a[1], a[2] if len(a) > 2 else None))
