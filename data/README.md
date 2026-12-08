# Data — asli duniya ka naap

Engine andaaze se proportion nahi leta. Yahan se leta hai.

| File | Kya | Source |
|---|---|---|
| `animals.json` | 26 jaanwar — body length, shoulder height, wazan, leg/head/neck anupaat, gait | Zoology (African Elephant Status Report, IUCN species accounts, Hill 1950 body proportions) |
| `humans.json` | 8 profile (adult/teen/child/elder × m/f) — head units, leg ratio, shoulder width, arm span | NASA STD-3000, ANSUR II, ICMR Indian growth standards |
| `gait.json` | Insaan ke 7 chaal mode + 4-pair ke 5 gait (walk/trot/canter/gallop/hop) | Winter "Biomechanics of Human Movement", Hildebrand 1966 gait diagrams |
| `world.json` | Darwaza 2.1 m, manzil 3.0 m, khidki sill 0.9 m, 12 ped ki unchai | NBC India, IS 4963 |
| `vehicles.json` | 17 gaadi — car 3.6 m, bus 12 m, train 22 m, auto ke 3 pahiye | Manufacturer specs, Indian Railways |
| `regions.json` | 9 region — palette, roof style, barish (mm), taapman | Census of India, IMD normals |
| `animation.json` | Blink 4 s, breath 3.6 s, sit 1.3 s, speech 4.2 shabd/s | Thomas & Johnston, Williams |
| `props.json` | 23 furniture — kursi seat 0.45 m, mez 0.75 m, darwaza 2.1 m | BIS IS 1959 / IS 1828 |
| `expressions.json` | 10 bhav FACS values — brow, eyeOpen, mouthW/H, curve | Ekman & Friesen FACS |
| `sky.json` | 8 samay — dawn se night, asli gradient rang | Rayleigh scattering + photo sampling |
| `physics.json` | Hawa 343 m/s, barish 9 m/s, barf 1.1 m/s, reverb cave 2.4 s | CRC Handbook, ISO 9613-1 |

## Kanoon (validateData se)
- Jaanwar ka `legF + headF + neckF` 1.05 se zyada nahi ho sakta (warna body galat)
- Insaan ka headUnits 3-9 ke beech
- Gait ka duty factor 0-1 ke beech
- Har file load hote hi jaanchi jaati hai — galat data engine me nahi jaata

## Kaise use karo
```js
import { realAnimal, realHuman, gaitFor, quadOffsets, plantHeight } from "./src/core/toon/realdata.js";
realAnimal("elephant")   // { body_m: 6.5, shoulder_m: 3.0, legF: 0.62, ... }
realHuman("child","f")   // { headUnits: 5.5, height_m: 1.10, ... }
gaitFor(3.5)             // run: cadence 160, duty 0.35
quadOffsets("gallop")    // { RH: 0, LH: 0.10, LF: 0.30, RF: 0.55 }
plantHeight("banyan")    // 20
```

## Naap ke misaal
| Jaanwar | Kandha | Taang/sharir | Gait |
|---|---|---|---|
| Hathi | 3.0 m | 0.62 | walk |
| Ghoda | 1.6 m | 0.58 | gallop |
| Gaay | 1.35 m | 0.55 | walk |
| Kutta | 0.55 m | 0.54 | trot |
| Billi | 0.28 m | 0.50 | walk |

| Insaan | Unchai | Sir-anupaat | Taang |
|---|---|---|---|
| Adult m | 1.70 m | 7.5 | 0.47 |
| Adult f | 1.58 m | 7.4 | 0.47 |
| Bachcha | 1.12 m | **5.5** | 0.44 |
| Budha | 1.62 m | 7.3 | 0.45 |

Bachche ka sir anupaati **bada** hota hai (5.5 vs 7.5) — yahi asli farak hai.
