"""
memory.py — system ka 'anubhav'. Har render/improve se seekhta hai, agli baar wahin se shuru.

memory/experience.json mein:
  params_best[profile]       : kis profile ke liye kaunse mix-knobs sabse achhe nikle (+score)
  jitter_wins[speaker|emo]   : best-of-N mein kaunsa speed-version kitni baar jeeta
  line_scores[speaker]       : kirdaar ki lines ka ausat judge score (kaun kamzor hai)
  emotion_seen[speaker]      : kirdaar zyada-tar kis bhaav mein bolta hai
  fixes[metric]              : kaunsa fix kitni baar kaam aaya / bekaar gaya

Ye file GitHub repo mein commit karo -> phone, Actions, har jagah wahi anubhav.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))
PATH = os.environ.get("ASTRA_MEMORY", os.path.join(ROOT, "memory", "experience.json"))


class Memory:
    def __init__(self, path=PATH):
        self.path = path
        self.d = {"params_best": {}, "jitter_wins": {}, "line_scores": {}, "emotion_seen": {}, "fixes": {}}
        try:
            with open(path, encoding="utf-8") as f:
                self.d.update(json.load(f))
        except Exception:
            pass   # nayi ya kharaab file: khaali anubhav se shuru, kabhi crash nahi
        # is session mein candidate-kram sthir rahe (warna har round alag nateeja = shor)
        self._order_snapshot = json.loads(json.dumps(self.d["jitter_wins"]))

    def save(self):
        os.makedirs(os.path.dirname(self.path), exist_ok=True)
        tmp = self.path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(self.d, f, ensure_ascii=False, indent=1)
        os.replace(tmp, self.path)

    # ---- params
    def best_params(self, profile="default"):
        e = self.d["params_best"].get(profile)
        return (e["params"], e["score"]) if e else (None, None)

    def offer_params(self, profile, params, score):
        cur = self.d["params_best"].get(profile)
        if not cur or score > cur["score"]:
            self.d["params_best"][profile] = {"params": params, "score": score}
            return True
        return False

    # ---- best-of-N
    def record_win(self, speaker, emotion, idx, score):
        k = f"{speaker}|{emotion}"
        w = self.d["jitter_wins"].setdefault(k, {})
        w[str(idx)] = w.get(str(idx), 0) + 1
        s = self.d["line_scores"].setdefault(speaker, [0.0, 0])
        s[0] += score
        s[1] += 1
        es = self.d["emotion_seen"].setdefault(speaker, {})
        es[emotion] = es.get(emotion, 0) + 1

    def candidate_order(self, speaker, emotion, n):
        """Jo version pehle zyada jeeta, use pehle banao (kam candidates mein bhi achha mile)."""
        w = self._order_snapshot.get(f"{speaker}|{emotion}", {})
        order = sorted(range(max(n, 6)), key=lambda i: -w.get(str(i), 0))
        return order[:n]

    def emotion_prior(self, speaker):
        es = self.d["emotion_seen"].get(speaker)
        if not es or sum(es.values()) < 5:
            return None
        top = max(es, key=es.get)
        return top if es[top] / sum(es.values()) > 0.6 and top != "normal" else None

    def weak_speakers(self, below=60):
        return [s for s, (tot, n) in self.d["line_scores"].items() if n and tot / n < below]

    # ---- fixes
    def record_fix(self, metric, helped):
        f = self.d["fixes"].setdefault(metric, [0, 0])
        f[0 if helped else 1] += 1

    def fix_trust(self, metric):
        """0..1: ye fix pehle kitna kaam aaya. Naya fix = 0.6 (thoda bharosa)."""
        good, bad = self.d["fixes"].get(metric, [0, 0])
        return (good + 1.2) / (good + bad + 2)
