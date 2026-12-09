"""
director.py — system ka 'dimaag' jo kahani padh kar samajhta hai ki kaise bolna hai.

Ek source par bharosa nahi. Kai source milkar faisla lete hain (ensemble), aur ek fail ho
to baaki chalte rehte hain:

  1. LIKHA TAG       : (dar, gussa...) — lekhak ki baat sabse upar, kabhi nahi badli jaati
  2. SHABD-KOSH      : Hindi/Hinglish shabd -> bhaav (bachao, bhaago = darr; chup, dafa = gussa...)
  3. VIRAAM-CHINH    : ! ? ... ka matlab (tezi, sawaal, hichkichahat)
  4. SANDARBH        : pichhli line ka bhaav (darr ek line mein khatam nahi hota) + scene ka mood
  5. LLM (optional)  : agar ASTRA_LLM_URL set hai (apna local llama.cpp server ya koi bhi
                       OpenAI-jaisa endpoint). Na ho / fail ho to chupchaap baaki sources.
  6. ANUBHAV (memory): pichhle renders mein kya jeeta (brain/memory.py)

Har faisle ke saath 'kyon' bhi save hota hai (votes), taaki galti ho to pata chale kis source ne ki.

Aur:
  phrases()   : line ko saans/ruk ke tukdon mein todna + har tukde ka sur (sawaal/vismay/...)
  lint()      : render se PEHLE kahani jaanchna (galat SFX, jagah, kirdaar) — beech mein crash nahi
  auto_cast() : jis kirdaar ki aawaz nahi bani, use apne aap alag aawaz dena
"""
import hashlib
import re

from . import llm

# ---------------------------------------------------------------- shabd-kosh
# (shabd/tukda, bhaav, wazan). Devanagari aur Roman dono.
LEXICON = [
    # darr
    ("बचाओ", "scared", 3), ("बचा", "scared", 2), ("भागो", "scared", 3), ("भाग", "scared", 1.5),
    ("डर", "scared", 2), ("डरो", "scared", 1), ("कौन है", "scared", 2), ("कौन", "scared", 0.8),
    ("आह", "scared", 1.5), ("चीख", "scared", 2), ("काँप", "scared", 2), ("मत मारो", "scared", 3),
    ("छोड़ दो", "scared", 2.5), ("प्लीज़", "scared", 1), ("कोई है", "scared", 2), ("भूत", "scared", 2),
    ("bachao", "scared", 3), ("bhago", "scared", 3), ("dar", "scared", 1.5), ("kaun hai", "scared", 2),
    # gussa
    ("चुप", "angry", 2.5), ("दफा", "angry", 3), ("दूर रहो", "angry", 2.5), ("मार डालूँगा", "angry", 3),
    ("हिम्मत", "angry", 1.5), ("कमीने", "angry", 3), ("बर्बाद", "angry", 2), ("खबरदार", "angry", 3),
    ("निकल", "angry", 1.5), ("बदला", "angry", 2), ("chup", "angry", 2.5), ("khabardar", "angry", 3),
    # dukh
    ("रो", "sad", 1), ("आँसू", "sad", 2.5), ("माफ", "sad", 1.5), ("अकेला", "sad", 2), ("अकेली", "sad", 2),
    ("मर गया", "sad", 3), ("मर गई", "sad", 3), ("आँखें खोलो", "sad", 3), ("क्यों", "sad", 0.7),
    ("याद", "sad", 1), ("खो दिया", "sad", 3), ("दर्द", "sad", 2), ("ro", "sad", 0.5),
    # rahasya
    ("सदियों", "mysterious", 2.5), ("रहस्य", "mysterious", 2.5), ("राज़", "mysterious", 2),
    ("अमावस", "mysterious", 2), ("छाया", "mysterious", 1.5), ("प्यासा", "mysterious", 2),
    ("अंधेरा", "mysterious", 1.5), ("अँधेरे", "mysterious", 1.5), ("श्राप", "mysterious", 2.5),
    # kamzor
    ("साँस", "weak", 1.5), ("पानी", "weak", 1), ("मैं ठीक", "weak", 1.5), ("बस...", "weak", 1),
    # khushi
    ("हाहा", "happy", 2), ("वाह", "happy", 2.5), ("खुश", "happy", 2.5), ("बधाई", "happy", 3),
    ("शाबाश", "happy", 3), ("मज़ा", "happy", 2), ("जीत", "happy", 1.5),
    # dushtta
    ("हा हा हा", "evil_laugh", 3), ("मेरा है", "evil_laugh", 2), ("गुलाम", "evil_laugh", 2),
    ("मेरे जैसा", "evil_laugh", 2), ("कोई नहीं बचेगा", "evil_laugh", 3),
]

# kirdaar ke 'type' se halka jhukaav (naam mein ye shabd ho)
ROLE_BIAS = {"VAMP": "mysterious", "RAKT": "mysterious", "PISH": "mysterious", "BHOOT": "mysterious",
             "VILLAIN": "evil_laugh", "BABA": "weak", "DADI": "weak", "DADA": "weak"}


def lexicon_votes(text):
    votes = {}
    low = text.lower()
    for word, emo, w in LEXICON:
        if word in text or word in low:
            votes[emo] = votes.get(emo, 0) + w
    return votes


def punctuation_votes(text):
    v = {}
    ex = text.count("!")
    if ex:
        v["shout" if ex >= 2 else "angry"] = 0.8 * ex
        v["scared"] = v.get("scared", 0) + 0.5 * ex
    if "?!" in text or "!?" in text:
        v["scared"] = v.get("scared", 0) + 1.5
    if text.count("...") + text.count("…") >= 2:
        v["weak"] = v.get("weak", 0) + 0.8
        v["mysterious"] = v.get("mysterious", 0) + 0.6
    return v


def intensity_of(text, votes_total):
    ex = text.count("!")
    base = 0.45 + 0.12 * min(3, ex) + 0.05 * min(4, votes_total)
    if text.count("...") >= 2:
        base += 0.05
    return round(min(1.0, base), 2)


def decide(line, prev=None, scene_mood=None, use_llm=True, memory=None):
    """
    Ek line ka bhaav + intensity. Returns dict:
      {emotion, intensity, source, votes}
    Likha tag (normal ke alawa) hamesha jeetta hai.
    """
    text = line["text"]
    if line.get("emotion", "normal") != "normal":
        votes = lexicon_votes(text)
        return {"emotion": line["emotion"], "intensity": intensity_of(text, sum(votes.values())),
                "source": "tag", "votes": votes}
    votes = {}
    for src in (lexicon_votes(text), punctuation_votes(text)):
        for k, v in src.items():
            votes[k] = votes.get(k, 0) + v
    for key, emo in ROLE_BIAS.items():
        if key in line.get("speaker", ""):
            votes[emo] = votes.get(emo, 0) + 0.8
    if prev and prev.get("emotion") not in (None, "normal"):          # bhaav chalta rehta hai
        votes[prev["emotion"]] = votes.get(prev["emotion"], 0) + 0.6
    if scene_mood:
        votes[scene_mood] = votes.get(scene_mood, 0) + 0.4
    sources = ["lexicon"]
    if use_llm:
        lv = llm.classify(text, line.get("speaker", ""))
        if lv:
            votes[lv["emotion"]] = votes.get(lv["emotion"], 0) + 2.5 * lv.get("confidence", 0.7)
            sources.append("llm")
    if memory is not None:
        mb = memory.emotion_prior(line.get("speaker", ""))
        if mb:
            votes[mb] = votes.get(mb, 0) + 0.3
            sources.append("memory")
    if not votes or max(votes.values()) < 1.2:
        return {"emotion": "normal", "intensity": intensity_of(text, 0), "source": "+".join(sources),
                "votes": votes}
    emo = max(votes, key=votes.get)
    inten = intensity_of(text, votes[emo])
    if is_narrator(line.get("speaker", "")):
        # sutradhaar kirdaar ka bhaav 'jeeta' nahi, sirf rang leta hai: halka aur kahani-wala
        emo = NARRATOR_MAP.get(emo, emo)
        inten = round(inten * 0.6, 2)
    return {"emotion": emo, "intensity": inten, "source": "+".join(sources),
            "votes": {k: round(v, 2) for k, v in votes.items()}}


NARRATOR_NAMES = ("NARRATOR", "SUTRADHAR", "KATHAKAR", "VAACHAK")
NARRATOR_MAP = {"weak": "sad", "shout": "scared", "angry": "mysterious", "evil_laugh": "mysterious"}


def is_narrator(name):
    return any(n in name.upper() for n in NARRATOR_NAMES)


# ---------------------------------------------------------------- phrases
PAUSE_AFTER = {"...": 0.42, "…": 0.42, ",": 0.16, "।": 0.28, ".": 0.28, "?": 0.24, "!": 0.22,
               ";": 0.2, "—": 0.25, "-": 0.12}
EMO_PAUSE = {"scared": 0.7, "angry": 0.8, "shout": 0.7, "sad": 1.35, "weak": 1.5, "mysterious": 1.3}


def phrases(text, emotion="normal"):
    """
    'कौन है?! सामने आओ!' -> [{text:'कौन है?!', contour:'question', pause_after:..}, {...}]
    Har tukda alag TTS hota hai -> asli ruk, aur har tukde ka apna sur.
    """
    parts = re.findall(r"[^,।.!?…;—]+(?:\.\.\.|…|[,।.!?;—]+)?", text)
    parts = [p.strip() for p in parts if p.strip() and re.search(r"[\wऀ-ॿ]", p)]
    if not parts:
        return [{"text": text, "contour": "statement", "pause_after": 0.0, "breath_before": False}]
    # bahut chhote tukde (1 shabd + comma) agle se jodo, warna aawaz tukdon mein toot-ti hai
    merged = []
    for p in parts:
        if merged and len(merged[-1]["text"].split()) <= 1 and merged[-1]["text"].endswith(","):
            merged[-1]["text"] += " " + p
        else:
            merged.append({"text": p})
    out = []
    scale = EMO_PAUSE.get(emotion, 1.0)
    for i, ph in enumerate(merged):
        t = ph["text"]
        end = re.search(r"(\.\.\.|…|\?!|!\?|[,।.!?;—])$", t)
        mark = end.group(1) if end else ""
        if "?" in mark:
            contour = "question"
        elif "!" in mark:
            contour = "exclaim"
        elif mark in ("...", "…"):
            contour = "trail"
        else:
            contour = "statement"
        pause = 0.0 if i == len(merged) - 1 else PAUSE_AFTER.get(mark[-1:] if mark not in ("...", "…") else mark, 0.15) * scale
        breath = i > 0 and (merged[i - 1]["text"].endswith(("...", "…")) or
                            (len(" ".join(x["text"] for x in merged[:i]).split()) >= 12 and pause >= 0.25))
        out.append({"text": t, "contour": contour, "pause_after": round(pause, 2), "breath_before": breath})
    return out


# ---------------------------------------------------------------- lint
def lint(events, voices, locations, sfx_known):
    """Render se pehle kahani ki jaanch. Returns (errors, warnings). Errors hon to render ruke."""
    errors, warns = [], []
    seen_scene = False
    for ev in events:
        n = ev.get("src", "?")
        if ev["type"] == "scene":
            seen_scene = True
            if ev["location"] not in locations:
                warns.append(f"line {n}: jagah '{ev['location']}' locations.yaml mein nahi (default lagegi)")
        elif ev["type"] == "line":
            if ev["speaker"] not in voices:
                warns.append(f"line {n}: {ev['speaker']} ki aawaz nahi bani — auto-cast alag aawaz dega")
            if len(ev["text"].split()) > 40:
                warns.append(f"line {n}: bahut lambi line ({len(ev['text'].split())} shabd), tod do to behtar")
            if ev.get("overlap", 0) > 1.5:
                warns.append(f"line {n}: overlap {ev['overlap']}s bahut zyada hai")
        elif ev["type"] == "sfx":
            if not sfx_known(ev["name"]):
                warns.append(f"line {n}: SFX '{ev['name']}' nahi mila — chhod diya jaayega")
        elif ev["type"] in ("amb", "music"):
            for nm in ev["names"]:
                if not sfx_known(nm):
                    warns.append(f"line {n}: bed '{nm}' nahi mila — chhod diya jaayega")
    if not seen_scene:
        warns.append("koi @scene nahi — 'default' jagah lagegi")
    if not any(e["type"] == "line" for e in events):
        errors.append("kahani mein ek bhi dialogue nahi")
    return errors, warns


# ---------------------------------------------------------------- auto cast
FEMALE_HINTS = ("A", "I", "EE", "MAA", "DADI", "NANI", "RANI", "DEVI", "BEHEN", "DIDI")
MALE_EXCEPT = ("BABA", "DADA", "NANA", "RAJA", "KHAN", "SHARMA", "VERMA", "RAJA")


def guess_gender(name):
    n = name.upper()
    if any(n.startswith(m) or n.endswith(m) for m in MALE_EXCEPT):
        return "male"
    return "female" if n.endswith(FEMALE_HINTS) else "male"


def auto_cast(speaker, existing, engine="kokoro"):
    """
    Jis kirdaar ka card nahi, use naam se tay (deterministic) par baaki sab se alag aawaz.
    Ek hi naam = har baar wahi aawaz.
    """
    h = int(hashlib.md5(speaker.encode()).hexdigest()[:8], 16)
    female = guess_gender(speaker) == "female"
    used = [(v.get("pitch", 0), v.get("formant", 1.0)) for v in existing.values()]
    best, best_d = None, -1
    for k in range(24):                         # 24 ummeedwar, sabse door wala
        hh = (h + k * 2654435761) & 0xFFFFFFFF
        p = ((hh % 1000) / 1000) * (4.0 if female else 4.5) + (-0.5 if female else -4.0)
        f = 0.98 + ((hh >> 10) % 1000) / 1000 * 0.18 if female else 0.86 + ((hh >> 10) % 1000) / 1000 * 0.16
        d = min([abs(p - a) / 3 + abs(f - b) / 0.1 for a, b in used] or [9])
        if d > best_d:
            best, best_d = (round(p, 2), round(f, 3), hh), d
    p, f, hh = best
    if engine == "kokoro":
        a, b = (("hf_alpha", "hf_beta") if female else ("hm_omega", "hm_psi"))
        w = 0.3 + (hh % 40) / 100
        voice = {"engine": "kokoro", "kokoro_voice": f"{a}*{w:.2f}+{b}*{1-w:.2f}"}
    else:
        voice = {"engine": engine}
    voice.update({"pitch": p, "formant": f, "seed": hh % 9973, "auto": True,
                  "speaker": "Divya" if female else "Rohit",
                  "description": "is clear and natural", "dummy_f0": 210 + p * 8 if female else 120 + p * 8})
    return voice
