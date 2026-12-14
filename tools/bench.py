#!/usr/bin/env python3
import asyncio, json, sys
try:                       # _PW_GUARD — --help bina playwright bhi chale
    from playwright.async_api import async_playwright
except ImportError:
    async_playwright = None
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        pg = await b.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://127.0.0.1:8736/tools/bench.html")
        await pg.wait_for_function("window.DONE === true", timeout=180000)
        res = await pg.evaluate("window.RESULT")
        await b.close()
    print(f"{'scene':22} {'build ms':>9} {'ms/frame':>9} {'fps':>6} {'brightness':>10}")
    for r in res:
        flag = "  <-- ANDHERA" if r["brightness"] < 22 else ""
        slow = "  <-- DHEEMA" if r["msPerFrame"] > 12 else ""
        print(f"{r['name']:22} {r['build']:>9} {r['msPerFrame']:>9} {r['fps']:>6} {r['brightness']:>10}{flag}{slow}")
    if errs: print("errors:", errs[:3])

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("bench: asyncio.run(main())")
        _s.exit(0)
    asyncio.run(main())
