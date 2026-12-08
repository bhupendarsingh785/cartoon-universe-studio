# PLUS — Sudhaar (alag update pack)

Ye pack **aapke system ko nahi chhoota**. Saari nayi cheezein sirf `plus/` folder mein hain.
`src/`, `render.html`, `world.html`, `tools/` aur purani kahaniyan bilkul waise hi hain. Maine hash milaakar jaancha hai: base ki ek bhi line nahi badli.
Pack hatana ho to bas `plus/` folder delete kar dijiye. Purana system waise hi chalta rahega.

## Kaise lagayein
1. `plus/` folder ko project ke root mein rakhiye (jahan `render.html` hai).
2. Live dekhne ke liye: `npm run serve` chalaiye, phir `http://localhost:8080/plus/world-plus.html` kholiye.
3. Video banane ke liye:
   `SHOTS_JSON=plus/stories/plus-demo.json python plus/tools/render_plus.py`
   (server port 8732 par chalna chahiye, jaise purane workflow mein: `python tools/serve.py 8732 &`)
4. Test chalane ke liye: `node --test plus/tests/plus.test.js` (10 test)

Purani shot JSON bhi `render_plus.py` se chalti hai. Naye field na dein to nateeja purane jaisa hi rahega.

---

## Sudhaar 1 — Mausam (`plus/core/weather.js`)
Shot mein likhiye: `"weather": "rain"`, ya poori setting ke saath:
`"weather": {"type":"storm","intensity":0.8,"wind":-6}`
(`wind` ka minus matlab hawa baayein taraf chalegi)

| type | kya hota hai |
|---|---|
| `cloudy` | baadal chha jaate hain, roshni dhusar ho jaati hai |
| `drizzle`, `rain` | boondein ~9 m/s par girti hain, hawa se tirchhi. Zameen geeli dikhti hai, gaddhon mein chhalle bante hain, chheente uchhalte hain. Bheed mein kuch log chhatri le lete hain |
| `storm` | tez barish, tez hawa aur bijli (har 4–9 sec mein, do baar chamakti hai) |
| `snow`, `blizzard` | barf ~1 m/s par jhoolte hue girti hai, aur zameen par dheere-dheere jamti jaati hai |
| `wind` | patte udte hain, ped hawa ki taraf jhukte hain (jhukav ∝ v², jhonke aate-jaate hain) |
| `dust` | aandhi: bhoora aasmaan, dhool ki dhaariyan, udte patte |
| `fog` | kohre ki parten dheere-dheere bahti hain |

Hawa ka asar apne aap ped, dhuaan, aag ki lapat, chhatri aur janwaron ki poonchh par padta hai.

## Sudhaar 2 — Effects (`plus/core/effects.js`)
Shot mein: `"effects": [{"type":"campfire","x":640,"y":650,"size":1,"at":0}]`
(`at` = kis second par shuru ho, `dur` = kitni der chale)

| type | physics |
|---|---|
| `fire` | garam gas buoyancy se upar uthti hai aur thandi hote hue rang badalti hai (safed → peela → narangi → laal), upar dhuaan |
| `campfire` | lakdiyan, aag, chingari aur dhuaan |
| `torch` | mashaal |
| `smoke`, `chimney` | dhuaan dheere uthta hai, phailta hai (r ∝ √t) aur hawa ke saath bahta hai |
| `explosion` | chamak → aag ka gola → shockwave → malba (gravity se girta aur uchhalta hai) → dhuen ka khamba, saath mein **kamera hilta hai** |
| `sparks` | chingari: projectile + gravity + hawa ka rukawat |
| `fireworks` | aatishbaazi: rocket parabola mein upar jaata hai, phatkar rangin kan girte hain |
| `diyas` | diyon ki qataar (`count`), lau timtimaati hai |
| `steam`, `dust`, `splash` | bhaap, dhool ka gubaar, paani ke chheente |

Raat mein aag, diye aur aatishbaazi khud chamakte hain aur aas-paas roshni bhi daalte hain.

## Sudhaar 3 — Naye actions (`plus/core/actions.js`)
Pehle sirf 5 action the: walk, run, stand, talk, sit. Ab **29 naye** hain:

`wave` `cheer` `point` `clap` `namaste` `pray` `hips` `think` `salute` `dance` `bhangra`
`jump` `fall` `lie` `sleep` `sit_ground` `kneel` `bend` `throw` `punch` `kick`
`cry` `laugh` `shiver` `angry` `carry` `stretch` `phone` `eat`

Inmein asli physics lagti hai:
- **jump**: pehle jhukta hai, phir v₀ = √(2gh) se uchhalta hai, hawa mein parabola banata hai, aur utarte waqt ghutne spring ki tarah dabte hain. Unchai `jumpHeight` (meter) se tay hoti hai.
- **fall**: girte khambe jaisa formula θ'' = (3g/2L)·sinθ, yaani pehle dheere aur phir tez girta hai. Zameen par halka uchhalkar let jaata hai.
- **throw**: gend 7 m/s par 40° ke kon se jaati hai, parabola banati hai, phir zameen par uchhalti hai (restitution 0.6).
- **cry**: aansu gravity se girte hain.
- **sleep**: aankhen band hoti hain, saans chalti hai, aur "Z" upar udte hain.

Chehra wahi purane engine ka rehta hai, isliye kirdaar har action mein pehchana jaata hai.

**Timeline** — ek kirdaar se kai kaam ek ke baad ek karwaiye:
```json
{ "name": "राजू", "x": 300, "y": 660,
  "actions": [ {"do":"walk","toX":700}, {"do":"wave","dur":2}, {"do":"jump"}, {"do":"run","toX":200}, {"do":"sleep","dur":3} ] }
```
Do pose-actions ke beech 0.3 second mein ek pose se doosre mein dheere badlav (blend) hota hai.

## Sudhaar 4 — Behtar janwar (`plus/core/animals-plus.js`)
- **Sharir**: seena, kulha aur pet milkar ek bana sharir; jaangh aur kandhe ki maanspeshi; khur, panja ya pair jaanwar ke hisaab se
- **Har parivaar ka apna chehra**: kutta, bhediya, lomdi · billi, baagh, sher (ayaal ke saath) · gaay, bhains (gulaabi thoothan, seeng) · bakri (daadhi) · ghoda, zebra (ayaal) · hiran (seeng) · oont · jiraaf · haathi (lehrati soond, hilte kaan) · gainda · bhaalu · suar · khargosh, gilahri · bandar
- **Naye janwar**: zebra, jiraaf, gainda, gilahri, magarmachh, kachhua, mor
- **Teen chaal**: `walk` (4 kadam ki taal), `trot` (tirchhe pair saath), `run` (gallop — sharir aage-peeche jhoolta hai aur kuch pal hawa mein rehta hai). Paanv fisalte nahi.
- **Naye kaam**: `graze` (charna/chabana), `sit`, `lie`, `sleep`, `roar`/`bark`, `display` (mor pankh khole). Khur wale aur bhaari janwar baithte nahi, let jaate hain — asli zindagi jaisa.
- **Poonchh**: lehar ki tarah hilti hai (aadhar se nok tak der se), hawa se jhukti hai, aur daudte waqt peeche lehraati hai
- Saans lena, palak jhapkana aur beech-beech mein kaan hilana

Upyog: `"animals": [{"type":"elephant","x":900,"y":600,"action":"walk","dir":-1}, {"type":"peacock","action":"display"}]`

## Sudhaar 5 — Physics module (`plus/core/physics2d.js`)
Gravity 9.81, projectile, drag ka exact hal, uchhal (restitution), spring-damper, pendulum, girta khamba, jump profile aur hawa ke jhonke.
Sab formule closed-form hain, isliye har frame alag se bhi banaya jaaye to nateeja same aata hai. Video render kabhi gadbad nahi karta.

## Files
```
plus/
  SUDHAR.md              ← ye file
  render-plus.html       ← render page (render_plus.py isse use karta hai)
  world-plus.html        ← live preview: shehar, mausam, effect, action, janwar chuniye
  core/physics2d.js      ← physics
  core/weather.js        ← mausam
  core/effects.js        ← effects
  core/actions.js        ← 29 action + timeline
  core/animals-plus.js   ← behtar janwar
  core/scene-plus.js     ← base scene.js ki ALAG copy jismein ye sab jude hain
  tools/render_plus.py   ← base render_story.py ki alag copy (24 fps)
  stories/plus-demo.json ← 64 second ka demo
  tests/plus.test.js     ← 10 test
```

## Jo abhi nahi hai (seedhi baat)
- Naye actions saamne se dikhte hain. Jaise mukka ya laat bagal se (side view) nahi dikhte.
- Barf ghar ki chhaton par nahi jamti, sirf zameen par.
- Effects sirf chitra hain; aawaz (dhamaka, baarish ki aawaz) is pack mein nahi hai.
