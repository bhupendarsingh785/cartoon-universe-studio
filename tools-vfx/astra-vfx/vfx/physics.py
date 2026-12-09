"""
physics.py — asli duniya ke niyam (SI units: metre, second, kg) taaki effect sahi lagein aur pehle se
andaza lag sake: gend kab zameen chhuyegi, bijli ke kitni der baad garaj sunegi, chingaari kitni door giregi.

Ek hi baat tay karni hoti hai: frame ki UNCHAAI kitne metre ki scene dikhati hai (shot YAML):

  world:
    height_m: 2.5        # poora khada insaan frame mein ~ 2.5 m; shehar ka wide shot ~ 60 m
    ground: 0.93         # zameen kahan hai (0..1, upar se). Kan/gend yahan takra kar uchhalte hain
    gravity: 9.81        # m/s² (chaand: 1.62)
    wind: [1.5, 0]       # m/s (+x = daayein)
    temp_c: 20           # aawaz ki raftaar isse (343 m/s @ 20°C)

Formule (sab jaanche hue, tests/test_vfx.py mein analytic check):
  girna:            t = sqrt(2h/g),            v = sqrt(2gh)
  hawa ka rukaav:   a = -k|v|v,  k = g/vt²     (vt = terminal raftaar: barish ~9, barf ~1, raakh ~0.5 m/s)
  uchhalna:         v_y' = -e·v_y              (e = restitution: rubber ~0.8, patthar ~0.3)
  aim (bina drag):  v0 = (Δ - ½·g·T²)/T        (T sec mein theek nishaane par)
  aawaz:            delay = d / c,  c = 331.3·sqrt(1 + T/273.15)
                    kamzori = 20·log10(d/d0) dB + hawa ka sokhna α(f) ≈ 0.005·(f/1kHz)^1.5 dB/m (ISO 9613 jaisa)
  spring (jhatka):  x = A·e^(-ζωt)·sin(ω_d t),  ω_d = ω·sqrt(1-ζ²)
  dhamake ki lehar: R ∝ t^(2/5)  (Sedov–Taylor: tez shuru, phir dheemi)
  roshni:           E ∝ 1/(d² + r²)            (inverse-square, r = roshni ke srot ka size)

Andaza CLI:
  python -m vfx.physics fall 1.8                 # 1.8 m se girne mein kitna samay
  python -m vfx.physics sound 1200               # 1200 m door bijli: garaj kitni der baad
  python -m vfx.physics throw 0 1 4 0.2 0.6      # (x0 y0 x1 y1 T) metre/sec: kitni raftaar chahiye
  python -m vfx.render shot.yaml --physics       # shot ke saare events (takkar, garaj) bina render
"""
import math
import sys

import numpy as np

G = 9.80665


def speed_of_sound(temp_c=20.0):
    return 331.3 * math.sqrt(1 + temp_c / 273.15)


class World:
    """Scene ka paimaana: metre <-> pixel, gravity, hawa. Har effect ko ctx.world milta hai."""

    def __init__(self, W, H, fps, height_m=2.5, ground=None, gravity=G, wind=(0.0, 0.0), temp_c=20.0,
                 shutter=180.0):
        self.W, self.H, self.fps = W, H, fps
        self.height_m = float(height_m)
        if self.height_m <= 0:
            raise ValueError("world.height_m 0 se bada hona chahiye")
        self.ppm = H / self.height_m                     # pixel per metre
        self.ground = None if ground is None else float(ground)
        self.gravity = float(gravity)
        self.wind = (float(wind[0]), float(wind[1]))
        self.temp_c = float(temp_c)
        self.c = speed_of_sound(self.temp_c)
        self.shutter = float(shutter)                    # 180° = aadhe frame ke samay tak 'exposure'

    @classmethod
    def from_shot(cls, spec, W, H, fps):
        spec = dict(spec or {})
        allowed = {"height_m", "ground", "gravity", "wind", "temp_c", "shutter"}
        bad = set(spec) - allowed
        if bad:
            raise ValueError(f"world: anjaan {sorted(bad)}. Chalne wale: {sorted(allowed)}")
        return cls(W, H, fps, **spec)

    # ------------------------------------------------ units
    def px(self, metres):
        return float(metres) * self.ppm

    def m(self, pixels):
        return float(pixels) / self.ppm

    @property
    def g_px(self):
        return self.gravity * self.ppm

    @property
    def wind_px(self):
        return (self.wind[0] * self.ppm, self.wind[1] * self.ppm)

    def ground_px(self, default=None):
        g = self.ground if self.ground is not None else default
        return None if g is None else g * self.H

    def exposure(self):
        """Ek frame mein shutter kitni der khula (sec). 180° @ 24fps = 1/48 s."""
        return (self.shutter / 360.0) / self.fps

    def drag_k(self, v_terminal_mps):
        """Quadratic drag ka k (1/px) — a = -k|v|v pixels mein. vt <= 0 = koi drag nahi."""
        if not v_terminal_mps or v_terminal_mps <= 0:
            return 0.0
        return self.gravity / (v_terminal_mps ** 2) / self.ppm

    def describe(self):
        g = "nahi" if self.ground is None else f"{self.ground:.2f}"
        return (f"frame = {self.height_m:g} m unchaa ({self.ppm:.0f} px/m), g = {self.gravity:g} m/s², "
                f"zameen = {g}, hawa = {self.wind} m/s, aawaz = {self.c:.0f} m/s")


# ------------------------------------------------------------ andaza formule
def fall_time(h, g=G):
    return math.sqrt(2 * max(0.0, h) / g)


def fall_speed(h, g=G):
    return math.sqrt(2 * g * max(0.0, h))


def aim_velocity(p0, p1, T, g=G):
    """p0 -> p1 (metre, y NEECHE ki taraf +) theek T sec mein (bina drag). Returns (vx, vy) m/s."""
    T = max(1e-3, float(T))
    return ((p1[0] - p0[0]) / T, (p1[1] - p0[1] - 0.5 * g * T * T) / T)


def sound_delay(distance_m, temp_c=20.0):
    return max(0.0, float(distance_m)) / speed_of_sound(temp_c)


def air_absorption_db(freq, distance_m):
    """Hawa kitna sokhti hai (dB) — oonchi aawaz door tak nahi pahunchti (door ki garaj sirf gadgadahat)."""
    return 0.005 * (np.asarray(freq, np.float64) / 1000.0) ** 1.5 * max(0.0, float(distance_m))


def distance_gain_db(distance_m, ref_m=10.0):
    """Inverse-square: doori dugni = -6 dB. ref_m par 0 dB."""
    return -20 * math.log10(max(1.0, float(distance_m)) / ref_m)


def spring(t, freq=8.0, damping=0.18):
    """Damped harmonic oscillator, A=1, t>=0: camera rig/kisi bhi cheez ka jhool kar rukna."""
    t = np.maximum(np.asarray(t, np.float64), 0)
    w = 2 * math.pi * freq
    z = min(max(damping, 0.0), 0.999)
    wd = w * math.sqrt(1 - z * z)
    return np.exp(-z * w * t) * np.sin(wd * t)


def blast_radius(t, R_end, T_end):
    """Sedov–Taylor jaisi lehar: R = R_end·(t/T_end)^(2/5)."""
    return R_end * np.clip(np.asarray(t, np.float64) / max(T_end, 1e-6), 0, None) ** 0.4


def inverse_square(d2, r):
    """Roshni (0..1, kendr par 1): r²/(d²+r²)."""
    return (r * r) / (d2 + r * r)


# ------------------------------------------------------------ ek cheez ki udaan (projectile)
def simulate_body(p0, v0, world, duration, ground_y=None, restitution=0.5, friction=0.25, v_terminal=0.0,
                  radius=0.0, dt=1 / 1000.0):
    """
    Pixel units mein ek gend/patthar: gravity + hawa + quadratic drag + zameen par uchhalna aur ludhakna.
    Returns dict: t, x, y, vx, vy, angle (rad, ludhakne se ghoomna), impacts [(t, x, speed_m/s)].
    dt = 1 ms: 24fps ke frame ke beech 40 kadam — andaza sahi rehta hai.
    """
    n = int(math.ceil(max(0.0, duration) / dt)) + 1
    k = world.drag_k(v_terminal)
    g = world.g_px
    wx, wy = world.wind_px
    x, y = float(p0[0]), float(p0[1])
    vx, vy = float(v0[0]), float(v0[1])
    ang = 0.0
    T = np.empty(n)
    X = np.empty(n)
    Y = np.empty(n)
    VX = np.empty(n)
    VY = np.empty(n)
    A = np.empty(n)
    impacts = []
    resting = False
    floor = None if ground_y is None else ground_y - radius
    for i in range(n):
        T[i], X[i], Y[i], VX[i], VY[i], A[i] = i * dt, x, y, vx, vy, ang
        if resting:
            # zameen par ludhak raha: sirf friction se dheema (rolling resistance)
            sp = abs(vx)
            dec = friction * g * dt * 0.15
            vx = 0.0 if sp <= dec else vx - math.copysign(dec, vx)
            x += vx * dt
            if radius > 0:
                ang += vx * dt / radius
            continue
        rvx, rvy = vx - wx, vy - wy                       # hawa ke hisaab se raftaar
        sp = math.hypot(rvx, rvy)
        ax = -k * sp * rvx
        ay = g - k * sp * rvy
        vx += ax * dt
        vy += ay * dt
        x += vx * dt
        y += vy * dt
        if radius > 0:
            ang += vx * dt / radius * 0.35                # hawa mein halka ghoomna (phenkne ka spin)
        if floor is not None and y >= floor and vy > 0:
            impacts.append((i * dt, x, world.m(abs(vy))))
            y = floor - (y - floor) * restitution
            vy = -vy * restitution
            vx *= (1 - friction)
            if abs(world.m(vy)) < 0.25:                    # 25 cm/s se kam uchhaal = ruk gaya, ab ludhkega
                vy, y, resting = 0.0, floor, True
    return {"t": T, "x": X, "y": Y, "vx": VX, "vy": VY, "angle": A, "impacts": impacts, "dt": dt}


def sample(track, t):
    """Pehle se chalayi udaan se samay t par (x, y, angle, vx, vy) — interpolate."""
    tt = track["t"]
    t = float(np.clip(t, tt[0], tt[-1]))
    return tuple(float(np.interp(t, tt, track[k])) for k in ("x", "y", "angle", "vx", "vy"))


# ------------------------------------------------------------ CLI
def _main(argv):
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__)
        return 0
    cmd, a = argv[0], [float(x) for x in argv[1:]]
    if cmd == "fall":
        h = a[0]
        g = a[1] if len(a) > 1 else G
        print(f"{h:g} m se girna: {fall_time(h, g):.3f} s, zameen par {fall_speed(h, g):.2f} m/s "
              f"({fall_speed(h, g) * 3.6:.1f} km/h)")
    elif cmd == "sound":
        d = a[0]
        tc = a[1] if len(a) > 1 else 20.0
        print(f"{d:g} m door: aawaz {sound_delay(d, tc):.3f} s baad pahunchegi (c = {speed_of_sound(tc):.1f} m/s)")
        print(f"  awaaz {distance_gain_db(d):+.1f} dB (10 m ke mukable), 4 kHz par hawa -{air_absorption_db(4000, d):.1f} dB, "
              f"8 kHz par -{air_absorption_db(8000, d):.1f} dB")
    elif cmd == "throw":
        x0, y0, x1, y1, T = a[:5]
        vx, vy = aim_velocity((x0, -y0), (x1, -y1), T)          # CLI: y UPAR ki taraf + (aam aadat)
        sp = math.hypot(vx, vy)
        ang = math.degrees(math.atan2(-vy, vx))
        print(f"({x0:g},{y0:g}) -> ({x1:g},{y1:g}) m, {T:g} s mein: raftaar {sp:.2f} m/s, kon {ang:.1f}° "
              f"(vx {vx:.2f}, vy {-vy:.2f} m/s upar)")
    elif cmd == "spring":
        f = a[0] if a else 8.0
        z = a[1] if len(a) > 1 else 0.18
        settle = 4.6 / (z * 2 * math.pi * f) if z > 0 else float("inf")
        print(f"{f:g} Hz, damping {z:g}: 1% tak shaant hone mein ~{settle:.2f} s")
    else:
        print(f"anjaan '{cmd}'. fall / sound / throw / spring")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(_main(sys.argv[1:]))
