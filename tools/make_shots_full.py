#!/usr/bin/env python3
"""Kahani ke 72 shot — agent ki list se (860 second)."""
import json
from pathlib import Path

N = ("नैना","adult_standard","skin_02","hair_03")
D = ("दादी","elder_standard","skin_03","hair_04")
A = ("आर्यन","adult_standard","skin_04","hair_01")
SM = ("स्टेशन मास्टर","elder_standard","skin_03","hair_05")
V = ("विरेंद्र","adult_standard","skin_05","hair_02")

# (dur, world, desc, [(kind, preset, x, y, scale, expr, walking)])
SH = [
(12,"night_village","रात में देवगढ़ गाँव, कोहरे में डूबी झोपड़ियाँ",[("building","hut",900,640,1.0),("prop","tree_big",150,640,1.0),("prop","lamp",1080,620,1.0),("prop","fence",420,650,1.0)]),
(13,"room","नैना खिड़की के पास जागकर बैठी है",[("character",N,430,640,1.1,"scared",False),("prop","table",820,640,1.0),("prop","lamp",980,620,1.0),("prop","chair",180,650,1.0)]),
(12,"room","दादी चारपाई पर सोई, दीया टिमटिमाता है",[("character",D,300,640,1.1,"neutral",False),("prop","lamp",900,620,1.0),("prop","table",760,640,1.0),("prop","chair",1100,650,1.0)]),
(13,"room","खिड़की पर पहली दस्तक, नैना सहम जाती है",[("character",N,400,640,1.1,"scared",False),("prop","chair",160,650,1.0),("prop","table",860,640,1.0),("prop","lamp",1010,620,1.0)]),
(12,"night_village","बाहर कोई नहीं, सिर्फ़ कोहरा और झूलती डालियाँ",[("prop","tree_big",220,640,1.0),("building","hut",880,640,1.0),("prop","bush",560,650,1.0),("prop","fence",1080,650,1.0)]),
(12,"room","दादी कहती हैं — दरवाज़ा मत खोलना, बेटी",[("character",D,330,640,1.1,"scared",False),("character",N,700,640,1.1,"scared",False),("prop","lamp",960,620,1.0),("prop","table",830,640,1.0)]),
(13,"room","दूसरी दस्तक, इस बार ज़ोर से",[("character",N,420,640,1.1,"scared",False),("prop","table",880,640,1.0),("prop","chair",170,650,1.0),("prop","lamp",1040,620,1.0)]),
(12,"room","नैना दरवाज़े तक जाती है, हाथ काँपते हैं",[("character",N,520,640,1.1,"scared",True),("prop","chair",200,650,1.0),("prop","lamp",980,620,1.0),("prop","table",820,640,1.0)]),
(12,"room","दादी माथे पर हाथ रखकर प्रार्थना करती हैं",[("character",D,380,640,1.1,"neutral",False),("prop","table",760,640,1.0),("prop","lamp",940,620,1.0),("prop","chair",1080,650,1.0)]),
(12,"night_village","गाँव में चुप्पी, दूर एक कुत्ता भौंकता है",[("animal","dog",520,650,1.0,None,True),("building","hut",860,640,1.0),("prop","tree_big",180,640,1.0),("prop","fence",1080,650,1.0)]),
(12,"river","सुबह नदी किनारे, नैना पानी भरने आई है",[("character",N,420,640,1.1,"neutral",False),("prop","grass",200,650,1.0),("prop","tree_big",980,640,1.0),("prop","bush",700,650,1.0)]),
(12,"river","पानी में कोई परछाई तैरती है, लहरें उठती हैं",[("character",N,400,640,1.1,"surprise",False),("prop","grass",180,650,1.0),("prop","tree_small",940,640,1.0),("animal","bird",760,300,1.0,None,False)]),
(13,"river","नैना पलटकर देखती है — किनारे कोई नहीं",[("character",N,450,640,1.1,"scared",False),("prop","grass",220,650,1.0),("prop","tree_small",900,640,1.0),("prop","bush",720,650,1.0)]),
(12,"river","घाट पर गाँव की औरतें, धीमी बातें",[("character",("गाँव की औरत","adult_standard","skin_03","hair_02"),320,640,1.1,"neutral",False),("character",N,720,640,1.1,"neutral",False),("prop","grass",150,650,1.0),("prop","tree_small",980,640,1.0)]),
(12,"river","दादी कहती हैं — पिछली रात की बात भूल जा",[("character",D,380,640,1.1,"neutral",False),("character",N,780,640,1.1,"sad",False),("prop","tree_small",980,640,1.0),("prop","grass",180,650,1.0)]),
(12,"village","धूप में गाँव जागता है, चूल्हों का धुआँ",[("building","hut",300,640,1.0),("building","house",900,640,1.0),("prop","tree_big",620,640,1.0),("animal","dog",1080,650,1.0,None,True)]),
(12,"village","मंदिर की घंटी बजती है, लोग निकलते हैं",[("building","temple",840,640,1.0),("character",N,380,640,1.1,"neutral",False),("prop","tree_big",140,640,1.0),("animal","bird",600,280,1.0,None,False)]),
(12,"room","दोपहर, नैना कमरे में कपड़े समेटती है",[("character",N,440,640,1.1,"neutral",False),("prop","table",830,640,1.0),("prop","chair",180,650,1.0),("prop","lamp",1000,620,1.0)]),
(12,"room","छत से एक चमगादड़ उड़कर नीचे आता है",[("animal","bat",600,260,1.2,None,True),("character",N,400,640,1.1,"scared",False),("prop","table",880,640,1.0),("prop","lamp",1030,620,1.0)]),
(12,"room","चमगादड़ नैना के सिर के ऊपर चक्कर काटता है",[("animal","bat",520,240,1.2,None,True),("character",N,430,640,1.1,"scared",False),("prop","chair",170,650,1.0),("prop","lamp",990,620,1.0)]),
(13,"room","नैना चीखती है, दादी दौड़कर आती हैं",[("character",N,400,640,1.1,"scared",False),("character",D,820,640,1.1,"surprise",True),("prop","chair",180,650,1.0),("prop","lamp",1040,620,1.0)]),
(12,"room","चमगादड़ दीवार पर टिका, आँखें लाल",[("animal","bat",700,300,1.2,None,False),("prop","lamp",980,620,1.0),("prop","table",840,640,1.0),("character",N,400,640,1.1,"scared",False)]),
(12,"room","दादी कहती हैं — ये आम चमगादड़ नहीं है",[("character",D,350,640,1.1,"scared",False),("character",N,780,640,1.1,"scared",False),("prop","lamp",1000,620,1.0),("prop","table",860,640,1.0)]),
(12,"room","खिड़की खुली रह जाती है, चमगादड़ रात में गुम",[("animal","bat",640,270,1.2,None,True),("character",N,400,640,1.1,"surprise",False),("prop","chair",180,650,1.0),("prop","table",880,640,1.0)]),
(12,"room","रात भर नैना सो नहीं पाती, दीया बुझता है",[("character",N,450,640,1.1,"sad",False),("prop","lamp",940,620,1.0),("prop","table",800,640,1.0),("prop","chair",180,650,1.0)]),
(13,"city","सुनसान स्टेशन, रात, एक अकेला प्लेटफ़ॉर्म",[("building","station",760,640,1.1),("prop","lamp",420,620,1.0),("prop","bench",980,650,1.0),("character",SM,200,640,1.1,"neutral",False)]),
(12,"city","नैना बेंच पर बैठी, ट्रेन का इंतज़ार",[("character",N,440,640,1.1,"sad",False),("prop","bench",700,650,1.0),("building","station",980,640,1.1),("prop","lamp",180,620,1.0)]),
(13,"city","स्टेशन मास्टर कहता है — इस वक़्त कोई ट्रेन नहीं",[("character",SM,340,640,1.1,"neutral",False),("character",N,820,640,1.1,"surprise",False),("prop","bench",600,650,1.0),("prop","lamp",1040,620,1.0)]),
(12,"city","दूर से सीटी की आवाज़, पटरी काँपती है",[("prop","train",560,650,1.0),("building","station",940,640,1.1),("prop","lamp",200,620,1.0),("prop","fence",1180,650,1.0)]),
(12,"city","ट्रेन रुकती है, भाप और धुआँ उड़ता है",[("prop","train",700,650,1.0),("building","station",300,640,1.1),("character",N,180,640,1.1,"surprise",False),("prop","lamp",1060,620,1.0)]),
(13,"city","एक अजनबी उतरता है — काला कोट, आर्यन",[("character",A,500,640,1.1,"neutral",False),("prop","train",880,650,1.0),("building","station",200,640,1.1),("prop","lamp",1080,620,1.0)]),
(12,"city","आर्यन नैना को देखकर हल्की मुस्कान देता है",[("character",A,620,640,1.1,"smile",False),("character",N,330,640,1.1,"scared",False),("prop","bench",880,650,1.0),("prop","lamp",150,620,1.0)]),
(12,"city","आर्यन पूछता है — देवगढ़ किधर है?",[("character",A,560,640,1.1,"neutral",False),("character",N,300,640,1.1,"scared",False),("building","station",900,640,1.1),("prop","bench",1080,650,1.0)]),
(12,"city","ट्रेन चली जाती है, प्लेटफ़ॉर्म फिर सुनसान",[("prop","train",460,650,1.0),("character",SM,760,640,1.1,"neutral",False),("prop","lamp",980,620,1.0),("prop","bench",180,650,1.0)]),
(13,"forest","रात का जंगल, नैना और आर्यन रास्ते पर चलते",[("character",N,520,640,1.1,"scared",True),("character",A,820,640,1.1,"neutral",True),("prop","tree_big",180,640,1.2),("prop","bush",680,650,1.0)]),
(12,"forest","पेड़ों के बीच कोहरा, झींगुरों की आवाज़",[("prop","tree_big",240,640,1.3),("prop","tree_small",760,640,1.0),("prop","bush",520,650,1.0),("prop","grass",1020,650,1.0)]),
(12,"forest","आर्यन आगे-आगे, नैना पीछे-पीछे",[("character",A,640,640,1.1,"neutral",True),("character",N,340,640,1.1,"scared",True),("prop","tree_small",960,640,1.0),("prop","bush",160,650,1.0)]),
(12,"forest","झाड़ी में दो आँखें चमकती हैं",[("animal","wolf",620,380,1.1,None,False),("prop","bush",560,650,1.0),("prop","tree_big",180,640,1.2),("character",N,980,640,1.1,"scared",False)]),
(13,"forest","भेड़िया सामने आता है और गुर्राता है",[("animal","wolf",560,650,1.2,None,True),("character",N,940,640,1.1,"scared",False),("prop","tree_big",160,640,1.3),("prop","bush",760,650,1.0)]),
(12,"forest","आर्यन भेड़िये के आगे बिना डरे खड़ा हो जाता है",[("character",A,640,640,1.1,"angry",False),("animal","wolf",360,650,1.2,None,False),("character",N,980,640,1.1,"scared",False),("prop","tree_small",140,640,1.0)]),
(12,"forest","भेड़िया पीछे हटता है और जंगल में गुम हो जाता है",[("animal","wolf",300,650,1.1,None,True),("character",A,700,640,1.1,"neutral",False),("character",N,980,640,1.1,"surprise",False),("prop","bush",520,650,1.0)]),
(13,"forest","नैना डरकर पूछती है — तुम आख़िर कौन हो?",[("character",N,380,640,1.1,"scared",False),("character",A,800,640,1.1,"neutral",False),("prop","tree_big",160,640,1.2),("prop","bush",600,650,1.0)]),
(12,"room","लौटकर नैना दादी के संदूक में पुरानी डायरी ढूँढती है",[("character",N,440,640,1.1,"neutral",False),("prop","table",840,640,1.0),("prop","lamp",1000,620,1.0),("prop","chair",180,650,1.0)]),
(11,"room","डायरी के पीले पन्ने, उलझी हुई पुरानी लिखाई",[("character",N,420,640,1.1,"surprise",False),("prop","table",820,640,1.0),("prop","lamp",960,620,1.0),("prop","chair",170,650,1.0)]),
(12,"room","डायरी में लिखा है — सन् 1947, देवगढ़ का कुआँ",[("character",N,460,640,1.1,"surprise",False),("prop","table",840,640,1.0),("prop","lamp",1010,620,1.0)]),
(11,"night_village","फ़्लैशबैक: मशालों के साथ गाँव वाले कुएँ पर जुटे हैं",[("prop","well",640,650,1.1),("character",("गाँव वाला","adult_standard","skin_04","hair_01"),300,640,1.1,"angry",False),("character",("मुखिया","elder_standard","skin_03","hair_04"),940,640,1.1,"angry",False),("prop","lamp",1020,620,1.0)]),
(12,"night_village","फ़्लैशबैक: आर्यन जैसे एक शख़्स को कुएँ में गिराया जाता है",[("prop","well",620,650,1.1),("character",A,460,640,1.1,"scared",False),("character",("मुखिया","elder_standard","skin_03","hair_04"),880,640,1.1,"angry",False),("prop","lamp",1050,620,1.0)]),
(11,"room","डायरी का आख़िरी पन्ना — वो लौटकर आएगा",[("character",N,450,640,1.1,"scared",False),("prop","table",830,640,1.0),("prop","lamp",980,620,1.0)]),
(12,"room","दादी कहती हैं — वो श्रापित है, उसकी प्यास नहीं बुझती",[("character",D,340,640,1.1,"scared",False),("character",N,800,640,1.1,"scared",False),("prop","lamp",1010,620,1.0),("prop","chair",170,650,1.0)]),
(11,"room","खिड़की के बाहर बारिश में आर्यन खड़ा है",[("character",A,700,640,1.1,"neutral",False),("character",N,380,640,1.1,"scared",False),("prop","lamp",960,620,1.0),("prop","table",830,640,1.0)]),
(11,"room","दरवाज़े पर ज़ोरदार दस्तक, नैना काँप उठती है",[("character",N,440,640,1.1,"scared",False),("prop","chair",170,650,1.0),("prop","lamp",990,620,1.0),("prop","table",840,640,1.0)]),
(11,"room","दादी दरवाज़े के सामने हाथ जोड़े खड़ी हैं",[("character",D,380,640,1.1,"scared",False),("character",N,760,640,1.1,"scared",False),("prop","lamp",1000,620,1.0),("prop","chair",170,650,1.0)]),
(11,"room","बिजली गुल, पूरा कमरा अंधेरे में डूब जाता है",[("character",N,420,640,1.1,"scared",False),("character",D,800,640,1.1,"scared",False),("prop","chair",170,650,1.0),("prop","table",900,640,1.0)]),
(12,"room","अंधेरे में आर्यन की आवाज़ — नैना, दरवाज़ा खोलो",[("character",N,440,640,1.1,"scared",False),("prop","table",860,640,1.0),("prop","chair",180,650,1.0),("prop","lamp",1000,620,1.0)]),
(11,"room","नैना मोमबत्ती जलाती है, आँचल में काँपती लौ",[("character",N,430,640,1.1,"scared",False),("prop","lamp",950,620,1.0),("prop","table",800,640,1.0)]),
(12,"room","दरवाज़े की दरार से दो लाल आँखें झाँकती हैं",[("character",A,700,640,1.1,"angry",False),("character",N,400,640,1.1,"scared",False),("prop","lamp",990,620,1.0),("prop","table",840,640,1.0)]),
(11,"room","दादी तुलसी की माला लेकर मंत्र पढ़ती हैं",[("character",D,380,640,1.1,"neutral",False),("character",N,780,640,1.1,"scared",False),("prop","lamp",1000,620,1.0),("prop","table",860,640,1.0)]),
(12,"room","दरवाज़ा टूटता है, आर्यन अंदर आता है",[("character",A,620,640,1.1,"angry",True),("character",N,380,640,1.1,"scared",False),("character",D,900,640,1.1,"scared",False),("prop","lamp",1060,620,1.0)]),
(11,"room","आर्यन के दाँत चमकते हैं, कमरा ठंडा पड़ जाता है",[("character",A,620,640,1.1,"angry",False),("character",N,380,640,1.1,"scared",False),("character",D,900,640,1.1,"scared",False),("prop","lamp",1060,620,1.0)]),
(12,"room","दरवाज़े पर दूसरा आर्यन — शिकारी विरेंद्र",[("character",V,880,640,1.1,"neutral",False),("character",N,400,640,1.1,"surprise",False),("prop","lamp",1020,620,1.0),("prop","table",620,640,1.0)]),
(11,"room","दोनों आमने-सामने, चेहरा एक जैसा",[("character",A,500,640,1.1,"angry",False),("character",V,820,640,1.1,"angry",False),("character",N,200,640,1.1,"scared",False),("prop","lamp",1060,620,1.0)]),
(12,"room","विरेंद्र कहता है — ये मेरा ही शरीर है, जिसे वो चला रहा है",[("character",V,800,640,1.1,"neutral",False),("character",N,380,640,1.1,"surprise",False),("prop","lamp",1020,620,1.0)]),
(11,"room","विरेंद्र चाँदी की कील निकालता है",[("character",V,800,640,1.1,"angry",False),("character",A,480,640,1.1,"scared",False),("character",N,200,640,1.1,"scared",False),("prop","lamp",1060,620,1.0)]),
(11,"room","टकराव — आर्यन दीवार से जा टकराता है",[("character",A,640,640,1.1,"scared",False),("character",V,880,640,1.1,"angry",False),("character",D,320,640,1.1,"scared",False),("prop","lamp",1080,620,1.0)]),
(12,"room","आर्यन खिड़की से चमगादड़ बनकर भागता है",[("animal","bat",760,260,1.3,None,True),("character",V,380,640,1.1,"angry",False),("character",N,560,640,1.1,"scared",False),("prop","lamp",1020,620,1.0)]),
(11,"village","सुबह गाँव सुनसान, सब दरवाज़े बंद",[("building","hut",260,640,1.0),("building","house",860,640,1.0),("prop","tree_big",600,640,1.1),("animal","crow",1020,420,1.0,None,False)]),
(12,"village","नैना गलियों में भागती है, कोई नज़र नहीं आता",[("character",N,460,640,1.1,"scared",True),("building","hut",900,640,1.0),("prop","tree_big",160,640,1.1),("prop","fence",1080,650,1.0)]),
(11,"market","बाज़ार खाली, सामान बिखरा पड़ा है",[("building","shop",760,640,1.1),("prop","bench",420,650,1.0),("animal","crow",980,400,1.0,None,False),("prop","bush",180,650,1.0)]),
(11,"village","विरेंद्र जीप लेकर आता है",[("character",V,380,640,1.1,"neutral",False),("prop","car",760,650,1.1),("character",N,1020,640,1.1,"surprise",False),("building","hut",180,640,1.0)]),
(12,"village","विरेंद्र कहता है — गाँव खाली नहीं, सब कुएँ के नीचे है",[("character",V,420,640,1.1,"neutral",False),("character",N,880,640,1.1,"scared",False),("prop","car",180,650,1.0),("prop","well",1060,650,1.0)]),
(12,"night_village","कुएँ के पास अंधेरा, विरेंद्र और नैना मशाल लेकर",[("prop","well",640,650,1.1),("character",V,420,640,1.1,"neutral",False),("character",N,860,640,1.1,"scared",False),("prop","lamp",1080,620,1.0)]),
(13,"night_village","कुएँ से आवाज़ आती है, चमगादड़ों का झुंड उड़ता है",[("prop","well",620,650,1.1),("animal","bat",700,240,1.3,None,True),("character",N,340,640,1.1,"scared",False),("character",V,900,640,1.1,"angry",False),("prop","tree_big",120,640,1.2)]),
]

def build():
    shots, t = [], 0.0
    for i, (dur, world, desc, objs) in enumerate(SH):
        objects = []
        for o in objs:
            kind, preset = o[0], o[1]
            x, y, sc = o[2], o[3], o[4]
            expr = o[5] if len(o) > 5 else None
            walking = o[6] if len(o) > 6 else False
            if kind == "character":
                name, body, skin, hair = preset
                p = {"name": name, "body": body, "skin": skin, "hair": hair,
                     "expression": expr or "neutral"}
            else:
                p = preset
            objects.append({"kind": kind, "preset": p, "x": x, "y": y, "scale": sc,
                            "walking": bool(walking)})
        shots.append({"id": i + 1, "start": round(t, 1), "dur": dur, "world": world,
                      "desc": desc, "objects": objects})
        t += dur
    return {"total": round(t, 1), "shots": shots}

if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("make_shots_full.py: Kahani ke 72 shot — agent ki list se (860 second).")
        _s.exit(0)

    out = Path("stories/kali-raat-shots.json")
    out.parent.mkdir(parents=True, exist_ok=True)
    d = build()
    out.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"shots: {len(d['shots'])} | total: {d['total']}s")
