"""
deep.py — 'gehre' kaan: deep learning models jo aawaz ko insaan ki tarah parakhte hain.
Sab CPU par chalte hain. Install na hon to system inke bina chalta rehta hai (features.py se).

  mos(x)            -> UTMOS: 1-5 'insaan kitna pasand karega' (synthetic speech ke liye bana)
  squim(x)          -> TorchAudio-Squim: STOI (samajh), PESQ (saaf), SI-SDR (shor) bina reference ke
  transcribe(x)     -> AI4Bharat IndicConformer (ONNX, int8): Hindi aawaz -> text
  cer(ref, hyp)     -> character error rate: script aur boli gayi line kitni milti hai

Install (GitHub Actions par, requirements-judge.txt):
  pip install torch torchaudio --index-url https://download.pytorch.org/whl/cpu
  pip install utmos-pytorch onnx-asr[cpu,hub]
"""
import os
import re
import tempfile
import unicodedata

import numpy as np

from ..utils import SR, to_mono, resample, save_wav

_cache = {}


def available():
    """Kaun se deep kaan chal sakte hain."""
    out = {}
    for name, mod in (("mos", "utmos_pytorch"), ("squim", "torchaudio"), ("asr", "onnx_asr"),
                      ("asr_whisper", "sherpa_onnx")):
        try:
            __import__(mod)
            out[name] = True
        except Exception:
            out[name] = False
    return out


# ------------------------------------------------------------ MOS
def mos(x, sr=SR):
    try:
        import torch
        from utmos_pytorch import UTMOSScoreTorch
    except Exception:
        return None
    if "utmos" not in _cache:
        _cache["utmos"] = UTMOSScoreTorch(device="cpu")
    y = resample(to_mono(x), sr, 16000)
    with torch.no_grad():
        s = _cache["utmos"].score(torch.from_numpy(y)[None, :])
    return round(float(s.mean()), 2)


# ------------------------------------------------------------ Squim
def squim(x, sr=SR):
    try:
        import torch
        from torchaudio.pipelines import SQUIM_OBJECTIVE
    except Exception:
        return None
    if "squim" not in _cache:
        _cache["squim"] = SQUIM_OBJECTIVE.get_model()
    y = resample(to_mono(x), sr, 16000)
    with torch.no_grad():
        stoi, pesq, sisdr = _cache["squim"](torch.from_numpy(y)[None, :])
    return {"stoi": round(float(stoi[0]), 3), "pesq": round(float(pesq[0]), 2),
            "si_sdr": round(float(sisdr[0]), 1)}


# ------------------------------------------------------------ ASR
ASR_MODEL = os.environ.get("ASTRA_ASR_MODEL", "OpenVoiceOS/ai4bharat-indicconformer-hi-onnx")


SHERPA_URL = ("https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/"
              "sherpa-onnx-whisper-small.tar.bz2")
MODEL_DIR = os.environ.get("ASTRA_MODEL_DIR", os.path.join(os.path.dirname(os.path.dirname(
    os.path.dirname(os.path.abspath(__file__)))), "models"))


def _sherpa():
    """Whisper-small (sherpa-onnx, int8). GitHub se ek baar download (~640 MB), torch nahi chahiye."""
    import sherpa_onnx
    d = os.path.join(MODEL_DIR, "sherpa-onnx-whisper-small")
    if not os.path.exists(os.path.join(d, "small-tokens.txt")):
        import tarfile
        import urllib.request
        os.makedirs(MODEL_DIR, exist_ok=True)
        tmp = os.path.join(MODEL_DIR, "whisper.tar.bz2")
        print("  [asr] Whisper-small download ho raha hai (ek baar)...")
        urllib.request.urlretrieve(SHERPA_URL, tmp)
        with tarfile.open(tmp) as t:
            t.extractall(MODEL_DIR)
        os.remove(tmp)
    return sherpa_onnx.OfflineRecognizer.from_whisper(
        encoder=os.path.join(d, "small-encoder.int8.onnx"), decoder=os.path.join(d, "small-decoder.int8.onnx"),
        tokens=os.path.join(d, "small-tokens.txt"), language="hi", task="transcribe",
        num_threads=int(os.environ.get("ASTRA_ASR_THREADS", "2")), tail_paddings=1000)


def _sherpa_text(rec, y16):
    """
    25s tak ek saath (token-limit badhaane ke baad Whisper poori line sunta hai). Usse lambi ho
    to khaamoshi par ~10s ke tukdon mein (beech shabd se kabhi nahi, jahan tak ho sake).
    """
    def one(seg):
        seg = np.concatenate([np.zeros(4000, np.float32), seg / (np.abs(seg).max() + 1e-9) * 0.5,
                              np.zeros(16000, np.float32)])
        st = rec.create_stream()
        try:
            st.set_option("max_tokens_per_second", "30")   # Hindi ke liye 6 kam hai (text kat-ta tha)
        except Exception:
            pass
        st.accept_waveform(16000, seg)
        rec.decode_stream(st)
        return st.result.text.strip()
    if len(y16) < 25 * 16000:
        return one(y16)
    fr = 160
    e = np.sqrt(np.convolve(y16 ** 2, np.ones(fr) / fr, mode="same"))
    quiet = e < e.max() * 0.03
    cuts, last = [0], 0
    for i in range(0, len(y16), fr):
        if (i - last > 6 * 16000 and quiet[i]) or i - last > 12 * 16000:
            cuts.append(i)
            last = i
    cuts.append(len(y16))
    return " ".join(one(y16[a:b]) for a, b in zip(cuts[:-1], cuts[1:]) if b - a > 3200)


def transcribe(x, sr=SR):
    """
    (ASTRA_NO_DEEP=1 ho to hamesha None.)
    Hindi ASR. Pehle IndicConformer (onnx-asr, HF se), na mile to Whisper-small (sherpa-onnx,
    GitHub se). Dono na hon to None (judge bina iske chalta hai).
    """
    if os.environ.get("ASTRA_NO_DEEP"):
        return None
    y16 = resample(to_mono(x), sr, 16000).astype(np.float32)
    if "asr" not in _cache:
        _cache["asr"] = None
        try:
            import onnx_asr
            try:
                _cache["asr"] = ("conformer", onnx_asr.load_model(ASR_MODEL, quantization="int8"))
            except TypeError:
                _cache["asr"] = ("conformer", onnx_asr.load_model(ASR_MODEL))
        except Exception:
            try:
                _cache["asr"] = ("sherpa", _sherpa())
            except Exception:
                _cache["asr"] = None
    if _cache["asr"] is None:
        return None
    kind, model = _cache["asr"]
    if kind == "sherpa":
        return _sherpa_text(model, y16)
    tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False).name
    save_wav(tmp, y16, sr=16000)
    try:
        return str(model.recognize(tmp))
    finally:
        os.remove(tmp)


def normalize_hi(t):
    t = unicodedata.normalize("NFC", t or "")
    t = re.sub(r"[।॥.,!?;:'\"\-–—…()\[\]]", " ", t)
    t = t.replace("़", "")          # nukta hatao (ज़ = ज), ASR aksar chhodta hai
    return re.sub(r"\s+", " ", t).strip()


def dehallucinate(hyp):
    """Whisper kabhi ek shabd dohraata reh jaata hai ('आप आप आप...'). 2 se zyada lagataar dohraav hatao."""
    import re as _re
    hyp = _re.sub(r"(.)\1{3,}", r"\1", hyp or "")     # 'गगगगगग' -> 'ग'
    out = []
    for w in hyp.split():
        if len(out) >= 2 and out[-1] == w and out[-2] == w:
            continue
        out.append(w)
    return " ".join(out)


def cer(ref, hyp):
    """Levenshtein / len(ref). 0 = bilkul sahi, 0.1 = 10% akshar galat. (Whisper ka dohraav hata kar)"""
    hyp = dehallucinate(hyp)
    r, h = normalize_hi(ref).replace(" ", ""), normalize_hi(hyp).replace(" ", "")
    h = h[: int(len(r) * 1.6) + 5]          # bhram wala lamba text CER ko 1 se upar na le jaaye
    if not r:
        return 0.0
    prev = list(range(len(h) + 1))
    for i, rc in enumerate(r, 1):
        cur = [i]
        for j, hc in enumerate(h, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (rc != hc)))
        prev = cur
    return round(prev[-1] / len(r), 3)
