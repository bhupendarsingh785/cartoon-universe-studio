# ASTRA Awaaz v4: asli aawaz, asli jaanch

v3 tak saare test nakli (dummy) aawaz par the. v4 mein **asli Kokoro Hindi aawaz** chalayi, aur
**Whisper ASR se sun kar** naapa ki shabd kitne saaf samajh aate hain. Isi jaanch ne 4 asli
kamiyan pakdi. Sab theek ki gayi hain.

## Do demo kahaniyan (original, alag-alag aawazein)

| Kahani | Kirdaar | Jagahein |
|---|---|---|
| `stories/kaali_haveli.story` — vampire/haveli | NARRATOR, VIKRAM, SUNAINA, DADI, RAKTPAL (pishaach) | jungle, haveli hall |
| `stories/aakhri_train.story` — raat ki train | SUTRADHARI (aurat), ANNOUNCER, AMAN, TT, CHANDA, BACHCHA | platform, train ka dibba |

11 alag aawazein Kokoro ki 4 Hindi aawazon se bani hain: aawazon ka mel, pitch, gale ka size
(formant), EQ aur creature. Naye effects:
- `train` bed: gadgadahat, patri ki khat-khat aur lohe ki cheekh
- `seeti`, `brake`, `station_ghanti`
- jagahein: `train_dibba`, `platform_raat`

## Naya kya hai

1. **Kokoro bina torch aur bina HF token** (`kokoro-onnx`). Model GitHub release se apne aap
   download hota hai. CPU par 4.5 sec ki aawaz ~3 sec mein banti hai.
2. **WORLD vocoder** se pitch aur gale ka size badalna. Purana phase-vocoder shabd dhundhle kar
   deta tha:

   | Kirdaar | CER purane tareeke se | CER WORLD se |
   |---|---|---|
   | Vampire | 0.58 | 0.08 |
   | Bachcha | 0.39 | 0.04 |

3. **Creature (vampire) dobara banaya.** Ab bhaari parat sirf 700 Hz ke neeche hai, aur upar
   saans ki patli parat hai. 0.5 tak shabd saaf rehte hain, 0.75 se upar bigadte hain (naapa gaya).
   Kirdaaron mein 0.45 rakha hai.
4. **"Sahi shabd" jaanch**: `python -m astra.wordcheck <story>` har line ko Whisper-small
   (sherpa-onnx, GitHub se) se sunta hai aur script se milata hai. Judge bhi ise use karta hai,
   aur jis version ke shabd sabse saaf hon wahi chuna jaata hai.
   - Whisper Hindi mein ek second mein sirf 6 token deta tha, isliye text kat jaata tha. Ise
     30 kiya. Isi galti se pehle ke naap bahut kharaab dikh rahe the.
   - Whisper kabhi ek shabd dohraata reh jaata hai ("आप आप आप..."). Uske liye guard hai.
5. **`config/pronounce.yaml`**: jo shabd TTS galat bole, uski bolne wali spelling. Phoneme
   jaanch se pakda gaya ki espeak "शेरगढ़" ko galat todta hai.
6. **Judge ki speed galti theek.** Jaan-boojh kar daale gaye ruk ab bolne ki speed mein nahi
   gine jaate.
7. **"Pitch bahut uchhal rahi" ka knob.** Improve ab `realism` ki maatra bhi ghata-badha sakta
   hai (asli Kokoro pehle se thoda expressive hai).

## Fusfusahat aur echo bhi naap kar theek kiye

| Effect | Pehle CER | Ab CER | Badlaav |
|---|---|---|---|
| Fusfusahat (whisper) | 0.45 | 0.22 | highpass 900 → 600 Hz, gale ki aawaz 35% → 50% |
| Echo (vampire/bhoot) | ~0.28 | 0.23 | gunj +8 → +3 dB, 2.5 → 1.6 sec |

## Poore episode mein (gunj, doori, effects, music sab ke saath)

`python -m astra.wordcheck <story>` (akshar-wazan wala CER, Whisper-small):

| Kahani | Pehla render | Saare fix ke baad |
|---|---|---|
| Kaali Haveli | 0.477 | 0.325 |
| Aakhri Train | 0.374 | 0.281 |

Ab bhi kamzor lines:
- darr wali lines (kaampti aawaz + tez speed)
- echo wali bhoot ki lines
- 1-2 akshar ki lines ("आह!"), jinka CER waise bhi bharosemand nahi

Kaun si line kitni kamzor hai, ye `output/<story>_wordcheck.json` mein milta hai.

## Asli aawaz par naap (10 kirdaar, akeli lines, Whisper-small)

| Kya laga | Ausat CER |
|---|---|
| Kokoro bina kuch | 0.165 |
| + realism filters (sur, jitter, saans, ruk) | 0.162 (koi nuksaan nahi) |
| + kirdaar ka rang (WORLD pitch/formant, EQ, creature) | ~0.19 |

CER mein Whisper ki apni Hindi galtiyan bhi shaamil hain (jaise "ठ" ko "द" sunna). Isliye
ise *tulna* ke liye dekho, pakke sach ki tarah nahi. Phoneme jaanch mein Kokoro ke
uchchaaran-symbols sahi mile ("ठीक" → ʈʰiːk). Bachi galti model ki hai ya ASR ki, ye bina
insaani kaan ke pakka nahi kaha ja sakta.

## Samay (is cloud computer par, 2 CPU)

| Kaam | Samay |
|---|---|
| Ek episode (~2.7 min) pehli baar | ~3 min |
| improve, 3 round + line round, deep judge ke saath | 10-20 min |

Deep judge (ASR) har candidate ko sunta hai, isliye slow hai. Jaldi chahiye to `mix.yaml` mein
`use_deep_judge: false` karo.

## Imaandari se

- Ye aawazein TTS hi hain. Filters se sapaat-pan, mechanical ruk aur dhundhlapan kam hua hai,
  par insaani voice actor ki acting jaisi nahi hain.
- Main khud aawaz sun nahi sakta. Maine sirf naap kiya: ASR, pitch, loudness aur gunj.
  "Kaisa lagta hai", ye aapke kaan batayenge. Jo line ya kirdaar ajeeb lage, uska naam
  batao. Wahi `voices.yaml` / `pronounce.yaml` mein theek hoga, aur memory mein yaad rahega.
