import { test } from "node:test";
import assert from "node:assert/strict";
import { buildScene, cameraX } from "../../src/core/toon/scene.js";
import { WORLDS } from "../../src/core/toon/worlds.js";
import { ik2 } from "../../src/core/toon/util.js";

test("har duniya ka scene banta hai", () => {
  for (const w of Object.keys(WORLDS)) {
    const S = buildScene({ world: w, dur: 5, cast: [{ name: "राजू", x: 400, y: 650, action: "walk" }] });
    assert.ok(S.ents.length > 0, w);
  }
});
test("ek naam = wahi chehra har shot me", () => {
  const a = buildScene({ world: "village", cast: [{ name: "मीरा" }] }).ents.find((e) => e.name === "मीरा").look;
  const b = buildScene({ world: "mumbai", cast: [{ name: "मीरा" }] }).ents.find((e) => e.name === "मीरा").look;
  assert.equal(a.skin, b.skin); assert.equal(a.top, b.top); assert.equal(a.outfit, b.outfit);
});
test("camera follow kirdaar ke saath chalta hai", () => {
  const S = buildScene({ world: "mumbai", camera: { follow: "राजू" }, cast: [{ name: "राजू", x: 400, y: 650, action: "walk", dir: 1 }] });
  assert.ok(cameraX(S, 3) > cameraX(S, 0));
});
test("purani kahani ki JSON bhi chalti hai", () => {
  const S = buildScene({ id: 1, world: "night_village", objects: [{ kind: "character", preset: { name: "दादी", body: "elder_standard", hair: "hair_04" }, x: 300, y: 640 }, { kind: "building", preset: "hut", x: 900, y: 640 }] });
  assert.equal(S.time, "night");
  assert.equal(S.ents.find((e) => e.kind === "person").look.gender, "f");
});
test("IK: ghutna haddi ki lambai par", () => {
  const { knee } = ik2(0, 0, 10, 80, 50, 50, 1);
  assert.ok(Math.abs(Math.hypot(knee[0], knee[1]) - 50) < 0.01);
});
