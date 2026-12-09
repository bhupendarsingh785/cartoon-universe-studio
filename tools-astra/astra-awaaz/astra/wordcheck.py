"""
wordcheck.py — banaye gaye episode ki har line ko ASR se 'suno' aur script se milao.

  python -m astra.wordcheck stories/kaali_haveli.story --params output/kaali_haveli_best_params.json

Har line ka CER (kitne % akshar galat samjhe gaye) + sabse kharaab lines ki list.
Dhyan: ASR (Whisper-small) khud bhi Hindi mein galti karta hai, to CER mein ASR ki galti bhi
shaamil hai. Isliye isko 'tulna' ke liye use karo: badlaav ke pehle vs baad.
"""
import argparse
import json
import os

import numpy as np

from .render import render_story, load_params, slug, ROOT
from .listener.deep import transcribe, cer
from .utils import SR


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("story")
    ap.add_argument("--params")
    ap.add_argument("--engine")
    ap.add_argument("--from-output", action="store_true",
                    help="dobara render mat karo: output/<naam>_dialogue.wav + _lines.json padho")
    a = ap.parse_args(argv)
    name = slug(os.path.splitext(os.path.basename(a.story))[0])
    if a.from_output:
        from .utils import load_audio
        from .script_parser import parse_story
        dia = load_audio(os.path.join(ROOT, "output", f"{name}_dialogue.wav")).mean(axis=1)
        lines = json.load(open(os.path.join(ROOT, "output", f"{name}_lines.json"), encoding="utf-8"))
        meta = parse_story(a.story)[0]
    else:
        mix, stems, mx, meta, _ = render_story(a.story, load_params(a.params), a.engine, quiet=True)
        dia = stems["dialogue"].mean(axis=1)
        lines = mx.lines
    rows = []
    for l in lines:
        seg = dia[int(l["start"] * SR): int((l["end"] + 0.3) * SR)]
        hyp = transcribe(seg)
        if hyp is None:
            raise SystemExit("ASR nahi mila: pip install sherpa-onnx (ya onnx-asr)")
        c = cer(l["text"], hyp)
        rows.append({"id": l["id"], "speaker": l["speaker"], "cer": c, "text": l["text"], "heard": hyp})
        print(f"  {l['id']} {l['speaker']:<10} CER {c:.2f}  | {hyp[:60]}")
    # akshar-ginti ke wazan se (corpus CER): 'आह!' jaisi 2 akshar ki line poore naap ko na bigaade
    from .listener.deep import normalize_hi
    nch = [max(1, len(normalize_hi(r["text"]).replace(" ", ""))) for r in rows]
    avg = float(np.sum([r["cer"] * n for r, n in zip(rows, nch)]) / np.sum(nch))
    by = {}
    for r in rows:
        by.setdefault(r["speaker"], []).append(r["cer"])
    print(f"\n{meta['title']}: CER (akshar-wazan) {avg:.3f}")
    for s, v in sorted(by.items(), key=lambda kv: -np.mean(kv[1])):
        print(f"  {s:<10} {np.mean(v):.2f}  ({len(v)} lines)")
    out = os.path.join(ROOT, "output", f"{slug(os.path.splitext(os.path.basename(a.story))[0])}_wordcheck.json")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    json.dump({"avg_cer": avg, "lines": rows}, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return avg


if __name__ == "__main__":
    main()
