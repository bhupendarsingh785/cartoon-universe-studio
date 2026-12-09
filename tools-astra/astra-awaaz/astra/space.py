"""
space.py — aawaz ko 'jagah' mein rakhna. Realism ka sabse bada hissa yahi hai.

Teen cheezein:
  1. reverb  : jagah ki gunj. Har location ka apna 'impulse response' (IR)
               banta hai (mahal = lambi gunj, jungle = chhoti, kamra = tight).
  2. distance: door ki aawaz = dheemi + treble kam + gunj zyada + der se pahunchna.
  3. pan     : baayein/daayein. Chalti aawaz (left->right) bhi.

Asli reverb plugin ki jagah hum 'synthetic IR' banate hain: shor jo dheere-dheere
mar jaata hai, shuru mein kuch deewaron se takrane wali goonjein (early reflections),
aur oonchi frequencies jaldi marti hain (jaise asli kamre mein hota hai).
Phir FFT convolution se aawaz par lagate hain. Ye phone ke CPU par bhi tez hai.
"""
import numpy as np
from scipy import signal

from .utils import SR, sec, db_to_gain, lowpass, highpass, to_mono

_IR_CACHE = {}

DISTANCE = {
    #            gain dB, lowpass Hz, reverb guna, dry guna, delay sec
    "near":     (0.0,   None,  0.6, 1.00, 0.000),
    "mid":      (-5.0,  9000,  1.0, 0.80, 0.008),
    "far":      (-11.0, 4500,  1.7, 0.50, 0.025),
    "very_far": (-17.0, 2500,  2.4, 0.30, 0.050),
}


def make_ir(rt60=1.2, predelay=0.015, damping=0.5, early=6, width=1.0, seed=0):
    """
    Synthetic room impulse response (stereo).
      rt60     : kitne second mein gunj 60 dB gir jaaye (mahal 2.5, kamra 0.5, bahar 0.3)
      predelay : pehli deewar tak pahunchne ka samay
      damping  : 0..1, zyada = treble jaldi mare (kapde/lakdi wale kamre)
      early    : shuru ki alag-alag goonjon ki ginti
      width    : 0..1, stereo chaudaai
    """
    key = (rt60, predelay, damping, early, width, seed)
    if key in _IR_CACHE:
        return _IR_CACHE[key]
    rng = np.random.default_rng(seed)
    n = sec(predelay + rt60 * 1.2)
    t = np.arange(n) / SR
    ir = np.zeros((n, 2), np.float32)
    for ch in range(2):
        noise = rng.standard_normal(n).astype(np.float32)
        lo, hi = lowpass(noise, 3000), highpass(noise, 3000)
        dec_lo = np.exp(-6.91 * t / rt60)
        dec_hi = np.exp(-6.91 * t / max(0.05, rt60 * (1.0 - 0.8 * damping)))
        tail = lo * dec_lo + hi * dec_hi
        tail[: sec(predelay)] = 0
        # early reflections
        for _ in range(early):
            d = sec(predelay) + rng.integers(sec(0.003), sec(0.08))
            if d < n:
                tail[d] += rng.uniform(0.3, 0.9) * (1 if rng.random() > 0.5 else -1)
        ir[:, ch] = tail
    # width: dono channel ko thoda milao
    mid = ir.mean(axis=1, keepdims=True)
    ir = mid + (ir - mid) * width
    ir /= np.sqrt(np.sum(ir ** 2) / 2) + 1e-9  # energy normalize
    _IR_CACHE[key] = ir.astype(np.float32)
    return _IR_CACHE[key]


def reverb(x, loc_cfg, wet_mult=1.0):
    """Mono/stereo aawaz -> stereo 'sirf gunj' (wet). Dry alag se milaya jaata hai."""
    rv = loc_cfg.get("reverb", {})
    ir = make_ir(rt60=rv.get("rt60", 0.8), predelay=rv.get("predelay", 0.012),
                 damping=rv.get("damping", 0.5), early=rv.get("early", 6),
                 width=rv.get("width", 1.0))
    m = to_mono(x)
    wet = np.stack([signal.fftconvolve(m, ir[:, 0]), signal.fftconvolve(m, ir[:, 1])], axis=1)
    wet *= db_to_gain(rv.get("wet_db", -14)) * wet_mult
    return wet.astype(np.float32)


def pan_mono(x, pan):
    """
    Constant-power panning. pan -1 = poora baayein, 0 = beech, 1 = daayein.
    pan tuple ho (a, b) to aawaz a se b tak chalti hai.
    """
    m = to_mono(x)
    if isinstance(pan, tuple):
        p = np.linspace(pan[0], pan[1], len(m), dtype=np.float32)
    else:
        p = np.full(len(m), pan or 0.0, dtype=np.float32)
    ang = (p + 1) * np.pi / 4
    return np.stack([m * np.cos(ang), m * np.sin(ang)], axis=1).astype(np.float32)


def place_in_space(x, loc_cfg, pan=0.0, distance="near"):
    """
    Saaf aawaz -> jagah ke andar baithi stereo aawaz.
    Kram: doori filter -> pan (dry) -> reverb (wet) -> jodo.
    """
    gain_db, lp, wet_mult, dry_mult, delay = DISTANCE.get(distance, DISTANCE["near"])
    m = to_mono(x) * db_to_gain(gain_db)
    if lp:
        m = lowpass(m, lp)
    if delay > 0:  # door ki aawaz der se aati hai
        m = np.concatenate([np.zeros(sec(delay), np.float32), m])
    dry = pan_mono(m, pan) * dry_mult
    wet = reverb(m, loc_cfg, wet_mult)
    out = np.zeros((max(len(dry), len(wet)), 2), np.float32)
    out[: len(dry)] += dry
    out[: len(wet)] += wet
    return out
