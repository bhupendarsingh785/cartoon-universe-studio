#!/usr/bin/env python3
"""Knowledge Card base — permanent yaaddasht jo research ke baad bachti hai.

  python tools/kb.py add <id> --topic "..." --answer "..." --type method \
        --confidence TESTED --tags ffmpeg,video --source "url|7"
  python tools/kb.py find "<text>"        # topic/tags/answer me dhoondo
  python tools/kb.py get <id>
  python tools/kb.py use <id> --result worked|failed
  python tools/kb.py stale              # kaun se card purane ho gaye
  python tools/kb.py index              # index.json banao
"""
import json, sys, argparse, datetime as dt
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KB = ROOT / "knowledge"
CARDS = KB / "cards"
INDEX = KB / "index.json"

RECHECK = {"model": 30, "price": 30, "api": 30, "platform": 30,
           "method": 90, "fix": 90, "comparison": 90, "tool-profile": 90,
           "fact": 365, "pitfall": 90}

def today():
    return dt.date.today().isoformat()

def plus_days(n):
    return (dt.date.today() + dt.timedelta(days=n)).isoformat()

def load_index():
    return json.loads(INDEX.read_text()) if INDEX.exists() else {}

def rebuild_index():
    CARDS.mkdir(parents=True, exist_ok=True)
    idx = {}
    for f in sorted(CARDS.glob("*.json")):
        try:
            c = json.loads(f.read_text())
        except Exception:
            continue
        idx[c["id"]] = {"topic": c.get("topic"), "type": c.get("type"),
                        "tags": c.get("tags", []), "confidence": c.get("confidence"),
                        "recheck_after": c.get("recheck_after")}
    INDEX.write_text(json.dumps(idx, ensure_ascii=False, indent=1))
    return idx

def cmd_add(a):
    CARDS.mkdir(parents=True, exist_ok=True)
    ctype = a.type or "method"
    card = {
        "id": a.id, "topic": a.topic, "type": ctype,
        "tags": [t.strip() for t in (a.tags or "").split(",") if t.strip()],
        "context": a.context or "", "answer": a.answer,
        "how_to_use": a.how or "", "limits": a.limits or [], "pitfalls": a.pitfalls or [],
        "alternatives": a.alternatives or [],
        "sources": [{"url": s.split("|")[0], "score": int(s.split("|")[1]) if "|" in s else 5,
                     "checked": today()} for s in (a.source or [])],
        "confidence": a.confidence or "SINGLE SOURCE",
        "learned": today(),
        "recheck_after": plus_days(RECHECK.get(ctype, 90)),
        "times_used": 0, "last_result": None,
    }
    p = CARDS / f"{a.id}.json"
    if p.exists() and not a.force:
        old = json.loads(p.read_text())
        card["times_used"] = old.get("times_used", 0)
        card["learned"] = old.get("learned", today())
        print(f"update: {a.id} (purana mila)")
    p.write_text(json.dumps(card, ensure_ascii=False, indent=1))
    rebuild_index()
    print(f"saved: {p.relative_to(ROOT)} | confidence: {card['confidence']} | recheck: {card['recheck_after']}")
    return 0

def cmd_find(a):
    q = a.query.lower()
    hits = []
    for f in CARDS.glob("*.json"):
        c = json.loads(f.read_text())
        blob = " ".join([c.get("topic", ""), c.get("answer", ""), " ".join(c.get("tags", [])),
                         " ".join(c.get("pitfalls", [])), " ".join(c.get("limits", []))]).lower()
        if q in blob:
            hits.append(c)
    if not hits:
        print("koi card nahi mila — research karni padegi")
        return 0
    for c in hits:
        warn = "" if c["confidence"] in ("TESTED", "CONFIRMED") else f"  ⚠ {c['confidence']}"
        stale = "  ⚠ PURANA" if c["recheck_after"] < today() else ""
        print(f"[{c['id']}] {c['topic']}{warn}{stale}")
        print(f"   -> {c['answer'][:160]}")
    return 0

def cmd_get(a):
    p = CARDS / f"{a.id}.json"
    if not p.exists():
        print(f"nahi mila: {a.id}"); return 1
    print(p.read_text()); return 0

def cmd_use(a):
    p = CARDS / f"{a.id}.json"
    if not p.exists():
        print(f"nahi mila: {a.id}"); return 1
    c = json.loads(p.read_text())
    c["times_used"] = c.get("times_used", 0) + 1
    c["last_result"] = a.result
    if a.result == "failed":
        c["confidence"] = "UNRESOLVED"
        print("⚠ card fail hua — UNRESOLVED mark kiya, dobara research karo")
    p.write_text(json.dumps(c, ensure_ascii=False, indent=1))
    rebuild_index()
    print(f"{a.id}: used {c['times_used']}x, last: {a.result}")
    return 0

def cmd_stale(a):
    n = 0
    for f in sorted(CARDS.glob("*.json")):
        c = json.loads(f.read_text())
        if c.get("recheck_after", "9999") < today():
            print(f"PURANA [{c['id']}] {c['topic']} — recheck tha {c['recheck_after']}")
            n += 1
    print(f"\n{n} card purane" if n else "sab card taaza hain")
    return 0

def cmd_index(a):
    idx = rebuild_index()
    print(f"index: {len(idx)} cards -> {INDEX.relative_to(ROOT)}")
    return 0

def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    a1 = sub.add_parser("add"); a1.add_argument("id")
    a1.add_argument("--topic", required=True); a1.add_argument("--answer", required=True)
    a1.add_argument("--type", default="method"); a1.add_argument("--tags")
    a1.add_argument("--context"); a1.add_argument("--how"); a1.add_argument("--limits", nargs="*")
    a1.add_argument("--pitfalls", nargs="*"); a1.add_argument("--alternatives", nargs="*")
    a1.add_argument("--source", action="append"); a1.add_argument("--confidence", default="SINGLE SOURCE")
    a1.add_argument("--force", action="store_true")
    a2 = sub.add_parser("find"); a2.add_argument("query")
    a3 = sub.add_parser("get"); a3.add_argument("id")
    a4 = sub.add_parser("use"); a4.add_argument("id"); a4.add_argument("--result", default="worked")
    sub.add_parser("stale"); sub.add_parser("index")
    a = p.parse_args()
    return {"add": cmd_add, "find": cmd_find, "get": cmd_get, "use": cmd_use,
            "stale": cmd_stale, "index": cmd_index}[a.cmd](a)

if __name__ == "__main__":
    sys.exit(main())
