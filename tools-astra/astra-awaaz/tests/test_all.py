"""
tests/test_all.py — poore system ki jaanch. Phone ya GitHub par:
    python tests/test_all.py
Har test PASS/FAIL batata hai. Koi bhi FAIL = bug.
Sab dummy engine se chalta hai (koi model download nahi).
"""
import os
import sys
import tempfile
import time
import traceback

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.chdir(ROOT)

from astra.utils import SR, sec, save_wav, load_audio, fade, place, trim_silence, match_rms, rms_db  # noqa
from astra.script_parser import parse_story  # noqa

RESULTS = []


def test(fn):
    t0 = time.time()
    try:
        fn()
        RESULTS.append((fn.__name__, True, ""))
        print(f"PASS  {fn.__name__}  ({time.time()-t0:.1f}s)")
    except Exception as e:
        RESULTS.append((fn.__name__, False, str(e)))
        print(f"FAIL  {fn.__name__}: {e}")
        traceback.print_exc()
    return fn


def story(text):
    p = tempfile.NamedTemporaryFile("w", suffix=".story", delete=False, encoding="utf-8")
    p.write(text)
    p.close()
    return p.name


def voice_sig(f0=150, sec_=2.0, var=2.5, sr=SR):
    t = np.arange(int(sr * sec_)) / sr
    f = f0 * 2 ** (var * np.sin(2 * np.pi * 0.7 * t) / 12)
    ph = 2 * np.pi * np.cumsum(f) / sr
    v = sum(a * np.sin(k * ph) for k, a in enumerate((1, .7, .5, .4, .3, .2, .15), 1))
    return (v * np.abs(np.sin(np.pi * 4 * t)) ** .6 * .2).astype(np.float32)


# ======================================================== utils
@test
def utils_basic():
    x = np.ones(SR, np.float32)
    y = fade(x, 0.1, 0.1)
    assert y[0] == 0 and abs(y[SR // 2] - 1) < 1e-6
    c = place(np.zeros((10, 2), np.float32), np.ones(20, np.float32), 5)
    assert c.shape == (25, 2) and c[5:, 0].sum() == 20
    assert len(trim_silence(np.zeros(1000, np.float32))) == 1000          # khaali aawaz par crash nahi
    assert abs(rms_db(match_rms(voice_sig(), -20)) + 20) < 0.1


@test
def utils_io_roundtrip():
    d = tempfile.mkdtemp()
    x = voice_sig()
    save_wav(f"{d}/a.wav", x)
    y = load_audio(f"{d}/a.wav")
    assert abs(len(y) - len(x)) < 2 and np.max(np.abs(y - x)) < 1e-3
    # alag sample rate
    from scipy.io import wavfile
    wavfile.write(f"{d}/b.wav", 22050, (voice_sig(sr=22050) * 32767).astype(np.int16))
    assert abs(len(load_audio(f"{d}/b.wav")) - 2 * SR) < 10


# ======================================================== parser
@test
def parser_full():
    p = story("@title T\n@gap 0.3\n@scene haveli_hall\n# comment\n"
              "NARRATOR: नमस्ते।\nMEERA (dar, left, door, overlap=0.2): कौन?\n"
              "RAKTESH (evil, echo, pan=left->right, bahut_door): हा हा\n"
              "[SFX kadam surface=wood count=3 at=-0.5 vol=-3 pan=0.4 dist=mid wait]\n"
              "[AMB hawa jhingur vol=-25]\n[AMB off]\n[MUSIC dar_dhun]\n[PAUSE 1.5]\n")
    meta, ev = parse_story(p)
    assert meta == {"title": "T", "gap": 0.3}
    lines = [e for e in ev if e["type"] == "line"]
    assert [l["id"] for l in lines] == ["L001", "L002", "L003"]
    m = lines[1]
    assert (m["emotion"], m["pan"], m["distance"], m["overlap"]) == ("scared", -0.7, "far", 0.2)
    r = lines[2]
    assert r["style"] == "echo" and r["pan"] == (-0.7, 0.7) and r["distance"] == "very_far"
    s = [e for e in ev if e["type"] == "sfx"][0]
    assert s["at"] == -0.5 and s["wait"] and s["params"] == {"surface": "wood", "count": "3"}
    assert [e for e in ev if e["type"] == "amb"][1]["names"] == []


@test
def parser_errors():
    for bad in ("[SFX]\n", "[FOO x]\n", "yeh koi line nahi\n"):
        try:
            parse_story(story(bad))
            raise AssertionError(f"error aana chahiye tha: {bad!r}")
        except ValueError:
            pass


# ======================================================== DSP
@test
def pitch_and_formant():
    from astra.voice_fx import pitch_shift, formant_shift
    t = np.arange(SR * 2) / SR
    s = np.sin(2 * np.pi * 220 * t).astype(np.float32)
    f = np.fft.rfftfreq(len(s), 1 / SR)
    for st, exp in ((12, 440), (-4, 174.6), (3, 261.6)):
        y = pitch_shift(s, st)
        assert len(y) == len(s)
        got = f[np.argmax(np.abs(np.fft.rfft(y)))]
        assert abs(got - exp) / exp < 0.02, (st, got)
    x = voice_sig(120)
    y = formant_shift(x, 1.2)
    assert len(y) == len(x) and np.isfinite(y).all()


@test
def voice_chain_all_options():
    from astra.voice_fx import apply_voice_chain
    x = voice_sig()
    cfg = {"pitch": -3, "formant": 0.9, "bass": 3, "treble": -1, "creature": 0.6, "saturate": 1.4}
    for emo in ("normal", "scared", "shout", "weak", "sad", "angry", "mysterious"):
        for style in (None, "whisper", "phone", "echo"):
            y = apply_voice_chain(x, cfg, emo, style)
            assert np.isfinite(y).all() and np.abs(y).max() > 0.001, (emo, style)


@test
def space_and_reverb():
    from astra.space import place_in_space, make_ir
    x = voice_sig()
    loc = {"reverb": {"rt60": 1.5, "wet_db": -12}}
    near = place_in_space(x, loc, -0.7, "near")
    far = place_in_space(x, loc, -0.7, "very_far")
    assert near.shape[1] == 2 and near[:, 0].std() > near[:, 1].std()   # baayein zyada
    assert rms_db(far) < rms_db(near) - 6                               # door = dheema
    mv = place_in_space(x, loc, (-1.0, 1.0), "near")                     # chalti aawaz
    h = len(x) // 2
    assert mv[: h // 2, 0].std() > mv[: h // 2, 1].std() and mv[h + h // 2: len(x), 1].std() > mv[h + h // 2: len(x), 0].std()
    ir = make_ir(2.0)
    assert ir.shape[1] == 2 and np.isfinite(ir).all()


@test
def sfx_all_generators():
    from astra.sfx import GENERATORS, ALIASES, get_sound, BEDS
    for name in GENERATORS:
        for seed in (0, 1):
            x = get_sound(name, duration=4 if name in BEDS else None, seed=seed)
            assert np.isfinite(x).all() and np.abs(x).max() > 0.1, name
    for a in ALIASES:
        get_sound(a, duration=2, seed=3)
    try:
        get_sound("nahi_hai_ye")
        raise AssertionError("anjaan sfx par error chahiye")
    except KeyError:
        pass


@test
def sfx_library_and_loop():
    import astra.sfx as S
    d = tempfile.mkdtemp()
    old = S.ASSET_DIR
    S.ASSET_DIR = d
    try:
        save_wav(f"{d}/hawa.wav", voice_sig(sec_=1.5))
        x = S.get_sound("hawa", duration=6)
        assert abs(len(x) - 6 * SR) < 2                          # chhoti file loop hui
    finally:
        S.ASSET_DIR = old


# ======================================================== tts
@test
def tts_cache_and_recording():
    from astra import tts
    tts.CACHE_DIR = tempfile.mkdtemp()
    line = {"id": "L777", "speaker": "ZZ", "text": "एक दो तीन चार", "emotion": "normal"}
    a, e = tts.speak(line, {"engine": "dummy"})
    b, _ = tts.speak(line, {"engine": "dummy"})
    assert e == "dummy" and len(os.listdir(tts.CACHE_DIR)) == 1 and abs(len(a) - len(b)) < 2
    c = tts.speak_candidates(line, {"engine": "dummy"}, 3)
    assert len(c) == 3 and len({len(x[0]) for x in c}) > 1          # candidates alag
    rd = tempfile.mkdtemp()
    old = tts.REC_DIR
    tts.REC_DIR = rd
    try:
        os.makedirs(f"{rd}/ZZ")
        save_wav(f"{rd}/ZZ/L777.wav", voice_sig())
        _, e2 = tts.speak(line, {"engine": "dummy"})
        assert e2 == "recorded"
    finally:
        tts.REC_DIR = old


@test
def tts_split_long():
    from astra.tts import split_long
    t = "एक दो तीन चार पाँच छह सात आठ नौ दस, " * 5
    ch = split_long(t.strip(), 22)
    assert len(ch) >= 2 and all(len(c.split()) <= 22 for c in ch)


# ======================================================== listener
@test
def features_known_signals():
    from astra.listener.features import analyze, f0_yin, FS
    from astra.utils import resample
    s = np.sin(2 * np.pi * 180 * np.arange(SR) / SR).astype(np.float32)
    f0 = f0_yin(resample(s, SR, FS))
    assert abs(np.median(f0[f0 > 0]) - 180) < 5
    sp = np.concatenate(sum([[voice_sig(130, 2.0, 3.0), np.zeros(SR, np.float32)] for _ in range(6)], []))
    a = analyze(sp)
    assert 5 < a["f0_range_st"] < 7.5, a["f0_range_st"]
    assert 1.6 < a["f0_var_st"] < 2.6, a["f0_var_st"]
    assert 0.6 < a["pause_median"] < 1.2, a["pause_median"]


@test
def features_edge_cases():
    from astra.listener.features import analyze
    for x in (np.zeros(SR * 3, np.float32),                       # sirf chuppi
              np.random.default_rng(0).standard_normal(SR * 3).astype(np.float32) * 0.1,  # sirf shor
              voice_sig(sec_=0.3)):                               # bahut chhota
        a = analyze(x)
        assert "lufs" in a


@test
def critic_direction():
    """Critic sahi disha mein knob ghumata hai."""
    from astra.listener.critic import critique
    P = {"bg_gain_db": 0, "duck_amb": 7, "gap_scale": 1.0, "reverb_wet_db": 0, "presence_db": 0,
         "treble_db": 0, "speed_scale": 1.0, "pan_spread": 1.0, "candidates": 1,
         "expressive_bias": 0.5, "fade_ms": 10}
    _, p = critique({"speech_to_bg_db": 6.0}, None, P)
    assert p["bg_gain_db"] < 0, "background zyada -> bg kam"
    _, p = critique({"speech_to_bg_db": 28.0}, None, P)
    assert p["bg_gain_db"] > 0
    _, p = critique({"pause_median": 1.4}, None, P)
    assert p["gap_scale"] < 1
    _, p = critique({"rt60_est": 2.0}, None, P)
    assert p["reverb_wet_db"] < 0
    _, p = critique({"tilt_db": -30}, None, P)
    assert p["presence_db"] > 0
    _, p = critique({"syl_rate": 7.0}, None, P)
    assert p["speed_scale"] < 1
    _, p = critique({"f0_var_st": 0.8}, None, P)
    assert p["candidates"] > 1 and p["expressive_bias"] > 0.5
    _, p = critique({"clicks_per_min": 9}, None, P)
    assert p["fade_ms"] > 10


@test
def judge_prefers_good():
    from astra.listener.judge import judge
    good = voice_sig(150, 2.0, 2.5)
    flat = voice_sig(150, 2.0, 0.0)
    clipped = np.clip(voice_sig(150, 2.0, 2.5) * 20, -1, 1)
    txt = "रात बहुत गहरी थी और हवेली"
    sg, sf, sc = (judge(x, txt, "normal", use_deep=False)[0] for x in (good, flat, clipped))
    assert sg > sf, (sg, sf)
    assert sg > sc, (sg, sc)


@test
def deep_cer():
    from astra.listener.deep import cer
    assert cer("मैं तो बस प्यासा हूँ।", "मैं तो बस प्यासा हूँ") == 0
    assert 0 < cer("मैं तो बस प्यासा हूँ", "मैं बस प्यासा") < 0.5
    assert cer("ज़िंदा", "जिंदा") == 0                                   # nukta maaf


@test
def embedding_separates():
    from astra.listener.features import voice_embedding, embedding_distance
    a1, a2 = voice_embedding(voice_sig(110)), voice_embedding(voice_sig(112, var=2.0))
    b = voice_embedding(voice_sig(230))
    assert embedding_distance(a1, a2) < embedding_distance(a1, b)


# ======================================================== end-to-end
@test
def e2e_render_listen():
    from astra.render import render_story, load_params
    from astra.listener.features import analyze
    P = load_params()
    P["candidates"] = 2
    mix, stems, mx, meta, ev = render_story("stories/kaali_raat_ep1.story", P, "dummy", quiet=True)
    assert mix.ndim == 2 and np.isfinite(mix).all()
    assert np.abs(mix).max() <= 0.892                                 # limiter -1 dB
    assert len(mx.lines) == sum(e["type"] == "line" for e in ev)
    assert all("judge" in l for l in mx.lines)
    a = analyze(mix, stems=stems)
    assert abs(a["lufs"] + 16) < 1.5, a["lufs"]
    assert a["clip_pct"] == 0


@test
def e2e_missing_voice_and_location():
    from astra.render import render_story
    p = story("@scene nahi_hai\nANJAAN: कोई है?\n[SFX kadam]\n")
    mix, *_ = render_story(p, None, "dummy", quiet=True)
    assert len(mix) > SR


@test
def e2e_cli():
    import subprocess
    py = sys.executable
    for cmd in (["-m", "astra.render", "stories/kaali_raat_ep1.story", "--engine", "dummy", "--out", "/tmp/astra_t"],
                ["-m", "astra.listen", "/tmp/astra_t/kaali_raat_ep1.wav"],
                ["-m", "astra.listen", "--make-profile", "/tmp/astra_t/kaali_raat_ep1.wav", "-o", "/tmp/astra_t/p.json"],
                ["-m", "astra.listen", "/tmp/astra_t/kaali_raat_ep1.wav", "--profile", "/tmp/astra_t/p.json"],
                ["-m", "astra.improve", "stories/kaali_raat_ep1.story", "--engine", "dummy", "--rounds", "2",
                 "--out", "/tmp/astra_t"],
                ["-m", "astra.cast", "--n", "4", "--engine", "dummy", "--out", "/tmp/astra_t/cast.yaml"]):
        r = subprocess.run([py] + cmd, capture_output=True, text=True)
        assert r.returncode == 0, f"{' '.join(cmd)}\n{r.stderr[-800:]}"


if __name__ == "__main__":
    ok = sum(1 for _, p, _ in RESULTS if p)
    print(f"\n{ok}/{len(RESULTS)} PASS")
    for n, p, e in RESULTS:
        if not p:
            print(f"  FAIL {n}: {e[:200]}")
    sys.exit(0 if ok == len(RESULTS) else 1)
