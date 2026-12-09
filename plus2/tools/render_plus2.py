#!/usr/bin/env python3
"""PLUS2: kahani ki video — base render_story.py ki alag copy (plus2/render-plus2.html)."""
import asyncio, json, mimetypes, os, subprocess, sys
from pathlib import Path
from urllib.parse import urlparse, unquote
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent.parent   # project ki jad (src/, plus/, plus2/ yahin)
# server ki zaroorat nahi: browser files seedhe disk se padhta hai (http://local/...)
# chahein to SERVER=http://127.0.0.1:8080 de kar apna server bhi use kar sakte hain
SERVER = os.environ.get("SERVER")

async def _route(r):
    fp = ROOT / unquote(urlparse(r.request.url).path).lstrip("/")
    if fp.is_file():
        ct = "text/javascript" if fp.suffix == ".js" else (mimetypes.guess_type(str(fp))[0] or "application/octet-stream")
        await r.fulfill(path=str(fp), content_type=ct)
    else:
        await r.fulfill(status=404, body="not found")
def _find_ffmpeg():
    """PATH -> imageio_ffmpeg -> system paths. Warna phone/GitHub par fail."""
    import shutil as _sh
    p = _sh.which("ffmpeg")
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


FFMPEG = _find_ffmpeg()
FPS = int(os.environ.get("FPS", "24"))
SHOTS = Path(os.environ["SHOTS_JSON"])
OUT = Path(os.environ.get("OUT", "story.mp4"))
ONLY = os.environ.get("ONLY_SHOTS")             # "0-9" range
W, H = 1280, 720

async def main():
    data = json.loads(SHOTS.read_text(encoding="utf-8"))
    shots = data["shots"]
    if ONLY:
        a, b = ONLY.split("-"); shots = shots[int(a):int(b) + 1]
    tmp = Path("/tmp/sv_plus2"); tmp.mkdir(exist_ok=True)
    parts = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
        for i, shot in enumerate(shots):
            pg = await b.new_page(viewport={"width": W, "height": H})
            pg.on("pageerror", lambda e: print("  JS error:", e, flush=True))
            if SERVER:
                await pg.goto(f"{SERVER}/plus2/render-plus2.html")
            else:
                await pg.route("http://local/**", _route)
                await pg.goto("http://local/plus2/render-plus2.html")
            await pg.wait_for_function("window.READY === true", timeout=30000)
            n_obj = await pg.evaluate("s => window.setupShot(s)", shot)
            if not n_obj:
                print(f"  shot {shot['id']}: koi object nahi, skip", flush=True)
                await pg.close(); continue
            # cumulative frames — rounding error jama na ho (NIYAM 1: audio hi ghadi hai)
            st = float(shot.get("start", 0.0))
            en = st + float(shot["dur"])
            n = max(1, int(round(en * FPS)) - int(round(st * FPS)))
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

asyncio.run(main())
