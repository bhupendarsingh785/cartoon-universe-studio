"""
camera.py — camera aur rang: jhatka, zoom-punch, anime speed lines, chamak, freeze, glitch,
RGB split, VHS, kinaare andhere (vignette), film grain, cinema patti (letterbox), rang (grade),
dhundhla (blur), ulta rang (invert), kaala-safed.
"""
import numpy as np

from ..img import blur, add, over, warp_affine, remap, luminance, hex_rgb, resize, grid, soft_circle
from ..noise import fbm, value_noise
from .base import Effect, register, px


@register("shake")
class Shake(Effect):
    """Camera ka jhatka. mode noise (bhookamp) / spring (takkar: camera jhool kar rukta, asli damped spring). amount = px @720p"""
    defaults = {"amount": 14, "speed": 18, "rotate": 0.6, "decay": True, "mode": "noise", "freq": 7.0,
                "damping": 0.2, "hits": [0.0]}
    choices = {"mode": ["noise", "spring"]}

    def setup(self):
        h = self.p["hits"]
        if not (isinstance(h, list) and h and all(isinstance(q, (int, float)) and not isinstance(q, bool)
                                                  for q in h)):
            raise ValueError("hits: [0, 0.8] (layer ke shuru se sec) ya [\"gend.impact\", ...] chahiye")

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        if self.p["mode"] == "spring":
            # har takkar ek 'dhakka': x = A·e^(-ζωt)·sin(ω_d t), alag disha mein; kai takkar jud jaati hain
            from ..physics import spring
            amt = float(self.v("amount", t)) * ctx.H / 720 * e
            f, z = float(self.v("freq", t)), float(self.v("damping", t))
            dx = dy = rot = 0.0
            for j, h in enumerate(self.p["hits"]):
                if t < float(h):
                    continue
                rng = np.random.default_rng(self.seed * 31 + j)
                ang = rng.uniform(0, 2 * np.pi)
                s1 = float(spring(t - float(h), f, z))
                s2 = float(spring(t - float(h) + 0.25 / f, f * 1.13, z))       # doosri disha thodi alag lay mein
                dx += np.cos(ang) * s1 * amt
                dy += np.sin(ang) * s2 * amt
                rot += s1 * float(self.v("rotate", t)) * e * rng.choice([-1, 1])
            amt = max(abs(dx), abs(dy))
        else:
            dur = max(1e-3, self.end - self.start)
            k = (1 - np.clip(t / dur, 0, 1)) ** 2 if self.p["decay"] else 1.0
            amt = float(self.v("amount", t)) * ctx.H / 720 * k * e
            sp = float(self.v("speed", t))
            n = lambda s: (value_noise(1, 4, 1.0, t * sp, self.seed + s)[0, 1] - 0.5) * 2
            dx, dy, rot = n(1) * amt, n(2) * amt, n(3) * float(self.v("rotate", t)) * k * e
        z = 1 + amt * 2.2 / ctx.H                      # thoda zoom: kinaare khaali na dikhein
        c = np.cos(np.deg2rad(rot)) * z
        s = np.sin(np.deg2rad(rot)) * z
        cx, cy = ctx.W / 2, ctx.H / 2
        M = np.array([[c, -s, cx - c * cx + s * cy + dx], [s, c, cy - s * cx - c * cy + dy]], np.float32)
        return warp_affine(frame, M)


@register("zoom_punch")
class ZoomPunch(Effect):
    """Achanak zoom (dramatic/comedy 'kya!'): ek jagah par tez zoom in, rukna, phir wapas"""
    defaults = {"pos": [0.5, 0.45], "zoom": 1.6, "in": 0.12, "hold": 0.6, "out": 0.25}

    def apply(self, frame, ctx, t):
        p = self.pos("pos", ctx, t)
        if p is None:
            return frame
        i, h, o = float(self.p["in"]), float(self.p["hold"]), float(self.p["out"])
        if t < i:
            u = 1 - (1 - t / i) ** 3
        elif t < i + h:
            u = 1.0
        elif t < i + h + o:
            u = 1 - ((t - i - h) / o) ** 2
        else:
            return frame
        z = 1 + (float(self.v("zoom", t)) - 1) * u * self.env(t)
        cx, cy = p
        # zoom ka kendr: chehra beech mein aa jaaye (aur frame ke bahar na jaaye)
        tx = ctx.W / 2 + (cx - ctx.W / 2) * (1 - u) - cx * z + (ctx.W / 2 - ctx.W / 2)
        ty = ctx.H / 2 + (cy - ctx.H / 2) * (1 - u) - cy * z
        tx = np.clip(tx, ctx.W - ctx.W * z, 0)
        ty = np.clip(ty, ctx.H - ctx.H * z, 0)
        M = np.array([[z, 0, tx], [0, z, ty]], np.float32)
        return warp_affine(frame, M)


@register("speed_lines")
class SpeedLines(Effect):
    """Anime speed lines: kinaaron se kendr ki taraf safed/kaali lakeerein (josh, jhatka, daud)"""
    defaults = {"pos": [0.5, 0.5], "color": "#ffffff", "count": 90, "inner": 0.28, "thickness": 1.0,
                "flicker": 12}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        p = self.pos("pos", ctx, t)
        if e <= 0 or p is None:
            return frame
        H, W = ctx.H, ctx.W
        k = int(t * float(self.p["flicker"]))
        rng = np.random.default_rng(self.seed * 997 + k)
        n = int(self.p["count"])
        ang = rng.uniform(0, 2 * np.pi, n)
        wid = rng.uniform(0.004, 0.02, n) * float(self.p["thickness"])
        inner = rng.uniform(float(self.p["inner"]), float(self.p["inner"]) + 0.25, n)
        # tez tareeka: har lakeer ko 1D 'kon' (angle) table mein bharo, phir har pixel ek lookup
        nb = 4096
        bins = np.linspace(-np.pi, np.pi, nb, endpoint=False)
        prof = np.zeros(nb, np.float32)
        inn = np.full(nb, 9.0, np.float32)
        for i in range(n):
            da = np.abs((bins - ang[i] + np.pi) % (2 * np.pi) - np.pi)
            wedge = np.clip(1 - da / (wid[i] * 0.6), 0, 1)
            better = wedge > prof
            prof = np.where(better, wedge, prof)
            inn = np.where(better & (wedge > 0), inner[i], inn)
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        dx, dy = xx - p[0], yy - p[1]
        idx = ((np.arctan2(dy, dx) + np.pi) / (2 * np.pi) * nb).astype(np.int32) % nb
        r = np.sqrt(dx * dx + dy * dy) / np.hypot(W, H) * 2
        m = prof[idx] * np.clip((r - inn[idx]) * 6, 0, 1)
        return over(frame, self.color("color", t), m * e)


@register("flash")
class Flash(Effect):
    """Poori screen ka chamakna (bijli, dhamaka, transition). color safed ya koi bhi"""
    defaults = {"color": "#ffffff", "amount": 1.0, "decay": 6.0}

    def apply(self, frame, ctx, t):
        a = float(self.v("amount", t)) * np.exp(-t * float(self.p["decay"])) * self.env(t)
        return frame + self.color("color", t) * a


@register("freeze")
class Freeze(Effect):
    """Frame rok do (comedy freeze-frame 'ye main hoon'): start par wala frame end tak + halka desaturate"""
    defaults = {"desaturate": 0.35, "tint": "#fff0d0", "zoom": 1.06}

    def setup(self):
        self.held = None

    def apply(self, frame, ctx, t):
        if self.held is None or t < 1e-6:
            self.held = frame.copy()
        f = self.held
        d = float(self.p["desaturate"])
        if d > 0:
            L = luminance(f)[..., None]
            f = f * (1 - d) + L * d
        f = f * self.color("tint", t)
        z = float(self.p["zoom"])
        if z != 1:
            u = min(1.0, t / 0.15)
            zz = 1 + (z - 1) * u
            M = np.array([[zz, 0, ctx.W / 2 * (1 - zz)], [0, zz, ctx.H / 2 * (1 - zz)]], np.float32)
            f = warp_affine(f, M)
        return f


@register("glitch")
class Glitch(Effect):
    """Digital kharaabi: tukde khiskna, RGB alag, block noise, scanlines (horror/tech/hacker)"""
    defaults = {"amount": 1.0, "rate": 10, "blocks": 8}

    def apply(self, frame, ctx, t):
        e = self.env(t) * float(self.v("amount", t))
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        k = int(t * float(self.p["rate"]))
        rng = np.random.default_rng(self.seed * 7717 + k)
        if rng.random() > 0.75:                          # har pal glitch nahi — beech mein saaf
            return frame
        out = frame.copy()
        for _ in range(int(self.p["blocks"])):
            y = rng.integers(0, H - 2)
            h = int(rng.integers(2, max(3, H // 10)))
            sh = int(rng.normal(0, W * 0.05 * e))
            out[y:y + h] = np.roll(out[y:y + h], sh, axis=1)
        s = int(W * 0.006 * e * rng.uniform(0.5, 2))
        out[..., 0] = np.roll(out[..., 0], s, axis=1)
        out[..., 2] = np.roll(out[..., 2], -s, axis=1)
        scan = (0.9 + 0.1 * (np.arange(H) % 3 == 0))[:, None, None]
        return out * scan


@register("rgb_split")
class RGBSplit(Effect):
    """Rangon ka alag hona (chromatic aberration): kinaaron par laal/neela khiskaav"""
    defaults = {"amount": 0.006}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        s = px(self.v("amount", t), ctx) * e
        H, W = ctx.H, ctx.W
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        dx, dy = (xx - W / 2) / W, (yy - H / 2) / H
        out = frame.copy()
        out[..., 0] = remap(frame[..., 0].copy(), xx + dx * s * 2, yy + dy * s * 2)
        out[..., 2] = remap(frame[..., 2].copy(), xx - dx * s * 2, yy - dy * s * 2)
        return out


@register("vhs")
class VHS(Effect):
    """Purani VHS cassette: dhundhla, rang bahna, lehrati lines, shor, tracking patti"""
    defaults = {"amount": 1.0}

    def apply(self, frame, ctx, t):
        e = self.env(t) * float(self.v("amount", t))
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        rng = np.random.default_rng(self.seed + int(t * 30))
        f = blur(frame, 1.2 * e)
        col = blur(f, 4 * e)                              # rang bahta hai (chroma bleed)
        L = luminance(f)[..., None]
        f = L + (col - luminance(col)[..., None]) * 1.2
        wob = (np.sin(np.arange(H) * 0.05 + t * 8) * 1.5 * e).astype(np.float32)
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        f = remap(f, xx + wob[:, None], yy)
        band = (t * 0.15) % 1.2 - 0.1                     # tracking ki patti
        by = np.arange(H, dtype=np.float32)[:, None] / H
        f = f + (np.exp(-((by - band) / 0.02) ** 2) * 0.25 * e)[..., None]
        f = f + (rng.standard_normal((H, W, 1)).astype(np.float32) * 0.04 * e)
        return f * np.array([1.02, 0.98, 1.05], np.float32)


@register("vignette")
class Vignette(Effect):
    """Kinaare andhere (dhyan beech par): amount 0..1"""
    defaults = {"amount": 0.45, "size": 0.75, "color": "#000000"}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        xx, yy = grid(ctx.H, ctx.W)
        d = np.sqrt(((xx - 0.5) * 2) ** 2 + ((yy - 0.5) * 2 * ctx.H / ctx.W) ** 2)
        m = np.clip((d - float(self.v("size", t)) * 0.8) * 1.6, 0, 1) ** 1.5 * float(self.v("amount", t)) * e
        return over(frame, self.color("color", t), m)


@register("grain")
class Grain(Effect):
    """Film grain: har frame naya bareek shor (digital 'saaf-pan' hatata hai)"""
    defaults = {"amount": 0.04, "size": 1.2}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        rng = np.random.default_rng(self.seed + int(t * ctx.fps) * 31)
        g = rng.standard_normal((ctx.H, ctx.W)).astype(np.float32)
        g = blur(g, float(self.p["size"]) * 0.5)
        g = g / (g.std() + 1e-6)
        L = luminance(frame)
        k = float(self.v("amount", t)) * e * (0.4 + 0.6 * (1 - np.abs(L - 0.5) * 2))   # beech ke rang mein zyada
        return frame + (g * k)[..., None]


@register("letterbox")
class Letterbox(Effect):
    """Cinema ki kaali pattiyaan upar-neeche (2.35:1)"""
    defaults = {"ratio": 2.35, "slide": 0.4}

    def apply(self, frame, ctx, t):
        target_h = ctx.W / float(self.p["ratio"])
        bar = max(0.0, (ctx.H - target_h) / 2)
        s = float(self.p["slide"])
        if s > 0:
            bar *= 1 - (1 - np.clip(t / s, 0, 1)) ** 3
        bar *= self.env(t)
        b = int(bar)
        if b > 0:
            frame[:b] = 0
            frame[ctx.H - b:] = 0
        return frame


GRADES = {
    # naam: (lift, gamma, gain, saturation, tint_shadows, tint_highlights)
    "horror":   (0.00, 1.10, 0.95, 0.55, "#0a1a24", "#cfe0d8"),
    "teal_orange": (0.01, 1.00, 1.05, 1.15, "#0b2f3a", "#ffb070"),
    "warm":     (0.02, 0.95, 1.05, 1.10, "#2a1408", "#ffd9a8"),
    "cold":     (0.01, 1.00, 1.00, 0.85, "#061a33", "#d8ecff"),
    "night":    (0.00, 1.25, 0.75, 0.6, "#020a1c", "#8fb0ff"),
    "vintage":  (0.06, 0.95, 0.92, 0.7, "#3a2a10", "#ffe8c0"),
    "comedy":   (0.02, 0.92, 1.08, 1.35, "#101018", "#fff4e0"),
    "noir":     (0.00, 1.10, 1.05, 0.0, "#000000", "#ffffff"),
    "matrix":   (0.00, 1.05, 1.00, 0.6, "#001a05", "#b0ffb8"),
    "sunset":   (0.02, 0.95, 1.05, 1.2, "#2a0a20", "#ffc070"),
}


@register("grade")
class Grade(Effect):
    """Film jaisa rang (color grade). preset: horror, teal_orange, warm, cold, night, vintage, comedy, noir, matrix, sunset"""
    defaults = {"preset": "teal_orange", "amount": 1.0, "contrast": 1.0, "exposure": 0.0}
    choices = {"preset": list(GRADES)}

    def apply(self, frame, ctx, t):
        e = self.env(t) * float(self.v("amount", t))
        if e <= 0:
            return frame
        lift, gamma, gain, sat, ts, th = GRADES.get(self.p["preset"], GRADES["teal_orange"])
        f = np.clip(frame * (2 ** float(self.v("exposure", t))), 0, None)
        c = float(self.v("contrast", t))
        f = (f - 0.5) * c + 0.5
        f = np.clip(f, 0, None) ** (1 / gamma) * gain + lift
        L = luminance(f)[..., None]
        f = L + (f - L) * sat
        Ls = np.clip(L, 0, 1)
        tint = hex_rgb(ts) * (1 - Ls) * 0.35 + hex_rgb(th) * Ls * 0.35 + 0.65
        f = f * tint * 1.08
        return frame * (1 - e) + f * e


@register("blur")
class Blur(Effect):
    """Dhundhla (poora ya kinaare = tilt-shift/sapna). mode: all / edges"""
    defaults = {"amount": 0.01, "mode": "all"}
    choices = {"mode": ["all", "edges"]}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        b = blur(frame, px(self.v("amount", t), ctx) * e)
        if self.p["mode"] == "edges":
            xx, yy = grid(ctx.H, ctx.W)
            m = np.clip((np.abs(yy - 0.5) * 2 - 0.3) * 2, 0, 1)
            return over(frame, b, m)
        return b


@register("invert")
class Invert(Effect):
    """Ulta rang (negative) — jhatka, alien, 'X-ray' pal"""
    defaults = {}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        return frame * (1 - e) + (1 - np.clip(frame, 0, 1)) * e


@register("slowmo")
class SlowMo(Effect):
    """Slow motion ka 'ehsaas': pichhle frames ki parchhaai (motion trail) + halka zoom-blur"""
    defaults = {"trail": 0.6}

    def setup(self):
        self.acc = None

    def apply(self, frame, ctx, t):
        e = self.env(t)
        k = float(self.v("trail", t)) * e
        if self.acc is None or self.acc.shape != frame.shape:
            self.acc = frame.copy()
        self.acc = self.acc * k + frame * (1 - k)
        return self.acc.copy()
