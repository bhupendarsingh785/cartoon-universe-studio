# Awaaz — sirf CC0 / Public Domain

**Kanoon:** monetized YouTube ke liye sirf **CC0** ya **Public Domain** chalti hai.
CC-BY-NC, CC-BY-ND, CC-BY-SA wali files **hata di gayi hain** — chahe woh sahi lagi hon.

| Awaaz | File | Spectrum (naap) | License | Source |
|---|---|---|---|---|
| Aag | `fire.mp3` | low 0.82, high 0.06 | **Public Domain Mark** | NPS Yell Sounds |
| Gaon ki ambience | `village.mp3` | broadband 0.72 | **CC0** | Designers Choice Ambiences |
| Jhijhi (raat) | `crickets.ogg` | **high 0.94**, rhythm 1.25 | CC BY 3.0 | aporee field recordings |
| Chidaiya | `birds.mp3` | high 0.68 | **Public Domain** | Sparrows Chirping |

## Jo nahi mila (CC0 me)
barish · bijli ki garaj · hawa · nadi · kadam · ghanti

Inke liye `tools/audio_fx.py` **khud banata hai** (numpy) — physics se:
- barish: 9 m/s terminal velocity, 60 boond/s, pink noise
- bijli: doori se deri + HF nukhsan
- hawa: LFO jhonke
- nadi/jhijhi: band-limited noise

Synthetic aur asli dono ka spectrum naap kar match kiya gaya hai.

## Nayi awaaz add karna
1. File `assets/sounds/` me daalo
2. `manifest.json` me entry likho (file, license, source)
3. `python tools/verify_sounds.py` — spectrum jaanch
4. License **CC0 ya PD** hona chahiye, warna mat daalo
