#!/usr/bin/env python3
"""MODULE 5 + 6 — line se ACTION aur EMOTION nikalo, poori cinematic timeline banao.

Har shot me: kaun, kya kar raha, chehre par kya bhav, camera, environment, continuity.
"""
import json, sys
from pathlib import Path

# ---- shabd -> engine ka action (plus/core/actions.js ke naam) ----
ACT = [
    # --- sabse pehle: tez/zaroori harkat ---
    (("भाग", "दौड़"), "run"),
    (("कूद", "उछल"), "jump"),
    (("गिर", "गिरा", "गिर पड़ा"), "fall"),
    (("रुक गया", "जम गया", "ठिठक"), "shiver"),
    (("काँप", "कांप", "ठंड लग"), "shiver"),

    # --- baithna / letna ---
    (("लेट गया", "लेटा", "लेट गई"), "lie"),
    (("सो गया", "सोई", "नींद"), "sleep"),
    (("ज़मीन पर बैठ", "जमीन पर बैठ", "फर्श पर बैठ"), "sit_ground"),
    (("बैठा", "बैठ गया", "बैठी"), "sit"),
    (("घुटने", "घुटनों"), "kneel"),

    # --- sharir ---
    (("उठा", "खड़ा हुआ", "खड़ी हो"), "stand"),
    (("झुका", "झुक"), "bend"),
    (("अंगड़ाई", "तान कर"), "stretch"),
    (("उठाया", "बोझ", "थैला उठा"), "carry"),

    # --- haath ---
    (("दरवाज़ा खोल", "खोला", "खोलने"), "point"),
    (("हाथ बढ़ा", "हाथ रखा", "छुआ", "हैंडल", "हाथ खींच"), "point"),
    (("हाथ हिला", "अलविदा"), "wave"),
    (("ताली",), "clap"),
    (("नमस्ते", "प्रणाम", "चरण"), "namaste"),
    (("प्रार्थना", "भगवान", "माथा टेक"), "pray"),
    (("सलाम", "सलूट"), "salute"),
    (("फेंका", "फेंक"), "throw"),
    (("मुक्का", "घूंसा"), "punch"),
    (("लात",), "kick"),
    (("कंधे", "कमर पर हाथ"), "hips"),

    # --- bhav ka sharir ---
    (("रोया", "रोने", "आँसू", "आंसू"), "cry"),
    (("गुस्सा", "चिल्लाया", "भड़क"), "angry"),
    (("मुस्कुरा", "हँस", "हंस"), "laugh"),
    (("नाच", "थिरक"), "dance"),
    (("भांगड़ा", "भंगड़ा"), "bhangra"),
    (("खुशी से", "जश्न"), "cheer"),

    # --- roz ka kaam ---
    (("फोन", "मोबाइल"), "phone"),
    (("खाया", "चाय", "रोटी", "पानी पी"), "eat"),
    (("सोचा", "याद आई", "याद आया", "याद किया"), "think"),
    (("हाँफ", "हांफ"), "bend"),
    (("देखा", "देखने", "नज़र", "नजर", "निहारा"), "think"),   # dekhna = sochne jaisa
    (("सिर हिला", "सिर उठा"), "point"),
]

# ---- shabd -> chehre ka bhav ----
EMO = [
    (("डर", "भय", "काँप", "कांप", "जम गया", "दहशत", "खौफ"), "scared"),
    (("आश्चर्य", "हैरान", "चौंक"), "surprise"),
    (("गुस्सा", "क्रोध"), "angry"),
    (("दुख", "रो", "उदास"), "sad"),
    (("हँस", "मुस्कुरा", "खुश"), "happy"),
    (("सोच", "उलझन", "समझ नहीं"), "neutral"),
]

CAM = [
    (("दरवाज़ा", "दरवाज़े", "हैंडल"), "medium — darwaza"),
    (("आईना",), "close-up — aaina"),
    (("चेहरा", "आँख", "आंख"), "close-up — chehra"),
    (("खिड़की",), "medium — khidki"),
    (("सीढ़ी", "गलियारा"), "wide — seedhi"),
    (("दस्तक", "खटखट"), "close-up — darwaza (dastak)"),
    (("भाग", "दौड़"), "tracking — bhaagta hua"),
    (("बारिश", "बरसात"), "wide — bahar baarish"),
]

# kahani ka act -> base bhav (poori kahani suspense hai, isliye neutral nahi)
BASE_EMO = [
    (0, 12, "neutral"),     # bahar, luj — thoda tense
    (13, 24, "neutral"),    # seedhi, kamra dekhna
    (25, 44, "scared"),     # dastak
    (45, 49, "scared"),     # bhoot ki awaaz
    (50, 58, "surprise"),   # aaina
    (59, 69, "scared"),     # bhaag kar counter
    (70, 76, "surprise"),   # aakhir
]


def base_emotion(line):
    for a, b, e in BASE_EMO:
        if a <= line <= b:
            return e
    return "neutral"


# STAGING — kahani me kirdaar kahan khada hoga (yahi asli kami thi: woh beech me hi khada rehta tha)
# room ka darwaza x≈1065 par hai (backdrop me), khidki x≈250
STAGE = [
    # ANDAR — malik counter ke PEECHE baithta hai, aane wala darwaze par khada
    (("काउंटर पर", "रजिस्टर", "बूढ़े ने रजिस्टर"), 700),
    (("दरवाज़े तक", "दरवाज़े के पास", "हैंडल", "दरवाज़ा खोल"), 975),
    (("खिड़की", "खिड़की खोली"), 300),
    (("आईने", "आईना"), 720),
    (("बिस्तर", "लेट गया", "लेटा", "पलंग"), 520),
    (("काउंटर", "रजिस्टर"), 700),
]

# DASTAK — jis line me dastak ho, us waqt darwaza hile
KNOCK = ("दस्तक", "खटखट", "खटके")
OPEN_WORDS = ("दरवाज़ा खोल", "खोला", "खुला", "खोल दिया")


# DISHA — kirdaar kis taraf munh karega (kahani se, screen position se nahi)
# room: darwaza 1065, khidki 250, aaina 720, bistar 520
FACE = [
    (("दरवाज़", "दस्तक", "खटखट", "हैंडल", "कौन है"), 1065),
    (("खिड़की", "बाहर"), 250),
    (("आईने", "आईना"), 720),
    (("बिस्तर", "लेट"), 520),
]


def face_x(text, x):
    """Kirdaar ko kis taraf dekhna hai — apni jagah se door/khidki/bande ki taraf."""
    for keys, tx in FACE:
        if any(k in text for k in keys):
            return tx
    return None


def stage_x(text):
    for keys, x in STAGE:
        if any(k in text for k in keys):
            return x
    return None


def pick(text, table, default):
    for keys, val in table:
        if any(k in text for k in keys):
            return val
    return default

def main(src, out):
    d = json.loads(Path(src).read_text(encoding="utf-8"))
    prev = None
    carry_a = None
    carry_e = None
    cam_used = {}
    cur_x = 300          # kirdaar abhi kahan hai (shot se shot track)
    cur_face = None      # kis taraf munh hai — yaad rehta hai
    place_props = {}     # jagah -> wahan ki cheezein (ek baar aayi to rehti hain)
    prev_z = None        # pichhle shot ka zoom — do shot kabhi same na hon
    pending = None       # pahuncha nahi — agle shot me chalna baaki hai
    for i, sh in enumerate(d["shots"]):
        text = sh.get("desc", "")
        act = pick(text, ACT, None)
        emo = pick(text, EMO, None)

        for c in sh.get("cast", []):
            # action: line se, warna pichhle shot se (continuity)
            if act:
                c["action"] = act
                carry_a = act
            elif prev and prev.get("cast") and carry_a:
                c["action"] = carry_a          # sirf ek shot aage
                carry_a = None
            else:
                # koi action word nahi — NATURAL idle (frozen stand nahi)
                # deterministic rotation, taaki har render me same rahe
                IDLE = ["stand", "think", "hips", "stand", "point", "bend", "stand", "think"]
                c["action"] = IDLE[(sh.get("id", 0) * 7 + len(c.get("name", ""))) % len(IDLE)]
                c["idle"] = True
            # emotion: line se, warna pichhla
            if emo:
                c["expression"] = emo
                carry_e = emo
            elif prev and prev.get("cast") and carry_e:
                c["expression"] = carry_e      # sirf ek shot aage
                carry_e = None
            else:
                # line ka koi bhav nahi — act ka base bhav (suspense kahani)
                c["expression"] = base_emotion(sh.get("line", 0))

        # letne/sone par palang chahiye — warna hawa me leta dikhta hai
        if any(c.get("action") in ("lie", "sleep") for c in sh.get("cast", [])):
            have = {(o.get("kind"), o.get("preset")) for o in sh.get("objects", [])}
            if ("prop", "charpai") not in have:
                sh.setdefault("objects", []).append(
                    {"kind": "prop", "preset": "charpai", "x": 560, "y": 660})

        # STAGING — kirdaar ko sahi jagah bhejo
        tx = stage_x(text)
        # pichhle shot me pahuncha nahi? to pehle wahan chalo
        if pending is not None and tx is None and sh.get("world") == "room":
            tx = pending
        # darwaze ka x world ke hisaab se (bahar lodge ka darwaza 640, andar 975)
        if tx is not None and sh.get("world") == "lodge_bahar":
            tx = 640
        if tx is not None and sh.get("world") in ("room", "lodge_andar", "lodge_bahar"):
            for c in sh.get("cast", []):
                prev_x = cur_x
                # jagah badli hai to CHAL kar jaye (teleport nahi)
                if abs(tx - prev_x) > 60:
                    c["action"] = "walk"
                    c["from_x"] = prev_x
                    c["x"] = prev_x          # chalo wahan se
                    # PHYSICS: itne waqt me kitna chal sakta hai
                    # speed = step_speed_from_height(height) m/s, ppm = ~135 px/m
                    h = c.get("heightM", 1.65)
                    spd_ms = 1.1 + 0.22 * (h - 1.55)
                    px_per_s = spd_ms * 135.0
                    reach = px_per_s * float(sh.get("dur", 2.0))
                    delta = tx - prev_x
                    step = max(-reach, min(reach, delta))
                    c["toX"] = round(prev_x + step)
                    c["walkTo"] = tx
                    # bacha hua raasta agle shot me
                    cur_x = round(prev_x + step)
                    # pahuncha ya nahi
                    pending = tx if abs(cur_x - tx) > 20 else None
                else:
                    c["x"] = tx
                    cur_x = tx
                    pending = None

        # DASTAK — darwaza object + us waqt hilna
        # (darwaze ke paas gaya ho to bhi darwaza dikhna chahiye)
        near_door = tx is not None and tx >= 900
        is_out = sh.get("world") == "lodge_bahar"
        if (is_out or any(k in text for k in KNOCK) or near_door) and sh.get("world") in ("room", "lodge_bahar"):
            have = {(o.get("kind"), o.get("preset")) for o in sh.get("objects", [])}
            if ("prop", "door") not in have:
                # bahar darwaza lodge ke beech me hota hai, kamre me daayein
                # SIZE: asli darwaza ~2.1m, lodge 9.5m -> 22%. (pehle 97% tha — bahut bada)
                if sh.get("world") == "lodge_bahar":
                    dx, dw, dh, dy = 640, 46, 82, 470
                else:
                    dx, dw, dh, dy = 1065, 170, 312, 462
                sh.setdefault("objects", []).append(
                    {"kind": "prop", "preset": "door", "x": dx, "y": dy, "w": dw, "h": dh,
                     "knock": 1.0 if any(k in text for k in KNOCK) else 0.0,
                     "open": 1.0 if any(k in text for k in OPEN_WORDS) else 0.0})
            else:
                for o in sh["objects"]:
                    if o.get("preset") == "door":
                        o["knock"] = 1.0

        # staging word na ho to kirdaar wahin rahe jahan tha (teleport wapas nahi)
        if tx is None and sh.get("world") == "room":
            for c in sh.get("cast", []):
                c["x"] = cur_x

        # DISHA — munh us taraf jahan dekh raha hai (yahi asli kami thi)
        # ek baar mud gaya to wahi rehta hai jab tak kahani kuch aur na kahe
        fx = face_x(text, 0)
        if fx is not None:
            cur_face = fx
        if cur_face is not None and sh.get("world") == "room":
            for c in sh.get("cast", []):
                c["faceAt"] = cur_face

        # LODGE ANDAR — malik counter ke peeche, aane wala darwaze ki taraf
        if sh.get("world") == "lodge_andar":
            SIT = {"बूढ़ा": 700, "विनोद": 250}
            for c in sh.get("cast", []):
                if c.get("name") in SIT:
                    c["x"] = SIT[c["name"]]
                    c["faceAt"] = 700 if c["name"] == "विनोद" else 250

        # cur_x ko hamesha update karo (chahe staging word na ho)
        if sh.get("cast"):
            c0 = sh["cast"][0]
            # toX = is shot ke ANT me kahan pahuncha (walkTo target nahi)
            if c0.get("toX") is not None:
                cur_x = c0["toX"]
            elif c0.get("x") is not None:
                cur_x = c0["x"]

        # PROP CONTINUITY — ek jagah ki cheezein wahan rehti hain
        # (Arjun: "kamre mein jo chijen dikh rahi hain vah dusre frame mein bhi honi chahiye")
        w = sh.get("world", "")
        keep = place_props.setdefault(w, {})
        # bahar ghar ke andar ki cheezein nahi (frame/table/mirror/charpai/radio)
        if w != "room":
            for k in [k for k in keep if k[0] == "prop" and k[1] not in ("door", "street_lamp", "fence")]:
                keep.pop(k, None)
        for o in sh.get("objects", []):
            k = (o.get("kind"), o.get("preset"))
            keep[k] = dict(o)                 # naya ya update
        # door sirf tab jab us shot me dastak/paas ho (warna har shot me darwaza na dikhe)
        out_objs = []
        for k, o in keep.items():
            if k == ("prop", "door") and sh.get("world") not in ("room", "lodge_bahar"):
                continue
            out_objs.append(dict(o))
        # is shot ke apne naye objects bhi jodo (filter se PEHLE)
        for o in sh.get("objects", []):
            if not any((p2.get("kind"), p2.get("preset")) == (o.get("kind"), o.get("preset")) for p2 in out_objs):
                out_objs.append(dict(o))

        # BAHAR sirf bahar ki cheezein (ghar ke andar ka frame/table/mirror nahi)
        if w != "room":
            BAHAR_OK = {"door", "street_lamp", "fence", "well", "tree_dead"}
            out_objs = [o for o in out_objs
                        if o.get("kind") != "prop" or o.get("preset") in BAHAR_OK]
            keep = {k: v for k, v in keep.items()
                    if k[0] != "prop" or k[1] in BAHAR_OK}
            place_props[w] = keep

        # RASTA KHALI — kirdaar furniture ke aar-paar se nahi guzrega
        # room me chalne ki lane x=450..1000 hai; prop usse hat kar, peeche (y kam)
        if sh.get("world") == "room":
            LEFT = [140, 250, 350]        # khidki ki taraf
            RIGHT = [1150, 1230]
            li = ri = 0
            for o in out_objs:
                if o.get("kind") != "prop" or o.get("preset") == "door":
                    continue
                ox = o.get("x", 700)
                if 450 <= ox <= 1000:      # lane me hai — hatao
                    if li < len(LEFT):
                        o["x"] = LEFT[li]; li += 1
                    else:
                        o["x"] = RIGHT[ri % len(RIGHT)]; ri += 1
                o["y"] = min(o.get("y", 620), 600)   # peeche

        sh["objects"] = out_objs

        # VFX — khud, bina kahe (jagah + mausam + waqt se)
        # Arjun: "VFX tools bhi hai, tum kisi ka use nahi kar rahe"
        fx = {e.get("type") for e in sh.get("effects", []) if isinstance(e, dict)}
        w2, wx, tm = sh.get("world", ""), sh.get("weather", ""), sh.get("time", "")
        if w2 == "room" and tm == "night" and "diyas" not in fx:
            # diya DEHLI par — darwaze ke paas, raste se hat kar
            # (pehle x=700 par the — kirdaar unke upar se chal deta tha)
            sh.setdefault("effects", []).append({"type": "diyas", "x": 1195, "y": 708, "count": 4})   # darwaze se aage, raste se bahar
        if w2 == "lodge_bahar" and wx == "rain" and "splash" not in fx:
            # geele raste par barish ki chhitnein
            sh.setdefault("effects", []).append({"type": "splash", "x": 500, "y": 700, "size": 0.6})
        if w2 == "lodge_bahar" and "dust" not in fx and any(k in text for k in ("पुराना", "टूटा", "खंडहर", "जला")):
            sh.setdefault("effects", []).append({"type": "dust", "x": 900, "y": 660, "size": 0.5})

        # MODULE 4 — har shot me kuch badle. Room ke frames bilkul same the (47/107).
        # camera_angle se base zoom + shot id se halka farak -> do shot kabhi same nahi
        ZB = {"wide": 1.00, "medium": 1.30, "close": 1.85, "detail": 2.35,
              "wide_low": 1.10, "over_shoulder": 1.45}
        base = sh.get("cam", "wide")
        z = ZB.get(base, 1.0) + ((sh["id"] * 7) % 5) * 0.04
        # seed fix ke baad ek hi jagah ke shot bilkul same ho jaate the —
        # zoom ko guarantee se alag karo (0.06 se kam farak = dhakka do)
        if prev_z is not None and abs(z - prev_z) < 0.06:
            z = prev_z + (0.09 if (sh["id"] % 2) else -0.09)
            z = max(1.0, min(2.8, z))
        prev_z = z
        # kirdaar ka chehra/body centre me aaye
        cast = sh.get("cast", [])
        if cast:
            # WALK shot: zoom ko raaste ke BEECH me rakho, destination par nahi
            # (warna shuru me kirdaar frame ke bahar hota hai)
            c0 = cast[0]
            if c0.get("action") == "walk" and c0.get("toX") is not None and c0.get("x") is not None:
                cx = (c0["x"] + c0["toX"]) / 2
            else:
                cx = c0.get("walkTo") or c0.get("x", 300)
            cy = cast[0].get("y", 650)
            zy = max(100, cy - 210)
        else:
            # koi kirdaar nahi — aasman ke andhere me zoom mat karo,
            # par camera halka chale (warna lagatar shots bilkul same ho jaate hain)
            cx = 420 + (sh["id"] * 173) % 460      # halka pan
            zy = 500
            z = 1.0 + ((sh["id"] * 3) % 4) * 0.05  # 1.00 - 1.15
        # RULE OF THIRDS + RULE OF SPACE (knowledge/cs/video/camera-composition-shot-framing.md)
        # Subject ko beech me nahi — 1/3 ya 2/3 par rakho.
        # Aur jis taraf dekh/chal raha hai us taraf JAGAH chhodo (warna 'kaid' lagta hai)
        if cast:
            look_dir = 1 if (sh.get("cast", [{}])[0].get("faceAt", cx) or cx) >= cx else -1
            # agar subject daayein dekh raha hai, use frame ke BAAYEIN teesre hisse me rakho
            third = -1 if look_dir > 0 else 1
            zx = cx - third * (640 / z) * 0.28
            sh["zoom"] = {"x": round(zx), "y": zy, "z": round(z, 2),
                          "rule": "thirds", "space": look_dir}
        else:
            sh["zoom"] = {"x": cx, "y": zy, "z": round(z, 2)}
        # kirdaar ki jagah bhi thodi badle (room me wahi khada nahi rehta)
        for k, c in enumerate(cast):
            if "x" not in c:
                c["x"] = 300 + k * 300 + ((sh["id"] * 13) % 60) - 30

        # KIRDAAAR — teen niyam (sabse aakhir me, jab x pakka ho gaya)

        # 1. GENERIC naam named kirdaar me merge
        #    ("दरवाज़े पर एक आदमी खड़ा था" — woh आदमी hi विनोद hai, do log nahi)
        GENERIC = ("आदमी", "औरत", "लड़का", "लड़की", "आदमी ने", "एक आदमी")
        cs = sh.get("cast", [])
        named = [c for c in cs if c.get("name") not in GENERIC]
        if named and len(cs) > len(named):
            sh["cast"] = named
            cs = named

        # 2. EK HI JAGAH do kirdaar nahi — thoda alag karo
        for i in range(len(cs)):
            for j in range(i + 1, len(cs)):
                if cs[i].get("x") is not None and abs(cs[i]["x"] - cs[j].get("x", 0)) < 90:
                    cs[j]["x"] = (cs[j].get("x") or 0) + 170

        # 3. MUNH — kahani ke hisaab se
        cc = [c for c in cs if c.get("x") is not None]
        if len(cc) >= 2:
            for c in cc:
                others = [o for o in cc if o is not c]
                if others:
                    near = min(others, key=lambda o: abs(o["x"] - c["x"]))
                    c["faceAt"] = near["x"]
        elif len(cc) == 1 and cc[0].get("faceAt") is None and prev and prev.get("cast"):
            # koi naya ishara nahi — pichhla munh bana rahe (achanak camera ki taraf nahi)
            pf = prev["cast"][0].get("faceAt") if prev["cast"] else None
            if pf is not None:
                cc[0]["faceAt"] = pf

        elif len(cc) == 1:
            # AKELA kirdaar bahar, darwaze par — munh DARWAZE ki taraf
            # (aane wala bahar se aata hai, malik andar se kholta hai)
            c = cc[0]
            if sh.get("world") == "lodge_bahar" and any(
                    k in text for k in ("दरवाज़", "दरवाजा", "खड़ा था", "दस्तक", "खटखट")):
                c["faceAt"] = 640          # bahar ka darwaza
            elif sh.get("world") in ("room", "lodge_andar") and any(
                    k in text for k in ("दरवाज़", "दरवाजा", "खोल", "दस्तक")):
                c["faceAt"] = 1065         # andar ka darwaza

        # ZOOM ko kirdaar ke FINAL position se match karo
        # (staging ne x badal diya, par zoom purane x par bana tha — kirdaar frame ke bahar)
        zz = sh.get("zoom")
        cc2 = [c for c in sh.get("cast", []) if c.get("x") is not None]
        if zz and cc2:
            xs = [c["x"] for c in cc2]
            lo, hi = min(xs), max(xs)
            mid = (lo + hi) / 2
            span = (hi - lo) / 2 + 70        # dono ke aas-paas thodi jagah
            z = zz.get("z", 1) or 1
            # zoom itna hi, jitne me DONO kirdaar aayen
            need_z = 640 / span if span > 0 else z
            if need_z < z:
                z = max(1.0, round(need_z, 2))
            half = 640 / z
            # centre dono ke beech — par rule-of-thirds ke liye thoda khiskao
            dirn = 1 if (cc2[0].get("faceAt") or mid) >= mid else -1
            zz["x"] = round(mid - dirn * half * 0.12)
            zz["z"] = z

        # CAPTION — reference video se: bada saaf text, sirf jab zaroori ho
        # (har shot par nahi — warna clutter)
        # CAPTION — reference video se: keyword ka rang alag, baaki safed
        # LABEL BAR — Beyond Quantum video se: rangen patti, tirchha, bada text
        # laal = concept/warning, hara = nateeja, safed = neutral
        CAP = {
            "शांति निवास":    {"text": "शांति निवास", "style": "label", "tone": "white"},
            "कमरा नंबर नौ":   {"text": "कमरा नंबर नौ", "style": "label", "tone": "green"},
            "नौ साल":         {"text": "नौ साल", "style": "label", "tone": "red"},
            "दो बजे":         {"text": "रात के दो बजे", "style": "label", "tone": "red"},
            "तीन दस्तक":      {"text": "तीन दस्तकें", "style": "label", "tone": "red"},
            "कौन है":         {"text": "कौन है?", "style": "label", "tone": "red"},
        }
        for w, cap in CAP.items():
            if w in text:
                sh["caption"] = cap
                break

        # MODULE 6 ke fields
        sh["scene"] = f'{sh["world"]} — {text[:44]}'
        # shot ka bhav: line ka bhav -> warna act ka base (aage tak carry nahi)
        sh["emotion"] = emo or base_emotion(sh.get("line", 0))
        cam = pick(text, CAM, sh.get("cam", "wide"))
        # ek hi line ke shots me camera dohrana nahi (MODULE 11)
        ln = sh.get("line")
        used = cam_used.setdefault(ln, set())
        if cam in used:
            ROT = ["medium", "close-up — chehra", "detail", "wide", "medium — darwaza",
                   "close-up — aaina", "wide — seedhi"]
            for alt in ROT:
                if alt not in used:
                    cam = alt
                    break
        used.add(cam)
        sh["camera_angle"] = cam
        # renderer "cam" padhta hai — descriptive naam se seedha naam nikaalo
        base = cam.split("—")[0].strip()
        sh["cam"] = {"close-up": "close", "tracking": "wide_low"}.get(base, base)
        sh["environment"] = sh.get("weather", "clear")
        sh["continuity_reference"] = prev["id"] if prev else None
        sh["validation_status"] = "pending"
        prev = sh

    Path(out).write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    from collections import Counter
    acts = Counter(c.get("action") for s in d["shots"] for c in s.get("cast", []))
    emos = Counter(c.get("expression") for s in d["shots"] for c in s.get("cast", []))
    print(f"shots: {len(d['shots'])}")
    print("actions:", dict(acts))
    print("emotions:", dict(emos))
    print("camera:", dict(Counter(s["camera_angle"] for s in d["shots"])))

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("cinematic_timeline.py: MODULE 5 + 6 — line se ACTION aur EMOTION nikalo, poori cinematic time")
        _s.exit(0)

    a = sys.argv[1:] or ["stories/kamra-render.json", "stories/kamra-cine.json"]
    main(a[0], a[1])
