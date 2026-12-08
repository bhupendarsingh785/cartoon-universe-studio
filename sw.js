// Offline-first: app shell cache, network par fallback
const CACHE = "cartoon-universe-v3";
const SHELL = [
  "./", "./index.html", "./manifest.webmanifest",
  "./src/app.js", "./src/bootstrap.js", "./src/config.js",
  "./src/core/event-bus.js", "./src/core/project-engine.js", "./src/core/scene-engine.js",
  "./src/core/renderer.js", "./src/core/asset-engine.js", "./src/core/history-engine.js",
  "./src/core/validation-engine.js", "./src/core/lifecycle-manager.js",
  "./src/modules/characters/character-service.js", "./src/modules/characters/character-validator.js",
  "./src/modules/characters/character-presets.js",
  "./src/modules/animation/keyframe-service.js", "./src/modules/animation/timeline-service.js",
  "./src/modules/animation/interpolation.js",
  "./src/modules/animals/animal-presets.js", "./src/modules/animals/animal-service.js",
  "./src/modules/buildings/building-presets.js", "./src/modules/buildings/building-service.js",
  "./src/modules/objects/object-presets.js", "./src/modules/objects/object-service.js",
  "./src/modules/worlds/world-presets.js", "./src/modules/worlds/world-service.js",
  "./src/core/animation-engine.js", "./src/core/physics.js",
  "./src/storage/database.js", "./src/storage/stores.js",
  "./src/utils/ids.js", "./src/utils/errors.js", "./src/utils/math.js", "./src/utils/file-utils.js",
  "./src/styles/base.css", "./src/styles/layout.css", "./src/styles/editor.css", "./src/styles/mobile.css"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match("./index.html")))
  );
});
