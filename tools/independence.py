#!/usr/bin/env python3
"""INDEPENDENCE AUDIT — kya mera system kisi ek bahari cheez se bandha hua hai?

5 cheezein dhoondta hai (paste-1-9 se):
  1. HARDCODED LIMIT     — manmaani max/min jo system ko chhota rakhe
  2. HIDDEN DEPENDENCY   — bina API/model ke system kaam na kare
  3. INCOMPLETE MODULE   — interface hai par kaam nahi
  4. SINGLE PROVIDER     — ek hi model/API par sab kuch
  5. MISSING FALLBACK    — fail hone par doosra raasta nahi
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP = {"node_modules", ".git", "__pycache__", "cache", "downloads"}

PROVIDERS = ["openai", "gemini", "anthropic", "groq", "sarvam", "runway", "elevenlabs", "huggingface"]
# sirf ASLI khatarnak limit — array slicing/range noise nahi
LIMIT_PAT = re.compile(r"\b(max_(?:agents|steps|tokens|retries|iterations|depth|workers)\s*=\s*\d+)"
                       r"|\b(hard[_ ]?limit|cap(ped)?[_ ]?at\s*\d+|only\s+\d+\s+(?:agents|tools))", re.I)
NOTIMPL = re.compile(r"(raise\s+NotImplementedError|#\s*TODO|pass\s*#\s*stub|PLANNED)", re.I)


def files():
    for p in ROOT.rglob("*.py"):
        if any(s in p.parts for s in SKIP):
            continue
        yield p
    for p in ROOT.rglob("*.js"):
        if any(s in p.parts for s in SKIP):
            continue
        yield p


def main():
    prov_hits, limit_hits, notimpl, fallbacks = {}, [], [], 0
    for f in files():
        try:
            src = f.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            continue
        rel = str(f.relative_to(ROOT))
        for pv in PROVIDERS:
            if re.search(rf"\b{pv}\b", src, re.I):
                prov_hits.setdefault(pv, []).append(rel)
        for m in LIMIT_PAT.finditer(src):
            limit_hits.append((rel, m.group(0)[:40]))
        if NOTIMPL.search(src):
            notimpl.append(rel)
        if re.search(r"(fallback|warna|backup|try:)", src, re.I):
            fallbacks += 1

    print("=== INDEPENDENCE AUDIT ===")
    print(f"files: {sum(1 for _ in files())}")

    print("\n1. PROVIDER (kaun kitni file me)")
    for pv, fs in sorted(prov_hits.items(), key=lambda x: -len(x[1])):
        print(f"   {pv:14} {len(fs):3} file")

    print(f"\n2. HARDCODED LIMIT: {len(limit_hits)}")
    for rel, m in limit_hits[:8]:
        print(f"   {rel:44} {m}")

    print(f"\n3. INCOMPLETE (NotImplemented/TODO/PLANNED): {len(notimpl)}")
    for rel in notimpl[:8]:
        print(f"   {rel}")

    print(f"\n4. FALLBACK maujood: {fallbacks} file")

    # faisla
    worst = max(prov_hits.values(), key=len) if prov_hits else []
    problems = []
    if len(worst) > 12:
        problems.append(f"ek provider {len(worst)} file me — adapter chahiye")
    if len(limit_hits) > 30:
        problems.append(f"{len(limit_hits)} hardcoded limit — audit karo")
    if fallbacks < 5:
        problems.append("fallback bahut kam — fail par raasta nahi")

    print("\n=== NATEEJA ===")
    if problems:
        for p in problems:
            print(f"  ⚠️  {p}")
    else:
        print("  ✅ koi bada lock-in nahi")

    out = {"providers": {k: len(v) for k, v in prov_hits.items()},
           "limits": len(limit_hits), "incomplete": len(notimpl),
           "fallbacks": fallbacks, "problems": problems}
    (ROOT / "INDEPENDENCE.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))
    return 0 if not problems else 1


if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("independence.py: INDEPENDENCE AUDIT — kya mera system kisi ek bahari cheez se bandha hu")
        _s.exit(0)

    sys.exit(main())
