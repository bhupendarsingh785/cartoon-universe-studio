import { bootstrap } from "./bootstrap.js";

const $ = (s) => document.querySelector(s);

async function main() {
  const app = await bootstrap();
  const { bus, projects, scenes, characters, animals, buildings, props, worlds, keyframes, timeline, renderer, CONFIG } = app;

  const stage = $("#stage");
  renderer.attach(stage);
  stage.width = CONFIG.canvas.width;
  stage.height = CONFIG.canvas.height;

  let project = null, scene = null, selected = null;

  const setStatus = (t, kind = "") => {
    const el = $("#status");
    el.textContent = t;
    el.className = `status ${kind}`;
  };

  let clock = 0;
  function draw(t = clock) {
    if (!scene) {
      renderer.clear(stage.width, stage.height, CONFIG.colors.background);
      return;
    }
    timeline.apply(scene);
    renderer.drawScene(scene, new Map(characters.list().map((c) => [c.id, c])), {
      animals: new Map(animals.list().map((a) => [a.id, a])),
      buildings: new Map(buildings.list().map((b) => [b.id, b])),
      props: new Map(props.list().map((p) => [p.id, p])),
    }, t);
  }

  async function newProject() {
    project = await projects.createProject({ name: "Meri Kahani", ...CONFIG.canvas, frameRate: CONFIG.frameRate });
    scene = scenes.createScene(project, { name: "Scene 1", background: CONFIG.colors.background });
    scene.world = "village";
    // duniya bhardo — ped, ghar, gaadi
    for (const [pr, x] of [["tree_big", 120], ["tree_small", 300], ["bush", 470], ["tree_big", 1100]]) {
      const o = props.createObject({ preset: pr });
      scenes.addObject(scene.id, { kind: "prop", ref: o.id, x, y: 640, z: -5 });
    }
    const bh = buildings.createBuilding({ preset: "house" });
    scenes.addObject(scene.id, { kind: "building", ref: bh.id, x: 800, y: 640, z: -4 });
    const car = props.createObject({ preset: "car" });
    scenes.addObject(scene.id, { kind: "prop", ref: car.id, x: 980, y: 660, z: 2 });
    const dg = animals.createAnimal({ preset: "dog" });
    scenes.addObject(scene.id, { kind: "animal", ref: dg.id, x: 560, y: 655, z: 3, props: { walking: true } });
    timeline.configure({ frameRate: project.frameRate, totalFrames: scene.duration });
    const c = characters.createCharacter({
      name: "नैना",
      body: { template: "adult_standard" },
      appearance: { skin: "skin_02", hair: "hair_02", eyes: "eyes_01", expression: "neutral" },
    });
    const obj = scenes.addObject(scene.id, { kind: "character", ref: c.id, x: 320, y: 600, scale: 1.2, props: { walking: true, talking: true } });
    keyframes.setKey(obj.id, "x", 0, 320);
    keyframes.setKey(obj.id, "x", scene.duration - 1, 980);
    selected = obj.id;
    refreshChars();
    draw();
    setStatus("नया प्रोजेक्ट बन गया", "ok");
  }

  function refreshChars() {
    const list = $("#charList");
    list.innerHTML = "";
    for (const c of characters.list()) {
      const d = document.createElement("div");
      d.className = "item" + (scene && scene.objects.some((o) => o.ref === c.id && o.id === selected) ? " sel" : "");
      d.innerHTML = `<span>${c.name}</span>`;
      const btn = document.createElement("button");
      btn.textContent = "जोड़ें";
      btn.onclick = () => {
        if (!scene) return;
        const o = scenes.addObject(scene.id, { kind: "character", ref: c.id, x: 400, y: 600, scale: 1.2 });
        selected = o.id;
        draw();
      };
      d.appendChild(btn);
      list.appendChild(d);
    }
  }

  document.querySelectorAll("[data-act]").forEach((b) => {
    b.addEventListener("click", async () => {
      const act = b.dataset.act;
      try {
        if (act === "new") await newProject();
        if (act === "save") {
          if (!project) return setStatus("पहले नया प्रोजेक्ट", "err");
          await projects.saveProject(project.id);
          setStatus("सेव हो गया", "ok");
        }
        if (act === "undo") { await app.history.undo(); draw(); setStatus("अंडू", "ok"); }
        if (act === "redo") { await app.history.redo(); draw(); setStatus("रीडू", "ok"); }
        if (act === "play") { timeline.state().playing ? timeline.pause() : timeline.play(); }
        if (act === "export") {
          const url = stage.toDataURL("image/png");
          const a = document.createElement("a");
          a.href = url; a.download = "frame.png"; a.click();
          setStatus("PNG सेव", "ok");
        }
        if (act === "addanimal") {
          const a = animals.createAnimal({ preset: "dog" });
          scenes.addObject(scene.id, { kind: "animal", ref: a.id, x: 700, y: 650 });
          draw(); setStatus(`${a.name} जुड़ा`, "ok");
        }
        if (act === "addprop") {
          const o = props.createObject({ preset: "tree_small" });
          scenes.addObject(scene.id, { kind: "prop", ref: o.id, x: 200 + Math.random() * 800, y: 650 });
          draw(); setStatus(`${o.name} जुड़ा`, "ok");
        }
        if (act === "addchar") {
          const c = characters.createCharacter({
            name: `किरदार ${characters.list().length + 1}`,
            appearance: { skin: "skin_03", hair: "hair_03", eyes: "eyes_02", expression: "smile" },
          });
          refreshChars();
          setStatus(`${c.name} जुड़ गया`, "ok");
        }
      } catch (e) {
        console.error(e);
        setStatus(e.message || "गलती", "err");
      }
    });
  });

  $("#expr").addEventListener("change", (e) => {
    const first = characters.list()[0];
    if (!first) return;
    characters.updateCharacter(first.id, { appearance: { expression: e.target.value } });
    draw();
  });

  const scrub = $("#scrub");
  scrub.addEventListener("input", () => {
    timeline.seek(Number(scrub.value));
    $("#frameLabel").textContent = `${scrub.value} / ${scene ? scene.duration : 0}`;
    draw();
  });

  bus.on("anim:frame", ({ frame }) => {
    scrub.value = frame;
    $("#frameLabel").textContent = `${frame} / ${scene ? scene.duration : 0}`;
    clock = frame / 12;
    draw(clock);
  });

  // hamesha chalta render loop — ped jhoolte rahein, kadam chalte rahein
  let rafId = null, last = 0;
  function loop(ts) {
    if (!last) last = ts;
    const dt = (ts - last) / 1000; last = ts;
    if (!timeline.state().playing) clock += dt;
    draw(clock);
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);
  app.lifecycle.register(() => { if (rafId) cancelAnimationFrame(rafId); });

  // canvas par tap = kirdaar chuno
  stage.addEventListener("pointerdown", (ev) => {
    if (!scene) return;
    const r = stage.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * stage.width;
    const y = ((ev.clientY - r.top) / r.height) * stage.height;
    let best = null, bd = 1e9;
    for (const o of scene.objects) {
      const d = Math.hypot(o.x - x, o.y - y);
      if (d < bd) { bd = d; best = o; }
    }
    if (best && bd < 260) { selected = best.id; refreshChars(); setStatus("चुना: " + best.kind, "ok"); }
  });

  await newProject();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

main().catch((e) => {
  console.error(e);
  document.body.innerHTML = `<pre style="color:#f87171;padding:16px">${e.message}</pre>`;
});
