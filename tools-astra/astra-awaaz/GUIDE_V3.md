# ASTRA Awaaz v3: jaanch, realism filters aur dimaag (Hinglish)

v3 ka kaam: v2 ko aapki har maang se mila kar jaancha, jo kami mili use theek kiya, aur
**har maang ka number wala test** banaya. Aap khud chala sakte ho:

```bash
python tests/test_all.py     # 20 unit tests (har hissa)
python -m tests.verify       # 49 maang-wale tests, report: output/VERIFY_REPORT.md
```

GitHub par: Actions → ASTRA Awaaz → mode `verify`.

---

## 1. Audit: v2 mein kya kami thi (aur ab kya hai)

| Kami (v2) | Ab (v3) |
|---|---|
| Galat SFX naam = poora render beech mein crash | Render se pehle `lint`. Galat SFX chhod diya jaata hai, render chalta rehta hai. |
| Jis kirdaar ka card nahi, use DEFAULT aawaz (sab ek jaise) | **auto-cast**: naam se tay, baaki sab se alag aawaz. Ladka/ladki ka andaaza naam se. |
| TTS ka sur sapaat | **realism.py**: 7 filter, har ek ka asar naapa gaya |
| Bhaav sirf likhe tag se | **director**: kai sources ka vote: tag, shabd-kosh, viraam-chinh, sandarbh, LLM (optional), anubhav |
| Line ke andar koi ruk ya saans nahi | **phrases**: line saans/ruk ke tukdon mein tooti. Har tukde ka apna sur, beech mein asli ruk aur saans. |
| Sudhaar sirf poore episode ke knobs | **do star**: episode knobs + har kamzor line dobara |
| Har baar shuru se | **memory**: best knobs, kaun sa version jeeta, kaun sa fix kaam aaya |
| Koi test nahi | 49 + 20 tests |

**Verify suite ne jo asli bug pakde (sab theek kiye):**
1. Pitch-naap digital khaamoshi ko 457 Hz ki aawaz samajhta tha. Dialogue stem mein aisi
   khaamoshi hoti hai, isliye "zindagi" ka naap galat aata tha.
2. "Zindagi" ka naap ek robust formula use karta tha jo sine jaise sur par 50% zyada batata tha.
3. De-esser ke filter ka phase-shift 's' ko waapas aawaz mein chhod deta tha. Ab zero-phase filter hai.
4. "Gunj" ka knob sirf gunj ka volume badalta tha, jabki naap gunj ki lambaai ka hai. Naya
   knob `rt_scale` hai.
5. "Ruk" ka naap line ke andar ke ruk aur lines ke beech ke gap ko mila deta tha. Ab apne
   render mein lines ka asli gap (`line_gap_median`) alag naapa jaata hai.
6. Saans ki aawaz mein NaN aata tha (negative number ki fractional power).
7. Voice factory kabhi-kabhi do lagbhag ek jaisi aawazein chun leti thi. Ab calibration hai
   (neeche dekho).

---

## 2. Realism filters (`astra/realism.py`)

TTS → **[realism]** → kirdaar ka rang (voice_fx) → jagah (space) → mix

| # | Filter | Kya karta hai | Naapa gaya asar |
|---|---|---|---|
| 1 | intonation | sawaal par sur upar; vismay par 30% par chhalaang; vaakya ke ant mein neeche; emotion ka base sur | +0.81 / +1.21 / −0.87 st |
| 2 | micro_jitter | gale ki 4-9 Hz ki chhoti random pitch lehar | 16.6 cents |
| 3 | shimmer | volume ki halki lehar | 0.69 dB |
| 4 | breathiness | aawaz ke saath gale se nikalti hawa (darr/kamzori mein zyada) | 3 kHz+ urja badhi |
| 5 | breath_sound | phrases ke beech saans ('...' ke baad, lambi line ke beech) | NaN-free |
| 6 | deess | 's/sh' chubhan dabaana | harsh par −6.9 dB, saaf aawaz par 0.0 dB |
| 7 | phrase split | line ko tukdon mein todna, har tukde ka sur, asli ruk | sawaal/trail/vismay sahi pehchaane |

Pehle ke filter bhi hain: pitch, formant (gale ka size), EQ, compressor, creature (pishaach),
whisper, phone, tremble, shout, kharash. Phir jagah (reverb, doori, pan) aur mixing.

Har emotion ka apna "style" hai (`EMOTION_STYLE`): darr mein sur upar, jitter zyada, hawa
zyada, thoda tez; dukh mein sur neeche, ant mein zyada girna, dheema; aur isi tarah baaki.
Intensity (0-1) director deta hai: kitne "!" hain, bhaav kitna gehra hai.

`config/mix.yaml` mein `realism: 1.0` likha hai. 0 = filters band, 1.3 = zyada asar.

---

## 3. Dimaag (`astra/brain/`)

### director.py: kahani samajhna
Ek line ka bhaav kai sources ke vote se tay hota hai:

| Source | Wazan | Fail ho to |
|---|---|---|
| Likha tag `(dar)` | hamesha jeetta | — |
| Shabd-kosh (~70 Hindi/Roman shabd) | 0.5-3 per shabd | — |
| Viraam: `!` `?!` `...` | 0.5-1.5 | — |
| Kirdaar ka type (VAMP, BABA...) | 0.8 | — |
| Pichhli line ka bhaav | 0.6 | — |
| LLM (optional) | 2.5 × confidence | 4 sec timeout. 3 baar fail hone par us run mein band. Baaki sources chalte rehte hain. |
| Anubhav (memory) | 0.3 | — |

Sutradhaar (NARRATOR) kirdaar ka bhaav nahi churaata. Use sirf halka rang milta hai
(kamzori ki jagah halka dukh), aur intensity 60% rehti hai.

**Test:** 32 Hindi lines par bina LLM ke 97% sahi (31/32). Imaandari se: ye test lines maine
hi likhi hain, shabd-kosh ke saath. Asli kahaniyon par accuracy kam ho sakti hai. LLM jodne se
anokhi lines par madad milegi.

### LLM kaise jodein (free, private, CPU)
GitHub Actions par chhota model chalao:
```bash
pip install "llama-cpp-python[server]"
python -m llama_cpp.server --model qwen2.5-1.5b-instruct-q4_k_m.gguf --port 8090 &
export ASTRA_LLM_URL=http://127.0.0.1:8090/v1/chat/completions
```
LLM band ho ya galat jawab de, tab bhi system nahi rukta. Ye test hua hai: mara hua LLM
dene par bhi sahi jawab aaya.

### memory.py: anubhav
`memory/experience.json` (ise repo mein commit karo) mein ye yaad rehta hai:
- har profile ke best knobs
- har kirdaar aur bhaav mein kaun sa version jeeta
- kirdaaron ki lines ka ausat score (kaun kamzor hai)
- kaun sa fix kitni baar kaam aaya

Agla episode is anubhav se shuru hota hai. Jo fix baar-baar fail hua, uska kadam chhota ho jaata hai.

---

## 4. Khud sudhaar: do star (`python -m astra.improve`)

**Kul score** = 70% poora episode (kaan) + 30% lines ka ausat (judge).
Matlab mix achha ho, aur har line bhi achhi bani ho.

- **Star 1 (episode):** knobs ghumao. Bura hua to waapas jao aur kadam aadha karo.
- **Star 2 (line):** jis line ka judge score 70 se kam ho, ya jiski aawaz kirdaar ki baaki
  lines se alag lage, us line ke candidates +2 aur naya seed. Sirf wahi line dobara banti hai.
  Line behtar hui to rakho. Phir mix ko ek baar dobara tune karo.

**Test (jaan-boojh kar bigaada):** background +9 dB, gap 2.3x, gunj +8 dB, SFX +6 dB.

| Naap | Bigda hua | Sudhaar ke baad |
|---|---|---|
| episode score | 73.4 | 97.7 |
| dialogue vs background (lakshya 16) | 6.7 | 16.4 |
| lines ka gap (lakshya 0.5s) | 0.92 | 0.44 |
| gunj | 1.05 | 0.87 |

Samay: 9 second (dummy aawaz, 6 lines).

---

## 5. Kai aawazein: ab calibrated guarantee

`astra.cast` pehle naapta hai ki **ek hi aawaz** do alag vaakya bole to uska fingerprint
kitna badalta hai. Do alag aawazon ka fark isse zyada hona chahiye, tabhi woh sach mein alag
log hain. Koi jodi isse paas ho to naye ummeedwar bante hain, jab tak guarantee poori na ho.

**Test (16 aawazein):**
- sabse paas wali jodi ka fark 1.28. Ek hi aawaz ka apna fark 0.66 tha, to har jodi usse door hai.
- ausat fark, ek aawaz ke apne fark ka 5.7 guna

---

## 6. Imaandari se: kya PAKKA hai, kya NAHI

**Pakka (number se jaancha):**
- har filter apna kaam karta hai
- kaan sahi naapta hai
- judge achhe version ko chunta hai
- sudhaar loop bigdi cheez ko lakshya ki taraf laata hai
- galat kahani par crash nahi hota
- aawazein ek doosre se alag hain

Ye sab 49/49 + 20/20 tests mein pass hua.

**Pakka NAHI:**
- **Asli insaani lagna.** Saare tests dummy aawaz par chale, kyunki yahan Kokoro/Pocket model
  download nahi ho sakte the. Filters TTS ki jaani-maani kamiyan (sapaat sur, sthir pitch, saans
  nahi, mechanical ruk) theek karte hain. Par aawaz "Headfone jaisi insaani" lagegi ya nahi,
  ye sirf asli model chala kar aur kaan se sun kar pata chalega.
- **Koi bhi CPU TTS + filter aaj voice actor ki acting ki barabari nahi karta.** Sabse
  zaroori emotional lines (cheekh, rona) ke liye `recordings/` mein insaani recording ab bhi
  sabse asli raasta hai. System use bhi poore effects ke saath jod deta hai.
- **Filters zyada karne se aawaz behtar nahi hoti.** Bahut zyada jitter, hawa ya sur ka
  utaar-chadhaav aawaz ko ajeeb bana deta hai. Isliye har filter ki maatra emotion aur
  intensity se tay hoti hai, aur judge/kaan "zyada" ko bhi kami maante hain (jaise "pitch
  bahut uchhal rahi hai").
