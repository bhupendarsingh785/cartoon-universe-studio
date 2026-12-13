# TOOLS — 2 minute me poora naksha

**Do repo:** `cartoon-universe-studio` (video/audio banane ke 18 tools) · `seetal-memory` (83 tools, edit + memory)
Sab CPU par. Koi GPU nahi. Koi paisa nahi.

---

## 1. AUDIO — 4 tools, alag-alag kaam

| Tool | Kya karta hai | Command |
|---|---|---|
| **ASTRA Awaaz** | **Bolta hua audio drama** — Kokoro TTS, 11 awaaz, 4 Hindi voicepack se mel. Har kirdaar ki alag awaaz (pitch/formant/pace). Whisper se CER jaanch. | `cd tools-astra/astra-awaaz && python3 -m astra.render story.story --mp3` |
| **audio_fx.py** | **Mausam aur effects ki awaaz** — barish, bijli, hawa, aag, jhijhi, qadam. Physics se level (doori = volume). | `python3 tools/audio_fx.py shots.json out.wav` |
| **sound-library** | **10 asli recording** (CC0/PD/CC-BY) — asli barish, asli hawa. Verified. | `python3 tools/verify_sounds.py` |
| **physics_core.py** | **Aawaz ka hisaab** — doori, disha, raftaar (343 m/s), air absorption, Sabine RT60, qadam. | `python3 tools/check_physics.py` |

**memory repo ke audio tools:**
`voice.py` (TTS) · `measure.py voice` (pitch/jitter/HNR/mood naap) · `audio_physics.py` (doori/kamra/pitch) · `voice_clone.py` (clone — **consent pehle**) · `media.py audio` (trim/fade/normalise/mix/bpm/loudness)

**Awaaz ki quality naap:** centroid 800–1200 Hz chahiye. Kokoro ka output 341 Hz aata hai —
`tools-astra/eq_fix.py` lagao → 1349 Hz. **Yeh zaroori hai, warna awaaz dabbi sunai degi.**

---

## 2. VIDEO — 4 tools

| Tool | Kya karta hai | Command |
|---|---|---|
| **plus2 render** | **2D cartoon scene** — **12 world, 26 building**, 20+ kirdaar, 10 mausam, 15 effects. Har shot ka frame banao. | `SHOTS_JSON=x.json FPS=24 OUT=y.mp4 python3 plus2/tools/render_plus2.py` |
| **ASTRA VFX** | **59 effects video/photo par** — aag, bijli, portal, aura, explosion, comedy text, glitch, grade. 28 SFX khud banata hai. Asli physics (gravity, drag, bounce). | `cd tools-vfx/astra-vfx && python3 -m vfx.render shots/x.yaml` |
| **lipsync (viseme)** | **Hoth hilana** — text se 7 shape (closed/teeth/round/open/wide/small/rest), **asli audio energy se** (chup jagah par hoth band). | `python3 tools/make_visemes.py` → `attach_visemes.py` |
| **worlds + buildings** | 12 world (`lodge_bahar`, `room`, `gaon2`, `nala`...) + 26 building (`lodge`, `burnt_house`, `chawl`...) | `node tools/check_worlds.js` |

**memory repo ke video tools:**
`animate.py` (depth/parallax/kenburns/slideshow/interpolate/slowmo) · `scene.py` · `place.py` · `media.py video` (info/frames/scene/cut)

---

## 3. EDITING — `video_edit.py`, 29 command

`python3 video_edit.py <command> ...` (seetal-memory me)

| Group | Commands |
|---|---|
| **Kaat-chhaant** | `trim` `cut` `concat` `split` |
| **Speed/time** | `speed` `reverse` `freeze` `loop` `slowmo`* |
| **Look** | `grade` `blur` `sharpen` `chroma` `stabilize` `zoom` `crop` `scale` |
| **Jodna** | `transition` `fade` `hstack` |
| **Text** | `text` `subs` `watermark` `thumb` |
| **Audio** | `music` `audio-out` |
| **Export** | `preset` `smartcrf` `gif` |
| **Info** | `info` `timeline` |

`media.py audio` — trim/fade/normalise/resample/mix/bpm/loudness
`media.py voice` — analyze/transcribe (Whisper)

---

## 4. KAISE JUDTE HAIN — poori pipeline

```
kahani.md
   │
   ├─(1) script parser ──────────► stories/kahani.json       [76 lines, kaun kya bolta]
   │
   ├─(2) ASTRA Awaaz ────────────► audio.mp3 + timeline.json  [har line ka start/end]
   │        └─ eq_fix.py ────────► dabbi awaaz saaf (341→1349 Hz)
   │
   ├─(3) audio_fx.py ────────────► fx.wav                     [barish/hawa physics se]
   │
   ├─(4) make_shots_from_lines ──► shots.json                 [har line = ek shot]
   │        └─ set_worlds ───────► world theek (kahani ki jagah)
   │        └─ breakdown_shots ──► 3s rule (107 shots)
   │
   ├─(5) make_visemes ───────────► visemes.json               [hoth ki shape, audio energy se]
   │        └─ attach_visemes ───► sirf bolne wale kirdaar ko
   │        └─ cinematic_timeline ► action + emotion + camera + zoom
   │
   ├─(6) plan_chunks (30) ───────► 30 hisse
   │        └─ render_plus2 ×30 ─► 30 mp4 (GitHub Actions, parallel)
   │        └─ merge_chunks ─────► ek video
   │        └─ make_video_with_audio ► audio + fx jodo  ◄── YAHAN JUDTA HAI
   │
   └─(7) verify_sync + qc_video + inspect_video ─► 0.06s, 12/12, 0 shak
```

### Judne ke 3 rule

1. **Audio hi ghadi hai** — video audio ke hisaab se, ulta nahi. `frame = second × 24`
2. **Har line ka apna shot** — `timeline.json` ka `start/end` → shot ka `start/dur`. Gap bhi cover.
3. **Ek hi ffmpeg raasta** — `tools/ffmpeg_bin.py`. 8 file me alag literal tha, 5 baar toota.

---

## 5. Roz ke 5 command

```bash
python3 tools/audit.py                # 18 tools ka checkup
python3 tools/check_worlds.js 2>/dev/null || node tools/check_worlds.js   # 62 world/building
python3 tools/verify_sync.py v.mp4 shots.json a.mp3    # sync 0 hona chahiye
python3 tools/qc_video.py v.mp4 shots.json a.mp3       # 12 test
python3 tools/inspect_video.py v.mp4 shots.json        # POORI video, 3 frame nahi
```

---

## 6. Kaun phone par, kaun nahi

| Kaam | Phone | Nahi chala to |
|---|---|---|
| ASTRA Awaaz (TTS) | ✅ (CPU, dheema) | GitHub Actions |
| audio_fx, physics, viseme | ✅ | — |
| plus2 render | ❌ (playwright) | GitHub Actions |
| ASTRA VFX | ✅ (CPU) | — |
| video_edit, media | ✅ (ffmpeg) | `pip install imageio-ffmpeg` |
| Blender (toonistaan 3D) | ❌ | GitHub Actions |

---

## 7. Kya NAHI hai (saaf)

- **Photoreal AI video** — nahi. Runway Free = 0 credits, koi video model nahi.
- **Phoneme-level lip sync** — viseme heuristic hai (akshar se), forced alignment nahi.
- **Darwaza kholna** — abhi door animation nahi hai (PLANNED).
- **SFX → drishya trigger** — dastak ki awaaz par darwaza nahi hilta (PLANNED).
