#!/usr/bin/env python3
"""Wikimedia Commons se CC0/PD awaaz — license pehle jaancho, phir download."""
import json, urllib.parse, urllib.request
from pathlib import Path

OUT = Path("assets/sounds"); OUT.mkdir(parents=True, exist_ok=True)
MAN = OUT / "manifest.json"
API = "https://commons.wikimedia.org/w/api.php"
UA = {"User-Agent": "cartoon-universe-studio/1.0 (educational)"}

QUERIES = {
  "rain": ["rain sound", "rainfall audio", "rain on leaves"],
  "thunder": ["thunder sound", "thunderstorm audio"],
  "wind": ["wind sound", "wind audio"],
  "river": ["river sound", "stream audio", "water flowing"],
  "birds": ["birds chirping audio", "bird song"],
  "crickets": ["crickets sound", "cicada audio"],
  "fire": ["fire crackling", "campfire audio"],
  "footsteps": ["footsteps sound", "walking audio"],
  "bell": ["temple bell india", "ghanta temple", "church bell recording"],
  "rain2": ["rainfall recording", "rain ambience", "monsoon rain sound"],
  "village": ["market ambience", "village sound"],
}

# CC-BY chalti hai (credit do to commercial bhi theek). CC-BY-SA / NC / ND nahi.
OK_LIC = ["cc0", "public domain", "no restrictions", "cc-zero", "cc by 2.0", "cc by 3.0", "cc by 4.0"]
BAD_LIC = ["sa", "nc", "nd", "-sa", "by-sa"]

def api(params):
    params.update({"format": "json", "origin": "*"})
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode())

def search(q, n=20):
    """ek hi call me title + license + url"""
    try:
        d = api({"action": "query", "generator": "search",
                 "gsrsearch": f"{q} filetype:audio", "gsrnamespace": "6",
                 "gsrlimit": str(n), "prop": "imageinfo",
                 "iiprop": "url|size|extmetadata|mime"})
        out = []
        for _, p in d.get("query", {}).get("pages", {}).items():
            ii = (p.get("imageinfo") or [None])[0]
            if not ii:
                continue
            md = ii.get("extmetadata", {})
            out.append({
                "title": p["title"], "url": ii["url"], "size": ii.get("size", 0),
                "license": (md.get("LicenseShortName", {}).get("value") or "").lower(),
                "artist": (md.get("Artist", {}).get("value") or "")[:80],
            })
        out.sort(key=lambda x: x["size"])
        return out
    except Exception as e:
        print("  api:", str(e)[:60])
        return []

def info(title):
    try:
        d = api({"action": "query", "titles": title, "prop": "imageinfo",
                 "iiprop": "url|size|extmetadata|mime"})
        pages = d.get("query", {}).get("pages", {})
        for _, p in pages.items():
            ii = (p.get("imageinfo") or [None])[0]
            if not ii:
                return None
            md = ii.get("extmetadata", {})
            lic = (md.get("LicenseShortName", {}).get("value", "") or "").lower()
            return {"url": ii["url"], "size": ii.get("size", 0),
                    "mime": ii.get("mime", ""), "license": lic,
                    "artist": md.get("Artist", {}).get("value", "")[:80],
                    "desc": md.get("ImageDescription", {}).get("value", "")[:90]}
    except Exception:
        return None
    return None

def good(lic):
    if any(b in lic for b in BAD_LIC):
        return False
    return any(k in lic for k in OK_LIC)

def download(url, dest):
    try:
        req = urllib.request.Request(url, headers=UA)
        with urllib.request.urlopen(req, timeout=90) as r:
            data = r.read()
        if len(data) < 20_000:
            return False
        dest.write_bytes(data)
        return True
    except Exception as e:
        print("   dl:", str(e)[:50])
        return False

def main():
    man = json.loads(MAN.read_text()) if MAN.exists() else {}
    for key, qs in QUERIES.items():
        if key in man and (OUT / man[key]["file"]).exists():
            print(f"{key}: hai"); continue
        print(f"\n[{key}]")
        got = False
        for q in qs:
            for inf in search(q):
                title = inf["title"]
                if inf["size"] < 40_000 or inf["size"] > 12_000_000:
                    continue
                if not good(inf["license"]):
                    print(f"  skip {inf['license'][:24]:24} {title[:44]}")
                    continue
                bad_brand = ["taco", "bell bong", "nokia", "iphone", "windows", "mcdonald"]
                if any(b in title.lower() for b in bad_brand):
                    print(f"  skip brand: {title[:44]}")
                    continue
                clean = urllib.parse.unquote(inf["url"]).split("?")[0]
                ext = Path(clean).suffix.lower()
                if ext not in (".ogg", ".wav", ".mp3", ".flac", ".oga"):
                    continue
                dest = OUT / f"{key}{ext}"
                print(f"  try {title[:50]} [{inf['license']}]")
                if download(inf["url"], dest):
                    man[key] = {"file": dest.name, "bytes": dest.stat().st_size,
                                "source": "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_")),
                                "license": inf["license"], "title": title[:90],
                                "artist": inf["artist"]}
                    print(f"  ✓ {dest.name} {dest.stat().st_size//1024} KB")
                    got = True
                    break
            if got:
                break
        if not got:
            print("  ✗ nahi mila")
    MAN.write_text(json.dumps(man, ensure_ascii=False, indent=1))
    # attribution file — CC-BY ke liye zaroori
    lines = ["# Awaaz ka credit (attribution)", "",
             "CC-BY wali awaaz ke liye yeh credit video description me daalna **zaroori** hai.", ""]
    for k, v in man.items():
        lines.append(f"- **{k}** — {v.get('title','')}  ")
        lines.append(f"  {v.get('artist','') or 'unknown'} · {v['license']} · {v['source']}")
    (OUT / "ATTRIBUTION.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"\nkul: {len(man)} | ATTRIBUTION.md bana")

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("collect_commons.py: Wikimedia Commons se CC0/PD awaaz — license pehle jaancho, phir downlo")
        _s.exit(0)

    main()
