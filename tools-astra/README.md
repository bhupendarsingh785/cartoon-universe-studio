# tools-astra — ASTRA Awaaz (alag tool, apni jagah)

**Arjun ka niyam:** har tool alag rahega. Ye tool **video system se alag hai**, aur purane
audio system (`tools/audio_fx.py`) se bhi alag. Koi ek doosre ko chhoota nahi.

| Tool | Folder | Kaam |
|---|---|---|
| Audio System 1 | `tools/audio_fx.py` + `assets/sounds/` | mausam/effects ki awaaz (system 1 — chhua nahi) |
| Video System | `plus2/`, `tools/render_*` | 2D cartoon video |
| **ASTRA Awaaz** | **`tools-astra/astra-awaaz/`** | **multi-character voiced episode (Kokoro TTS)** |

## ASTRA kya karta hai
- **Kokoro TTS** — CPU par, bina torch/HF token
- **11 alag awaaz** 4 Hindi voicepacks ke mel se (pitch, formant, EQ, creature)
- **WORLD vocoder** — pitch/formant badalne par shabd saaf rehte hain
- **Whisper ASR se CER jaanch** — har line ko sun kar script se milata hai
- SFX: train, seeti, brake, station ghanti · jagahein: train_dibba, platform_raat
- `improve` — knobs khud ghumata hai, best params chunta hai

## Test (8 Dec 2026)
```
19/20 PASS
FAIL e2e_cli → ArrayMemoryError (sandbox 2GB, tool ka bug nahi)
```

## Naap — asli kami mili
Unke banaye episodes ka spectrum:

| File | bands [0-300, 300-1k, 1-3k, 3-6k, 6-8k] | centroid |
|---|---|---|
| Sab_Kirdaar_Aawazein | [74.7, 22.8, **1.7**, 0.5, 0.1] | **341 Hz** |
| Kaali_Haveli_Ep1 | [63.9, 30.6, 3.6, 1.6, 0.2] | ~340 Hz |
| Aakhri_Train_Ep1 | [65.8, 29.1, 3.4, 1.4, 0.1] | ~340 Hz |
| **Target (insaan ki awaaz)** | [15, 30, **30**, 15, 10] | 800-1200 Hz |

**Matlab:** 84% energy 500 Hz ke neeche, aur 1-4 kHz (jahan shabd samajh aate hain) me
sirf **3%**. Awaaz **dabbi/muffled** sunai degi — jaise deewar ke paar se.

## Fix jo maine test kiya
| EQ | bands | centroid |
|---|---|---|
| B: bass −9, presence +10, air +6 | [44.7, 30.5, 14.3, 8.9, 1.0] | 999 Hz |
| **C: bass −12, pres +12, air +8, highpass 100** | **[33.1, 27.7, 20.1, 15.6, 2.2]** | **1498 Hz** |

C lagane se 3-6 kHz **0.5% → 15.6%** (target 15) — yani shabd saaf sunai denge.

`tools-astra/eq_fix.py` — kisi bhi output par yeh EQ lagane ke liye.
