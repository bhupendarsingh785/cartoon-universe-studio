"""
physics_fx.py — asli physics wale effects (physics.py ke niyam):

  projectile   phenki/giri cheez (gend, patthar, apni PNG): gravity + hawa + drag + zameen par uchhaal,
               ludhakna (ghoomna = v/r), zameen par parchhaai, camera jaisa motion blur, takkar par dhool.
               `to` + `flight` do to raftaar khud nikalti hai: theek us samay theek us jagah pahunchegi.
               Takkar ke pal pehle se pata (events: impact, impact2...) — sfx `at: "gend.impact"` se judti hai.
  point_light  roshni ka srot (diya, mashaal, tubelight, police light): inverse-square se aas-paas ki
               cheezein roshan, kaali cheez kaali hi rehti hai. flicker: candle / fire / strobe / pulse.
"""
import math

import numpy as np

from ..img import over, illuminate, soft_circle, add
from ..noise import fbm, value_noise
from ..particles import Particles
from ..physics import simulate_body, sample
from .base import Effect, register, px


@register("projectile")
class Projectile(Effect):
    """Phenki/giri cheez asli physics se: udaan, uchhaal, ludhakna, parchhaai, motion blur, takkar par dhool"""
    defaults = {"object": "ball", "image": "", "color": "#e8452c", "diameter": 0.22, "pos": [0.15, 0.55],
                "to": None, "flight": 0.8, "velocity": None, "bounce": 0.55, "friction": 0.2, "ground": None,
                "drag": 0.0, "shadow": 0.55, "motion_blur": True, "dust": 0.6, "squash": 0.2}
    choices = {"object": ["ball", "stone", "image"]}
    has_tail = False

    def setup(self):
        self.track = None
        self.dust = Particles(self.seed + 131)
        self.next_hit = 0
        self.sprite = None

    def prepare(self, ctx):
        super().prepare(ctx)
        w = ctx.world
        p = self.p
        for k in ("pos", "to"):
            v = p.get(k)
            if v is not None and not (isinstance(v, (list, tuple)) and len(v) == 2 and
                                      all(isinstance(q, (int, float)) for q in v)):
                raise ValueError(f"{k}: [x, y] number chahiye (physics udaan pehle se hisaab hoti hai, tracker nahi)")
        if p["object"] == "image" and not (p["image"] and __import__("os").path.exists(p["image"])):
            raise ValueError(f"object: image ke liye image: file chahiye (mili nahi: '{p['image']}')")
        x0, y0 = p["pos"][0] * ctx.W, p["pos"][1] * ctx.H
        self.r = max(1.5, w.px(float(p["diameter"])) / 2)
        g = p["ground"] if p["ground"] is not None else (w.ground if w.ground is not None else 0.92)
        self.ground_y = float(g) * ctx.H
        dur = self.end - self.start
        vt = float(p["drag"])
        if p["velocity"] is not None:
            v = p["velocity"]
            if not (isinstance(v, (list, tuple)) and len(v) == 2 and all(isinstance(q, (int, float)) for q in v)):
                raise ValueError("velocity: [vx, vy] m/s chahiye (vy + = upar)")
            v0 = (w.px(v[0]), -w.px(v[1]))
        elif p["to"] is not None:
            T = float(p["flight"])
            if T <= 0:
                raise ValueError("flight 0 se bada (sec)")
            tx = p["to"][0] * ctx.W
            ty = min(p["to"][1] * ctx.H, self.ground_y - self.r)      # gend ka kendr zameen ke andar nahi
            v0 = self._aim((x0, y0), (tx, ty), T, w, vt)
        else:
            v0 = (0.0, 0.0)                                            # bas chhod do: seedha girna
        self.v0 = v0
        self.track = simulate_body((x0, y0), v0, w, dur + 0.05, self.ground_y, float(p["bounce"]),
                                   float(p["friction"]), vt, self.r)
        self.hits = [(self.start + t, x, s) for t, x, s in self.track["impacts"]]

    def _aim(self, p0, p1, T, w, vt):
        """Bina drag: seedha formula. Drag ho to 'shooting': chala ke dekho, galti jitna sudhaaro (Newton jaisa)."""
        g = w.g_px
        v = [(p1[0] - p0[0]) / T, (p1[1] - p0[1] - 0.5 * g * T * T) / T]
        if vt <= 0:
            return tuple(v)
        for _ in range(30):
            tr = simulate_body(p0, v, w, T, None, 0, 0, vt, 0, dt=1 / 2000)
            ex, ey = p1[0] - tr["x"][-1], p1[1] - tr["y"][-1]
            if math.hypot(ex, ey) < 0.25:
                break
            v[0] += ex / T * 1.2
            v[1] += ey / T * 1.2
        return tuple(v)

    def events(self):
        ev = super().events()
        for k, (t, _, _) in enumerate(self.hits):
            ev["impact" if k == 0 else f"impact{k + 1}"] = t
        return ev

    def report(self):
        w = self.world
        if w is None or self.track is None:
            return None
        sp = math.hypot(*self.v0) / w.ppm
        ang = math.degrees(math.atan2(-self.v0[1], self.v0[0])) if sp > 0 else 0
        s = f"chhodne ki raftaar {sp:.2f} m/s @ {ang:.0f}°"
        if self.hits:
            s += ", takkar: " + ", ".join(f"{t:.2f}s ({v:.1f} m/s)" for t, _, v in self.hits[:4])
            if len(self.hits) > 4:
                s += f" ... ({len(self.hits)} baar)"
        else:
            s += ", zameen tak nahi pahunchi"
        return s

    # ------------------------------------------------ chitra
    def _sprite_img(self):
        if self.sprite is None:
            from ..io import load_image
            rgba = load_image(self.p["image"], alpha=True)
            self.sprite = (rgba[..., :3], rgba[..., 3])
        return self.sprite

    def _draw(self, H, W, xs, ys, angs, sqs):
        """Sab motion-blur namoonon ko ek dabbe mein jodo -> (x0, y0, rgb, alpha)."""
        r = self.r
        pad = r * 1.6
        x0 = int(max(0, min(xs) - pad))
        x1 = int(min(W, max(xs) + pad))
        y0 = int(max(0, min(ys) - pad))
        y1 = int(min(H, max(ys) + pad))
        if x1 <= x0 + 1 or y1 <= y0 + 1:
            return None
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        col_acc = np.zeros((y1 - y0, x1 - x0, 3), np.float32)
        a_acc = np.zeros((y1 - y0, x1 - x0), np.float32)
        base = self.color("color", 0.0)
        obj = self.p["object"]
        rng = np.random.default_rng(self.seed + 7)
        rad = rng.uniform(0.72, 1.05, 9) if obj == "stone" else None
        for x, y, ang, sq in zip(xs, ys, angs, sqs):
            # squash: neeche se dabna (zameen par takkar), aakaar ka 'volume' bana rahe: sx·sy ~ 1
            sy = 1 - sq
            sx = 1 / max(0.5, sy)
            dx = (xx - x) / sx
            dy = (yy - (y + r * (1 - sy))) / sy                    # niche ka kinaara zameen par tika rahe
            d = np.sqrt(dx * dx + dy * dy)
            ca, sa = math.cos(ang), math.sin(ang)
            u, v = dx * ca + dy * sa, -dx * sa + dy * ca           # ghoomti texture ke coords
            if obj == "stone":
                th = np.arctan2(v, u)
                k = (th + np.pi) / (2 * np.pi) * 9
                i0 = np.floor(k).astype(int) % 9
                f = k - np.floor(k)
                f = f * f * (3 - 2 * f)
                R = r * (rad[i0] * (1 - f) + rad[(i0 + 1) % 9] * f)
                a = np.clip(R - d + 0.5, 0, 1)
                # patthar ki khurdari sataha: alag dishaon ki dheemi lehrein (chaukhaane nahi), ghoomne ke saath ghoomti
                q = 1.0 / max(r, 1)
                nz = (0.86 + 0.07 * np.sin((u * 3.1 + v * 1.7) * q * 2.2 + 1.3)
                      + 0.05 * np.sin((u * -1.3 + v * 2.9) * q * 3.7 + 0.4)
                      + 0.03 * np.sin((u * 2.3 - v * 3.3) * q * 7.9 + 2.1))
                lam = np.clip(0.55 - (dx * 0.5 + dy * 0.7) / max(r, 1) * 0.45, 0.15, 1)
                col = base[None, None, :] * (lam * nz)[..., None]
            else:
                a = np.clip(r - d + 0.5, 0, 1)
                # gola: roshni upar-baayein se (Lambert + chamak), ghoomti dhaariyaan ludhakna dikhati hain
                nx, ny = dx / max(r, 1), dy / max(r, 1)
                nz2 = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0, 1))
                L = np.array([-0.45, -0.6, 0.66])
                lam = np.clip(nx * L[0] + ny * L[1] + nz2 * L[2], 0, 1)
                spec = np.clip(nx * -0.3 + ny * -0.4 + nz2 * 0.87, 0, 1) ** 40
                stripe = 0.5 + 0.5 * np.cos(u / max(r, 1) * np.pi * 1.5)
                patch = np.where(stripe > 0.82, 1.0, 0.0)
                albedo = base[None, None, :] * (1 - patch[..., None]) + 0.95 * patch[..., None]
                col = albedo * (0.28 + 0.8 * lam)[..., None] + spec[..., None] * 0.8
            col_acc += col * a[..., None]
            a_acc += a
        n = float(len(xs))
        a_acc /= n
        rgb = col_acc / n / np.maximum(a_acc[..., None], 1e-5)
        return x0, y0, rgb, a_acc

    def apply(self, frame, ctx, t):
        if self.track is None:                  # prepare() na hua ho (seedha bulaya) to ab
            self.prepare(ctx)
        e = self.env(t)
        H, W = ctx.H, ctx.W
        tr = self.track
        tabs = self.start + t
        # takkar par dhool (dust): jo takkar is frame tak ho chuki, unke liye kan
        while self.next_hit < len(self.hits) and self.hits[self.next_hit][0] <= tabs:
            ht, hx, hs = self.hits[self.next_hit]
            self.next_hit += 1
            k = float(self.p["dust"]) * min(1.0, hs / 4.0)
            if k > 0.02:
                w = ctx.world
                self.dust.emit(int(120 * k), ("line", hx - self.r, self.ground_y, hx + self.r, self.ground_y),
                               speed=(w.px(0.2), w.px(0.4 + hs * 0.25)), direction=-90, spread=80,
                               life=(0.5, 1.4), size=(self.r * 0.2, self.r * 0.6))
        if self.dust.n:
            w = ctx.world
            self.dust.step(1 / ctx.fps, gravity=w.g_px * 0.08, drag=3.0, air=w.wind_px, drag_quad=0.0,
                           turbulence=H * 0.02, turb_scale=self.r * 4, field_size=(H, W), seed=self.seed)
            f = self.dust.frac()
            d = np.clip(self.dust.splat(H, W, np.sin(np.pi * f) * 0.25, None, 0.25), 0, 1)
            frame = over(frame, np.array([0.55, 0.5, 0.44], np.float32), d * 0.7 * e)
        if e <= 0:
            return frame
        # shutter khula rehne ke samay ke namoone (motion blur = camera jaisa)
        exp = ctx.world.exposure() if self.p["motion_blur"] else 0.0
        x, y, ang, vx, vy = sample(tr, t)
        spd = math.hypot(vx, vy)
        ns = int(np.clip(math.ceil(spd * exp / max(1.0, self.r * 0.35)), 1, 10)) if exp > 0 else 1
        ts = [t - exp * (1 - (j + 0.5) / ns) for j in range(ns)] if ns > 1 else [t]
        xs, ys, angs, sqs = [], [], [], []
        sq_amt = float(self.p["squash"])
        for tj in ts:
            xj, yj, aj, _, _ = sample(tr, max(0.0, tj))
            sq = 0.0
            for ht, _, hs in self.hits:
                dt = self.start + tj - ht
                if 0 <= dt < 0.08:                      # takkar ke 80 ms tak halka dabna, phir wapas
                    sq = max(sq, sq_amt * min(1.0, hs / 6.0) * math.sin(math.pi * dt / 0.08))
            xs.append(xj)
            ys.append(yj)
            angs.append(aj)
            sqs.append(sq)
        # parchhaai: zameen par, cheez jitni upar utni halki aur failii
        sh = float(self.p["shadow"])
        if sh > 0:
            hgt = max(0.0, self.ground_y - (y + self.r))
            k = 1.0 / (1.0 + hgt / (self.r * 3))
            rx = self.r * (1.1 + hgt / H * 1.5)
            y0s, y1s = int(max(0, self.ground_y - rx)), int(min(H, self.ground_y + rx))
            x0s, x1s = int(max(0, x - rx * 2)), int(min(W, x + rx * 2))
            if x1s > x0s + 1 and y1s > y0s + 1:
                yy, xx = np.mgrid[y0s:y1s, x0s:x1s].astype(np.float32)
                dd = ((xx - x) / rx) ** 2 + ((yy - self.ground_y) / (rx * 0.22)) ** 2
                m = np.clip(1 - dd, 0, 1) ** 1.5 * sh * k * e
                frame[y0s:y1s, x0s:x1s] = frame[y0s:y1s, x0s:x1s] * (1 - m[..., None] * 0.85)
        if self.p["object"] == "image":
            from .comedy import paste
            rgb, a = self._sprite_img()
            sc = self.r * 2 / max(a.shape)
            if len(xs) == 1:
                return paste(frame, rgb, a, xs[0], ys[0], sc, math.degrees(angs[0]), e)
            # motion blur: har namoona alag (premultiplied) jodo, phir ausat — do-do copy nahi, ek naram dhundhli lakeer
            R = self.r * 1.5 + 4
            x0, x1 = int(max(0, min(xs) - R)), int(min(W, max(xs) + R))
            y0, y1 = int(max(0, min(ys) - R)), int(min(H, max(ys) + R))
            if x1 <= x0 + 1 or y1 <= y0 + 1:
                return frame
            acc_c = np.zeros((y1 - y0, x1 - x0, 3), np.float32)
            acc_a = np.zeros((y1 - y0, x1 - x0, 3), np.float32)
            ones = np.ones_like(rgb)
            for xj, yj, aj in zip(xs, ys, angs):
                acc_c += paste(np.zeros_like(acc_c), rgb, a, xj - x0, yj - y0, sc, math.degrees(aj), 1.0)
                acc_a += paste(np.zeros_like(acc_a), ones, a, xj - x0, yj - y0, sc, math.degrees(aj), 1.0)
            al = acc_a[..., 0] / len(xs)
            col = acc_c / len(xs) / np.maximum(al[..., None], 1e-5)
            frame[y0:y1, x0:x1] = over(frame[y0:y1, x0:x1], col, al * e)
            return frame
        d = self._draw(H, W, xs, ys, angs, sqs)
        if d is None:
            return frame
        x0, y0, rgb, a = d
        h, w = a.shape
        frame[y0:y0 + h, x0:x0 + w] = over(frame[y0:y0 + h, x0:x0 + w], rgb, a * e)
        return frame


@register("point_light")
class PointLight(Effect):
    """Roshni ka srot (diya/mashaal/tubelight/police light): inverse-square se aas-paas roshan. flicker: none/candle/fire/strobe/pulse/police"""
    defaults = {"pos": [0.5, 0.5], "color": "#ffb060", "power": 0.9, "radius": 0.12, "flicker": "candle",
                "rate": 8.0, "scatter": 0.12, "glow": 0.5, "color2": "#3a6bff"}
    choices = {"flicker": ["none", "candle", "fire", "strobe", "pulse", "police"]}

    def apply(self, frame, ctx, t):
        e = self.env(t)
        p = self.pos("pos", ctx, t)
        if e <= 0 or p is None:
            return frame
        mode = self.p["flicker"]
        rate = float(self.v("rate", t))
        col = self.color("color", t)
        k = 1.0
        if mode == "candle":                      # diya: dheema naachna + halki tez kaanpan
            n1 = (value_noise(1, 4, 1.0, t * 3.0, self.seed)[0, 1] - 0.5) * 2
            n2 = (value_noise(1, 4, 1.0, t * 11.0, self.seed + 1)[0, 1] - 0.5) * 2
            k = 0.85 + 0.12 * n1 + 0.05 * n2
        elif mode == "fire":                      # mashaal: tez, zyada uthal-puthal
            k = 0.75 + 0.45 * fbm(1, 4, 2.0, 2, t * 6.0, self.seed)[0, 1]
        elif mode == "strobe":
            k = 1.0 if (t * rate) % 1.0 < 0.25 else 0.0
        elif mode == "pulse":
            k = 0.5 + 0.5 * math.sin(2 * math.pi * rate * t / 4)
        elif mode == "police":                    # laal-neela baari-baari
            ph = (t * rate / 4) % 1.0
            col = col if ph < 0.5 else self.color("color2", t)
            k = 1.0 if (ph * 2 % 1.0) < 0.7 else 0.15
        pw = float(self.v("power", t)) * k * e
        R = px(self.v("radius", t), ctx)
        frame = illuminate(frame, p[0], p[1], col, pw, R, float(self.v("scatter", t)))
        g = float(self.v("glow", t)) * pw
        if g > 0:                                 # srot khud chamakta dikhe (lens mein halki roshni)
            frame = add(frame, soft_circle(ctx.H, ctx.W, p[0], p[1], R * 0.35, 1.0)[..., None] ** 2 *
                        (col * 0.6 + 0.4) * g * 1.5)
        return frame
