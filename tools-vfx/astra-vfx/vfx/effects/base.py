"""
base.py — har effect ka dhaancha + registry.

Naya effect banane ka tareeka:

    @register("mera_effect")
    class MeraEffect(Effect):
        '''Ek line: kya karta hai.'''
        defaults = {"strength": 1.0, "pos": [0.5, 0.5], "color": "#ff8800"}
        def apply(self, frame, ctx, t):          # t = effect ke shuru se samay (sec)
            ...
            return frame

Har effect ko apne aap milte hain (shot YAML mein likh sakte ho):
  start, end          kab se kab tak (sec, shot ke hisaab se). end na do = shot ke ant tak
  fade_in, fade_out   dheere aana/jaana (sec)
  opacity             poori taakat ka guna (keyframe bhi ho sakta hai)
  seed                random ka beej (same seed = same nateeja)
  tail                end ke baad kitni der (kan/dhuan) chalte rahein (sirf jinhe zaroorat)
  absolute            true = keyframe ka samay shot ke shuru se (warna effect ke shuru se)
"""
import numpy as np

from ..keys import value_at, resolve_pos, color_at

REGISTRY = {}


def register(name):
    def deco(cls):
        cls.name = name
        REGISTRY[name] = cls
        return cls
    return deco


class Effect:
    name = "base"
    defaults = {}
    needs_person = False        # True = har frame insaan ka matte chahiye
    needs_face = False
    has_tail = False

    def __init__(self, params, shot_duration):
        common = {"start": 0.0, "end": None, "fade_in": 0.0, "fade_out": 0.0, "opacity": 1.0,
                  "seed": 0, "tail": 2.0 if self.has_tail else 0.0, "absolute": False}
        self.p = dict(common)
        self.p.update(self.defaults)
        unknown = set(params) - set(self.p) - {"fx", "name", "note"}
        if unknown:
            raise ValueError(f"{self.name}: anjaan param {sorted(unknown)}. "
                             f"Chalne wale: {sorted(self.p)}")
        self.p.update(params)
        self.start = float(self.p["start"])
        self.end = float(self.p["end"]) if self.p["end"] is not None else float(shot_duration)
        self.tail = float(self.p["tail"])
        self.seed = int(self.p["seed"])
        self.setup()

    def setup(self):
        pass

    # ------------------------------------------------ helpers
    def local(self, t_abs):
        return t_abs - self.start

    def active(self, t_abs):
        return self.start <= t_abs < self.end + self.tail

    def emitting(self, t):
        """(local t) — naye kan abhi ban rahe hain?"""
        return t < (self.end - self.start)

    def v(self, key, t):
        """Param ki value local samay t par (keyframes ke saath)."""
        tt = t + self.start if self.p.get("absolute") else t
        return value_at(self.p[key], tt)

    def color(self, key, t):
        return color_at(self.p[key], t + self.start if self.p.get("absolute") else t)

    def pos(self, key, ctx, t, default=(0.5, 0.5)):
        tt = t + self.start if self.p.get("absolute") else t
        return resolve_pos(self.p.get(key), ctx, tt, default)

    def env(self, t):
        """Fade in/out + opacity -> 0..1"""
        dur = self.end - self.start
        e = float(self.v("opacity", t))
        fi, fo = float(self.p["fade_in"]), float(self.p["fade_out"])
        if fi > 0:
            e *= np.clip(t / fi, 0, 1)
        if fo > 0:
            e *= np.clip((dur - t) / fo, 0, 1)
        return float(max(0.0, e))

    def apply(self, frame, ctx, t):
        raise NotImplementedError


def px(v, ctx):
    """Normalized size (0..1, frame ki unchaai ke hisaab se) -> pixels."""
    return float(v) * ctx.H


def catalog():
    """Sab effects: naam -> (ek-line kaam, defaults)."""
    out = {}
    for n, c in sorted(REGISTRY.items()):
        doc = (c.__doc__ or "").strip().splitlines()
        out[n] = (doc[0] if doc else "", dict(c.defaults))
    return out
