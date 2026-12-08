# Audio System 2 — naya (alag, system 1 ko chhue bina)

**Status:** intezaar — Arjun naya audio tool dega.

## Niyam
1. System 1 (`tools/audio_fx.py`, `assets/sounds/`) ko **chhuna nahi**
2. Sab kuch isi folder ke andar — apne tools, apne samples, apne tests
3. Interface ek hi rahe: shot list lo, awaaz do, narration ke saath mix karo
4. Jab dono taiyar hon, tab naap kar compare karenge

## Aage kya aayega
- [ ] naya audio engine (Arjun ke tool se)
- [ ] apna sample bank
- [ ] apna mixer
- [ ] apne tests
- [ ] side-by-side comparison (system 1 vs 2)

## Compare kaise karenge (plan)
| Kasauti | Kaise naapenge |
|---|---|
| Spectrum match | bands [0-300, 300-1k, 1-3k, 3-6k, 6-8k] vs insaan ka target |
| Clipping | peak ≤ 0.89 |
| Loudness | LUFS / RMS |
| Sync | shot ke weather/effects se match |
| Speed | ek minute audio banane ka waqt |
| License | kitni CC0/PD |
| Coverage | kitne mausam/effects cover |
