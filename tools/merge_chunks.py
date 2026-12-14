#!/usr/bin/env python3
"""Chunk videos jodo, awaaz lagao — ek final MP4."""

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
NARR = os.environ.get("NARRATION", "")
OUT = os.environ.get("FINAL", "final.mp4")
def _num(p):
    """chunk2 < chunk10 — alphabetical nahi, numeric order"""
    import re as _re
    m = _re.search(r"chunk(\d+)", p.name)
    return int(m.group(1)) if m else 0


CHUNKS = sorted(Path(os.environ.get("CHUNK_DIR", "/tmp/chunks")).glob("video_chunk*.mp4"), key=_num)

def dur_of(f):
    """ffprobe se; na chale to ffmpeg -i ki stderr se (phone/CI par ffprobe nahi hota)."""
    try:
        r = subprocess.run([FFPROBE, "-v", "quiet", "-show_entries", "format=duration",
                            "-of", "default=nw=1:nk=1", str(f)], capture_output=True, text=True)
        return float(r.stdout.strip())
    except (FileNotFoundError, ValueError, subprocess.SubprocessError):
        pass
    r = subprocess.run([FFMPEG, "-i", str(f)], capture_output=True, text=True)
    import re as _re
    m = _re.search(r"Duration:\s*(\d+):(\d+):(\d+\.\d+)", r.stderr)
    return (int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))) if m else 0.0

def main():
    # khaali/missing chunk chhod do (0 shot wale)
    valid = [c for c in CHUNKS if c.stat().st_size > 5000]
    if not valid:
        print("koi chunk nahi mila"); sys.exit(1)
    print("chunks:", [c.name for c in valid])
    lst = Path("/tmp/list.txt")
    lst.write_text("\n".join(f"file '{c.resolve()}'" for c in valid))
    silent = "/tmp/video_all.mp4"
    # -c copy se chunk boundaries par frame gir jaate hain (30 chunk = ~4.7s loss)
    # re-encode se exact duration milti hai
    subprocess.run([FFMPEG, "-v", "error", "-y", "-f", "concat", "-safe", "0",
                    "-i", str(lst), "-c:v", "libx264", "-preset", "veryfast",
                    "-crf", "20", "-pix_fmt", "yuv420p", "-r", "24", silent], check=True)
    total = dur_of(silent)
    print(f"video: {total:.1f}s")

    fx = A.build(str(SHOTS), total, "/tmp/fx.wav")
    mixed = "/tmp/mixed.mp3"
    A.mix_with_narration(fx, NARR, mixed, fx_db=-17.0)
    subprocess.run([FFMPEG, "-v", "error", "-y", "-i", silent, "-i", mixed,
                    "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
                    "-c:a", "aac", "-b:a", "192k", "-shortest",
                    "-movflags", "+faststart", OUT], check=True)
    print("FINAL:", OUT, round(Path(OUT).stat().st_size / 1048576, 1), "MB")

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("merge_chunks.py: Chunk videos jodo, awaaz lagao — ek final MP4.")
        _s.exit(0)

    main()
