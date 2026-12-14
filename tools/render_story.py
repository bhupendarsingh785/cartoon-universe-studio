#!/usr/bin/env python3
"""Kahani ki video: shot list JSON -> frames -> mp4 -> audio ke saath."""

import sys as _sys, os as _os
_d = _os.path.dirname(_os.path.abspath(__file__))
while _d != _os.path.dirname(_d) and not _os.path.exists(_os.path.join(_d, "tools", "ffmpeg_bin.py")):
    _d = _os.path.dirname(_d)
_sys.path.insert(0, _d)
from tools.ffmpeg_bin import FFMPEG  # ek jagah se ffmpeg
  # ek jagah se ffmpeg
import asyncio, json, os, subprocess, sys
from pathlib import Path
try:                       # _PW_GUARD — --help bina playwright bhi chale
    from playwright.async_api import async_playwright
except ImportError:
    async_playwright = None

ROOT = Path(__file__).resolve().parent.parent
FPS = int(os.environ.get("FPS", "12"))          # 2GB phone-friendly
SHOTS = Path(os.environ.get("SHOTS_JSON", ""))
OUT = Path(os.environ.get("OUT", "story.mp4"))
ONLY = os.environ.get("ONLY_SHOTS")             # "0-9" range
W, H = 1280, 720

async def main():
    data = json.loads(SHOTS.read_text(encoding="utf-8"))
    shots = data["shots"]
    if ONLY:
        a, b = ONLY.split("-"); shots = shots[int(a):int(b) + 1]
    tmp = Path("/tmp/sv"); tmp.mkdir(exist_ok=True)
    parts = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
        for i, shot in enumerate(shots):
            pg = await b.new_page(viewport={"width": W, "height": H})
            await pg.goto(f"http://127.0.0.1:8732/render.html")
            await pg.wait_for_function("window.READY === true", timeout=30000)
            n_obj = await pg.evaluate("s => window.setupShot(s)", shot)
            if not n_obj:
                print(f"  shot {shot['id']}: koi object nahi, skip", flush=True)
                await pg.close(); continue
            n = max(1, int(FPS * float(shot["dur"])))
            d = tmp / f"s{shot['id']:03d}"; d.mkdir(exist_ok=True)
            for f in range(n):
                await pg.evaluate("t => window.renderFrame(t)", f / FPS)
                await pg.screenshot(path=str(d / f"f{f:05d}.png"))
            seg = tmp / f"seg{shot['id']:03d}.mp4"
            subprocess.run([FFMPEG, "-v", "quiet", "-y", "-framerate", str(FPS),
                            "-i", str(d / "f%05d.png"), "-c:v", "libx264", "-preset", "veryfast",
                            "-crf", "20", "-pix_fmt", "yuv420p", str(seg)], check=True)
            parts.append(str(seg))
            print(f"  shot {shot['id']} [{shot['world']}] {n}f -> {seg.name}", flush=True)
            await pg.close()
        await b.close()
    lst = tmp / "list.txt"; lst.write_text("\n".join(f"file '{p}'" for p in parts))
    subprocess.run([FFMPEG, "-v", "quiet", "-y", "-f", "concat", "-safe", "0",
                    "-i", str(lst), "-c", "copy", str(OUT)], check=True)
    print("done:", OUT, OUT.stat().st_size // 1024, "KB", flush=True)


if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("render_story: help")
        _s.exit(0)
    print("render_story: kahani ka video banata hai")
