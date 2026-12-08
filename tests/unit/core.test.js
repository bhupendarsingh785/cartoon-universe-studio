import { test } from "node:test";
import assert from "node:assert/strict";

import { createEventBus } from "../../src/core/event-bus.js";
import { createValidationEngine } from "../../src/core/validation-engine.js";
import { createHistoryEngine } from "../../src/core/history-engine.js";
import { createAssetEngine } from "../../src/core/asset-engine.js";
import { makeId, isId } from "../../src/utils/ids.js";
import { sampleKeyframes } from "../../src/modules/animation/interpolation.js";

test("event bus: on/emit/off", () => {
  const bus = createEventBus();
  let got = null;
  const un = bus.on("x", (p) => { got = p; });
  bus.emit("x", { a: 1 });
  assert.deepEqual(got, { a: 1 });
  un();
  bus.emit("x", { a: 2 });
  assert.deepEqual(got, { a: 1 }, "unsubscribe ke baad nahi aana chahiye");
});

test("event bus: handler crash doosre ko na roke", () => {
  const bus = createEventBus();
  let ok = false;
  bus.on("e", () => { throw new Error("boom"); });
  bus.on("e", () => { ok = true; });
  bus.emit("e", {});
  assert.equal(ok, true);
});

test("event bus: clear se listeners 0", () => {
  const bus = createEventBus();
  bus.on("a", () => {});
  bus.on("b", () => {});
  assert.equal(bus.listeners(), 2);
  bus.clear();
  assert.equal(bus.listeners(), 0);
});

test("validation: required + type + range", () => {
  const v = createValidationEngine();
  v.register("t", { name: { type: "string", minLen: 2 }, age: { type: "number", min: 0, max: 120 } });
  assert.equal(v.validate("t", { name: "ab", age: 10 }), true);
  assert.throws(() => v.validate("t", { name: "a", age: 10 }), /validation fail/);
  assert.throws(() => v.validate("t", { name: "ab", age: 200 }), /validation fail/);
  assert.throws(() => v.validate("t", { age: 10 }), /validation fail/);
});

test("history: undo/redo", () => {
  const h = createHistoryEngine();
  let n = 0;
  h.push({ label: "inc", undo: () => { n--; }, redo: () => { n++; } });
  n++;
  assert.equal(n, 1);
  h.undo(); assert.equal(n, 0);
  h.redo(); assert.equal(n, 1);
  assert.equal(h.canUndo(), true);
});

test("history: limit", () => {
  const h = createHistoryEngine({ limit: 3 });
  for (let i = 0; i < 6; i++) h.push({ label: `c${i}`, undo() {} });
  assert.equal(h.size().undo, 3);
});

test("ids: unique + format", () => {
  const a = makeId("char"), b = makeId("char");
  assert.notEqual(a, b);
  assert.equal(isId(a), true);
  assert.equal(isId("bad"), false);
});

test("asset engine: register + lazy get + cache", async () => {
  const bus = createEventBus();
  const a = createAssetEngine({ bus });
  a.registerPack({ id: "p1", name: "P1", assets: [{ name: "hat", data: { color: "red" }, bytes: 100 }] });
  assert.equal(a.listPacks()[0].loaded, 0);
  const v = await a.get("p1", "hat");
  assert.equal(v.color, "red");
  assert.equal(a.listPacks()[0].loaded, 1);
  await assert.rejects(() => a.get("p1", "nope"), /asset nahi mila/);
  await assert.rejects(() => a.get("zz", "x"), /pack nahi mila/);
});

test("interpolation: keyframes sample", () => {
  const keys = [{ frame: 0, value: 0 }, { frame: 10, value: 100 }];
  assert.equal(sampleKeyframes(keys, 0), 0);
  assert.equal(sampleKeyframes(keys, 10), 100);
  const mid = sampleKeyframes(keys, 5);
  assert.ok(mid > 40 && mid < 60, `mid ${mid}`);
  assert.equal(sampleKeyframes([], 5), null);
  assert.equal(sampleKeyframes([{ frame: 3, value: 7 }], 99), 7);
});
