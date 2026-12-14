#!/usr/bin/env python3
"""Open-source (CC) awaaz collect karo archive.org se.

Har file ke saath license + source manifest me likha jaata hai.
Sirf CC / public-domain hi liye jaate hain.
"""
import json, os, subprocess, sys, urllib.parse, urllib.request
from pathlib import Path

OUT = Path("assets/sounds")
OUT.mkdir(parents=True, exist_ok=True)
MAN = OUT / "manifest.json"

WANTED = {
    "rain":       ["rainfall", "rain recording", "rain noise"],
    "rain_heavy": ["downpour", "monsoon rain"],
    "thunder":    ["thunderclap", "thunder rumble"],
    "wind":       ["wind ambience", "howling wind", "wind blowing trees"],
    "fire":       ["fire crackling", "campfire sound"],
    "crickets":   ["crickets chirping", "cricket insect sound", "night insects"],
    "birds":      ["birds chirping", "bird song forest", "sparrows chirping"],
    "river":      ["river ambience", "stream recording", "water flowing"],
    "village":    ["village ambience india", "market crowd"],
    "footsteps":  ["footsteps", "walking on gravel"],
    "bell":       ["temple bell", "ghanta", "singing bowl"],
}

def api(url):
    req = urllib.request.Request(url, headers={"User-Agent": "cartoon-universe-studio/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode())

def search(q, rows=6):
    qq = f"({q}) AND mediatype:audio AND licenseurl:(*publicdomain* OR *publicdomain%2Fmark* OR *zero*)"
    url = ("https://archive.org/advancedsearch.php?q=" + urllib.parse.quote(qq)
           + "&fl[]=identifier&fl[]=title&fl[]=licenseurl&rows=%d&output=json" % rows)
    try:
        d = api(url)
        return d["response"]["docs"]
    except Exception as e:
        print("  search fail:", e)
        return []

def files_of(ident):
    try:
        d = api(f"https://archive.org/metadata/{ident}")
        return d.get("files", []), d.get("metadata", {})
    except Exception:
        return [], {}

# har category ke liye zaroori shabd — warna reject
MUST = {
  "rain": ["rain", "barish", "shower"],
  "rain_heavy": ["rain", "storm", "thunder"],
  "thunder": ["thunder", "lightning", "storm"],
  "wind": ["wind", "breeze", "gust", "howl"],
  "fire": ["fire", "campfire", "crackl", "flame"],
  "crickets": ["cricket", "insect", "katydid", "cicada"],
  "birds": ["bird", "chirp", "sparrow", "robin", "finch"],
  "river": ["river", "stream", "water", "creek"],
  "village": ["village", "market", "crowd", "bazaar", "ambience"],
  "footsteps": ["footstep", "walk", "step", "gravel"],
  "bell": ["bell", "temple", "ghanta", "chime"],
}
BAD = ["shootout", "gun", "war", "music", "song", "album", "opening", "theme",
       "symphony", "orchestra", "band", "vocal", "choir", "piano", "guitar", "epic"]


def pick(files, key):
    """sirf woh file jisme category ka shabd ho aur music na ho"""
    ok_words = MUST.get(key, [])
    cands = []
    for f in files:
        n = f.get("name", "")
        low = n.lower()
        if not low.endswith((".mp3", ".ogg", ".wav")):
            continue
        if any(b in low for b in BAD):
            continue
        if low.endswith((".ogg",)) and "aporee" not in low:
            pass
        if not any(w in low for w in ok_words):
            continue
        try:
            sz = int(f.get("size", 0))
        except Exception:
            sz = 0
        if sz < 120_000 or sz > 10_000_000:
            continue
        cands.append((sz, n))
    cands.sort()
    return cands[0][1] if cands else None

def download(ident, name, dest):
    url = f"https://archive.org/download/{ident}/{urllib.parse.quote(name)}"
    req = urllib.request.Request(url, headers={"User-Agent": "cartoon-universe-studio/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            data = r.read()
        if len(data) < 20_000:
            return False
        dest.write_bytes(data)
        return True
    except Exception as e:
        print("   dl fail:", str(e)[:60])
        return False

def main():
    man = json.loads(MAN.read_text()) if MAN.exists() else {}
    for key, queries in WANTED.items():
        if key in man and (OUT / man[key]["file"]).exists():
            print(f"{key}: pehle se hai")
            continue
        print(f"\n[{key}]")
        got = False
        for q in queries:
            for doc in search(q):
                ident = doc.get("identifier")
                files, meta = files_of(ident)
                title = str(doc.get("title", "")).lower()
                if any(b in title for b in BAD) and not any(w in title for w in MUST.get(key, [])):
                    continue
                name = pick(files, key)
                if not name:
                    continue
                ext = Path(name).suffix
                dest = OUT / f"{key}{ext}"
                print(f"  try {ident} / {name[:50]}")
                lic = (doc.get("licenseurl") or meta.get("licenseurl") or "").lower()
                if "nc" in lic or "nd" in lic or "by-sa" in lic:
                    print(f"   skip (license {lic[:40]})")
                    continue
                if download(ident, name, dest):
                    man[key] = {
                        "file": dest.name, "bytes": dest.stat().st_size,
                        "source": f"https://archive.org/details/{ident}",
                        "license": doc.get("licenseurl") or meta.get("licenseurl") or "check-source",
                        "title": str(doc.get("title"))[:90],
                    }
                    print(f"  ✓ {dest.name} {dest.stat().st_size//1024} KB")
                    got = True
                    break
            if got:
                break
        if not got:
            print("  ✗ nahi mila")
    MAN.write_text(json.dumps(man, ensure_ascii=False, indent=1))
    print(f"\nkul: {len(man)} awaaz")

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("collect_sounds.py: Open-source (CC) awaaz collect karo archive.org se.")
        _s.exit(0)

    main()
