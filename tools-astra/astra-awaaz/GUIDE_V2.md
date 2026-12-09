# ASTRA Awaaz v2 — Guide (Hinglish)

v2 mein do bade hisse jude hain:

1. **Aawaz banane ki taakat**: bahut saari alag aawazein ek jhatke mein, aur har line ka
   sabse achha version.
2. **Kaan**: system apni ya kisi aur ki audio sun kar bataata hai ki kya achha hai, kya kharaab,
   aur phir apne aap sudhaarta hai.

---

## 1. Research ka nichod: bina GPU ke kya sach mein chalta hai (Dec 2026)

| Kaam | Chuna gaya | Kyun | Kahan chalta hai |
|---|---|---|---|
| Tez Hindi TTS | **Kokoro-82M** | 82M params, CPU par chalta hai, 4 Hindi voices (hf_alpha, hf_beta, hm_omega, hm_psi). Voices ko mila kar nayi aawaz ban sakti hai. | GitHub Actions |
| Clone (har kirdaar alag) | **Pocket-TTS Hindi** (110M) | Chhoti reference clip se clone. Model card ke hisaab se CPU par ~3.4x real-time. Early research release hai. | GitHub Actions |
| Aawaz 'design' | **Indic Parler-TTS** | Shabdon mein batao "boodha, kaanpti aawaz". Slow hai, isliye sirf reference clips banane ke liye. | GitHub Actions (HF token) |
| Sahi shabd jaanchna | **IndicConformer Hindi ASR** (ONNX int8) | CPU par tez, Hindi ke liye bana | GitHub Actions |
| Quality number | **UTMOS** | Synthetic speech ka MOS (1-5) andaaza | GitHub Actions |
| Saaf/samajh | **TorchAudio-Squim** | Bina reference STOI/PESQ/SI-SDR | GitHub Actions |
| Baaki sab sunna | **Apna numpy 'kaan'** | Loudness, gap, speed, pitch ki zindagi, gunj, chamak, stereo | **Phone + GitHub** |

**Imaandaar baat:** in mein se koi bhi model insaani voice actor jitna acting nahi karta.
v2 ka tareeka hai kai parton se fark kam karna: achha base TTS, phir voice_fx se rang,
phir best-of-N chunav, phir jagah/mixing, aur aakhir mein kaan se jaanch aur sudhaar.
Asli emotional lines ke liye insaani recording ab bhi sabse upar hai.

---

## 2. Voice Factory — `python -m astra.cast`

```bash
python -m astra.cast --n 30 --engine kokoro          # 30 aawazein
python -m astra.cast --n 12 --engine dummy           # bina model test (phone par bhi)
python -m astra.cast --n 20 --engine parler --design-refs   # pocket ke liye clips
```

**Kaise kaam karta hai:**

1. **Banao:** n ki 4 guna 'ummeedwar' aawazein. Har ek ka ek nuskha hota hai:
   - Kokoro: 4 Hindi voices ka random mel (`hf_alpha*0.42+hm_psi*0.38+hm_omega*0.20`)
   - Sab engines par:
     - `pitch` −4 se +3
     - `formant` 0.86 se 1.18 (gale ka size, **naya**)
     - bass/treble, speed, kabhi-kabhi kharash
2. **Suno:** har ummeedwar se ek test line bulwao.
3. **Jaancho:** judge se quality. Tooti ya kharaab aawaz hata do.
4. **Alag chuno:** har aawaz ka 'fingerprint' (MFCC + pitch). Phir *farthest-point* chunav:
   har agli aawaz pehle chuni gayi sab aawazon se sabse alag ho. Isse 30 aawazein 30 alag log
   jaisi lagti hain, ek aadmi ke 30 rang jaisi nahi.
5. **Likho:**
   - `config/voices_cast.yaml` (har aawaz: nuskha + note jaise "aurat, halki aawaz, ~210 Hz")
   - `output/cast/CAST_07.wav` (har aawaz ka sample)
   - `output/cast/_sab_aawazein.mp3` (saari aawazein ek ke baad ek)

Kisi kirdaar ko aawaz dena ho to `voices_cast.yaml` se block copy karke `voices.yaml` mein
`MEERA:` ke neeche daal do.

**Formant shift kyun zaroori hai:** pitch badalne se sirf 'sur' badalta hai. Formant badalne
se gale ka size badalta hai (bachcha/aurat/bhaari aadmi/rakshas). Dono ko alag ghumane se
ek hi base aawaz se bahut alag log bante hain. (`voice_fx.formant_shift`: har frame ka spectral
envelope cepstrum se nikaal kar frequency mein khinchte hain; pitch wahi rehti hai.)

**Pocket + Parler wala raasta (sabse zyada alag aawazein):** Parler shabdon se aawaz design
karta hai, par slow hai. `--design-refs` har kirdaar ki ek baar 6-8 sec ki clip banata hai.
Phir `pocket` engine us clip se har line tez clone karta hai. Aap apni ya dost ki clip
(ijazat se) bhi `voices_ref/` mein rakh sakte ho.

---

## 3. Best-of-N — har line ke kai version, sabse achha chuna

```bash
python -m astra.render stories/kaali_raat_ep1.story --candidates 3
```
`voices.yaml` mein kirdaar ke card par `candidates: 4` likh do to sirf us kirdaar ke liye.

Har line n baar banti hai. Har version ka seed alag hota hai aur speed ±4-7% badalti hai,
isliye Kokoro jaise fixed engine se bhi alag versions milte hain. Judge
(`listener/judge.py`) har version ko number deta hai:

| Jaanch | Kaise | Kab |
|---|---|---|
| **Sahi shabd** | ASR se sun kar script se milao (CER). Sabse zyada wazan. | judge packages installed hon |
| **Quality** | UTMOS MOS | judge packages installed hon |
| **Zindagi** | Pitch utaar-chadhaav emotion ke lakshya ke kareeb? (darr 3.2 st, dukh 1.6 st...) | hamesha |
| **Speed** | Akshar/sec sahi range mein? | hamesha |
| **Pehchaan** | Kirdaar ki pehli line jaisi aawaz? (episode bhar consistency) | hamesha |
| **Kharaabi** | Clipping, khaali output | hamesha |

`output/<naam>_lines.json` mein har line ke saare scores, chuna gaya version aur ASR text
(agar hai) save hota hai.

---

## 4. Kaan — koi bhi audio suno

```bash
python -m astra.listen output/kaali_raat_ep1.wav              # apni audio
python -m astra.listen kisi_ki_kahani.mp3                     # kisi aur ki
python -m astra.listen meri.wav --profile profiles/mera_style.json --deep
python -m astra.render stories/x.story --listen               # banate hi khud sune
```

**Kya naapta hai** (`listener/features.py`, sirf numpy, phone par bhi):

| Naap | Matlab | Kaise |
|---|---|---|
| lufs, peak, clipping | loudness, phati aawaz | ITU loudness (pyloudnorm) |
| clicks/min | jodon par 'tik' | sample-jump vs aas-paas ka level |
| speech_ratio, pause_median, lambi chuppi | rukne ka andaaz | YIN pitch + 300-3400 Hz urja se speech pehchaan |
| speech_to_bg_db | dialogue background se kitna upar | apne render mein stems se sahi; doosre audio mein andaaza |
| syl_rate | bolne ki speed | envelope ki 2-10 Hz chotiyan |
| f0_var_st | **monotony** (TTS ki sabse badi pehchaan) | har speech-patti mein pitch ka std (semitone) |
| tilt_db, centroid | dabi hui ya chubhti aawaz | spectrum |
| rt60_est | gunj | speech khatam hone ke baad urja kitni tez girti hai |
| stereo_width | baayein-daayein phailaav | side/mid |

Report Hinglish mein aati hai. Har kami ke saath batata hai ki kya karna hai:

```
Kul score: 72.0/100
- [5.5] aawaz mein utaar-chadhaav: 5.09 (lakshya 2.6). Pitch bahut uchhal rahi hai...
- [1.6] dialogue vs background: 12.7 (lakshya 16.0). Background dialogue ko dabaa raha hai...
```

**Jaanch kaise ki:** naap waale functions ko aise test signals par chalaya jinka sahi jawab
pehle se pata tha:

| Naap | Asli value | System ne naapa |
|---|---|---|
| pitch | 180 Hz | ~178 Hz |
| utaar-chadhaav | ±3 st | range 6.1 st, std 2.08 |
| speed | 4 akshar/sec | 3.75 |
| gunj (rt60) | 0.3 / 0.6 / 1.0 / 2.0 s | 0.28 / 0.62 / 1.14 / 2.14 s |

---

## 5. Profile — pasandeeda audio se lakshya seekhna

```bash
python -m astra.listen --make-profile pasand1.mp3 pasand2.mp3 -o profiles/mera_style.json
```

Har reference ko 60 sec ke tukdon mein sunta hai. Har naap ka median aur phailaav nikaalta hai,
aur wahi 'lakshya' ban jaata hai. Ab critic aur improve aapke pasandeeda style ke hisaab se
jaanchte hain, mere default lakshya se nahi.

Profile mein sirf **number** hote hain (gap kitna, speed kitni, gunj kitni). Kahani, shabd ya
aawaz copy nahi hoti. Reference wahi audio lo jo aapke paas jaayaz taur par hai.

---

## 6. Auto-improve — banao, suno, sudhaaro

```bash
python -m astra.improve stories/kaali_raat_ep1.story --rounds 6
python -m astra.improve stories/kaali_raat_ep1.story --profile profiles/mera_style.json --mp3
```

Har round mein ye hota hai:

1. `render_story(params)`. TTS lines cache se aati hain, isliye ek round sirf mixing ka hota
   hai, kuch seconds ka.
2. Kaan se naap.
3. Critic score deta hai aur kamiyon ko knobs mein badalta hai:

| Kami | Knob |
|---|---|
| background zyada | `bg_gain_db` ↓, `duck_amb` ↑ |
| gap lamba | `gap_scale` ↓ |
| tez bolna | `speed_scale` ↓ (lines dobara banengi) |
| gunj zyada | `reverb_wet_db` ↓ |
| dabi aawaz | `presence_db` ↑, `treble_db` ↑ |
| sapaat aawaz | `candidates` ↑, `expressive_bias` ↑ (zyada versions, zindagi wala chuno) |
| click | `fade_ms` ↑ |

4. Score badha to naya best rakho. Nahi badha to pichhle best par wapas jao aur kadam aadha karo.
5. Lakshya mil jaaye ya sudhaar rukk jaaye, to band.

Output:
- `output/<naam>_best.wav`
- `output/<naam>_best_params.json` (agle episode mein `--params` se use karo)
- `output/<naam>_improve_log.txt`

Example run (dummy aawaz par): score 83.7 → 89.5, 5 round, ~27 second.

**Jo mixing se theek nahi hota** (jaise monotone TTS), improve aakhir mein alag se batata hai.
Uske liye 3 raaste hain: emotion tags badhao, candidates badhao, ya woh line khud record karo.

---

## 7. GitHub Actions (phone se)

Actions → **ASTRA Awaaz** → Run workflow:

| mode | kya karta hai |
|---|---|
| `render` | episode + `--listen` report (log mein) |
| `improve` | auto-sudhaar, best version |
| `cast` | n aawazein, `voices_cast.yaml` + samples |

`engine`: kokoro (default) / pocket / parler / dummy. Sab kuch **astra-output** artifact mein
download ke liye milta hai.

---

## 8. Kya test hua, kya nahi (imaandari se)

**Yahan chala kar dekha:**
- numpy kaan (upar ke test signals)
- critic aur improve loop
- best-of-N
- voice factory (dummy aawaz par)
- formant shift (spectrum ka centroid 0.85x / 1.15x / 1.3x par 0.82 / 1.19 / 1.41 guna)

**Sirf nakli module se jaancha:** Kokoro, Pocket, Parler, UTMOS, Squim aur ASR ke code ka
flow. Asli models yahan download nahi ho sakte the. Pehli GitHub run mein error aaye to
log bhejna.

**Asli Kokoro/Pocket par:** har line kitne second legi aur best-of-N kitna fark daalega, ye pehli
run mein hi pata chalega.

**Pocket-TTS Hindi:** model card khud ise early research release kehta hai. Wahan likha hai ki
100 mein se 1 case mein model ruka nahi, aur Hindi text bina punctuation ke behtar chalta hai.
Engine punctuation apne aap hata deta hai.

**Numpy speaker fingerprint:** deep model (ECAPA) jitna sahi nahi hai. Aawazon ko alag rakhne ke
liye kaafi hai, pehchaan ke liye nahi.

---

## Sources

- Kokoro-82M: https://huggingface.co/hexgrad/Kokoro-82M , https://github.com/hexgrad/kokoro
- Pocket-TTS Hindi: https://huggingface.co/saryps-labs/pocket-tts-hindi
- Indic Parler-TTS: https://huggingface.co/ai4bharat/indic-parler-tts
- IndicConformer Hindi ONNX: https://huggingface.co/OpenVoiceOS/ai4bharat-indicconformer-hi-onnx
- UTMOS PyTorch: https://huggingface.co/Blinorot/UTMOS-PyTorch
- TorchAudio-Squim: https://docs.pytorch.org/audio/master/tutorials/squim_tutorial.html
- kNN-VC (agla step, voice conversion): https://github.com/bshall/knn-vc
