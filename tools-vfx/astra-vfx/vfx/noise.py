"""
noise.py — 'kudrati' bechainee: aag ki lapat, dhuan, badal, bijli ka tedha-medha raasta.

GPU shader wala Perlin noise CPU par pixel-pixel mehenga hai. Hum ek sasta tareeka use karte hain:
  random ki chhoti grid (jaise 8x8) -> bada karo (smooth) = ek 'octave'
  alag-alag size ke octaves jodo = fBm (fractal noise) — badal/dhuan jaisa
  samay mein: do random grids ke beech dheere-dheere badlo (smooth interpolation) = chalta hua noise

curl(): noise ka 'ghoomta' version. Kan (particles) isme bahte hain to dhuan/aag jaisi
lehrein banti hain, aur kan ek jagah jama nahi hote (div(curl)=0).
"""
import numpy as np

from .img import resize

_GRIDS = {}


def _lattice(seed, gh, gw, k):
    """Samay ke kadam k par random grid (cache)."""
    key = (seed, gh, gw, k)
    g = _GRIDS.get(key)
    if g is None:
        g = np.random.default_rng((seed * 1000003 + k * 7919 + gh * 31 + gw) & 0xFFFFFFFF) \
            .random((gh, gw)).astype(np.float32)
        if len(_GRIDS) > 4000:
            _GRIDS.clear()
        _GRIDS[key] = g
    return g


def _upscale(g, W, H):
    """Chhoti grid ko smooth bada karo (cubic: bilinear ke 'heere' jaise nishaan nahi)."""
    from .img import HAS_CV2
    if HAS_CV2:
        import cv2
        return cv2.resize(g, (W, H), interpolation=cv2.INTER_CUBIC)
    return resize(g, (W, H))


def value_noise(h, w, scale, t=0.0, seed=0, offset=(0.0, 0.0)):
    """
    Ek octave, (h, w) size, 0..1 ke aas-paas. scale = dhabbe ka size (pixels).
    t: samay (1.0 = ek poora badlaav). offset: pattern ko pixels mein khiskao (upar uthna, hawa).
    """
    scale = max(2.0, float(scale))
    gw = int(np.ceil(w / scale)) + 3
    gh = int(np.ceil(h / scale)) + 3
    k = int(np.floor(t))
    f = t - k
    f = f * f * (3 - 2 * f)                         # smoothstep: jhatka nahi
    g = _lattice(seed, gh, gw, k) * (1 - f) + _lattice(seed, gh, gw, k + 1) * f
    ox, oy = float(offset[0]), float(offset[1])
    cx, cy = int(np.floor(ox / scale)), int(np.floor(oy / scale))
    rx, ry = int(ox - cx * scale), int(oy - cy * scale)
    if cx or cy:
        g = np.roll(np.roll(g, -cy, axis=0), -cx, axis=1)
    big = _upscale(g, int(gw * scale), int(gh * scale))
    return big[ry:ry + h, rx:rx + w]


def fbm(h, w, scale=64, octaves=4, t=0.0, seed=0, offset=(0.0, 0.0), lacunarity=2.0, gain=0.5,
        speed_up=1.3):
    """Fractal noise 0..1. Chhote octaves tez badalte hain (speed_up) = zinda lagta hai."""
    total = np.zeros((h, w), np.float32)
    amp, norm, sc, ts = 1.0, 0.0, float(scale), 1.0
    for o in range(octaves):
        if sc < 1.5:
            break
        total += amp * value_noise(h, w, sc, t * ts, seed + o * 101, offset)
        norm += amp
        amp *= gain
        sc /= lacunarity
        ts *= speed_up
    return total / max(norm, 1e-6)


def ridged(h, w, scale=64, octaves=4, t=0.0, seed=0, offset=(0.0, 0.0)):
    """Dhaardaar lakeerein (bijli ki aanch, urja ki naseein)."""
    n = fbm(h, w, scale, octaves, t, seed, offset)
    return 1.0 - np.abs(n * 2 - 1)


def curl(h, w, scale=48, t=0.0, seed=0, strength=1.0):
    """2D curl field (vx, vy) pixels/sec ke hisaab se scale karne layak, (h,w) grid par."""
    psi = fbm(h, w, scale, 3, t, seed)
    gy, gx = np.gradient(psi)
    k = strength * scale
    return gy * k, -gx * k
