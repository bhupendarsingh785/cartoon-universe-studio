"""
verify.py — har maang ko NUMBER se jaanchna. Andaaze se 'ho gaya' nahi.

  python -m tests.verify            # sab
  python -m tests.verify --quick    # lambe tests (self-correction) chhod kar

Report: output/VERIFY_REPORT.md (PASS/FAIL + naapi gayi value + seema)
Dhyan: ye tests 'dummy' aawaz par chalte hain (yahan asli TTS model nahi). Ye system ke
HISSON ki sahi-galti jaanchte hain; asli aawaz kitni insaani lagti hai, ye sirf asli
model + insaani kaan se pata chalega.
"""
import argparse
import json
import os
import shutil
import sys
import tempfile
import time

import numpy as np
import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from astra.utils import SR, resample                       # noqa: E402
from astra.listener.features import f0_yin, analyze, voice_embedding, embedding_distance  # noqa: E402

RESULTS = []


def check(group, name, value, ok, limit):
    RESULTS.append({"group": group, "name": name, "value": value, "ok": bool(ok), "limit": limit})
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}: {value}  (seema: {limit})")


def tone(sec=2.0, f0=140, var=0.0):
    t = np.arange(int(SR * sec)) / SR
    f = f0 * 2 ** (var * np.sin(2 * np.pi * 0.7 * t) / 12)
    ph = 2 * np.pi * np.cumsum(f) / SR
    v = sum(a * np.sin(k * ph) for k, a in enumerate((1, .6, .4, .3, .2, .1), 1))
    return (v * np.abs(np.sin(np.pi * 4 * t)) ** 0.6 * 0.2).astype(np.float32) if var else (v * 0.2).astype(np.float32)


def f0s(x):
    f = f0_yin(resample(x, SR, 16000))
    return f[f > 0]


# ------------------------------------------------------------ 1. kai aawazein
def test_voices():
    print("\n1. KAI ALAG AAWAZEIN")
    from astra import cast
    tmp = tempfile.mktemp(suffix=".yaml")
    t0 = time.time()
    cast.main(["--n", "16", "--engine", "dummy", "--out", tmp])
    dt = time.time() - t0
    c = yaml.safe_load(open(tmp))
    embs = []
    for k in c:
        from astra.utils import load_audio
        embs.append(voice_embedding(load_audio(os.path.join(ROOT, "output", "cast", f"{k}.wav"))))
    d = [embedding_distance(embs[i], embs[j]) for i in range(len(embs)) for j in range(i + 1, len(embs))]
    check("voices", "16 aawazein bani", len(c), len(c) == 16, "= 16")
    spread = cast.same_voice_spread("dummy", np.random.default_rng(1234), k=8)
    check("voices", "sabse paas wali do aawazon ka fark vs ek hi aawaz ka apna fark",
          f"{min(d):.2f} vs {spread:.2f}", min(d) > spread, "har jodi ek aawaz ke apne fark se zyada")
    check("voices", "ausat fark (ek aawaz ke apne fark ka guna)", f"{np.mean(d) / spread:.1f}x",
          np.mean(d) > 3 * spread, "> 3x")
    check("voices", "16 aawazein banane ka samay (dummy)", f"{dt:.1f}s", dt < 60, "< 60s")
    from astra.brain.director import auto_cast
    names = ["RAMU", "SITA", "MOHAN", "GEETA", "INSPECTOR", "RADHA", "SHAMBHU", "PRIYA", "DACOIT", "TANTRIK"]
    ex = {}
    for n in names:
        ex[n] = auto_cast(n, ex, "dummy")
    pts = [(v["pitch"], v["formant"]) for v in ex.values()]
    dd = [abs(a[0] - b[0]) / 3 + abs(a[1] - b[1]) / 0.1 for i, a in enumerate(pts) for b in pts[i + 1:]]
    check("voices", "auto-cast 10 anjaan kirdaar: sabse paas ka fark", round(min(dd), 2), min(dd) > 0.1, "> 0.1")
    again = auto_cast("SITA", {}, "dummy")
    check("voices", "auto-cast tay (same naam = same aawaz)", again["seed"] == auto_cast("SITA", {}, "dummy")["seed"],
          again["seed"] == auto_cast("SITA", {}, "dummy")["seed"], "True")
    os.remove(tmp)


# ------------------------------------------------------------ 2. realism filters
def test_realism():
    print("\n2. REALISM FILTERS (har filter ka asar naapa)")
    from astra import realism
    from astra.voice_fx import pitch_shift, formant_shift, whisper
    x = tone()
    st = lambda y: 12 * np.log2(f0s(y) / 140)
    q = st(realism.apply_pitch_curve(x, realism.contour_curve(len(x), "question", 1, 0, -1)))
    check("realism", "sawaal: aakhir mein sur upar (st)", round(float(q[-len(q)//10:].mean() - q[:len(q)//10].mean()), 2),
          q[-len(q)//10:].mean() - q[:len(q)//10].mean() > 0.5, "> +0.5")
    s = st(realism.apply_pitch_curve(x, realism.contour_curve(len(x), "statement", 1, 0, -1)))
    check("realism", "vaakya: aakhir mein sur neeche (st)", round(float(s[-len(s)//10:].mean() - s[:len(s)//10].mean()), 2),
          s[-len(s)//10:].mean() - s[:len(s)//10].mean() < -0.5, "< -0.5")
    e = st(realism.apply_pitch_curve(x, realism.contour_curve(len(x), "exclaim", 1, 0, -1)))
    n = len(e)
    check("realism", "vismay: 30% par chhalaang (st)", round(float(e[int(n*.25):int(n*.35)].mean() - e[:n//10].mean()), 2),
          e[int(n*.25):int(n*.35)].mean() - e[:n//10].mean() > 0.8, "> +0.8")
    j = st(realism.micro_jitter(x, 20, np.random.default_rng(0)))
    check("realism", "jitter: pitch ki chhoti lehar (cents)", round(float(np.std(j) * 100), 1), 8 < np.std(j) * 100 < 40, "8-40")
    sh = realism.shimmer(x, 1.5)
    env = np.abs(sh).reshape(-1, 441).max(axis=1)
    check("realism", "shimmer: volume lehar (dB std)", round(float(np.std(20 * np.log10(env + 1e-9))), 2),
          np.std(20 * np.log10(env + 1e-9)) > 0.4, "> 0.4")
    def hf(y):
        S = np.abs(np.fft.rfft(y)) ** 2
        f = np.fft.rfftfreq(len(y), 1 / SR)
        return 10 * np.log10(S[f > 3000].sum() / S.sum() + 1e-20)
    check("realism", "breathiness: 3kHz+ hawa badhi (dB)", round(hf(realism.breathiness(x, 0.3)) - hf(x), 1),
          hf(realism.breathiness(x, 0.3)) - hf(x) > 20, "> +20")
    b = realism.breath_sound(0.4, -24)
    check("realism", "saans ki aawaz bani, NaN nahi", bool(np.isfinite(b).all() and np.abs(b).max() > 0),
          np.isfinite(b).all() and np.abs(b).max() > 0, "True")
    rng = np.random.default_rng(5)
    harsh = x + __import__("astra.utils", fromlist=["bandpass"]).bandpass(rng.standard_normal(len(x)).astype(np.float32), 5500, 8500) * 0.5
    def sband(y):
        S = np.abs(np.fft.rfft(y)) ** 2
        f = np.fft.rfftfreq(len(y), 1 / SR)
        return 10 * np.log10(S[(f > 5000) & (f < 9000)].sum() + 1e-20)
    check("realism", "de-ess: 's' band dabaa (dB)", round(sband(realism.deess(harsh)) - sband(harsh), 1),
          sband(realism.deess(harsh)) - sband(harsh) < -2, "< -2")
    check("realism", "de-ess: saaf aawaz ko nahi chhedta (dB)", round(abs(sband(realism.deess(x)) - sband(x)), 2),
          abs(sband(realism.deess(x)) - sband(x)) < 0.5, "< 0.5")
    def cent(y):
        S = np.abs(np.fft.rfft(y)) ** 2
        f = np.fft.rfftfreq(len(y), 1 / SR)
        return (S * f).sum() / S.sum()
    t = np.arange(SR) / SR
    ph = 2 * np.pi * 120 * t
    envf = lambda f: np.exp(-((f - 700) / 400) ** 2) + 0.6 * np.exp(-((f - 1800) / 500) ** 2)
    v = sum(np.sin(k * ph) * envf(k * 120) for k in range(1, 60)).astype(np.float32)
    r = cent(formant_shift(v, 1.15)) / cent(v)
    check("realism", "formant 1.15: gale ka size (centroid guna)", round(r, 3), 1.08 < r < 1.25, "1.08-1.25")
    p = float(np.median(f0s(pitch_shift(x, -4))))
    check("realism", "pitch -4 st: 140 Hz -> Hz", round(p, 1), abs(p - 140 * 2 ** (-4 / 12)) < 4, "~111 (+/-4)")
    vr = lambda y: len(f0s(y)) / max(1, len(f0_yin(resample(y, SR, 16000))))
    check("realism", "whisper: gale ki aawaz hati (voiced frames)", f"{vr(x):.2f} -> {vr(whisper(x)):.2f}",
          vr(whisper(x)) < vr(x) * 0.6, "60% se kam")


# ------------------------------------------------------------ 3. intelligence
def test_brain():
    print("\n3. DIMAAG (kahani samajhna)")
    from astra.brain import director, llm
    import csv
    rows = list(csv.DictReader(open(os.path.join(ROOT, "tests", "emotion_testset.tsv"), encoding="utf-8"), delimiter="\t"))
    ok = 0
    misses = []
    for r in rows:
        d = director.decide({"speaker": r["speaker"], "text": r["text"], "emotion": "normal"}, use_llm=False)
        good = d["emotion"] == r["expected"] or (director.is_narrator(r["speaker"]) and r["expected"] == "normal"
                                                  and d["intensity"] < 0.4)
        ok += good
        if not good:
            misses.append(f"{r['text'][:20]}.. -> {d['emotion']} (sahi: {r['expected']})")
    acc = ok / len(rows)
    check("brain", f"bhaav pehchaan ({len(rows)} lines, bina LLM)", f"{acc:.0%}", acc >= 0.8, ">= 80%")
    for m in misses[:5]:
        print("        galat:", m)
    tag = director.decide({"speaker": "X", "text": "बचाओ!", "emotion": "happy"}, use_llm=False)
    check("brain", "likha tag hamesha jeetta hai", tag["emotion"], tag["emotion"] == "happy", "happy")
    os.environ["ASTRA_LLM_URL"] = "http://127.0.0.1:9/v1/chat/completions"   # jaan-boojh kar mara hua
    t0 = time.time()
    outs = [director.decide({"speaker": "MEERA", "text": f"बचाओ! {i}", "emotion": "normal"}) for i in range(6)]
    dt = time.time() - t0
    del os.environ["ASTRA_LLM_URL"]
    check("brain", "LLM mara hua: phir bhi sahi jawab", outs[-1]["emotion"], all(o["emotion"] == "scared" for o in outs), "scared")
    check("brain", "LLM 3 baar fail -> band (circuit breaker)", not llm.enabled() or llm._state["fails"] >= 3,
          llm._state["fails"] >= 3, "True")
    check("brain", "mara hua LLM se der", f"{dt:.1f}s", dt < 15, "< 15s")
    ph = director.phrases("कौन है?! सामने आओ... जल्दी!", "scared")
    check("brain", "phrases: sawaal/trail/vismay pehchaane", [p["contour"] for p in ph],
          [p["contour"] for p in ph] == ["question", "trail", "exclaim"], "[question, trail, exclaim]")
    check("brain", "'...' ke baad saans", ph[2]["breath_before"], ph[2]["breath_before"] is True, "True")
    n = director.decide({"speaker": "NARRATOR", "text": "कबीर की साँसें थम रही थीं।", "emotion": "normal"}, use_llm=False)
    check("brain", "sutradhaar kirdaar ka bhaav nahi churaata", f"{n['emotion']} {n['intensity']}",
          n["emotion"] != "weak" and n["intensity"] < 0.5, "weak nahi, intensity < 0.5")


# ------------------------------------------------------------ 4. judge
def test_judge():
    print("\n4. JUDGE (best-of-N sahi chunta hai?)")
    from astra.listener.judge import judge
    text = "रात बहुत गहरी थी और हवेली में कोई था"
    good = tone(2.4, 140, 3.0)
    clipped = np.clip(good * 8, -1, 1)
    flat = tone(2.4, 140, 0.0) * np.abs(np.sin(np.pi * 4 * np.arange(len(good)) / SR)) ** 0.6
    fast = good[::2].copy()
    sg = judge(good, text, "scared", use_deep=False)[0]
    check("judge", "saaf > clipped", f"{sg} vs {judge(clipped, text, 'scared', use_deep=False)[0]}",
          sg > judge(clipped, text, "scared", use_deep=False)[0], "saaf jeete")
    check("judge", "darr mein zindagi wali > sapaat", f"{sg} vs {judge(flat, text, 'scared', use_deep=False)[0]}",
          sg > judge(flat, text, "scared", use_deep=False)[0], "zindagi wali jeete")
    check("judge", "sahi speed > 2x tez", f"{sg} vs {judge(fast, text, 'scared', use_deep=False)[0]}",
          sg > judge(fast, text, "scared", use_deep=False)[0], "sahi speed jeete")
    a = voice_embedding(tone(2, 140, 3))
    s_same = judge(tone(2.2, 142, 3), text, "normal", anchor=a, use_deep=False)[1]["same_voice"]
    s_diff = judge(tone(2.2, 230, 3), text, "normal", anchor=a, use_deep=False)[1]["same_voice"]
    check("judge", "kirdaar ki pehchaan: same > alag", f"{s_same} vs {s_diff}", s_same > s_diff, "same jeete")


# ------------------------------------------------------------ 5. kaan
def test_listener():
    print("\n5. KAAN (naap kitne sahi)")
    from scipy.signal import fftconvolve
    from astra.space import make_ir
    p = float(np.median(f0s(tone(2, 180))))
    check("listener", "pitch 180 Hz", round(p, 1), abs(p - 180) < 5, "+/-5")
    sp = np.concatenate(sum([[tone(1.5, 130, 3), np.zeros(SR, np.float32)] for _ in range(8)], []))
    a = analyze(sp)
    check("listener", "bolne ki speed 4/s", a["syl_rate"], abs(a["syl_rate"] - 4) < 0.8, "+/-0.8")
    check("listener", "pitch zindagi (sine 3st, std 2.12)", a["f0_var_st"], abs(a["f0_var_st"] - 2.12) < 0.5, "+/-0.5")
    for rt in (0.4, 1.0, 2.0):
        wet = fftconvolve(sp, make_ir(rt60=rt)[:, 0])[:len(sp)] * 0.5
        e = analyze(sp + wet)["rt60_est"]
        check("listener", f"gunj {rt}s", e, e is not None and abs(e - rt) / rt < 0.25, "+/-25%")
    rng = np.random.default_rng(0)
    bg = rng.standard_normal(len(sp)).astype(np.float32)
    r1 = analyze(sp + bg * 0.002)["speech_to_bg_db"]
    r2 = analyze(sp + bg * 0.02)["speech_to_bg_db"]
    check("listener", "background 20dB tez -> naap ka farak", round(r1 - r2, 1), 15 < r1 - r2 < 25, "15-25")


# ------------------------------------------------------------ 6. khud sudhaar
SHORT = """@title Test
@scene haveli_aangan
[MUSIC dar_dhun vol=-20]
NARRATOR: रात गहरी थी, और हवेली में सन्नाटा था।
MEERA (dar, left): कौन है वहाँ? कोई है?
[SFX kadam surface=stone count=4 pan=right dist=mid at=0.2 wait]
KABIR (right): डरो मत, मैं हूँ।
RAKTESH (door, center): सदियों बाद... कोई मेहमान आया है।
MEERA: बचाओ!
NARRATOR: और फिर, सब शांत हो गया।
"""


def test_self_correction():
    print("\n6. KHUD SUDHAAR (jaan-boojh kar bigaada, kya theek karta hai?)")
    from astra import improve
    from astra.render import render_story, load_params
    from astra.listener.critic import score
    d = tempfile.mkdtemp()
    story = os.path.join(d, "test.story")
    open(story, "w", encoding="utf-8").write(SHORT)
    bad = load_params()
    bad.update({"bg_gain_db": 9.0, "gap_scale": 2.3, "reverb_wet_db": 8.0, "sfx_gain_db": 6.0})
    json.dump(bad, open(os.path.join(d, "bad.json"), "w"))
    mix, stems, mx, _, _ = render_story(story, bad, "dummy", quiet=True)
    a0 = analyze(mix, stems=stems, lines=mx.lines)
    s0 = score(a0)[0]
    os.environ["ASTRA_MEMORY"] = os.path.join(d, "mem.json")
    import importlib
    import astra.brain.memory as bm
    importlib.reload(bm)
    importlib.reload(improve)
    t0 = time.time()
    total = improve.main([story, "--engine", "dummy", "--params", os.path.join(d, "bad.json"),
                          "--rounds", "7", "--line-rounds", "1", "--out", d])
    dt = time.time() - t0
    best = json.load(open(os.path.join(d, "test_best_params.json")))
    mix, stems, mx, _, _ = render_story(story, best, "dummy", quiet=True)
    a1 = analyze(mix, stems=stems, lines=mx.lines)
    s1 = score(a1)[0]
    check("fix", "episode score bigda hua -> sudhra", f"{s0} -> {s1}", s1 - s0 >= 10, ">= +10")
    check("fix", "dialogue vs background (lakshya 16)", f"{a0.get('speech_to_bg_db')} -> {a1.get('speech_to_bg_db')}",
          abs(a1.get("speech_to_bg_db", 0) - 16) < abs(a0.get("speech_to_bg_db", 0) - 16), "lakshya ke paas")
    check("fix", "lines ka gap (lakshya 0.5s)", f"{a0['line_gap_median']} -> {a1['line_gap_median']}",
          abs(a1["line_gap_median"] - 0.5) < abs(a0["line_gap_median"] - 0.5), "lakshya ke paas")
    check("fix", "gunj kam hui (rt60)", f"{a0['rt60_est']} -> {a1['rt60_est']}",
          (a1["rt60_est"] or 0) <= (a0["rt60_est"] or 9), "kam ya barabar")
    check("fix", "poora sudhaar ka samay (dummy, 6 lines)", f"{dt:.0f}s", dt < 240, "< 240s")
    mem = json.load(open(os.environ["ASTRA_MEMORY"]))
    check("fix", "anubhav save hua (agli baar wahin se)", "params_best" in mem and bool(mem["params_best"]),
          bool(mem.get("params_best")), "True")
    del os.environ["ASTRA_MEMORY"]
    shutil.rmtree(d, ignore_errors=True)


# ------------------------------------------------------------ 7. majbooti
def test_robust():
    print("\n7. MAJBOOTI (galat kahani par crash nahi)")
    from astra.render import render_story
    d = tempfile.mkdtemp()
    cases = {
        "anjaan SFX": "NARRATOR: ठीक है।\n[SFX nahi_hai_ye]\n",
        "anjaan kirdaar": "PUJARI (gussa): निकल जाओ!\n",
        "bada overlap": "MEERA: हाँ।\nKABIR (overlap=9): नहीं!\n",
        "lambi line": "NARRATOR: " + " ".join(["शब्द"] * 60) + "\n",
        "bina scene": "MEERA: चलो।\n",
    }
    for name, body in cases.items():
        p = os.path.join(d, "x.story")
        open(p, "w", encoding="utf-8").write(body)
        try:
            mix, *_ = render_story(p, None, "dummy", quiet=True)
            ok = np.isfinite(mix).all() and len(mix) > 0
            check("robust", name, "chala, NaN nahi" if ok else "NaN!", ok, "crash/NaN nahi")
        except Exception as e:
            check("robust", name, f"CRASH: {e}", False, "crash/NaN nahi")
    p = os.path.join(d, "y.story")
    open(p, "w").write("@title khaali\n")
    try:
        render_story(p, None, "dummy", quiet=True)
        check("robust", "khaali kahani: saaf error", "error nahi diya", False, "saaf error")
    except SystemExit as e:
        check("robust", "khaali kahani: saaf error", str(e)[:40], True, "saaf error")
    shutil.rmtree(d, ignore_errors=True)


def report():
    passed = sum(r["ok"] for r in RESULTS)
    lines = [f"# ASTRA Awaaz — verify report", "",
             f"**{passed}/{len(RESULTS)} PASS**  (dummy aawaz par; asli TTS model yahan nahi chale)", "",
             "| Hissa | Jaanch | Naapa | Seema | Nateeja |", "|---|---|---|---|---|"]
    for r in RESULTS:
        lines.append(f"| {r['group']} | {r['name']} | {r['value']} | {r['limit']} | {'PASS' if r['ok'] else '**FAIL**'} |")
    os.makedirs(os.path.join(ROOT, "output"), exist_ok=True)
    path = os.path.join(ROOT, "output", "VERIFY_REPORT.md")
    open(path, "w", encoding="utf-8").write("\n".join(lines))
    print(f"\n== {passed}/{len(RESULTS)} PASS ==  report: {path}")
    return passed == len(RESULTS)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--quick", action="store_true")
    a = ap.parse_args()
    t0 = time.time()
    test_voices()
    test_realism()
    test_brain()
    test_judge()
    test_listener()
    test_robust()
    if not a.quick:
        test_self_correction()
    ok = report()
    print(f"kul samay {time.time()-t0:.0f}s")
    sys.exit(0 if ok else 1)
