"""
realism.py — TTS ki 'machine' wali aawaz ko insaani banane ke filter. Ek ke baad ek, parton mein.

TTS aawaz kyun nakli lagti hai (aur yahan har ek ka ilaaj):
  1. Sur sapaat, har vaakya ek jaisa         -> intonation(): sawaal par upar, vismay par chhalaang,
                                                  baat ke ant mein neeche (declination), emotion ka base
  2. Pitch 'bilkul' sthir (insaan kaanpta hai) -> micro_jitter(): 4-9 Hz ki chhoti random lehar (±cents)
  3. Volume bilkul sthir                       -> shimmer(): halka amplitude utaar-chadhaav
  4. Saans ki aawaz hi nahi                    -> breathiness(): gale se nikalti hawa (emotion ke hisaab)
                                                  + breath_sound(): lines/phrases ke beech saans
  5. Rukna mechanical                           -> phrase-wise TTS + ruk ki lambaai punctuation/emotion se
                                                  (ye tts.py + brain/director.py karte hain)
  6. 'S/sh' chubhta hai                          -> deess()
  7. Digital sannata (bilkul 0)                 -> air(): bahut halka kamre ka shor aawaz ke neeche

Har filter ka asar verify suite (tests/verify.py) mein naap kar jaancha jaata hai.
humanize() emotion + intensity se sab filters ek saath, sahi kram mein chalata hai.
"""
import numpy as np
from scipy import signal

from .utils import SR, sec, db_to_gain, highpass, bandpass, lowpass, envelope, to_mono, fade

# emotion -> (base pitch st, declination st, jitter cents, shimmer dB, breathiness, tempo)
EMOTION_STYLE = {
    "normal":     (0.0, -1.0, 6, 0.4, 0.05, 1.00),
    "scared":     (0.9, -0.4, 22, 1.4, 0.30, 1.06),
    "angry":      (0.6, -1.6, 10, 1.0, 0.08, 1.03),
    "shout":      (1.2, -1.2, 12, 1.2, 0.06, 1.02),
    "sad":        (-0.7, -2.2, 12, 0.9, 0.22, 0.94),
    "weak":       (-0.3, -2.0, 18, 1.6, 0.38, 0.92),
    "mysterious": (-0.6, -0.8, 5, 0.5, 0.12, 0.95),
    "happy":      (0.8, -0.6, 8, 0.6, 0.06, 1.04),
    "evil_laugh": (-0.4, -1.4, 7, 0.6, 0.10, 0.96),
}


# ------------------------------------------------------------ pitch ki chaal (contour)
def contour_curve(n, kind, intensity=1.0, base=0.0, decl=-1.0):
    """
    n samples ke liye semitone curve.
      statement : dheere neeche (declination)
      question  : aakhri ~35% mein upar (+2.2 st)
      exclaim   : shuru ke 30% par chhalaang (+1.8 st), phir neeche
      trail     : '...' — dheere neeche aur thoda zyada
      flat      : sirf base
    """
    t = np.linspace(0, 1, n, dtype=np.float32)
    c = np.full(n, base, np.float32) + decl * t * intensity
    if kind == "question":
        c += 2.2 * intensity * np.clip((t - 0.65) / 0.35, 0, 1) ** 1.5
    elif kind == "exclaim":
        c += 1.8 * intensity * np.exp(-((t - 0.3) / 0.18) ** 2)
    elif kind == "trail":
        c += -0.8 * intensity * t ** 2
    return c


def apply_pitch_curve(x, semis):
    """
    Samay ke saath badalti pitch (variable-rate resampling). Lambaai mein halka farak aata hai
    (jahan sur upar, wahan aawaz thodi tez — insaan bhi aisa karta hai); kul lambaai
    end mein wapas barabar kar di jaati hai.
    """
    if np.max(np.abs(semis)) < 0.05 or len(x) < 2048:
        return x
    rate = 2.0 ** (semis / 12.0)
    pos = np.concatenate([[0.0], np.cumsum(rate[:-1])])
    pos = pos[pos < len(x) - 1]
    y = np.interp(pos, np.arange(len(x)), x).astype(np.float32)
    # kul lambaai wapas (pitch par asar kiye bina)
    if abs(len(y) - len(x)) > sec(0.02):
        from .voice_fx import _time_stretch
        y = _time_stretch(y, len(y) / len(x))
    y = y[: len(x)]
    return np.pad(y, (0, max(0, len(x) - len(y)))).astype(np.float32)


# ------------------------------------------------------------ jitter / shimmer
def _smooth_noise(n, rate_hz, rng):
    pts = max(4, int(n / SR * rate_hz) + 2)
    v = rng.standard_normal(pts)
    return np.interp(np.arange(n), np.linspace(0, n, pts), v).astype(np.float32)


def micro_jitter(x, cents=8, rng=None):
    """Pitch mein bahut chhoti, random, tez lehar. Insaani gale ki pehchaan."""
    if cents <= 0:
        return x
    rng = rng or np.random.default_rng(0)
    semis = _smooth_noise(len(x), 7.0, rng) * (cents / 100.0)
    return apply_pitch_curve(x, semis)


def shimmer(x, db=0.6, rng=None):
    if db <= 0:
        return x
    rng = rng or np.random.default_rng(1)
    g = db_to_gain(_smooth_noise(len(x), 9.0, rng) * db)
    return (x * g).astype(np.float32)


# ------------------------------------------------------------ saans
def breathiness(x, amount=0.1, rng=None):
    """Aawaz ke saath gale se nikalti hawa: aawaz ke lifafe par chalne wala shor."""
    if amount <= 0:
        return x
    rng = rng or np.random.default_rng(2)
    env = envelope(x, 0.004, 0.04)
    env = env / (env.max() + 1e-9)
    noise = bandpass(rng.standard_normal(len(x)).astype(np.float32), 1200, 8000)
    noise /= (np.sqrt(np.mean(noise ** 2)) + 1e-9)
    rms = np.sqrt(np.mean(x ** 2)) + 1e-9
    return (x * (1 - 0.3 * amount) + noise * env * rms * amount * 0.9).astype(np.float32)


def breath_sound(dur=0.38, level_db=-24, rng=None, inhale=True):
    """Ek saans (andar). Aawaz ke level ke hisaab se mixer isko dheema rakhta hai."""
    rng = rng or np.random.default_rng(3)
    n = sec(dur)
    t = np.linspace(0, 1, n, dtype=np.float32)
    shape = np.abs(np.sin(np.pi * t)) ** 1.5 if inhale else np.exp(-4 * t)
    b = bandpass(rng.standard_normal(n).astype(np.float32), 700, 5500)
    b = b / (np.abs(b).max() + 1e-9) * shape
    return (b * db_to_gain(level_db)).astype(np.float32)


# ------------------------------------------------------------ de-ess / air
def deess(x, thresh_db=-8, ratio=4.0):
    """'s/sh' band (5-9 kHz) baaki aawaz se zyada tez ho to sirf us band ko dabao."""
    # zero-phase filter: tabhi 'x - s' sach mein baaki aawaz hai (IIR ka phase-shift band ko
    # 'rest' mein waapas chhod deta tha — verify suite ne ye galti pakdi)
    sos = signal.butter(4, [5000 / (SR / 2), 9000 / (SR / 2)], btype="band", output="sos")
    s = signal.sosfiltfilt(sos, x).astype(np.float32)
    rest = x - s
    es = envelope(s, 0.002, 0.03)
    er = envelope(rest, 0.002, 0.03) + 1e-9
    over = 20 * np.log10(es / er + 1e-9) - thresh_db
    red = np.where(over > 0, -over * (1 - 1 / ratio), 0.0)
    g = db_to_gain(np.maximum(red, -18))
    return (rest + s * g).astype(np.float32)


def air(x, level_db=-58, rng=None):
    rng = rng or np.random.default_rng(4)
    a = lowpass(rng.standard_normal(len(x)).astype(np.float32), 3000) * db_to_gain(level_db)
    return (x + a).astype(np.float32)


# ------------------------------------------------------------ sab ek saath
def humanize(x, emotion="normal", intensity=0.6, contour="statement", seed=0, style=None):
    """
    Ek phrase/line par poori realism chain.
    intensity 0..1 : bhaav kitna gehra (director script se andaaza lagata hai)
    contour        : statement / question / exclaim / trail / flat
    """
    x = to_mono(x).astype(np.float32)
    if len(x) < sec(0.08):
        return x
    rng = np.random.default_rng(seed)
    base, decl, jit, shim, breath, _ = EMOTION_STYLE.get(emotion, EMOTION_STYLE["normal"])
    k = 0.5 + intensity            # 0.5 .. 1.5
    curve = contour_curve(len(x), contour, k, base * k, decl)
    x = apply_pitch_curve(x, curve)
    x = micro_jitter(x, jit * k, rng)
    x = shimmer(x, shim * k, rng)
    if style != "whisper":
        x = breathiness(x, min(0.6, breath * k), rng)
    x = deess(x)
    return fade(x, 0.005, 0.02)
