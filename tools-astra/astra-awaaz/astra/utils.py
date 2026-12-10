"""
utils.py — ASTRA Awaaz ki buniyaadi audio cheezein.

Poore system mein audio ek hi roop mein chalta hai:
  numpy float32 array, shape (samples, 2) = stereo, sample rate SR = 44100.
Mono awaaz shape (samples,) hoti hai, use stereo banane ke liye to_stereo().

Yahan sirf numpy + scipy use hote hain, taaki ye phone (Termux) par bhi chale.
"""
import os
import shutil
import subprocess
import tempfile

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 44100  # poore system ka ek hi sample rate


# ---------------------------------------------------------------- samay
def sec(s):
    """Seconds ko samples mein badlo. sec(0.5) -> 22050"""
    return int(round(s * SR))


def db_to_gain(db):
    """-6 dB -> 0.5 (lagbhag). Volume hamesha dB mein sochna aasaan hota hai."""
    return 10.0 ** (db / 20.0)


# ---------------------------------------------------------------- shape
def to_mono(x):
    x = np.asarray(x, dtype=np.float32)
    return x.mean(axis=1) if x.ndim == 2 else x


def to_stereo(x):
    x = np.asarray(x, dtype=np.float32)
    if x.ndim == 1:
        return np.stack([x, x], axis=1)
    return x


def resample(x, sr_from, sr_to=SR):
    """Kisi bhi sample rate ki file ko 44100 par laao (polyphase, achhi quality)."""
    if sr_from == sr_to:
        return x.astype(np.float32)
    g = np.gcd(int(sr_from), int(sr_to))
    return signal.resample_poly(x, sr_to // g, sr_from // g, axis=0).astype(np.float32)


# ---------------------------------------------------------------- fades
def fade(x, fade_in=0.01, fade_out=0.01):
    """Shuru aur aakhir mein halka fade, taaki 'tik' ki aawaz na aaye."""
    x = np.array(x, dtype=np.float32, copy=True)
    n = len(x)
    fi, fo = min(sec(fade_in), n // 2), min(sec(fade_out), n // 2)
    if fi > 0:
        ramp = np.linspace(0, 1, fi, dtype=np.float32)
        x[:fi] *= ramp if x.ndim == 1 else ramp[:, None]
    if fo > 0:
        ramp = np.linspace(1, 0, fo, dtype=np.float32)
        x[n - fo:] *= ramp if x.ndim == 1 else ramp[:, None]
    return x


def trim_silence(x, threshold_db=-45, pad=0.04):
    """TTS aksar aage-peeche khaali jagah chhodta hai. Use kaat do."""
    m = np.abs(np.nan_to_num(to_mono(x)))
    if m.size == 0:
        return x
    if m.max() == 0:
        return x
    thr = m.max() * db_to_gain(threshold_db)
    idx = np.where(m > thr)[0]
    if len(idx) == 0:
        return x
    a = max(0, idx[0] - sec(pad))
    b = min(len(x), idx[-1] + sec(pad))
    return x[a:b]


def peak_normalize(x, peak_db=-1.0):
    p = np.max(np.abs(x))
    return x if p == 0 else (x / p * db_to_gain(peak_db)).astype(np.float32)


def rms_db(x):
    r = np.sqrt(np.mean(np.square(to_mono(x)), dtype=np.float64))
    return -120.0 if r <= 0 else 20 * np.log10(r)


def match_rms(x, target_db=-20.0):
    """Har dialogue line ko ek jaisi loudness par laao (TTS kabhi tez, kabhi dheema bolta hai)."""
    cur = rms_db(x)
    if cur < -100:
        return x
    return (x * db_to_gain(target_db - cur)).astype(np.float32)


# ---------------------------------------------------------------- file IO
def load_audio(path):
    """wav seedha padho; mp3/ogg/flac ho to ffmpeg se wav bana ke padho."""
    if not path.lower().endswith(".wav"):
        ff = find_ffmpeg()
        if not ff:
            raise RuntimeError(f"{path}: wav ke alawa file ke liye ffmpeg chahiye")
        tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False).name
        subprocess.run([ff, "-y", "-loglevel", "error", "-i", path,
                        "-ar", str(SR), tmp], check=True)
        path_to_read, cleanup = tmp, True
    else:
        path_to_read, cleanup = path, False
    sr, data = wavfile.read(path_to_read)
    if cleanup:
        os.remove(path_to_read)
    if data.dtype == np.int16:
        data = data.astype(np.float32) / 32768.0
    elif data.dtype == np.int32:
        data = data.astype(np.float32) / 2147483648.0
    elif data.dtype == np.uint8:
        data = (data.astype(np.float32) - 128) / 128.0
    return resample(data.astype(np.float32), sr, SR)


def save_wav(path, x, sr=SR):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    y = np.clip(np.nan_to_num(x, nan=0.0, posinf=0.0, neginf=0.0), -1.0, 1.0)
    wavfile.write(path, sr, (y * 32767).astype(np.int16))


def find_ffmpeg():
    """PATH -> imageio_ffmpeg -> system paths. Phone par ffmpeg PATH me nahi hota."""
    p = shutil.which("ffmpeg")
    if p:
        return p
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
        return get_ffmpeg_exe()
    except Exception:
        pass
    for c in ("/usr/bin/ffmpeg", "/usr/local/bin/ffmpeg", "/opt/homebrew/bin/ffmpeg"):
        if os.path.exists(c):
            return c
    return None


# Kokoro ka output dabbi aata hai: 84% energy 500 Hz se neeche, 1-4 kHz me sirf 3%.
# 16-combo sweep se chuna (centroid 341 Hz -> 1349 Hz). ASTRA ke output par hamesha lagta hai.
VOICE_EQ = ("highpass=f=110,lowshelf=f=250:g=-12,"
            "equalizer=f=2400:width_type=o:width=1.5:g=13,"
            "equalizer=f=5500:width_type=o:width=1.2:g=8,"
            "acompressor=threshold=-18dB:ratio=2:attack=6:release=150")


def save_mp3(wav_path, mp3_path, bitrate="192k", eq=True):
    """mp3 banao — aur dabbi awaaz ko saaf karo (VOICE_EQ)."""
    ff = find_ffmpeg()
    if not ff:
        return False
    cmd = [ff, "-y", "-loglevel", "error", "-i", wav_path]
    if eq:
        cmd += ["-af", VOICE_EQ]
    cmd += ["-codec:a", "libmp3lame", "-b:a", bitrate, mp3_path]
    subprocess.run(cmd, check=True)
    return True


# ---------------------------------------------------------------- filters
def _sos(kind, freq, order=2):
    nyq = SR / 2
    if isinstance(freq, (list, tuple)):
        f = [min(max(v / nyq, 1e-4), 0.999) for v in freq]
    else:
        f = min(max(freq / nyq, 1e-4), 0.999)
    return signal.butter(order, f, btype=kind, output="sos")


def lowpass(x, freq, order=2):
    return signal.sosfilt(_sos("lowpass", freq, order), x, axis=0).astype(np.float32)


def highpass(x, freq, order=2):
    return signal.sosfilt(_sos("highpass", freq, order), x, axis=0).astype(np.float32)


def bandpass(x, lo, hi, order=2):
    return signal.sosfilt(_sos("bandpass", [lo, hi], order), x, axis=0).astype(np.float32)


def envelope(x, attack=0.005, release=0.08):
    """Aawaz ka 'lifafa' (kitni tez hai, har pal). Ducking aur compressor isi se chalte hain."""
    m = np.abs(to_mono(x)).astype(np.float64)
    # tez attack: pehle chhota max-filter, phir dheema release smoothing
    win = max(1, sec(attack))
    if win > 1:
        from scipy.ndimage import maximum_filter1d
        m = maximum_filter1d(m, size=win)
    a = np.exp(-1.0 / max(1, sec(release)))
    env = signal.lfilter([1 - a], [1, -a], m)
    return env.astype(np.float32)


def place(canvas, clip, start):
    """clip ko canvas (stereo timeline) par 'start' sample se jod do. Zaroorat ho to canvas badha do."""
    clip = to_stereo(clip)
    start = max(0, int(start))
    end = start + len(clip)
    if end > len(canvas):
        canvas = np.concatenate([canvas, np.zeros((end - len(canvas), 2), np.float32)])
    canvas[start:end] += clip
    return canvas
