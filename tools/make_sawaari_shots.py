#!/usr/bin/env python3
"""आखिरी सवारी — shot list (plus2 format)."""
import json
from pathlib import Path

R  = dict(name="रमेश", gender="m", age="adult", outfit="shirt_pants", top="#2e6fb5", bottom="#3e4a61",
          skin="#8c5838", hairStyle="short", mustache=True, expression="sad")
W  = dict(name="औरत", gender="f", age="adult", outfit="saree", top="#f4f4f0", skin="#cf9068",
          hairStyle="long", expression="neutral")
H  = dict(name="आदमी", gender="m", age="adult", outfit="kurta", top="#f1ede3", skin="#cf9068",
          hairStyle="short", mustache=True, expression="sad")
B  = dict(name="बेटी", gender="f", age="child", outfit="school_f", top="#f4f4f0", skin="#e2a982",
          hairStyle="pigtails", expression="smile")
C  = dict(name="चाचा", gender="m", age="elder", outfit="kurta", top="#e07b39", skin="#b0744e",
          hairStyle="bald_edge", glasses=True, expression="neutral")

AUTO = lambda x=560, y=680, d=-1: {"kind": "vehicle", "preset": "auto", "x": x, "y": y, "flip": d < 0}
WELL = lambda x=420, y=660: {"kind": "prop", "preset": "well", "x": x, "y": y}
BURNT = lambda x=820, y=660, k="burnt_house": {"kind": "building", "preset": k, "x": x, "y": y}
PIC = lambda x=760, y=560: {"kind": "prop", "preset": "picture", "x": x, "y": y}
RADIO = lambda x=520, y=650: {"kind": "prop", "preset": "radio", "x": x, "y": y}


def person(p, x, y, action="stand", dirn=1, toX=None, scale=1.0):
    d = dict(p); d.update(x=x, y=y, scale=scale, action=action, dir=dirn)
    if toX: d["toX"] = toX
    return d

SH = [
 # 1 — raat, bus stand
 (14, "shehar2", "night", "fog", "रात के ग्यारह बजे, बस स्टैंड खाली", [person(R, 420, 660, "stand", 1)], [], []),
 (12, "shehar2", "night", "fog", "रमेश मीटर बंद करता है, कमाई गिनता है", [person(R, 500, 660, "sit", 1)], [AUTO(560, 690, 1)], []),
 (12, "shehar2", "night", "fog", "स्कूल की फीस का हिसाब", [person(R, 480, 660, "think", 1)], [], []),
 # 2 — savari
 (13, "shehar2", "night", "fog", "बंद दुकान के साये में सफ़ेद साड़ी", [person(W, 760, 655, "stand", -1)], [], []),
 (12, "shehar2", "night", "fog", "औरत बिना चप्पल, नंगे पाँव", [person(W, 700, 660, "stand", -1), person(R, 380, 660, "stand", 1)], [], []),
 (14, "shehar2", "night", "fog", "रमेश पूछता है — कहाँ जाना है?", [person(R, 360, 660, "point", 1), person(W, 720, 655, "stand", -1)], [], []),
 (12, "shehar2", "night", "fog", "औरत बोलती है — पुरानी बस्ती, मकान सत्तावन", [person(W, 640, 655, "stand", -1)], [], []),
 (13, "shehar2", "night", "fog", "औरत अंदर बैठती है, ऑटो हिला भी नहीं", [person(W, 560, 655, "sit", -1), person(R, 300, 660, "stand", 1)], [AUTO(600, 690, 1)], []),
 # 3 — sadak
 (15, "gaon2", "night", "fog", "कस्बे से निकलते ही सड़क काली", [person(W, 620, 655, "sit", -1), person(R, 400, 660, "sit", 1)], [AUTO(560, 690, -1)], []),
 (13, "gaon2", "night", "fog", "खेत, टूटा डामर, तारे", [], [{"type": "cow", "x": 200, "y": 640, "action": "graze"}], []),
 (12, "gaon2", "night", "fog", "शीशे में औरत — हिल नहीं रही", [person(W, 620, 655, "sit", -1)], [AUTO(560, 690, -1)], []),
 (14, "gaon2", "night", "fog", "रमेश बात करने की कोशिश करता है", [person(R, 380, 660, "talk", 1), person(W, 760, 655, "stand", -1)], [], []),
 (12, "gaon2", "night", "fog", "औरत कहती है — मुझे देर हो गई", [person(W, 640, 655, "stand", -1)], [], []),
 (13, "gaon2", "night", "fog", "रेडियो पर भजन, औरत सिर हिलाती है — ना", [person(W, 600, 655, "sit", -1), person(R, 320, 660, "sit", 1)], [AUTO(560, 690, -1), RADIO(430, 645)], []),
 # 4 — kuan
 (14, "nala", "night", "fog", "पुरानी बस्ती का मोड़, टूटे खंभे", [], [], []),
 (13, "nala", "night", "fog", "सड़क किनारे बंद कुआँ, ताले के साथ", [], [WELL(430, 665), AUTO(880, 690, -1)], [{"type": "torch", "x": 420, "y": 600}]),
 (12, "nala", "night", "fog", "आधी दीवार, जली खिड़की, सूखा पीपल", [], [BURNT(820, 660), {"type": "crow", "x": 900, "y": 380}], []),
 (13, "nala", "night", "fog", "औरत उतरती है — किराया माँगता है रमेश", [person(W, 620, 660, "stand", -1), person(R, 340, 660, "reach", 1)], [], []),
 (14, "nala", "night", "fog", "हथेली में चाँदी के पुराने सिक्के", [person(W, 600, 660, "reach", -1)], [], [{"type": "torch", "x": 480, "y": 600}]),
 (12, "nala", "night", "fog", "औरत कहती है — माँ की तस्वीर ले आऊँ", [person(W, 660, 660, "walk", -1, 1000)], [], []),
 # 5 — intezaar
 (14, "nala", "night", "fog", "एक मिनट, दो मिनट, पाँच मिनट", [person(R, 420, 660, "stand", 1)], [], []),
 (12, "nala", "night", "fog", "हॉर्न की आवाज़ दूर तक जाती है, लौटती नहीं", [person(R, 420, 660, "shiver", 1)], [], []),
 (13, "nala", "night", "fog", "जली हुई दीवार, खुला आँगन, जला पलंग", [], [BURNT(800, 660, "ruined_house"), BURNT(400, 665, "burnt_house")], [{"type": "torch", "x": 380, "y": 600}]),
 (12, "nala", "night", "fog", "ज़मीन पर ईंटें, कोई पैरों के निशान नहीं", [person(R, 500, 660, "walk", 1, 800)], [], []),
 (14, "room", "night", "clear", "दीवार पर टँगी शादी की तस्वीर", [], [PIC(760, 555)], [{"type": "diyas", "x": 640, "y": 650, "count": 3}]),
 (13, "room", "night", "clear", "दुल्हन सफ़ेद साड़ी में — वही चेहरा", [person(W, 640, 655, "stand", -1)], [], []),
 (15, "room", "night", "clear", "तारीख़ — 14 दिसंबर 1998", [person(R, 400, 660, "surprise", 1)], [PIC(760, 555)], []),
 (12, "room", "night", "clear", "जेब के सिक्कों पर वही साल", [person(R, 440, 660, "reach", 1)], [], []),
 # 6 — wapsi
 (13, "gaon2", "night", "storm", "रमेश भागता है, ऑटो स्टार्ट नहीं होता", [person(R, 520, 660, "run", -1, 200)], [], []),
 (12, "gaon2", "night", "storm", "तीसरी बार, चौथी बार में गाड़ी चलती है", [], [{"type": "car", "x": 640, "y": 660, "action": "stand"}], []),
 (14, "room", "night", "clear", "घर पहुँचकर बेटी के पास बैठ जाता है", [person(R, 460, 660, "sit_ground", 1), person(B, 700, 655, "sleep", -1)], [], []),
 (13, "room", "day", "clear", "सुबह ऑटो साफ़ करता है", [person(R, 480, 660, "stand", 1)], [], []),
 (12, "room", "day", "clear", "पिछली सीट पर बारीक सफ़ेद राख", [person(R, 560, 660, "reach", 1)], [], []),
 # 7 — agli raat
 (14, "shehar2", "night", "fog", "अगली रात फिर देर हो गई", [person(R, 460, 660, "stand", 1)], [], []),
 (13, "shehar2", "night", "fog", "सफ़ेद कुर्ता, हाथ में बैग — अजनबी", [person(H, 720, 660, "stand", -1), person(R, 360, 660, "stand", 1)], [], []),
 (12, "shehar2", "night", "fog", "वही आवाज़ का धीमापन", [person(H, 660, 660, "talk", -1)], [], []),
 (14, "shehar2", "night", "fog", "आदमी कहता है — मैं उसका पति हूँ", [person(H, 640, 660, "stand", -1), person(R, 340, 660, "surprise", 1)], [], []),
 # 8 — sattavan
 (13, "nala", "night", "fog", "वही मोड़, वही कुआँ, वही जली दीवार", [person(H, 620, 660, "walk", -1, 950), person(R, 340, 660, "stand", 1)], [], []),
 (14, "nala", "night", "fog", "आदमी कहता है — वो बाहर निकलने की कोशिश कर रही थी", [person(H, 600, 660, "cry", -1)], [], [{"type": "torch", "x": 400, "y": 600}]),
 (13, "nala", "night", "fog", "दस मिनट बाद लौटता है — हाथ में जली तस्वीर", [person(H, 640, 660, "reach", -1), person(R, 360, 660, "stand", 1)], [], []),
 (12, "nala", "night", "fog", "रमेश पहली बार झूठ बोलता है — नहीं देखा", [person(R, 480, 660, "stand", 1)], [], []),
 (13, "nala", "night", "fog", "किराया नहीं लेता — आज गाड़ी खाली है", [person(R, 420, 660, "wave", 1), person(H, 760, 660, "walk", -1, 1150)], [], []),
 (14, "nala", "night", "fog", "शीशे में पिछली सीट पर सफ़ेद राख", [person(R, 500, 660, "surprise", 1)], [], []),
 (13, "nala", "night", "fog", "छत पर जला काग़ज़ — धन्यवाद", [person(R, 520, 660, "surprise", 1)], [], []),
 # 9 — subah
 (14, "shehar2", "day", "clear", "सुबह ऑटो धोता है, बेटी को स्कूल छोड़ता है", [person(R, 420, 660, "walk", 1, 800), person(B, 760, 655, "walk", 1, 1050)], [], []),
 (13, "shehar2", "day", "clear", "चाचा से कहता है — रात की ड्यूटी नहीं चाहिए", [person(R, 400, 660, "talk", 1), person(C, 760, 660, "stand", -1)], [], []),
 (14, "shehar2", "day", "clear", "कमाई कम, पर घर वक़्त पर", [person(R, 500, 660, "walk", -1, 250)], [], []),
 (15, "gaon2", "evening", "clear", "कभी-कभी सड़क किनारे कोई औरत दिखती है", [person(W, 820, 655, "stand", -1), person(R, 400, 660, "stand", 1)], [], []),
 (13, "room", "evening", "clear", "बेटी पूछती है — रात में गाड़ी क्यों नहीं चलाते?", [person(B, 600, 655, "point", -1), person(R, 380, 660, "sit", 1)], [], []),
 (14, "room", "evening", "clear", "रमेश कहता है — कुछ लोग सिर्फ़ एक बार छोड़ने चाहिए", [person(R, 460, 660, "talk", 1)], [], []),
 (13, "room", "evening", "clear", "बेटी हँसती है, और यही काफ़ी है", [person(B, 640, 655, "laugh", -1), person(R, 380, 660, "stand", 1)], [], []),
]

def build():
    shots, t = [], 0.0
    for i, (dur, world, time, wx, desc, cast, objects, effects) in enumerate(SH):
        # bheed: kahani me sirf 2-3 log — bus stand par thodi, kahin nahi
        crowd = 3 if world == "shehar2" and i < 8 else (1 if world == "shehar2" else 0)
        shots.append(dict(id=i + 1, start=round(t, 1), dur=dur, world=world, time=time,
                          weather=wx, desc=desc, cast=cast, objects=objects,
                          effects=effects, crowd=crowd, traffic=(1 if world == "shehar2" else 0)))
        t += dur
    return {"total": round(t, 1), "shots": shots}

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("make_sawaari_shots.py: आखिरी सवारी — shot list (plus2 format).")
        _s.exit(0)

    import os
    d = build()
    # audio ki lambai par scale karo (aakhiri sawaari.mp3 = 589s)
    target = float(os.environ.get("TARGET", "589"))
    k = target / d["total"]
    t = 0.0
    for sh in d["shots"]:
        sh["dur"] = max(4, round(sh["dur"] * k))
        sh["start"] = round(t, 1); t += sh["dur"]
    d["total"] = round(t, 1)
    Path("stories/sawaari-shots.json").write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"shots: {len(d['shots'])} | total: {d['total']}s")
