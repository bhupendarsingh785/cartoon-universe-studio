# ASTRA VFX v2 — bina GPU, phone + GitHub se VFX (ab physics ke saath)

Apni video ya photo (plate) par 59 effects ki parat-dar-parat (layer) lagao: aag, dhuaan, bijli, portal,
teleport, aura, explosion, comedy text, meme zoom, "deal with it" chashma, freeze-frame, glitch, color
grade, phenki gend/patthar, roshni ke srot aur 28 sound effects. Sab CPU par chalta hai, sab free, sab aapke
paas (koi online service nahi).

**v2 mein naya:** asli physics (metre/second mein gravity, hawa, drag, uchhaal, aawaz ki raftaar) — taaki
cheezein sahi giren-uchhlein aur render se *pehle* andaza lag jaaye ki takkar/garaj kab hogi; aawaz aur effects
apne-aap us pal se jud jaate hain. Saath mein poore system ki kamzoriyaan theek (neeche section 10).

## 1. Kaise chalta hai (ek line mein)

`shot.yaml` likho → `python -m vfx.render shot.yaml` → `output/naam.mp4` (video + aawaz).

Har frame: plate → layer 1 → layer 2 → … → tonemap → mp4. Upar ki layer pehle lagti hai.

```
vfx/
  render.py      darwaza: YAML padhna, frame loop, preview, aawaz jodna
  io.py          ffmpeg se frame padhna/likhna, photo/rang/gradient plate
  img.py         blur, resize, blend (over/add/screen/multiply), glow, tonemap
  noise.py       fBm/ridged/curl noise (aag, dhuaan, kohra ki asli banawat)
  particles.py   kan-engine (chingari, dhool, confetti, raakh) — hazaaron kan tez
  keys.py        keyframes + easing, position (tracker naam bhi)
  matte.py       insaan alag karna: chroma (green screen), RVM (AI video), u2netp (AI photo)
  track.py       chehra (YuNet) + point tracking (haath, aankh) — OpenCV
  sfx.py         28 aawazein khud banti hain (koi file nahi) + mix + -16 LUFS + doori ki physics
  physics.py     world ka paimaana (m <-> px), gravity, drag, uchhaal, spring, aawaz — aur andaza CLI
  effects/       elements, energy, camera, matte_fx, comedy, physics_fx
shots/           5 taiyaar udaharan
tests/           92 jaanch
```

## 2. GitHub se (sabse aasaan, phone se)

1. Ye folder apne GitHub repo mein daalo (zip upload → commit). `models/` aur `output/` mat daalo.
2. Apni video `inputs/` mein upload karo (jaise `inputs/meri.mp4`).
3. `shots/` mein ek YAML banao (neeche udaharan) — `plate: inputs/meri.mp4`.
4. Actions → **ASTRA VFX render** → Run workflow → `shot` mein path → Run.
5. Khatam hone par run kholo → Artifacts → `astra-vfx-output` (mp4 andar).

Har render se pehle Actions log mein "andaza (physics)" group khulta hai: takkar/garaj ke pal.
Pehle `preview: 6` daal ke chalao (6 frames ki ek tasveer, 1 minute se kam) — theek lage to `0` (poori video).
AI models (RVM 15 MB, u2netp 4.6 MB, YuNet 227 KB) pehli baar GitHub releases se khud aate hain, phir cache.

## 3. Phone (Termux) se

```
bash scripts/termux_setup.sh
python -m vfx.render shots/comedy_scene.yaml --preview 4 --scale 0.5
python -m vfx.render shots/comedy_scene.yaml --scale 0.5
python -m vfx.render shots/physics_demo.yaml --physics      # sirf andaza, 1 second, render nahi
python -m vfx.physics fall 1.8                               # 1.8 m se girna: kitna samay
```
Termux mein OpenCV na mile to bhi sab effects chalte hain; sirf face tracking band (point apni jagah ruke rahenge).
onnxruntime na mile to AI matte nahi — green screen (`model: chroma`) phone par chalega, AI matte GitHub par chalao.

## 4. Shot YAML

```yaml
output: output/mera_shot.mp4
plate: inputs/meri.mp4          # video / photo / {color: "#101820"} / {gradient: ["#ff9", "#f63"]}
resolution: [1280, 720]         # na do to plate se
fps: 24                         # na do to plate se
duration: 5                     # na do to plate ki lambaai (chhoti video aakhri frame par rukti hai)
audio: keep                     # keep = plate ki aawaz + sfx, none = sirf sfx
matte: {model: chroma, key: "#00b140"}   # ya {model: rvm} (AI, video) / {model: u2netp} (AI, photo)
points:                         # jo cheez pakadni ho uski pehle frame par jagah (0..1)
  hand: [0.41, 0.64]
layers:
  - {fx: chroma_key, background: assets/plates/city_night.png}
  - {fx: fire, start: 0.5, end: 3, pos: "point:hand", size: 0.12}
  - {fx: text_pop, start: 1.2, text: "धड़ाम!", pos: [0.5, 0.2]}
  - {fx: shake, start: 1.2, end: 1.8, amount: 0.02}
sfx:
  - {name: boom, at: 1.2, vol: -3}
  - {file: inputs/meri_aawaz.mp3, at: 0}
```

**Har effect ke common params:** `start`, `end`, `fade_in`, `fade_out`, `opacity`, `seed`, `tail`, `absolute`, `id`.
Galat param, galat rang, galat jagah, galat preset/palette, galat easing, `end` < `start`, galat sfx naam, na mili
file, galat `point:` naam — sab render shuru hone se **pehle** saaf error deta hai (sahi values ki list ke saath).

**Ek layer ko doosri ke pal se jodo** (`id` do, phir `naam.event`):
```yaml
  - {fx: projectile, id: gend, start: 1.4, pos: [0.5, 0.5], to: [0.75, 0.93], flight: 0.55}
  - {fx: sparks, start: "gend.impact", end: "gend.impact+0.1", pos: [0.75, 0.93]}
  - {fx: shake, start: "gend.impact", mode: spring, hits: ["gend.impact", "gend.impact2"]}
sfx:
  - {name: punch, at: "gend.impact"}
```
Har layer ke `naam.start`, `naam.end`; projectile ke `naam.impact`, `naam.impact2`, ... Chain bhi chalti hai;
chakkar (A B par, B A par) ya galat naam par saaf error.

**Keyframes:** koi bhi number/rang/jagah badal sakti hai: `size: [[0, 0.05], [1.5, 0.2, ease_out]]`
(samay, value, easing). Easing: `linear, ease_in, ease_out, ease, back, bounce, step`.
Rang bhi ab dheere badalte hain: `color: [[0, "#ff2a2a"], [1, "#3a7bff"]]` (pehle jhatke se badalta tha).

**Position:** `[x, y]` (0..1), ya tracker:
- `face.center`, `face.top`, `face.left_eye`, `face.right_eye`, `face.eyes`, `face.nose`, `face.mouth`, `face.chin`
- `person.center`, `person.top`, `person.bottom`, `person.left`, `person.right` (matte se)
- `point:naam` (`points:` mein diya, optical flow se chalta)
- offset: `"face.top+0,-0.08"` ya `"point:hand-0.05,0"` (minus bhi)

**Rang:** `"#ff8a1e"` ya naam (`red`, `gold`…). **Palette (aag):** `fire`, `blue`, `green`.
**Grade presets:** horror, teal_orange, warm, cold, night, vintage, comedy, noir, matrix, sunset.

Teleport/ghost/invisible apne-aap chroma_key/bg_replace ke turant baad chalte hain (warna unke beech ki
layers mein kaali parchhaai bachti thi).

## 5. Aawazein (sfx)

`{name, at, vol (dB), pan (-1..1), duration, pitch, seed, distance}` ya `{file: path}`. Sab ka mix -16 LUFS + limiter.

- `at`: second, ya layer ka pal `"gend.impact"`, `"bijli.start+0.1"`.
- `distance` (metre): aawaz `d / 343` sec der se aati hai, aur hawa oonchi frequency sokh leti hai — door ki garaj
  sirf gadgadahat (ISO 9613 jaisa andaza). Kitni tez — woh `vol` se aap tay karo.
- `at` minus mein ho to aawaz ka shuru wala hissa kat-ta hai (pehle poori aawaz khisak jaati thi).
- Audio file kharab ho to render se pehle hi error.

Action/power: bats, beam, boom, charge, fire, glitch, laser, portal, punch, rumble, shockwave, shot,
sparkle, teleport, thunder, whoosh, wind, zap.
Comedy: boing, cartoon_run, ding, dramatic, pop, quack, record_scratch, rimshot, slide_down, slide_up.

## 6. Taiyaar udaharan (`shots/`)

| shot | kya hai |
|---|---|
| super_power.yaml | green screen → shehar, aura, haath par charge, energy beam, dhamaka, "धड़ाम!" |
| haveli_horror.yaml | haveli, kohra, chamgadad, bijli + flash, baingani portal, jaadui ghera, glitch |
| comedy_scene.yaml | hamshakal, meme circle + teer, meme zoom, "ये क्या था?", deal-with-it chashma, confetti, freeze |
| magic_teleport.yaml | portal, haath se jaadui dhool, ghera, kirdaar chamak ke gayab |
| physics_demo.yaml | haveli, baarish + hawa, mashaal ki roshni, door ki bijli (garaj 2.6 s der se), haath se phenki gend jo giri-uchhli-ludhki; har takkar par spring-jhatka, chingaari, "धप!" aur aawaz — sab apne-aap sync |

Ye plates (`assets/plates`) `scripts/make_test_plates.py` se bani nakli (cartoon) hain — asli video par
apni `points` jagah aur `matte` badalni hogi.

## 7. Jaanch

`python tests/test_vfx.py` — 92 test: har effect (shape, NaN nahi, same seed = same nateeja, kuch badalta
hai), keyframes, 28 aawazein, chroma/RVM/u2netp matte, YuNet, haath ka point tracking, galat effect/param/plate
par saaf error, photo plate, chhoti video, frame ke bahar position, CLI.

v2 ke 20 naye test — physics **formule se milaan** (andaza sach hai ya nahi):
girne ka samay = sqrt(2h/g) (1 ms tak), uchhaal = e guna raftaar, aim theek T sec mein nishaane par (drag ke
saath bhi), terminal raftaar ~ vt, kan zameen ke neeche nahi, aawaz 343 m = 1 s + hawa ka sokhna, spring 1%
tak shaant, tonemap (0.9 tak rang same), inverse-square roshni. Aur tootne ke test: beech mein galti par adhuri
file nahi bachti, kharab video/audio, 4K plate, chhota background video (loop), tracker kho jaaye tab bhi frame
ke andar, event ka chakkar, har galat input par render se pehle error.

Yahan teen tarah chalaya: Python 3.13 + OpenCV 5.0, Python 3.11 + OpenCV 4.11 (GitHub jaisa), aur bina OpenCV
(Termux jaisa) — teeno mein 92/92 (bina OpenCV mein 3 tracking test SKIP). AI models (RVM, u2netp, YuNet)
download karke unke test bhi chalaye.

## 8. Seedhi baat (seemayein)

- Speed (2 CPU, 960x540): 4 sec ka shot 10–25 sec. 1280x720 aur bhaari layers (kohra + portal + bats) dheeme.
  Phone par 2–4x dheema maano; `--scale 0.5` se 4x tez.
- Face tracking (YuNet) asli chehron ke liye bana hai; yahan sirf cartoon plate thi, jis par chehra nahi
  pakda gaya — isliye demo mein `point:` tracking use kiya. Asli chehre wali video par pehle `--preview` se dekho.
- RVM/u2netp matte asli insaan par achha, baal/dhuaan ke kinaare par perfect nahi. Green screen sabse saaf.
- Ye Hollywood compositor nahi: 3D camera tracking, rotoscoping brush, simulation-grade fluid nahi hai.
  Effects 2D procedural hain (noise + particles) — short video, comedy, reels, audio-drama visuals ke liye.
- Physics 2D hai aur utni hi sahi jitna `world` sahi: `height_m` galat diya (jaise 2.5 m ki jagah 25 m) to
  sab 10 guna dheema/tez lagega. Pehchaan: insaan frame mein kitna lamba (1.7 m) dekh ke height_m nikalo.
  Cheezein ek-doosre se nahi takraatin (sirf zameen se), hawa ka rukaav ek gole jaisa maana gaya hai, aag/dhuan
  ab bhi noise se bane hain (sirf hawa mein jhukna physics se). Andaza gend/patthar/kan ke liye sahi hai;
  kaagaz (confetti) aur dhool ka girna 'dikhne mein sahi', naapne layak nahi.
- Fonts: Noto Sans Devanagari (OFL license, `assets/fonts`). Hindi sahi judti hai agar Pillow mein raqm ho
  (pip wala Pillow mein hota hai; `python -c "from PIL import features; print(features.check('raqm'))"`).

## 9. Saare effects aur unke params

(`python -m vfx.render --list` se bana)

- **aura** — Insaan ke charon taraf jalti urja (super saiyan jaisi): matte ke kinaare se uthti lapatein  
  `color=#ffd23f, size=0.04, intensity=1.2, flicker=1.0, rise=1.0`
- **bats** — Udte chamgadad (horror): kaale, pankh phadphadaate, ek jhund mein ek taraf  
  `count=25, from=[-0.05, 0.45], to=[1.1, 0.15], spread=0.18, size=1.0, duration=3.0`
- **bg_replace** — Bina green screen background badlo (AI matte: insaan rakho, baaki naya). background: photo/video/#rang/blur  
  `background=blur, bg_blur=0.03, light_wrap=0.25, shrink=0.0`
- **blur** — Dhundhla (poora ya kinaare = tilt-shift/sapna). mode: all / edges  
  `amount=0.01, mode=all`
- **blur_face** — Chehra/cheez chhupao (privacy): pixelate ya blur. pos: face.center (apne-aap) ya point:naam / [x, y]  
  `mode=pixelate, size=1.4, blocks=12, pos=face.center, radius=0.12`
- **bulge** — Phula do (comedy): aankhein/chehra/naak bada (lens bulge). amount <0 = pichkaana  
  `pos=face.eyes, radius=0.12, amount=0.6`
- **censor_bar** — Kaali censor patti (aankhon par/kahin bhi), chehre ke saath chal sakti hai  
  `pos=face.eyes, width=0.22, height=0.05, color=#000000, text=`
- **charge_up** — Urja jama karna: chaaron taraf se kan ek bindu (haath) ki taraf kheenche jaate hain + badhta gola  
  `pos=[0.3, 0.5], color=#7ad7ff, radius=0.35, rate=220, size=0.05`
- **chroma_key** — Green/blue screen hatao aur peeche naya background (photo/video/rang/gradient)  
  `key=#00b140, tolerance=0.16, softness=0.1, spill=0.8, background=#202028, light_wrap=0.3, shrink=0.0`
- **clone** — Hamshakal (comedy 'do-do main'): insaan ki copy, khiski hui jagah par, chaaho to der se (delay)  
  `offset=[0.3, 0.0], delay=0.0, opacity=1.0, flip=False, tint=#ffffff`
- **confetti** — Rang-birangi kaagaz ki barsaat (jeet, party, comedy 'badhaai ho') — ghoomte chaukor tukde  
  `count=350, from=top, size=1.0, colors=['#ff4d6d', '#ffd93d', '#6bcb77', '#4d96ff', '#c77dff']`
- **cool_glasses** — 'Deal with it' kaala pixel chashma upar se girkar aankhon par set (chehra track)  
  `pos=face.eyes, width=1.0, drop=0.6, text=, text_color=#ffffff`
- **dust** — Dhool ka gubaar (zameen se takkar, gaadi, girna) — bhoore kan + dhuan jaisa parda  
  `pos=[0.5, 0.92], width=0.5, count=300, color=#9a8468`
- **embers** — Hawa mein tairti chamakti raakh (aag ke aas-paas, horror maahol)  
  `area=[0.0, 0.3, 1.0, 1.0], rate=25, color=#ff8a2a, size=1.0, rise=0.12`
- **energy_ball** — Urja/aag ka gola jo ek jagah se doosri jagah udta hai, peeche lakeer chhodta hai (phenkna)  
  `from=[0.2, 0.55], to=[0.85, 0.5], travel=0.6, size=0.05, color=#7ad7ff, trail=1.0, arc=0.0, gravity=0.0, light=0.4`
- **energy_beam** — Power-beam (haath/aankh se): safed core + rangeen glow + bijli jaisi lehrein + shuru par chamak  
  `from=[0.25, 0.5], to=[1.05, 0.45], color=#45b8ff, width=0.035, grow=0.25, turbulence=1.0, impact=1.0, light=0.5`
- **explosion** — Dhamaka: safed chamak + aag ka gola + takkar ki lehar + chingaariyaan + dhuan (sab ek saath)  
  `pos=[0.5, 0.6], size=0.35, debris=500, smoke=1.0, flash=1.0, shockwave=1.0, palette=fire, light=1.0`
- **fire** — Lapat-ti aag (noise se lapatein + udti chingaariyaan + aas-paas roshni). palette: fire/blue/green  
  `pos=[0.5, 0.9], width=0.25, height=0.45, intensity=0.85, speed=1.0, palette=fire, embers=1.0, light=0.35, turbulence=1.0`
- **flash** — Poori screen ka chamakna (bijli, dhamaka, transition). color safed ya koi bhi  
  `color=#ffffff, amount=1.0, decay=6.0`
- **fog** — Zameen par rengta kohra (horror/subah). height: kitna upar tak  
  `density=0.6, color=#b8c4d6, height=0.45, speed=1.0, scale=1.0`
- **freeze** — Frame rok do (comedy freeze-frame 'ye main hoon'): start par wala frame end tak + halka desaturate  
  `desaturate=0.35, tint=#fff0d0, zoom=1.06`
- **ghost** — Bhoot jaisa: insaan paardarshi (transparent), neela-safed, kaanpta, chamakti kinaar  
  `opacity_person=0.45, color=#bfe4ff, wobble=0.004`
- **glitch** — Digital kharaabi: tukde khiskna, RGB alag, block noise, scanlines (horror/tech/hacker)  
  `amount=1.0, rate=10, blocks=8`
- **glow** — Bloom: tasveer ki chamakti cheezon ke charon taraf naram roshni (cinematic look)  
  `threshold=0.75, amount=0.6, radius=0.03, tint=#ffffff`
- **grade** — Film jaisa rang (color grade). preset: horror, teal_orange, warm, cold, night, vintage, comedy, noir, matrix, sunset  
  `preset=teal_orange, amount=1.0, contrast=1.0, exposure=0.0`
- **grain** — Film grain: har frame naya bareek shor (digital 'saaf-pan' hatata hai)  
  `amount=0.04, size=1.2`
- **heat_haze** — Garmi ki lehar: hawa kaanpti hai (aag/registaan/engine ke upar)  
  `area=[0.0, 0.4, 1.0, 1.0], strength=0.006, scale=0.02, speed=1.0`
- **invert** — Ulta rang (negative) — jhatka, alien, 'X-ray' pal  
  `params:`
- **invisible** — Adrishya (predator jaisa): insaan ki jagah sirf hawa ka mudna (refraction) + halki chamak  
  `strength=0.012, shimmer=0.3`
- **laser_eyes** — Aankhon se laser (comedy/meme): chehra track karke dono aankhon se laal beam  
  `color=#ff2a2a, direction=[1.0, 0.15], length=1.5, width=0.012, left_eye=face.left_eye, right_eye=face.right_eye`
- **lens_flare** — Lens flare: roshni ke srot se camera ke beech tak gole aur lambi lakeer (cinematic)  
  `pos=[0.8, 0.2], color=#ffd9a0, intensity=0.8, streak=1.0`
- **letterbox** — Cinema ki kaali pattiyaan upar-neeche (2.35:1)  
  `ratio=2.35, slide=0.4`
- **light_leak** — Film jaisi rangeen roshni ka rissaav jo kinaare se dheere bahta hai (music video, yaadein)  
  `color=#ff7a3a, color2=#ffd06a, amount=0.45, speed=1.0`
- **lightning** — Bijli: do jagah ke beech (ya aasmaan se) tedhi chamakti lakeer + shaakhaayein + aasmaan chamakna  
  `from=[0.5, -0.05], to=[0.5, 0.85], color=#9fc8ff, branches=3, width=2.5, glow=14, rate=8, flash=0.35, jag=0.22`
- **magic_circle** — Ghoomta jaadui chakra (tantra/jaadugar): do ghoomti rings, nishaan, chamakti rekhaayein  
  `pos=[0.5, 0.85], size=0.3, color=#ff9a3a, tilt=0.35, spin=1.0, open=0.5, light=0.3`
- **magic_dust** — Jaadui chamakti dhool: ek chalti jagah se nikalti, timtimaati (pari, jaadu ki chhadi)  
  `pos=[0.5, 0.5], rate=160, color=#ffd76a, color2=#a98bff, spread=0.03`
- **meme_circle** — Laal gola + teer (dekho isko!): kisi cheez ki taraf ishaara  
  `pos=[0.5, 0.5], radius=0.08, color=#ff2020, arrow=True, width=0.008`
- **meme_zoom** — Dramatic meme zoom: chehre par 3 jhatkon mein zoom + laal rang + kinaare andhere ('dun dun dunnn')  
  `pos=face.center, steps=3, zoom=2.2, step_time=0.35, tint=#ff3030`
- **muzzle_flash** — Bandook ki goli ki chamak: 2 frame ki tez roshni + chingaari (har 'shots' par)  
  `pos=[0.7, 0.5], direction=0, size=0.07, shots=[0.0], color=#ffd27a`
- **point_light** — Roshni ka srot (diya/mashaal/tubelight/police light): inverse-square se aas-paas roshan. flicker: none/candle/fire/strobe/pulse/police  
  `pos=[0.5, 0.5], color=#ffb060, power=0.9, radius=0.12, flicker=candle, rate=8.0, scatter=0.12, glow=0.5, color2=#3a6bff`
- **portal** — Ghoomta hua portal: chamakti kinaar, andar bhanwar (swirl) aur pichhli tasveer muddi hui  
  `pos=[0.5, 0.55], size=0.32, color=#ff8a1e, color2=#ffe08a, spin=1.0, open=0.6, aspect=0.75, inside=None, light=0.35`
- **projectile** — Phenki/giri cheez asli physics se: udaan, uchhaal, ludhakna, parchhaai, motion blur, takkar par dhool  
  `object=ball, image=, color=#e8452c, diameter=0.22, pos=[0.15, 0.55], to=None, flight=0.8, velocity=None, bounce=0.55, friction=0.2, ground=None, drag=0.0, shadow=0.55, motion_blur=True, dust=0.6, squash=0.2`
- **rain** — Baarish (physics): boond ~9 m/s terminal, hawa se tirchhi (kon = atan(hawa/raftaar)), lakeer = raftaar × shutter  
  `amount=1.0, angle=auto, speed=1.0, darken=0.25, color=#cfd8e8, mist=0.15, wind=2.0, drop_speed=9.0`
- **rgb_split** — Rangon ka alag hona (chromatic aberration): kinaaron par laal/neela khiskaav  
  `amount=0.006`
- **shake** — Camera ka jhatka. mode noise (bhookamp) / spring (takkar: camera jhool kar rukta, asli damped spring). amount = px @720p  
  `amount=14, speed=18, rotate=0.6, decay=True, mode=noise, freq=7.0, damping=0.2, hits=[0.0]`
- **shockwave** — Takkar ki lehar: ek ring jo baahar phailti hai aur peeche ki tasveer ko mod deti hai  
  `pos=[0.5, 0.5], size=0.8, speed=1.0, thickness=0.04, strength=1.0, rings=1`
- **slowmo** — Slow motion ka 'ehsaas': pichhle frames ki parchhaai (motion trail) + halka zoom-blur  
  `trail=0.6`
- **smoke** — Uthta hua dhuan (noise ka parda + hawa). color: dhuen ka rang, density: kitna ghana  
  `pos=[0.5, 0.85], width=0.35, height=0.7, density=0.85, color=#555555, speed=1.0, wind=0.0, scale=1.0`
- **snow** — Girti barf: alag gehraai ke gole, hawa mein jhoolte hue  
  `amount=1.0, speed=1.0, wind=0.05, size=1.0`
- **sparks** — Chingaariyon ki bauchhaar (welding/takkar/jaadu). mode: burst/stream. gravity 1 = asli g; zameen par uchhalti  
  `pos=[0.5, 0.5], mode=burst, count=400, speed=0.9, direction=-90, spread=180, gravity=1.0, color=#ffb347, size=1.0, life=0.9, terminal=9.0, bounce=0.35`
- **speed_lines** — Anime speed lines: kinaaron se kendr ki taraf safed/kaali lakeerein (josh, jhatka, daud)  
  `pos=[0.5, 0.5], color=#ffffff, count=90, inner=0.28, thickness=1.0, flicker=12`
- **sticker** — PNG sticker/emoji/tasveer chipkao (chehre/haath ke saath chal sakta hai). image: path  
  `image=, pos=[0.5, 0.5], size=0.2, rotate=0.0, pop=True, bob=0.0`
- **subtitle** — Neeche subtitle/caption (Hindi/English), kaali patti ke saath  
  `text=, size=0.055, color=#ffffff, box=0.55, pos=[0.5, 0.88]`
- **teleport** — Gayab/prakat hona: insaan chamakte kanon mein bikhar jaata hai (mode: out) ya ban jaata hai (in)  
  `mode=out, duration=1.2, color=#7ad7ff, particles=1.0`
- **text_pop** — Comic text uchhal kar aata hai (धड़ाम!, BOOM!, 'ये क्या था?'), halka hilta, phir gayab  
  `text=BOOM!, pos=[0.5, 0.35], size=0.16, color=#ffe14a, stroke=0.12, stroke_color=#000000, rotate=-8, wiggle=3.0, burst=True, burst_color=#ff3b30`
- **trail** — Insaan ke peeche parchhaaiyan (speed trail / flash jaisa daudna / naach)  
  `count=5, spacing=0.06, color=#5ac8ff, fade=0.6`
- **vhs** — Purani VHS cassette: dhundhla, rang bahna, lehrati lines, shor, tracking patti  
  `amount=1.0`
- **vignette** — Kinaare andhere (dhyan beech par): amount 0..1  
  `amount=0.45, size=0.75, color=#000000`
- **zoom_punch** — Achanak zoom (dramatic/comedy 'kya!'): ek jagah par tez zoom in, rukna, phir wapas  
  `pos=[0.5, 0.45], zoom=1.6, in=0.12, hold=0.6, out=0.25`

## 10. Physics (`world`) aur andaza

```yaml
world:
  height_m: 2.5        # frame ki UNCHAAI kitne metre: poora khada insaan ~2.5, kamra ~4, sadak ~12, shehar ~60
  ground: 0.93         # zameen (0..1). Chingaari, gend, confetti yahan takra kar uchhalte/tikte hain
  gravity: 9.81        # chaand: 1.62
  wind: [1.5, 0]       # m/s: baarish tirchhi, aag jhukti, raakh/dhool/kaagaz bahte
  temp_c: 20           # aawaz ki raftaar (343 m/s @ 20°C)
  shutter: 180         # camera shutter (motion blur ki lambaai: 180° = aadha frame)
```

Kahan physics lagi:
| effect | kya hota hai |
|---|---|
| projectile (naya) | gend/patthar/PNG: g + hawa + drag (`drag` = terminal raftaar m/s), zameen par uchhaal (`bounce`), ludhakna (ghoomna = v/r), parchhaai (upar = halki), shutter motion blur, takkar par dhool aur halka dabna. `to` + `flight` = raftaar khud nikalti hai (theek us pal us jagah) |
| point_light (naya) | diya/mashaal/tubelight/police: inverse-square roshni; kaali cheez kaali rehti hai |
| sparks, explosion | asli g, quadratic drag (terminal raftaar), zameen par uchhaal; dhamaka jahan hua wahin tika rehta hai |
| explosion, shockwave | lehar R ∝ t^(2/5) (Sedov–Taylor): pehle bahut tez phir dheemi |
| fire | hawa mein lapat jhukti hai: tan(kon) ≈ 0.7·U/√(g·h); chingaariyaan usi disha mein |
| rain | boond ~9 m/s, kon = atan(hawa/raftaar), lakeer = raftaar × shutter |
| shake `mode: spring` | camera jhool kar rukta hai: A·e^(−ζωt)·sin(ω_d t), har `hits` par naya dhakka |
| fire/explosion/beam/portal/bijli/chakra ki roshni | ab inverse-square + sataha ka rang (pehle sab par rang 'add' hota tha) |
| confetti, dhool, raakh, dhuan, barf | world ki hawa ke saath bahte; confetti zameen par tik jaata |
| sfx `distance` | der = d/343 s, door ki oonchi aawaz gayab |

Andaza (render se pehle):
```
python -m vfx.render shots/physics_demo.yaml --physics
python -m vfx.physics fall 1.8          # 1.8 m se girna: 0.606 s, 5.94 m/s
python -m vfx.physics sound 1200        # 1200 m door: 3.50 s der
python -m vfx.physics throw 0 1 4 0.2 0.6   # (0,1 m) se (4,0.2 m) 0.6 s mein: raftaar aur kon
python -m vfx.physics spring 7 0.2      # 7 Hz, damping 0.2: kitni der mein shaant
```

## 11. v2 mein theek hui kamzoriyaan

- Galat sfx naam/file, galat rang/preset/palette/jagah/easing, `end < start`, galat `point:` naam — pehle ye
  render ke beech ya **baad** mein (10 min ki mehnat bekaar) ya chupchaap (effect kabhi dikhta hi nahi) fail
  hote the. Ab sab render se pehle saaf error.
- Render beech mein fail/Ctrl-C ho to adhuri `.video.mp4` / `.tmp` files bachti thin aur ffmpeg latka rehta tha.
  Ab saaf band + kaunsi layer, kaunsa frame, kya galti — sab batata hai.
- Phone ki VFR video: `r_frame_rate` kabhi 90000 aata tha (hazaaron frames). Ab `avg_frame_rate`, 1..120 tak.
  Duration na mile to frames se. Purana `rotate` tag bhi.
- Kharab/khaali video par ab saaf error (pehle ffmpeg ka ajeeb error / 0 frame ki video).
- 4K plate: har frame ~100 MB float — phone/GitHub ki RAM bhar jaati. Ab apne-aap 1920 tak (chahiye to `resolution`).
- Model download: timeout + 3 koshish + adhuri file kabhi model na bane (pehle adhura download hamesha ke liye kharab).
- Tracker: haath dhundhla/chhupa to bindu kahin bhi bhaag jaata tha. Ab aage-peeche jaanch (forward-backward),
  kho jaaye to pichhli raftaar se thoda aage phir ruk jaata hai, kabhi frame ke bahar nahi.
- Chamgadad ka size har frame badalta tha (jhilmil) — theek.
- Tracker kho jaane par aag/dhool/gole ke udte kan hawa mein jam jaate the — ab chalte rehte hain.
- Dhamaka tracker ke saath khisakta tha — ab jahan hua wahin.
- chroma_key ho aur `matte:` na likha ho to aura/clone ke liye AI model (onnxruntime + download) maanga jaata tha —
  ab wahi green screen apne-aap.
- Background video plate se chhoti ho to aakhri frame par atak jaati thi — ab loop.
- Tonemap 0.8 se upar ke saare rang dabata tha (aapki video ka safed 236 ho jaata tha) — ab 0.9 tak bilkul same;
  tez rangeen roshni ka dil camera ki tarah safed hota hai.
- `face`/`person` tracker ki zaroorat YAML ke text mein dhoondh kar tay hoti thi (subtitle mein "face" likha to
  face model chal padta) — ab asli values se.
