"""
render.py — poora episode banana.

  python -m astra.render stories/kaali_raat_ep1.story
  python -m astra.render stories/kaali_raat_ep1.story --engine dummy --candidates 3
  python -m astra.render stories/kaali_raat_ep1.story --params output/best_params.json --mp3 --stems
  python -m astra.render stories/kaali_raat_ep1.story --script-only

render_story() ko improve.py bhi baar-baar bulata hai (alag params ke saath).
"""
import argparse
import json
import os
import re
import time

import yaml

from .script_parser import parse_story
from .mixer import Mixer, DEFAULT_PARAMS
from .utils import SR, save_wav, save_mp3

ROOT = os.path.dirname(os.path.dirname(__file__))


def load_yaml(path):
    with open(path, encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def load_params(path=None):
    """config/mix.yaml (agar hai) + optional JSON/YAML override."""
    P = dict(DEFAULT_PARAMS)
    base = os.path.join(ROOT, "config", "mix.yaml")
    if os.path.exists(base):
        P.update(load_yaml(base) or {})
    if path:
        P.update(json.load(open(path)) if path.endswith(".json") else load_yaml(path))
    return P


def slug(s):
    return re.sub(r"[^\w]+", "_", s, flags=re.UNICODE).strip("_").lower() or "episode"


def write_recording_list(meta, events, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(f"# {meta['title']} — recording list\n")
        f.write("# File ka naam = ID. Jaise recordings/MEERA/L004.wav ya recordings/L004.wav\n\n")
        for ev in events:
            if ev["type"] == "line":
                how = ", ".join(x for x in (ev["emotion"], ev["style"] or "") if x and x != "normal")
                f.write(f"{ev['id']}  {ev['speaker']:<10} {('(' + how + ')') if how else '':<16} {ev['text']}\n")


def direct(events, voices, locations, engine=None, memory=None, log=print, use_llm=True):
    """
    Render se pehle 'dimaag' ka kaam (brain/director.py):
      1. lint: galat SFX/jagah/kirdaar pakdo. Galat SFX hata do (crash nahi).
      2. auto-cast: jinki aawaz nahi, unhe alag aawaz.
      3. har line: bhaav + intensity (kai sources ka vote) + phrases (ruk, sur, saans).
    """
    from .brain import director
    from .sfx import known
    errors, warns = director.lint(events, voices, locations, known)
    for w in warns:
        log(f"  [jaanch] {w}")
    if errors:
        raise SystemExit("Kahani mein galti: " + "; ".join(errors))
    clean = []
    for ev in events:
        if ev["type"] == "sfx" and not known(ev["name"]):
            continue
        if ev["type"] in ("amb", "music"):
            ev = dict(ev, names=[n for n in ev["names"] if known(n)])
        clean.append(ev)
    prev = None
    for ev in clean:
        if ev["type"] != "line":
            continue
        if ev["speaker"] not in voices:
            voices[ev["speaker"]] = director.auto_cast(ev["speaker"], voices,
                                                       engine or voices.get("DEFAULT", {}).get("engine", "kokoro"))
            log(f"  [auto-cast] {ev['speaker']}: pitch {voices[ev['speaker']]['pitch']}, "
                f"formant {voices[ev['speaker']]['formant']} ({director.guess_gender(ev['speaker'])})")
        d = director.decide(ev, prev, use_llm=use_llm, memory=memory)
        ev["emotion"], ev["intensity"], ev["decided_by"] = d["emotion"], d["intensity"], d["source"]
        ev["votes"] = d["votes"]
        ev["phrases"] = director.phrases(ev["text"], ev["emotion"])
        prev = d
    return clean


def render_story(story, params=None, engine=None, voices_path=None, locations_path=None, quiet=False,
                 memory=None):
    voices = load_yaml(voices_path or os.path.join(ROOT, "config", "voices.yaml"))
    locations = load_yaml(locations_path or os.path.join(ROOT, "config", "locations.yaml"))
    meta, events = parse_story(story)
    log = (lambda *a: None) if quiet else print
    events = direct(events, voices, locations, engine, memory, log)
    mx = Mixer(voices, locations, gap=meta["gap"], engine_override=engine,
               params=params, log=log, memory=memory)
    mx.run(events)
    mix, stems = mx.master()
    return mix, stems, mx, meta, events


def main(argv=None):
    ap = argparse.ArgumentParser(description="ASTRA Awaaz — Hindi audio drama renderer")
    ap.add_argument("story")
    ap.add_argument("--engine", help="sab kirdaaron ke liye ek engine (kokoro/pocket/parler/espeak/dummy)")
    ap.add_argument("--voices")
    ap.add_argument("--locations")
    ap.add_argument("--params", help="params JSON/YAML (jaise improve.py ka best_params.json)")
    ap.add_argument("--candidates", type=int, help="har line ke kitne version (best-of-N)")
    ap.add_argument("--out", default=os.path.join(ROOT, "output"))
    ap.add_argument("--stems", action="store_true")
    ap.add_argument("--mp3", action="store_true")
    ap.add_argument("--script-only", action="store_true")
    ap.add_argument("--listen", action="store_true", help="banne ke baad apne aap sun kar report do")
    a = ap.parse_args(argv)

    t0 = time.time()
    P = load_params(a.params)
    if a.candidates:
        P["candidates"] = a.candidates
    meta, events = parse_story(a.story)
    name = slug(os.path.splitext(os.path.basename(a.story))[0])
    print(f"== {meta['title']} ==  ({sum(e['type'] == 'line' for e in events)} lines, "
          f"{sum(e['type'] == 'sfx' for e in events)} sfx)")
    write_recording_list(meta, events, os.path.join(ROOT, "recordings", f"{name}_lines.txt"))
    if a.script_only:
        return

    from .brain.memory import Memory
    mem = Memory()
    mix, stems, mx, meta, events = render_story(a.story, P, a.engine, a.voices, a.locations, memory=mem)
    mem.save()
    os.makedirs(a.out, exist_ok=True)
    wav = os.path.join(a.out, f"{name}.wav")
    save_wav(wav, mix)
    with open(os.path.join(a.out, f"{name}_lines.json"), "w", encoding="utf-8") as f:
        json.dump(mx.lines, f, ensure_ascii=False, indent=1)
    print(f"\nTAIYAAR: {wav}  ({len(mix)/SR/60:.1f} min)")
    if a.mp3 and save_mp3(wav, wav[:-4] + ".mp3"):
        print(f"mp3: {wav[:-4]}.mp3")
    if a.stems:
        for k, v in stems.items():
            save_wav(os.path.join(a.out, f"{name}_{k}.wav"), v)
    print(f"engines: {mx.used_engines}   samay: {time.time()-t0:.0f}s")
    if a.listen:
        from .listener.features import analyze
        from .listener.critic import report_hinglish
        print()
        print(report_hinglish(analyze(mix, stems=stems, lines=mx.lines), title=f"{name} — khud suna"))


if __name__ == "__main__":
    main()
