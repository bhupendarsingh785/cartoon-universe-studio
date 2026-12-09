# ASTRA Awaaz v4 — Hindi audio drama system (sirf phone + GitHub, bina GPU)

> **v3:** har maang ka number wala test (`python -m tests.verify`, 49/49 PASS), 7 realism filters,
> kahani samajhne wala dimaag (kai sources + optional LLM + anubhav), aur line-level khud sudhaar.
> Poori jaankari: **GUIDE_V3.md**, test nateeje: **VERIFY_REPORT.md**.
>
> **v4:** asli Kokoro Hindi (kokoro-onnx, bina torch/HF token), WORLD vocoder, Whisper se 'sahi shabd'
> jaanch (`python -m astra.wordcheck`), 2 nayi kahaniyan (haveli + train), 11 kirdaar. Dekho **GUIDE_V4.md**.

> **v2 mein naya:** voice factory (ek jhatke mein 30+ aawazein), best-of-N (har line ke kai
> version, sabse achha chuna jaata hai), 'kaan' (koi bhi audio sun kar report), aur
> auto-improve loop (banao, suno, sudhaaro). Poori jaankari: **GUIDE_V2.md**.
> Ye README v1 ka hissa (story format, effects, jagah, mixing) samjhata hai, jo ab bhi waisa hi hai.

Ye system ek `.story` file (kahani + cues) leta hai aur poora mixed episode bana deta hai:
kirdaaron ki aawazein, jagah ki gunj, doori, baayein-daayein, kadam, bhediya, chamgadad,
hawa-jhingur ka background, darr wala music, aur aakhir mein YouTube/phone ke layak loudness.

---

## 1. Seedhi baat: Headfone jaisi aawaz kahan se aati hai

Headfone ki *Danny (Danny D'Costa)* aur *Rudra* jaisi kahaniyon mein do cheezein hoti hain:

1. **Insaani voice actors** jo acting karte hain (saans, rukna, kaanpna).
2. **Sound design**: har aawaz kisi jagah mein, kisi doori par, kisi disha se.

Ye system dusra hissa (sound design) poori tarah karta hai. Pehle hisse ke liye teen raaste hain:

| Raasta | Kitna asli | Kahan chalta hai |
|---|---|---|
| `recorded`: aapki ya dost ki recording (ijazat se) | sabse asli | phone |
| `kokoro`: Kokoro-82M, 4 Hindi voices + unka mel (**default**) | achha, tez | GitHub Actions (CPU) |
| `pocket`: Pocket-TTS Hindi, chhoti clip se clone | achha, har kirdaar alag | GitHub Actions (CPU) |
| `parler`: AI4Bharat Indic Parler-TTS, shabdon se aawaz design | achha, par slow | GitHub Actions (CPU) |
| `espeak` / `dummy` | robot / nakli | sirf test ke liye |

**Sabse achha tareeka (hybrid):** saari lines Kokoro/Pocket se banao, aur jo 5-10 sabse emotional
lines hain (cheekh, rona, vampire ki dhamki) unhe khud record karo. System apne aap
recording ko TTS ki jagah laga deta hai, aur us par kirdaar ke saare effects bhi.

---

## 2. Folder aur files

```
astra-awaaz/
├── astra/                  # system ka code
│   ├── utils.py            # buniyaadi audio kaam (load/save, filter, fade, envelope)
│   ├── script_parser.py    # .story file -> events ki list
│   ├── tts.py              # text -> aawaz (recorded/kokoro/pocket/parler/espeak/dummy) + cache
│   ├── cast.py             # VOICE FACTORY: ek jhatke mein n alag aawazein
│   ├── listen.py           # koi bhi audio suno + report / profile seekho
│   ├── improve.py          # banao -> suno -> sudhaaro (auto loop)
│   ├── listener/           # 'kaan': features.py, judge.py, critic.py, deep.py
│   ├── voice_fx.py         # kirdaar ka rang (pitch, bass, vampire, fusfusahat, darr)
│   ├── space.py            # jagah: gunj (reverb), doori, baayein-daayein
│   ├── sfx.py              # sound effects: library file ya numpy se banaye hue
│   ├── mixer.py            # timeline, 4 bus, ducking, master
│   └── render.py           # command line: sab ko jodta hai
├── config/
│   ├── voices.yaml         # har kirdaar ki aawaz ka card
│   └── locations.yaml      # har jagah ki gunj + background
├── stories/
│   └── kaali_raat_ep1.story   # example episode (original vampire kahani)
├── assets/sfx/             # asli sound effect files yahan daalo
├── recordings/             # insaani recordings yahan (L003.wav jaise)
├── scripts/termux_setup.sh # phone setup
├── .github/workflows/render.yml  # GitHub par apne aap episode banana
├── requirements.txt        # numpy, scipy, pyyaml, pyloudnorm
├── requirements-tts.txt    # Kokoro, Pocket (GitHub par)
├── requirements-judge.txt  # MOS + Hindi ASR (deep kaan)
├── config/mix.yaml         # mixing ke knob (improve inhe ghumata hai)
└── GUIDE_V2.md             # v2 ki poori guide
```

---

## 3. Ek line ka safar (example ke saath)

Story mein ye line hai:

```
RAKTESH (rahasya, door, right): सदियों बाद... कोई मेहमान आया है।
```

Iske saath ye hota hai:

1. **script_parser.py** ise event banata hai:
   `{id: L012, speaker: RAKTESH, emotion: mysterious, distance: far, pan: 0.7, text: ...}`
2. **tts.py → speak()**
   - Pehle dekhta hai: `recordings/RAKTESH/L012.wav` hai? Ho to wahi.
   - Nahi to `voices.yaml` se RAKTESH ka card: Kokoro, `hm_omega*0.85+hf_beta*0.15` ka mel,
     speed 0.9, aur 'mysterious' emotion se speed thodi aur kam. `candidates: 3` hai, to
     3 version bante hain aur judge sabse achha chunta hai (GUIDE_V2.md dekho).
   - Bani aawaz `cache/tts/` mein save. Agli baar dobara nahi banegi.
3. **voice_fx.py → apply_voice_chain()**: card ke hisaab se `pitch -3.5` (moti), `formant 0.88` (bada gala),
   `bass +4`, `creature 0.65` (ek octave neeche ki parat + kharash), phir compressor.
4. **utils.match_rms()**: har line ek jaisi loudness par (-20 dB).
5. **space.py → place_in_space()**: `door` matlab -11 dB, 4500 Hz se upar kaat, gunj 1.7 guna,
   25 ms der. `right` matlab daayein kaan mein zyada. Jagah `haveli_hall` hai, to 2.2 sec
   ki pathar wali gunj.
6. **mixer.py**: line timeline par cursor ki jagah lagti hai, cursor aage badhta hai
   (mysterious line ke baad thoda lamba gap).
7. Aakhir mein **master**: jab RAKTESH bol raha hai, hawa aur music apne aap 7-9 dB dheeme
   (ducking). Phir poora episode -16 LUFS par, limiter -1 dB par.

---

## 4. Story kaise likhein (.story format)

```
@title Kaali Raat — Episode 1          # naam
@gap 0.45                             # do lines ke beech ka gap (sec)
@scene jungle_raat                    # jagah (locations.yaml ki key). Background apne aap.

NARRATOR: text                                     # seedhi line
MEERA (dar, left): text                            # darri hui, baayein se
KABIR (fusfusahat, right, paas): text              # fusfusahat, daayein, bilkul paas
BABA (kamzor, mid, left, overlap=0.2): text        # pichhli line khatam hone se 0.2s pehle
RAKTESH (evil, echo, door, left): text             # door se, bahut gunj ke saath

[SFX kadam surface=stone count=5 pace=0.6 pan=left->right dist=mid at=-0.5 vol=-3 wait]
[SFX bhediya dist=bahut_door pan=left]
[AMB hawa jhingur vol=-24]    # background badlo
[AMB off]
[MUSIC dar_dhun vol=-22 fade=4]
[MUSIC off fade=1]
[PAUSE 1.5]
```

**Line ke tags** (comma se alag, kisi bhi kram mein):

| Kis cheez ka | Likh sakte ho |
|---|---|
| emotion | normal, dar, gussa, dukh, khushi, rahasya, kamzor, chillana, evil |
| style | fusfusahat (whisper), phone, echo |
| disha | left/baayein, right/daayein, center, ya number -1 se 1, ya `pan=left->right` |
| doori | paas, mid, door, bahut_door |
| overlap | overlap=0.3 |

**SFX ke options**

| Option | Matlab |
|---|---|
| `at=-0.5` | cursor se 0.5s pehle (pichhli line ke upar). `at=1` = 1s baad |
| `wait` | SFX khatam hone tak agli line ruke |
| `dist=` | paas / mid / door / bahut_door |
| `pan=` | left / right / 0.3 / left->right (chalti aawaz) |
| `vol=` | dB mein (+3 tez, -6 dheema) |
| `seed=` | same effect ka alag version |
| baaki | generator ko: `count=`, `surface=stone/wood/gravel/grass`, `pace=`, `bpm=` |

**Uplabdh effects** (Hindi ya English naam):
hawa, jhingur, baarish, aag, sannata, ghadi (beds) •
kadam, darwaza, dhadkan, bijli, chamgadad, bhediya, kutta, ullu, ghanta, saans, jhatka (one-shot) •
dar_dhun, tanav (music).

---

## 5. Har file ke functions aur unka kaam

### utils.py
| Function | Kaam |
|---|---|
| `sec(s)` | seconds → samples |
| `db_to_gain(db)` | dB → guna (−6 dB ≈ 0.5) |
| `to_mono / to_stereo` | shape badalna |
| `resample(x, sr_from)` | kisi bhi rate ko 44100 par |
| `fade(x, in, out)` | shuru/aakhir mein fade, 'tik' hatana |
| `trim_silence(x)` | TTS ki aage-peeche ki khaali jagah kaatna |
| `match_rms(x, db)` | har line ek jaisi loudness |
| `load_audio / save_wav / save_mp3` | file padhna/likhna (mp3 ke liye ffmpeg) |
| `lowpass / highpass / bandpass` | filters (Butterworth) |
| `envelope(x)` | har pal aawaz kitni tez hai (ducking, compressor ke liye) |
| `place(canvas, clip, start)` | timeline par clip jodna |

### script_parser.py
| Function | Kaam |
|---|---|
| `parse_story(path)` | poori file → `(meta, events)` |
| `_parse_tags()` | `(dar, left, door)` → emotion/pan/distance |
| `_parse_kv()` | `count=5 wait` → dict |
| `_parse_pan()` | `left->right` → (-0.7, 0.7) |

### tts.py
| Cheez | Kaam |
|---|---|
| `speak(line, voice)` | recording → warna engine; cache ke saath |
| `RecordedEngine.find()` | `recordings/<SPEAKER>/<ID>` ya `recordings/<ID>` dhundhna |
| `ParlerEngine.describe()` | kirdaar card + emotion → English varnan |
| `ParlerEngine.synth()` | Parler se aawaz (pehli baar model load) |
| `split_long()` | 22 shabd se lambi line ko todna (Parler lambi line bigaadta hai) |
| `EMOTION_DESC` | emotion → Parler ke shabd |

### voice_fx.py
| Function | Kaam |
|---|---|
| `pitch_shift(x, st)` | phase-vocoder se pitch badlo, lambaai wahi |
| `eq(bass, treble, presence)` | bhaari/halki/saamne |
| `compress()` | dheemi-tez ka fark kam, aawaz 'paas' lage |
| `creature(depth)` | vampire: octave-neeche parat + kharash + 14 ms double |
| `whisper()` | gala hatao, saans ka shor daalo |
| `tremble()` | darr ka kaampan |
| `phone()` | 350–3400 Hz + ghisaav |
| `apply_voice_chain()` | upar ke sab, kirdaar card ke hisaab se, sahi kram mein |

### space.py
| Function | Kaam |
|---|---|
| `make_ir(rt60, predelay, damping...)` | jagah ka 'fingerprint': marta hua shor + deewar ki goonjein; treble jaldi marta hai |
| `reverb(x, loc)` | FFT convolution se gunj |
| `pan_mono(x, pan)` | constant-power baayein/daayein, chalti aawaz bhi |
| `place_in_space(x, loc, pan, distance)` | doori filter → der → pan → gunj → jodo |
| `DISTANCE` table | paas/mid/door/bahut_door ke number |

### sfx.py
| Cheez | Kaam |
|---|---|
| `get_sound(name, duration, params, seed)` | pehle `assets/sfx/` mein file, warna generator |
| `loop_to()` | chhoti recording ko crossfade se lamba bed |
| `gen_*` (19 generators) | numpy se aawaz banana: hawa = brown noise + jhonke; jhingur = 4–5 kHz chirp; bhediya = upar-neeche jaati harmonic tone; kadam = thud + surface ki aawaz |
| `ALIASES` | Hindi naam → generator |

### mixer.py
| Function | Kaam |
|---|---|
| `Mixer.line()` | TTS → fx → loudness → space → dialogue bus, cursor aage |
| `Mixer.sfx()` | effect → space → sfx bus; `wait` ho to cursor aage |
| `Mixer.scene()` | jagah badlo + uska background shuru |
| `Mixer.amb / music` | background/music segment kholna-band karna |
| `_render_beds()` | sab segments ko crossfade ke saath banana |
| `_duck()` | bolte waqt amb −7 dB, music −9 dB |
| `master()` | jodo → halka compressor → −16 LUFS → limiter |
| `limiter()` | lookahead limiter, koi clipping nahi |

### render.py
`python -m astra.render <story> [--engine X] [--mp3] [--stems] [--lufs -16] [--script-only]`
Har baar `recordings/<story>_lines.txt` bhi banata hai, jisme recording ke liye har line ka ID hota hai.

---

## 6. Chalana

### Phone (Termux) — test aur mixing
```bash
git clone <aapka-repo> && cd astra-awaaz
bash scripts/termux_setup.sh
python -m astra.render stories/kaali_raat_ep1.story --engine dummy --mp3
```
`dummy` mein shabd nahi hote, sirf bolne ki lay. Isse aap timing, effects aur mixing sun
sakte ho. `--engine espeak` se asli Hindi shabd aate hain, par robot jaise.

### GitHub Actions — asli AI aawaz
1. huggingface.co par account → `ai4bharat/indic-parler-tts` page par access maango (model gated hai).
2. Settings → Access Tokens → "Read" token.
3. GitHub repo → Settings → Secrets and variables → Actions → `HF_TOKEN`.
4. Actions → **Episode banao** → Run workflow → story aur engine chuno.
5. Khatam hone par run ke page par **episode** artifact se mp3 download karo.

Kuch baatein:
- Pehli run mein model (~3.5 GB) download hota hai, phir cache se aata hai.
- Bani hui lines cache mein rehti hain. Sirf badli hui lines dobara banti hain.
- Parler CPU par slow hai. Har line kitne second legi, maine test nahi kiya (yahan model
  download nahi ho sakta tha). Pehli baar chhoti story se time naap lo.
- Free runner 6 ghante tak chalta hai. Bada episode ho to 2-3 hisson mein todo.

---

## 7. 25–35 alag aawazein kaise

Parler mein Hindi ke 4 speakers hain (Rohit, Divya, Aman, Rani). Har ek se kai kirdaar banao:
- `description` badlo: "old and shaky", "young and husky", "heavy and slow"
- `pitch` −5 se +4 tak
- `bass` / `treble` / `saturate`
- `seed` tay rakho, taaki har episode mein kirdaar ki aawaz same rahe

Bachche ki aawaz: Divya/Rani + pitch +3 + treble +2 + "young child" description.
Boodhi aurat: Rani + pitch +1 + bass −3 + saturate 1.3 + "old, frail".

---

## 8. Kya abhi nahi hai (imaandari se)

- **Parler ka asli test baaki hai.** Code ka flow mock se jaancha gaya, asli model nahi chalaya
  ja saka. Pehli run mein koi error aaye to log bhejna.
- **Procedural effects asli recording jaise nahi hain.** Hawa, jhingur, baarish achhe hain;
  bhediya aur darwaza theek-thaak hain. Freesound (CC0) se asli files `assets/sfx/` mein daaloge
  to bada fark padega.
- **Voice conversion (RVC) nahi hai.** Agla step: apni ek recording ko alag-alag kirdaaron mein
  badalna. Ye CPU par chal sakta hai, alag module banega.
- **Music bas dheema drone hai.** Asli background score ke liye royalty-free tracks `assets/sfx/`
  mein `dar_dhun.mp3` naam se daal do, wahi chalega.

---

## 9. Galti aaye to

| Error | Hal |
|---|---|
| `SFX 'xyz' na library mein mila` | spelling dekho, ya `assets/sfx/xyz.wav` daalo |
| `line N samajh nahi aayi` | `NAAM (tags): text` format, colon zaroori |
| `location 'x' locations.yaml mein nahi` | key jodo, ya `default` chalega |
| Parler 401/403 | HF_TOKEN secret, aur model page par access mila ya nahi |
| Aawaz bahut dheemi/tez | `voices.yaml` mein `level_db`, ya `--lufs -14` |
