# ASTRA VFX — bina GPU, phone + GitHub se VFX

Apni video ya photo (plate) par 57 effects ki parat-dar-parat (layer) lagao: aag, dhuaan, bijli, portal,
teleport, aura, explosion, comedy text, meme zoom, "deal with it" chashma, freeze-frame, glitch, color
grade aur 28 sound effects. Sab CPU par chalta hai, sab free, sab aapke paas (koi online service nahi).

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
  sfx.py         28 aawazein khud banti hain (koi file nahi) + mix + -16 LUFS
  effects/       elements, energy, camera, matte_fx, comedy
shots/           4 taiyaar udaharan
tests/           72 jaanch
```

## 2. GitHub se (sabse aasaan, phone se)

1. Ye folder apne GitHub repo mein daalo (zip upload → commit). `models/` aur `output/` mat daalo.
2. Apni video `inputs/` mein upload karo (jaise `inputs/meri.mp4`).
3. `shots/` mein ek YAML banao (neeche udaharan) — `plate: inputs/meri.mp4`.
4. Actions → **ASTRA VFX render** → Run workflow → `shot` mein path → Run.
5. Khatam hone par run kholo → Artifacts → `astra-vfx-output` (mp4 andar).

Pehle `preview: 6` daal ke chalao (6 frames ki ek tasveer, 1 minute se kam) — theek lage to `0` (poori video).
AI models (RVM 15 MB, u2netp 4.6 MB, YuNet 227 KB) pehli baar GitHub releases se khud aate hain, phir cache.

## 3. Phone (Termux) se

```
bash scripts/termux_setup.sh
python -m vfx.render shots/comedy_scene.yaml --preview 4 --scale 0.5
python -m vfx.render shots/comedy_scene.yaml --scale 0.5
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

**Har effect ke common params:** `start`, `end`, `fade_in`, `fade_out`, `opacity`, `seed`, `tail`, `absolute`.
Galat param likha to render shuru hone se pehle saaf error aata hai, sahi params ki list ke saath.

**Keyframes:** koi bhi number/rang/jagah badal sakti hai: `size: [[0, 0.05], [1.5, 0.2, ease_out]]`
(samay, value, easing). Easing: `linear, ease_in, ease_out, ease, back, bounce, step`.

**Position:** `[x, y]` (0..1), ya tracker:
- `face.center`, `face.top`, `face.left_eye`, `face.right_eye`, `face.eyes`, `face.nose`, `face.mouth`, `face.chin`
- `person.center`, `person.top`, `person.bottom`, `person.left`, `person.right` (matte se)
- `point:naam` (`points:` mein diya, optical flow se chalta)
- offset: `"face.top+0,-0.08"`

**Rang:** `"#ff8a1e"` ya naam (`red`, `gold`…). **Palette (aag):** `fire`, `blue`, `green`.
**Grade presets:** horror, teal_orange, warm, cold, night, vintage, comedy, noir, matrix, sunset.

Teleport/ghost/invisible apne-aap chroma_key/bg_replace ke turant baad chalte hain (warna unke beech ki
layers mein kaali parchhaai bachti thi).

## 5. Aawazein (sfx)

`{name, at, vol (dB), pan (-1..1), duration, pitch, seed}` ya `{file: path}`. Sab ka mix -16 LUFS + limiter.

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

Ye plates (`assets/plates`) `scripts/make_test_plates.py` se bani nakli (cartoon) hain — asli video par
apni `points` jagah aur `matte` badalni hogi.

## 7. Jaanch

`python tests/test_vfx.py` — 72 test: har effect (shape, NaN nahi, same seed = same nateeja, kuch badalta
hai), keyframes, 28 aawazein, chroma/RVM/u2netp matte, YuNet, haath ka point tracking, galat effect/param/plate
par saaf error, photo plate, chhoti video, frame ke bahar position, CLI.

Yahan teen tarah chalaya: OpenCV 5.0, OpenCV 4.14 (GitHub jaisa), aur bina OpenCV (Termux jaisa) — teeno
mein 72/72 (bina OpenCV mein 2 tracking test SKIP).

## 8. Seedhi baat (seemayein)

- Speed (2 CPU, 960x540): 4 sec ka shot 10–25 sec. 1280x720 aur bhaari layers (kohra + portal + bats) dheeme.
  Phone par 2–4x dheema maano; `--scale 0.5` se 4x tez.
- Face tracking (YuNet) asli chehron ke liye bana hai; yahan sirf cartoon plate thi, jis par chehra nahi
  pakda gaya — isliye demo mein `point:` tracking use kiya. Asli chehre wali video par pehle `--preview` se dekho.
- RVM/u2netp matte asli insaan par achha, baal/dhuaan ke kinaare par perfect nahi. Green screen sabse saaf.
- Ye Hollywood compositor nahi: 3D camera tracking, rotoscoping brush, simulation-grade fluid nahi hai.
  Effects 2D procedural hain (noise + particles) — short video, comedy, reels, audio-drama visuals ke liye.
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
  `from=[0.2, 0.55], to=[0.85, 0.5], travel=0.6, size=0.05, color=#7ad7ff, trail=1.0, arc=0.0`
- **energy_beam** — Power-beam (haath/aankh se): safed core + rangeen glow + bijli jaisi lehrein + shuru par chamak  
  `from=[0.25, 0.5], to=[1.05, 0.45], color=#45b8ff, width=0.035, grow=0.25, turbulence=1.0, impact=1.0`
- **explosion** — Dhamaka: safed chamak + aag ka gola + takkar ki lehar + chingaariyaan + dhuan (sab ek saath)  
  `pos=[0.5, 0.6], size=0.35, debris=500, smoke=1.0, flash=1.0, shockwave=1.0, palette=fire`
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
  `pos=[0.5, 0.85], size=0.3, color=#ff9a3a, tilt=0.35, spin=1.0, open=0.5`
- **magic_dust** — Jaadui chamakti dhool: ek chalti jagah se nikalti, timtimaati (pari, jaadu ki chhadi)  
  `pos=[0.5, 0.5], rate=160, color=#ffd76a, color2=#a98bff, spread=0.03`
- **meme_circle** — Laal gola + teer (dekho isko!): kisi cheez ki taraf ishaara  
  `pos=[0.5, 0.5], radius=0.08, color=#ff2020, arrow=True, width=0.008`
- **meme_zoom** — Dramatic meme zoom: chehre par 3 jhatkon mein zoom + laal rang + kinaare andhere ('dun dun dunnn')  
  `pos=face.center, steps=3, zoom=2.2, step_time=0.35, tint=#ff3030`
- **muzzle_flash** — Bandook ki goli ki chamak: 2 frame ki tez roshni + chingaari (har 'shots' par)  
  `pos=[0.7, 0.5], direction=0, size=0.07, shots=[0.0], color=#ffd27a`
- **portal** — Ghoomta hua portal: chamakti kinaar, andar bhanwar (swirl) aur pichhli tasveer muddi hui  
  `pos=[0.5, 0.55], size=0.32, color=#ff8a1e, color2=#ffe08a, spin=1.0, open=0.6, aspect=0.75, inside=None`
- **rain** — Baarish: tirchhi boondein (motion streak) + halka andhera + dhundh  
  `amount=1.0, angle=12, speed=1.0, darken=0.25, color=#cfd8e8, mist=0.15`
- **rgb_split** — Rangon ka alag hona (chromatic aberration): kinaaron par laal/neela khiskaav  
  `amount=0.006`
- **shake** — Camera ka jhatka (dhamaka, bhookamp, takkar). amount = pixels (720p par), decay = dheere shaant  
  `amount=14, speed=18, rotate=0.6, decay=True`
- **shockwave** — Takkar ki lehar: ek ring jo baahar phailti hai aur peeche ki tasveer ko mod deti hai  
  `pos=[0.5, 0.5], size=0.8, speed=1.0, thickness=0.04, strength=1.0, rings=1`
- **slowmo** — Slow motion ka 'ehsaas': pichhle frames ki parchhaai (motion trail) + halka zoom-blur  
  `trail=0.6`
- **smoke** — Uthta hua dhuan (noise ka parda + hawa). color: dhuen ka rang, density: kitna ghana  
  `pos=[0.5, 0.85], width=0.35, height=0.7, density=0.85, color=#555555, speed=1.0, wind=0.0, scale=1.0`
- **snow** — Girti barf: alag gehraai ke gole, hawa mein jhoolte hue  
  `amount=1.0, speed=1.0, wind=0.05, size=1.0`
- **sparks** — Chingaariyon ki bauchhaar (welding/takkar/jaadu). mode: burst (ek baar) / stream (lagataar)  
  `pos=[0.5, 0.5], mode=burst, count=400, speed=0.9, direction=-90, spread=180, gravity=0.9, color=#ffb347, size=1.0, life=0.9`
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
