"""
judge.py — ek line ke kai 'candidates' mein se sabse achha chunna (best-of-N).

TTS har baar thoda alag bolta hai. Hum ek line 2-6 baar banwaate hain aur ye judge
har candidate ko number deta hai:

  sahi shabd   : ASR (IndicConformer) se sunkar script se milao -> CER      [deep, optional]
  quality      : UTMOS MOS 1-5                                             [deep, optional]
  zindagi      : pitch utaar-chadhaav emotion ke hisaab se sahi?          [numpy, hamesha]
  speed        : akshar/sec sahi range mein?                              [numpy, hamesha]
  pehchaan     : kirdaar ki pichhli lines jaisi aawaz? (consistency)      [numpy, hamesha]
  kharaabi     : clipping, ajeeb lambi chuppi, khaali output              [numpy, hamesha]

Isse 'ek baar mein jo aaya wahi' ki jagah 'jo sabse achha suna' milta hai.
"""
import numpy as np

from ..utils import SR, to_mono, resample
from .features import f0_yin, voice_embedding, embedding_distance, FS
from . import deep

# emotion -> pitch utaar-chadhaav ka lakshya (semitone std)
F0_TARGET = {"normal": 2.2, "scared": 3.2, "angry": 3.0, "shout": 3.4, "sad": 1.6,
             "weak": 1.4, "mysterious": 1.8, "happy": 3.0, "evil_laugh": 2.6}


def line_metrics(x, sr=SR):
    y = resample(to_mono(x), sr, FS)
    f0 = f0_yin(y)
    v = f0[f0 > 0]
    m = {"dur": len(y) / FS, "clip": float(np.mean(np.abs(x) > 0.995))}
    # bolne ka asli samay: jaan-boojh kar daale ruk (phrases ke beech) speed mein na gine jaayein
    fr = y[: len(y) // 160 * 160].reshape(-1, 160)
    e = np.sqrt((fr ** 2).mean(axis=1))
    m["active"] = float((e > e.max() * 0.05).sum() * 0.01) if len(e) else m["dur"]
    if len(v) > 20:
        q1, q3 = np.percentile(12 * np.log2(v / np.median(v)), [25, 75])
        m["f0_var"] = float((q3 - q1) / 1.349)        # robust std
    else:
        m["f0_var"] = 0.0
    m["voiced"] = float(len(v) / max(1, len(f0)))
    return m


def judge(x, text, emotion="normal", anchor=None, expressive_bias=0.5, use_deep=True):
    """Returns (score 0-100, details). Zyada = behtar."""
    d = line_metrics(x)
    n_chars = max(1, len(text.replace(" ", "")))
    cps = n_chars / max(d["active"], 1e-3)        # Hindi: ~10-16 akshar/sec (sirf bolne ka samay)
    s_speed = float(np.exp(-0.5 * ((cps - 13) / 4.5) ** 2))
    tgt = F0_TARGET.get(emotion, 2.2) * (0.8 + 0.4 * expressive_bias)
    s_life = float(np.exp(-0.5 * ((d["f0_var"] - tgt) / 1.0) ** 2))
    s_clean = 1.0 - min(1.0, d["clip"] * 200) - (0.5 if d["voiced"] < 0.15 else 0)
    parts = {"speed": s_speed, "life": s_life, "clean": max(0.0, s_clean)}
    weights = {"speed": 1.0, "life": 1.0 + expressive_bias, "clean": 1.5}
    emb = voice_embedding(x)
    if anchor is not None:
        parts["same_voice"] = float(np.exp(-embedding_distance(emb, anchor) / 1.5))
        weights["same_voice"] = 1.2
    if use_deep:
        hyp = deep.transcribe(x)
        if hyp is not None:
            c = deep.cer(text, hyp)
            parts["words"] = max(0.0, 1 - 2.5 * c)      # 10% CER -> 0.75, 40% -> 0
            weights["words"] = 3.0                      # sahi shabd sabse zaroori
            d["asr"], d["cer"] = hyp, c
        q = deep.mos(x)
        if q is not None:
            parts["mos"] = float(np.clip((q - 1.5) / 3.0, 0, 1))
            weights["mos"] = 2.0
            d["mos"] = q
    total = sum(parts[k] * weights[k] for k in parts) / sum(weights[k] for k in parts)
    d.update({k: round(v, 3) for k, v in parts.items()})
    return round(100 * total, 1), d, emb


def pick_best(candidates, text, emotion, anchor=None, expressive_bias=0.5, use_deep=True):
    """candidates: [(audio, tag), ...] -> (best_index, [scores], best_details, best_emb)"""
    results = [judge(a, text, emotion, anchor, expressive_bias, use_deep) for a, _ in candidates]
    best = int(np.argmax([r[0] for r in results]))
    return best, [r[0] for r in results], results[best][1], results[best][2]
