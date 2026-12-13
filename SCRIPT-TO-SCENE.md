# SCRIPT → AUDIO → SCENE
## Poora deep document — kaise kahani se video banti hai

**Repo:** `cartoon-universe-studio` · **Audio:** ASTRA Awaaz · **Video:** plus2 engine
**Aakhri video:** `kamra-nau-staging.mp4` — 3:45, sync 0.06s, QC 12/12, inspect 0 shak

---

# 0. EK NAZAR ME

```
kahani.md
   │
   ▼
[1] SCRIPT PARSER  ────────────►  kahani.json        76 lines {who, text, bhav}
   │
   ▼
[2] AUDIO ENGINE (ASTRA)  ─────►  audio.mp3 + timeline.json
   │   ├─ har kirdaar ki alag awaaz (pitch/formant/pace)
   │   ├─ har line ka start/end (yahi aage sab kuch chalata hai)
   │   ├─ EQ fix (dabbi awaaz saaf)
   │   └─ mausam/ambience (physics se level)
   │
   ▼
[3] SCENE BUILDER
   │   ├─ har line → ek shot
   │   ├─ jagah (world) chuno — kahani ki
   │   ├─ 3s rule (lambi line tod do)
   │   ├─ hoth (viseme) — asli audio energy se
   │   └─ action + bhav + camera + staging + dastak
   │
   ▼
[4] RENDER (30 parallel chunk)  ─►  30 mp4 → merge → audio jodo
   │
   ▼
[5] JAANCH (6 test)  ────────────►  0.06s, 12/12, 0 shak
```

**Sabse zaroori niyam:** **audio hi ghadi hai.** Video audio ke hisaab se chalta hai, ulta nahi.

---

# STAGE 1 — SCRIPT PARSER

## 1.1 Input: kahani.md

Insaan ki likhi kahani — headings, image links, kuch bhi ho sakta hai.
**Sirf kahani ka text liya jaata hai**, baaki chhod diya jaata hai (Arjun ka niyam).

## 1.2 Output: kahani.json

```json
[
  {"who": "narrator", "text": "रात के ग्यारह बजे थे।", "bhav": "suspense"},
  {"who": "vinod",    "text": "कौन है?",              "bhav": "fear"},
  {"who": "buddha",   "text": "नौ नंबर मत खोलना।",     "bhav": "warning"}
]
```

Teen field. Bas.

| Field | Kya | Kaun deta hai |
|---|---|---|
| `who` | kaun bol raha hai | text se (quotes, naam) |
| `text` | line | jaisa hai waisa |
| `bhav` | bhav (suspense/fear/warning) | context se |

**Kamra-nau ka asli break-up:** 76 lines — narrator **70**, vinod **3**, buddha **2**, ghost **1**.

## 1.3 Kirdaar → awaaz

Har `who` ko ek voice profile milti hai (ASTRA `cast.py`):

| Kirdaar | Awaaz | pitch | pace | F0 |
|---|---|---|---|---|
| narrator | `shubh_hi_stories_dramatic` | −0.10 | 0.96 | 110 Hz |
| vinod | `ratan_hi_latenight_warm` | −0.12 | 0.98 | 190 Hz |
| buddha | (wahi speaker) | **−0.30** | 0.82 | 106 Hz |
| ghost | (wahi speaker) | **−0.42** | 0.70 | 114 Hz |

**Niyam:** ek hi speaker se alag kirdaar — **pitch + formant + pace** se alag karo.
Sirf pitch badalne se awaaz "chipmunk" lagti hai; formant bhi badalna padta hai.

---

# STAGE 2 — AUDIO ENGINE (ASTRA Awaaz)

## 2.1 Architecture

```
astra/
├── cast.py         (230)  kirdaar → voice profile
├── tts.py          (398)  Kokoro TTS, 11 voicepack
├── voice_fx.py     (247)  pitch/formant/bass/treble
├── space.py               doori + disha (physics)
├── mixer.py        (249)  sab jodo, loudness, ducking
├── sfx.py          (515)  23 SFX generator (barish, bijli, qadam)
├── realism.py      (170)  saans, micro-pause, jitter
├── improve.py      (192)  EQ, de-esser, presence
├── listen.py              Whisper se CER jaanch
└── render.py              CLI
```

## 2.2 Timing — sabse zaroori output

Audio render karte waqt **har line ka start/end** likha jaata hai:

```json
{
  "total": 225.5,
  "lines": [
    {"i": 0,  "who": "narrator", "start": 0.00,   "end": 2.94, "text": "रात के ग्यारह बजे थे।"},
    {"i": 1,  "who": "narrator", "start": 2.94,   "end": 6.80, "text": "..."}
  ]
}
```

**Yeh timeline hi poori video ki neev hai.** Iske bina sync namumkin.

## 2.3 Dabbi awaaz ka problem (aur fix)

Kokoro ka raw output **341 Hz spectral centroid** deta hai — sunne me dabbi/telephone jaisa.
Insan ki awaaz ka target:

| Band | Target |
|---|---|
| 0–300 Hz | 15% |
| 300 Hz–1 kHz | 30% |
| 1–3 kHz | 30% |
| 3–6 kHz | 15% |
| 6–8 kHz | 10% |

**Fix** (`tools-astra/eq_fix.py`) — sweep se best params:
```
highpass=110, lowshelf=250:-12, eq=2400:+13, eq=5500:+8
```
**Nateeja: centroid 341 → 1349 Hz.** Yeh lazmi hai.

## 2.4 Mausam / ambience layer

`sfx.py` me 23 generator — barish, bijli, hawa, aag, jhijhi, qadam, dastak.
Har ek ka level **physics se**:

```
gain = 1 / r                    (doori)
cutoff = 20000 / (1 + 0.155 r)  (hawa ka absorption)
azimuth = atan2(dx, dy)         (disha: x = daayein, y = aage)
```

Yani dur ki barish **dabbi aur dheemi**, paas ki **tez aur saaf**. Yeh khud se hota hai.

## 2.5 Final audio chain

```
per-line TTS → voice_fx (pitch/formant) → space (doori/disha)
   → mixer (line ke hisaab se jodo)
   → sfx layer (mausam, qadam, dastak)
   → improve (EQ, de-esser, presence)
   → loudness normalise (-16 LUFS)
   → audio.mp3
```

**Kamra-nau:** 225.46s, 4 awaaz, barish ki layer poore 3:45.

---

# STAGE 3 — SCENE BUILDER

Yahan se **timeline** (audio) ko **drishya** me badla jaata hai.

## 3.1 Har line → ek shot (`make_shots_from_lines.py`, 143 lines)

```python
for line in timeline["lines"]:
    shot = {
        "id": next_id(),
        "line": line["i"],
        "start": line["start"],
        "dur": line["end"] - line["start"],
        "desc": line["text"],
        "world": "room",           # aage badlega
        "cast": [{"name": who_to_name(line["who"])}],
        "objects": objects_from_text(line["text"]),
    }
```

**Gap ka niyam:** ek line khatam, agla shuru — beech ka gap **agle shot me jod do**.
Warna drift aata hai (0.2s per gap, 76 line = 15s).

## 3.2 Jagah (world) chuno — `set_worlds_kamra.py`

Yeh **sabse zaroori faisla** hai. Kahani ki jagah engine me honi chahiye.

```python
ACTS = [
    (0,  12, "lodge_bahar", "rain",  ["vinod", "buddha"]),  # bahar, lodge ka darwaza
    (12, 25, "room",        "rain",  ["vinod", "buddha"]),  # kamra 9
    (25, 49, "room",        "rain",  ["vinod"]),            # dastak
    (49, 59, "room",        "rain",  ["vinod"]),
    (59, 69, "lodge_bahar", "rain",  ["vinod", "buddha"]),  # bhaag kar counter
    (69, 76, "lodge_bahar", "clear", ["vinod", "buddha"]),  # chhat par parchhai
]
```

**Niyam:** scene me **sirf uske kirdaar**. Boodha neeche counter par, Vinod upar kamre me —
dono ek saath kabhi nahi. (Yeh bug pehle tha: dono ek kamre me khade dikhte the.)

**12 world maujood hain:** `parvat, gufa, gufa_andar, jharna, jheel, nala, nadi_ghat,
ghana_jungle, shehar2, gaon2, lodge_bahar, purani_sadak`
**26 building:** `lodge, ruined_house, burnt_house, chawl, shop_row, kirana, bank, hospital2...`

## 3.3 3-second rule (`breakdown_shots.py`, 92 lines)

Ek shot **3 second se lamba nahi**. Lambi line ko tod do:

```
line 5.2s → shot A 3.0s + shot B 2.2s
```

Aur **camera badlo** har hisse me — warna duplicate drishya (yeh bug pehle tha: 47/107 shots same).

## 3.4 Hoth (viseme) — `make_visemes.py` (90) + `attach_visemes.py` (79)

7 shape: `closed, teeth, round, open, wide, small, rest`

**Sabse zaroori:** viseme **asli audio energy** se banao, akshar se nahi.
```
RMS < 0.012  →  koi cue nahi (chup)  →  hoth band
```
Warna chup jagah par bhi hoth hilte hain (pehle 4503 cue the, ab 1201).

**Aur:** viseme **sirf us kirdaar ko** jise bolna hai. Narrator/ghost ke hoth nahi hilte.
(Kamra-nau: 107 shot me se sirf **8** shot me koi bolta hai — 89 cue.)

## 3.5 Cinematic timeline — `cinematic_timeline.py` (235 lines)

Yeh sabse bada hissa hai. Har shot ko 6 cheezein deta hai:

### (a) ACTION — 28 pose
```
भाग/दौड़        → run
रुक गया/जम गया   → shiver
दरवाज़ा खोल/खोला → point
हाथ बढ़ा/हैंडल    → point
लेट गया/पलंग      → lie
बैठ              → sit
हँस              → laugh
सोच/याद          → think
(koi nahi)        → stand
```

### (b) BHAV (emotion)
Line ka bhav → warna **act ka base bhav**.
```
dar/dara/कांप     → scared
अचानक/क्या        → surprise
मुस्कुरा/हँस      → happy
(koi nahi)        → act ka base
```
**Niyam:** ek bhav ko aage tak **carry mat karo** — warna horror me "happy" aa jaata hai
(yeh bug pehle tha: 43 shots me happy).

### (c) CAMERA — 6 type
```
wide · medium · close · detail · wide_low · over_shoulder
```
**Niyam:** ek hi line ke shots me **camera dohrana nahi** (per-line history).

### (d) ZOOM — har shot ko apni framing
```
wide 1.00 · medium 1.30 · close 1.85 · detail 2.35
+ (shot_id × 7 % 5) × 0.04   ← halka farak, do shot kabhi same nahi
```
**Kirdaar nahi hai to zoom nahi** (warna aasman ke andhere me crop ho jaata hai).

### (e) STAGING — kirdaar kahan khada hai
**Yeh sabse naya aur sabse zaroori hissa hai.**

```
दरवाज़े तक / हैंडल / दरवाज़ा खोल  →  x = 975   (darwaza)
खिड़की                          →  x = 300
आईने                            →  x = 720
बिस्तर / लेट गया / पलंग          →  x = 520
काउंटर / रजिस्टर                →  x = 700
```

Plus `cur_x` state — shot se shot position **yaad rehti hai**, teleport nahi.
Jagah 60px se zyada badle to `action: walk` + `from_x` → **chal kar jaata hai**.

**Kyun zaroori:** pehle kirdaar beech me khada rehta tha chahe line "दरवाज़े तक गया" bole.
Ab: bistar (520) → dastak → utha → **chala** (520→975) → **haath handle par**.

### (f) EVENT — dastak par darwaza
```
KNOCK = ("दस्तक", "खटखट", "खटके")
```
Us shot me `door` prop `knock: 1.0` ke saath → darwaza hilta hai + roshni ka jhatka.
Darwaze ke paas gaya ho (`x ≥ 900`) to bhi darwaza dikhta hai.

**`door` prop:** chaukat + panel + handle, `w/h` override se backdrop ke barabar (170×312 @ y=462).

## 3.6 Shot ka poora schema (23 field)

```json
{
  "id": 55, "line": 34, "start": 109.6, "dur": 2.5,
  "desc": "हाथ हैंडल पर रखा।",
  "world": "room", "time": "night", "weather": "rain",
  "cast": [{"name":"विनोद","x":975,"action":"point","expression":"scared",
            "visemes":[...],"top":"#2b4a8a","skin":"#c98a5e"}],
  "objects": [{"kind":"prop","preset":"door","x":1065,"y":462,"w":170,"h":312,"knock":0}],
  "cam": "close", "camera_angle": "close-up — darwaza (dastak)",
  "zoom": {"x":975,"y":440,"z":1.85},
  "emotion": "scared",
  "environment": {"indoor":true,"light":"lamp"},
  "continuity_reference": 54,
  "validation_status": "pending"
}
```

---

# STAGE 4 — RENDER

## 4.1 render_plus2.py (77 lines)

```python
async with async_playwright() as p:
    b = await p.chromium.launch(...)
    for shot in shots:
        pg = await b.new_page(1280×720)
        await pg.goto("http://local/plus2/render-plus2.html")
        await pg.evaluate("window.setupShot(s)", shot)
        # CUMULATIVE frames — rounding error jama na ho
        n = round((start+dur)*FPS) - round(start*FPS)
        for f in range(n):
            await pg.evaluate("window.renderFrame(t)", f/FPS)
            await pg.screenshot(...)
        ffmpeg → segNNN.mp4
    concat → OUT
```

**Sabse zaroori line:**
```python
n = int(round(en * FPS)) - int(round(st * FPS))
```
Agar `int(FPS*dur)` likho to har shot me 0.5 frame kat jaata hai —
**241 shots me 4.75 second gayab ho gaye the.**

## 4.2 30 parallel chunk

```
plan_chunks.py  →  30 contiguous slice (round-robin NAHI — scenes ulte-pulte ho jaate the)
GitHub Actions  →  30 job ek saath (matrix)
merge_chunks.py →  numeric sort (chunk2 se pehle chunk10 nahi!)
                →  RE-ENCODE concat (-c copy se 4.7s kat jaata tha)
```

## 4.3 Audio jodo

```bash
ffmpeg -i video.mp4 -i audio.mp3 -c:v copy -c:a aac -shortest final.mp4
```

---

# STAGE 5 — JAANCH (6 test)

| # | Tool | Kya naapta | Pass ka matlab |
|---|---|---|---|
| 1 | `verify_sync.py` | video vs audio duration, per-shot drift | farak ≤ 2 frame |
| 2 | `qc_video.py` | **12 test** (audio match, character, lip sync, action, emotion, timing, continuity, environment, missing/duplicate, completeness) | 12/12 |
| 3 | `inspect_video.py` | **har shot ka frame** — brightness, contrast, pichhle se farak | 0 shak |
| 4 | `check_visemes.py` | cue valid, shot ke andar | sab sahi |
| 5 | `check_physics.py` | 16 formula asli duniya se | sab match |
| 6 | `check_worlds.js` | 62 world/building bina browser | 0 kharab |

**Niyam:** 3 frame dekh kar "theek hai" **mana hai**. 107 shot hain to 107 frame naapo.

---

# 6. KAMRA-NAU KE ASLI NUMBER

| Cheez | Value |
|---|---|
| Kahani | 76 lines (narrator 70, vinod 3, buddha 2, ghost 1) |
| Audio | 225.46s, 4 awaaz, barish layer |
| Shots | 107 (longest 3.00s) |
| Worlds | `lodge_bahar` 45, `room` 62 |
| Actions | stand 81, point 8, sit 7, laugh 4, lie 3, shiver 3, run 2, think 2, bend 2 |
| Emotions | scared 48, neutral 42, surprise 18, happy 4 |
| Camera | wide 47, medium 27, darwaza 9, close 5, chehra 4 |
| Viseme | 8 shot, 89 cue |
| Render | 30 chunk × ~40s = ~12 min |
| Sync | **0.06s** |
| QC | **12/12** |
| Inspect | **0 shak** |

---

# 7. JO TOOTA THA (bug classes — dobara na ho)

| # | Bug | Root cause | Sabak |
|---|---|---|---|
| 1 | **4.75s frames gayab** | `int(FPS*dur)` truncation | cumulative `round(end*FPS) − round(start*FPS)` |
| 2 | **Scenes ulte-pulte** | `glob("chunk*.mp4")` alphabetical | numeric sort |
| 3 | **Scenes interleave** | round-robin chunking | contiguous slice |
| 4 | **4.7s concat loss** | `-c copy` boundary | re-encode |
| 5 | **ffmpeg 8 file me toota** | har file me literal | `tools/ffmpeg_bin.py` |
| 6 | **47/107 shots frozen** | room me sab kuch same | har shot ko apna zoom |
| 7 | **112/112 kirdaar khade** | action set hi nahi | line se action |
| 8 | **112/112 chehra neutral** | emotion set hi nahi | line + act ka base |
| 9 | **43 "happy" horror me** | bhav aage carry | carry sirf 1 shot |
| 10 | **Kirdaar darwaze tak nahi jata** | staging hi nahi thi | STAGE table + cur_x |
| 11 | **Do darwaze** | prop backdrop ke upar nahi | `w/h` override |
| 12 | **Prop fields drop** | `o: {night, indoor, flip}` | `w/h/knock` bhi pass karo |
| 13 | **Do chand** | maine naya banaya, pehle se tha | pehle check karo |
| 14 | **Viseme 4/241 shot** | `line.start` ghata raha tha, `shot.start` nahi | `off = shot.start` |
| 15 | **Mooch munh ke upar** | mooch hoth ke baad draw | mooch pehle |

---

# 8. ABHI BHI KYA NAHI HAI (saaf)

| Cheez | State | Kyun |
|---|---|---|
| **Photoreal AI video** | ❌ nahi ho sakta | Runway Free = 0 credits, koi video model nahi |
| **Phoneme-level lip sync** | ⚠️ heuristic | viseme akshar se, forced alignment nahi |
| **Darwaza khulna** | ✅ prop me hai | par kahani me khulta nahi — use nahi kiya |
| **Haath handle ko chhoona** | ⚠️ aadha | haath darwaze ki taraf badhta hai, handle ko chhoota nahi |
| **Doosri taraf ka aadmi** | ⚠️ jaan-boojh kar | kahani me bhooth hai — dikhana galat hoga |
| **SFX → drishya trigger** | ⚠️ aadha | dastak par darwaza hilta hai; baaki SFX par nahi |
| **Reaction shot** | ❌ nahi | dusre kirdaar ki pratikriya nahi dikhti |
| **Script parser (md → json)** | ❌ nahi | kahani.md se json **haath se** banti hai. Har nayi kahani par kaam. **Sabse bada gap.** |
| **set_worlds har kahani ke liye** | ⚠️ copy karni padti hai | `set_worlds_kamra.py` sirf is kahani ke liye likha hai |
| **Camera framing asli** | ⚠️ aadha | zoom hai, par chehra frame ka kitna bhare — nahi |

---

# 9. NAYA KAHANI BANANE KA TAREEKA (step by step)

```bash
# 1. kahani likho
nano stories/nayi-kahani.md

# 2. script banao (76 lines ka json)
#    ⚠️ ISKA KOI TOOL NAHI HAI — kahani.md se json abhi haath se banti hai (PLANNED)
#    Format: [{"who":"narrator","text":"...","bhav":"suspense"}, ...]

# 3. audio + timeline
cd tools-astra/astra-awaaz
python3 -m astra.render ../../stories/nayi.json --mp3 --out ../../stories/audio/nayi.mp3
cd ../..
python3 tools-astra/eq_fix.py stories/audio/nayi.mp3 stories/audio/nayi-eq.mp3

# 4. shots
python3 tools/make_shots_from_lines.py stories/audio/nayi.json stories/nayi-shots.json

# 5. jagah (yahi sabse zaroori faisla hai)
#    set_worlds_kamra.py ki copy banao — ACTS table me apni kahani ki jagah likho
cp tools/set_worlds_kamra.py tools/set_worlds_nayi.py
#    (ACTS = [(shuru_line, aakhir_line, "world", "mausam", ["kirdaar"])])
python3 tools/set_worlds_nayi.py stories/nayi-shots.json stories/nayi-world.json

# 6. 3s rule
python3 tools/breakdown_shots.py stories/nayi-world.json stories/nayi-final.json

# 7. hoth
python3 tools/make_visemes.py stories/nayi-final.json stories/nayi-visemes.json
python3 tools/attach_visemes.py stories/nayi-final.json stories/nayi-visemes.json stories/nayi-render.json

# 8. cinematic (action/bhav/camera/staging)
python3 tools/cinematic_timeline.py stories/nayi-render.json stories/nayi-cine.json

# 9. jaanch (render se PEHLE — jo video ke bina ho sakti hai)
node tools/check_worlds.js                              # 62 world/building
python3 tools/check_visemes.py stories/nayi-cine.json   # hoth ke cue
python3 tools/check_physics.py                          # 16 formula

# 10. render (30 chunk)
python3 tools/plan_chunks.py stories/nayi-cine.json 30
#    → GitHub Actions: .kamra-video-trigger push

# 11. jaanch (render ke BAAD)
python3 tools/verify_sync.py out.mp4 stories/nayi-cine.json stories/audio/nayi.mp3
python3 tools/qc_video.py out.mp4 stories/nayi-cine.json stories/audio/nayi.mp3
python3 tools/inspect_video.py out.mp4 stories/nayi-cine.json
```

---

# 10. SABSE BADA SABAK

> **Video banane se PEHLE poochho: "is kahani ki jagah engine me hai kya?"**

Kamra-nau me `lodge_bahar` world **nahi tha**. Isliye background me bank, bus, car, ped dikhe —
jabki kahani ek purane lodge ki thi. 30 bug theek karne ke baad bhi video galat thi,
kyunki **asli problem ek thi: engine ke paas kahani ki jagah nahi thi.**

Aur:

> **Jo naapa nahi, woh jaana nahi. Jo jaana nahi, woh "theek hai" nahi keh sakte.**

Maine 3 frame dekh kar "12/12 pass" bol diya tha. Poori video naapi to **47/107 shots frozen** the.
