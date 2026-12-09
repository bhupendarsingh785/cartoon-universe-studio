"""
elements.py — kudrati cheezein: aag, dhuan, chingaari, raakh, dhamaka, baarish, barf, kohra,
dhool, confetti, chamgadad, jaadui dhool.

Positions normalized [x, y] (0..1). Size/radius frame ki UNCHAAI ke hisaab se (0.3 = 30% unchaai).
"""
import numpy as np

from ..img import blur, ramp, add, over, soft_circle, resize, illuminate
from ..noise import fbm
from ..particles import Particles
from .base import Effect, register, px

FIRE_RAMP = [(0.0, "#000000"), (0.18, "#3a0500"), (0.38, "#b01e00"), (0.55, "#ff5a00"),
             (0.72, "#ffa31a"), (0.88, "#ffe27a"), (1.0, "#fffbe8")]
BLUE_FIRE = [(0.0, "#000000"), (0.25, "#001040"), (0.5, "#0050ff"), (0.75, "#40c0ff"), (1.0, "#f0ffff")]
GREEN_FIRE = [(0.0, "#000000"), (0.3, "#003a10"), (0.55, "#10c030"), (0.8, "#9aff6a"), (1.0, "#f4fff0")]
PALETTES = {"fire": FIRE_RAMP, "blue": BLUE_FIRE, "green": GREEN_FIRE}


def _region(ctx, cx, base_y, w, h, pad=1.3):
    """Effect ka dabba (pixels) — sirf utne hisse par kaam, poore frame par nahi (tez)."""
    x0 = int(max(0, cx - w * pad / 2))
    x1 = int(min(ctx.W, cx + w * pad / 2))
    y0 = int(max(0, base_y - h * pad))
    y1 = int(min(ctx.H, base_y + h * 0.15))
    return x0, x1, y0, y1


@register("fire")
class Fire(Effect):
    """Lapat-ti aag (noise se lapatein + udti chingaariyaan + aas-paas roshni). palette: fire/blue/green"""
    defaults = {"pos": [0.5, 0.9], "width": 0.25, "height": 0.45, "intensity": 0.85, "speed": 1.0,
                "palette": "fire", "embers": 1.0, "light": 0.35, "turbulence": 1.0}
    choices = {"palette": list(PALETTES)}
    has_tail = True

    def setup(self):
        self.parts = Particles(self.seed + 11)
        self.last = None

    def apply(self, frame, ctx, t):
        e = self.env(t) if self.emitting(t) else self.env(self.end - self.start - 1e-3) * max(
            0, 1 - (t - (self.end - self.start)) / 0.6)
        pos = self.pos("pos", ctx, t)
        if pos is None:                       # tracker kho gaya: lapat ruk jaaye, par udti chingaariyaan chalti rahein
            if self.last is None:
                return frame
            pos, e = self.last, 0.0
        self.last = pos
        cx, by = pos
        w, h = px(self.v("width", t), ctx), px(self.v("height", t), ctx)
        # hawa mein lapat jhukti hai: tan(kon) ≈ 0.7·U / sqrt(g·h)  (Froude number — garam hawa ki uthan vs hawa)
        h_m = max(0.02, ctx.world.m(h))
        lean = float(np.clip(0.7 * ctx.world.wind[0] / np.sqrt(ctx.world.gravity * h_m), -1.4, 1.4))
        x0, x1, y0, y1 = _region(ctx, cx + lean * h * 0.5, by, w + abs(lean) * h, h)
        if e > 0.01 and x1 > x0 + 4 and y1 > y0 + 4:
            rh, rw = y1 - y0, x1 - x0
            yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
            u = (xx - cx) / (w / 2)                       # -1..1 chaudaai
            vv = np.clip((by - yy) / h, -0.2, 1.4)        # 0 neeche .. 1 upar
            sp = float(self.v("speed", t))
            scale = max(6.0, w / 3.2)
            n1 = fbm(rh, rw, scale, 4, t * 1.8 * sp, self.seed, (0, t * h * 1.4 * sp))
            n2 = fbm(rh, rw, scale * 0.45, 3, t * 3.0 * sp, self.seed + 7, (0, t * h * 2.4 * sp))
            n = 0.6 * n1 + 0.4 * n2
            # lapat ka aakaar: neeche chauda, upar patla, beech mein zyada
            sway = 0.18 * (fbm(1, rw, scale * 2, 2, t * sp, self.seed + 3)[0] - 0.5)
            sway = sway + lean * h / max(w / 2, 1) * 0.5
            width_at = (1.0 - 0.75 * np.clip(vv, 0, 1)) + 1e-3
            bend = np.clip(vv, 0, 1.4) ** 1.3                # plume upar jaakar zyada mudta hai
            shape = np.clip(1 - ((u - sway * bend * 2) / width_at) ** 2, 0, 1) * np.clip(1 - vv, 0, 1) ** 0.5
            shape *= np.clip(vv * 6 + 1, 0, 1)
            # noise lapat ko 'kaat-ta' hai: upar jitna, utna zyada -> alag-alag jeebhein (tongues)
            # sirf ghatata hai (shape ke bahar kabhi aag nahi -> alag tairte tukde nahi)
            tongues = np.maximum(0, n - 0.40) * (2.2 + 3.0 * np.clip(vv, 0, 1)) * float(self.v("turbulence", t))
            heat = np.clip(shape * (1.2 + 0.6 * (0.5 - n)) - tongues, 0, 1) ** 1.35
            col = ramp(heat, PALETTES.get(self.p["palette"], FIRE_RAMP))
            light = col * (heat[..., None] ** 1.1) * float(self.v("intensity", t)) * e
            glow = blur(light, max(2.0, w * 0.12)) * 0.45
            frame[y0:y1, x0:x1] = add(frame[y0:y1, x0:x1], light + glow)
            # aas-paas ki cheezon par aag ki roshni: inverse-square, sataha ke rang ke hisaab (kaala kaala rahe)
            ls = float(self.v("light", t)) * e
            if ls > 0:
                tint = ramp(np.array([0.75]), PALETTES.get(self.p["palette"], FIRE_RAMP))[0]
                flick = 0.85 + 0.15 * np.sin(t * 23.0 + np.sin(t * 7.3) * 2)
                frame = illuminate(frame, cx, by - h * 0.35, tint, ls * 1.6 * flick, h * 0.6, 0.15)
        # chingaariyaan
        dt = 1.0 / ctx.fps
        if self.emitting(t) and e > 0.01 and self.v("embers", t) > 0:
            sx = lean * h * 0.25                 # jhuki lapat ke andar se nikle, usi disha mein uthe
            self.parts.emit(self.parts.rng.poisson(60 * dt * float(self.v("embers", t)) * 8),
                            ("line", cx + sx - w * 0.3, by - h * 0.25, cx + sx + w * 0.3, by - h * 0.25),
                            speed=(h * 0.5, h * 1.3), direction=-90 + float(np.degrees(np.arctan(lean))),
                            spread=18, life=(0.6, 1.8), size=(1.0, 2.2), kind=(0.7, 1.0))
        wx, wy = ctx.world.wind_px
        self.parts.step(dt, gravity=-h * 0.15, drag=0.6, wind=(wx * 0.6, wy * 0.6), turbulence=h * 0.03,
                        turb_scale=w, field_size=(ctx.H, ctx.W), seed=self.seed)
        if self.parts.n:
            f = self.parts.frac()
            flick = 0.6 + 0.4 * np.sin(self.parts.age * 30 + self.parts.spin * 3)
            wv = (1 - f) ** 1.5 * self.parts.kind * flick * 2.5
            cols = ramp(np.clip(1 - f * 0.8, 0, 1), PALETTES.get(self.p["palette"], FIRE_RAMP))
            frame = add(frame, self.parts.splat(ctx.H, ctx.W, wv, cols, 0.5, sharp=1.5))
        return frame


@register("smoke")
class Smoke(Effect):
    """Uthta hua dhuan (noise ka parda + hawa). color: dhuen ka rang, density: kitna ghana"""
    defaults = {"pos": [0.5, 0.85], "width": 0.35, "height": 0.7, "density": 0.85, "color": "#555555",
                "speed": 1.0, "wind": 0.0, "scale": 1.0}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        pos = self.pos("pos", ctx, t)
        if e <= 0.01 or pos is None:
            return frame
        cx, by = pos
        w, h = px(self.v("width", t), ctx), px(self.v("height", t), ctx)
        wind = float(self.v("wind", t)) + ctx.world.wind[0] * 0.25     # world ki hawa (m/s) bhi dhuan jhukaati hai
        wind = float(np.clip(wind, -3, 3))
        x0, x1, y0, y1 = _region(ctx, cx + wind * w * 0.5, by, w * (3.2 + abs(wind) * 2), h)
        if x1 <= x0 + 4 or y1 <= y0 + 4:
            return frame
        rh, rw = y1 - y0, x1 - x0
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        vv = np.clip((by - yy) / h, 0, 1.2)
        u = (xx - cx - wind * vv * vv * w) / (w * (0.5 + 0.9 * vv))   # upar jaakar phailta hai
        sp = float(self.v("speed", t))
        sc = max(8.0, w / 3.0) * float(self.v("scale", t))
        n = fbm(rh, rw, sc, 5, t * 0.5 * sp, self.seed, (-wind * t * w * 0.3, t * h * 0.35 * sp))
        shape = np.exp(-2.2 * u * u) * np.clip(1 - vv, 0, 1) * np.clip(vv * 8, 0, 1)   # naram kinaare
        dens = np.clip((n - 0.28) * 2.6, 0, 1) * shape ** 0.6
        alpha = np.clip(dens * float(self.v("density", t)) * 1.8, 0, 0.95) * e
        # dabbe ke kinaaron par dheere khatam (chaukor kinaare kabhi na dikhein)
        ex = np.minimum(np.arange(rw), np.arange(rw)[::-1]).astype(np.float32) / max(4.0, rw * 0.12)
        ey = np.minimum(np.arange(rh), np.arange(rh)[::-1]).astype(np.float32) / max(4.0, rh * 0.12)
        alpha = blur(alpha, 1.5) * np.clip(ey, 0, 1)[:, None] * np.clip(ex, 0, 1)[None, :]
        col = self.color("color", t)
        # dhuen ke upar halki roshni (upar se aati hui) = gehraai
        shade = (0.75 + 0.5 * n)[..., None] * col
        frame[y0:y1, x0:x1] = over(frame[y0:y1, x0:x1], shade, alpha)
        return frame


@register("sparks")
class Sparks(Effect):
    """Chingaariyon ki bauchhaar (welding/takkar/jaadu). mode: burst/stream. gravity 1 = asli g; zameen par uchhalti"""
    defaults = {"pos": [0.5, 0.5], "mode": "burst", "count": 400, "speed": 0.9, "direction": -90,
                "spread": 180, "gravity": 1.0, "color": "#ffb347", "size": 1.0, "life": 0.9,
                "terminal": 9.0, "bounce": 0.35}
    choices = {"mode": ["burst", "stream"]}
    has_tail = True

    def setup(self):
        self.parts = Particles(self.seed + 21)
        self.fired = False

    def apply(self, frame, ctx, t):
        dt = 1.0 / ctx.fps
        pos = self.pos("pos", ctx, t)
        H = ctx.H
        if pos is not None and self.emitting(t):
            n = 0
            if self.p["mode"] == "burst" and not self.fired:
                n, self.fired = int(self.v("count", t)), True
            elif self.p["mode"] == "stream":
                n = self.parts.rng.poisson(float(self.v("count", t)) * dt)
            sp = float(self.v("speed", t)) * H
            self.parts.emit(n, ("point", pos[0], pos[1]), speed=(sp * 0.3, sp), direction=float(self.v("direction", t)),
                            spread=float(self.v("spread", t)), life=(0.3 * float(self.p["life"]), float(self.p["life"])),
                            size=(0.8 * float(self.p["size"]), 2.0 * float(self.p["size"])), kind=(0.6, 1.0))
        # asli physics: g (world), hawa ka quadratic rukaav (chhote pighle kan ~9 m/s terminal), zameen par uchhaal
        w = ctx.world
        self.parts.step(dt, gravity=float(self.v("gravity", t)) * w.g_px, drag_quad=w.drag_k(float(self.p["terminal"])),
                        air=w.wind_px, ground=w.ground_px(), bounce=float(self.p["bounce"]), friction=0.4)
        if not self.parts.n:
            return frame
        f = self.parts.frac()
        base = self.color("color", t)
        hot = np.clip(1 - f * 1.4, 0, 1)[:, None]
        cols = base * (1 - hot) + np.array([1, 0.97, 0.85]) * hot
        wv = (1 - f) ** 1.2 * 3.0 * self.env(min(t, self.end - self.start - 1e-3))
        # 'lakeer' (motion blur): shutter khula rehne tak kan jitna chala (180° = aadha frame), 3 jagah chhaapo
        light = 0
        saved = self.parts.pos.copy()
        ex = w.exposure()
        for k in range(3):
            self.parts.pos = saved - self.parts.vel * ex * (k / 2.0)
            light = light + self.parts.splat(ctx.H, ctx.W, wv / 3, cols, 0.5, sharp=2)
        self.parts.pos = saved
        return add(frame, light + blur(light, 6) * 0.6)


@register("embers")
class Embers(Effect):
    """Hawa mein tairti chamakti raakh (aag ke aas-paas, horror maahol)"""
    defaults = {"area": [0.0, 0.3, 1.0, 1.0], "rate": 25, "color": "#ff8a2a", "size": 1.0, "rise": 0.12}
    has_tail = True

    def setup(self):
        self.parts = Particles(self.seed + 31)

    def apply(self, frame, ctx, t):
        dt = 1.0 / ctx.fps
        a = self.v("area", t)
        if self.emitting(t):
            self.parts.emit(self.parts.rng.poisson(float(self.v("rate", t)) * dt),
                            ("rect", a[0] * ctx.W, a[1] * ctx.H, a[2] * ctx.W, a[3] * ctx.H),
                            speed=(5, 25), direction=-90, spread=60, life=(2, 5),
                            size=(1.0 * self.p["size"], 2.4 * self.p["size"]))
        wx, wy = ctx.world.wind_px          # halki raakh hawa ke saath bahti hai (linear drag: a = c·(hawa − v))
        self.parts.step(dt, gravity=-float(self.v("rise", t)) * ctx.H * 0.3, drag=0.3, wind=(wx * 0.3, wy * 0.3),
                        turbulence=ctx.H * 0.02, turb_scale=ctx.H * 0.2, field_size=(ctx.H, ctx.W), seed=self.seed)
        if not self.parts.n:
            return frame
        f = self.parts.frac()
        tw = 0.5 + 0.5 * np.sin(self.parts.age * 9 + self.parts.spin * 4)
        wv = np.sin(np.pi * f) * tw * 2.2 * self.env(min(t, self.end - self.start - 1e-3))
        cols = np.tile(self.color("color", t), (self.parts.n, 1))
        light = self.parts.splat(ctx.H, ctx.W, wv, cols, 0.5, sharp=1.5)
        return add(frame, light + blur(light, 5) * 0.7)


@register("explosion")
class Explosion(Effect):
    """Dhamaka: safed chamak + aag ka gola + takkar ki lehar + chingaariyaan + dhuan (sab ek saath)"""
    defaults = {"pos": [0.5, 0.6], "size": 0.35, "debris": 500, "smoke": 1.0, "flash": 1.0,
                "shockwave": 1.0, "palette": "fire", "light": 1.0}
    choices = {"palette": list(PALETTES)}
    has_tail = True

    def setup(self):
        self.sparks = Particles(self.seed + 41)
        self.smoke = Particles(self.seed + 42)
        self.fired = False
        self.at = None

    def apply(self, frame, ctx, t):
        if self.at is None:                     # dhamaka jahan hua wahin rahega (tracker baad mein hile to bhi)
            pos = self.pos("pos", ctx, t)
            if pos is None:
                return frame
            self.at = pos
        cx, cy = self.at
        R = px(self.v("size", t), ctx)
        dt = 1.0 / ctx.fps
        if not self.fired:
            self.fired = True
            self.sparks.emit(int(self.p["debris"]), ("circle", cx, cy, R * 0.15), speed=(R * 1.2, R * 4.5),
                             direction=-90, spread=180, life=(0.4, 1.4), size=(0.8, 2.2))
            self.smoke.emit(int(60 * self.p["smoke"]), ("circle", cx, cy, R * 0.4), speed=(R * 0.2, R * 0.9),
                            direction=-90, spread=180, life=(1.5, 3.5), size=(R * 0.25, R * 0.55))
        # 1) aag ka gola: tez badhta, phir thanda
        grow = 1 - np.exp(-t * 7)
        cool = np.clip(1 - t / 0.9, 0, 1)
        r = R * (0.25 + 0.85 * grow)
        if cool > 0:
            x0, x1 = int(max(0, cx - r * 1.4)), int(min(ctx.W, cx + r * 1.4))
            y0, y1 = int(max(0, cy - r * 1.4)), int(min(ctx.H, cy + r * 1.4))
            if x1 > x0 + 2 and y1 > y0 + 2:
                yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
                d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / max(r, 1)
                n = fbm(y1 - y0, x1 - x0, max(4.0, r / 3), 4, t * 4, self.seed, (0, t * r * 0.8))
                n2 = fbm(y1 - y0, x1 - x0, max(3.0, r / 8), 3, t * 6, self.seed + 3, (0, t * r))
                body = np.clip((1 - d ** 1.5) * 1.5 - (n - 0.45) * 1.8 - (n2 - 0.5) * 0.8, 0, 1)
                heat = body * (0.35 + 0.65 * cool)          # thanda hote hue laal -> kaala
                col = ramp(heat, PALETTES.get(self.p["palette"], FIRE_RAMP))
                light = col * (heat[..., None] ** 1.2) * 1.6 * cool ** 0.5
                # thande hisse = kaala dhuan (andhera), garam = roshni
                soot = np.clip(body * (1 - cool) * 0.9, 0, 0.85)
                frame[y0:y1, x0:x1] = over(frame[y0:y1, x0:x1], np.full(3, 0.06, np.float32), soot)
                frame[y0:y1, x0:x1] = add(frame[y0:y1, x0:x1], light + blur(light, max(2, r * 0.15)))
        # 2) chamak: pehle kuch frame tez roshni — paas ki cheezein zyada (inverse-square) + hawa mein bikhri
        fl = float(self.p["flash"]) * np.exp(-t * 14)
        if fl > 0.01:
            frame = frame + np.array([1.0, 0.85, 0.6]) * fl * 0.25
            frame = illuminate(frame, cx, cy, np.array([1.0, 0.8, 0.55]), fl * 3.0, R * 1.2, 0.2)
        # aag ke gole ki roshni aas-paas (thanda hote hue kam)
        lg = float(self.p["light"]) * np.clip(1 - t / 0.9, 0, 1) ** 1.5
        if lg > 0.01:
            frame = illuminate(frame, cx, cy, np.array([1.0, 0.55, 0.2]), lg * 1.2, R * 0.9, 0.1)
        # 3) takkar ki lehar (shockwave): Sedov–Taylor jaisi R ∝ t^(2/5) — shuru mein bahut tez, phir dheemi
        sw = float(self.p["shockwave"])
        if sw > 0 and 0 < t < 0.7:
            from ..physics import blast_radius
            rs = R * 0.3 + float(blast_radius(t, R * 2.6, 0.7))
            frame = _shockwave(frame, ctx, cx, cy, rs, R * 0.12, sw * (1 - t / 0.7))
        # 4) dhuan (baad mein)
        self.smoke.step(dt, gravity=-R * 0.25, drag=1.1, turbulence=R * 0.05, turb_scale=R,
                        field_size=(ctx.H, ctx.W), seed=self.seed)
        if self.smoke.n and self.p["smoke"] > 0:
            f = self.smoke.frac()
            dens = np.clip((t - 0.25) * 2.5, 0, 1) * np.sin(np.pi * np.clip(f, 0, 1)) ** 0.6 * 0.45
            d = np.clip(self.smoke.splat(ctx.H, ctx.W, dens, None, 0.25, size_mult=1.0), 0, 1.5)
            nz = resize(fbm(ctx.H // 4, ctx.W // 4, max(4.0, R / 8), 4, t * 0.7, self.seed + 9,
                            (0, t * R * 0.3)), (ctx.W, ctx.H))
            a = np.clip(d * (nz - 0.22) * 2.6, 0, 0.8) * float(self.p["smoke"])   # noise se 'gubaar'
            shade = (0.1 + 0.22 * nz)[..., None] * np.array([1.0, 0.97, 0.94], np.float32)
            frame = over(frame, shade, a)
        # 5) chingaariyaan: asli g + hawa ka rukaav, zameen ho to uchhal kar rukti
        w = ctx.world
        self.sparks.step(dt, gravity=w.g_px, drag_quad=w.drag_k(12.0), drag=0.6, air=w.wind_px,
                         ground=w.ground_px(), bounce=0.3, friction=0.5)
        if self.sparks.n:
            f = self.sparks.frac()
            cols = ramp(1 - f * 0.7, FIRE_RAMP)
            light = self.sparks.splat(ctx.H, ctx.W, (1 - f) * 3.0, cols, 0.5, sharp=2)
            frame = add(frame, light + blur(light, 5) * 0.8)
        return frame


def _shockwave(frame, ctx, cx, cy, radius, thick, strength):
    """Ring ke paas pixels ko baahar dhakelo (refraction) + halki chamakti ring."""
    from ..img import remap
    H, W = ctx.H, ctx.W
    x0, x1 = int(max(0, cx - radius - thick * 3)), int(min(W, cx + radius + thick * 3))
    y0, y1 = int(max(0, cy - radius - thick * 3)), int(min(H, cy + radius + thick * 3))
    if x1 <= x0 + 2 or y1 <= y0 + 2:
        return frame
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    dx, dy = xx - cx, yy - cy
    d = np.sqrt(dx * dx + dy * dy) + 1e-3
    band = np.exp(-((d - radius) / max(thick, 1)) ** 2)
    push = band * thick * 1.2 * strength
    mx = xx - dx / d * push
    my = yy - dy / d * push
    frame[y0:y1, x0:x1] = remap(frame, mx, my) + (band * 0.35 * strength)[..., None]
    return frame


@register("rain")
class Rain(Effect):
    """Baarish (physics): boond ~9 m/s terminal, hawa se tirchhi (kon = atan(hawa/raftaar)), lakeer = raftaar × shutter"""
    defaults = {"amount": 1.0, "angle": "auto", "speed": 1.0, "darken": 0.25, "color": "#cfd8e8", "mist": 0.15,
                "wind": 2.0, "drop_speed": 9.0}

    def setup(self):
        a = self.p["angle"]
        vals = [k[1] for k in a] if isinstance(a, list) else [a]
        if any(not (q == "auto" or (isinstance(q, (int, float)) and not isinstance(q, bool))) for q in vals):
            raise ValueError(f"angle: 'auto' (hawa se) ya degree number, mila {a!r}")

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        w = ctx.world
        frame = frame * (1 - float(self.v("darken", t)) * e)
        rng = np.random.default_rng(self.seed)
        n = int(1400 * float(self.v("amount", t)) * (W * H) / (1280 * 720))
        vt = float(self.v("drop_speed", t)) * float(self.v("speed", t))          # m/s (badi boond ~9)
        wind = float(self.v("wind", t)) + w.wind[0]
        a = self.v("angle", t)
        ang = np.arctan2(wind, vt) if a == "auto" else np.deg2rad(float(a))       # hawa / girne ki raftaar
        sp = max(w.px(vt), H * 0.3)                                                # neeche ki raftaar (px/s)
        x0 = rng.uniform(-0.3 * W, 1.3 * W, n)
        y0 = rng.uniform(0, H, n)
        depth = rng.uniform(0.4, 1.0, n)                                           # door ki boond chhoti/dheemi
        D = t * sp * depth                                                         # kitna gira
        y = (y0 + D) % (H * 1.1) - H * 0.05
        x = (x0 + np.tan(ang) * D) % (W * 1.6) - 0.3 * W
        L = sp * depth * w.exposure() / np.cos(ang)                                # shutter khula = lakeer ki lambaai
        L = np.maximum(L, 2.0)
        layer = np.zeros((H, W), np.float32)
        nseg = int(np.clip(L.max() / 1.5, 6, 40))
        for k in range(nseg):                   # boond ki lakeer
            yy = (y - L * np.cos(ang) * k / nseg).astype(int)
            xx = (x - L * np.sin(ang) * k / nseg).astype(int)
            ok = (xx >= 0) & (xx < W) & (yy >= 0) & (yy < H)
            np.add.at(layer, (yy[ok], xx[ok]), depth[ok] * 0.16)
        layer = blur(layer, 0.7)
        frame = add(frame, layer[..., None] * self.color("color", t) * e)
        mist = float(self.v("mist", t)) * e
        if mist > 0:
            m = fbm(H // 4, W // 4, 30, 3, t * 0.3, self.seed + 5, (t * 20, 0))
            frame = over(frame, self.color("color", t) * 0.6, resize(m, (W, H)) * mist)
        return frame


@register("snow")
class Snow(Effect):
    """Girti barf: alag gehraai ke gole, hawa mein jhoolte hue"""
    defaults = {"amount": 1.0, "speed": 1.0, "wind": 0.05, "size": 1.0}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        rng = np.random.default_rng(self.seed)
        n = int(500 * float(self.v("amount", t)))
        depth = rng.uniform(0.3, 1.0, n)
        x0, y0, ph = rng.uniform(0, W, n), rng.uniform(0, H, n), rng.uniform(0, 6.28, n)
        sp = H * 0.12 * float(self.v("speed", t)) * depth
        y = (y0 + t * sp) % (H + 20) - 10
        x = (x0 + np.sin(t * 1.3 + ph) * 12 * depth + t * float(self.v("wind", t)) * W * depth
             + t * ctx.world.wind_px[0] * 0.8 * depth) % W                   # world ki hawa (m/s) bhi
        p = Particles(0)
        p.pos = np.stack([x, y], 1).astype(np.float32)
        p.size = (depth * 3.0 * float(self.p["size"])).astype(np.float32)
        p.age = np.zeros(n, np.float32)
        p.life = np.ones(n, np.float32)
        light = p.splat(H, W, (depth * 1.4 * e).astype(np.float32), np.ones((n, 3), np.float32) * 0.95, 0.5)
        return add(frame, light)


@register("fog")
class Fog(Effect):
    """Zameen par rengta kohra (horror/subah). height: kitna upar tak"""
    defaults = {"density": 0.6, "color": "#b8c4d6", "height": 0.45, "speed": 1.0, "scale": 1.0}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        h4, w4 = max(8, H // 4), max(8, W // 4)
        sp = float(self.v("speed", t))
        sc = 40 * float(self.v("scale", t))
        n = 0.6 * fbm(h4, w4, sc, 4, t * 0.15, self.seed, (t * 12 * sp, 0)) + \
            0.4 * fbm(h4, w4, sc * 0.5, 3, t * 0.25, self.seed + 9, (-t * 20 * sp, 0))
        yy = np.linspace(0, 1, h4, dtype=np.float32)[:, None]
        top = 1 - float(self.v("height", t))
        grad = np.clip((yy - top) / max(0.05, 1 - top), 0, 1) ** 0.8
        a = np.clip((n - 0.3) * 1.8, 0, 1) * grad * float(self.v("density", t)) * e
        return over(frame, self.color("color", t), resize(a, (W, H)))


@register("dust")
class Dust(Effect):
    """Dhool ka gubaar (zameen se takkar, gaadi, girna) — bhoore kan + dhuan jaisa parda"""
    defaults = {"pos": [0.5, 0.92], "width": 0.5, "count": 300, "color": "#9a8468"}
    has_tail = True

    def setup(self):
        self.parts = Particles(self.seed + 51)
        self.fired = False

    def apply(self, frame, ctx, t):
        w = px(self.v("width", t), ctx)
        if not self.fired:
            pos = self.pos("pos", ctx, t)
            if pos is None:
                return frame
            self.fired = True
            self.parts.emit(int(self.p["count"]), ("line", pos[0] - w / 2, pos[1], pos[0] + w / 2, pos[1]),
                            speed=(ctx.H * 0.05, ctx.H * 0.35), direction=-90, spread=75,
                            life=(0.8, 2.5), size=(ctx.H * 0.02, ctx.H * 0.07))
        wx, wy = ctx.world.wind_px          # dhool hawa ke saath (linear drag 2/s: a = 2·(hawa − v))
        self.parts.step(1 / ctx.fps, gravity=ctx.H * 0.05, drag=2.0, wind=(wx * 2.0, wy * 2.0),
                        turbulence=ctx.H * 0.02, turb_scale=w, field_size=(ctx.H, ctx.W), seed=self.seed)
        if not self.parts.n:
            return frame
        f = self.parts.frac()
        d = np.clip(self.parts.splat(ctx.H, ctx.W, np.sin(np.pi * f) * 0.3, None, 0.25), 0, 1.5)
        nz = resize(fbm(ctx.H // 4, ctx.W // 4, max(4.0, w / 12), 4, t * 0.6, self.seed + 3,
                        (t * w * 0.05, t * ctx.H * 0.03)), (ctx.W, ctx.H))
        a = np.clip(d * (nz - 0.25) * 2.2, 0, 0.75)              # gubaar: noise se tukde-tukde
        shade = self.color("color", t) * (0.65 + 0.5 * nz)[..., None]
        return over(frame, shade, a)


@register("confetti")
class Confetti(Effect):
    """Rang-birangi kaagaz ki barsaat (jeet, party, comedy 'badhaai ho') — ghoomte chaukor tukde"""
    defaults = {"count": 350, "from": "top", "size": 1.0,
                "colors": ["#ff4d6d", "#ffd93d", "#6bcb77", "#4d96ff", "#c77dff"]}
    choices = {"from": ["top", "sides"]}
    has_tail = True

    def setup(self):
        self.parts = Particles(self.seed + 61)
        self.fired = False

    def apply(self, frame, ctx, t):
        H, W = ctx.H, ctx.W
        if not self.fired:
            self.fired = True
            n = int(self.p["count"])
            if self.p["from"] == "top":
                self.parts.emit(n, ("rect", 0, -H * 0.4, W, 0), speed=(H * 0.05, H * 0.2), direction=90,
                                spread=40, life=(3.0, 5.0), size=(0.7, 1.3), kind=(0, 0.999))
            else:   # dono kono se 'cannon'
                for x, d in ((0, -60), (W, -120)):
                    self.parts.emit(n // 2, ("point", x, H), speed=(H * 0.9, H * 1.5), direction=d, spread=15,
                                    life=(3.0, 5.0), size=(0.7, 1.3), kind=(0, 0.999))
        wx, wy = ctx.world.wind_px          # kaagaz halka: hawa ke saath bahta (a = 2.4·(hawa − v)), zameen par tik jaata
        self.parts.step(1 / ctx.fps, gravity=H * 0.3, drag=2.4, wind=(wx * 2.4, wy * 2.4), turbulence=H * 0.05,
                        turb_scale=H * 0.3, field_size=(H, W), seed=self.seed, ground=ctx.world.ground_px(),
                        bounce=0.0, friction=0.9)
        if not self.parts.n:
            return frame
        from ..img import hex_rgb, HAS_CV2
        pal = np.stack([hex_rgb(c) for c in self.p["colors"]])
        f = self.parts.frac()
        fade = np.clip((1 - f) * 5, 0, 1)
        base = H * 0.012 * float(self.p["size"])
        # har tukda: chhota chaukor, ghoomta (rot) aur palatta (flip = ek taraf patla hota hai)
        ang = self.parts.age * self.parts.spin * 2 + self.parts.spin
        flip = np.cos(self.parts.age * self.parts.spin * 1.7)
        out = frame
        layer = np.zeros((H, W, 3), np.float32)
        alpha = np.zeros((H, W), np.float32)
        for i in range(self.parts.n):
            x, y = self.parts.pos[i]
            if not (-10 < x < W + 10 and -10 < y < H + 10) or fade[i] <= 0.01:
                continue
            s = base * self.parts.size[i]
            hw, hh = s, s * 0.55 * max(0.12, abs(flip[i]))
            c, sn = np.cos(ang[i]), np.sin(ang[i])
            pts = np.array([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]) @ np.array([[c, sn], [-sn, c]]) + [x, y]
            col = pal[int(self.parts.kind[i] * len(pal)) % len(pal)] * (0.75 + 0.25 * abs(flip[i]))
            if HAS_CV2:
                import cv2
                p4 = np.round(pts * 4).astype(np.int32)
                cv2.fillPoly(layer, [p4], col.tolist(), lineType=cv2.LINE_AA, shift=2)
                cv2.fillPoly(alpha, [p4], float(fade[i]), lineType=cv2.LINE_AA, shift=2)
            else:
                from PIL import Image, ImageDraw
                im = Image.fromarray(alpha, "F")
                ImageDraw.Draw(im).polygon([tuple(q) for q in pts], fill=float(fade[i]))
                alpha = np.asarray(im, np.float32).copy()
                m = alpha > 0
                layer[m] = col
        return over(out, layer, np.clip(alpha, 0, 1) * self.env(min(t, self.end - self.start - 1e-3)))


@register("bats")
class Bats(Effect):
    """Udte chamgadad (horror): kaale, pankh phadphadaate, ek jhund mein ek taraf"""
    defaults = {"count": 25, "from": [-0.05, 0.45], "to": [1.1, 0.15], "spread": 0.18, "size": 1.0,
                "duration": 3.0}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        if e <= 0:
            return frame
        H, W = ctx.H, ctx.W
        rng = np.random.default_rng(self.seed)
        n = int(self.p["count"])
        a, b = np.array(self.p["from"], np.float32), np.array(self.p["to"], np.float32)
        delay = rng.uniform(0, 0.8, n)
        dur = float(self.p["duration"]) * rng.uniform(0.8, 1.2, n)
        u = np.clip((t - delay) / dur, 0, 1)
        off = rng.normal(0, float(self.p["spread"]), (n, 2)).astype(np.float32)
        wob = np.stack([np.sin(t * 3 + delay * 9), np.cos(t * 4.3 + delay * 7)], 1) * 0.02
        p = a + (b - a) * u[:, None] + off * (0.6 + 0.4 * u[:, None]) + wob
        sizes = rng.uniform(0.7, 1.3, n)       # har chamgadad ka apna size (pehle har frame badalta tha)
        live = (u > 0) & (u < 1)
        sil = np.zeros((H, W), np.float32)
        try:
            import cv2
        except Exception:
            cv2 = None
        for i in np.where(live)[0]:
            x, y = p[i, 0] * W, p[i, 1] * H
            s = H * 0.018 * float(self.p["size"]) * sizes[i]
            flap = np.sin(t * 28 + i * 1.7)
            wing_y = -flap * s * 0.8
            pts = np.array([[x - s * 2.2, y + wing_y], [x - s * 1.1, y + wing_y * 0.4 + s * 0.2],
                            [x - s * 0.4, y - s * 0.1], [x, y - s * 0.35], [x + s * 0.4, y - s * 0.1],
                            [x + s * 1.1, y + wing_y * 0.4 + s * 0.2], [x + s * 2.2, y + wing_y],
                            [x + s * 0.6, y + s * 0.5], [x, y + s * 0.3], [x - s * 0.6, y + s * 0.5]])
            if cv2 is not None:
                cv2.fillPoly(sil, [np.round(pts * 4).astype(np.int32)], 1.0, lineType=cv2.LINE_AA, shift=2)
            else:
                from PIL import Image, ImageDraw
                im = Image.fromarray(sil, "F")
                ImageDraw.Draw(im).polygon([tuple(q) for q in pts], fill=1.0)
                sil = np.asarray(im, np.float32).copy()
        return over(frame, np.array([0.02, 0.01, 0.02], np.float32), blur(sil, 0.6) * e)


@register("magic_dust")
class MagicDust(Effect):
    """Jaadui chamakti dhool: ek chalti jagah se nikalti, timtimaati (pari, jaadu ki chhadi)"""
    defaults = {"pos": [0.5, 0.5], "rate": 160, "color": "#ffd76a", "color2": "#a98bff", "spread": 0.03}
    has_tail = True

    def setup(self):
        self.parts = Particles(self.seed + 71)

    def apply(self, frame, ctx, t):
        dt = 1 / ctx.fps
        pos = self.pos("pos", ctx, t)
        if pos is not None and self.emitting(t):
            self.parts.emit(self.parts.rng.poisson(float(self.v("rate", t)) * dt),
                            ("circle", pos[0], pos[1], px(self.v("spread", t), ctx)),
                            speed=(5, ctx.H * 0.08), direction=90, spread=180, life=(0.6, 1.8),
                            size=(0.8, 2.0), kind=(0, 1))
        self.parts.step(dt, gravity=ctx.H * 0.04, drag=1.5, turbulence=ctx.H * 0.02, turb_scale=ctx.H * 0.1,
                        field_size=(ctx.H, ctx.W), seed=self.seed)
        if not self.parts.n:
            return frame
        f = self.parts.frac()
        tw = np.clip(np.sin(self.parts.age * 14 + self.parts.spin * 5), 0, 1) ** 3
        c1, c2 = self.color("color", t), self.color("color2", t)
        cols = c1 * (1 - self.parts.kind[:, None]) + c2 * self.parts.kind[:, None]
        light = self.parts.splat(ctx.H, ctx.W, (1 - f) * (0.4 + 2.5 * tw), cols, 0.5, sharp=2)
        return add(frame, light + blur(light, 4) * 1.2)
