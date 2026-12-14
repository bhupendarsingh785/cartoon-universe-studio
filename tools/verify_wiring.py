#!/usr/bin/env python3
import asyncio, json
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
        await pg.goto("http://127.0.0.1:8737/tools/verify_wiring.html")
        await pg.wait_for_function("window.DONE === true", timeout=60000)
        err = await pg.evaluate("window.IMPORT_ERROR || ''")
        if err:
            print("IMPORT ERROR:", err)
            await b.close()
            return
        res = await pg.evaluate("window.RESULT")
        await b.close()
    for r in res: print(f"  {r['check']:34} {r['value']}")
    if errs: print("errors:", errs[:2])

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("verify_wiring: asyncio.run(main())")
        _s.exit(0)
    asyncio.run(main())
