# Audio System 1 — FROZEN (chhedna mana hai)

**Arjun ka hukum (8 Dec 2026):** "pahla audio system safeguard rakhna hai, usko chhedna nahi hai.
Vaisa hi rahane do. Dusra audio tool alag set karna hai."

## Isme kya hai (yahi chalta rahega)
| File | Kaam |
|---|---|
| `tools/audio_fx.py` | mausam + effects ki awaaz — barish, bijli, hawa, aag, jhijhi. Physics se. |
| `tools/collect_sounds.py` | archive.org se CC0/PD awaaz |
| `tools/collect_commons.py` | Wikimedia Commons se CC0/PD/CC-BY |
| `tools/verify_sounds.py` | spectrum naap kar jaanch |
| `assets/sounds/` | 10 asli recordings + manifest + ATTRIBUTION |
| `data/physics.json` | reverb, sound levels |

## Jo kaam karta hai
- Shot list padhta hai (`weather`, `effects`), usi ke hisaab se awaaz banata hai
- Asli sample mile to wahi, warna numpy se banata hai
- Narration ke neeche -17 dB par mix, ducking ke saath
- 5 test (`tests/unit/audiofx.test.js`)

## Checksum (badlav pakadne ke liye)
```
a2e12c4f6128  tools/audio_fx.py
910380c6e814  assets/sounds/birds.mp3
6f0e91c7f6de  assets/sounds/fire.mp3
f5ea388c8b0e  assets/sounds/river.mp3
446f6b952453  assets/sounds/village.mp3
7cc419d41e6f  assets/sounds/bell.ogg
15a35794eeed  assets/sounds/crickets.ogg
cbfd7b7504bc  assets/sounds/rain.ogg
c66da284f376  assets/sounds/thunder.ogg
83d6bf1c4445  assets/sounds/wind.ogg
100b8d9e6ebf  assets/sounds/footsteps.wav
3fb6011a73b7  assets/sounds/wind.wav
```

`node tools/check_audio1.js` — checksum milta hai to system 1 safe hai.

## Niyam
1. In files me **koi badlav nahi** — na rename, na move, na edit
2. Naya audio system **`audio-system-2/`** me rahega, bilkul alag
3. Dono ek saath chal sakte hain — koi conflict nahi
4. Baad me dono ko naap kar compare karenge (kaun advance hai)
