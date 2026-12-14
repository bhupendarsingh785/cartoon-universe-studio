#!/usr/bin/env python3
"""Video banao + mausam ki awaaz + narration — ek hi MP4 me."""

import sys as _sys, os as _os
_d = _os.path.dirname(_os.path.abspath(__file__))
while _d != _os.path.dirname(_d) and not _os.path.exists(_os.path.join(_d, "tools", "ffmpeg_bin.py")):
    _d = _os.path.dirname(_d)
_sys.path.insert(0, _d)
from tools.ffmpeg_bin import FFMPEG, FFPROBE  # ek jagah se ffmpeg
  # ek jagah se ffmpeg
import json, os, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import audio_fx as A

SHOTS = Path(os.environ.get("SHOTS_JSON", ""))
AUDIO = os.environ.get("NARRATION", "")
OUT = os.environ.get("FINAL", "final.mp4")
VIDEO = os.environ.get("VIDEO", "video.mp4")
DUR = float(os.environ.get("DUR", "0"))

def dur_of(f):
    r = subprocess.run([FFPROBE, "-v", "quiet", "-show_entries", "format=duration",
                        "-of", "default=nw=1:nk=1", str(f)], capture_output=True, text=True)
    try: return float(r.stdout.strip())
    except Exception: return 0.0

def main():
    total = DUR or dur_of(AUDIO)
    print(f"narration: {total:.1f}s")
    fx = A.build(str(SHOTS), total, "/tmp/fx.wav")
    print("fx:", fx)
    mixed = "/tmp/mixed.mp3"
    A.mix_with_narration(fx, AUDIO, mixed, fx_db=-17.0)
    print("mixed:", mixed)
    subprocess.run([FFMPEG, "-v", "error", "-y", "-i", VIDEO, "-i", mixed,
                    "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
                    "-c:a", "aac", "-b:a", "192k", "-shortest",
                    "-movflags", "+faststart", OUT], check=True)
    print("FINAL:", OUT, round(Path(OUT).stat().st_size / 1048576, 1), "MB")

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("make_video_with_audio.py: Video banao + mausam ki awaaz + narration — ek hi MP4 me.")
        _s.exit(0)

    main()
