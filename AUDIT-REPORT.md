# FORENSIC AUDIT REPORT — audio–video mismatch
### `paste-1-8.md` ke Phase 1 ke hisaab se · 13 Dec 2026

> Document ka niyam: *"Do not assume that the previous architecture report is perfectly
> accurate. Verify every important claim against the actual source code."*
>
> Yeh report sirf **chalaye hue code aur naape hue number** par hai.

---

# 1. ROOT CAUSE (ek line me)

**Shots audio ki "maani hui" duration se bante hain, asli bolne ke waqt se nahi.
Isliye 107 me se 81 shot (76%) chup jagah par shuru hote hain.**

Aur **verification ne ise pakda hi nahi**, kyunki `verify_sync.py` audio ko dekhta hi nahi tha.

---

# 2. EVIDENCE (naapa hua, andaza nahi)

## 2.1 Audio ka asli dhancha

`ffmpeg` se mono 16 kHz me nikala, 50ms window ka RMS, threshold 0.012:

| Cheez | Value |
|---|---|
| Duration | 225.47s |
| Peak | 0.864 |
| Chup windows | 1740 / 4509 (**39%**) |
| Speech segments | **101** (VAD ke baad, chhote gap jod kar) |
| Gaps > 150ms | 101 |
| Median gap | **600ms** |

**Matlab:** audio me har line ke baad **~0.6s ki chup** hai. Bolna lagatar nahi hai.

## 2.2 Shot vs asli bolna

Har shot ka `start` le kar dekha ki us waqt audio me bolna chal raha hai ya chup:

| File | Shots | Chup jagah par start |
|---|---|---|
| `kamra-cine.json` (purana) | 107 | **81 (76%)** |
| `kamra-cine-real.json` (naya) | 105 | **9 (9%)** |

**Yahi wajah hai ki Arjun ko mismatch dikh raha tha.** 76% baar drishya badalta tha
jab koi bol hi nahi raha tha.

## 2.3 Purana verifier jhooth bol raha tha

`tools/verify_sync.py` ka code (purana):

```python
expected = sum(s["dur"] for s in shots)      # shots se
diff = abs(vdur - expected)                  # video vs shots
...
ok = diff <= TOL and len(bad) == 0
```

**Teen problem:**

| # | Problem | Nateeja |
|---|---|---|
| 1 | `vdur` vs `sum(dur)` — dono **shots se** | video aur shots dono ek hi list se bane, to hamesha match |
| 2 | "cumulative check" `f0` (dur ka jod) ko `s["start"]` se milata hai | dono **ek hi source** se — circular |
| 3 | `adur` (audio duration) nikaala jaata hai par **decision me use hi nahi hota** | audio sirf print hota hai |

Isliye `0.06s / 0 bad shots` aata tha — jabki 76% shots galat jagah the.

**Yeh sabse khatarnaak bug class hai:** verifier jo apne hi input se compare karta hai.

## 2.4 Timeline file gayab

`stories/audio/kamra-nau.mp3` hai, par uska **per-line timeline.json nahi hai**.
Yani shot ka `start` kisi bhi maujooda file se **trace nahi hota**.

Document ka Phase 20 kehta hai: *"Trace every transformation of audio timestamps."*
**Yeh trace toota hua tha** — isliye mismatch kabhi pakda nahi gaya.

---

# 3. FIX (kya banaya)

## 3.1 `tools/vad_timeline.py` (naya)

Audio se **asli** line timing nikaalta hai:

```
audio → mono 16k → 50ms RMS → threshold 0.012 → speech segments
      → chhote gap (<150ms) jodo (ek hi line ka saans)
      → DP se 101 segments ko 76 lines me baanto
        (cost = |actual duration − text-length se expected|)
      → timeline.json  {start, end, dur}
```

**DP kyun:** 101 segment, 76 line — seedha baantna galat hoga. DP har line ko
utna hi waqt deta hai jitna uske akshar ke hisaab se banta hai, aur **total cost minimize** karta hai.

## 3.2 `verify_sync.py` theek

Ab **asli audio** se compare karta hai:

```python
silent_start = sum(1 for s in shots if is_sil(s["start"] + 0.05))
ok = diff <= TOL and len(bad) == 0 and silent_start <= 0.15 * len(shots)
```

**Threshold 15%** — kuch shots (jaise opening establishing shot) chup me shuru hona sahi hai.

Ab wahi purana video **FAIL** hota hai:
```
chup par start: 81/107 (76%)  GALAT — shot chup jagah par shuru ho raha hai
❌ SYNC GALAT
```
Naya **PASS**:
```
chup par start: 9/105 (9%)  OK
✅ SAB SYNC
```

---

# 4. RESEARCH (Phase 4 ke hisaab se)

Phoneme-level lip sync ke liye asli options — license ke saath:

| Tool | Kya | License | CPU | Nateeja |
|---|---|---|---|---|
| **MFA `hindi_cv` v2.0.0** | Hindi dictionary, 11,113 words, Epitran phone set | **CC-0** | haan (Kaldi, bhaari) | **accha** — free, phoneme-level |
| **AI4Bharat IndicMFA** | grapheme-to-grapheme, 22 Indian languages | free (AI4Bharat) | haan | **accha** — Indic ke liye banaya |
| **`xnpx/wav2vec2-large-xlsr-ipa-phonemes`** | Hindi **IPA phonemes** (61), CTC | dekhna hoga | haan | **best fit** — seedha phoneme deta hai |
| **`Bonenk/hi-wav2vec2-aligner-GGUF`** | word-level, 356 MiB Q8 | Apache-2.0 | haan (GGUF) | accha, halka |
| **`mms-forced-align`** | word-level, ONNX | code MIT par **weights CC-BY-NC-4.0** | haan | ❌ **commercial me nahi** |
| **Open-Speech-EkStep/forced-alignment** | 13 Indian languages | dekhna hoga | haan | vikalp |

**Faisla:** phoneme-level ke liye **`xnpx` IPA phoneme model** sabse seedha hai — woh
seedha 61 Hindi phonemes deta hai, jise 7 viseme me map kiya ja sakta hai.
Word-level fallback ke liye **MFA `hindi_cv` (CC-0)**.

**MMS avoid** — weights non-commercial hain, YouTube monetisation ke saath takraav.

---

# 5. ABHI BHI KYA TOOTA HAI (priority)

| # | Gap | Severity | Kyun |
|---|---|---|---|
| 1 | **Script parser nahi hai** (md → json) | 🔴 | pipeline ka pehla step haath se. Har kahani par manual kaam |
| 2 | **Phoneme-level lip sync nahi** — viseme akshar se | 🟠 | research me hal hai (xnpx), abhi laga nahi |
| 3 | **`set_worlds` har kahani ke liye copy** | 🟠 | `set_worlds_kamra.py` sirf is kahani ke liye |
| 4 | **Reaction shot nahi** | 🟡 | dusre kirdaar ki pratikriya nahi dikhti |
| 5 | **Haath handle ko chhoota nahi** | 🟡 | point pose darwaze ki taraf badhta hai, bas |
| 6 | **SFX → drishya sirf dastak par** | 🟡 | baaki SFX ka visual trigger nahi |

---

# 6. KYA AB THEEK HAI

| Cheez | Pehle | Ab |
|---|---|---|
| Shot chup jagah par start | **81/107 (76%)** | **9/105 (9%)** |
| Timeline traceable | ❌ gayab | ✅ `kamra-timeline-real.json` |
| verify_sync audio dekhta hai | ❌ circular | ✅ VAD se asli check |
| World kahani se match | ❌ bank/bus/car | ✅ `lodge_bahar` |
| Kirdaar staging | ❌ beech me khada | ✅ STAGE + walk |
| Dastak par darwaza | ❌ kuch nahi | ✅ door prop hilta hai |
| Frozen shots | 47/107 | 0 |

---

# 7. SABSE BADA SABAK

> **Verifier jo apne hi input se compare karta hai, woh verifier nahi — tasalli hai.**

`verify_sync.py` 3 mahine se "✅ SAB SYNC" bol raha tha. Woh video ko shots se
milata tha, aur shots ko khud se. **Audio ko chhua hi nahi.**

Aur:

> **Jo file nahi hai, woh trace nahi hota. Jo trace nahi hota, woh verify nahi hota.**

Timeline.json gayab thi. Isliye 76% mismatch kabhi pakda nahi gaya.
Ab woh file hai, aur verifier use padhta hai.
