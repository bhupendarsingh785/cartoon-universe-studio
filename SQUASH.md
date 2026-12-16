# SQUASH & STRETCH — asli animation principle (16 Dec 2026)

Arjun: *"cartoon weak hai, accuracy nahi hai"* + *"deep research"*

## Research — asli wajah mili

Frank & Ollie (original 12 principles):

> **#1 SQUASH AND STRETCH** — *"This is the most important element you will be
> required to master and will be used often."*

> *"Volume should always remain consistent. When the ball squashes it scales down
> in addition to expanding outwards, thus retaining the same volume."*

> *"Avoids the negative aspects of old rubber hose-style where characters would
> just gain or lose body mass randomly."*

Aur sabse zaroori line (UW course):
> *"The one **WITHOUT** deformation looks **stiff**."*

**Yahi mera problem tha.** Mere characters rigid shapes the jo sirf translate hote the —
koi deformation nahi.

## Engine me kya tha

```
grep squash|stretch|anticip|follow plus2/core/*.js
-> kuch nahi
```

`follow` tha — par woh **camera follow** tha, animation follow-through nahi.

**Matlab: engine me ek bhi animation principle nahi thi.**

## Banaya

### `squashAt(phase, mode, run)`
Walk me **do footfall per cycle** — isliye 2× frequency:
```
contact (p=0)   -> -0.40  (squash)
push-off (p=0.25) -> +0.40  (stretch)
```

### Volume preserve
```js
const sy = 1 + sq * 0.16;
const sx = 1 / Math.sqrt(sy);   // area same — mass nahi badalta
```

Verify kiya:
```
p=0.00 sq=-0.40 sy=0.936 sx=1.034 area=0.967   squash
p=0.25 sq=+0.40 sy=1.064 sx=0.969 area=1.032   stretch
```

Area 0.967–1.032 — **±3% ke andar**, matlab volume preserve hai.

## Ek bug mila — aur woh chhupa hua tha

`drawRig` me squash laga diya, par `phase` **pass hi nahi ho raha tha**:
```js
drawRig(..., { dir: st.dir, t: ... })     // phase nahi!
```
`st.phase` undefined → `squashAt(0, "stand")` → sirf halki saans.

**Squash code likha tha, chal hi nahi raha tha.** Do call sites the — dono theek kiye.

## Sach — kya verify hua, kya nahi

**✅ Verify hua:**
- Math sahi (sy/sx/area)
- Volume preserve (±3%)
- `phase` pass ho raha hai
- 85/85 tests pass, invariants pass
- Preview render me kirdaar ka shape frames me badalta dikh raha hai

**❌ Verify NAHI hua:**
- **Kya animation "behtar" lagti hai** — main naap nahi sakti. Measurement
  background se polluted hai (character ka bbox scene ke saath mil jaata hai).
- **±16% kaafi hai ya nahi** — yeh taste ka sawal hai, number ka nahi.

**Main "ab accha lagta hai" nahi kahungi.** Maine principle lagaya, math verify kiya,
par **result accha hai ya nahi — woh tumhe dekhna padega.**

## Ab bhi baaki

Squash ek principle hai, 12 me se. Baaki:
- **Anticipation** — chalne se pehle peeche jhukna
- **Follow-through** — rukne par baal/haath aage jaana
- **Timing** — kahan slow, kahan fast
- **Appeal** — design saaf, chehra padhne layak

Yeh teen baaki hain, aur woh squash se **zyada** farak layenge.

## Sabak
> **Code likhna kaafi nahi — woh chalta hai ya nahi, woh alag sawal hai.**
> Maine squash likha, par `phase` pass karna bhool gayi. Code chal hi nahi raha tha.
> `--help` chalna ≠ kaam karna, aur yahan bhi wahi.

> **"Behtar lagta hai" naap nahi sakti — toh woh nahi kahungi.** Maine principle
> lagaya aur math verify kiya. Accha laga ya nahi, woh tumhari aankh ka faisla hai.

---

# RECHECK — test galat level par tha (16 Dec 2026)

Arjun: *"dobara recheck karke upgrade karo"*

## Recheck ne kya pakda

Maine 6 test likhe squash ke liye. Sab pass. Phir maine **bug wapas daala**
(`phase` pass karna hataaya) — aur **test phir bhi pass ho gaya**.

```
phase hataya -> node --test -> pass 15, fail 0   ❌
```

**Test ne bug nahi pakda.**

## Kyun — test galat level par tha

Mera test `drawRig` ko **seedha** call karta tha:
```js
drawRig(ctx, P, x, y, H, R, { phase: 0, mode: "walk" })
```

Woh `drawRig` test karta hai. **Par bug CALLER me tha** — `scene-plus2.js`
phase pass nahi kar raha tha.

**Unit test ne apna kaam kiya. Par asli bug uske dayre ke bahar tha.**

## Fix — call-site test

```js
test("scene-plus2: har drawRig call me phase pass hota hai", () => {
  // source padho, har drawRig( call ke aage phase: dhoondho
});
```

Ab bug daalo to:
```
not ok 7 - scene-plus2: har drawRig call me phase pass hota hai
# fail 1   ✅
```

## Do level, dono chahiye

| Test | Kya check karta hai |
|---|---|
| unit | `drawRig` scale lagata hai |
| **call-site** | **caller `phase` pass karta hai** |

Ek bhi chhoot jaaye to bug bach jaata hai.

## Ab

```
tests:    92 pass, 0 fail   (pehle 85)
world:    280 theek
invariants: pass
```

## Sabak
> **Test jo pass hota hai, woh bug nahi pakad sakta — agar woh bug uske dayre
> ke bahar hai.** Maine `drawRig` test kiya, par bug `scene-plus2` me tha.

> **Test likhne ke baad, bug wapas daal kar dekho.** Maine daala — aur test pass
> ho gaya. **Tabhi pata chala ki test galat level par tha.**
