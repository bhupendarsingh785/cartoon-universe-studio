import { test } from "node:test";
import assert from "node:assert/strict";

import { createEventBus } from "../../src/core/event-bus.js";
import { createHistoryEngine } from "../../src/core/history-engine.js";
import { createProjectEngine } from "../../src/core/project-engine.js";
import { createSceneEngine } from "../../src/core/scene-engine.js";
import { createCharacterService } from "../../src/modules/characters/character-service.js";
import { createKeyframeService } from "../../src/modules/animation/keyframe-service.js";
import { createTimelineService } from "../../src/modules/animation/timeline-service.js";
import { createDatabase } from "../../src/storage/database.js";
import { createProjectStore } from "../../src/storage/stores.js";

async function makeWorld() {
  const bus = createEventBus();
  const db = createDatabase({ name: "test-db" });
  await db.open();
  const store = createProjectStore({ db });
  const history = createHistoryEngine();
  const projects = createProjectEngine({ bus, history, store });
  const scenes = createSceneEngine({ bus });
  const chars = createCharacterService({ bus });
  const keys = createKeyframeService({ bus });
  const timeline = createTimelineService({ bus, keyframes: keys });
  return { bus, db, store, history, projects, scenes, chars, keys, timeline };
}

test("poora flow: project -> character -> scene -> keyframe -> save", async () => {
  const w = await makeWorld();

  const p = await w.projects.createProject({ name: "Test Cartoon", width: 640, height: 360, frameRate: 12 });
  assert.ok(p.id);
  assert.equal(p.width, 640);

  const c = w.chars.createCharacter({
    name: "Naina", body: { template: "adult_standard" },
    appearance: { skin: "skin_02", hair: "hair_02", eyes: "eyes_01", expression: "scared" },
  });
  assert.ok(c.id);

  const s = w.scenes.createScene(p, { name: "Ghar" });
  const obj = w.scenes.addObject(s.id, { kind: "character", ref: c.id, x: 100, y: 300 });

  w.keys.setKey(obj.id, "x", 0, 100);
  w.keys.setKey(obj.id, "x", 12, 400);
  w.timeline.seek(6);
  w.timeline.apply(s);

  assert.ok(s.objects[0].x > 100 && s.objects[0].x < 400, `x=${s.objects[0].x}`);

  await w.projects.saveProject(p.id);
  const loaded = await w.store.loadProject(p.id);
  assert.equal(loaded.name, "Test Cartoon");
});

test("project save transactional: purana data safe", async () => {
  const w = await makeWorld();
  const p = await w.projects.createProject({ name: "A" });
  await w.projects.saveProject(p.id);
  const backups = await w.store.listBackups(p.id);
  assert.ok(backups.length >= 1, "backup banna chahiye");
  const restored = await w.store.restoreBackup(backups[0].id);
  assert.equal(restored.name, "A");
});

test("character validation galat input rokta hai", async () => {
  const w = await makeWorld();
  assert.throws(() => w.chars.createCharacter({ name: "X", appearance: { skin: "nope" } }), /skin galat/);
  assert.throws(() => w.chars.createCharacter({ name: "X", body: { template: "bad" } }), /body.template galat/);
});

test("undo se object wapas", async () => {
  const w = await makeWorld();
  const p = await w.projects.createProject({ name: "U" });
  await w.projects.mutate(p.id, "add char", (proj) => { proj.characters.push({ id: "c1", name: "X" }); });
  assert.equal(w.projects.getProject(p.id).characters.length, 1);
  await w.history.undo();
  assert.equal(w.projects.getProject(p.id).characters.length, 0);
});

test("scene object update + remove", async () => {
  const w = await makeWorld();
  const p = await w.projects.createProject({ name: "S" });
  const s = w.scenes.createScene(p);
  const o = w.scenes.addObject(s.id, { kind: "prop", x: 10, y: 10 });
  w.scenes.updateObject(s.id, o.id, { x: 50 });
  assert.equal(w.scenes.getScene(s.id).objects[0].x, 50);
  w.scenes.removeObject(s.id, o.id);
  assert.equal(w.scenes.getScene(s.id).objects.length, 0);
  assert.throws(() => w.scenes.removeObject(s.id, "nope"), /object nahi mila/);
});
