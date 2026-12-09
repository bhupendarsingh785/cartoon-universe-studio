"""
comedy.py — meme aur comedy video ke effects:
comic text ka uchhalna (धड़ाम!/BOOM!), subtitle, sticker (PNG) chehre/haath ke saath, 'deal with it'
kaala chashma girna, meme zoom (dramatic), aankh/chehra phulana (bulge), laal gola + teer,
censor patti, comic dhamaka-taara (starburst).

Text Hindi + English dono (Noto Sans Devanagari, assets/fonts, OFL license).
"""
import os

import numpy as np

from ..img import blur, over, add, hex_rgb, remap, soft_circle, warp_affine, from_u8, luminance
from ..keys import EASE
from .base import Effect, register, px

FONT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
                        "assets", "fonts")
_FONTS = {}


def font(size, bold=True):
    from PIL import ImageFont
    key = (int(size), bold)
    if key not in _FONTS:
        name = "NotoSansDevanagari-Black.ttf" if bold else "NotoSansDevanagari-Bold.ttf"
        p = os.path.join(FONT_DIR, name)
        try:
            _FONTS[key] = ImageFont.truetype(p, int(size))
        except OSError:
            _FONTS[key] = ImageFont.load_default()
    return _FONTS[key]


def render_text(text, size, color, stroke=0.12, stroke_color="#000000", shadow=True, bold=True):
    """Text -> (rgb, alpha) chhoti tasveer. Moti kaali kinaar + parchhaai = comic look."""
    from PIL import Image, ImageDraw
    f = font(size, bold)
    sw = max(1, int(size * stroke)) if stroke > 0 else 0
    l, t_, r, b = ImageDraw.Draw(Image.new("L", (1, 1))).textbbox((0, 0), text, font=f, stroke_width=sw)
    pad = int(size * 0.25)
    w, h = r - l + pad * 2, b - t_ + pad * 2
    fill = Image.new("L", (w, h), 0)
    ImageDraw.Draw(fill).text((pad - l, pad - t_), text, font=f, fill=255)
    full = Image.new("L", (w, h), 0)
    ImageDraw.Draw(full).text((pad - l, pad - t_), text, font=f, fill=255, stroke_width=sw, stroke_fill=255)
    fa = np.asarray(fill, np.float32) / 255
    oa = np.asarray(full, np.float32) / 255
    rgb = hex_rgb(color)[None, None, :] * fa[..., None] + hex_rgb(stroke_color)[None, None, :] * (1 - fa[..., None])
    alpha = oa
    if shadow:
        sh = np.roll(np.roll(oa, int(size * 0.06), 0), int(size * 0.06), 1)
        a2 = np.clip(alpha + sh * 0.6 * (1 - alpha), 0, 1)
        rgb = (rgb * alpha[..., None]) / np.maximum(a2[..., None], 1e-4)
        alpha = a2
    return rgb.astype(np.float32), alpha.astype(np.float32)


def paste(frame, rgb, alpha, cx, cy, scale=1.0, rot=0.0, opacity=1.0):
    """Chhoti tasveer ko (cx, cy) par, scale + rotation ke saath chipkao."""
    H, W = frame.shape[:2]
    h, w = alpha.shape
    if scale <= 0.01 or opacity <= 0:
        return frame
    c, s = np.cos(np.deg2rad(rot)) * scale, np.sin(np.deg2rad(rot)) * scale
    M = np.array([[c, -s, cx - (c * w / 2 - s * h / 2)], [s, c, cy - (s * w / 2 + c * h / 2)]], np.float32)
    # sirf zaroori dabba warp karo (tez)
    R = int(np.hypot(w, h) * scale / 2) + 4
    x0, x1 = int(max(0, cx - R)), int(min(W, cx + R))
    y0, y1 = int(max(0, cy - R)), int(min(H, cy + R))
    if x1 <= x0 or y1 <= y0:
        return frame
    M2 = M.copy()
    M2[0, 2] -= x0
    M2[1, 2] -= y0
    from ..img import HAS_CV2
    rgba = np.dstack([rgb, alpha])
    if HAS_CV2:
        import cv2
        out = cv2.warpAffine(rgba, M2, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR,
                             borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    else:
        out = warp_affine(np.pad(rgba, ((0, 1), (0, 1), (0, 0))), M2, (x1 - x0, y1 - y0))
    frame[y0:y1, x0:x1] = over(frame[y0:y1, x0:x1], out[..., :3], out[..., 3] * opacity)
    return frame


def _pop_scale(t, in_t=0.22):
    """0 se bada (thoda zyada) phir set: 'pop' (back easing)."""
    u = np.clip(t / in_t, 0, 1)
    return max(0.0, EASE["back"](u))


@register("text_pop")
class TextPop(Effect):
    """Comic text uchhal kar aata hai (धड़ाम!, BOOM!, 'ये क्या था?'), halka hilta, phir gayab"""
    defaults = {"text": "BOOM!", "pos": [0.5, 0.35], "size": 0.16, "color": "#ffe14a", "stroke": 0.12,
                "stroke_color": "#000000", "rotate": -8, "wiggle": 3.0, "burst": True,
                "burst_color": "#ff3b30"}

    def setup(self):
        self.cache = None

    def apply(self, frame, ctx, t):
        e = self.env(t)
        p = self.pos("pos", ctx, t)
        if e <= 0 or p is None:
            return frame
        size = px(self.v("size", t), ctx)
        if self.cache is None or self.cache[0] != size:
            rgb, a = render_text(str(self.p["text"]), size, self.p["color"], float(self.p["stroke"]),
                                 self.p["stroke_color"])
            self.cache = (size, rgb, a)
        _, rgb, a = self.cache
        sc = _pop_scale(t)
        rot = float(self.v("rotate", t)) + float(self.p["wiggle"]) * np.sin(t * 9)
        if self.p["burst"]:
            frame = _starburst(frame, p[0], p[1], max(a.shape) * 0.62 * sc, self.color("burst_color", t),
                               rot * 0.5 + t * 20, e)
        return paste(frame, rgb, a, p[0], p[1], sc, rot, e)


def _starburst(frame, cx, cy, R, color, rot, opacity):
    """Comic 'dhamaka' taara (nukeele kinaare) — text ke peeche."""
    H, W = frame.shape[:2]
    if R < 4:
        return frame
    x0, x1 = int(max(0, cx - R * 1.3)), int(min(W, cx + R * 1.3))
    y0, y1 = int(max(0, cy - R * 1.3)), int(min(H, cy + R * 1.3))
    if x1 <= x0 or y1 <= y0:
        return frame
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    dx, dy = xx - cx, (yy - cy) * 1.25
    ang = np.arctan2(dy, dx) + np.deg2rad(rot)
    d = np.sqrt(dx * dx + dy * dy)
    spikes = R * (0.72 + 0.28 * np.abs(((ang * 14 / (2 * np.pi)) % 1) * 2 - 1))
    inside = np.clip((spikes - d) / 2.0, 0, 1)
    border = np.clip((spikes + R * 0.05 - d) / 2.0, 0, 1)
    reg = frame[y0:y1, x0:x1]
    reg = over(reg, np.zeros(3, np.float32), border * opacity)
    frame[y0:y1, x0:x1] = over(reg, color, inside * opacity)
    return frame


@register("subtitle")
class Subtitle(Effect):
    """Neeche subtitle/caption (Hindi/English), kaali patti ke saath"""
    defaults = {"text": "", "size": 0.055, "color": "#ffffff", "box": 0.55, "pos": [0.5, 0.88]}

    def setup(self):
        self.cache = None

    def apply(self, frame, ctx, t):
        e = self.env(t)
        p = self.pos("pos", ctx, t)
        if e <= 0 or p is None or not self.p["text"]:
            return frame
        size = px(self.v("size", t), ctx)
        if self.cache is None or self.cache[0] != size:
            self.cache = (size,) + render_text(str(self.p["text"]), size, self.p["color"], 0.06, "#000000",
                                               shadow=False, bold=False)
        _, rgb, a = self.cache
        h, w = a.shape
        bx = float(self.p["box"])
        if bx > 0:
            x0, x1 = int(max(0, p[0] - w / 2)), int(min(ctx.W, p[0] + w / 2))
            y0, y1 = int(max(0, p[1] - h / 2)), int(min(ctx.H, p[1] + h / 2))
            frame[y0:y1, x0:x1] = frame[y0:y1, x0:x1] * (1 - bx * e)
        return paste(frame, rgb, a, p[0], p[1], 1.0, 0.0, e)


@register("sticker")
class Sticker(Effect):
    """PNG sticker/emoji/tasveer chipkao (chehre/haath ke saath chal sakta hai). image: path"""
    defaults = {"image": "", "pos": [0.5, 0.5], "size": 0.2, "rotate": 0.0, "pop": True, "bob": 0.0}

    def setup(self):
        self.img = None
        if not self.p["image"]:
            raise ValueError("image: PNG/JPG ka path chahiye (sticker: {image: inputs/emoji.png})")

    def apply(self, frame, ctx, t):
        e = self.env(t)
        p = self.pos("pos", ctx, t)
        if e <= 0 or p is None:
            return frame
        if self.img is None:
            from ..io import load_image
            if not self.p["image"] or not os.path.exists(self.p["image"]):
                raise ValueError(f"sticker image nahi mili: {self.p['image']}")
            rgba = load_image(self.p["image"], alpha=True)
            self.img = (rgba[..., :3], rgba[..., 3])
        rgb, a = self.img
        target = px(self.v("size", t), ctx)
        sc = target / max(a.shape) * (_pop_scale(t) if self.p["pop"] else 1.0)
        y = p[1] + float(self.p["bob"]) * ctx.H * np.sin(t * 6)
        return paste(frame, rgb, a, p[0], y, sc, float(self.v("rotate", t)), e)


def _glasses_sprite(w):
    """'Deal with it' wala pixel kaala chashma, code se bana (koi copyright tasveer nahi)."""
    cols, rows = 22, 5
    pat = ["XXXXXXXXXXXXXXXXXXXXXX",
           "XXXXXXXXX....XXXXXXXXX",
           ".XXWWXXX......XXWWXXX.",
           "..XXXXX........XXXXX..",
           "...XXX..........XXX..."]
    cell = max(1, int(w / cols))
    rgb = np.zeros((rows * cell, cols * cell, 3), np.float32)
    a = np.zeros((rows * cell, cols * cell), np.float32)
    for r, line in enumerate(pat):
        for c, ch in enumerate(line):
            if ch == ".":
                continue
            a[r * cell:(r + 1) * cell, c * cell:(c + 1) * cell] = 1
            if ch == "W":
                rgb[r * cell:(r + 1) * cell, c * cell:(c + 1) * cell] = 1.0
    return rgb, a


@register("cool_glasses")
class CoolGlasses(Effect):
    """'Deal with it' kaala pixel chashma upar se girkar aankhon par set (chehra track)"""
    defaults = {"pos": "face.eyes", "width": 1.0, "drop": 0.6, "text": "", "text_color": "#ffffff"}
    needs_face = True

    def apply(self, frame, ctx, t):
        e = self.env(t)
        p = self.pos("pos", ctx, t)
        if e <= 0 or p is None:
            return frame
        fs = ctx.track("face_size") if isinstance(self.p["pos"], str) and self.p["pos"].startswith("face") else None
        w = (fs[0] if fs else ctx.H * 0.25) * 1.05 * float(self.p["width"])
        rgb, a = _glasses_sprite(w)
        d = float(self.p["drop"])
        u = np.clip(t / d, 0, 1) if d > 0 else 1.0
        y = (p[1] - ctx.H * 0.6) * (1 - u) + p[1] * u          # upar se seedha neeche
        frame = paste(frame, rgb, a, p[0], y + a.shape[0] * 0.1, 1.0, 0.0, e)
        if self.p["text"] and u >= 1:
            trgb, ta = render_text(str(self.p["text"]), ctx.H * 0.09, self.p["text_color"], 0.1)
            frame = paste(frame, trgb, ta, ctx.W / 2, ctx.H * 0.85, _pop_scale(t - d), 0, e)
        return frame


@register("meme_zoom")
class MemeZoom(Effect):
    """Dramatic meme zoom: chehre par 3 jhatkon mein zoom + laal rang + kinaare andhere ('dun dun dunnn')"""
    defaults = {"pos": "face.center", "steps": 3, "zoom": 2.2, "step_time": 0.35, "tint": "#ff3030"}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        p = self.pos("pos", ctx, t)
        if p is None:
            p = (ctx.W / 2, ctx.H / 2)
        steps = int(self.p["steps"])
        k = min(steps, int(t / float(self.p["step_time"])) + 1)
        z = 1 + (float(self.p["zoom"]) - 1) * k / steps
        tx = np.clip(ctx.W / 2 - p[0] * z, ctx.W - ctx.W * z, 0)
        ty = np.clip(ctx.H / 2 - p[1] * z, ctx.H - ctx.H * z, 0)
        f = warp_affine(frame, np.array([[z, 0, tx], [0, z, ty]], np.float32))
        L = luminance(f)[..., None]
        f = (L * 0.6 + f * 0.4) * (0.55 + 0.45 * self.color("tint", t)) * 1.25
        yy, xx = np.mgrid[0:ctx.H, 0:ctx.W].astype(np.float32)
        d = np.sqrt(((xx / ctx.W - 0.5) * 2) ** 2 + ((yy / ctx.H - 0.5) * 2) ** 2)
        f = f * (1 - np.clip((d - 0.6) * 1.2, 0, 0.85))[..., None]
        return frame * (1 - e) + f * e


@register("bulge")
class Bulge(Effect):
    """Phula do (comedy): aankhein/chehra/naak bada (lens bulge). amount <0 = pichkaana"""
    defaults = {"pos": "face.eyes", "radius": 0.12, "amount": 0.6}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        p = self.pos("pos", ctx, t)
        if e <= 0 or p is None:
            return frame
        R = px(self.v("radius", t), ctx)
        x0, x1 = int(max(0, p[0] - R)), int(min(ctx.W, p[0] + R))
        y0, y1 = int(max(0, p[1] - R)), int(min(ctx.H, p[1] + R))
        if x1 <= x0 + 2 or y1 <= y0 + 2:
            return frame
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        dx, dy = xx - p[0], yy - p[1]
        r = np.sqrt(dx * dx + dy * dy) / R
        k = float(self.v("amount", t)) * e * _pop_scale(t, 0.25)
        f = np.where(r < 1, (1 - k * (1 - r * r) ** 2), 1.0)       # kendr ke paas zyada khinchaav
        frame[y0:y1, x0:x1] = remap(frame, p[0] + dx * f, p[1] + dy * f)
        return frame


@register("meme_circle")
class MemeCircle(Effect):
    """Laal gola + teer (dekho isko!): kisi cheez ki taraf ishaara"""
    defaults = {"pos": [0.5, 0.5], "radius": 0.08, "color": "#ff2020", "arrow": True, "width": 0.008}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        p = self.pos("pos", ctx, t)
        if e <= 0 or p is None:
            return frame
        from ..img import draw_polyline_glow
        R = px(self.v("radius", t), ctx) * _pop_scale(t, 0.15)
        lw = px(self.v("width", t), ctx)
        a = np.linspace(0, 2 * np.pi * 1.05, 120)
        ring = np.stack([p[0] + np.cos(a) * R * 1.1, p[1] + np.sin(a) * R * 0.95], 1)
        core, _ = draw_polyline_glow(ctx.H, ctx.W, ring, lw, 0)
        if self.p["arrow"] and t > 0.15:
            s = (p[0] + R * 3.2, p[1] + R * 2.6)
            q = (p[0] + R * 1.15, p[1] + R * 0.95)
            v = np.array(q) - np.array(s)
            v /= np.linalg.norm(v) + 1e-6
            nrm = np.array([-v[1], v[0]])
            head = R * 0.5
            for seg in ([s, q], [q, np.array(q) - v * head + nrm * head * 0.6],
                        [q, np.array(q) - v * head - nrm * head * 0.6]):
                c2, _ = draw_polyline_glow(ctx.H, ctx.W, np.array(seg), lw, 0)
                core = np.maximum(core, c2)
        return over(frame, self.color("color", t), np.clip(core, 0, 1) * e)


@register("censor_bar")
class CensorBar(Effect):
    """Kaali censor patti (aankhon par/kahin bhi), chehre ke saath chal sakti hai"""
    defaults = {"pos": "face.eyes", "width": 0.22, "height": 0.05, "color": "#000000", "text": ""}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        p = self.pos("pos", ctx, t)
        if e <= 0 or p is None:
            return frame
        fs = ctx.track("face_size") if isinstance(self.p["pos"], str) and self.p["pos"].startswith("face") else None
        w = (fs[0] * 1.15) if fs else px(self.v("width", t), ctx)
        h = px(self.v("height", t), ctx) if not fs else fs[1] * 0.2
        x0, x1 = int(max(0, p[0] - w / 2)), int(min(ctx.W, p[0] + w / 2))
        y0, y1 = int(max(0, p[1] - h / 2)), int(min(ctx.H, p[1] + h / 2))
        if x1 > x0 and y1 > y0:
            frame[y0:y1, x0:x1] = over(frame[y0:y1, x0:x1], self.color("color", t), np.full((y1 - y0, x1 - x0), e))
            if self.p["text"]:
                rgb, a = render_text(str(self.p["text"]), h * 0.7, "#ffffff", 0, shadow=False)
                frame = paste(frame, rgb, a, p[0], p[1], 1.0, 0, e)
        return frame
