# SUDHAR 2 (PLUS2) — smooth insaan, asli jaise jaanwar, nayi duniya

Yeh sudhar **alag folder `plus2/`** mein hai. Asli project (`src/core/toon/`) aur pichhla sudhar (`plus/`) ka
**ek bhi byte nahi badla** — md5 se jaancha gaya. `plus2/` hata do to sab pehle jaisa chalega.

`plus2/` ko `plus/` ki tarah project ki jad (root) mein rakhna hai, kyunki yeh dono ko padhta hai:

```
cartoon-universe-studio/
  src/core/toon/   (asli, bina badlav)
  plus/            (sudhar 1, bina badlav)
  plus2/           (yeh sudhar)
```

## Kya sudhra

### 1. Insaan — baithna, chalna, uthna smooth
| Pehle | Ab |
|---|---|
| Baithne/uthne me pose seedha badal jata (jhatka) | Keyframe chaal: **monotone cubic (Fritsch–Carlson)** — beech ke keys par gati rukti nahi, overshoot nahi |
| Kursi se uthna ek jhatke me | Research ke **4 charan**: dhad aage jhukna → kulha seat chhodta → sharir seedha → santulan (1.35 s) |
| Kursi par baithna | jhukna → kulha peeche-neeche → tikna → halka settle (1.3 s) |
| Zameen par baithna/letna nahi | Zameen par baithna, **letna** (haath ka sahara), sona, **lete se uthna** (kohni → baithna → pair kheenchna → uthna) |
| Chalna turant poori raftaar se | **0.5 s me raftaar badhti, 0.6 s me dheere rukti**; kadam ki lambai raftaar ke saath; paanv fisalte nahi |
| Kulha har kadam par jhatke se neeche | Kulha ek chakkar me 2 baar **cos jaisa smooth** upar-neeche (edi lagte waqt sabse neeche) |
| Mudna = ulta ho jaana | 0.3 s ka **squash-turn**; bagal se saamne (wave/namaste) bhi squash se |
| Baithe ko "walk" kaha to baithe-baithe khisakta | Timeline **apne aap** pehle uthata hai, ulti disha ho to mudta hai |
| Bench/kursi kahani me likhni padti | `sit_down` + `seat: "bench"` likho, **bench apne aap** rakhi jaati hai |

Test (`tests/plus2.test.js`): 30fps par ek frame me kulha < 3.5% lambai, haath < 0.2 rad badalta hai —
baithna, uthna, letna, lete se uthna sab is jaanch me paas.

### 2. Jaanwar — asli anupaat aur asli chaal (24 prajati)
ghoda, zebra, gadha, gaay, bhains, bakri, hiran (cheetal), kutta, bhediya, lomdi, siyar, billi, baagh, sher (ayaal),
tendua, haathi, oont, jiraaf, suar, bhalu (sloth bear), gainda, bandar (langur), khargosh, gilahri.

- Sharir spline (gol, chikni) aakaar; har parivaar ka **alag sir** (ghoda/gaay/bakri/hiran/kutta/billi/haathi…)
- Pair: kandha → kohni → **cannon** → khur/panja; ghoda-gaay me **hock (takhna) ulta mudta** jaisa asli me
- Chaal research ke hisaab se: walk = lateral sequence (LH→LF→RH→RF), trot = tirchhe pair saath, gallop = hawa me pal
- Modes: stand, walk, trot, run, graze (ghaas), drink (paani), look, roar, bark, sit, lie, sleep
- Lambai asli: baagh ~1.4 m sharir, gaay 1.45 m, haathi bada, gilahri chhoti

### 3. Nayi duniya (10)
`parvat` (pahad, prayer flags), `gufa` (gufa ka muh), `gufa_andar` (stalactite, tapakta paani, chamakte crystal, roshni ki kiran),
`jharna` (girta paani y∝t², bhaap, indradhanush), `jheel` (kamal, bagule, batakh, naav), `nala` (nadi-nala, puliya),
`nadi_ghat` (ghat ki seedhiyan, naav, mandir), `ghana_jungle` (bade ped, bel, deemak ka teela, bans),
`shehar2` (bheed wala shehar), `gaon2` (kuaan, khet, mandir). Puraani 14 duniya me bhi ab zyada imarat/ped (`extraRows`).

### 4. Imarat (23 nayi)
chawl, kirana, chai ki tapri, dhaba, kachcha ghar, gaushala, gurudwara, church, gopuram, paani ki tanki, mobile tower,
thana, dakghar, bank, lighthouse, mahal, ghat, lakdi/patthar ka pul, tambu, dukaan ki kataar, school, aspatal.
Hindi board (Devanagari), raat me batti, bijli ke khambhe + taar (taar par panchhi baithte hain).

### 5. Ped-paudhe (26)
peepal (chabutra), gulmohar, amaltas, ashok, sal, sagwan, vishaal jungle ped (buttress + bel), nariyal, baans, ganna,
gehun, dhaan, surajmukhi, gulab, tulsi, kamal, kamal-patta, sarkande, khumbi, gira hua lattha, deemak teela, baad, gamla, fern, patthar.
Hawa me halka jhoomna.

### 6. Panchhi (12)
kauva, myna, gauraiya, kabootar, tota, kingfisher, bagula, saras, cheel, ullu, batakh, morni.
- Chhote panchhi tez pankh (10–14/s), kauva flap+glide, saras/bagula dheere gehre pankh, cheel thermal me gol chakkar
- Taar par baithna → udna → laut aana; zameen par chugna; paani me tairna; raat me chamgadad
- Door ka jhund: V-aakaar, "M" silhouette (asli door ke panchhi aise hi dikhte hain)

## Kaise chalayein

**Preview (browser me):** project root se koi bhi server chalao (jaise `python3 -m http.server 8080`) aur kholo
`http://localhost:8080/plus2/world-plus2.html` — duniya, samay, kirdaar ka kaam aur jaanwar chuno.
GitHub Pages par bhi yahi path chalega.

**Video banana:**
```bash
pip install playwright && playwright install chromium
SHOTS_JSON=plus2/stories/plus2-demo.json OUT=meri.mp4 python3 plus2/tools/render_plus2.py
```
Server ki zaroorat nahi — tool files seedhe disk se padhta hai. (Apna server ho to `SERVER=http://127.0.0.1:8080` de do.)

**Tests:** `node --test plus2/tests/plus2.test.js`

## Kahani me kaise likhein (JSON)

```json
{ "world": "jharna", "time": "day", "dur": 9,
  "animals": [ { "type": "deer", "x": 1000, "y": 640, "action": "drink", "dir": -1 },
               { "type": "horse", "y": 585, "action": "run", "dir": 1 } ],
  "cast": [ { "name": "मीरा", "x": 400, "y": 668, "actions": [
      { "do": "walk", "toX": 600 },
      { "do": "sit_down", "seat": "bench" },
      { "do": "sit", "dur": 3, "talk": true },
      { "do": "stand_up" },
      { "do": "lie_down" }, { "do": "sleep", "dur": 3 }, { "do": "get_up" },
      { "do": "wave", "dur": 2 },
      { "do": "run", "toX": 1400 } ] } ] }
```
- `seat`: `chair`, `bench`, `stool`, `charpai`, `ground`
- `plus/` ke saare 29 actions (wave, namaste, pray, point, shiver…) bhi chalte hain
- Puraani kahaniyan (`"action": "walk", "toX": …`) bhi plus2 me chalti hain

## Imaandari se — kya abhi bhi kami hai
- Yeh 2D bagal-se (side view) rig hai; kirdaar sirf bagal aur saamne dikhta hai, 3/4 kon nahi.
- Jaanwar asli anupaat ke paas hain, lekin cartoon hain — photo jaise nahi.
- Ek hi jagah bahut log/jaanwar rakhoge to ek-doosre ke upar aa sakte hain; `x` doori sochkar do.
- Jaanwar khud kahani-timeline (baithna→uthna) nahi chalte, sirf ek `action` + `toX`.
- Gufa ke andar ka shot jaan-boojh kar andhera hai; mobile screen par kam dikh sakta hai.
