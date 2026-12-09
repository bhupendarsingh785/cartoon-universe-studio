"""
features.py — system ke 'kaan'. Kisi bhi audio ko sun kar number nikaalta hai.

Sirf numpy + scipy: phone par bhi chalta hai, GPU/internet nahi chahiye.
Ye 'deep' models jitna samajhdaar nahi, par tez hai aur kabhi fail nahi hota.
Deep models (MOS, ASR) listener/deep.py mein hain, torch ho tabhi chalte hain.

Kya-kya naapta hai (sab ek dict mein):
  lufs, peak_db, clip_pct, clicks_per_min      -> loudness aur kharaabi
  speech_ratio                                 -> kitne hisse mein koi bol raha hai
  speech_to_bg_db                              -> dialogue background se kitna upar
  pause_median, pause_long_pct, dead_air_s     -> rukne ka andaaz
  syl_rate                                     -> bolne ki speed (akshar/sec, andaazan)
  f0_median, f0_range_st, f0_var_st            -> pitch, aur kitni 'zindagi' (monotony)
  centroid_hz, tilt_db                         -> chamak / dabi hui aawaz
  rt60_est                                     -> gunj kitni (andaazan)
  stereo_width                                 -> baayein-daayein kitna faila
"""
import numpy as np
from scipy import signal
from scipy.fft import dct

from ..utils import SR, to_mono, resample

FS = 16000          # analysis 16 kHz par (tez)
HOP = 160           # 10 ms
WIN = 640           # 40 ms


# ------------------------------------------------------------ framing
def _frames(x, win=WIN, hop=HOP):
    n = 1 + max(0, (len(x) - win) // hop)
    idx = np.arange(win)[None, :] + hop * np.arange(n)[:, None]
    return x[idx]


def _db(x):
    return 10 * np.log10(np.maximum(x, 1e-12))


# ------------------------------------------------------------ pitch (YIN)
def f0_yin(x, fmin=65, fmax=450, thresh=0.12):
    """Har 10 ms ki pitch (Hz). 0 = unvoiced. Vectorized YIN."""
    fr = _frames(x)
    if len(fr) == 0:
        return np.zeros(0)
    fr = fr - fr.mean(axis=1, keepdims=True)
    rms = np.sqrt((fr ** 2).mean(axis=1))
    silent = rms < max(1e-5, rms.max() * 10 ** (-50 / 20))   # khaamoshi kabhi 'voiced' nahi
    W = WIN // 2
    tau_max = min(W, int(FS / fmin))
    tau_min = int(FS / fmax)
    # difference function via FFT autocorrelation
    F = np.fft.rfft(fr, n=2 * WIN, axis=1)
    acf = np.fft.irfft(F * np.conj(F), axis=1)[:, :tau_max + 1]
    cs = np.cumsum(fr ** 2, axis=1)
    e0 = cs[:, W - 1][:, None]
    taus = np.arange(tau_max + 1)
    e_tau = cs[:, np.minimum(W - 1 + taus, WIN - 1)] - np.concatenate(
        [np.zeros((len(fr), 1)), cs[:, taus[1:] - 1]], axis=1)
    d = e0 + e_tau - 2 * acf
    d[:, 0] = 0
    cm = np.cumsum(d[:, 1:], axis=1) / np.arange(1, tau_max + 1)
    cmnd = np.ones_like(d)
    cmnd[:, 1:] = d[:, 1:] / np.maximum(cm, 1e-12)
    f0 = np.zeros(len(fr))
    sub = cmnd[:, tau_min:]
    below = sub < thresh
    has = below.any(axis=1) & ~silent
    first = np.argmax(below, axis=1)
    for i in np.where(has)[0]:          # local minimum ke aage chalo
        t = first[i]
        while t + 1 < sub.shape[1] and sub[i, t + 1] < sub[i, t]:
            t += 1
        f0[i] = FS / (t + tau_min)
    return _clean_f0(f0)


def _clean_f0(f0, win=12):
    """
    Galat pitch hatao: har voiced frame ko uske aas-paas ke SIRF voiced frames ke median se
    milao (khaali/zero frames ko median mein mat gino — warna aawaz ke kinaaron par galti
    pakdi nahi jaati). 1.6x se zyada door = octave/kinaare ki galti -> hatao.
    """
    v = np.flatnonzero(f0 > 0)
    if len(v) < 5:
        return f0
    out = f0.copy()
    vals = f0[v]
    for k, i in enumerate(v):
        lo, hi = np.searchsorted(v, i - win), np.searchsorted(v, i + win + 1)
        med = np.median(vals[lo:hi])
        r = vals[k] / med
        if r > 1.6 or r < 0.62:
            out[i] = 0.0
    # 3 frame se chhote voiced tukde = shor
    vv = out > 0
    keep = np.convolve(vv.astype(float), np.ones(3), mode="same") >= 2
    out[~keep] = 0
    return out


# ------------------------------------------------------------ MFCC (speaker 'fingerprint')
def _mel_fb(n_fft=512, n_mels=40):
    def hz2mel(f): return 2595 * np.log10(1 + f / 700)
    def mel2hz(m): return 700 * (10 ** (m / 2595) - 1)
    mels = np.linspace(hz2mel(60), hz2mel(7600), n_mels + 2)
    bins = np.floor((n_fft + 1) * mel2hz(mels) / FS).astype(int)
    fb = np.zeros((n_mels, n_fft // 2 + 1))
    for m in range(1, n_mels + 1):
        a, b, c = bins[m - 1], bins[m], bins[m + 1]
        fb[m - 1, a:b] = (np.arange(a, b) - a) / max(1, b - a)
        fb[m - 1, b:c] = (c - np.arange(b, c)) / max(1, c - b)
    return fb


_FB = _mel_fb()


def mfcc(x, n=20):
    fr = _frames(x, 400, HOP) * np.hanning(400)
    spec = np.abs(np.fft.rfft(fr, 512, axis=1)) ** 2
    mel = np.log(spec @ _FB.T + 1e-10)
    return dct(mel, type=2, axis=1, norm="ortho")[:, :n], spec


def voice_embedding(x, sr=SR):
    """
    Halka 'speaker fingerprint' (numpy). Do aawazein kitni alag hain, ye naapne ke liye.
    Deep model (ECAPA) jitna sahi nahi, par aawazon ko alag rakhne ke liye kaafi.
    """
    y = resample(to_mono(x), sr, FS)
    m, spec = mfcc(y)
    e = _db(spec.sum(axis=1))
    voiced = e > (e.max() - 35)
    if voiced.sum() < 10:
        voiced[:] = True
    f0 = f0_yin(y)
    f0v = f0[f0 > 0]
    med = np.log2(np.median(f0v)) if len(f0v) else np.log2(120)
    mv = m[voiced][:, 1:]                       # c0 (sirf loudness) chhodo
    v = np.concatenate([mv.mean(0), mv.std(0) * 0.5, [med * 6]])
    return v.astype(np.float32)


def embedding_distance(a, b):
    """Do aawazon ka fark. ~0-1 = same aawaz, 2+ = saaf alag log (calibrated andaaza)."""
    return float(np.linalg.norm(a - b) / np.sqrt(len(a)))


# ------------------------------------------------------------ main analysis
def speech_mask(y):
    """Kaun se 10ms frame mein insaani aawaz hai: pitch mile + 300-3400 Hz mein urja."""
    f0 = f0_yin(y)
    sos = signal.butter(4, [300 / (FS / 2), 3400 / (FS / 2)], btype="band", output="sos")
    band = signal.sosfilt(sos, y)
    e = _db((_frames(band) ** 2).mean(axis=1))
    n = min(len(e), len(f0))
    e, f0 = e[:n], f0[:n]
    loud = e > (np.percentile(e, 95) - 22)
    voiced = (f0 > 0) & loud
    # 'voiced' ko 150 ms tak phailao (vyanjan bhi speech hain)
    k = np.ones(15)
    mask = np.convolve(voiced.astype(float), k, mode="same") > 0
    return mask, f0, e


def _runs(mask):
    """True/False ki lagataar patti: [(value, length), ...]"""
    if len(mask) == 0:
        return []
    change = np.flatnonzero(np.diff(mask.astype(int))) + 1
    edges = np.concatenate([[0], change, [len(mask)]])
    return [(bool(mask[a]), b - a) for a, b in zip(edges[:-1], edges[1:])]


def analyze(x, sr=SR, stems=None, lines=None):
    """
    x     : audio (mono/stereo, kisi bhi sr par)
    stems : optional dict {'dialogue':..., 'amb':..., 'music':..., 'sfx':...} (apne render ke liye
            sahi speech_to_bg milta hai; doosre audio mein andaaza lagaya jaata hai)
    """
    x = np.asarray(x, np.float32)
    out = {}
    st = x if x.ndim == 2 else None
    m = to_mono(x)
    dur = len(m) / sr
    out["duration_s"] = round(dur, 2)

    # ---- loudness / kharaabi
    try:
        import pyloudnorm as pyln
        out["lufs"] = round(float(pyln.Meter(sr).integrated_loudness(x if x.ndim == 2 else m)), 1)
    except Exception:
        out["lufs"] = round(float(_db(np.mean(m ** 2)) - 0.7), 1)
    pk = np.abs(x).max() + 1e-12
    out["peak_db"] = round(float(20 * np.log10(pk)), 1)
    out["clip_pct"] = round(float(np.mean(np.abs(x) > 0.995) * 100), 3)
    # click sirf dialogue mein dhoondo (apne render mein): ghadi/kadam ki 'tik' asli SFX hai
    cm = to_mono(stems["dialogue"]) if stems and "dialogue" in stems else m
    d = np.abs(np.diff(cm))
    local = signal.medfilt(np.abs(cm[::64]), 31).repeat(64)[: len(d)] + 1e-4
    clicks = np.sum((d > 0.25) & (d > 12 * local))
    out["clicks_per_min"] = round(float(clicks / max(dur / 60, 1e-3)), 2)

    # ---- speech / pause
    # Apne render mein dialogue stem alag hai: aawaz ki khoobiyan (pitch, chamak, gunj,
    # speed) usi se naapo, taaki background naap ko bigaade nahi.
    y = resample(m, sr, FS)
    mask, f0, e = speech_mask(y)
    if stems and "dialogue" in stems:
        y_sp = resample(to_mono(stems["dialogue"]), sr, FS)
        mask_sp, f0, e_sp = speech_mask(y_sp)
    else:
        y_sp, mask_sp, e_sp = y, mask, e
    out["speech_ratio"] = round(float(mask_sp.mean()), 3) if len(mask_sp) else 0.0
    runs = _runs(mask_sp)
    pauses = [L * HOP / FS for v, L in runs[1:-1] if not v]
    out["pause_median"] = round(float(np.median(pauses)), 2) if pauses else 0.0
    out["pause_long_pct"] = round(float(np.mean(np.array(pauses) > 2.0) * 100), 1) if pauses else 0.0
    out["dead_air_s"] = round(float(sum(p for p in pauses if p > 3.0)), 1)

    # ---- apne render mein lines ka asli gap (start/end pata hai) — line ke andar ke ruk se alag
    if lines and len(lines) > 2:
        gaps = [b["start"] - a["end"] for a, b in zip(lines[:-1], lines[1:])]
        gaps = [g for g in gaps if -0.5 < g < 6]
        if gaps:
            out["line_gap_median"] = round(float(np.median(gaps)), 2)

    # ---- speech vs background
    if stems and "dialogue" in stems:
        dia = to_mono(stems["dialogue"])
        bg = sum(to_mono(stems[k]) for k in stems if k != "dialogue")
        dm = resample(dia, sr, FS)
        frd = _db((_frames(dm) ** 2).mean(axis=1))
        frb = _db((_frames(resample(bg, sr, FS)) ** 2).mean(axis=1))
        n = min(len(frd), len(frb), len(mask_sp))
        sel = mask_sp[:n]
        if sel.any():
            out["speech_to_bg_db"] = round(float(np.median(frd[:n][sel] - frb[:n][sel])), 1)
        if "sfx" in stems:   # bolte waqt SFX kitna tez (shabd dabte to nahi?)
            frs = _db((_frames(resample(to_mono(stems["sfx"]), sr, FS)) ** 2).mean(axis=1))
            k = min(n, len(frs))
            dl = frd[:k]
            talking = sel[:k] & (dl > np.median(dl[sel[:k]]) - 6)   # sirf jab sach mein bol rahe hon
            loud_sfx = talking & (frs[:k] > dl - 40)
            if loud_sfx.sum() > 20:
                out["sfx_over_speech_db"] = round(float(np.percentile(frs[:k][loud_sfx] - frd[:k][loud_sfx], 90)), 1)
    elif len(e) and mask.any() and (~mask).any():
        out["speech_to_bg_db"] = round(float(np.median(e[mask]) - np.median(e[~mask])), 1)

    # ---- pitch ki zindagi
    # sirf woh frames jahan aawaz saaf aur zor se hai (dheeme akshar par pitch ka naap bharosemand nahi)
    nn = min(len(f0), len(mask_sp), len(e_sp))
    strong = np.zeros(len(f0), bool)
    if mask_sp[:nn].any():
        strong[:nn] = mask_sp[:nn] & (e_sp[:nn] > np.percentile(e_sp[:nn][mask_sp[:nn]], 60) - 10)
    f0 = np.where(strong, f0, 0)
    f0s = f0[f0 > 0]
    if len(f0s) > 20:
        st_ = 12 * np.log2(f0s / np.median(f0s))
        out["f0_median"] = round(float(np.median(f0s)), 1)
        out["f0_range_st"] = round(float(np.percentile(st_, 95) - np.percentile(st_, 5)), 1)
        # har speech-patti ke andar ka utaar-chadhaav (monotony ka asli naap)
        seg_var, i = [], 0
        for v, L in _runs(mask_sp):
            if v and L > 50:
                seg = f0[i:i + L]
                seg = seg[seg > 0]
                if len(seg) > 20:
                    seg_var.append(np.std(12 * np.log2(seg / np.median(seg))))
            i += L
        out["f0_var_st"] = round(float(np.median(seg_var)), 2) if seg_var else 0.0

    # ---- rang (spectrum)
    _, spec = mfcc(y_sp)
    sp = spec[: len(mask_sp)][mask_sp[: len(spec)]] if mask_sp.any() else spec
    if len(sp):
        freqs = np.fft.rfftfreq(512, 1 / FS)
        avg = sp.mean(axis=0)
        out["centroid_hz"] = round(float((avg * freqs).sum() / (avg.sum() + 1e-12)), 0)
        lo = avg[(freqs > 100) & (freqs < 1000)].mean()
        hi = avg[(freqs > 3000) & (freqs < 7000)].mean()
        out["tilt_db"] = round(float(_db(hi) - _db(lo)), 1)

    # ---- bolne ki speed (envelope ki 'chotiyon' ki ginti)
    env = np.sqrt((_frames(y_sp) ** 2).mean(axis=1))
    if mask_sp.any():
        sos = signal.butter(2, [2 / 50, 10 / 50], btype="band", output="sos")
        envf = signal.sosfiltfilt(sos, env) if len(env) > 30 else env
        peaks, _ = signal.find_peaks(envf, distance=8, prominence=np.std(envf) * 0.3)
        peaks = peaks[mask_sp[peaks.clip(0, len(mask_sp) - 1)]]
        speech_sec = mask_sp.sum() * HOP / FS
        out["syl_rate"] = round(float(len(peaks) / max(speech_sec, 1e-3)), 2)

    # ---- gunj (speech khatam hone ke baad urja kitni tez girti hai)
    out["rt60_est"] = _rt60_estimate(e_sp, mask_sp)

    # ---- stereo
    if st is not None and st.shape[1] == 2:
        mid = (st[:, 0] + st[:, 1]) / 2
        side = (st[:, 0] - st[:, 1]) / 2
        out["stereo_width"] = round(float(np.sqrt(np.mean(side ** 2) / (np.mean(mid ** 2) + 1e-12))), 3)
    return out


def _rt60_estimate(e, mask):
    """Har speech-patti ke khatam hone par agle 400 ms ka dB/sec girna -> RT60."""
    slopes = []
    ends = np.flatnonzero(np.diff(mask.astype(int)) == -1)
    for a in ends:
        seg = e[a:a + 40]
        if len(seg) < 40 or seg[0] - seg.min() < 8:
            continue
        t = np.arange(len(seg)) * HOP / FS
        k = np.polyfit(t, seg, 1)[0]  # dB per sec (negative)
        if k < -5:
            slopes.append(-60.0 / k)
    if not slopes:
        return None
    return round(float(np.clip(np.median(slopes), 0.05, 6.0)), 2)
