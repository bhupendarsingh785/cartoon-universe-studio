"""
matte_fx.py — insaan ko alag karke kiye jaane wale effects:
green screen, background badalna, hamshakal (clone), gayab hona (teleport), parchhaai (trail),
bhoot jaisa, adrishya (invisible), chehra chhupana.
"""
from collections import deque

import numpy as np

from ..img import blur, over, add, resize, remap, luminance, hex_rgb, soft_circle
from ..noise import fbm
from ..particles import Particles
from ..matte import chroma_key, refine
from .base import Effect, register, px


def _background(effect, ctx, frame, t):
    """background param: image/video path, '#rang', 'blur', ya [gradient a, b]."""
    bg = effect.p.get("background")
    if bg is None or bg == "blur":
        return blur(ctx.plate, px(effect.p.get("bg_blur", 0.03), ctx))
    if isinstance(bg, list):
        a, b = hex_rgb(bg[0]), hex_rgb(bg[1])
        y = np.linspace(0, 1, ctx.H, dtype=np.float32)[:, None, None]
        return np.broadcast_to(a * (1 - y) + b * y, frame.shape).astype(np.float32)
    if isinstance(bg, str) and bg.startswith("#"):
        return np.broadcast_to(hex_rgb(bg), frame.shape).astype(np.float32)
    from ..io import read_frames, IMAGE_EXT
    if not hasattr(effect, "_bg_src"):
        effect._bg_img = None
        if bg.lower().endswith(IMAGE_EXT):
            from ..io import load_image
            effect._bg_img = load_image(bg, ctx.W, ctx.H)
            effect._bg_src = None
        else:
            effect._bg_src = read_frames(bg, ctx.W, ctx.H, ctx.fps)
    if effect._bg_src is not None:
        nxt = next(effect._bg_src, None)
        if nxt is None:                          # background video khatam: shuru se dobara (loop)
            effect._bg_src = read_frames(bg, ctx.W, ctx.H, ctx.fps)
            nxt = next(effect._bg_src, None)
        if nxt is None and effect._bg_img is None:
            raise ValueError(f"background video se frame nahi aaya: {bg}")
        effect._bg_img = nxt if nxt is not None else effect._bg_img
    return effect._bg_img


def _light_wrap(fg_frame, bg, alpha, amount, ctx):
    """Background ki roshni insaan ke kinaaron par halki 'lipat' jaaye: kat-paste jaisa nahi lagta."""
    if amount <= 0:
        return fg_frame
    edge = np.clip(blur(1 - alpha, px(0.01, ctx)) * alpha, 0, 1)
    return fg_frame + blur(bg, px(0.015, ctx)) * edge[..., None] * amount


@register("chroma_key")
class ChromaKey(Effect):
    """Green/blue screen hatao aur peeche naya background (photo/video/rang/gradient)"""
    defaults = {"key": "#00b140", "tolerance": 0.16, "softness": 0.1, "spill": 0.8, "background": "#202028",
                "light_wrap": 0.3, "shrink": 0.0}

    def apply(self, frame, ctx, t):
        alpha, clean = chroma_key(frame, self.p["key"], float(self.v("tolerance", t)),
                                  float(self.v("softness", t)), float(self.v("spill", t)))
        alpha = refine(alpha, float(self.p["shrink"]), 0.7)
        ctx.shared["fg_alpha"] = alpha                 # baad ke effects (aura, clone) use kar sakein
        bg = _background(self, ctx, frame, t)
        ctx.shared["clean_plate"] = bg                 # teleport/ghost ko saaf background mile
        clean = _light_wrap(clean, bg, alpha, float(self.p["light_wrap"]), ctx)
        return over(bg, clean, alpha * self.env(t) + (1 - self.env(t)) * 1.0)


@register("bg_replace")
class BgReplace(Effect):
    """Bina green screen background badlo (AI matte: insaan rakho, baaki naya). background: photo/video/#rang/blur"""
    defaults = {"background": "blur", "bg_blur": 0.03, "light_wrap": 0.25, "shrink": 0.0}
    needs_person = True

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        alpha = refine(ctx.person_alpha(), float(self.p["shrink"]), 0.6)
        bg = _background(self, ctx, frame, t)
        ctx.shared["clean_plate"] = bg
        fg = _light_wrap(frame, bg, alpha, float(self.p["light_wrap"]), ctx)
        return over(frame, over(bg, fg, alpha), e)


@register("clone")
class Clone(Effect):
    """Hamshakal (comedy 'do-do main'): insaan ki copy, khiski hui jagah par, chaaho to der se (delay)"""
    defaults = {"offset": [0.3, 0.0], "delay": 0.0, "opacity": 1.0, "flip": False, "tint": "#ffffff"}
    needs_person = True

    def setup(self):
        self.buf = deque()

    def apply(self, frame, ctx, t):
        e = self.env(t)
        A = ctx.person_alpha()
        nd = int(round(float(self.p["delay"]) * ctx.fps))
        self.buf.append((ctx.plate.copy(), A.copy()))
        while len(self.buf) > nd + 1:
            self.buf.popleft()
        src, a = self.buf[0]
        if e <= 0:
            return frame
        off = self.v("offset", t)
        dx, dy = off[0] * ctx.W, off[1] * ctx.H
        yy, xx = np.mgrid[0:ctx.H, 0:ctx.W].astype(np.float32)
        mx = xx - dx
        if self.p["flip"]:
            cx = float((np.nonzero(a > 0.5)[1].mean() if (a > 0.5).any() else ctx.W / 2)) + dx
            mx = 2 * cx - xx - dx
        my = yy - dy
        valid = ((mx >= 0) & (mx < ctx.W - 1) & (my >= 0) & (my < ctx.H - 1)).astype(np.float32)
        c_img = remap(src, mx, my) * self.color("tint", t)
        c_a = remap(a, mx, my) * valid * e
        # asli insaan clone ke aage rahe (clone peeche khada lage)
        c_a = c_a * (1 - A)
        return over(frame, c_img, c_a)


@register("teleport")
class Teleport(Effect):
    """Gayab/prakat hona: insaan chamakte kanon mein bikhar jaata hai (mode: out) ya ban jaata hai (in)"""
    defaults = {"mode": "out", "duration": 1.2, "color": "#7ad7ff", "particles": 1.0}
    choices = {"mode": ["out", "in"]}
    needs_person = True
    has_tail = True

    def setup(self):
        self.parts = Particles(self.seed + 101)

    def apply(self, frame, ctx, t):
        A = ctx.person_alpha()
        d = max(1e-3, float(self.p["duration"]))
        u = np.clip(t / d, 0, 1)
        prog = u if self.p["mode"] == "out" else 1 - u
        H, W = ctx.H, ctx.W
        n = resize(fbm(H // 4, W // 4, 10, 3, t * 0.5, self.seed), (W, H))
        # neeche se upar mitna + noise ki dhaar
        yy = np.linspace(0, 1, H, dtype=np.float32)[:, None]
        field = np.clip(n * 0.6 + (1 - yy) * 0.4, 0, 1)
        thr = prog * 1.15 - 0.05
        # matte ko thoda phailao: naram kinaare bhi poore mitein (warna gayab hone ke baad rekha bachti hai)
        Ad = np.clip(blur(A, px(0.006, ctx)) * 2.5, 0, 1)
        gone = np.clip((thr - field) * 25, 0, 1) * Ad
        if prog >= 1:
            gone = Ad
        edge = np.clip(1 - np.abs(field - thr) * 20, 0, 1) * A * (0 < prog < 1)
        bg = ctx.shared.get("clean_plate")
        if bg is None:
            bg = blur(ctx.plate, px(0.04, ctx))          # saaf background na ho to dhundhla
        frame = over(frame, bg, gone)
        col = self.color("color", t)
        frame = add(frame, (edge[..., None] * (col + 0.4) * 1.6) + blur(edge, 6)[..., None] * col)
        if float(self.p["particles"]) > 0 and 0 < prog < 1 and edge.max() > 0.2:
            em = resize(edge, (W // 2, H // 2)) > 0.5
            ys, xs = np.nonzero(em)
            if len(xs):
                k = min(len(xs), int(220 * float(self.p["particles"])))
                sel = np.random.default_rng(self.seed + int(t * 100)).choice(len(xs), k, replace=False)
                m = np.zeros((H // 2, W // 2), bool)
                m[ys[sel], xs[sel]] = True
                self.parts.emit(k, ("mask", resize(m.astype(np.float32), (W, H), nearest=True)),
                                speed=(H * 0.05, H * 0.25), direction=-90, spread=50, life=(0.4, 1.2),
                                size=(1, 2.5))
        self.parts.step(1 / ctx.fps, gravity=-H * 0.15, drag=1.5, turbulence=H * 0.03, turb_scale=H * 0.1,
                        field_size=(H, W), seed=self.seed)
        if self.parts.n:
            f = self.parts.frac()
            light = self.parts.splat(H, W, (1 - f) * 2.5, np.tile(col, (self.parts.n, 1)), 0.5, sharp=2)
            frame = add(frame, light + blur(light, 4))
        return frame


@register("trail")
class Trail(Effect):
    """Insaan ke peeche parchhaaiyan (speed trail / flash jaisa daudna / naach)"""
    defaults = {"count": 5, "spacing": 0.06, "color": "#5ac8ff", "fade": 0.6}
    needs_person = True

    def setup(self):
        self.hist = deque()

    def apply(self, frame, ctx, t):
        A = ctx.person_alpha()
        step = max(1, int(round(float(self.p["spacing"]) * ctx.fps)))
        n = int(self.p["count"])
        self.hist.append((ctx.plate.copy(), A.copy()))
        while len(self.hist) > n * step + 1:
            self.hist.popleft()
        e = self.env(t)
        if e <= 0:
            return frame
        col = self.color("color", t)
        out = frame
        hl = list(self.hist)
        for k in range(n, 0, -1):
            idx = len(hl) - 1 - k * step
            if idx < 0:
                continue
            img, a = hl[idx]
            w = (1 - k / (n + 1)) * float(self.p["fade"]) * e
            ghost = img * 0.4 + col * 0.6
            out = over(out, ghost, a * (1 - A) * w)
        return out


@register("ghost")
class Ghost(Effect):
    """Bhoot jaisa: insaan paardarshi (transparent), neela-safed, kaanpta, chamakti kinaar"""
    defaults = {"opacity_person": 0.45, "color": "#bfe4ff", "wobble": 0.004}
    needs_person = True

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        A = ctx.person_alpha()
        H, W = ctx.H, ctx.W
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        w = px(self.v("wobble", t), ctx)
        wob = np.sin(yy / H * 25 + t * 6) * w
        bg = ctx.shared.get("clean_plate")
        bg = blur(ctx.plate, px(0.05, ctx)) if bg is None else bg
        person = remap(frame, xx + wob, yy)
        Aw = remap(A, xx + wob, yy)
        L = luminance(person)[..., None]
        tinted = L * self.color("color", t) * 1.2
        po = float(self.v("opacity_person", t))
        ghost = over(bg, tinted, Aw * po)
        edge = np.clip(blur(Aw, 3) - blur(Aw, 1) * 0.6, 0, 1) + np.clip(Aw - blur(Aw, 6), 0, 1)
        ghost = add(ghost, edge[..., None] * self.color("color", t) * 0.8)
        return over(frame, ghost, np.maximum(Aw, A) * e)


@register("invisible")
class Invisible(Effect):
    """Adrishya (predator jaisa): insaan ki jagah sirf hawa ka mudna (refraction) + halki chamak"""
    defaults = {"strength": 0.012, "shimmer": 0.3}
    needs_person = True

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        A = blur(ctx.person_alpha(), 2)
        H, W = ctx.H, ctx.W
        bg = ctx.shared.get("clean_plate")
        bg = blur(ctx.plate, px(0.035, ctx)) if bg is None else bg
        gy, gx = np.gradient(A)
        n = fbm(H // 2, W // 2, 12, 2, t * 2, self.seed)
        n = resize(n, (W, H)) - 0.5
        s = px(self.v("strength", t), ctx) * 30
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        ref = remap(bg, xx + gx * s + n * s * 0.1 * A, yy + gy * s + n * s * 0.1 * A)
        sh = np.clip(np.abs(gx) + np.abs(gy), 0, 1) * float(self.p["shimmer"]) * 8
        ref = ref + sh[..., None] * 0.5
        return over(frame, ref, A * e)


@register("blur_face")
class BlurFace(Effect):
    """Chehra/cheez chhupao (privacy): pixelate ya blur. pos: face.center (apne-aap) ya point:naam / [x, y]"""
    defaults = {"mode": "pixelate", "size": 1.4, "blocks": 12, "pos": "face.center", "radius": 0.12}
    choices = {"mode": ["pixelate", "blur"]}
    needs_face = True

    def apply(self, frame, ctx, t):
        c = self.pos("pos", ctx, t, None)
        if c is None:
            return frame
        fs = ctx.track("face_size") if str(self.p["pos"]).startswith("face") else None
        if fs is not None:
            r = max(fs) * 0.5 * float(self.p["size"])
        else:
            r = px(float(self.v("radius", t)), ctx) * float(self.p["size"])
        x0, x1 = int(max(0, c[0] - r)), int(min(ctx.W, c[0] + r))
        y0, y1 = int(max(0, c[1] - r * 1.15)), int(min(ctx.H, c[1] + r * 1.15))
        if x1 <= x0 + 2 or y1 <= y0 + 2:
            return frame
        reg = frame[y0:y1, x0:x1]
        if self.p["mode"] == "pixelate":
            b = int(self.p["blocks"])
            small = resize(reg, (b, max(1, int(b * (y1 - y0) / (x1 - x0)))))
            new = resize(small, (x1 - x0, y1 - y0), nearest=True)
        else:
            new = blur(reg, r * 0.25)
        m = soft_circle(y1 - y0, x1 - x0, (x1 - x0) / 2, (y1 - y0) / 2, min(x1 - x0, y1 - y0) / 2, 0.15)
        frame[y0:y1, x0:x1] = over(reg, new, m * self.env(t))
        return frame
