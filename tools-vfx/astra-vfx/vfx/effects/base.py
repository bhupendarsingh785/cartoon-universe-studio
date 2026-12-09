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
  id                  naam (sfx isse jud sakti hai: `at: "gend.impact"`, `at: "boom.start+0.1"`)

Har param render shuru hone se PEHLE jaancha jaata hai (galat number/rang/jagah/preset par turant saaf
error) — taaki 10 minute render ke baad galti na pata chale.
"""
import numpy as np

from ..keys import value_at, resolve_pos, color_at, is_keys, split_offset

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
    choices = {}                # param -> chalne wali values (jaise palette: fire/blue/green)
    files = ()                  # params jo file path hain (pehle se jaanch: file hai ya nahi)

    def __init__(self, params, shot_duration):
        common = {"start": 0.0, "end": None, "fade_in": 0.0, "fade_out": 0.0, "opacity": 1.0,
                  "seed": 0, "tail": 2.0 if self.has_tail else 0.0, "absolute": False, "id": None}
        self.p = dict(common)
        self.p.update(self.defaults)
        unknown = set(params) - set(self.p) - {"fx", "name", "note"}
        if unknown:
            raise ValueError(f"{self.name}: anjaan param {sorted(unknown)}. "
                             f"Chalne wale: {sorted(self.p)}")
        self.p.update(params)
        for k, v in params.items():
            if k in self.p and k not in ("fx", "name", "note"):
                _check(self.name, k, v, common.get(k, self.defaults.get(k)), self.choices.get(k))
        try:
            self.start = float(self.p["start"])
            self.end = float(self.p["end"]) if self.p["end"] is not None else float(shot_duration)
            self.tail = float(self.p["tail"])
            self.seed = int(self.p["seed"])
        except (TypeError, ValueError):
            raise ValueError(f"{self.name}: start/end/tail/seed number hone chahiye") from None
        if self.end <= self.start:
            raise ValueError(f"{self.name}: end ({self.end:g}) start ({self.start:g}) se bada hona chahiye "
                             f"(shot {float(shot_duration):g}s ka hai)")
        self.world = None
        self.setup()

    def setup(self):
        pass

    def prepare(self, ctx):
        """Render se pehle ek baar (size/fps/world maaloom). Physics wale effects yahan udaan pehle se chalate hain."""
        self.world = ctx.world

    def events(self):
        """Is layer ke khaas pal (shot ke samay mein) — sfx `at: "id.naam"` se jud sakti hai."""
        return {"start": self.start, "end": self.end}

    def report(self):
        """--physics / render log ke liye ek line (ya None)."""
        return None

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


POS_KEYS = ("pos", "from", "to", "left_eye", "right_eye")
TRACK_PREFIX = ("face", "person", "point:")


def _bad(fx, k, v, want):
    raise ValueError(f"'{k}: {v}' galat — {want} chahiye")


def _check_one(fx, k, v, default, choices):
    """Ek (keyframe ke andar ki ya sthir) value ki jaanch."""
    if choices is not None:
        if v not in choices and not (v is None and None in choices):
            _bad(fx, k, v, f"inmein se ek: {', '.join(map(str, choices))}")
        return
    if k in POS_KEYS:
        if isinstance(v, str):
            name, _ = split_offset(v)
            if not name.startswith(TRACK_PREFIX):
                _bad(fx, k, v, "[x, y] (0..1) ya tracker (face.eyes / person.top / point:naam)")
            return
        if not (isinstance(v, (list, tuple)) and len(v) == 2 and all(isinstance(q, (int, float)) and
                                                                        not isinstance(q, bool) for q in v)):
            _bad(fx, k, v, "[x, y] do number (0..1)")
        return
    if isinstance(default, bool):
        if not isinstance(v, bool):
            _bad(fx, k, v, "true / false")
        return
    if isinstance(default, (int, float)) and k not in ("end",):
        if isinstance(v, bool) or not isinstance(v, (int, float)):
            _bad(fx, k, v, "number")
        if not np.isfinite(v):
            _bad(fx, k, v, "sahi number (inf/nan nahi)")
        return
    if isinstance(default, str) and default.startswith("#") and k != "background":
        from ..img import hex_rgb
        hex_rgb(v)          # galat rang par apna saaf error deta hai
        return
    if isinstance(default, list) and len(default) in (2, 4) and all(isinstance(q, (int, float)) and not isinstance(q, bool)
                                                     for q in default):
        if not (isinstance(v, (list, tuple)) and len(v) == len(default) and
                all(isinstance(q, (int, float)) and not isinstance(q, bool) for q in v)):
            _bad(fx, k, v, f"{len(default)} numbers ki list (jaise {default})")


def _check(fx, k, v, default, choices):
    if v is None and (default is None or k in ("end", "id")):
        return
    if k == "id":
        if not isinstance(v, str) or not v.replace("_", "").isalnum():
            _bad(fx, k, v, "naam (sirf a-z, 0-9, _)")
        return
    if k == "end":
        if isinstance(v, bool) or not isinstance(v, (int, float)):
            _bad(fx, k, v, "number (sec)")
        return
    if is_keys(v) and not (k in POS_KEYS and len(v) == 2 and all(isinstance(q, (int, float)) for q in v)):
        for key in v:
            if not (isinstance(key, (list, tuple)) and 2 <= len(key) <= 3 and isinstance(key[0], (int, float))):
                _bad(fx, k, key, "keyframe [samay, value, (easing)]")
            if len(key) == 3:
                from ..keys import EASE
                if key[2] not in EASE:
                    _bad(fx, k, key[2], f"easing ({', '.join(EASE)})")
            _check_one(fx, k, key[1], default, choices)
        return
    _check_one(fx, k, v, default, choices)


def track_refs(v):
    """Kisi bhi param value mein jitne tracker naam hain (point:haath, face.eyes ...)."""
    out = []
    if isinstance(v, str):
        name, _ = split_offset(v)
        if name.startswith(TRACK_PREFIX):
            out.append(name)
    elif isinstance(v, (list, tuple)):
        for q in v:
            out += track_refs(q)
    return out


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
