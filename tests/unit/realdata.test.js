import { test } from "node:test";
import assert from "node:assert/strict";
import { REAL, realAnimal, realHuman, gaitFor, quadOffsets, plantHeight, buildingMetrics, validateData,
         vehicleSpec, regionProfile, regionColors, weatherForRegion, timing,
         propSpec, expressionSpec, skyFor, reverbFor, physicsConst,
         randomName, outfitSpec, palette, skinHex, densityFor } from "../../src/core/toon/realdata.js";

test("data: saara naap sahi hai (0 error)", () => {
  const e = validateData();
  assert.equal(e.length, 0, e.join(", "));
});

test("data: jaanwar 20+ hain aur asli naap me", () => {
  const n = Object.keys(REAL.animals).filter((k) => !k.startsWith("_")).length;
  assert.ok(n >= 20, `sirf ${n}`);
  // hathi gaay se bada, gaay kutta se bada
  assert.ok(realAnimal("elephant").shoulder_m > realAnimal("cow").shoulder_m);
  assert.ok(realAnimal("cow").shoulder_m > realAnimal("dog").shoulder_m);
  assert.ok(realAnimal("dog").shoulder_m > realAnimal("cat").shoulder_m);
});

test("data: taang ka anupaat asli hai (0.15-0.7)", () => {
  for (const [k, a] of Object.entries(REAL.animals)) {
    if (k.startsWith("_")) continue;
    assert.ok(a.legF > 0.15 && a.legF < 0.7, `${k} legF ${a.legF}`);
  }
});

test("data: insaan ka sir-anupaat umar ke saath badhta hai", () => {
  const child = realHuman("child", "m");
  const adult = realHuman("adult", "m");
  assert.ok(child.headUnits < adult.headUnits, "bachche ka sir anupaati bada hota hai");
  assert.ok(child.height_m < adult.height_m);
});

test("data: chaal speed se chuni jaati hai", () => {
  assert.equal(gaitFor(0.8).speed_mps, 0.8);
  assert.equal(gaitFor(3.5).speed_mps, 3.5);
  assert.equal(gaitFor(9).speed_mps, 6.5, "sabse tez");
  assert.equal(gaitFor(1.4, "elder").speed_mps, 0.9, "budhe ki chaal");
});

test("data: duty factor walking me running se zyada", () => {
  const w = gaitFor(1.4), r = gaitFor(3.5);
  assert.ok(w.duty > r.duty, `walk ${w.duty} vs run ${r.duty}`);
});

test("data: 4-pair gait offsets sahi", () => {
  const w = quadOffsets("walk");
  assert.deepEqual(w, { LH: 0, LF: 0.25, RH: 0.5, RF: 0.75 });
  const t = quadOffsets("trot");
  assert.equal(t.LH, t.RF, "trot me tirchhe pair saath");
  assert.equal(t.RH, t.LF);
});

test("data: gallop me hawa me pal hai", () => {
  assert.ok(REAL.gait.quadruped.gallop.suspension > 0.15);
  assert.equal(REAL.gait.quadruped.walk.suspension, 0);
});

test("data: imarat ke naap asli hain", () => {
  const b = buildingMetrics();
  assert.ok(b.doorH_m >= 2.0 && b.doorH_m <= 2.2, `darwaza ${b.doorH_m}`);
  assert.ok(b.floorH_m >= 2.8 && b.floorH_m <= 3.3, `manzil ${b.floorH_m}`);
  assert.ok(b.windowSill_m > 0.7 && b.windowSill_m < 1.1);
});

test("data: ped ki unchai asli", () => {
  assert.ok(plantHeight("banyan") > plantHeight("neem"));
  assert.ok(plantHeight("neem") > plantHeight("bush"));
  assert.ok(plantHeight("grass") < 1);
  assert.ok(plantHeight("unknown") === 8, "default");
});

test("data: gaadiyon ka naap asli hai", () => {
  const car = vehicleSpec("car"), bus = vehicleSpec("bus"), train = vehicleSpec("train");
  const auto = vehicleSpec("auto"), cycle = vehicleSpec("cycle");
  assert.ok(car.L > 3 && car.L < 5, `car ${car.L}`);
  assert.ok(bus.L > 10 && bus.L < 14, `bus ${bus.L}`);
  assert.ok(train.L > 18, `train ${train.L}`);
  assert.equal(auto.wheels, 3, "auto ke 3 pahiye");
  assert.equal(cycle.wheels, 2);
});
test("data: region ke rang aur climate", () => {
  const k = regionColors("kerala"), r = regionColors("rajasthan");
  assert.notDeepEqual(k.sky, r.sky, "alag region alag aasman");
  assert.ok(regionProfile("kerala").rain_mm > regionProfile("rajasthan").rain_mm);
  assert.ok(regionProfile("rajasthan").tempC[1] > regionProfile("kerala").tempC[1]);
});

test("data: climate se mausam nikalti hai", () => {
  const kerala = [1,2,3,4,5,6,7,8].map(s => weatherForRegion("kerala", s));
  const raj = [1,2,3,4,5,6,7,8].map(s => weatherForRegion("rajasthan", s));
  assert.ok(kerala.includes("rain") || kerala.includes("storm"), `kerala: ${kerala}`);
  assert.ok(raj.includes("dust") || raj.includes("clear"), `rajasthan: ${raj}`);
});

test("data: animation timing research se hai", () => {
  assert.ok(timing("blink.interval_s") >= 3 && timing("blink.interval_s") <= 6, "blink 3-6s");
  assert.ok(timing("walk.startup_s") > 0.3, "chalne me startup");
  assert.ok(timing("walk.sit_s") > 1.0, "baithne me waqt");
  assert.ok(timing("speech.words_per_sec") > 3 && timing("speech.words_per_sec") < 6);
  assert.equal(timing("nope.nope"), null);
});

test("data: furniture ka naap asli hai (BIS)", () => {
  const chair = propSpec("chair"), table = propSpec("table"), door = propSpec("door");
  assert.ok(chair.seatH >= 0.42 && chair.seatH <= 0.48, `kursi seat ${chair.seatH}`);
  assert.ok(table.topH >= 0.72 && table.topH <= 0.78, `mez ${table.topH}`);
  assert.ok(door.H >= 2.0 && door.H <= 2.2, `darwaza ${door.H}`);
  assert.ok(door.handleH > 0.9 && door.handleH < 1.2, "handle ki unchai");
});

test("data: bhav FACS se hain aur sahi hain", () => {
  const s = expressionSpec("scared"), a = expressionSpec("angry"), sm = expressionSpec("smile");
  assert.ok(s.eyeOpen > 1.1, "dar me aankh badi");
  assert.ok(s.brow < 0, "dar me bhaunh upar");
  assert.ok(a.brow > 0, "gusse me bhaunh neeche");
  assert.ok(sm.curve > 0, "hansi me munh upar");
  assert.ok(expressionSpec("nope").brow === 0, "unknown = neutral");
});

test("data: aasman ke rang samay se badalte hain", () => {
  const n = skyFor("night"), d = skyFor("noon"), e = skyFor("evening");
  assert.notEqual(n.top, d.top);
  assert.ok(n.stars > d.stars, "raat me tare");
  assert.equal(skyFor("noon", "storm").top, REAL.sky.overcast.top, "barish me dhusar");
});

test("data: goonj (reverb) jagah se badalti hai", () => {
  assert.equal(reverbFor("open_field").rt60_s, 0);
  assert.ok(reverbFor("cave").rt60_s > reverbFor("room_small").rt60_s);
  assert.ok(reverbFor("hall").rt60_s > 1);
});

test("data: physics constants sahi", () => {
  assert.equal(physicsConst("air.c_mps"), 343);
  assert.ok(physicsConst("gravity_mps2") > 9 && physicsConst("gravity_mps2") < 10);
  assert.ok(physicsConst("water.rain_terminal_mps") > physicsConst("water.snow_terminal_mps"));
  assert.ok(physicsConst("sound.thunder_dba") > physicsConst("sound.human_voice_dba"));
  assert.equal(physicsConst("nope.nope"), null);
});

test("data: naam asli pool se aate hain", () => {
  let s = 7; const r = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const names = new Set();
  for (let i = 0; i < 30; i++) names.add(randomName(r, i % 2 ? "m" : "f", "north"));
  assert.ok(names.size > 10, `sirf ${names.size} unique naam`);
  for (const n of names) assert.ok(n.length > 1, `naam: ${n}`);
});

test("data: outfit catalog poora hai", () => {
  for (const k of ["saree", "salwar", "kurta", "dhoti", "shirt_pants", "frock", "school_f"]) {
    const o = outfitSpec(k);
    assert.ok(o, `${k} missing`);
    assert.ok(o.layers.length >= 2, `${k} layers`);
    assert.ok(o.colors.length >= 1, `${k} colors`);
    for (const c of o.colors) assert.match(c, /^#[0-9a-f]{6}$/i, `${k} ${c}`);
  }
  assert.equal(outfitSpec("nope"), null);
});

test("data: skin tone Fitzpatrick scale par hai", () => {
  const p = REAL.palettes.skin;
  assert.equal(p.length, 7, "7 tone");
  assert.equal(p[0].fitz, 2, "sabse gora");
  assert.equal(p[6].fitz, 6, "sabse kaala");
  assert.match(skinHex(0), /^#[0-9a-f]{6}$/i);
});

test("data: bheed samay aur mausam se kam hoti hai", () => {
  const day = densityFor("village", "noon", "clear");
  const night = densityFor("village", "night", "clear");
  const rain = densityFor("village", "noon", "rain");
  assert.ok(day.crowd > night.crowd, `din ${day.crowd} vs raat ${night.crowd}`);
  assert.ok(day.crowd > rain.crowd, `saaf ${day.crowd} vs barish ${rain.crowd}`);
  assert.ok(day.noise_db > night.noise_db, "raat me shor kam");
});

test("data: pakshi raat ko nahi dikhte", () => {
  const day = densityFor("village", "noon", "clear");
  const night = densityFor("village", "night", "clear");
  assert.ok(day.birds > night.birds, `din ${day.birds} vs raat ${night.birds}`);
});

test("data: metro me gaon se zyada bheed", () => {
  assert.ok(densityFor("metro").crowd > densityFor("village").crowd);
  assert.ok(densityFor("market").crowd > densityFor("hamlet").crowd);
});
