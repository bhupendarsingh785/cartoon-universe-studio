# ACTION TOOL — 27 actions (credit)

`plus/core/actions.js` — **27 actions**, poora rig, physics ke saath.
Yeh tool isliye banaya gaya tha ki kirdaar **kuch karein**, sirf khade na rahein.

## 27 actions
| Kaam | Actions |
|---|---|
| **Roz** | stand, walk, sit, sit_ground, lie, sleep, kneel, bend, stretch |
| **Haath** | wave, point, clap, namaste, pray, salute, throw, punch, kick, carry, hips |
| **Bhav** | cry, laugh, angry, shiver |
| **Khushi** | dance, bhangra, cheer, jump |
| **Girna** | fall |
| **Kaam** | phone, eat, think |

## Kaise chunte hain
`tools/cinematic_timeline.py` — `ACT` table: **70+ Hindi shabd → action**.

```python
(("भाग", "दौड़"), "run")
(("बैठा", "बैठ गया", "बैठी"), "sit")
(("रोया", "रोने", "आँसू"), "cry")
(("गुस्सा", "चिल्लाया"), "angry")
(("नमस्ते", "प्रणाल"), "namaste")
```

## Natural idle — frozen stand nahi
Jis line me koi action word nahi, wahan `IDLE` rotation:
```python
IDLE = ["stand", "think", "hips", "stand", "point", "bend", "stand", "think"]
```
Deterministic (shot id se) — har render me same, par frozen nahi.

## Pehle vs ab (kamra-nau, 105 shots)
| Action | Pehle | Ab |
|---|---|---|
| stand | **65** | **28** |
| think | 1 | **18** |
| point | 15 | 17 |
| bend | 2 | 13 |
| walk | 11 | 11 |
| hips | 0 | **7** |
| sit | 4 | 4 |
| laugh | 4 | 4 |
| shiver | 3 | 3 |
| lie | 2 | 2 |
| run | 1 | 1 |

**10 action → 11 action, aur stand 65 se 28.**

## Credit
`plus/core/actions.js` — Swag ka apna likha hua rig, `poseOf()` + `drawPosed()`.
Physics: jump parabola, fall pendulum, walk stride. Har action ka apna timing curve.
