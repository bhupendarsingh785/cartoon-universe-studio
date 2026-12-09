# Video kaise banao — 3 tareeke

Har tareeke me **audio saath aata hai** — narration + mausam ki awaaz + kirdaaron ki awaaz, sab ek hi MP4 me.

---

## 1. Fast render (parallel) — sabse tez

4 job ek saath chalte hain, phir jod diye jaate hain. 10 minute ki video ~15 min me.

**GitHub par:** Actions → **render fast (parallel)** → Run workflow

| Field | Kya dalna hai |
|---|---|
| shots | `stories/sawaari-shots.json` |
| narration | `stories/audio/aakhiri-sawaari.mp3` |
| chunks | `4` (ya 6, 8 — jitne zyada utna tez) |
| fps | `12` preview · `24` standard · `30` high |
| out | `aakhiri-sawaari.mp4` |

Nateeja: **final-video** artifact me poora MP4, audio ke saath.

---

## 2. Normal render (ek job)

`.github/workflows/sawaari-video.yml` — poora ek hi job me. Slow par simple.

---

## 3. Local (apne computer par)

```bash
npm run serve &                    # server chalu
SHOTS_JSON=stories/sawaari-shots.json FPS=24 OUT=video.mp4 \
  python plus2/tools/render_plus2.py
SHOTS_JSON=stories/sawaari-shots.json NARRATION=stories/audio/x.mp3 \
  VIDEO=video.mp4 FINAL=out.mp4 python tools/make_video_with_audio.py
```

---

## Nayi kahani kaise jodo

1. **Kahani likho** (`.md`)
2. **Audio banao** — `toonistaan-studio` repo me `katha_render.py`
   - script JSON: `[{ "who": "narrator|ramesh|aurat", "text": "..." }]`
   - workflow `.sawaari-trigger` push karo
3. **Shot list banao** — `tools/make_sawaari_shots.py` jaisa (ya apna)
   - har shot: `world, time, weather, cast, animals, effects`
4. **Render** — upar ke 3 tareeke me se koi

---

## fps kitna rakhein

| fps | kab | speed |
|---|---|---|
| 12 | preview / draft dekhne ke liye | 2x tez |
| 24 | final (film jaisa) | standard |
| 30 | YouTube ke liye smooth | 1.3x dheema |

---

## Parallel kitne chunks

| Video ki lambai | chunks | waqt |
|---|---|---|
| 2 min | 2 | ~5 min |
| 10 min | 4 | ~15 min |
| 20 min | 6-8 | ~25 min |

Zyada chunks = zyada tez, par har job ka setup overhead hai.
