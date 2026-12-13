# DUNIYA KE VIDEO-AI SYSTEMS — study
### 13 Dec 2026 · Arjun: *"world level ki AI jo video create karte hain unko study karo"*

---

# 1. SABSE PEHLE: SACH

Duniya ke video models ka **VRAM**:

| Model | Params | VRAM | License |
|---|---|---|---|
| HunyuanVideo | 13B | **31–60 GB** | Community |
| CogVideoX 5B | 5B | **12–18 GB** | Research |
| Mochi 1 | 10B | 20–60 GB | Apache 2.0 |
| LTX-Video | — | 12–18 GB | Custom |
| Wan | — | **6 GB** (min) | Open |
| AnimateDiff | 0.4B adapter | **6 GB** + SD1.5 | Apache 2.0 |

**Mera sandbox: 2 GB RAM, koi GPU nahi. Phone: 6 GB.**

Yani **diffusion video model yahan chal hi nahi sakta.** Yeh kami nahi, **sach** hai.
Isliye mera 2D canvas engine **sahi chunav** hai — par usse duniya ke systems se **principles**
lene hain, code nahi.

---

# 2. VIDEO MODELS KAISE BANTE HAIN (architecture)

Sab ek hi tarah kaam karte hain:

```
text prompt ──► text encoder (T5 / CLIP / LLaMA)
                      │
                      ▼
   noise ──► DENOISER (DiT, 3D attention) ──► clean latent
                      │                          │
                      ▼                          ▼
              3D VAE encoder            3D VAE decoder ──► pixels
```

| Hissa | Kaam |
|---|---|
| **3D VAE** | video ko chhota karta hai — 16× space, 4× time |
| **DiT (Diffusion Transformer)** | shor hatata hai, 3D attention se har frame har frame ko dekhta hai |
| **Text conditioning** | cross-attention ya MMDiT (text + video ek hi stream) |
| **Flow matching** | naye models ka training tarika (diffusion se behtar) |

**Teen generation paradigms:**

| # | Tarika | Kaun | Kami |
|---|---|---|---|
| 1 | **Temporal layers** image model par | AnimateDiff, SVD | motion "bolt-on" hai, lambi clip drift |
| 2 | **MMDiT + 3D full attention** | CogVideoX, Hunyuan, Wan, Mochi | best consistency, **quadratic cost** — isliye clips chhoti |
| 3 | **Autoregressive** frame-by-frame | — | drift |

**Sabak mere liye:** *"time first-class hona chahiye, bolt-on nahi."*
Mera engine bhi time ko bolt-on ki tarah treat karta tha (shot list + audio alag) —
isliye sync toota. Ab timeline pehle, shot baad me.

---

# 3. SCENE KAISE BANTE HAIN (production pipeline)

Industry ka tarika — model se nahi, **planning** se:

```
1. SCRIPT  →  scene breakdown (slug lines, shot list)
2. STORYBOARD  →  har shot ka frame, camera, action
3. PREVIZ  →  low-res 3D blockout (timing check)
4. SHOOT / GENERATE  →  shot-by-shot
5. EDIT  →  timeline, cut, transitions
6. SOUND  →  dialogue, SFX, music, mix
7. GRADE  →  colour
```

**Sabse zaroori:** **shot-by-shot generate karo, poora video ek saath nahi.**
Hunyuan/ComfyUI sab yahi karte hain — 5 second ke clip, phir jodo.
Mera engine bhi shot-by-shot karta hai. **Sahi hai.**

**Par ek cheez main miss kar rahi thi:** storyboard step.
Woh pehle **frame dikhata hai**, phir video banata hai. Main seedha render kar deti thi —
isliye galti 12 minute ke render ke baad pata chalti thi.

---

# 4. AUDIO SE REAL-TIME CONNECT (asli sawal)

## 4.1 Teen tarike

| # | Tarika | Kaise | Udaharan |
|---|---|---|---|
| 1 | **Text → phoneme → viseme** | script padho, akshar todo, hoth shape do | **mera purana tarika** |
| 2 | **Audio → viseme (direct)** | audio se seedha phoneme group pakdo | **VisemeNet (Disney)** |
| 3 | **Audio → latent → mouth pixels** | Whisper features → U-Net → munh ka patch | MuseTalk, Wav2Lip, LatentSync |

**VisemeNet ka saaf nateeja:**
> *"using off-the-shelf audio-to-text techniques to extract individual phonemes that
> subsequently predict visemes, leads to **lower performance** than our architecture."*

Yani **mera tarika (1) sabse kamzor hai.** Research se confirm.

## 4.2 VisemeNet ke 3 asool (jo maine ab lagaye)

**1. Phoneme GROUPS, individual phonemes nahi**
20 visual groups. `/f/` aur `/v/` ek hi viseme hain — hoth dant par.

**2. JAW aur LIP alag parameter**
> *"Phoneme groups alone have no information of vocal delivery… The same phoneme /æ/
> might be pronounced conversationally, or screamed."*

Yani hoth ki **shape** alag, munh ka **khulna** alag. Khulna awaaz ki **taakat** se.

**3. CO-ARTICULATION — viseme ghulta hai, katta nahi**
Ek viseme se doosre me ~80ms ka transition. Zaban aisa hi karti hai.

## 4.3 MuseTalk (real-time ka best)

- Audio: **Whisper-tiny** se features
- Munh ka **lower half** VAE me encode, reference face ke saath
- **256×256 par 30+ FPS**, "negligible starting latency"
- Diffusion bypass — seedha decode (isliye tez)

**Sabak:** real-time ke liye diffusion chhodo, **seedha regression** karo.
Mera 2D engine bhi seedha draw karta hai — sahi raasta.

---

# 5. MAINE KYA LAGAYA (research se)

## 5.1 Physics — ek sach

Pehle: `physics_core.py` sirf apne test se import hoti thi. **Kisi render me nahi.**
Wahi physics `people.js` aur ASTRA me **hardcoded** thi.

Ab:
- `plus2/core/physics.js` — Python ka mirror, signature same
- `tools/check_physics_parity.py` — **21 case, Python = JS**, CI me
- `walkSpeed()` physics se → 1.6m aadmi **1.11 m/s**, buzurg **0.88 m/s**
- `footsteps_from_shots.py` — kadam `step_interval` se (**0.64s**), rukne par band

## 5.2 Disha — kahani se

Pehle: `dir = x < W/2 ? 1 : -1` — **screen position** se. Isliye darwaze ke paas khada
aadmi darwaze se **munh pher kar** khada tha.

Ab: `faceAt` — line se. `दरवाज़ा → 1065`, `खिड़की → 250`, `आईना → 720`, aur persist.

## 5.3 Jaw + co-articulation (VisemeNet se)

Pehle: har viseme ka **fixed size**. Awaaz kitni bhi tez ho, munh utna hi khula.

Ab:
```js
vh *= 0.55 + 0.85 * amp;        // jaw — awaaz ki taakat se
vw = lerp(prev.w, cur.w, k);    // co-articulation — 80ms me ghulna
```
Cue me `amp` asli envelope se: **0.0 – 0.83, avg 0.39**.

---

# 6. KYA NAHI LAGAYA (aur kyun)

| Cheez | Kyun nahi |
|---|---|
| Diffusion video (Wan/Hunyuan/CogVideoX) | **6–60 GB VRAM** chahiye. Mere paas 2 GB |
| MuseTalk / Wav2Lip | Face-inpaint model hai — **photoreal chehra** chahiye. Mera cartoon hai |
| MFA forced alignment | Kaldi chahiye, bhaari. Mera VAD+DP kaafi hai (76%→9%) |
| Whisper audio features | 39 MB model, CPU par dheema. Energy envelope + spectrum se kaam chal raha hai |

**Niyam:** jo chalta nahi, uska jhooth nahi. Par uska **principle** le sakti hoon.

---

# 7. AGLA KAAM (research se nikla)

| # | Kya | Kis research se |
|---|---|---|
| 1 | **Audio → viseme direct** (spectral features se vowel pakdo, akshar se nahi) | VisemeNet |
| 2 | **Storyboard step** — render se pehle keyframe dikhao | film pipeline |
| 3 | **SyncNet-style check** — audio energy aur munh khulne ka correlation naapo | Wav2Lip/LatentSync |
| 4 | **Phoneme groups** — 20 groups, 7 viseme ki jagah | VisemeNet |

---

# 8. SABSE BADA SABAK

> **Duniya ke models GPU se video banate hain. Main CPU se banati hoon.
> Isliye mujhe unka CODE nahi, unka SOCHNA chahiye.**

Teen cheezein jo unse seekhi:
1. **Time first-class** — timeline pehle, shot baad me (isliye VAD fix)
2. **Jaw alag, lip alag** — awaaz ki taakat munh kholti hai
3. **Co-articulation** — viseme ghulta hai, katta nahi

Aur ek jo maine khud galat ki thi:
> **Physics sirf tab nahi, jab poochha jaye. Hamesha.**
