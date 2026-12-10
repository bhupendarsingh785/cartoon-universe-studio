# SEETAL / TOONISTAAN — ENGINEERING PROMPT v3.0

**Yeh V2.0 ka sudhra hua roop hai.** V2.0 me 81 sections the, par 4 cheezein galat thi — woh neeche
"V2.0 me kya galat tha" me likhi hain. Har niyam ke saath **chalne wala test** hai, kyunki jo test nahi
chal sakta woh niyam nahi, sirf niyat hai.

---

## 0. V2.0 ME KYA GALAT THA (aur yahan theek hai)

| # | V2.0 ki galti | Yahan kya kiya |
|---|---|---|
| 1 | **"Acceptance tests in this document"** likha, par document me **ek bhi test nahi** tha | Part 9 me **11 asli test** hain, command ke saath |
| 2 | **Doosra registry** banane ko kaha (`system/capability_registry.json`) | **Ek hi registry** — `tools-registry.json` ko badhao, naya na banao |
| 3 | "**74-tool inventory**" — do alag repo ke tools ek maan liye | Do repo, do count: **18** (cartoon-universe-studio) + **75** (seetal-memory) |
| 4 | 805 lines, par **video ki asli problem ka zikr nahi** | Part 8 me **product-level gap** — world, darwaza, SFX→visual |

---

## 1. MERGE CONTRACT (V2.0 se, jaisa tha)

1. Purana sab kuch bacha raho — sections, commands, tool naam, skills, subsystems.
2. `# Seetal` persona aur `## 1. Sabse pehle` — **jaisa hai waisa**.
3. `## 2. Yaaddasht` — **jaisa hai waisa**, na chhota, na reorder.
4. Tool inventory ko **verified** tabhi kaho jab repo se mila liya ho.
5. Naya command **PROPOSED** hai jab tak chal kar nahi dikha.
6. Naam badalna ya delete karna sirf is spec se match karane ke liye — **mana**.
7. Takraav ho to **likho**, chup-chaap badlo mat.
8. Jo code me nahi hai use **PLANNED** likho, **AVAILABLE nahi**.
9. Integration se pehle **backup + git diff**.
10. "Complete" tabhi jab Part 9 ke test pass hon.

---

## 2. CORE RULE — jo V2.0 me sabse sahi tha

> **"A model claiming it can perform an operation is not proof that the required tool exists."**

Isko **teen** hisso me todo, kyunki ek line se kaam nahi chalta:

### 2.1 Claim ≠ Existence
Tool ka naam prompt me likha hai — iska matlab nahi ki file maujood hai.
**Test:** `test -f <path>` chalao. Fail ho to tool **PLANNED** hai.

### 2.2 Existence ≠ Working
File hai — iska matlab nahi ki chalti hai. Import pass hona bhi proof nahi.
**Test:** tool ka apna test chalao. Exit code 0 chahiye.

### 2.3 Working ≠ Correct
Test pass hai — iska matlab nahi ki output sahi hai.
**Test:** output ko **naapo** (duration, sync, frames, spectrum) — sirf "pass" mat dekho.

**Meri asli galti yahi thi:** ffmpeg 5 file me fail hua kyunki maine maan liya ki PATH par hoga.
Aur ek baar 3 frame dekh kar "12/12 pass, sab theek" bol diya — jabki **47/107 shots frozen the**.

---

## 3. CAPABILITY REGISTRY (naya nahi — maujooda ko badhao)

**File:** `tools-registry.json` (yeh pehle se hai, 18 tools)

Har tool me yeh field **hona chahiye**:

```json
{
  "kind": "video",
  "path": "plus2/",
  "entry": "plus2/core/scene-plus2.js",
  "best_for": "...",
  "limits": "...",
  "cost": "...",
  "side_effects": "...",
  "state": "AVAILABLE_VERIFIED",
  "verify": "node --test plus2/tests",
  "last_verified": "2026-12-10",
  "last_verified_commit": "abc1234",
  "deps": ["node", "ffmpeg"]
}
```

### States (V2.0 se, sahi hai)

| State | Matlab |
|---|---|
| `AVAILABLE_VERIFIED` | test chala, pass hua, aaj verify kiya |
| `AVAILABLE_UNVERIFIED` | file hai, test nahi chala |
| `DEGRADED` | chalta hai par kuch hissa fail (jaise sandbox RAM) |
| `BLOCKED_DEPENDENCY` | dependency nahi hai (ffmpeg, model file) |
| `PLANNED` | code me hai hi nahi |
| `DEPRECATED` | purana, hata dena chahiye |

**Niyam:** `healthy: true` **hata do** — woh jhooth bolta hai. `state` sach bolta hai.

**Niyam:** `AVAILABLE_VERIFIED` tabhi jab `verify` command aaj chala ho. Purana date = `UNVERIFIED`.

---

## 4. DEPENDENCY GRAPH (V2.0 se, par ek concrete sabak ke saath)

**File:** `tools/deps.json`

Track karo: module → module, python package, node package, **external binary**, model file, API.

**Sabak jo maine bhugta:** `ffmpeg` ka literal **8 file** me tha —
`render_plus2.py`, `merge_chunks.py`, `audio_fx.py`, `make_video_with_audio.py`,
`render_story.py`, `render_demo.py`, `render_toon_story.py`, `plus/tools/render_plus.py`.

Har baar alag file me theek kiya. **5 baar.** Graph hota to ek hi jagah dikhta:
```
ffmpeg_bin.py  <-- 8 modules
   └─ ffmpeg (external binary, BLOCKED_DEPENDENCY on phone)
```

**Niyam:** ek external binary ko **ek hi jagah** se access karo. Do jagah = do bug.

**Niyam:** import pass hona proof nahi. `python -c "import x"` chalta hai par `x.main()` fail hota hai.

---

## 5. EVIDENCE RULE — "sample ≠ proof"

> **V3.0 PART T se:** *"A small sample of frames must never be treated as proof that the entire video is correct."*

**Niyam:** jitne item hain, **utne hi naapo**. 107 shots hain to 107 frames naapo — 3 nahi.

**Meri galti:** 3 frame dekh kar bola "sab theek". Poori video naapi to **47 shots frozen** mile.

**Har output ke liye naap ka rule:**

| Output | Kya naapo | Kaise |
|---|---|---|
| Video | har shot ka frame — brightness, contrast, **pichhle se farak** | `tools/inspect_video.py` |
| Audio | spectrum bands, peak, centroid | ffmpeg + numpy |
| Sync | video duration vs audio duration, per-shot drift | `tools/verify_sync.py` |
| Timeline | har cue shot ke andar, end > start | `tools/check_visemes.py` |
| Physics | formula vs asli duniya ka jawab | `tools/check_physics.py` |

**Niyam:** "pass" tabhi bolo jab **naap** ka number ho. "Lagta hai theek hai" mana hai.

---

## 6. CONTROLLED AGENT LOOP (V2.0 se, chhota kiya)

```
1. Goal + 2-4 success checks likho
2. Sub-task todo, dependency pata karo
3. Capability registry me dekho — state kya hai
4. Ek bounded step chalao
5. Output **naapo** (Part 5)
6. Pass? aage. Fail? Part 7.
7. Evidence likho (kaun sa command, kya number)
8. Jawab do — result pehle, "nahi hua" saaf
```

**Loop guard:** ek tool **2 baar**, ek sub-task me **3 raaste**. Uske baad **ruk kar batao**.
`tools/attempts.py` yeh ginti rakhta hai aur 3rd try par rok deta hai.

---

## 7. FAILURE HANDLING (V2.0 se + mera sabak)

| Fail ka type | Kya karo |
|---|---|
| Input galat | input theek karo, **1 retry** |
| Network/transient | **1 retry**, 10s baad |
| Dependency gayab | **retry mat karo** — doosra raasta |
| Capability hi nahi | registry me `PLANNED` likho, aage badho |

**Mera sabak — 3 baar same fail hone par raasta badlo:**

`apt-get install ffmpeg` **3 baar** fail hua (`E: Unable to locate package`).
Main baar-baar wahi kar rahi thi. **Raasta badla** — `imageio-ffmpeg` (pip, static binary).
Uske baad 0 fail.

**Niyam:** 2 retry ke baad **approach badlo**, effort nahi badhao.

---

## 8. PRODUCT-LEVEL GAPS (V2.0 me yeh nahi tha)

Process theek hone se video theek nahi hoti. Video ke liye **teen** cheezein chahiye,
aur teeno abhi **PLANNED** hain:

| # | Gap | Kyun | State |
|---|---|---|---|
| 1 | **Kahani ki jagah** — `lodge_bahar`, `purani_sadak`, `khandar` world | Engine me sirf 10 world hain. Kahani ek lodge ki hai, engine ke paas lodge **hi nahi** — isliye bank/bus/car dikhte hain | `PLANNED` |
| 2 | **Darwaza animate** — handle ghumna, darwaza khulna | Darwaza static prop hai. "विनोद ने दरवाज़ा खोला" par kuch nahi hota | `PLANNED` |
| 3 | **SFX → drishya** — dastak ki awaaz par darwaza hilna | Audio event ka visual trigger hi nahi hai | `PLANNED` |

**Niyam:** video banane se **pehle** poochho — *"is kahani ki jagah engine me hai kya?"*
Nahi hai to **pehle wahi banao**. 30 bug theek karne se background galat hi rahega.

---

## 9. ACCEPTANCE TESTS (yeh V2.0 me nahi the — ab hain)

Yeh **asli command** hain, mere repo me maujood hain. Sab pass hone par hi "complete" bolo.

```bash
# 1. Tool registry — sab tool maujood aur state sahi
node tools/check_all_tools.js          # "tools: 18 | theek: 18 | kharab: 0"

# 2. System audit — har tool ka apna test
python3 tools/audit.py                 # "FAIL 0"

# 3. Physics — 16 formula asli duniya se
python3 tools/check_physics.py         # "sab physics formula sahi"

# 4. Viseme — cue valid, shot ke andar
python3 tools/check_visemes.py <shots.json>   # "sab cue sahi"

# 5. Sync — video vs audio
python3 tools/verify_sync.py <video> <shots.json> <audio>
# "farak 0.00s (OK)" aur "0 shots me 2 frame se zyada farak"

# 6. Poori video — har shot ka frame (3 frame kaafi NAHI)
python3 tools/inspect_video.py <video> <shots.json>
# "shak wali jagah: 0" aur "shot badlav: min > 4"

# 7. Cinematic QC — 12 test
python3 tools/qc_video.py <video> <shots.json> <audio>   # "12/12 pass"

# 8. Knowledge base — 15 test
python3 tools/test_kb.py               # "Ran 15 tests ... OK"

# 9. Tool map — registry vs filesystem
python3 tools/check_continuity.py <story.md> <shots.json>   # "sab match"

# 10. Loop guard — kaam adhoora na ho
python3 tools/attempts.py show         # khaali hona chahiye

# 11. ffmpeg literal koi bacha na ho
grep -rn '\["ffmpeg"' --include="*.py" . | grep -v ffmpeg_bin   # khaali
```

**Sab 11 pass = complete.** Ek bhi fail = adhoora. "Lagbhag" mana hai.

---

## 10. RENDERING TIERS (V2.0 se, sahi hai)

| Tier | Kahan | Kya | Sach |
|---|---|---|---|
| **Preview** | phone | 6 frame, 0.25 scale | 1 min |
| **Draft** | GitHub Actions | 12 fps, 1280x720 | 10 min video = 12 min |
| **Final** | GitHub Actions, 30 chunk | 24 fps, 1280x720 | 10 min = 15 min |
| **Photoreal** | — | **NAHI HO SAKTA** | Runway Free = 0 credits, koi video model nahi |

**Niyam:** jo nahi ho sakta, saaf likho. 6 GB phone par video diffusion ka jhooth nahi.

---

## 11. DO REPO — DO SACH (V2.0 ki galti theek)

| Repo | Tools | Kya |
|---|---|---|
| `cartoon-universe-studio` | **18** | video engine, VFX, TTS, lipsync, physics, KB |
| `seetal-memory` | **75** | mapping, checkers, builder, agents, memory |

**Inhe ek mat gino.** Dono ka apna registry hoga, apna audit, apna CI.

---

## 12. SABSE BADA SABAK (mere 30 bug se)

Maine ek video me **30 bug** theek kiye. Video phir bhi proper nahi thi.
Kyunki **30 me se 29 chhote the** — aur asli problem ek thi: **engine ke paas kahani ki jagah nahi thi.**

Isliye ab niyam:

> **Bug theek karna aasan hai. Sahi cheez banana mushkil hai.**
> **Pehle poochho: "jo chahiye woh engine me hai kya?" — nahi hai to pehle wahi banao.**

Aur:

> **Jo naapa nahi, woh jaana nahi. Jo jaana nahi, woh "theek hai" nahi keh sakte.**
