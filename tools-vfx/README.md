# tools-vfx — ASTRA VFX (alag tool)

**Arjun ka niyam:** har tool alag. Yeh video/VFX ka alag tool hai.

| Tool | Folder | Kaam |
|---|---|---|
| Video engine | `plus2/` | 2D cartoon scene render |
| Audio System 1 | `tools/audio_fx.py` | mausam/effects ki awaaz |
| ASTRA Awaaz | `tools-astra/` | multi-voice TTS episode |
| **ASTRA VFX** | **`tools-vfx/astra-vfx/`** | **57 effects video/photo par** |

## Kya karta hai
- **57 effects**: aag, dhuaan, bijli, portal, teleport, aura, explosion, comedy text, meme zoom, glitch, color grade
- **28 SFX** khud banata hai (koi file nahi)
- **Matte**: green screen (chroma), RVM (AI video), u2netp (AI photo)
- **Tracking**: YuNet chehra + point tracking
- **CPU par** — bina GPU, phone + GitHub

## Test: 72/72 PASS

## 2 ASLI BUG jo maine theek kiye
1. **`ffmpeg` seedha PATH se** — `imageio_ffmpeg` fallback nahi tha.
   Phone/GitHub par fail hota. **Fix:** `_find_ffmpeg()` — PATH → imageio → system paths.
2. **`ffprobe` bhi seedha PATH se** — wahi problem, 2 test fail ho rahe the.
   **Fix:** `_find_ffprobe()` + `probe()` me ffmpeg -i ka fallback (duration/size/fps stderr se).

## Demo jo dikhe (Arjun ki videos)
- **haveli_horror**: chand, bijli, chamgadad, kohra, jalti khidkiyan, grain
- **super_power**: aura, energy beam, speed lines, city skyline
- **magic_teleport**: zameen par magic circle, **orange portal**, raat
- **comedy_scene**: "ये क्या था?" Hindi comic text, red vignette

## Chalane ka tareeka
```bash
cd tools-vfx/astra-vfx
python -m vfx.render shots/haveli_horror.yaml --preview 6   # 6 frame test
python -m vfx.render shots/haveli_horror.yaml               # poori video
```
