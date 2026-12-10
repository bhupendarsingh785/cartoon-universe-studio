# SUDHAAR REPORT — Toonistaan video engine

**Date:** 10 Dec 2026 · **Video:** `kamra-nau-final.mp4` (3:45, audio andar, sync 0.06s, QC 12/12)
**Yeh document system sudhaarne ke liye hai** — kya theek hua, kya abhi bhi galat hai, aur kya banana baaki hai.

---

# PART 1 — SACH: VIDEO ABHI BHI PROPER NAHI HAI

Tu sahi keh raha hai. QC 12/12 pass hai, par video proper nahi. Wajah **ek hi hai** aur woh bada hai.

## Asli problem: background kahani se match nahi karta

Kahani: *"shahar ke aakhir me ek purana lodge — शांति निवास"*.
Frame me kya hai (maine frame khol kar dekha):

| Frame me hai | Kahani me hai? |
|---|---|
| भारतीय बैंक | ❌ nahi |
| Laal bus | ❌ nahi |
| Laal car, peeli auto | ❌ nahi |
| Do bade ped, gamle | ❌ nahi |
| Street lamps | ⚠️ ho sakta hai |
| Baarish | ✅ haan |
| **Purana lodge** | ✅ chahiye — **par hai hi nahi** |

**MODULE 8 ka seedha ullanghan:**
> "अनावश्यक अस्पताल, बाजार, सड़क, पेड़, वाहन, लोग या दूसरी वस्तुएँ अपनी तरफ से मत जोड़ो।"

## Root cause (technical)

`plus2/core/worlds2.js` me sirf **10 world** hain:
`parvat, gufa, gufa_andar, jharna, jheel, nala, nadi_ghat, ghana_jungle, shehar2, gaon2`

Inme **"purana lodge / khamosh sadak / khandar"** jaisa koi world nahi.
Isliye `shehar2` use hota hai — jo **vyast bazaar** hai (bank, dukaan, bus, gaadi).
Background `rows2()` se **procedural** banta hai — usko pata hi nahi ki kahani kya hai.

**Yani:** engine ke paas sahi jagah hi nahi hai. Isliye jitna bhi shot-level fix karun, background galat rahega.

---

# PART 2 — JO THEEK HUA (24 bug)

## 2.1 Naye tools (yeh system me jude)

| Tool | Kya karta hai |
|---|---|
| `tools/ffmpeg_bin.py` | **Ek jagah** ffmpeg/ffprobe ka raasta (PATH → imageio-ffmpeg → system) |
| `tools/cinematic_timeline.py` | Line se **action + emotion + camera** nikalta hai; MODULE 6 ke timeline fields |
| `tools/qc_video.py` | **MODULE 11 ke 12 test** (Audio Match, Character, Lip Sync, Action, Emotion, Timing, Continuity, Environment, Missing/Duplicate, Completeness) |
| `tools/check_physics.py` | **16 physics formula** asli duniya ke jawab se (343 m/s, 9.81 m/s², Sabine RT60, Doppler) |
| `tools/check_visemes.py` | Viseme cue valid hai, shot ke andar hai |
| `tools/audit.py` | 18 tools ka checkup + deps; **ENV-RAM alag** dikhata hai |
| `tools/attempts.py` | Loop guard — 2 try / 3 option ke baad ruk jaata hai |
| `tools/make_visemes.py` | Text → 7 hoth shape, **asli audio energy se** (chup jagah par hoth band) |
| `tools/attach_visemes.py` | Viseme ko shot ke cast me jodta hai (sirf bolne wale ko) |
| `tools/make_shots_from_lines.py` | Har audio line → ek shot, text se objects |
| `tools/breakdown_shots.py` | 3s rule — lambi line ko chhote shots me todta hai |
| `tools/verify_sync.py` | Video vs audio duration + per-shot drift |
| `tools/kb.py` (642 lines) | Knowledge base — BM25 search, trash/restore, log, validation, 15 tests |
| `tools/check_continuity.py` | Kahani ki cheezein shot list me hain ya nahi |

## 2.2 Bugs — root cause ke saath

### A. ffmpeg/ffprobe (5 jagah toot raha tha)

| # | Bug | Root cause | Fix |
|---|---|---|---|
| 1 | `FileNotFoundError: 'ffmpeg'` | `subprocess.run(["ffmpeg"])` — PATH par bharosa | `tools/ffmpeg_bin.py` ek jagah |
| 2 | Same, 8 files me | Har file me alag likha tha | Sabko ek resolver se joda |
| 3 | `ffprobe` bhi | Wahi | `find_ffprobe()` + `ffmpeg -i` fallback |
| 4 | `ffmpeg="ffmpeg"` default param | Resolver bypass | `ffmpeg=None` → `or FFMPEG` |
| 5 | `ModuleNotFoundError: tools.ffmpeg_bin` | `tools/__init__.py` nahi tha; path level galat | package init + **upar tak walk** karke dhoondho |
| 6 | `E: Unable to locate package ffmpeg` (3 baar) | GitHub runner ka apt mirror | **apt chhoda** — `imageio-ffmpeg` (pip, static binary) |
| 7 | `pip` code 100 | PyPI network flake | workflow me **3 baar retry** |

**Sabak:** ek bug ko 5 jagah alag-alag theek kar raha tha. Ek jagah karna chahiye tha.

### B. Frame/timing (sync)

| # | Bug | Root cause | Fix |
|---|---|---|---|
| 8 | **4.75s frames gayab** | `int(FPS*dur)` truncation, 241 shots | cumulative `round(end*FPS) - round(start*FPS)` → **0.00s** |
| 9 | Scenes ulte-pulte | `glob("chunk*.mp4")` alphabetical — chunk10 chunk2 se pehle | numeric sort |
| 10 | Wahi, dobara | Round-robin chunking shots ko interleave kar rahi thi | **contiguous slices** |
| 11 | `UnboundLocalError: CHUNKS` | Local variable shadow | naam badla |
| 12 | 30 chunk par 4.7s loss | `-c copy` concat boundary | **re-encode** concat |
| 13 | Shots 2.5s aage | Audio 2.5s baad shuru, video 0 se | **lead-in shot** |
| 14 | 0.2s drift | Line ke beech ka gap shot me nahi | shot agle line ke start tak |
| 15 | Khaali chunk crash | 12 chunk, 51 shots | khaali chunk skip |

### C. Viseme / lip sync

| # | Bug | Root cause | Fix |
|---|---|---|---|
| 16 | 241 me sirf 4 shots ko viseme | Cue ka **absolute** time me `line.start` ghata raha tha, `shot.start` nahi | `off = shot.start` → 239 shots |
| 17 | Scene me viseme gayab | `makePerson()` naye fields chhod deta hai | `look.visemes = c.visemes` |
| 18 | **Mooch munh ke upar** | Mooch hoth ke **baad** draw hoti thi | mooch pehle, munh baad me |
| 19 | **Zoom hi nahi lag raha** | `zoom` object `{x,y,z}` tha, check `zoom > 1` (number) | `zf = zc.z \|\| 1` |
| 20 | Narrator/ghost ke hoth hilte | Har line ko cast[0] par viseme lag raha tha | **sirf asli bolne wale kirdaar** |
| 21 | 1000+ cues silence me | Har akshar ko barabar waqt | **asli audio energy** (RMS < 0.012 → cue nahi) |
| 22 | Zero-length cue | Shot ke kinare par cue | 4ms se chhota chhod do |

### D. Cinematic (MODULE 5/6/11)

| # | Bug | Root cause | Fix |
|---|---|---|---|
| 23 | **112/112 kirdaar sirf khade** | Kisi ne action set hi nahi kiya | line se action (`run`, `shiver`, `point`, `lie`...) |
| 24 | **112/112 chehra neutral** | Koi emotion nahi | line se + **act ka base bhav** (48 scared, 18 surprise) |
| 25 | 43 "happy" horror me | Continuity emotion aage tak le ja rahi thi | carry sirf **1 shot** |
| 26 | 3 duplicate drishya | Ek line ke shots me wahi camera | **per-line camera history** |
| 27 | QC duplicate check galat | Camera ignore kar raha tha | line + desc + camera |
| 28 | **`lie` me banda hawa me** | Palang nahi tha | lie/sleep par **charpai khud** |
| 29 | Ghar ke andar baarish | Weather overlay interior me bhi | `indoor` par band |
| 30 | Shot ka emotion aage carry | `prev.emotion` chain | act ka base bhav |

## 2.3 Numbers (pehle vs ab)

| Cheez | Pehle | Ab |
|---|---|---|
| Actions | stand 112 | stand 81, point 8, sit 7, laugh 4, lie 3, shiver 3, run 2, think 2, bend 2 |
| Emotions | neutral 112 | scared 48, neutral 42, surprise 18, happy 4 |
| Camera | wide 64 | wide 47, medium 27, darwaza 9, close 5, chehra 4, aaina 1 |
| Timeline fields | 17 | 23 |
| Sync farak | 4.75s | **0.06s** |
| QC | koi nahi | **12/12** |

---

# PART 3 — ABHI BHI GALAT (priority order)

| # | Kya | Module | Kitna bada | Kyun nahi hua |
|---|---|---|---|---|
| **1** | **Background kahani se match nahi** — bank, bus, car, ped | 8 | 🔴 **sabse bada** | Engine me `lodge`/`khamosh sadak` world **hi nahi hai** |
| **2** | **Darwaza nahi khulta** — handle ghoomta nahi, darwaza nahi khulta | 3, 5 | 🔴 bada | Door ek static prop hai; usme animation nahi |
| **3** | **Awaaz ka asar drishya par nahi** — dastak ki awaaz par darwaza hiltا nahi | 8 | 🟠 medium | SFX → visual trigger ka koi system nahi |
| **4** | **"Close-up" sirf naam hai** — sach me framing nahi badalti (sirf bolte waqt zoom) | 9 | 🟠 medium | Renderer me camera framing ka koi concept nahi |
| **5** | **81/112 shots me kirdaar khada hai** — narration lines par action nahi | 5 | 🟠 medium | Narration me kisi ka koi kaam nahi hota; "idle" action chahiye |
| **6** | **Lip sync heuristic hai** — phoneme/viseme asli timing nahi | 7 | 🟡 chhota | Forced alignment nahi laga |
| **7** | **Reaction shot nahi** — dusre kirdaar ki pratikriya nahi dikhti | 9 | 🟡 chhota | Reaction-shot system nahi |
| **8** | **Character consistency sirf andaza** — QC andar ke fields dekhta hai, pixels nahi | 4 | 🟡 chhota | Pixel-level face match nahi |

---

# PART 4 — KYA BANANA CHAHIYE (concrete, priority order)

## 4.1 Sabse pehle: naya world — `lodge_bahar` (aur `purani_sadak`)

`plus2/core/worlds2.js` me jodo:
```
lodge_bahar   : ek purana 2-manzil lodge, toota board "शांति निवास",
                ek hi street lamp, khamosh sadak, koi bus/car nahi,
                baarish me geele puddle, bagal me ek sookha ped
purani_sadak  : sirf 3-4 ghar, koi dukaan nahi, koi gaadi nahi
khandar       : aadhi giri deewarein (jala makan ke liye)
```
Aur `rows2()` me inke liye **kam density** — 0 gaadi, 0 bheed.

**Iske bina background kabhi sahi nahi hoga.**

## 4.2 Darwaza animate karo

`plus2/core/` me ek `door` prop banao jisme:
- `state`: closed / opening / open / closing
- `handle_angle` (0-45°)
- Knock event par: 2-3 frame ka shake, phir handle ghumna, phir door open
- Shot YAML me: `{door: {state: "open", at: 3.2}}`

## 4.3 SFX → visual trigger

Shot list me `events: [{type:"knock", at: 2.4}, {type:"door_open", at: 5.1}]`.
Renderer us waqt darwaza hilaaye / khole. **Audio aur drishya ek hi event se chalein.**

## 4.4 Camera framing (asli)

Abhi `cam` sirf label hai. Chahiye:
- `framing: {shot: "close", target: "vinod", fill: 0.45}` — chehra frame ka 45% bhare
- Renderer us target ke around **zoom + pan** kare
- `reaction`: jab koi bole, dusre kirdaar ka chehra 0.6s dikhe

## 4.5 Idle action (narration ke liye)

`idle` pose: saans (chest), palkein, halka jhoolna, haath ki halki harkat.
**Har shot me kuch na kuch hile** — MODULE 4.

---

# PART 5 — PIPELINE (kaise chalta hai)

```
kahani.md
   ↓  script parser
stories/kamra-nau.json          (76 lines: narrator 70, vinod 3, buddha 2, ghost 1)
   ↓  katha_render.py (Sarvam TTS, 4 alag awaaz)
stories/audio/kamra-nau.mp3 + timeline JSON  (per-line start/end)
   ↓  make_shots_from_lines.py
stories/kamra-shots.json        (line → shot, text se objects)
   ↓  set_worlds_kamra.py       (acts ke hisaab se world)
   ↓  breakdown_shots.py        (3s rule → 107 shots)
   ↓  make_visemes.py           (audio energy se 1201 cues)
   ↓  attach_visemes.py         (sirf bolne wale ko → 89 cues, 8 shots)
   ↓  cinematic_timeline.py     (action + emotion + camera + continuity)
stories/kamra-cine.json         (MODULE 6 timeline)
   ↓  plan_chunks.py 30 → render-fast (30 parallel job) → merge_chunks.py
kamra-nau.mp4                   (video + narration + mausam, ek file me)
   ↓  verify_sync.py + qc_video.py
0.06s farak · 12/12 QC
```

## Roz ke command

```bash
python3 tools/audit.py                    # 18 tools ka checkup
python3 tools/check_physics.py            # 16 formula
python3 tools/qc_video.py <video> <shots> <audio>   # 12 test
python3 tools/verify_sync.py <video> <shots> <audio>
python3 tools/kb.py search "<topic>"      # pehle apni KB dekho
```

---

# PART 6 — SABSE BADA SABAK

Maine **30 bug** theek kiye. Par video phir bhi proper nahi — kyunki **30 me se 29 chhote the**.
Asli problem ek hai: **engine ke paas kahani ki jagah nahi hai.**

Bug theek karna aasan hai. **Sahi jagah banana** mushkil hai — aur wahi asli kaam hai.
Agli baar main pehle poochhungi: *"is kahani ki jagah engine me hai kya?"* — nahi hai to pehle wahi banaungi.
