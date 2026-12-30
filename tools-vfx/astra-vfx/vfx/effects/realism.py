"""
realism.py — video ko asli jaisa dikhane wale 9 effects (30 Dec 2026, video se seekhe).

  procedural_noise  ret ke teele (fbm se zameen par upar-neeche)
  normal_map        barik lakeerein (height ka gradient = roshni ka jhukav)
  roughness_map     chamak khurduri ke hisaab se (specular noise)
  ambient_occlusion neeche / kone me chhaon
  soft_shadow       kisi cheez ke neeche lambi halki parchhai
  hdri_sky          aasmaan ka sunset gradient + sooraj ki chamak
  terrain_deform    pahiyon ke peeche gehre nishaan (do lakeerein)
  suspension_physics  gaadi ka upar-neeche uchhaal (damped spring)
  volumetric_light  dhool me roshni ki kirnein (light shaft)
"""
import numpy as np

from ..img import blur, add, hex_rgb, luminance, soft_circle, line_dist
from ..noise import fbm
from .base import Effect, register


def _fbm01(H, W, scale, t, seed):
    n = fbm(H, W, scale=scale, octaves=4, t=t, seed=seed)
    n = np.asarray(n, np.float32)
    return (n - n.min()) / (n.max() - n.min() + 1e-6)


@register("procedural_noise")
class ProceduralNoise(Effect):
    """Zameen par ret ke teele — procedural noise se upar-neeche."""
    defaults = {"amount": 0.35, "scale": 48, "drift": 0.0}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        n = _fbm01(H, W, float(self.p["scale"]), t * float(self.p["drift"]), self.seed)
        shade = 1.0 + float(self.v("amount", t)) * e * (n - 0.5) * 2.0
        return np.clip(frame * shade[..., None], 0, 1).astype(frame.dtype)


@register("normal_map")
class NormalMap(Effect):
    """Normal map: height ke gradient se roshni ka jhukav (barik lakeerein)."""
    defaults = {"strength": 0.5, "scale": 24, "light": [0.5, -0.5]}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        h = _fbm01(H, W, float(self.p["scale"]), 0.0, self.seed)
        gy, gx = np.gradient(h)
        lx, ly = float(self.p["light"][0]), float(self.p["light"][1])
        shade = 1.0 + float(self.v("strength", t)) * e * (gx * lx + gy * ly) * 20.0
        shade = np.clip(shade, 0.4, 1.8)
        return np.clip(frame * shade[..., None], 0, 1).astype(frame.dtype)


@register("roughness_map")
class RoughnessMap(Effect):
    """Roughness: chamak (specular) khurduri ke hisaab se — kuch jagah chamakdar, kuch mat."""
    defaults = {"amount": 0.5, "scale": 32}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        n = _fbm01(H, W, float(self.p["scale"]), 0.0, self.seed)
        lum = luminance(frame)[..., None]
        spec = np.clip(lum - 0.45, 0, 1) * n[..., None]
        return np.clip(frame + spec * float(self.v("amount", t)) * e, 0, 1).astype(frame.dtype)


@register("ambient_occlusion")
class AmbientOcclusion(Effect):
    """Ambient occlusion — neeche aur kinaron par chhaon (gahri jagah)."""
    defaults = {"amount": 0.35, "bottom": 0.45}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        yy = np.linspace(0, 1, H, dtype=np.float32)[:, None]
        mask = np.clip((yy - (1.0 - float(self.p["bottom"]))) / max(1e-6, float(self.p["bottom"])), 0, 1)
        n = _fbm01(H, W, 40, 0.0, self.seed) * 0.3 + 0.7
        shade = 1.0 - float(self.v("amount", t)) * e * mask * n
        return np.clip(frame * shade[..., None], 0, 1).astype(frame.dtype)


@register("soft_shadow")
class SoftShadow(Effect):
    """Kisi cheez ke neeche lambi, halki parchhai."""
    defaults = {"pos": [0.5, 0.85], "size": [0.25, 0.06], "strength": 0.5}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        px_, py_ = self.pos("pos", ctx, t, (0.5, 0.85))
        sx, sy = float(self.p["size"][0]) * W, float(self.p["size"][1]) * H
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        d = ((xx - px_) / max(1e-6, sx)) ** 2 + ((yy - py_) / max(1e-6, sy)) ** 2
        m = np.exp(-d * 2.0)
        shade = 1.0 - float(self.v("strength", t)) * e * m
        return np.clip(frame * shade[..., None], 0, 1).astype(frame.dtype)


@register("hdri_sky")
class HdriSky(Effect):
    """Aasmaan ka sunset gradient + sooraj ki chamak (HDRI jaisa)."""
    defaults = {"top": "#2b3a6b", "bottom": "#f2a04a", "height": 0.45, "sun": [0.7, 0.2], "sun_strength": 0.6}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        h = float(self.p["height"])
        top = np.asarray(hex_rgb(self.p["top"]), np.float32)
        bot = np.asarray(hex_rgb(self.p["bottom"]), np.float32)
        yy = np.linspace(0, 1, H, dtype=np.float32)
        k = np.clip(yy / max(1e-6, h), 0, 1)[:, None, None]
        sky = top * (1 - k) + bot * k
        mask = np.clip(1.0 - yy / max(1e-6, h), 0, 1)[:, None]
        out = frame * (1 - mask[..., None] * e) + sky * mask[..., None] * e
        if float(self.p["sun_strength"]) > 0:
            sx, sy = self.pos("sun", ctx, t, (0.7, 0.2))
            sc = soft_circle(H, W, sx, sy, H * 0.09, soft=0.7)
            out = add(out, sc[..., None] * np.asarray(hex_rgb("#ffd28a"), np.float32),
                      float(self.p["sun_strength"]) * e)
        return np.clip(out, 0, 1).astype(frame.dtype)


@register("terrain_deform")
class TerrainDeform(Effect):
    """Pahiyon ke peeche gehre nishaan — do lakeerein jo dheere gayab hoti hain."""
    defaults = {"from": [0.35, 1.0], "to": [0.55, 0.6], "width": 6.0, "strength": 0.35, "gap": 0.06}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        a = self.pos("from", ctx, t, (0.35, 1.0))
        b = self.pos("to", ctx, t, (0.55, 0.6))
        d, _tt = line_dist(H, W, a[0], a[1], b[0], b[1])
        wdt = float(self.v("width", t)) * H / 720.0
        line = np.exp(-(d / max(1e-6, wdt)) ** 2)
        shade = 1.0 - float(self.v("strength", t)) * e * line
        return np.clip(frame * shade[..., None], 0, 1).astype(frame.dtype)


@register("suspension_physics")
class SuspensionPhysics(Effect):
    """Gaadi ka upar-neeche uchhaal — damped spring (frequency + zeta)."""
    defaults = {"freq": 2.5, "zeta": 0.1, "amp": 0.02}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        w = 2 * np.pi * float(self.p["freq"])
        z = float(self.p["zeta"])
        wd = w * np.sqrt(max(1e-4, 1 - z * z))
        dy = float(self.p["amp"]) * e * np.exp(-z * w * t) * np.sin(wd * t) * H
        shift = int(round(dy))
        if shift == 0:
            return frame
        return np.roll(frame, shift, axis=0).astype(frame.dtype)


@register("volumetric_light")
class VolumetricLight(Effect):
    """Dhool me roshni ki kirnein — light shaft."""
    defaults = {"pos": [0.5, 0.0], "angle": 0.0, "spread": 0.35, "color": "#ffe2b0", "strength": 0.5}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        cx, cy = self.pos("pos", ctx, t, (0.5, 0.0))
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        ang = np.arctan2(yy - cy, xx - cx) - float(self.p["angle"])
        beam = np.exp(-(ang / max(1e-6, float(self.p["spread"]))) ** 2)
        fall = np.exp(-(((yy - cy) / max(1.0, H)) ** 2) * 3.0)
        m = blur(beam * fall, H * 0.01)
        col = np.asarray(hex_rgb(self.p["color"]), np.float32)
        return np.clip(add(frame, m[..., None] * col, float(self.v("strength", t)) * e), 0, 1).astype(frame.dtype)
