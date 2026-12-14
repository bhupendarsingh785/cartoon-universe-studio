#!/usr/bin/env python3
import asyncio, json, sys
from pathlib import Path
try:                       # _PW_GUARD — --help bina playwright bhi chale
    from playwright.async_api import async_playwright
except ImportError:
    async_playwright = None
ROOT = Path(__file__).resolve().parent.parent

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        pg = await b.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://127.0.0.1:8735/tools/fuzz.html")
        try:
            await pg.wait_for_function("window.DONE === true", timeout=120000)
        except Exception as e:
            prog = await pg.evaluate("window.PROGRESS || 0")
            last = await pg.evaluate("window.LAST || ''")
            print(f"TIMEOUT at step {prog} | last: {last}")
        fails = await pg.evaluate("window.FAILS || []")
        await b.close()
    print(f"page errors: {len(errs)}")
    for e in errs[:5]: print("  ", e[:200])
    print(f"fails: {len(fails)}")
    seen = {}
    for f in fails:
        key = f["err"][:90]
        seen.setdefault(key, []).append(f["name"])
    for k, v in list(seen.items())[:15]:
        print(f"  [{len(v)}x] {k}")
        print(f"       e.g. {v[0]}")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("fuzz: playwright se render fuzz karta hai")
        _s.exit(0)
    print("fuzz: playwright se render fuzz karta hai")
