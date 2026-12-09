"""
critic.py — sune hue numbers ko 'samajh' mein badalna: kya achha, kya kharaab, kya badlein.

  DEFAULT_TARGET     : audio drama ke liye shuruaati lakshya (bina reference ke)
  build_profile()    : reference audio(s) se lakshya seekhna (jaise koi pasandeeda kahani)
  score()            : 0-100 number + har cheez ka alag number
  critique()         : kamiyaan Hinglish mein + har kami ka 'fix' (kaunsa param, kitna)

Profile kya seekhta hai: loudness, dialogue vs background, rukne ka andaaz, bolne ki speed,
pitch ki zindagi, gunj, chamak, stereo. Kahani ke shabd ya aawaz copy nahi hoti — sirf naap.
"""
import json

import numpy as np

# metric: (target, tolerance, weight, Hinglish naam)
DEFAULT_TARGET = {
    "lufs":            (-16.0, 1.5, 1.0, "loudness"),
    "peak_db":         (-1.0, 0.8, 0.5, "peak"),
    "clip_pct":        (0.0, 0.01, 2.0, "clipping"),
    "clicks_per_min":  (0.0, 2.0, 1.0, "click/tik"),
    "speech_to_bg_db": (16.0, 4.0, 2.0, "dialogue vs background"),
    "pause_median":    (0.55, 0.25, 1.5, "ruk (andaaza)"),
    "line_gap_median": (0.5, 0.22, 1.5, "lines ke beech gap"),
    "pause_long_pct":  (8.0, 10.0, 1.0, "lambi chuppi"),
    "syl_rate":        (4.8, 1.0, 1.5, "bolne ki speed"),
    "f0_var_st":       (2.6, 0.9, 2.0, "aawaz mein utaar-chadhaav"),
    "tilt_db":         (-14.0, 6.0, 0.8, "aawaz ki chamak"),
    "rt60_est":        (0.7, 0.45, 1.0, "gunj"),
    "stereo_width":    (0.3, 0.2, 0.7, "stereo chaudaai"),
    "sfx_over_speech_db": (-8.0, 4.0, 1.2, "bolte waqt SFX"),
}

# Kami -> kaunsa mix param badle. sign: metric lakshya se UPAR ho to param kis taraf jaaye (+1 badhe, -1 ghate).
# step: 1 tolerance ke fark par kitna badlaav.
FIXES = {
    "speech_to_bg_db": [("bg_gain_db", +1, 3.0), ("duck_amb", -1, 1.5)],
    "pause_median":    [("gap_scale", -1, 0.2)],
    "pause_long_pct":  [("gap_scale", -1, 0.1)],
    "syl_rate":        [("speed_scale", -1, 0.07)],
    "rt60_est":        [("rt_scale", -1, 0.2), ("reverb_wet_db", -1, 1.5)],
    "line_gap_median": [("gap_scale", -1, 0.25)],
    "tilt_db":         [("presence_db", -1, 1.5), ("treble_db", -1, 1.0)],
    "stereo_width":    [("pan_spread", -1, 0.25)],
    "f0_var_st":       [("realism", -1, 0.15), ("candidates", -1, 1.0), ("expressive_bias", -1, 0.25)],
    "clicks_per_min":  [("fade_ms", +1, 5.0)],
    "sfx_over_speech_db": [("sfx_gain_db", -1, 2.5)],
}

LIMITS = {
    "bg_gain_db": (-15, 8), "duck_amb": (2, 15), "gap_scale": (0.4, 2.5),
    "speed_scale": (0.8, 1.2), "reverb_wet_db": (-12, 8), "presence_db": (-4, 6),
    "treble_db": (-5, 5), "pan_spread": (0.3, 1.4), "candidates": (1, 6),
    "expressive_bias": (0.0, 1.0), "fade_ms": (5, 60), "sfx_gain_db": (-15, 6),
    "rt_scale": (0.4, 1.6), "realism": (0.3, 1.5),
}

ADVICE = {
    ("speech_to_bg_db", "low"): "Background dialogue ko dabaa raha hai. Hawa/music dheema karo.",
    ("speech_to_bg_db", "high"): "Background bahut halka hai, scene khaali lagta hai. Hawa/jhingur thoda upar.",
    ("pause_median", "high"): "Lines ke beech zyada ruk rahe hain, kahani dheeli lagti hai.",
    ("line_gap_median", "high"): "Lines ke beech gap lamba hai, kahani dheeli lagti hai.",
    ("line_gap_median", "low"): "Lines ek doosre par chadh rahi hain, saans lene ki jagah nahi.",
    ("pause_median", "low"): "Lines ek doosre par chadh rahi hain, saans lene ki jagah nahi.",
    ("pause_long_pct", "high"): "Bahut lambi chuppiyan hain (2s+). Sunne wala bore ho sakta hai.",
    ("syl_rate", "high"): "Kirdaar bahut tez bol rahe hain.",
    ("syl_rate", "low"): "Kirdaar bahut dheere bol rahe hain, robot jaisa lagta hai.",
    ("f0_var_st", "low"): "Aawaz sapaat hai (monotone). TTS ki sabse badi pehchaan. Emotion tags badhao, "
                          "zyada candidates banao, ya sabse zaroori lines khud record karo.",
    ("f0_var_st", "high"): "Pitch bahut uchhal rahi hai, natak jaisa lag raha hai.",
    ("tilt_db", "low"): "Aawaz dabi-dabi (muffled) hai. Presence/treble badhao.",
    ("tilt_db", "high"): "Aawaz chubhti hai (harsh). Treble kam karo.",
    ("rt60_est", "high"): "Gunj zyada hai, shabd dhundhle ho rahe hain.",
    ("rt60_est", "low"): "Aawaz bilkul sukhi hai, jaise studio mein; jagah ka ehsaas nahi.",
    ("stereo_width", "low"): "Sab beech se aa raha hai. Kirdaaron ko baayein/daayein phailao.",
    ("stereo_width", "high"): "Stereo bahut faila hai, headphone mein ajeeb lagega.",
    ("lufs", "low"): "Episode dheema hai.", ("lufs", "high"): "Episode bahut tez hai.",
    ("clip_pct", "high"): "Clipping (phati aawaz) hai!",
    ("clicks_per_min", "high"): "Tik/click ki aawazein hain (jodon par). Fade lamba karo.",
    ("peak_db", "high"): "Peak bahut upar hai.",
    ("sfx_over_speech_db", "high"): "SFX dialogue ke upar chadh rahe hain, shabd dab rahe hain.",
    ("sfx_over_speech_db", "low"): "SFX bahut dheeme hain, scene mein jaan nahi.",
}


def build_profile(analyses, min_tol=None):
    """Kai reference analysis (ya tukdon) se lakshya: median + phailaav."""
    prof = {}
    for k, (t, tol, w, name) in DEFAULT_TARGET.items():
        vals = [a[k] for a in analyses if a.get(k) is not None]
        if len(vals) == 0:
            prof[k] = (t, tol, w, name)
            continue
        med = float(np.median(vals))
        iqr = float(np.percentile(vals, 75) - np.percentile(vals, 25)) if len(vals) > 3 else 0
        prof[k] = (round(med, 3), round(max(tol * 0.6, iqr / 1.35), 3), w, name)
    return prof


def save_profile(prof, path, meta=None):
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"meta": meta or {}, "target": prof}, f, ensure_ascii=False, indent=2)


def load_profile(path):
    if not path:
        return dict(DEFAULT_TARGET)
    with open(path, encoding="utf-8") as f:
        d = json.load(f)
    prof = {k: tuple(v) for k, v in d["target"].items()}
    for k, v in DEFAULT_TARGET.items():
        prof.setdefault(k, v)
    return prof


def _metric_score(val, t, tol):
    """1 tolerance tak ~100, phir tez girta hai."""
    z = abs(val - t) / max(tol, 1e-9)
    return float(100 * np.exp(-0.5 * max(0.0, z - 0.5) ** 2))


def _skip(analysis, k):
    return k == "pause_median" and "line_gap_median" in analysis


def score(analysis, target=None):
    target = target or DEFAULT_TARGET
    parts, wsum, tot = {}, 0.0, 0.0
    for k, (t, tol, w, _) in target.items():
        v = analysis.get(k)
        if v is None or _skip(analysis, k):
            continue
        if k in ("clip_pct", "clicks_per_min", "pause_long_pct", "peak_db", "sfx_over_speech_db") and v <= t:
            s = 100.0          # in metrics mein 'kam' hamesha achha hai
        else:
            s = _metric_score(v, t, tol)
        parts[k] = round(s, 1)
        tot += s * w
        wsum += w
    return round(tot / max(wsum, 1e-9), 1), parts


def critique(analysis, target=None, params=None):
    """
    Returns (issues, new_params).
    issue = {metric, value, target, side, severity, advice}
    """
    target = target or DEFAULT_TARGET
    params = dict(params or {})
    issues = []
    for k, (t, tol, w, name) in target.items():
        v = analysis.get(k)
        if v is None or _skip(analysis, k):
            continue
        if k in ("clip_pct", "clicks_per_min", "pause_long_pct", "peak_db", "sfx_over_speech_db") and v <= t:
            continue
        z = (v - t) / max(tol, 1e-9)
        if abs(z) < 0.75:
            continue
        side = "high" if z > 0 else "low"
        issues.append({"metric": k, "name": name, "value": v, "target": t,
                       "side": side, "severity": round(abs(z) * w, 2),
                       "advice": ADVICE.get((k, side), f"{name} lakshya se {'upar' if z > 0 else 'neeche'}")})
        for p, sign, step in FIXES.get(k, []):
            if p not in params:
                continue
            delta = sign * step * np.clip(z, -3, 3) if p not in ("candidates", "expressive_bias") \
                else (step * min(3, abs(z)) if side == "low" else -step)
            if p in ("gap_scale", "speed_scale", "pan_spread"):
                new = params[p] * (1 + delta)
            else:
                new = params[p] + delta
            lo, hi = LIMITS.get(p, (-1e9, 1e9))
            new = float(np.clip(new, lo, hi))
            params[p] = round(int(round(new)) if p == "candidates" else new, 3)
    issues.sort(key=lambda i: -i["severity"])
    return issues, params


def report_hinglish(analysis, target=None, title="Audio report"):
    total, parts = score(analysis, target)
    issues, _ = critique(analysis, target, {})
    lines = [f"== {title} ==", f"Kul score: {total}/100", ""]
    if not issues:
        lines.append("Koi badi kami nahi mili. Lakshya ke kareeb hai.")
    for i in issues:
        lines.append(f"- [{i['severity']:.1f}] {i['name']}: {i['value']} (lakshya {i['target']}). {i['advice']}")
    lines.append("")
    lines.append("Har cheez ka score: " + ", ".join(f"{k}={v:.0f}" for k, v in parts.items()))
    return "\n".join(lines)
