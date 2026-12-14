#!/usr/bin/env python3
"""Naye features ka demo video — weather, torch, poses."""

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
FPS = 24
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
    (ROOT / "demo.html").write_text(HTML, encoding="utf-8")
    sys.path.insert(0, str(ROOT / "tools"))
    shots = json.loads((ROOT / "stories" / "demo-shots.json").read_text(encoding="utf-8"))["shots"]
    tmp = Path("/tmp/dm"); tmp.mkdir(exist_ok=True)
    parts = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
        for sh in shots:
            pg = await b.new_page(viewport={"width": W, "height": H})
            await pg.goto("http://127.0.0.1:8733/demo.html")
            await pg.wait_for_function("window.READY === true", timeout=30000)
            ok = await pg.evaluate("s => window.setup(s)", sh)
            if not ok:
                await pg.close(); continue
            n = int(FPS * sh["dur"])
            d = tmp / f"s{sh['id']}"; d.mkdir(exist_ok=True)
            for f in range(n):
                await pg.evaluate("t => window.frame(t)", f / FPS)
                await pg.screenshot(path=str(d / f"f{f:05d}.png"))
            seg = tmp / f"seg{sh['id']}.mp4"
            subprocess.run([FFMPEG,"-v","quiet","-y","-framerate",str(FPS),
                            "-i",str(d/"f%05d.png"),"-c:v","libx264","-preset","veryfast",
                            "-crf","19","-pix_fmt","yuv420p",str(seg)],check=True)
            parts.append(str(seg))
            print(f"  shot {sh['id']} {sh['world']} {sh.get('weather','clear')} {n}f", flush=True)
            await pg.close()
        await b.close()
    lst = tmp/"list.txt"; lst.write_text("\n".join(f"file '{x}'" for x in parts))
    subprocess.run([FFMPEG,"-v","quiet","-y","-f","concat","-safe","0","-i",str(lst),
                    "-c","copy",str(ROOT/"demo-out.mp4")],check=True)
    print("done:", (ROOT/"demo-out.mp4").stat().st_size//1024, "KB")


if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("render_demo: help")
        _s.exit(0)
    print("render_demo: demo video banata hai")
