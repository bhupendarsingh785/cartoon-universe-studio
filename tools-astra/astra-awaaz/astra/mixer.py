"""
mixer.py — sab kuch ek timeline par jodna. System ka 'studio'.

Chaar bus: dialogue, sfx, amb (background), music.

Kram:
  1. Events ek-ek karke. 'cursor' = timeline par abhi kahan hain.
  2. Dialogue: (best-of-N) TTS -> kirdaar ka rang -> loudness -> jagah -> dialogue bus.
  3. SFX 'at=' se cursor ke aage/peeche. AMB/MUSIC segments crossfade ke saath.
  4. DUCKING: bolte waqt background dheema.
  5. MASTER: compressor -> LUFS -> limiter.

Saare 'ghumne wale knob' PARAMS mein hain (config/mix.yaml). Auto-improve loop
(astra/improve.py) yahi knob ghuma kar episode ko lakshya ke kareeb laata hai.
"""
import numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d

from .utils import SR, sec, db_to_gain, envelope, place, fade, lowpass, match_rms, to_stereo
from .space import place_in_space, DISTANCE
from .voice_fx import apply_voice_chain, compress
from .sfx import get_sound
from .tts import speak, speak_candidates

GAP_BY_EMOTION = {"scared": 0.7, "shout": 0.7, "angry": 0.8, "sad": 1.4,
                  "weak": 1.5, "mysterious": 1.3}

DEFAULT_PARAMS = {
    "lufs": -16.0,            # final loudness
    "dialogue_gain_db": 0.0,
    "sfx_gain_db": -1.0,
    "bg_gain_db": 0.0,        # amb + music dono
    "duck_amb": 7.0,          # bolte waqt amb kitna dabe (dB)
    "duck_music": 9.0,
    "gap_scale": 1.0,         # lines ke beech ka gap guna
    "speed_scale": 1.0,       # TTS ki speed guna
    "reverb_wet_db": 0.0,     # har jagah ki gunj ka volume +/-
    "rt_scale": 1.0,          # har jagah ki gunj ki LAMBAAI ka guna (rt60)
    "presence_db": 0.0,       # aawaz saamne/peeche
    "treble_db": 0.0,
    "pan_spread": 1.0,        # baayein-daayein kitna phaile
    "candidates": 1,          # har line ke kitne version bana kar best chunein
    "expressive_bias": 0.5,   # judge zindagi wali aawaz ko kitna pasand kare
    "fade_ms": 10,            # har line ke kinaaron par fade
    "use_deep_judge": True,   # ASR/MOS installed ho to use karo
    "realism": 1.0,           # realism filters ki taakat (0 = band, 1 = poori, 1.3 = zyada)
    "line_overrides": {},     # {L007: {candidates: 4, seed_shift: 3}} — improve inhe khud bharta hai
}


def _spread(pan, k):
    if isinstance(pan, tuple):
        return tuple(float(np.clip(p * k, -1, 1)) for p in pan)
    return float(np.clip((pan or 0.0) * k, -1, 1))


class Mixer:
    def __init__(self, voices, locations, gap=0.4, engine_override=None, params=None, log=print,
                 memory=None):
        self.voices = voices
        self.locations = locations
        self.gap = gap
        self.engine_override = engine_override
        self.P = dict(DEFAULT_PARAMS)
        self.P.update(params or {})
        self.log = log
        self.bus = {k: np.zeros((sec(1), 2), np.float32) for k in ("dialogue", "sfx", "amb", "music")}
        self.cursor = 0
        self.loc = locations.get("default", {})
        self.segments = {"amb": [], "music": []}
        self.used_engines = {}
        self.lines = []           # har line: id, speaker, start, end, score...
        self.anchors = {}         # kirdaar ki 'pehchaan' (consistency ke liye)
        self.memory = memory      # brain.memory.Memory (anubhav), optional

    # ---------------------------------------------------------- helpers
    def _add(self, bus, clip, start):
        self.bus[bus] = place(self.bus[bus], clip, start)

    def _loc(self, extra_wet=0.0, min_rt=None):
        loc = dict(self.loc)
        rv = dict(loc.get("reverb", {}))
        rv["wet_db"] = rv.get("wet_db", -14) + self.P["reverb_wet_db"] + extra_wet
        rv["rt60"] = round(rv.get("rt60", 0.8) * self.P["rt_scale"], 2)
        if min_rt:
            rv["rt60"] = max(rv.get("rt60", 0.8), min_rt)
        loc["reverb"] = rv
        return loc

    def _open_segment(self, kind, names, vol, fade_s):
        segs = self.segments[kind]
        if segs and segs[-1][1] is None:
            segs[-1][1] = self.cursor
        if names:
            lp = self.loc.get("amb_lowpass") if kind == "amb" else None
            segs.append([self.cursor, None, names, vol, fade_s, lp])

    # ---------------------------------------------------------- events
    def scene(self, ev):
        name = ev["location"]
        if name not in self.locations:
            self.log(f"  [chetavni] location '{name}' locations.yaml mein nahi, 'default' use")
        self.loc = self.locations.get(name, self.locations.get("default", {}))
        amb = self.loc.get("ambience")
        if amb:
            self._open_segment("amb", amb, float(self.loc.get("ambience_vol", -22)), 2.0)

    def _voice_audio(self, ev, voice):
        """
        Best-of-N: n versions banao, judge se sabse achha chuno. n=1 ho tab bhi judge chalta hai,
        taaki har line ka score improve/memory ke paas rahe (line-level sudhaar ke liye).
        """
        from .listener.judge import pick_best
        ov = self.P.get("line_overrides", {}).get(ev["id"], {})
        n = max(int(voice.get("candidates", 1)), int(self.P["candidates"]), int(ov.get("candidates", 1)))
        order = self.memory.candidate_order(ev["speaker"], ev["emotion"], n) if self.memory else None
        cands = speak_candidates(ev, voice, n, self.engine_override, self.P["speed_scale"],
                                 self.P["realism"], order, int(ov.get("seed_shift", 0)) * 977)
        best, scores, det, emb = pick_best([(a, t) for a, _, t in cands], ev["text"], ev["emotion"],
                                           self.anchors.get(ev["speaker"]),
                                           self.P["expressive_bias"],
                                           # dummy aawaz mein shabd hi nahi: ASR/MOS bekaar aur slow
                                           self.P["use_deep_judge"] and len(cands) > 1
                                           and cands[0][1] not in ("dummy",))
        if ev["speaker"] not in self.anchors and cands[best][1] != "recorded":
            self.anchors[ev["speaker"]] = emb
        if self.memory and len(cands) > 1:
            self.memory.record_win(ev["speaker"], ev["emotion"], cands[best][2], scores[best])
        info = {"scores": scores, "chosen": best, "score": scores[best],
                **{k: det[k] for k in det if k in ("cer", "asr", "mos", "same_voice", "life", "speed")}}
        return cands[best][0], cands[best][1], info

    def line(self, ev):
        voice = self.voices.get(ev["speaker"]) or self.voices.get("DEFAULT", {})
        if ev["speaker"] not in self.voices:
            self.log(f"  [chetavni] {ev['speaker']} voices.yaml mein nahi, DEFAULT aawaz")
        raw, eng, judge_info = self._voice_audio(ev, voice)
        self.used_engines[eng] = self.used_engines.get(eng, 0) + 1
        x = apply_voice_chain(raw, voice, ev["emotion"], ev["style"],
                              self.P["presence_db"], self.P["treble_db"])
        fm = self.P["fade_ms"] / 1000
        x = fade(match_rms(x, float(voice.get("level_db", -20)) + self.P["dialogue_gain_db"]), fm, fm)
        echo = ev["style"] == "echo"
        # echo: +3 dB gunj, kam se kam 1.6s (ASR jaanch: +8 dB/2.5s par shabd ghul jaate the)
        placed = place_in_space(x, self._loc(3 if echo else 0, 1.6 if echo else None),
                                _spread(ev["pan"], self.P["pan_spread"]), ev["distance"])
        start = max(0, self.cursor - sec(ev.get("overlap", 0.0)))
        self._add("dialogue", placed, start)
        rec = {"id": ev["id"], "speaker": ev["speaker"], "start": start / SR, "emotion": ev["emotion"],
               "end": (start + len(x)) / SR, "engine": eng, "text": ev["text"]}
        if judge_info:
            rec["judge"] = judge_info
        self.lines.append(rec)
        n = len(judge_info["scores"])
        tag = (f" chuna {judge_info['chosen'] + 1}/{n}" if n > 1 else "") + f" q={judge_info['score']:.0f}"
        if ev.get("decided_by", "tag") != "tag" and ev["emotion"] != "normal":
            tag += f" ({ev['emotion']}<-{ev['decided_by']})"
        self.log(f"  {ev['id']} {ev['speaker']:<10} [{eng}] {len(x)/SR:5.1f}s{tag}  {ev['text'][:36]}")
        gap = self.gap * GAP_BY_EMOTION.get(ev["emotion"], 1.0) * self.P["gap_scale"]
        self.cursor = start + len(x) + sec(gap)

    def sfx(self, ev):
        seed = ev["src"] * 7919 + int(ev["params"].get("seed", 0))
        params = {k: v for k, v in ev["params"].items() if k != "seed"}
        x = get_sound(ev["name"], params=params, seed=seed)
        x = x * db_to_gain(ev["vol"] - 6)
        if x.ndim == 1:
            placed = place_in_space(x, self._loc(), _spread(ev["pan"], self.P["pan_spread"]), ev["distance"])
        else:
            g, lp, *_ = DISTANCE.get(ev["distance"], DISTANCE["near"])
            placed = x * db_to_gain(g)
            if lp:
                placed = lowpass(placed, lp)
        start = max(0, self.cursor + sec(ev["at"]))
        self._add("sfx", placed, start)
        if ev["wait"]:
            self.cursor = start + len(x) + sec(self.gap * 0.5 * self.P["gap_scale"])

    def pause(self, ev):
        self.cursor += sec(ev["seconds"] * min(1.0, self.P["gap_scale"] ** 0.5))

    def amb(self, ev):
        self._open_segment("amb", ev["names"], ev["vol"], ev["fade"])

    def music(self, ev):
        self._open_segment("music", ev["names"], ev["vol"], ev["fade"])

    def run(self, events):
        for ev in events:
            getattr(self, ev["type"])(ev)

    # ---------------------------------------------------------- beds
    def _render_beds(self, total):
        for kind in ("amb", "music"):
            for i, (a, b, names, vol, fade_s, lp) in enumerate(self.segments[kind]):
                b = total if b is None else b
                f = sec(fade_s)
                start = max(0, a - f // 2)
                length = (b + f // 2) - start
                if length <= 0:
                    continue
                for j, name in enumerate(names):
                    x = to_stereo(get_sound(name, duration=length / SR, seed=1000 + i * 10 + j))
                    if lp:
                        x = lowpass(x, lp)
                    x = fade(x[:length], fade_s, fade_s) * db_to_gain(vol)
                    self._add(kind, x, start)

    def _duck(self):
        n = len(self.bus["dialogue"])
        env = envelope(self.bus["dialogue"], attack=0.03, release=0.45)
        amount = uniform_filter1d(np.clip(env / db_to_gain(-30), 0, 1), size=sec(0.08))
        for kind, depth in (("amb", self.P["duck_amb"]), ("music", self.P["duck_music"])):
            bus = self.bus[kind]
            m = min(n, len(bus))
            bus[:m] *= db_to_gain(-depth * amount[:m])[:, None]

    @staticmethod
    def limiter(x, ceiling_db=-1.0, lookahead=0.005):
        c = db_to_gain(ceiling_db)
        L = max(1, sec(lookahead))
        peak = maximum_filter1d(np.abs(x).max(axis=1), size=2 * L + 1)
        g = uniform_filter1d(np.minimum(1.0, c / np.maximum(peak, 1e-9)), size=L)
        return np.clip(x * g[:, None], -c, c).astype(np.float32)

    def master(self):
        P = self.P
        gains = {"dialogue": 0.0, "sfx": P["sfx_gain_db"], "amb": P["bg_gain_db"], "music": P["bg_gain_db"]}
        total = max(max(len(b) for b in self.bus.values()), self.cursor + sec(2.0))
        self._render_beds(total)
        for k in self.bus:
            if len(self.bus[k]) < total:
                self.bus[k] = np.concatenate([self.bus[k], np.zeros((total - len(self.bus[k]), 2), np.float32)])
            self.bus[k] = self.bus[k][:total] * db_to_gain(gains[k])
        self._duck()
        mix = sum(self.bus.values())
        mix = compress(mix, threshold_db=-18, ratio=1.8, attack=0.02, release=0.25, makeup_db=0)
        mix = fade(mix, 0.5, 2.5)
        g = self._loudness_gain(mix, P["lufs"])
        return self.limiter(mix * g), {k: (v * g).astype(np.float32) for k, v in self.bus.items()}

    @staticmethod
    def _loudness_gain(x, target):
        try:
            import pyloudnorm as pyln
            lufs = pyln.Meter(SR).integrated_loudness(x)
        except Exception:
            lufs = 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9) - 0.7
        return 1.0 if not np.isfinite(lufs) else db_to_gain(target - lufs)
