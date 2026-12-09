"""
keys.py — samay ke saath badalte 'knob' (keyframes) aur jagah (positions).

Shot YAML mein koi bhi param teen tarah likh sakte ho:
  size: 0.3                                  # sthir
  size: [[0, 0.1], [1.5, 0.4, ease_out]]     # keyframes: [samay, value, (easing)]
  pos:  [[0, [0.2, 0.5]], [2, [0.8, 0.5]]]   # position bhi chal sakti hai

Samay (t) effect ke apne shuru se gina jaata hai (start par t=0), jab tak `absolute: true` na ho.

Position (pos/from/to/at): normalized [x, y], 0..1 (frame ke size se alag, har resolution par same)
  ya tracker se: "face", "face.eyes", "face.left_eye", "face.right_eye", "face.mouth", "face.top",
                 "person.top", "person.center", "person.left", "person.right", "point:naam"
  plus offset: "face.top+0,-0.08" ya "point:haath-0.05,0"
"""
import re

import numpy as np

EASE = {
    "linear": lambda u: u,
    "ease_in": lambda u: u * u,
    "ease_out": lambda u: 1 - (1 - u) ** 2,
    "ease": lambda u: u * u * (3 - 2 * u),
    "back": lambda u: 1 + 2.70158 * (u - 1) ** 3 + 1.70158 * (u - 1) ** 2,   # thoda aage jaakar wapas
    "bounce": lambda u: _bounce(u),
    "step": lambda u: 0.0 if u < 1 else 1.0,
}


def _bounce(u):
    n1, d1 = 7.5625, 2.75
    if u < 1 / d1:
        return n1 * u * u
    if u < 2 / d1:
        u -= 1.5 / d1
        return n1 * u * u + 0.75
    if u < 2.5 / d1:
        u -= 2.25 / d1
        return n1 * u * u + 0.9375
    u -= 2.625 / d1
    return n1 * u * u + 0.984375


def is_keys(v):
    return (isinstance(v, list) and len(v) > 0 and isinstance(v[0], list) and len(v[0]) >= 2
            and isinstance(v[0][0], (int, float)))


def value_at(v, t):
    """Param ki value samay t par."""
    if not is_keys(v):
        return v
    keys = sorted(v, key=lambda k: k[0])
    if t <= keys[0][0]:
        return keys[0][1]
    if t >= keys[-1][0]:
        return keys[-1][1]
    for a, b in zip(keys[:-1], keys[1:]):
        if a[0] <= t <= b[0]:
            u = (t - a[0]) / max(1e-9, b[0] - a[0])
            ease = EASE.get(b[2] if len(b) > 2 else "ease", EASE["ease"])
            e = ease(u)
            va, vb = a[1], b[1]
            if isinstance(va, (list, tuple)) and isinstance(vb, (list, tuple)):
                return [float(x + (y - x) * e) for x, y in zip(va, vb)]
            if isinstance(va, (int, float)) and isinstance(vb, (int, float)):
                return float(va + (vb - va) * e)
            if _is_color(va) and _is_color(vb):          # rang bhi dheere badle: "#ff0000" -> "#0000ff"
                from .img import hex_rgb
                ca, cb = hex_rgb(va), hex_rgb(vb)
                return [float(x + (y - x) * e) for x, y in zip(ca, cb)]
            return va if u < 1 else vb
    return keys[-1][1]


def _is_color(v):
    return isinstance(v, str) and v.startswith("#")


_OFF = re.compile(r"^(.*?)([+-]\s*[0-9.]+)\s*,\s*([+-]?\s*[0-9.]+)$")


def split_offset(v):
    """'face.top+0,-0.08' / 'point:haath-0.05,0' -> ('face.top', (0.0, -0.08))"""
    m = _OFF.match(v.strip())
    if not m:
        return v.strip(), (0.0, 0.0)
    return m.group(1).strip(), (float(m.group(2).replace(" ", "")), float(m.group(3).replace(" ", "")))


def resolve_pos(v, ctx, t=0.0, default=(0.5, 0.5)):
    """Position -> pixels (x, y). Tracker ka naam ho to tracker se."""
    v = value_at(v, t) if v is not None else None
    if v is None:
        v = default
    if isinstance(v, str):
        name, off = split_offset(v)
        p = ctx.track(name)
        if p is None:
            return None                           # tracker ko is frame mein kuch nahi mila
        return (p[0] + off[0] * ctx.W, p[1] + off[1] * ctx.H)
    x, y = float(v[0]), float(v[1])
    return (x * ctx.W, y * ctx.H)


def color_at(v, t):
    from .img import hex_rgb
    return hex_rgb(value_at(v, t))
