#!/usr/bin/env python3
"""
kb.py - Knowledge Base helper for the Deep Research Module (Part D).

Standalone. Pure Python standard library (no pip installs, no GPU).
Works on Termux / Android, Linux, macOS, Windows, GitHub Actions.

Storage (GitHub friendly, every card is a readable JSON file):
    knowledge/
      cards/<id>.json      one card per file  (source of truth)
      _trash/<id>.json     deleted cards (recoverable)
      log.jsonl            append-only history of every change
      .lock                short-lived write lock (do not commit)

Search: BM25 ranking (k1=1.5, b=0.75 - same defaults as SQLite FTS5),
with field weights, then adjusted by confidence, freshness and real-use
reliability. Pure Python, so it works even where SQLite FTS5 is missing.

CLI quick reference:
    python kb.py init
    python kb.py add card.json            (or:  ... | python kb.py add -)
    python kb.py ingest report.md         (adds every ```json card block in a report)
    python kb.py search "ffmpeg smooth zoom" [-n 5] [--type method] [--tag video]
                         [--min-confidence CONFIRMED] [--include-stale] [--json]
    python kb.py get <id>
    python kb.py used <id> --result worked|failed [--note "..."]
    python kb.py update <id> answer="new text" tags='["a","b"]'
    python kb.py stale
    python kb.py check
    python kb.py stats
    python kb.py delete <id>
    python kb.py restore <id>

Python API:
    from kb import KB
    kb = KB("knowledge")
    hits = kb.search("ffmpeg zoom", n=3)
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import os
import re
import sys
import time
from collections import Counter
from pathlib import Path

# --------------------------------------------------------------------------
# Schema & rules (matches deep_research_module.md, Part D)
# --------------------------------------------------------------------------

TYPES = {"fact", "method", "fix", "tool-profile", "comparison", "pitfall"}
CONFIDENCE = ["UNRESOLVED", "SINGLE SOURCE", "CONFIRMED", "TESTED"]  # low -> high
CONF_WEIGHT = {"TESTED": 1.0, "CONFIRMED": 0.9, "SINGLE SOURCE": 0.6, "UNRESOLVED": 0.3}

REQUIRED = ["topic", "type", "answer", "confidence"]
LIST_FIELDS = ["tags", "limits", "pitfalls", "alternatives", "sources"]
STR_FIELDS = ["id", "topic", "type", "context", "answer", "how_to_use",
              "confidence", "learned", "recheck_after", "last_result"]

# Freshness: days until a card must be re-checked (Part D3).
FAST_TAGS = {"ai-model", "model", "llm", "ai", "agent", "price", "pricing",
             "api", "api-limit", "rate-limit", "platform-rule", "policy",
             "youtube-policy", "free-tier", "release", "beta"}
STABLE_TAGS = {"algorithm", "math", "protocol", "concept"}
# Short periods because AI tools, models and libraries change very fast.
# Override without editing code: env KB_DAYS_FAST / KB_DAYS_NORMAL / KB_DAYS_STABLE
DAYS_FAST = int(os.environ.get("KB_DAYS_FAST", 7))       # AI models, prices, API limits, platform rules
DAYS_NORMAL = int(os.environ.get("KB_DAYS_NORMAL", 30))  # library methods, versions, fixes, comparisons
DAYS_STABLE = int(os.environ.get("KB_DAYS_STABLE", 180)) # algorithms, math, protocols, concepts

# BM25 parameters and field weights.
K1, B = 1.5, 0.75
FIELD_WEIGHTS = {"topic": 3.0, "tags": 2.5, "answer": 1.5, "context": 1.0,
                 "how_to_use": 1.0, "limits": 1.0, "pitfalls": 1.0,
                 "alternatives": 0.8}

# Secret patterns: cards must never store keys/tokens (Part D2 + B9).
SECRET_PATTERNS = [
    (r"sk-[A-Za-z0-9_\-]{20,}", "OpenAI/Anthropic-style API key"),
    (r"ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}", "GitHub token"),
    (r"AKIA[0-9A-Z]{16}", "AWS access key"),
    (r"AIza[0-9A-Za-z_\-]{35}", "Google API key"),
    (r"xox[baprs]-[A-Za-z0-9\-]{10,}", "Slack token"),
    (r"hf_[A-Za-z0-9]{30,}", "Hugging Face token"),
    (r"-----BEGIN [A-Z ]*PRIVATE KEY-----", "private key"),
    (r"(?i)(password|passwd|secret|api[_-]?key|token)\s*[:=]\s*['\"]?[^\s'\"]{8,}",
     "password/secret assignment"),
]

DUP_THRESHOLD = 0.6   # topic+tags token overlap that counts as a duplicate

TOKEN_RE = re.compile(r"[\wऀ-ॿ]+", re.UNICODE)  # includes Devanagari
STOP = {"the", "a", "an", "of", "to", "in", "on", "for", "and", "or", "is",
        "with", "how", "what", "kaise", "ka", "ki", "ke", "hai", "me", "mein"}


class KBError(Exception):
    pass


# --------------------------------------------------------------------------
# Small helpers
# --------------------------------------------------------------------------

def today() -> dt.date:
    return dt.date.today()


def parse_date(s: str | None) -> dt.date | None:
    if not s:
        return None
    try:
        return dt.date.fromisoformat(str(s)[:10])
    except ValueError:
        return None


def tokens(text: str) -> list[str]:
    return [t for t in TOKEN_RE.findall(str(text).lower())
            if t not in STOP and len(t) > 1]


def slugify(text: str, maxlen: int = 60) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return (s[:maxlen].rstrip("-")) or "card"


def field_text(card: dict, field: str) -> str:
    v = card.get(field, "")
    if isinstance(v, list):
        return " ".join(json.dumps(x) if isinstance(x, dict) else str(x) for x in v)
    return str(v or "")


def recheck_days(card: dict) -> int:
    tags = {t.lower() for t in card.get("tags", [])}
    if card.get("type") == "comparison":
        return DAYS_NORMAL
    if tags & FAST_TAGS:
        return DAYS_FAST
    if tags & STABLE_TAGS and card.get("type") in {"fact", "method"}:
        return DAYS_STABLE
    return DAYS_NORMAL


def find_secrets(card: dict) -> list[str]:
    blob = json.dumps(card, ensure_ascii=False)
    found = []
    for pat, name in SECRET_PATTERNS:
        if re.search(pat, blob):
            found.append(name)
    return found


def atomic_write(path: Path, data: str) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


# --------------------------------------------------------------------------
# Knowledge base
# --------------------------------------------------------------------------

class KB:
    def __init__(self, root: str | Path = "knowledge"):
        self.root = Path(root)
        self.cards_dir = self.root / "cards"
        self.trash_dir = self.root / "_trash"
        self.log_path = self.root / "log.jsonl"
        self.lock_path = self.root / ".lock"

    # ---------- setup / locking ----------
    def init(self) -> None:
        self.cards_dir.mkdir(parents=True, exist_ok=True)
        self.trash_dir.mkdir(parents=True, exist_ok=True)
        gi = self.root / ".gitignore"
        if not gi.exists():
            gi.write_text(".lock\n*.tmp\n", encoding="utf-8")

    def _ensure(self) -> None:
        if not self.cards_dir.exists():
            raise KBError(f"No knowledge base at '{self.root}'. Run: python kb.py init")

    def _lock(self, timeout: float = 10.0):
        """Simple cross-process lock so several agents can write safely."""
        kb = self

        class _L:
            def __enter__(self_):
                start = time.time()
                while True:
                    try:
                        fd = os.open(kb.lock_path, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
                        os.write(fd, str(os.getpid()).encode())
                        os.close(fd)
                        return self_
                    except FileExistsError:
                        # stale lock (older than 60s) -> remove
                        try:
                            if time.time() - kb.lock_path.stat().st_mtime > 60:
                                kb.lock_path.unlink()
                                continue
                        except FileNotFoundError:
                            continue
                        if time.time() - start > timeout:
                            raise KBError("Knowledge base is locked by another process.")
                        time.sleep(0.1)

            def __exit__(self_, *a):
                try:
                    kb.lock_path.unlink()
                except FileNotFoundError:
                    pass
        return _L()

    def _log(self, event: str, card_id: str, **extra) -> None:
        rec = {"time": dt.datetime.now().isoformat(timespec="seconds"),
               "event": event, "id": card_id, **extra}
        with open(self.log_path, "a", encoding="utf-8") as f:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    # ---------- reading ----------
    def _path(self, card_id: str) -> Path:
        if not re.fullmatch(r"[a-z0-9][a-z0-9\-]*", card_id or ""):
            raise KBError(f"Invalid id '{card_id}' (use lowercase letters, digits, '-').")
        return self.cards_dir / f"{card_id}.json"

    def all_cards(self) -> list[dict]:
        self._ensure()
        out = []
        for p in sorted(self.cards_dir.glob("*.json")):
            try:
                out.append(json.loads(p.read_text(encoding="utf-8")))
            except json.JSONDecodeError as e:
                out.append({"id": p.stem, "_broken": str(e)})
        return out

    def get(self, card_id: str) -> dict:
        self._ensure()
        p = self._path(card_id)
        if not p.exists():
            raise KBError(f"No card with id '{card_id}'.")
        return json.loads(p.read_text(encoding="utf-8"))

    # ---------- validation ----------
    def validate(self, card: dict) -> list[str]:
        errs = []
        for f in REQUIRED:
            if not str(card.get(f, "")).strip():
                errs.append(f"missing required field '{f}'")
        if card.get("type") and card["type"] not in TYPES:
            errs.append(f"type must be one of {sorted(TYPES)}")
        if card.get("confidence") and card["confidence"] not in CONFIDENCE:
            errs.append(f"confidence must be one of {CONFIDENCE}")
        for f in LIST_FIELDS:
            if f in card and not isinstance(card[f], list):
                errs.append(f"'{f}' must be a list")
        for f in ("learned", "recheck_after"):
            if card.get(f) and parse_date(card[f]) is None:
                errs.append(f"'{f}' must be a date YYYY-MM-DD")
        for i, s in enumerate(card.get("sources", []) or []):
            if not isinstance(s, dict) or not str(s.get("url", "")).startswith(("http://", "https://")):
                errs.append(f"sources[{i}] needs a real http(s) 'url'")
        conf = card.get("confidence")
        n_src = len(card.get("sources", []) or [])
        if conf == "CONFIRMED" and n_src < 2:
            errs.append("CONFIRMED needs at least 2 sources (else use SINGLE SOURCE)")
        if conf == "SINGLE SOURCE" and n_src < 1:
            errs.append("SINGLE SOURCE needs 1 source")
        if conf == "TESTED" and not str(card.get("how_to_use", "")).strip():
            errs.append("TESTED needs 'how_to_use' (what was actually tested)")
        secrets = find_secrets(card)
        if secrets:
            errs.append("contains secret-like data: " + ", ".join(secrets) + " (never store secrets)")
        return errs

    def _normalize(self, card: dict) -> dict:
        c = dict(card)
        for f in LIST_FIELDS:
            c.setdefault(f, [])
        c["tags"] = sorted({str(t).strip().lower() for t in c["tags"] if str(t).strip()})
        c.setdefault("context", "")
        c.setdefault("how_to_use", "")
        if not c.get("id"):
            c["id"] = slugify(c.get("topic", ""))
        c.setdefault("learned", today().isoformat())
        if not c.get("recheck_after"):
            base = parse_date(c["learned"]) or today()
            c["recheck_after"] = (base + dt.timedelta(days=recheck_days(c))).isoformat()
        c.setdefault("times_used", 0)
        c.setdefault("times_failed", 0)
        c.setdefault("last_result", "")
        c.setdefault("history", [])
        return c

    # ---------- duplicate detection ----------
    @staticmethod
    def _sig(card: dict) -> set[str]:
        return set(tokens(card.get("topic", ""))) | set(card.get("tags", []))

    def find_duplicates(self, card: dict) -> list[tuple[str, float]]:
        sig = self._sig(card)
        dups = []
        for other in self.all_cards():
            if "_broken" in other or other.get("id") == card.get("id"):
                continue
            o = self._sig(other)
            if not sig or not o:
                continue
            j = len(sig & o) / len(sig | o)
            if j >= DUP_THRESHOLD:
                dups.append((other["id"], round(j, 2)))
        return sorted(dups, key=lambda x: -x[1])

    # ---------- writing ----------
    def add(self, card: dict, force: bool = False) -> dict:
        self._ensure()
        c = self._normalize(card)
        errs = self.validate(c)
        if errs:
            raise KBError("Card rejected:\n  - " + "\n  - ".join(errs))
        p = self._path(c["id"])
        with self._lock():
            if p.exists():
                raise KBError(f"Card '{c['id']}' already exists. Use 'update' instead of 'add'.")
            dups = self.find_duplicates(c)
            if dups and not force:
                raise KBError("Possible duplicate of: " + ", ".join(f"{i} ({s})" for i, s in dups)
                              + "\nUpdate that card instead, or use --force if it is truly different.")
            c["history"].append({"date": today().isoformat(), "event": "created"})
            atomic_write(p, json.dumps(c, indent=2, ensure_ascii=False))
            self._log("add", c["id"], confidence=c["confidence"])
        return c

    def update(self, card_id: str, changes: dict, note: str = "") -> dict:
        with self._lock():
            c = self.get(card_id)
            protected = {"id", "history", "times_used", "times_failed"}
            bad = protected & set(changes)
            if bad:
                raise KBError(f"Cannot set protected fields: {sorted(bad)}")
            c.update(changes)
            if "learned" in changes and "recheck_after" not in changes:
                c["recheck_after"] = ""
            c = self._normalize(c)
            errs = self.validate(c)
            if errs:
                raise KBError("Update rejected:\n  - " + "\n  - ".join(errs))
            c["history"].append({"date": today().isoformat(), "event": "updated",
                                 "fields": sorted(changes), "note": note})
            atomic_write(self._path(card_id), json.dumps(c, indent=2, ensure_ascii=False))
            self._log("update", card_id, fields=sorted(changes))
        return c

    def record_use(self, card_id: str, result: str, note: str = "") -> dict:
        """Learn from real use. A failure downgrades the card to UNRESOLVED."""
        if result not in {"worked", "failed"}:
            raise KBError("result must be 'worked' or 'failed'")
        with self._lock():
            c = self.get(card_id)
            c["times_used"] = int(c.get("times_used", 0)) + 1
            c["last_result"] = result
            entry = {"date": today().isoformat(), "event": f"used:{result}"}
            if note:
                entry["note"] = note
            if result == "failed":
                c["times_failed"] = int(c.get("times_failed", 0)) + 1
                c["confidence"] = "UNRESOLVED"
                if note:
                    c.setdefault("pitfalls", []).append(f"[{today().isoformat()}] {note}")
            c.setdefault("history", []).append(entry)
            atomic_write(self._path(card_id), json.dumps(c, indent=2, ensure_ascii=False))
            self._log("used", card_id, result=result)
        return c

    def delete(self, card_id: str) -> None:
        with self._lock():
            p = self._path(card_id)
            if not p.exists():
                raise KBError(f"No card with id '{card_id}'.")
            os.replace(p, self.trash_dir / p.name)
            self._log("delete", card_id)

    def restore(self, card_id: str) -> None:
        with self._lock():
            src = self.trash_dir / f"{card_id}.json"
            if not src.exists():
                raise KBError(f"'{card_id}' is not in trash.")
            dst = self._path(card_id)
            if dst.exists():
                raise KBError(f"A card '{card_id}' already exists.")
            os.replace(src, dst)
            self._log("restore", card_id)

    # ---------- search ----------
    def search(self, query: str, n: int = 5, type_: str | None = None,
               tag: str | None = None, min_confidence: str | None = None,
               include_stale: bool = True) -> list[dict]:
        cards = [c for c in self.all_cards() if "_broken" not in c]
        if type_:
            cards = [c for c in cards if c.get("type") == type_]
        if tag:
            cards = [c for c in cards if tag.lower() in c.get("tags", [])]
        if min_confidence:
            if min_confidence not in CONFIDENCE:
                raise KBError(f"min-confidence must be one of {CONFIDENCE}")
            lvl = CONFIDENCE.index(min_confidence)
            cards = [c for c in cards if c.get("confidence") in CONFIDENCE
                     and CONFIDENCE.index(c["confidence"]) >= lvl]
        if not include_stale:
            cards = [c for c in cards if not self.is_stale(c)]
        q = tokens(query)
        if not q or not cards:
            return []

        # Weighted BM25 over fields: build per-card weighted term frequencies.
        docs = []
        for c in cards:
            tf = Counter()
            length = 0.0
            for f, w in FIELD_WEIGHTS.items():
                toks = tokens(field_text(c, f))
                length += w * len(toks)
                for t in toks:
                    tf[t] += w
            docs.append((c, tf, length))
        N = len(docs)
        avgdl = sum(d[2] for d in docs) / N or 1.0
        df = Counter()
        for _, tf, _ in docs:
            for t in set(tf):
                df[t] += 1

        results = []
        qset = list(dict.fromkeys(q))
        for c, tf, dl in docs:
            score = 0.0
            matched = 0
            for t in qset:
                f = tf.get(t, 0.0)
                if f == 0:
                    continue
                matched += 1
                idf = math.log(1 + (N - df[t] + 0.5) / (df[t] + 0.5))
                score += idf * (f * (K1 + 1)) / (f + K1 * (1 - B + B * dl / avgdl))
            if score <= 0:
                continue
            coverage = matched / len(qset)
            conf = CONF_WEIGHT.get(c.get("confidence"), 0.3)
            fresh = 0.7 if self.is_stale(c) else 1.0
            used, failed = int(c.get("times_used", 0)), int(c.get("times_failed", 0))
            reliability = (used - failed + 1) / (used + 2)       # Laplace smoothing
            final = score * (0.5 + 0.5 * coverage) * conf * fresh * (0.5 + 0.5 * reliability)
            results.append({
                "id": c["id"], "topic": c.get("topic"), "type": c.get("type"),
                "confidence": c.get("confidence"), "stale": self.is_stale(c),
                "score": round(final, 4), "answer": c.get("answer"),
                "warning": self._warning(c),
            })
        results.sort(key=lambda r: -r["score"])
        return results[:n]

    def is_stale(self, c: dict) -> bool:
        d = parse_date(c.get("recheck_after"))
        return bool(d and d < today())

    def _warning(self, c: dict) -> str:
        w = []
        if c.get("confidence") in {"SINGLE SOURCE", "UNRESOLVED"}:
            w.append(f"confidence={c.get('confidence')}: flag before use")
        if self.is_stale(c):
            w.append(f"stale since {c.get('recheck_after')}: re-check before use")
        if c.get("last_result") == "failed":
            w.append("last real use FAILED")
        return "; ".join(w)

    # ---------- maintenance ----------
    def stale(self) -> list[dict]:
        return [{"id": c["id"], "topic": c.get("topic"), "recheck_after": c.get("recheck_after")}
                for c in self.all_cards() if "_broken" not in c and self.is_stale(c)]

    def check(self) -> dict:
        report = {"ok": 0, "problems": {}}
        for c in self.all_cards():
            cid = c.get("id", "?")
            if "_broken" in c:
                report["problems"][cid] = [f"invalid JSON: {c['_broken']}"]
                continue
            errs = self.validate(c)
            p = self.cards_dir / f"{cid}.json"
            if not p.exists():
                errs.append("file name does not match card id")
            dups = self.find_duplicates(c)
            if dups:
                errs.append("possible duplicate of " + ", ".join(i for i, _ in dups))
            if errs:
                report["problems"][cid] = errs
            else:
                report["ok"] += 1
        return report

    def stats(self) -> dict:
        cards = [c for c in self.all_cards() if "_broken" not in c]
        return {
            "total": len(cards),
            "by_type": dict(Counter(c.get("type") for c in cards)),
            "by_confidence": dict(Counter(c.get("confidence") for c in cards)),
            "stale": sum(self.is_stale(c) for c in cards),
            "failed_last_use": sum(c.get("last_result") == "failed" for c in cards),
            "most_used": sorted(((c["id"], c.get("times_used", 0)) for c in cards),
                                key=lambda x: -x[1])[:5],
        }

    # ---------- ingest from research report ----------
    def ingest(self, text: str, force: bool = False) -> list[str]:
        """Add every ```json card block found in a research report."""
        added, errors = [], []
        for block in re.findall(r"```json\s*(.*?)```", text, re.S):
            try:
                data = json.loads(block)
            except json.JSONDecodeError as e:
                errors.append(f"bad JSON block: {e}")
                continue
            for card in (data if isinstance(data, list) else [data]):
                if not isinstance(card, dict) or "topic" not in card:
                    continue
                try:
                    added.append(self.add(card, force=force)["id"])
                except KBError as e:
                    errors.append(f"{card.get('id') or card.get('topic')}: {e}")
        if errors:
            raise KBError(f"Added {added}. Problems:\n" + "\n".join(errors))
        return added


# --------------------------------------------------------------------------
# CLI
# --------------------------------------------------------------------------

def _parse_assignments(items: list[str]) -> dict:
    out = {}
    for it in items:
        if "=" not in it:
            raise KBError(f"Expected field=value, got '{it}'")
        k, v = it.split("=", 1)
        try:
            out[k.strip()] = json.loads(v)
        except json.JSONDecodeError:
            out[k.strip()] = v
    return out


def _read_input(src: str) -> str:
    return sys.stdin.read() if src == "-" else Path(src).read_text(encoding="utf-8")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Knowledge Base helper (Deep Research Module)")
    ap.add_argument("--root", default=os.environ.get("KB_ROOT", "knowledge"),
                    help="knowledge base folder (default: knowledge or $KB_ROOT)")
    sp = ap.add_subparsers(dest="cmd", required=True)

    sp.add_parser("init")
    a = sp.add_parser("add"); a.add_argument("file"); a.add_argument("--force", action="store_true")
    i = sp.add_parser("ingest"); i.add_argument("file"); i.add_argument("--force", action="store_true")
    s = sp.add_parser("search"); s.add_argument("query"); s.add_argument("-n", type=int, default=5)
    s.add_argument("--type"); s.add_argument("--tag"); s.add_argument("--min-confidence")
    s.add_argument("--exclude-stale", action="store_true"); s.add_argument("--json", action="store_true")
    g = sp.add_parser("get"); g.add_argument("id")
    u = sp.add_parser("used"); u.add_argument("id")
    u.add_argument("--result", required=True, choices=["worked", "failed"]); u.add_argument("--note", default="")
    up = sp.add_parser("update"); up.add_argument("id"); up.add_argument("changes", nargs="+")
    up.add_argument("--note", default="")
    sp.add_parser("stale"); sp.add_parser("check"); sp.add_parser("stats")
    d = sp.add_parser("delete"); d.add_argument("id")
    r = sp.add_parser("restore"); r.add_argument("id")

    args = ap.parse_args(argv)
    kb = KB(args.root)
    pj = lambda x: print(json.dumps(x, indent=2, ensure_ascii=False))

    try:
        if args.cmd == "init":
            kb.init(); print(f"Knowledge base ready at {kb.root}/")
        elif args.cmd == "add":
            c = kb.add(json.loads(_read_input(args.file)), force=args.force)
            print(f"Added '{c['id']}' (recheck after {c['recheck_after']})")
        elif args.cmd == "ingest":
            print("Added:", kb.ingest(_read_input(args.file), force=args.force))
        elif args.cmd == "search":
            hits = kb.search(args.query, n=args.n, type_=args.type, tag=args.tag,
                             min_confidence=args.min_confidence,
                             include_stale=not args.exclude_stale)
            if args.json:
                pj(hits)
            elif not hits:
                print("No matching card. -> Research needed (Deep Research Module, Part B).")
            else:
                for h in hits:
                    print(f"[{h['score']}] {h['id']}  ({h['type']}, {h['confidence']})")
                    print(f"    {h['topic']}")
                    print(f"    -> {h['answer']}")
                    if h["warning"]:
                        print(f"    !! {h['warning']}")
        elif args.cmd == "get":
            pj(kb.get(args.id))
        elif args.cmd == "used":
            c = kb.record_use(args.id, args.result, args.note)
            print(f"Recorded '{args.result}' for {c['id']} (confidence now {c['confidence']})")
        elif args.cmd == "update":
            c = kb.update(args.id, _parse_assignments(args.changes), args.note)
            print(f"Updated '{c['id']}'")
        elif args.cmd == "stale":
            st = kb.stale()
            pj(st) if st else print("No stale cards.")
        elif args.cmd == "check":
            rep = kb.check(); pj(rep)
            return 1 if rep["problems"] else 0
        elif args.cmd == "stats":
            pj(kb.stats())
        elif args.cmd == "delete":
            kb.delete(args.id); print(f"Moved '{args.id}' to trash.")
        elif args.cmd == "restore":
            kb.restore(args.id); print(f"Restored '{args.id}'.")
    except (KBError, FileNotFoundError, json.JSONDecodeError) as e:
        print(f"ERROR: {e}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("kb.py: kb.py - Knowledge Base helper for the Deep Research Module (Part D).")
        _s.exit(0)

    sys.exit(main())
