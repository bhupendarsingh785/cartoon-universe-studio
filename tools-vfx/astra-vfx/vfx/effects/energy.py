"""
energy.py — superpower aur urja: bijli, power-beam, urja ka gola, takkar ki lehar, portal,
insaan ke charon taraf aura, urja jama karna (charge), laser aankhein, goli ki chamak,
lens flare, roshni ka rissaav, garmi ki lehar, jaadui chakra, aur bloom (chamak).
"""
import numpy as np

from ..img import (blur, add, over, soft_circle, hex_rgb, remap, draw_polyline_glow, line_dist,
                   luminance, ramp, resize, grid, illuminate)
from ..noise import fbm, ridged
from ..particles import Particles
from .base import Effect, register, px
from .elements import _shockwave


def _bolt(rng, x0, y0, x1, y1, detail=7, jag=0.22):
    """Midpoint displacement: seedhi line ko baar-baar tod kar tedha karo = bijli ka raasta."""
    pts = np.array([[x0, y0], [x1, y1]], np.float32)
    L = np.hypot(x1 - x0, y1 - y0)
    off = L * jag
    for _ in range(detail):
        new = [pts[0]]
        for a, b in zip(pts[:-1], pts[1:]):
            m = (a + b) / 2
            d = b - a
            nrm = np.array([-d[1], d[0]]) / (np.hypot(*d) + 1e-6)
            new += [m + nrm * rng.uniform(-off, off), b]
        pts = np.array(new, np.float32)
        off *= 0.55
    return pts


def _light(frame, core, glow, color, amount, core_white=0.85):
    """Core (safed-ish) + glow (rangeen) ko frame mein jodo."""
    c = np.asarray(color, np.float32)
    white = c * (1 - core_white) + core_white
    return add(frame, core[..., None] * white * amount + glow[..., None] * c * amount)


@register("lightning")
class Lightning(Effect):
    """Bijli: do jagah ke beech (ya aasmaan se) tedhi chamakti lakeer + shaakhaayein + aasmaan chamakna"""
    defaults = {"from": [0.5, -0.05], "to": [0.5, 0.85], "color": "#9fc8ff", "branches": 3, "width": 2.5,
                "glow": 14, "rate": 8, "flash": 0.35, "jag": 0.22}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        a = self.pos("from", ctx, t, (0.5, 0.0))
        b = self.pos("to", ctx, t, (0.5, 0.9))
        if e <= 0 or a is None or b is None:
            return frame
        rate = float(self.v("rate", t))
        k = int(t * rate)
        rng = np.random.default_rng(self.seed * 1000 + k)        # har 'jhatke' ka naya raasta
        flicker = (0.55 + 0.45 * rng.random()) * (1.0 if rng.random() > 0.15 else 0.15)
        H, W = ctx.H, ctx.W
        pts = _bolt(rng, a[0], a[1], b[0], b[1], 7, float(self.p["jag"]))
        width = float(self.v("width", t)) * H / 720
        glow = float(self.v("glow", t)) * H / 720
        core, gl = draw_polyline_glow(H, W, pts, width, glow)
        for _ in range(int(self.p["branches"])):
            i = rng.integers(len(pts) // 5, len(pts) * 4 // 5)
            s = pts[i]
            L = np.hypot(b[0] - a[0], b[1] - a[1]) * rng.uniform(0.15, 0.35)
            ang = np.arctan2(b[1] - a[1], b[0] - a[0]) + rng.uniform(-0.9, 0.9)
            bp = _bolt(rng, s[0], s[1], s[0] + np.cos(ang) * L, s[1] + np.sin(ang) * L, 5, 0.3)
            c2, g2 = draw_polyline_glow(H, W, bp, width * 0.5, glow * 0.5)
            core, gl = np.maximum(core, c2 * 0.7), gl + g2 * 0.5
        col = self.color("color", t)
        frame = _light(frame, core, gl, col, 1.1 * e * flicker)
        fl = float(self.v("flash", t)) * e * flicker
        if fl > 0:
            # poora maahol ek pal roshan: aasmaan ki roshni har sataha par (rang × roshni, kaala kaala rahe)
            # + girne ki jagah ke paas zyada (inverse-square) + hawa mein bikhri thodi seedhi roshni
            alb = np.clip(frame, 0, 1)
            frame = frame + alb * col * fl * 1.1 + col * fl * 0.07
            frame = illuminate(frame, b[0], b[1], col, fl * 1.5, H * 0.25, 0.1)
        return frame


@register("energy_beam")
class EnergyBeam(Effect):
    """Power-beam (haath/aankh se): safed core + rangeen glow + bijli jaisi lehrein + shuru par chamak"""
    defaults = {"from": [0.25, 0.5], "to": [1.05, 0.45], "color": "#45b8ff", "width": 0.035,
                "grow": 0.25, "turbulence": 1.0, "impact": 1.0, "light": 0.5}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        a = self.pos("from", ctx, t)
        b = self.pos("to", ctx, t)
        if e <= 0 or a is None or b is None:
            return frame
        H, W = ctx.H, ctx.W
        g = float(self.p["grow"])
        u = np.clip(t / g, 0, 1) if g > 0 else 1.0           # beam aage badhti hai
        bx, by = a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u
        wdt = px(self.v("width", t), ctx) * (0.8 + 0.2 * np.sin(t * 40))
        pad = wdt * 12
        x0, x1 = int(max(0, min(a[0], bx) - pad)), int(min(W, max(a[0], bx) + pad))
        y0, y1 = int(max(0, min(a[1], by) - pad)), int(min(H, max(a[1], by) + pad))
        if x1 > x0 + 2 and y1 > y0 + 2:
            yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
            d, along = line_dist(H, W, a[0], a[1], bx, by, xx, yy)
            n = ridged(y1 - y0, x1 - x0, max(4.0, wdt * 1.5), 3, t * 6, self.seed, (-t * W * 1.5, 0))
            wob = 1 + 0.35 * float(self.v("turbulence", t)) * (n - 0.5)
            r = d / (wdt * wob + 1e-3)
            core = np.exp(-(r / 0.35) ** 2)
            glow = np.exp(-(r / 1.6) ** 2) * 0.9 + np.exp(-(r / 3.5) ** 2) * 0.25   # pad tak lagbhag 0
            col = self.color("color", t)
            reg = frame[y0:y1, x0:x1]
            frame[y0:y1, x0:x1] = _light(reg, core, glow * (0.7 + 0.6 * n), col, 1.8 * e)
        # beam ki roshni aas-paas (insaan, deewar) par: lambi roshni = kai chhote srot, inverse-square
        col = self.color("color", t)
        lg = float(self.v("light", t)) * e
        if lg > 0:
            for k in range(4):
                q = (k + 0.5) / 4
                frame = illuminate(frame, a[0] + (bx - a[0]) * q, a[1] + (by - a[1]) * q, col, lg * 0.35 * u,
                                   wdt * 5 + H * 0.05, 0.08)
        # shuru par (haath) chamakta gola + jahan lage wahan takkar
        frame = add(frame, soft_circle(H, W, a[0], a[1], wdt * 3.5, 1.0)[..., None] * (col * 0.8 + 0.4) * e)
        if float(self.p["impact"]) > 0 and u >= 1 and 0 <= b[0] < W and 0 <= b[1] < H:
            r = wdt * (3 + 0.8 * np.sin(t * 30))
            frame = add(frame, soft_circle(H, W, b[0], b[1], r * 2, 1.0)[..., None] * (col + 0.5) * 1.2 * e)
        return frame


@register("energy_ball")
class EnergyBall(Effect):
    """Urja/aag ka gola jo ek jagah se doosri jagah udta hai, peeche lakeer chhodta hai (phenkna)"""
    defaults = {"from": [0.2, 0.55], "to": [0.85, 0.5], "travel": 0.6, "size": 0.05, "color": "#7ad7ff",
                "trail": 1.0, "arc": 0.0, "gravity": 0.0, "light": 0.4}
    has_tail = True

    def setup(self):
        self.parts = Particles(self.seed + 81)
        self.ab = None

    def apply(self, frame, ctx, t):
        a = self.pos("from", ctx, t)
        b = self.pos("to", ctx, t)
        if a is None or b is None:
            if self.ab is None:
                return frame
            a, b = self.ab                     # tracker kho gaya: pichhli jagah se hi
        self.ab = (a, b)
        T = max(1e-3, float(self.p["travel"]))
        u = np.clip(t / T, 0, 1)
        x = a[0] + (b[0] - a[0]) * u
        y = a[1] + (b[1] - a[1]) * u - float(self.p["arc"]) * ctx.H * np.sin(np.pi * u)
        g = float(self.p["gravity"])
        if g > 0:
            # asli phenkna: y(t) = y0 + vy·t + ½·g·t²  — vy aisa ki theek `travel` sec mein `to` par pahunche
            gp = g * ctx.world.g_px
            tt = min(t, T)
            vy = (b[1] - a[1] - 0.5 * gp * T * T) / T
            y = a[1] + vy * tt + 0.5 * gp * tt * tt
        r = px(self.v("size", t), ctx)
        col = self.color("color", t)
        e = self.env(min(t, self.end - self.start - 1e-3))
        if u < 1 and self.emitting(t):
            self.parts.emit(int(40 * float(self.p["trail"])), ("circle", x, y, r * 0.6), speed=(5, r * 2),
                            direction=0, spread=180, life=(0.15, 0.45), size=(1.5, 3.5))
            pulse = 1 + 0.15 * np.sin(t * 50)
            body = soft_circle(ctx.H, ctx.W, x, y, r * pulse, 0.8)
            halo = soft_circle(ctx.H, ctx.W, x, y, r * 3.0, 1.0) ** 2
            if float(self.p["light"]) > 0:
                frame = illuminate(frame, x, y, col, float(self.p["light"]) * e, r * 3, 0.08)
            frame = add(frame, body[..., None] * (col * 0.4 + 0.9) * 1.5 * e + halo[..., None] * col * 0.6 * e)
        self.parts.step(1 / ctx.fps, drag=3.0)
        if self.parts.n:
            f = self.parts.frac()
            light = self.parts.splat(ctx.H, ctx.W, (1 - f) * 2.0 * e, np.tile(col, (self.parts.n, 1)), 0.5)
            frame = add(frame, light + blur(light, 4))
        return frame


@register("shockwave")
class Shockwave(Effect):
    """Takkar ki lehar: ek ring jo baahar phailti hai aur peeche ki tasveer ko mod deti hai"""
    defaults = {"pos": [0.5, 0.5], "size": 0.8, "speed": 1.0, "thickness": 0.04, "strength": 1.0, "rings": 1}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        pos = self.pos("pos", ctx, t)
        if e <= 0 or pos is None:
            return frame
        R = px(self.v("size", t), ctx)
        for k in range(int(self.p["rings"])):
            tt = t * float(self.v("speed", t)) - k * 0.12
            if tt <= 0 or tt > 1:
                continue
            # R ∝ t^(2/5) (Sedov–Taylor): shuru mein bahut tez, phir dheemi — asli dhamake ki lehar jaisi
            frame = _shockwave(frame, ctx, pos[0], pos[1], R * tt ** 0.4,
                               px(self.v("thickness", t), ctx), float(self.v("strength", t)) * (1 - tt) * e)
        return frame


@register("portal")
class Portal(Effect):
    """Ghoomta hua portal: chamakti kinaar, andar bhanwar (swirl) aur pichhli tasveer muddi hui"""
    defaults = {"pos": [0.5, 0.55], "size": 0.32, "color": "#ff8a1e", "color2": "#ffe08a", "spin": 1.0,
                "open": 0.6, "aspect": 0.75, "inside": None, "light": 0.35}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        pos = self.pos("pos", ctx, t)
        if e <= 0 or pos is None:
            return frame
        H, W = ctx.H, ctx.W
        o = float(self.p["open"])
        grow = 1 - (1 - np.clip(t / o, 0, 1)) ** 3 if o > 0 else 1.0
        dur = self.end - self.start
        if self.p["fade_out"]:
            grow *= np.clip((dur - t) / float(self.p["fade_out"]), 0, 1) ** 0.5
        R = px(self.v("size", t), ctx) * grow
        if R < 2:
            return frame
        asp = float(self.p["aspect"])
        cx, cy = pos
        x0, x1 = int(max(0, cx - R * 1.6)), int(min(W, cx + R * 1.6))
        y0, y1 = int(max(0, cy - R * 1.6 / asp)), int(min(H, cy + R * 1.6 / asp))
        if x1 <= x0 + 2 or y1 <= y0 + 2:
            return frame
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        dx, dy = (xx - cx), (yy - cy) * asp
        d = np.sqrt(dx * dx + dy * dy) / R
        ang = np.arctan2(dy, dx)
        spin = float(self.v("spin", t))
        # andar: pichhli tasveer ko bhanwar ki tarah ghumao + chhota karo
        inside = np.clip(1 - d, 0, 1)
        twist = ang + spin * t * 2.5 + inside * 4.0
        rr = d * R * (0.6 + 0.4 * d)
        mx = cx + np.cos(twist) * rr
        my = cy + np.sin(twist) * rr / asp
        swirl = remap(frame, mx, my)
        col, col2 = self.color("color", t), self.color("color2", t)
        n = fbm(y1 - y0, x1 - x0, max(4.0, R / 5), 3, t * 2, self.seed, (0, 0))
        if self.p.get("inside"):
            from ..io import load_image
            if not hasattr(self, "_inside"):
                self._inside = load_image(self.p["inside"], W, H)
            swirl = over(swirl, remap(self._inside, mx, my), np.clip(inside * 3, 0, 1))
        # andar ki bhanwar: ghoomti rangeen dhaariyaan (khaali background par bhi portal 'zinda' dikhe)
        arms = 0.5 + 0.5 * np.sin(twist * 3 + d * 9 - t * 4)
        energy = ramp(np.clip(arms * (0.4 + 0.8 * n) * (1 - d * 0.6), 0, 1),
                      [(0, "#05030a"), (0.5, self.p["color"]), (1, self.p["color2"])])
        swirl = swirl * (0.35 + 0.45 * d[..., None]) + energy * inside[..., None] ** 0.5 * 0.9
        mask = np.clip((1 - d) * 25, 0, 1) * e
        reg = over(frame[y0:y1, x0:x1], swirl, mask)
        # kinaar: chingaari jaisi ghoomti dhaariyaan
        streak = 0.5 + 0.5 * np.sin(ang * 14 - spin * t * 18 + n * 6)
        rim = np.exp(-((d - 1) / 0.06) ** 2) * (0.6 + 0.8 * streak)
        halo = np.exp(-((d - 1) / 0.25) ** 2) * 0.35
        light = rim[..., None] * (col2 * 0.6 + col * 0.6) * 2.0 + halo[..., None] * col
        frame[y0:y1, x0:x1] = add(reg, light * e)
        lg = float(self.v("light", t)) * e * grow
        if lg > 0:                               # portal ki roshni zameen/deewar/insaan par (inverse-square)
            frame = illuminate(frame, cx, cy, col * 0.6 + col2 * 0.4, lg, R * 0.9, 0.06)
        return frame


@register("aura")
class Aura(Effect):
    """Insaan ke charon taraf jalti urja (super saiyan jaisi): matte ke kinaare se uthti lapatein"""
    defaults = {"color": "#ffd23f", "size": 0.04, "intensity": 1.2, "flicker": 1.0, "rise": 1.0}
    needs_person = True

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        A = ctx.person_alpha()
        if A.max() < 0.2:
            return frame
        H, W = ctx.H, ctx.W
        s = px(self.v("size", t), ctx)
        h4, w4 = H // 2, W // 2
        a_small = resize(A, (w4, h4))
        # aura ko upar ki taraf khincho (aag ki tarah uthe)
        n = fbm(h4, w4, max(3.0, s), 4, t * 3, self.seed, (0, t * s * 8 * float(self.p["rise"])))
        spread = blur(a_small, s / 2)
        dy = (n - 0.5) * s * 1.2
        yy, xx = np.mgrid[0:h4, 0:w4].astype(np.float32)
        lifted = remap(spread, xx + (n - 0.5) * s * 0.6, yy + s * 0.4 + dy)
        # sirf BAAHAR chamke (andar ka chehra/kapde saaf rahein) + kinaare par patli rim
        outside = np.clip(lifted * 1.8 - a_small * 1.8, 0, 1)
        rim = np.clip(a_small - blur(a_small, max(1.0, s / 6)) * 1.0, 0, 1) * 1.5
        edge = (outside + rim) * (0.6 + 0.8 * n * float(self.p["flicker"]))
        glow = resize(edge, (W, H)) * (1 - A * 0.85)
        col = self.color("color", t)
        frame = add(frame, glow[..., None] * (col * 1.2 + 0.25) * float(self.v("intensity", t)) * e)
        return add(frame, blur(glow, s) [..., None] * col * 0.6 * e)


@register("glow")
class Glow(Effect):
    """Bloom: tasveer ki chamakti cheezon ke charon taraf naram roshni (cinematic look)"""
    defaults = {"threshold": 0.75, "amount": 0.6, "radius": 0.03, "tint": "#ffffff"}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        L = luminance(frame)
        bright = frame * np.clip((L - float(self.v("threshold", t))) * 4, 0, 1)[..., None]
        r = px(self.v("radius", t), ctx)
        b = blur(bright, r) * 0.6 + blur(bright, r * 3) * 0.4
        return add(frame, b * self.color("tint", t) * float(self.v("amount", t)) * e)


@register("charge_up")
class ChargeUp(Effect):
    """Urja jama karna: chaaron taraf se kan ek bindu (haath) ki taraf kheenche jaate hain + badhta gola"""
    defaults = {"pos": [0.3, 0.5], "color": "#7ad7ff", "radius": 0.35, "rate": 220, "size": 0.05}
    has_tail = False

    def setup(self):
        self.parts = Particles(self.seed + 91)

    def apply(self, frame, ctx, t):
        pos = self.pos("pos", ctx, t)
        e = self.env(t)
        if pos is None or e <= 0:
            return frame
        cx, cy = pos
        R = px(self.v("radius", t), ctx)
        dt = 1 / ctx.fps
        self.parts.emit(self.parts.rng.poisson(float(self.v("rate", t)) * dt), ("ring", cx, cy, R),
                        speed=(0, 1), life=(0.5, 0.9), size=(1.0, 2.5))
        if self.parts.n:                          # kendr ki taraf kheencho (tez hote hue)
            d = np.array([cx, cy]) - self.parts.pos
            dist = np.linalg.norm(d, axis=1, keepdims=True) + 1e-3
            self.parts.vel = d / dist * (R * 1.8 * (0.4 + self.parts.frac()[:, None] * 2.5))
            self.parts.vel += np.stack([-d[:, 1], d[:, 0]], 1) / dist * R * 0.6       # thoda ghoomte hue
        self.parts.step(dt)
        col = self.color("color", t)
        if self.parts.n:
            f = self.parts.frac()
            saved = self.parts.pos.copy()
            light = 0
            for k in range(3):
                self.parts.pos = saved - self.parts.vel * dt * k * 0.4
                light = light + self.parts.splat(ctx.H, ctx.W, (0.3 + f) * 1.2 * e, np.tile(col, (self.parts.n, 1)), 0.5, sharp=2)
            self.parts.pos = saved
            frame = add(frame, light + blur(light, 4))
        dur = max(1e-3, self.end - self.start)
        r = px(self.v("size", t), ctx) * (0.3 + 0.7 * np.clip(t / dur, 0, 1)) * (1 + 0.1 * np.sin(t * 45))
        frame = illuminate(frame, cx, cy, col, 0.5 * e * np.clip(t / dur, 0, 1), r * 3, 0.05)   # haath/chehra roshan
        frame = add(frame, soft_circle(ctx.H, ctx.W, cx, cy, r, 0.9)[..., None] * (col * 0.5 + 0.9) * 1.5 * e)
        return add(frame, soft_circle(ctx.H, ctx.W, cx, cy, r * 4, 1.0)[..., None] ** 2 * col * 0.6 * e)


@register("laser_eyes")
class LaserEyes(Effect):
    """Aankhon se laser (comedy/meme): chehra track karke dono aankhon se laal beam"""
    defaults = {"color": "#ff2a2a", "direction": [1.0, 0.15], "length": 1.5, "width": 0.012,
                "left_eye": "face.left_eye", "right_eye": "face.right_eye"}
    needs_face = True

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        dvec = np.array(self.v("direction", t), np.float32)
        dvec /= np.linalg.norm(dvec) + 1e-6
        L = float(self.v("length", t)) * ctx.W
        col = self.color("color", t)
        wdt = px(self.v("width", t), ctx) * (1 + 0.15 * np.sin(t * 60))
        for key in ("left_eye", "right_eye"):
            p = self.pos(key, ctx, t)
            if p is None:
                continue
            q = (p[0] + dvec[0] * L, p[1] + dvec[1] * L)
            core, gl = draw_polyline_glow(ctx.H, ctx.W, np.array([p, q]), wdt, wdt * 3)
            frame = _light(frame, core, gl, col, 1.6 * e, 0.6)
            frame = add(frame, soft_circle(ctx.H, ctx.W, p[0], p[1], wdt * 5, 1.0)[..., None] * (col + 0.6) * e)
        return frame


@register("muzzle_flash")
class MuzzleFlash(Effect):
    """Bandook ki goli ki chamak: 2 frame ki tez roshni + chingaari (har 'shots' par)"""
    defaults = {"pos": [0.7, 0.5], "direction": 0, "size": 0.07, "shots": [0.0], "color": "#ffd27a"}

    def apply(self, frame, ctx, t):
        pos = self.pos("pos", ctx, t)
        if pos is None:
            return frame
        hit = [s for s in self.p["shots"] if 0 <= t - float(s) < 2.2 / ctx.fps]
        if not hit:
            return frame
        k = t - float(hit[0])
        a = 1.0 - k * ctx.fps / 2.2
        R = px(self.v("size", t), ctx)
        rng = np.random.default_rng(self.seed + int(float(hit[0]) * 100))
        ang = np.deg2rad(float(self.v("direction", t)))
        H, W = ctx.H, ctx.W
        light = np.zeros((H, W), np.float32)
        for j in range(5):                        # taare jaisi nukeeli lapatein
            th = ang + rng.uniform(-0.6, 0.6) * (0.2 if j == 0 else 1.0)
            Lj = R * (1.6 if j == 0 else rng.uniform(0.4, 0.9))
            q = (pos[0] + np.cos(th) * Lj, pos[1] + np.sin(th) * Lj)
            c, g = draw_polyline_glow(H, W, np.array([pos, q]), R * 0.12, R * 0.25)
            light = np.maximum(light, c) + g * 0.3
        light += soft_circle(H, W, pos[0], pos[1], R * 0.6, 1.0) * 1.5
        col = self.color("color", t)
        frame = add(frame, light[..., None] * (col + 0.3) * 1.6 * a * self.env(t))
        return frame + col * 0.12 * a * soft_circle(H, W, pos[0], pos[1], R * 6, 1.0)[..., None]


@register("lens_flare")
class LensFlare(Effect):
    """Lens flare: roshni ke srot se camera ke beech tak gole aur lambi lakeer (cinematic)"""
    defaults = {"pos": [0.8, 0.2], "color": "#ffd9a0", "intensity": 0.8, "streak": 1.0}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        p = self.pos("pos", ctx, t)
        if e <= 0 or p is None:
            return frame
        H, W = ctx.H, ctx.W
        col = self.color("color", t)
        I = float(self.v("intensity", t)) * e
        cx, cy = W / 2, H / 2
        frame = add(frame, soft_circle(H, W, p[0], p[1], H * 0.12, 1.0)[..., None] ** 2 * col * 1.5 * I)
        for k, (pos_f, r, c) in enumerate([(0.4, 0.05, "#7ac0ff"), (0.7, 0.03, "#ff9ad5"), (1.25, 0.08, "#a0ffb0"),
                                           (1.6, 0.04, "#ffd27a"), (1.9, 0.12, "#7a8cff")]):
            x = p[0] + (cx - p[0]) * pos_f * 2 / 1.9
            y = p[1] + (cy - p[1]) * pos_f * 2 / 1.9
            ring = soft_circle(H, W, x, y, H * r, 0.5)
            frame = add(frame, ring[..., None] * hex_rgb(c) * 0.12 * I)
        s = float(self.v("streak", t))
        if s > 0:
            yy = np.arange(H, dtype=np.float32)[:, None]
            xx = np.arange(W, dtype=np.float32)[None, :]
            streak = np.exp(-((yy - p[1]) / (H * 0.006)) ** 2) * np.exp(-np.abs(xx - p[0]) / (W * 0.35))
            frame = add(frame, streak[..., None] * col * 0.8 * s * I)
        return frame


@register("light_leak")
class LightLeak(Effect):
    """Film jaisi rangeen roshni ka rissaav jo kinaare se dheere bahta hai (music video, yaadein)"""
    defaults = {"color": "#ff7a3a", "color2": "#ffd06a", "amount": 0.45, "speed": 1.0}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        n = fbm(H // 8, W // 8, 14, 2, t * 0.3 * float(self.v("speed", t)), self.seed, (t * 6, 0))
        xx, yy = grid(H // 8, W // 8)
        side = np.clip(1.2 - xx * 1.6 + 0.3 * np.sin(t * 0.7), 0, 1)
        m = resize(np.clip((n - 0.35) * 2, 0, 1) * side, (W, H))
        c = ramp(resize(n, (W, H)), [(0, self.p["color"]), (1, self.p["color2"])])
        from ..img import screen
        return screen(frame, c * m[..., None], float(self.v("amount", t)) * e)


@register("heat_haze")
class HeatHaze(Effect):
    """Garmi ki lehar: hawa kaanpti hai (aag/registaan/engine ke upar)"""
    defaults = {"area": [0.0, 0.4, 1.0, 1.0], "strength": 0.006, "scale": 0.02, "speed": 1.0}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        a = self.v("area", t)
        x0, y0, x1, y1 = int(a[0] * W), int(a[1] * H), int(a[2] * W), int(a[3] * H)
        if x1 <= x0 + 2 or y1 <= y0 + 2:
            return frame
        h, w = y1 - y0, x1 - x0
        sc = max(3.0, px(self.v("scale", t), ctx))
        sp = float(self.v("speed", t))
        nx = fbm(h, w, sc, 2, t * 2 * sp, self.seed, (0, t * sc * 6 * sp)) - 0.5
        ny = fbm(h, w, sc, 2, t * 2 * sp, self.seed + 5, (0, t * sc * 6 * sp)) - 0.5
        s = px(self.v("strength", t), ctx) * 2 * e
        fade = np.clip(np.linspace(0, 1, h, dtype=np.float32) * 3, 0, 1)[:, None]
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        frame[y0:y1, x0:x1] = remap(frame, xx + nx * s * fade, yy + ny * s * fade)
        return frame


@register("magic_circle")
class MagicCircle(Effect):
    """Ghoomta jaadui chakra (tantra/jaadugar): do ghoomti rings, nishaan, chamakti rekhaayein"""
    defaults = {"pos": [0.5, 0.85], "size": 0.3, "color": "#ff9a3a", "tilt": 0.35, "spin": 1.0, "open": 0.5,
                "light": 0.3}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        p = self.pos("pos", ctx, t)
        if e <= 0 or p is None:
            return frame
        H, W = ctx.H, ctx.W
        o = float(self.p["open"])
        R = px(self.v("size", t), ctx) * (1 - (1 - np.clip(t / o, 0, 1)) ** 3 if o > 0 else 1)
        if R < 3:
            return frame
        tilt = float(self.p["tilt"])
        sp = float(self.v("spin", t))
        core = np.zeros((H, W), np.float32)
        lw = max(1.0, R * 0.012)

        def ellipse(r, n=160, rot=0.0, wave=0.0, k=0):
            a = np.linspace(0, 2 * np.pi, n) + rot
            rr = r * (1 + wave * np.sin(a * k))
            return np.stack([p[0] + np.cos(a) * rr, p[1] + np.sin(a) * rr * tilt], 1)

        polys = [ellipse(R), ellipse(R * 0.92), ellipse(R * 0.62, rot=-t * sp), ellipse(R * 0.55)]
        # andar taara (hexagram)
        for off in (0, np.pi / 3):
            a = np.linspace(0, 2 * np.pi, 4) + off + t * sp * 0.6
            polys.append(np.stack([p[0] + np.cos(a) * R * 0.6, p[1] + np.sin(a) * R * 0.6 * tilt], 1))
        # bahar ke nishaan (chhote ghoomte dandas)
        for k in range(24):
            a = k / 24 * 2 * np.pi + t * sp * 0.8
            r0, r1 = R * 0.94, R * (0.99 if k % 3 else 1.04)
            polys.append(np.array([[p[0] + np.cos(a) * r0, p[1] + np.sin(a) * r0 * tilt],
                                   [p[0] + np.cos(a + 0.08) * r1, p[1] + np.sin(a + 0.08) * r1 * tilt]]))
        for poly in polys:
            c, _ = draw_polyline_glow(H, W, poly, lw, 0)
            core = np.maximum(core, c)
        col = self.color("color", t)
        pulse = 0.85 + 0.15 * np.sin(t * 6)
        gl = blur(core, R * 0.03) * 2.5 + blur(core, R * 0.12) * 1.5
        lg = float(self.v("light", t)) * e * pulse * min(1.0, R / max(1.0, px(self.v("size", t), ctx)))
        if lg > 0:                               # chakra neeche se upar roshni deta hai (khade insaan ke pair/kapde)
            frame = illuminate(frame, p[0], p[1] - R * tilt * 0.5, col, lg, R * 0.7, 0.05)
        return _light(frame, core, gl, col, 1.4 * e * pulse, 0.5)
