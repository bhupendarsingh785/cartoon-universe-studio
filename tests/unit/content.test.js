import { test } from "node:test";
import assert from "node:assert/strict";
import { createEventBus } from "../../src/core/event-bus.js";
import { createAnimalService } from "../../src/modules/animals/animal-service.js";
import { createBuildingService } from "../../src/modules/buildings/building-service.js";
import { createObjectService } from "../../src/modules/objects/object-service.js";
import { createWorldService } from "../../src/modules/worlds/world-service.js";
import { ANIMALS } from "../../src/modules/animals/animal-presets.js";
import { BUILDINGS } from "../../src/modules/buildings/building-presets.js";
import { PROPS, GROUPS, propsByGroup } from "../../src/modules/objects/object-presets.js";
import { WORLDS } from "../../src/modules/worlds/world-presets.js";
import { BODY_TEMPLATES, SKINS, HAIRS, EYES, EXPRESSIONS } from "../../src/modules/characters/character-presets.js";

test("content: kitne presets hain", () => {
  assert.ok(Object.keys(ANIMALS).length >= 12, "12+ jaanwar");
  assert.ok(Object.keys(BUILDINGS).length >= 9, "9+ imarat");
  assert.ok(Object.keys(PROPS).length >= 15, "15+ props");
  assert.ok(Object.keys(WORLDS).length >= 10, "10+ duniya");
  assert.ok(Object.keys(BODY_TEMPLATES).length >= 4, "4 body");
  assert.ok(Object.keys(SKINS).length >= 6, "6 skin — gora se kaala");
  assert.ok(Object.keys(EXPRESSIONS).length >= 6, "6 bhav");
  console.log(`    animals ${Object.keys(ANIMALS).length} · buildings ${Object.keys(BUILDINGS).length} · props ${Object.keys(PROPS).length} · worlds ${Object.keys(WORLDS).length}`);
});

test("content: har group me prop hai", () => {
  for (const g of GROUPS) {
    assert.ok(propsByGroup(g).length > 0, `${g} khaali hai`);
  }
});

test("animals: create + galat preset reject", () => {
  const s = createAnimalService({ bus: createEventBus() });
  const a = s.createAnimal({ preset: "cow" });
  assert.equal(a.preset, "cow");
  assert.throws(() => s.createAnimal({ preset: "dragon" }), /animal preset galat/);
});

test("buildings: create + scale", () => {
  const s = createBuildingService({ bus: createEventBus() });
  const b = s.createBuilding({ preset: "school", scale: 1.5 });
  assert.equal(b.scale, 1.5);
  assert.throws(() => s.createBuilding({ preset: "castle" }), /building preset galat/);
});

test("props: gaadi aur ped", () => {
  const s = createObjectService({ bus: createEventBus() });
  assert.equal(s.createObject({ preset: "car" }).preset, "car");
  assert.equal(s.createObject({ preset: "tree_big" }).preset, "tree_big");
  assert.throws(() => s.createObject({ preset: "rocket" }), /prop preset galat/);
});

test("worlds: nadi me paani hai", () => {
  const s = createWorldService({ bus: createEventBus() });
  const w = s.createWorld({ preset: "river" });
  assert.equal(w.preset, "river");
  assert.equal(WORLDS.river.water, true);
  assert.equal(WORLDS.village.water, false);
});

test("har animal me size/color/legs hai", () => {
  for (const [k, v] of Object.entries(ANIMALS)) {
    assert.ok(v.size > 0, `${k} size`);
    assert.ok(/^#[0-9a-f]{6}$/i.test(v.color), `${k} color`);
    assert.ok(v.legs >= 0, `${k} legs`);
  }
});

test("har building me w/h/roof hai", () => {
  for (const [k, v] of Object.entries(BUILDINGS)) {
    assert.ok(v.w > 0 && v.h > 0, `${k} size`);
    assert.ok(v.roof, `${k} roof`);
  }
});

test("har duniya me 2 sky color + fog", () => {
  for (const [k, v] of Object.entries(WORLDS)) {
    assert.equal(v.sky.length, 2, `${k} sky`);
    assert.ok(typeof v.fog === "number", `${k} fog`);
  }
});
