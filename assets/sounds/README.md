# Awaaz — asli recordings (CC0 / Public Domain / CC-BY)

**Kanoon:** monetized YouTube ke liye **CC0, Public Domain, ya CC-BY** (credit ke saath) chalti hai.
**CC-BY-SA / NC / ND hata di gayi hain.** Brand sounds (Taco Bell etc.) bhi hata diye.

| Awaaz | File | Spectrum (naap) | License | Source |
|---|---|---|---|---|
| Aag | `fire.mp3` | low 0.82, high 0.06 | Public Domain | NPS Yell |
| Gaon | `village.mp3` | broadband 0.72 | CC0 | Designers Choice |
| Jhijhi | `crickets.ogg` | high 0.94, rhythm 1.25 | CC BY 3.0 | aporee Spain |
| Chidaiya | `birds.mp3` | high 0.68 | Public Domain | Sparrows |
| Bijli | `thunder.ogg` | low 0.86 | CC BY 3.0 | Commons |
| Hawa | `wind.wav` | low 0.42 | CC BY 4.0 | Gravity Sound |
| Nadi | `river.mp3` | broadband 0.95 | CC BY 4.0 | Gravity Sound |
| Barish | `rain.ogg` | broadband 0.16 | Public Domain | Commons |
| Kadam | `footsteps.wav` | broadband 0.91 | PD/CC | Commons |
| Ghanti | `bell.ogg` | tonal 0.338 | Public Domain | GlockenSMarco |

**Credit:** `ATTRIBUTION.md` — CC-BY wali awaaz ka credit video description me daalna zaroori hai.

## Tools
- `tools/collect_sounds.py` — archive.org (CC0/PD only)
- `tools/collect_commons.py` — Wikimedia Commons (CC0/PD/CC-BY, brand filter)
- `tools/verify_sounds.py` — **spectrum naap kar** jaanchta hai ki awaaz sahi category ki hai

## Jaanch ke niyam
| Category | Band test | Kyun |
|---|---|---|
| barish | broadband 0.10-0.99 | barish me sab frequency hoti hai |
| bijli | low > 0.45 | garaj bass me hoti hai |
| hawa | low 0.35-1.0 | hawa low-frequency |
| jhijhi | high 0.35+ **aur rhythm > 0.3** | crickets 4-5 kHz par pulsing |
| chidaiya | high 0.15-0.9 | chirp 2-6 kHz |
| ghanti | tonal peak > 0.05 | ghanti me soonya (tonal) hoti hai |
