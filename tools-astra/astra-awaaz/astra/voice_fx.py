"""
voice_fx.py — kirdaar ki aawaz ko 'rang' dena.

TTS se jo saaf aawaz aati hai, use yahan kirdaar ke hisaab se badalte hain:
  pitch_shift()   -> aawaz moti/patli (semitones mein)
  formant_shift() -> gale ka size (umar/jism), pitch badle bina
  eq()            -> bass/treble (bhaari ya halki aawaz)
  compress()      -> dheemi aur tez aawaz ka fark kam, radio jaisi 'paas' feel
  creature()      -> pishaach/vampire: neeche ki ek aur parat + halka ghisaav
  whisper()       -> fusfusahat (gala band, sirf saans)
  phone()         -> phone/walkie-talkie
  tremble()       -> darr mein kaanpti aawaz
  saturate()      -> halki garmahat/kharash

apply_voice_chain() ek line par kirdaar (config/voices.yaml) + emotion + style
ke hisaab se poori chain chalata hai.
"""
import numpy as np
from scipy import signal

from .utils import SR, sec, db_to_gain, highpass, lowpass, bandpass, envelope, to_mono


# ------------------------------------------------------------ pitch shift
def _time_stretch(x, rate, n_fft=2048, hop=512):
    """Phase-vocoder: aawaz ki speed badlo par pitch wahi rahe. rate>1 = tez."""
    f, t, Z = signal.stft(x, fs=SR, nperseg=n_fft, noverlap=n_fft - hop)
    n_frames = Z.shape[1]
    steps = np.arange(0, n_frames - 1, rate)
    omega = 2 * np.pi * hop * np.arange(Z.shape[0]) / n_fft  # har bin ki ummeed wali phase chaal
    phase = np.angle(Z[:, 0])
    out = np.zeros((Z.shape[0], len(steps)), dtype=np.complex64)
    for i, s in enumerate(steps):
        k = int(s)
        frac = s - k
        a, b = Z[:, k], Z[:, k + 1]
        mag = (1 - frac) * np.abs(a) + frac * np.abs(b)
        out[:, i] = mag * np.exp(1j * phase)
        dphi = np.angle(b) - np.angle(a) - omega
        dphi -= 2 * np.pi * np.round(dphi / (2 * np.pi))
        phase += omega + dphi
    _, y = signal.istft(out, fs=SR, nperseg=n_fft, noverlap=n_fft - hop)
    return y.astype(np.float32)


def pitch_shift(x, semitones):
    """+3 = patli/upar, -4 = moti/neeche. Lambaai wahi rehti hai."""
    if abs(semitones) < 0.05 or len(x) < 4096:
        return x
    ratio = 2.0 ** (semitones / 12.0)
    stretched = _time_stretch(x, 1.0 / ratio)
    y = signal.resample(stretched, len(x)).astype(np.float32)
    return y


# ------------------------------------------------------------ WORLD vocoder (behtar pitch/formant)
def world_shift(x, semitones=0.0, formant=1.0, frame_ms=5.0):
    """
    WORLD vocoder se aawaz ko 3 hisson mein todo: pitch (f0), gale ka aakaar (spectral envelope),
    saans (aperiodicity). Pitch aur aakaar ALAG-ALAG badlo, phir jodo.
    Phase-vocoder se kahin saaf: asli Kokoro Hindi par Whisper ASR se naapa gaya —
    vampire (-4.5 st, formant 0.86) CER 0.58 -> 0.08, bachcha (+3.5, 1.15) 0.39 -> 0.04.
    """
    import pyworld as pw
    xd = x.astype(np.float64)
    f0, t = pw.dio(xd, SR, frame_period=frame_ms)
    f0 = pw.stonemask(xd, f0, t, SR)
    sp = pw.cheaptrick(xd, f0, t, SR)
    ap = pw.d4c(xd, f0, t, SR)
    f0 = f0 * 2.0 ** (semitones / 12.0)
    if abs(formant - 1.0) > 1e-3:
        n = sp.shape[1]
        bins = np.arange(n)
        src = np.clip(bins / formant, 0, n - 1)
        sp = np.stack([np.interp(src, bins, row) for row in sp])
        ap = np.stack([np.interp(src, bins, row) for row in ap])
    y = pw.synthesize(f0, sp, ap, SR, frame_ms)[: len(x)]
    y = np.pad(y, (0, max(0, len(x) - len(y)))).astype(np.float32)
    return y * (np.sqrt(np.mean(x ** 2)) / (np.sqrt(np.mean(y ** 2)) + 1e-9))


def voice_shift(x, semitones=0.0, formant=1.0, fast=False):
    """Pitch + formant: WORLD ho to WORLD (saaf), warna/fast par phase-vocoder (tez)."""
    if abs(semitones) < 0.05 and abs(formant - 1.0) < 0.005:
        return x
    if fast:
        return formant_shift(pitch_shift(x, semitones), formant)
    try:
        return world_shift(x, semitones, formant)
    except ImportError:
        return formant_shift(pitch_shift(x, semitones), formant)


# ------------------------------------------------------------ formant (umar / jism ka size)
def formant_shift(x, ratio, n_fft=1024, hop=256, lifter=30):
    """
    Pitch wahi, par gale/munh ka 'size' badlo. ratio 1.12 = chhota gala (bachcha/aurat jaisa),
    0.88 = bada gala (bhaari aadmi, rakshas). Pitch aur formant alag-alag ghumane se
    ek hi TTS aawaz se bahut saari alag aawazein banti hain.
    Tareeka: har frame ka spectral envelope (cepstrum se) nikaalo, use frequency mein
    khincho/sikodo, aur purane envelope ki jagah laga do.
    """
    if abs(ratio - 1.0) < 0.01 or len(x) < n_fft * 2:
        return x
    _, _, Z = signal.stft(x, fs=SR, nperseg=n_fft, noverlap=n_fft - hop)
    mag, ph = np.abs(Z), np.angle(Z)
    logm = np.log(mag + 1e-9)
    cep = np.fft.irfft(logm, axis=0)
    cep[lifter:-lifter] = 0                        # sirf dheemi lehar = envelope
    env = np.fft.rfft(cep, axis=0).real[: mag.shape[0]]
    bins = np.arange(mag.shape[0])
    src = np.clip(bins / ratio, 0, mag.shape[0] - 1)
    env_w = np.empty_like(env)
    for j in range(env.shape[1]):                   # har frame ka envelope khincho
        env_w[:, j] = np.interp(src, bins, env[:, j])
    new = np.exp(logm - env + env_w)
    _, y = signal.istft(new * np.exp(1j * ph), fs=SR, nperseg=n_fft, noverlap=n_fft - hop)
    y = y[: len(x)].astype(np.float32)
    if len(y) < len(x):
        y = np.pad(y, (0, len(x) - len(y)))
    return y * (np.sqrt(np.mean(x ** 2)) / (np.sqrt(np.mean(y ** 2)) + 1e-9))


# ------------------------------------------------------------ EQ / dynamics
def shelf(x, freq, gain_db, kind="low"):
    """Seedha shelf: low = bass, high = treble. Band ko alag karke gain lagao."""
    if abs(gain_db) < 0.1:
        return x
    part = lowpass(x, freq) if kind == "low" else highpass(x, freq)
    return (x + part * (db_to_gain(gain_db) - 1.0)).astype(np.float32)


def eq(x, bass_db=0.0, treble_db=0.0, presence_db=0.0):
    x = shelf(x, 200, bass_db, "low")
    x = shelf(x, 6000, treble_db, "high")
    if abs(presence_db) > 0.1:  # 2-4 kHz = aawaz 'saamne' lagti hai
        x = (x + bandpass(x, 2000, 4500) * (db_to_gain(presence_db) - 1)).astype(np.float32)
    return x


def compress(x, threshold_db=-24, ratio=3.0, attack=0.005, release=0.12, makeup_db=None):
    env = envelope(x, attack, release)
    lvl = 20 * np.log10(np.maximum(env, 1e-6))
    over = np.maximum(0.0, lvl - threshold_db)
    gain_db = -over * (1 - 1 / ratio)
    if makeup_db is None:
        makeup_db = -threshold_db * (1 - 1 / ratio) * 0.5
    g = db_to_gain(gain_db + makeup_db)
    return (x * (g if x.ndim == 1 else g[:, None])).astype(np.float32)


def saturate(x, drive=2.0):
    """tanh se halka ghisaav. drive 1.5-4 theek hai."""
    if drive <= 1.0:
        return x
    return (np.tanh(x * drive) / np.tanh(drive)).astype(np.float32)


# ------------------------------------------------------------ kirdaar wale effects
def creature(x, depth=0.5, fast=False):
    """
    Vampire/pishaach. ASR jaanch ke baad dobara banaya: purana version (bhaari parat + tez
    ghisaav) shabd mita deta tha (CER 0.08 -> 0.50). Ab:
      - octave-neeche parat sirf 700 Hz ke neeche (jism/bhaaripan, vyanjan nahi dhakti)
      - ghisaav halka, sirf neeche ke hisse par
      - saans/hawa ki patli parat upar (thandi, 'sarsaraati' feel), shabdon ke saath chalti
    """
    try:
        if fast:
            raise ImportError
        low = world_shift(x, -12, 0.85)
    except ImportError:
        low = pitch_shift(x, -12)
    low = saturate(lowpass(low, 700, order=4) * 1.5, 1.3 + depth)
    rng = np.random.default_rng(11)
    env = envelope(x, 0.004, 0.05)
    hiss = bandpass(rng.standard_normal(len(x)).astype(np.float32), 2500, 9000)
    hiss *= env / (np.sqrt(np.mean(hiss ** 2)) + 1e-9) * 0.25 * depth
    return (x + low * (0.5 * depth) + hiss).astype(np.float32)


def whisper(x):
    """
    Fusfusahat: gale ki aawaz aadhi, saans ka shor aawaz ke lifafe ke saath.
    ASR jaanch se maatra tay: purana (highpass 900 Hz, 35%) shabd mita deta tha (CER 0.45),
    ab (600 Hz, 50%, saans 0.3) CER 0.22 — fusfusahat bhi, samajh bhi.
    """
    rng = np.random.default_rng(7)
    env = envelope(x, 0.003, 0.05)
    env = env / (env.max() + 1e-9)
    breath = bandpass(rng.standard_normal(len(x)).astype(np.float32), 1500, 7000)
    breath = breath / (np.abs(breath).max() + 1e-9)
    voiced = highpass(x, 600, order=4) * 0.5
    y = voiced + breath * env * 0.3 * np.abs(x).max()
    return y.astype(np.float32)


def phone(x):
    y = bandpass(x, 350, 3400, order=4)
    return saturate(y * 2.0, 2.5)


def tremble(x, rate=7.0, depth=0.18):
    """Darr: volume mein kaampan + bahut halka pitch wobble."""
    t = np.arange(len(x)) / SR
    am = 1.0 - depth * (0.5 + 0.5 * np.sin(2 * np.pi * rate * t))
    return (x * am).astype(np.float32)


def shout(x):
    return compress(saturate(eq(x, bass_db=-2, presence_db=4) * 1.3, 2.2),
                    threshold_db=-18, ratio=4)


EMOTION_FX = {
    "scared": lambda x: tremble(x),
    "shout": shout,
    "weak": lambda x: lowpass(x, 5500) * 0.8,
    "sad": lambda x: lowpass(x, 7000),
    "angry": lambda x: saturate(eq(x, presence_db=3), 1.6),
}


def apply_voice_chain(x, voice_cfg, emotion="normal", style=None, presence_offset=0.0,
                      treble_offset=0.0, fast=False):
    """
    Ek dialogue line par kirdaar ki poori chain.
    voice_cfg config/voices.yaml se aata hai, jaise:
      pitch: -3, bass: 3, treble: -1, presence: 2, creature: 0.6, saturate: 1.3
    """
    x = to_mono(x)
    x = highpass(x, 70)  # rumble hatao
    x = voice_shift(x, float(voice_cfg.get("pitch", 0)), float(voice_cfg.get("formant", 1.0)), fast)
    x = eq(x, voice_cfg.get("bass", 0), voice_cfg.get("treble", 0) + treble_offset,
           voice_cfg.get("presence", 1.5) + presence_offset)
    if voice_cfg.get("creature"):
        x = creature(x, float(voice_cfg["creature"]), fast)
    if voice_cfg.get("saturate"):
        x = saturate(x, float(voice_cfg["saturate"]))
    if emotion in EMOTION_FX:
        x = EMOTION_FX[emotion](x)
    if style == "whisper":
        x = whisper(x)
    elif style == "phone":
        x = phone(x)
    x = compress(x, threshold_db=-22, ratio=2.5)
    return x.astype(np.float32)
