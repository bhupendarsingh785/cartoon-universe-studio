"""
tts.py — text se aawaz. Sab engine ek hi tarah se: synth(text, voice, emotion, seed, speed).

  recorded : recordings/ mein insaani recording (sabse asli, hamesha pehle)
  kokoro   : Kokoro-82M (Hindi: hf_alpha, hf_beta, hm_omega, hm_psi). 82M params, CPU par tez.
             Voices ko MILA kar nayi aawazein: "hf_alpha*0.6+hm_psi*0.4"
  pocket   : Pocket-TTS Hindi (110M). Kisi bhi chhoti reference recording se aawaz CLONE.
             CPU par real-time se tez. Har kirdaar = ek reference clip.
  parler   : Indic Parler-TTS. Aawaz ko shabdon mein batao. Bhaari, par 'voice design' ke liye
             best: isse har kirdaar ki reference clip banao, phir pocket se tez clone.
  espeak   : robot, phone par offline test
  dummy    : nakli 'baba-baba', bina kuch install kiye test

Cache: cache/tts/ (engine + text + voice + emotion + seed + speed ka hash).
Dobara render = sirf nayi/badli lines banti hain.
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile

import numpy as np

from .utils import SR, load_audio, save_wav, sec, trim_silence, fade, resample

ROOT = os.path.dirname(os.path.dirname(__file__))
CACHE_DIR = os.path.join(ROOT, "cache", "tts")
REC_DIR = os.path.join(ROOT, "recordings")

EMOTION_DESC = {
    "normal": "speaks at a natural pace with a calm tone",
    "scared": "speaks quickly in a trembling, fearful and breathy voice",
    "angry": "speaks loudly and sharply with an angry, intense tone",
    "sad": "speaks slowly in a soft, sad and heavy voice",
    "happy": "speaks with a bright, cheerful and lively tone",
    "mysterious": "speaks slowly and deeply in a mysterious, low tone",
    "weak": "speaks slowly and weakly, almost out of breath",
    "shout": "shouts loudly with high energy",
    "evil_laugh": "speaks with a slow, menacing and sinister tone",
}
EMOTION_SPEED = {"scared": 1.12, "angry": 1.06, "shout": 1.05, "sad": 0.88,
                 "weak": 0.85, "mysterious": 0.88, "evil_laugh": 0.9}
QUALITY_DESC = "The recording is very clear and close-up, with no background noise."


def _cache_path(engine, text, extra):
    h = hashlib.sha1(f"{engine}|{text}|{extra}".encode("utf-8")).hexdigest()[:16]
    return os.path.join(CACHE_DIR, f"{engine}_{h}.wav")


def split_long(text, max_words=22):
    if len(text.split()) <= max_words:
        return [text]
    parts = [p.strip() for p in re.split(r"(?<=[।!?,.])\s+", text) if p.strip()]
    chunks, cur = [], ""
    for p in parts:
        if cur and len((cur + " " + p).split()) > max_words:
            chunks.append(cur)
            cur = p
        else:
            cur = (cur + " " + p).strip()
    if cur:
        chunks.append(cur)
    return chunks


def _stretch_to_speed(x, speed):
    """Jo engine speed nahi samajhta, uski aawaz ko baad mein tez/dheema (pitch wahi)."""
    if abs(speed - 1.0) < 0.02:
        return x
    from .voice_fx import _time_stretch
    return _time_stretch(x, speed)


# ================================================================== engines
class RecordedEngine:
    name = "recorded"

    @staticmethod
    def find(line_id, speaker):
        for p in (os.path.join(REC_DIR, speaker, line_id), os.path.join(REC_DIR, line_id)):
            for ext in (".wav", ".mp3", ".ogg", ".m4a", ".flac"):
                if os.path.exists(p + ext):
                    return p + ext
        return None


class KokoroEngine:
    """
    Kokoro-82M, Hindi voices: hf_alpha, hf_beta (aurat), hm_omega, hm_psi (aadmi). 24 kHz.

    Do tareeke (pehla mile to wahi):
      1. kokoro-onnx  (pip install kokoro-onnx) — torch nahi chahiye, halka, tez.
         Model GitHub release se apne aap download (HF token nahi chahiye):
           models/kokoro-v1.0.onnx (310 MB)  ya  ASTRA_KOKORO_MODEL=...int8.onnx (88 MB, phone ke liye)
           models/voices-v1.0.bin (27 MB)
      2. kokoro (torch) — pip install kokoro
    """
    name = "kokoro"
    HINDI = ["hf_alpha", "hf_beta", "hm_omega", "hm_psi"]
    REL = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
    MODEL_DIR = os.environ.get("ASTRA_MODEL_DIR", os.path.join(ROOT, "models"))

    def __init__(self):
        self.k = None
        self.pipe = None
        self.voices = {}

    def _fetch(self, fname):
        path = os.path.join(self.MODEL_DIR, fname)
        if not os.path.exists(path):
            import urllib.request
            os.makedirs(self.MODEL_DIR, exist_ok=True)
            print(f"  [kokoro] {fname} download ho raha hai (ek baar)...")
            urllib.request.urlretrieve(self.REL + fname, path + ".part")
            os.replace(path + ".part", path)
        return path

    def _load(self):
        if self.k is not None or self.pipe is not None:
            return
        try:
            from kokoro_onnx import Kokoro
            model = os.environ.get("ASTRA_KOKORO_MODEL", "kokoro-v1.0.onnx")
            self.k = Kokoro(self._fetch(model), self._fetch("voices-v1.0.bin"))
        except ImportError:
            from kokoro import KPipeline
            self.pipe = KPipeline(lang_code="h")

    def voice_tensor(self, formula):
        """'hf_alpha*0.6+hm_psi*0.4' -> milayi hui aawaz (weights normalize hote hain)."""
        if formula in self.voices:
            return self.voices[formula]
        parts = []
        for term in formula.replace(" ", "").split("+"):
            name, _, w = term.partition("*")
            parts.append((name, float(w) if w else 1.0))
        total = sum(w for _, w in parts)
        vt = None
        for name, w in parts:
            if self.k is not None:
                t = self.k.get_voice_style(name) * (w / total)
            else:
                import torch
                from huggingface_hub import hf_hub_download
                t = torch.load(hf_hub_download("hexgrad/Kokoro-82M", f"voices/{name}.pt"),
                               weights_only=True) * (w / total)
            vt = t if vt is None else vt + t
        self.voices[formula] = vt
        return vt

    def synth(self, text, voice, emotion, seed=0, speed=1.0):
        self._load()
        vt = self.voice_tensor(voice.get("kokoro_voice", "hm_omega"))
        sp = float(np.clip(speed * EMOTION_SPEED.get(emotion, 1.0) * float(voice.get("speed", 1.0)), 0.5, 2.0))
        if self.k is not None:
            audio, sr = self.k.create(text, voice=vt, speed=sp, lang="hi")
            return resample(np.asarray(audio, np.float32), sr, SR)
        import torch
        torch.manual_seed(seed)
        chunks = [a for _, _, a in self.pipe(text, voice=vt, speed=sp, split_pattern=r"\n+")]
        audio = np.concatenate([c.numpy() if hasattr(c, "numpy") else np.asarray(c) for c in chunks])
        return resample(audio.astype(np.float32), 24000, SR)


class PocketEngine:
    """
    Pocket-TTS Hindi: reference clip se clone. voices.yaml mein:
      ref: voices_ref/RAKTESH.wav            (sab emotions ke liye)
      refs: {scared: voices_ref/MEERA_scared.wav, ...}   (emotion ke hisaab se alag clip)
    Model card ki salah: Hindi text bina punctuation ke behtar chalta hai.
    """
    name = "pocket"
    MODEL = os.environ.get("ASTRA_POCKET_MODEL", "saryps-labs/pocket-tts-hindi")

    def __init__(self):
        self.model = None
        self.states = {}

    def _load(self):
        if self.model is None:
            from pocket_tts import TTSModel
            self.model = TTSModel.load_model(self.MODEL)

    def _ref(self, voice, emotion):
        refs = voice.get("refs") or {}
        r = refs.get(emotion) or voice.get("ref")
        if not r:
            raise RuntimeError("pocket engine ke liye voices.yaml mein 'ref' clip chahiye "
                               "(python -m astra.cast se ban sakti hai)")
        return r if os.path.isabs(r) else os.path.join(ROOT, r)

    def synth(self, text, voice, emotion, seed=0, speed=1.0):
        import torch
        self._load()
        ref = self._ref(voice, emotion)
        if ref not in self.states:
            self.states[ref] = self.model.get_state_for_audio_prompt(ref)
        torch.manual_seed(seed)
        clean = re.sub(r"[।॥.,!?;:'\"\-–—…()]", " ", text)
        clean = re.sub(r"\s+", " ", clean).strip()
        audio = self.model.generate_audio(self.states[ref], clean)
        audio = audio.numpy() if hasattr(audio, "numpy") else np.asarray(audio)
        x = resample(audio.astype(np.float32), self.model.sample_rate, SR)
        return _stretch_to_speed(x, speed * EMOTION_SPEED.get(emotion, 1.0))


class ParlerEngine:
    name = "parler"
    MODEL = "ai4bharat/indic-parler-tts"

    def __init__(self):
        self.model = None

    def _load(self):
        if self.model is not None:
            return
        from parler_tts import ParlerTTSForConditionalGeneration
        from transformers import AutoTokenizer
        print("  [parler] model load ho raha hai (pehli baar der lagegi)...")
        self.model = ParlerTTSForConditionalGeneration.from_pretrained(self.MODEL)
        self.tok = AutoTokenizer.from_pretrained(self.MODEL)
        self.desc_tok = AutoTokenizer.from_pretrained(self.model.config.text_encoder._name_or_path)
        self.sr = self.model.config.sampling_rate

    def describe(self, voice, emotion, speed=1.0):
        spk = voice.get("speaker", "Rohit")
        base = voice.get("description", "is clear with a moderate pitch")
        pace = "" if abs(speed - 1) < 0.05 else (" slightly faster" if speed > 1 else " slightly slower")
        return (f"{spk}'s voice {base}. {spk} {EMOTION_DESC.get(emotion, EMOTION_DESC['normal'])}"
                f"{pace}. {QUALITY_DESC}")

    def synth(self, text, voice, emotion, seed=0, speed=1.0):
        import torch
        self._load()
        torch.manual_seed(seed)
        d = self.desc_tok(self.describe(voice, emotion, speed), return_tensors="pt")
        p = self.tok(text, return_tensors="pt")
        with torch.inference_mode():
            gen = self.model.generate(input_ids=d.input_ids, attention_mask=d.attention_mask,
                                      prompt_input_ids=p.input_ids,
                                      prompt_attention_mask=p.attention_mask, do_sample=True)
        return resample(gen.cpu().numpy().squeeze().astype(np.float32), self.sr, SR)


class EspeakEngine:
    name = "espeak"

    def synth(self, text, voice, emotion, seed=0, speed=1.0):
        exe = shutil.which("espeak-ng") or shutil.which("espeak")
        if not exe:
            raise RuntimeError("espeak-ng install nahi hai (Termux: pkg install espeak)")
        wpm = int(150 * speed * EMOTION_SPEED.get(emotion, 1.0))
        pitch = int(voice.get("espeak_pitch", 50)) + (seed % 7) - 3
        tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False).name
        subprocess.run([exe, "-v", voice.get("espeak_voice", "hi"), "-s", str(wpm),
                        "-p", str(pitch), "-w", tmp, text], check=True)
        x = load_audio(tmp)
        os.remove(tmp)
        return x


class DummyEngine:
    """Nakli bolne ki lay. seed se har candidate alag (best-of-N test ke liye)."""
    name = "dummy"

    def synth(self, text, voice, emotion, seed=0, speed=1.0):
        h = int(hashlib.md5(text.encode()).hexdigest()[:8], 16)
        rng = np.random.default_rng(h + seed * 7919)
        f0 = float(voice.get("dummy_f0", 140))
        sp = speed * EMOTION_SPEED.get(emotion, 1.0)
        var = rng.uniform(0.04, 0.22)            # har candidate ki 'zindagi' alag
        out = []
        for w in text.split():
            for _ in range(max(1, min(3, len(w) // 3))):
                L = sec(rng.uniform(0.11, 0.2) / sp)
                t = np.arange(L) / SR
                f = f0 * (1 + var * rng.standard_normal()) * (1 - 0.1 * t / t[-1])
                ph = 2 * np.pi * np.cumsum(f) / SR
                v = sum(a * np.sin(k * ph) for k, a in enumerate((1, .6, .4, .3, .2, .1), 1))
                out.append((v * np.abs(np.sin(np.pi * t / t[-1])) ** 0.7).astype(np.float32))
            out.append(np.zeros(sec(0.06 / sp), np.float32))
        return np.concatenate(out) * 0.3


ENGINES = {"kokoro": KokoroEngine, "pocket": PocketEngine, "parler": ParlerEngine,
           "espeak": EspeakEngine, "dummy": DummyEngine}
_instances = {}


def engine(name):
    if name not in _instances:
        if name not in ENGINES:
            raise KeyError(f"engine '{name}' nahi hai. Uplabdh: {list(ENGINES)}")
        _instances[name] = ENGINES[name]()
    return _instances[name]


def _synth_cached(eng_name, text, voice, emotion, seed, speed):
    key = json.dumps({k: voice[k] for k in sorted(voice) if k not in ("level_db",)},
                     ensure_ascii=False, default=str)
    cp = _cache_path(eng_name, text, f"{key}|{emotion}|{seed}|{speed:.3f}")
    if os.path.exists(cp):
        return load_audio(cp)
    x = engine(eng_name).synth(text, voice, emotion, seed=seed, speed=speed)
    x = trim_silence(x)
    os.makedirs(CACHE_DIR, exist_ok=True)
    save_wav(cp, x)
    return x


_PRON = None


def pronounce(text):
    """config/pronounce.yaml ki spellings lagao (sirf TTS ke liye)."""
    global _PRON
    if _PRON is None:
        _PRON = {}
        p = os.path.join(ROOT, "config", "pronounce.yaml")
        if os.path.exists(p):
            import yaml
            _PRON = {str(k): str(v) for k, v in (yaml.safe_load(open(p, encoding="utf-8")) or {}).items()}
    for k, v in _PRON.items():
        text = text.replace(k, v)
    return text


def _join_phrases(pieces, emotion, seed):
    """Tukde + ruk + (zaroorat ho to) saans jodo."""
    from .realism import breath_sound
    rng = np.random.default_rng(seed)
    out = []
    for i, (x, ph) in enumerate(pieces):
        if i > 0:
            gap = pieces[i - 1][1]["pause_after"] * (0.85 + 0.3 * rng.random())
            if ph.get("breath_before") and gap >= 0.18:
                rms = 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
                bdur = min(gap * 0.9, 0.5 if emotion != "scared" else 0.28)
                b = breath_sound(bdur, rms - (10 if emotion in ("scared", "weak") else 15), rng)
                rest = max(0, sec(gap) - len(b))
                out += [np.zeros(rest // 2, np.float32), b, np.zeros(rest - rest // 2, np.float32)]
            else:
                out.append(np.zeros(sec(gap), np.float32))
        out.append(x)
    return np.concatenate(out)


def speak(line, voice, engine_override=None, speed=1.0, seed_offset=0, realism=1.0):
    """
    Ek line -> (aawaz, engine). Recording ho to wahi (insaani aawaz par realism nahi lagta).
    line["phrases"] (director se) ho to har tukda alag banta hai, apne sur (contour) ke saath,
    beech mein asli ruk aur saans. Phir realism.humanize: jitter, shimmer, saans, de-ess.
    """
    rec = RecordedEngine.find(line["id"], line["speaker"])
    if rec:
        return fade(trim_silence(load_audio(rec)), 0.01, 0.03), "recorded"
    eng_name = engine_override or voice.get("engine", "kokoro")
    seed = int(voice.get("seed", 0)) + seed_offset
    emotion = line.get("emotion", "normal")
    plan = line.get("phrases") or [{"text": t, "contour": "statement", "pause_after": 0.15,
                                     "breath_before": False} for t in split_long(line["text"])]
    pieces = []
    for j, ph in enumerate(plan):
        x = _synth_cached(eng_name, pronounce(ph["text"]), voice, emotion, seed, speed)
        if realism > 0:
            from .realism import humanize
            x = humanize(x, emotion, float(line.get("intensity", 0.6)) * realism,
                         ph.get("contour", "statement"), seed=seed + j, style=line.get("style"))
        pieces.append((x, ph))
    out = _join_phrases(pieces, emotion, seed)
    if not np.isfinite(out).all():          # suraksha: koi filter NaN de to bina filter wali aawaz
        print(f"  [suraksha] {line['id']}: filter ne NaN diya, saaf aawaz use")
        out = np.nan_to_num(out)
    return fade(out, 0.01, 0.03), eng_name


JITTER = [1.0, 0.96, 1.04, 0.93, 1.07, 1.0, 0.98, 1.02]


def speak_candidates(line, voice, n, engine_override=None, speed=1.0, realism=1.0, order=None,
                     seed_shift=0):
    """
    Ek line ke n alag versions: alag seed + halka speed farak (+ realism ki random lehar alag).
    order: memory batati hai kaunsa version pehle jeeta, wahi pehle banao.
    """
    if RecordedEngine.find(line["id"], line["speaker"]):
        return [speak(line, voice, engine_override, speed) + (0,)]
    order = order or list(range(n))
    out = []
    for k in order[:n]:
        a, e = speak(line, voice, engine_override, speed * JITTER[k % len(JITTER)],
                     seed_offset=101 * k + seed_shift, realism=realism)
        out.append((a, e, k))
    return out
