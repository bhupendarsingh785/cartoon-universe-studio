"""
particles.py — hazaaron chhote 'kan' (chingaari, raakh, dhuan ke gole, barf, confetti).

Har kan: jagah, raftaar, umar, kitni der jiyega, size, aur ek 'heat/kind' number.
Har frame: naye kan paida (emit) -> chalao (gravity, hawa, ghoomti curl-hawa, drag) -> purane hatao
-> tasveer par 'chhaapo' (render).

Render (CPU par tez): kan ko chhote buffer mein ek-ek pixel ki tarah jodo (np.add.at), phir blur:
blur = kan ka size. 3 size-groups alag-alag blur hote hain, phir jod. Roshni wale kan (aag,
chingaari) 'add' hote hain; dhuan 'alpha' (andhera karne wala parda) banata hai.

Simulation tay (deterministic) hai: same seed = same nateeja. Effect beech se render ho
(preview) to shuru se tez-tez chala kar us pal tak pahunchta hai.
"""
import numpy as np

from .img import blur, resize
from .noise import curl


class Particles:
    def __init__(self, seed=0, max_n=60000):
        self.rng = np.random.default_rng(seed)
        self.max_n = max_n
        self.pos = np.zeros((0, 2), np.float32)
        self.vel = np.zeros((0, 2), np.float32)
        self.age = np.zeros(0, np.float32)
        self.life = np.zeros(0, np.float32)
        self.size = np.zeros(0, np.float32)
        self.kind = np.zeros(0, np.float32)     # aag: shuru ki garmi; confetti: rang index...
        self.spin = np.zeros(0, np.float32)
        self.t = 0.0
        self._acc = 0.0

    @property
    def n(self):
        return len(self.age)

    # ------------------------------------------------ paida karna
    def emit(self, n, where, speed=(50, 120), direction=-90.0, spread=30.0, life=(0.8, 1.6),
             size=(2, 5), kind=(0.8, 1.0), inherit=(0.0, 0.0)):
        """
        where: ('point', x, y) | ('circle', x, y, r) | ('ring', x, y, r) | ('line', x0, y0, x1, y1)
               | ('rect', x0, y0, x1, y1) | ('mask', mask_array)  — pixels mein
        direction: degree (−90 = upar, 90 = neeche, 0 = daayein). spread: ± degree. 360 = har taraf.
        """
        n = int(n)
        if n <= 0:
            return
        r = self.rng
        kind_, *a = where
        if kind_ == "point":
            p = np.tile([a[0], a[1]], (n, 1)).astype(np.float32)
        elif kind_ in ("circle", "ring"):
            ang = r.uniform(0, 2 * np.pi, n)
            rad = a[2] * (np.sqrt(r.uniform(0, 1, n)) if kind_ == "circle" else r.uniform(0.9, 1.0, n))
            p = np.stack([a[0] + np.cos(ang) * rad, a[1] + np.sin(ang) * rad], 1)
        elif kind_ == "line":
            u = r.uniform(0, 1, n)[:, None]
            p = np.array([a[0], a[1]]) * (1 - u) + np.array([a[2], a[3]]) * u
        elif kind_ == "rect":
            p = np.stack([r.uniform(a[0], a[2], n), r.uniform(a[1], a[3], n)], 1)
        elif kind_ == "mask":
            m = a[0]
            ys, xs = np.nonzero(m > 0.5)
            if len(xs) == 0:
                return
            idx = r.integers(0, len(xs), n)
            p = np.stack([xs[idx] + r.uniform(-0.5, 0.5, n), ys[idx] + r.uniform(-0.5, 0.5, n)], 1)
        else:
            raise ValueError(f"anjaan emit shape {kind_}")
        ang = np.deg2rad(direction + r.uniform(-spread, spread, n))
        sp = r.uniform(speed[0], speed[1], n)
        v = np.stack([np.cos(ang) * sp, np.sin(ang) * sp], 1) + np.array(inherit)
        self._append(p, v, r.uniform(*life, n), r.uniform(*size, n), r.uniform(*kind, n),
                     r.uniform(-6, 6, n))

    def _append(self, p, v, life, size, kind, spin):
        self.pos = np.concatenate([self.pos, p.astype(np.float32)])
        self.vel = np.concatenate([self.vel, v.astype(np.float32)])
        self.age = np.concatenate([self.age, np.zeros(len(p), np.float32)])
        self.life = np.concatenate([self.life, life.astype(np.float32)])
        self.size = np.concatenate([self.size, size.astype(np.float32)])
        self.kind = np.concatenate([self.kind, kind.astype(np.float32)])
        self.spin = np.concatenate([self.spin, spin.astype(np.float32)])
        if self.n > self.max_n:                       # zyada ho jaayein to sabse purane hatao
            k = self.n - self.max_n
            for name in ("pos", "vel", "age", "life", "size", "kind", "spin"):
                setattr(self, name, getattr(self, name)[k:])

    # ------------------------------------------------ chalana
    def step(self, dt, gravity=0.0, drag=0.0, wind=(0.0, 0.0), turbulence=0.0, turb_scale=60.0,
             buoyancy=0.0, field_size=None, seed=0, drag_quad=0.0, air=(0.0, 0.0), ground=None, bounce=0.0,
             friction=0.0):
        """
        gravity, wind: px/s² (seedha zor). drag: purana linear rukaav (1/s).
        Physics (physics.py): drag_quad = k (1/px), a = -k|v - air|(v - air) — hawa ke saapeksh asli rukaav,
        isse har kan apni terminal raftaar par pahunchta hai. air = hawa ki raftaar (px/s).
        ground = zameen ki y (px): neeche aate kan bounce (restitution) ke saath uchhalte, friction se dheeme.
        """
        if self.n == 0:
            self.t += dt
            return
        acc = np.zeros_like(self.vel)
        acc[:, 1] += gravity - buoyancy * self.kind
        acc += np.array(wind, np.float32)
        if turbulence > 0 and field_size is not None:
            H, W = field_size
            fh, fw = max(8, H // 8), max(8, W // 8)
            vx, vy = curl(fh, fw, max(4.0, turb_scale / 8), self.t * 0.6, seed, 1.0)
            ix = np.clip((self.pos[:, 0] / 8).astype(int), 0, fw - 1)
            iy = np.clip((self.pos[:, 1] / 8).astype(int), 0, fh - 1)
            acc[:, 0] += vx[iy, ix] * turbulence
            acc[:, 1] += vy[iy, ix] * turbulence
        if drag_quad > 0:
            # chhote kadam (substeps) taaki tez kan par bhi hisaab sthir rahe: k·|v|·h < 0.5
            air_v = np.array(air, np.float32)
            vmax = float(np.abs(self.vel - air_v).max()) + 1e-6
            sub = int(min(16, max(1, np.ceil(drag_quad * vmax * dt / 0.5))))
            h = dt / sub
            for _ in range(sub):
                rel = self.vel - air_v
                sp = np.sqrt((rel * rel).sum(1, keepdims=True))
                self.vel += (acc - drag_quad * sp * rel) * h
                self.pos += self.vel * h
                if ground is not None:
                    self._collide(ground, bounce, friction)
        else:
            self.vel += acc * dt
            if drag > 0:
                self.vel *= np.exp(-drag * dt)
            self.pos += self.vel * dt
            if ground is not None:
                self._collide(ground, bounce, friction)
        if drag_quad > 0 and drag > 0:
            self.vel *= np.exp(-drag * dt)
        self.age += dt
        alive = self.age < self.life
        if not alive.all():
            for name in ("pos", "vel", "age", "life", "size", "kind", "spin"):
                setattr(self, name, getattr(self, name)[alive])
        self.t += dt

    def _collide(self, ground, bounce, friction):
        hit = (self.pos[:, 1] > ground) & (self.vel[:, 1] > 0)
        if hit.any():
            self.pos[hit, 1] = ground - (self.pos[hit, 1] - ground) * bounce
            self.vel[hit, 1] *= -bounce
            self.vel[hit, 0] *= (1 - friction)

    def frac(self):
        """Umar ka hissa 0 (naya) .. 1 (marne wala)."""
        return np.clip(self.age / np.maximum(self.life, 1e-6), 0, 1)

    # ------------------------------------------------ chhaapna
    def splat(self, H, W, weights, colors=None, scale=0.5, size_mult=1.0, sharp=1.0):
        """
        Kan -> (H, W, 3) roshni ya (H, W) ghanatva.
        weights: har kan ki taakat. colors: (n,3) ya None (sirf ghanatva).
        scale: kis resolution par chhaapein (0.5 = aadha, tez).
        """
        h, w = max(1, int(H * scale)), max(1, int(W * scale))
        ch = 3 if colors is not None else 1
        out = np.zeros((h, w, ch), np.float32)
        if self.n == 0:
            return resize(out, (W, H)) if ch == 3 else np.zeros((H, W), np.float32)
        x = self.pos[:, 0] * scale
        y = self.pos[:, 1] * scale
        ok = (x >= 0) & (x < w - 1) & (y >= 0) & (y < h - 1) & (weights > 1e-4)
        sz = self.size * size_mult * scale
        # 3 size groups: chhote tez, bade naram
        bounds = [(0, 1.5), (1.5, 4.0), (4.0, 1e9)]
        for lo, hi in bounds:
            sel = ok & (sz >= lo) & (sz < hi)
            if not sel.any():
                continue
            buf = np.zeros((h, w, ch), np.float32)
            xi, yi = x[sel], y[sel]
            x0, y0 = np.floor(xi).astype(int), np.floor(yi).astype(int)
            fx, fy = xi - x0, yi - y0
            wv = weights[sel]
            val = (colors[sel] * wv[:, None]) if ch == 3 else wv[:, None]
            # bilinear 'chhaap' (kan ek pixel mein atakte nahi, smooth chalte hain)
            for dx, dy, ww in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)),
                               (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
                np.add.at(buf, (y0 + dy, x0 + dx), val * ww[:, None])
            sig = float(np.median(sz[sel])) * 0.6 / max(0.3, sharp)
            if sig <= 0.4:
                out += buf
            elif ch == 1:
                # ghanatva: blur ke baad bhi kan ki 'chotti' uski weight jitni rahe (bade kan gaayab na hon)
                out += blur(buf, sig) * (2 * np.pi * sig * sig)
            else:
                out += blur(buf, sig) * (1.0 + 0.15 * sig)
        if ch == 1:
            return resize(out[..., 0], (W, H))      # (cv2 1-channel image ka channel gira deta hai)
        return resize(out, (W, H))
