#!/usr/bin/env python3
"""Ek jagah ffmpeg ka raasta — poore repo me yahi use hoga.

Kyun: yahi bug 5 baar alag-alag file me mila (ASTRA, VFX, render_plus2, merge, audio_fx).
Ab ek hi jagah se aata hai, dobara nahi tootega.
"""
import os, shutil


def find_ffmpeg():
    """PATH -> imageio_ffmpeg (static binary) -> system paths."""
    p = shutil.which("ffmpeg")
    if p:
        return p
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
        return get_ffmpeg_exe()
    except Exception:
        pass
    for c in ("/usr/bin/ffmpeg", "/usr/local/bin/ffmpeg", "/opt/homebrew/bin/ffmpeg"):
        if os.path.exists(c):
            return c
    return "ffmpeg"


def find_ffprobe():
    p = shutil.which("ffprobe")
    if p:
        return p
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
        c = get_ffmpeg_exe().replace("ffmpeg", "ffprobe")
        if os.path.exists(c):
            return c
    except Exception:
        pass
    for c in ("/usr/bin/ffprobe", "/usr/local/bin/ffprobe"):
        if os.path.exists(c):
            return c
    return "ffprobe"


FFMPEG = find_ffmpeg()
FFPROBE = find_ffprobe()

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("ffmpeg_bin.py: Ek jagah ffmpeg ka raasta — poore repo me yahi use hoga.")
        _s.exit(0)

    print("ffmpeg :", FFMPEG)
    print("ffprobe:", FFPROBE)
