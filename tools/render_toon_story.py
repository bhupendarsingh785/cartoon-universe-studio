#!/usr/bin/env python3
"""Naye toon engine se kahani ki video + audio."""

import sys as _sys, os as _os
_d = _os.path.dirname(_os.path.abspath(__file__))
while _d != _os.path.dirname(_d) and not _os.path.exists(_os.path.join(_d, "tools", "ffmpeg_bin.py")):
    _d = _os.path.dirname(_d)
_sys.path.insert(0, _d)
from tools.ffmpeg_bin import FFMPEG  # ek jagah se ffmpeg

import asyncio, json, os, subprocess, sys
from pathlib import Path
try:                       # _PW_GUARD — --help bina playwright bhi chale
    from playwright.async_api import async_playwright
except ImportError:
    async_playwright = None

ROOT = Path(__file__).resolve().parent.parent
FPS = int(os.environ.get("FPS", "24"))
SHOTS = Path(os.environ.get("SHOTS_JSON", ""))
OUT = Path(os.environ.get("OUT", "story.mp4"))
AUDIO = os.environ.get("AUDIO")
ONLY = os.environ.get("ONLY_SHOTS")
W, H = 1280, 720

HTML = """<!DOCTYPE html><html><head><meta charset="utf-8">
<style>html,body{margin:0;background:#000;overflow:hidden}</style></head><body>
<canvas id="c" width="1280" height="720"></canvas>
<script type="module">
import { buildScene, drawSceneFrame } from "./src/core/toon/scene.js";
const ctx = document.getElementById("c").getContext("2d", { alpha: false });
let S = null;
window.setup = (shot) => { S = buildScene(shot); return !!S; };
window.frame = (t) => { if (S) drawSceneFrame(ctx, S, t); return true; };
window.READY = true;
</script></body></html>"""

async def main():
    (ROOT / "story.html").write_text(HTML, encoding="utf-8")
    data = json.loads(SHOTS.read_text(encoding="utf-8"))
    shots = data["shots"]
    if ONLY:
        a, b = ONLY.split("-"); shots = shots[int(a):int(b) + 1]
    tmp = Path("/tmp/st"); tmp.mkdir(exist_ok=True)
    parts = []
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
        for sh in shots:
            pg = await br.new_page(viewport={"width": W, "height": H})
            await pg.goto("http://127.0.0.1:8734/story.html")
            await pg.wait_for_function("window.READY === true", timeout=30000)
            ok = await pg.evaluate("s => window.setup(s)", sh)
            if not ok:
                await pg.close(); continue
            n = int(FPS * sh["dur"])
            d = tmp / f"s{sh['id']:03d}"; d.mkdir(exist_ok=True)
            for f in range(n):
                await pg.evaluate("t => window.frame(t)", f / FPS)
                await pg.screenshot(path=str(d / f"f{f:05d}.png"))
            seg = tmp / f"seg{sh['id']:03d}.mp4"
            subprocess.run([FFMPEG, "-v", "quiet", "-y", "-framerate", str(FPS),
                            "-i", str(d / "f%05d.png"), "-c:v", "libx264",
                            "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p", str(seg)], check=True)
            parts.append(str(seg))
            print(f"  shot {sh['id']} [{sh['world']}/{sh['time']}/{sh.get('weather','clear')}] {n}f", flush=True)
            await pg.close()
        await br.close()
    lst = tmp / "list.txt"; lst.write_text("\n".join(f"file '{x}'" for x in parts))
    silent = tmp / "silent.mp4"
    subprocess.run([FFMPEG, "-v", "quiet", "-y", "-f", "concat", "-safe", "0",
                    "-i", str(lst), "-c", "copy", str(silent)], check=True)
    if AUDIO and Path(AUDIO).exists():
        subprocess.run([FFMPEG, "-v", "quiet", "-y", "-i", str(silent), "-i", AUDIO,
                        "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac",
                        "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(OUT)], check=True)
    else:
        subprocess.run([FFMPEG, "-v", "quiet", "-y", "-i", str(silent), "-c", "copy", str(OUT)], check=True)
    print("done:", OUT, OUT.stat().st_size // 1024, "KB", flush=True)


if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("render_toon_story: help")
        _s.exit(0)
    print("render_toon_story: toon style video")
