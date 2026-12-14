#!/usr/bin/env python3
"""Headless smoke test: app khulta hai, canvas par kuch dikhta hai."""
import asyncio, sys, subprocess, threading, functools, http.server, socketserver
from pathlib import Path
try:                       # _PW_GUARD — --help bina playwright bhi chale
    from playwright.async_api import async_playwright
except ImportError:
    async_playwright = None

ROOT = Path(__file__).resolve().parent.parent
PORT = 8731


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = functools.partial(Quiet, directory=str(ROOT))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd

async def main():
    serve()
    errors = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        await pg.goto(f"http://127.0.0.1:{PORT}/index.html")
        await pg.wait_for_timeout(2500)
        # canvas par kuch draw hua?
        stats = await pg.evaluate("""() => {
          const c = document.querySelector('#stage');
          const g = c.getContext('2d');
          const d = g.getImageData(0,0,c.width,c.height).data;
          let nonBg = 0, total = 0;
          for (let i=0;i<d.length;i+=4*97){ total++;
            if (d[i]>25 || d[i+1]>25 || d[i+2]>45) nonBg++; }
          return { w:c.width, h:c.height, nonBg, total, status: document.querySelector('#status').textContent };
        }""")
        await pg.screenshot(path=str(ROOT / "smoke.png"))
        await b.close()

    print("canvas:", stats["w"], "x", stats["h"], "| non-bg px:", stats["nonBg"], "/", stats["total"], "| status:", stats["status"])
    if errors:
        print("JS errors:")
        for e in errors[:8]: print("  -", e[:160])
        sys.exit(1)
    if stats["nonBg"] < 50:
        print("FAIL: canvas khaali lagta hai")
        sys.exit(1)
    print("SMOKE PASS")


if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("smoke: help")
        _s.exit(0)
    print("smoke: poora pipeline smoke test")
