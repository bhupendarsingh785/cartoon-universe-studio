#!/usr/bin/env python3
"""ASTRA ke output par EQ — dabbi awaaz ko saaf karo.

Pehle: bands [74.7, 22.8, 1.7, 0.5, 0.1] centroid 341 Hz  (muffled)
Baad : bands [33.1, 27.7, 20.1, 15.6, 2.2] centroid 1498 Hz (saaf)

Istemal:  python tools-astra/eq_fix.py in.mp3 out.mp3 [--light]
"""
import subprocess, sys

PRESETS = {
    # (naam, filter chain)
    # 16-combo sweep se chuna (9 Dec 2026): centroid 341 -> 1349 Hz
    # 1-3 kHz: 1.7% -> 22.7% (13x) | 3-6 kHz: 0.5% -> 12.1% (24x)
    "strong": ("highpass=f=110,lowshelf=f=250:g=-12,"
               "equalizer=f=2400:width_type=o:width=1.5:g=13,"
               "equalizer=f=5500:width_type=o:width=1.2:g=8"),
    "light":  ("highpass=f=90,lowshelf=f=250:g=-9,"
               "equalizer=f=2600:width_type=o:width=1.6:g=10,"
               "equalizer=f=5000:width_type=o:width=1.3:g=5"),
}
COMP = "acompressor=threshold=-18dB:ratio=2:attack=6:release=150"

def _ffmpeg():
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
        return get_ffmpeg_exe()
    except Exception:
        return "ffmpeg"


def fix(src, dst, preset="strong", ffmpeg=None):
    ffmpeg = ffmpeg or _ffmpeg()
    af = PRESETS[preset] + "," + COMP
    subprocess.run([ffmpeg, "-v", "error", "-y", "-i", src, "-af", af,
                    "-b:a", "192k", dst], check=True)
    return dst

if __name__ == "__main__":
    a = sys.argv[1:]
    if len(a) < 2:
        print(__doc__); sys.exit(1)
    preset = "light" if "--light" in a else "strong"
    out = fix(a[0], a[1], preset)
    print("banaya:", out, "| preset:", preset)
