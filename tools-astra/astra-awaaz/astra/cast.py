"""
cast.py — VOICE FACTORY: ek jhatke mein 10, 30, 50 alag-alag aawazein.

  python -m astra.cast --n 30 --engine kokoro
  python -m astra.cast --n 12 --engine dummy                # bina model ke test
  python -m astra.cast --n 20 --engine parler --design-refs # pocket cloning ke liye reference clips

Kaise kaam karta hai:
  1. BANAO: n se 4 guna 'ummeedwar' aawazein random banao. Har ek = ek 'nuskha':
       kokoro : 4 Hindi voicepacks ka random mel (jaise 0.5 alpha + 0.3 psi + 0.2 omega)
       sab    : + pitch (-4..+3 st) + formant/gale ka size (0.86..1.18) + bass/treble + speed
  2. SUNO: har ummeedwar se ek test line bulwao, voice_fx lagao.
  3. JAANCHO: judge se quality (kharaab/tooti aawaz hatao).
  4. ALAG CHUNO: speaker fingerprint (MFCC + pitch) se 'farthest point' chunav:
     har agli aawaz pichhli sab se sabse alag ho. Isse 30 aawazein 30 alag log lagti hain,
     ek hi aadmi ke 30 rang nahi.
  5. LIKHO: config/voices_cast.yaml + output/cast/ mein har aawaz ka sample.

--design-refs (parler): har aawaz ka shabdon mein varnan (umar x ling x bhaaripan) se Parler
se 6-8 sec ki reference clip banati hai -> voices_ref/. Phir 'pocket' engine un clips se
har line tez clone karta hai. Parler (slow, par design mein best) sirf ek baar chalta hai.
"""
import argparse
import os

import numpy as np
import yaml

from .tts import speak, KokoroEngine
from .voice_fx import apply_voice_chain
from .utils import SR, save_wav, match_rms, save_mp3
from .listener.features import voice_embedding, embedding_distance, f0_yin, FS
from .listener.judge import judge
from .utils import resample

ROOT = os.path.dirname(os.path.dirname(__file__))
TEST_LINE = "रात बहुत गहरी थी, और हवेली के दरवाज़े पर कोई खड़ा था।"
TEST_LINE2 = "सुबह होते ही गाँव के लोग मंदिर की ओर चल पड़े, पर किसी ने कुछ नहीं कहा।"


def same_voice_spread(engine, rng, k=8, fast=False):
    """
    Calibration: EK hi aawaz do alag vaakya bole to fingerprint kitna badalta hai?
    Do alag aawazein isse zyada door honi chahiye — tabhi woh sach mein 'alag log' hain.
    """
    ds = []
    for _ in range(k):
        r = random_recipe(rng, engine)
        e = [voice_embedding(match_rms(apply_voice_chain(
            speak({"id": "C", "speaker": "_", "text": t, "emotion": "normal"}, r, realism=0)[0], r, fast=fast), -20))
            for t in (TEST_LINE, TEST_LINE2)]
        ds.append(embedding_distance(*e))
    return float(np.percentile(ds, 80))   # max ek ajeeb recipe se bigad jaata tha

AGES = [("child", "a young child", 3.5, 1.16), ("young", "a young adult", 0.5, 1.04),
        ("adult", "a middle-aged adult", -0.5, 1.0), ("old", "an elderly person", 0.8, 0.94)]
TIMBRES = ["deep and heavy", "soft and gentle", "rough and husky", "clear and bright",
           "slow and calm", "sharp and nervous", "warm and friendly", "cold and flat"]
PARLER_SPK = {"female": ["Divya", "Rani"], "male": ["Rohit", "Aman"]}


def random_recipe(rng, engine):
    r = {"engine": engine,
         "pitch": round(float(rng.uniform(-4, 3)), 2),
         "formant": round(float(rng.uniform(0.86, 1.18)), 3),
         "bass": round(float(rng.uniform(-3, 4)), 1),
         "treble": round(float(rng.uniform(-2, 2)), 1),
         "speed": round(float(rng.uniform(0.9, 1.1)), 2),
         "seed": int(rng.integers(0, 10000))}
    if rng.random() < 0.12:
        r["saturate"] = round(float(rng.uniform(1.2, 1.6)), 2)     # kharash wali aawaz
    if engine == "kokoro":
        names = KokoroEngine.HINDI
        w = rng.dirichlet(np.ones(len(names)) * 0.6)
        r["kokoro_voice"] = "+".join(f"{n}*{x:.2f}" for n, x in zip(names, w) if x > 0.05)
    elif engine == "parler":
        gender = "female" if rng.random() < 0.5 else "male"
        r["speaker"] = str(rng.choice(PARLER_SPK[gender]))
        r["description"] = f"is {rng.choice(TIMBRES)}"
    elif engine == "dummy":
        r["dummy_f0"] = round(float(rng.uniform(85, 260)), 1)
    elif engine == "espeak":
        r["espeak_pitch"] = int(rng.integers(15, 85))
    return r


def describe(audio, recipe):
    """Naam rakhne ke liye andaaza: aadmi/aurat/bachcha, bhaari/halki."""
    y = resample(audio, SR, FS)
    f0 = f0_yin(y)
    v = f0[f0 > 0]
    med = float(np.median(v)) if len(v) else 140.0
    fm = recipe.get("formant", 1.0)
    if med > 260 or (med > 210 and fm > 1.1):
        who = "bachcha"
    elif med > 165:
        who = "aurat"
    else:
        who = "aadmi"
    weight = "bhaari" if fm < 0.95 or recipe.get("bass", 0) > 2 else ("halki" if fm > 1.08 else "beech ki")
    return f"{who}, {weight} aawaz, pitch ~{med:.0f} Hz"


def farthest_point(embs, n, quality, min_quality):
    # (min-dist ki guarantee main() mein: paas wali aawazein milne par naye ummeedwar)
    """Sabse achhi quality wali se shuru, phir har baar jo baaki sab se sabse door ho."""
    ok = [i for i, q in enumerate(quality) if q >= min_quality] or list(range(len(embs)))
    chosen = [max(ok, key=lambda i: quality[i])]
    while len(chosen) < min(n, len(ok)):
        best, best_d = None, -1
        for i in ok:
            if i in chosen:
                continue
            d = min(embedding_distance(embs[i], embs[j]) for j in chosen)
            d *= 0.8 + 0.4 * quality[i] / 100     # barabar door ho to behtar quality jeete
            if d > best_d:
                best, best_d = i, d
        chosen.append(best)
    return chosen


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=30)
    ap.add_argument("--engine", default="kokoro")
    ap.add_argument("--pool", type=int, default=4, help="n ka kitna guna ummeedwar")
    ap.add_argument("--prefix", default="CAST")
    ap.add_argument("--out", default=os.path.join(ROOT, "config", "voices_cast.yaml"))
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--min-quality", type=float, default=45)
    ap.add_argument("--min-dist", type=float, default=None,
                    help="do aawazon ka kam se kam fark (default: apne aap calibrate)")
    ap.add_argument("--design-refs", action="store_true",
                    help="(parler) chuni aawazon ki reference clips banao, pocket cloning ke liye")
    a = ap.parse_args(argv)

    rng = np.random.default_rng(a.seed)
    user_min = a.min_dist
    M = a.n * a.pool
    print(f"{M} ummeedwar aawazein bana raha hoon ({a.engine})...")
    recipes, audios, embs, quality = [], [], [], []
    line = {"id": "CAST", "speaker": "_cast_", "text": TEST_LINE, "emotion": "normal"}
    # (cast ke samples par realism filters band: fingerprint sirf aawaz ka ho, random lehar ka nahi)
    for i in range(M):
        r = random_recipe(rng, a.engine)
        try:
            raw, _ = speak(line, r, realism=0)
        except Exception as e:  # engine na ho to saaf bata do
            raise SystemExit(f"engine '{a.engine}' nahi chala: {e}")
        x = match_rms(apply_voice_chain(raw, r, fast=True), -20)
        q, _, emb = judge(x, TEST_LINE, "normal", use_deep=False)
        recipes.append(r)
        audios.append(x)
        embs.append(emb)
        quality.append(q)
        if (i + 1) % max(1, M // 10) == 0:
            print(f"  {i+1}/{M}")

    # STAR 1 (tez chhanti): 2n sabse alag ummeedwar, tez fingerprint par
    short = farthest_point(embs, min(len(embs), a.n * 2), quality, a.min_quality)
    # STAR 2 (asli): unhe poori quality (WORLD) se banao, fingerprint dobara, aakhri chunav + guarantee
    print(f"  {len(short)} ummeedwar poori quality se jaanch rahe hain...")
    full = {}
    for i in short:
        full[i] = match_rms(apply_voice_chain(speak(line, recipes[i], realism=0)[0], recipes[i]), -20)
    w_embs = {i: voice_embedding(full[i]) for i in short}
    if user_min is None:
        spread = same_voice_spread(a.engine, np.random.default_rng(a.seed + 99))
        a.min_dist = round(spread * 1.1, 3)
        print(f"Calibration (poori quality): ek aawaz ka apna fark {spread:.2f} -> kam se kam {a.min_dist}")
    idx = list(short)
    sub = farthest_point([w_embs[i] for i in idx], a.n, [quality[i] for i in idx], a.min_quality)
    chosen = [idx[k] for k in sub]
    for attempt in range(4):        # guarantee: koi jodi min_dist se paas nahi
        close = [i for i in chosen if min(embedding_distance(w_embs[i], w_embs[j]) for j in chosen if j != i) < a.min_dist]
        if not close:
            break
        worst = min(close, key=lambda i: quality[i])
        spare = [i for i in idx if i not in chosen]
        if not spare:
            break
        best = max(spare, key=lambda i: min(embedding_distance(w_embs[i], w_embs[j]) for j in chosen if j != worst))
        chosen[chosen.index(worst)] = best
    embs = [w_embs.get(i, e) for i, e in enumerate(embs)]
    audios = [full.get(i, x) for i, x in enumerate(audios)]
    dists = [min(embedding_distance(embs[i], embs[j]) for j in chosen if j != i) for i in chosen]
    print(f"\n{len(chosen)} aawazein chuni. Sabse paas wali do ka fark: {min(dists):.2f} "
          f"(seema {a.min_dist}: isse kam = ek hi aadmi jaisi)")
    if min(dists) < a.min_dist:
        print("  [chetavni] guarantee poori nahi hui — --pool badhao (zyada ummeedwar) ya --n kam karo")

    os.makedirs(os.path.join(ROOT, "output", "cast"), exist_ok=True)
    cast, sheet = {}, []
    for k, i in enumerate(chosen, 1):
        name = f"{a.prefix}_{k:02d}"
        r = dict(recipes[i])
        r["note"] = describe(audios[i], r)
        r["quality"] = round(quality[i], 1)
        cast[name] = r
        save_wav(os.path.join(ROOT, "output", "cast", f"{name}.wav"), audios[i])
        sheet += [audios[i], np.zeros(int(0.6 * SR), np.float32)]
        print(f"  {name}: {r['note']}  (q={r['quality']})")
    sheet_path = os.path.join(ROOT, "output", "cast", "_sab_aawazein.wav")
    save_wav(sheet_path, np.concatenate(sheet))
    save_mp3(sheet_path, sheet_path[:-4] + ".mp3")

    if a.design_refs:
        if a.engine != "parler":
            print("--design-refs sirf --engine parler ke saath")
        else:
            os.makedirs(os.path.join(ROOT, "voices_ref"), exist_ok=True)
            ref_line = dict(line, text="मैं आपको एक कहानी सुनाता हूँ। ये कहानी एक पुरानी हवेली की है, जहाँ रात को अजीब आवाज़ें आती हैं।")
            for name, r in cast.items():
                raw, _ = speak(ref_line, r)
                p = os.path.join("voices_ref", f"{name}.wav")
                # pitch/formant wala rang clip mein hi pakka kar do, taaki clone bhi wahi rang le
                save_wav(os.path.join(ROOT, p), match_rms(apply_voice_chain(raw, r), -20))
                cast[name] = {"engine": "pocket", "ref": p, "pitch": 0, "formant": 1.0,
                              "seed": r["seed"], "note": r["note"], "designed_from": r["description"]}
            print("Reference clips: voices_ref/  (ab ye kirdaar 'pocket' engine se tez bolenge)")

    with open(a.out, "w", encoding="utf-8") as f:
        f.write("# python -m astra.cast se bani aawazein. Kisi kirdaar ko dena ho to:\n"
                "# voices.yaml mein  MEERA: <yahan se CAST_07 ka poora block copy>\n")
        yaml.safe_dump(cast, f, allow_unicode=True, sort_keys=False)
    print(f"\nLikha: {a.out}\nSun kar chuno: {sheet_path[:-4]}.mp3 (saari aawazein ek ke baad ek)")


if __name__ == "__main__":
    main()
