# Architecture — V0.1

## Runtime layers

1. **Presentation:** `index.html`, `src/app.js`, CSS and pointer input.
2. **Feature services:** characters, outfits, animals, objects, buildings, worlds, stories and exporters.
3. **Core:** project/scene lifecycle, renderer, animation, history, validation, asset-pack metadata and event bus.
4. **Persistence:** IndexedDB `projects` and `backups` stores; browser-managed Cache Storage for the app shell.
5. **Device:** Android browser/WebView, CPU, touch input and local browser storage.

## Ownership rules

- `ProjectEngine` owns the current project and project lifecycle.
- A project owns its scenes. `SceneEngine` edits scene objects through its public methods.
- Character definitions and scene instances are separate. Scene instances contain a stable `characterId`/`assetId` reference and per-instance transforms.
- The renderer reads scene state; it must not write permanent project state during export.
- Storage is the only persistence boundary. Modules do not read another module's private collections.
- Public service methods validate incoming data and throw typed `StudioError` values.

## Save and recovery flow

`ProjectEngine.saveProject()` validates the complete project before persistence. `LocalDatabase.saveProject()` writes the new project and the previous revision snapshot in one IndexedDB read/write transaction across `projects` and `backups`. If the transaction aborts, IndexedDB rolls back both writes. The memory fallback used by Node tests is not durable across reloads.

A maximum of ten previous snapshots per project is retained. The user can additionally export a portable JSON backup.

## Rendering model

SVG-style geometry is drawn procedurally with Canvas 2D. The editor UI is HTML/CSS. The canvas uses a fixed 1280×720 logical coordinate system and a capped device-pixel ratio. Preview frame rate is intentionally conservative; device-specific benchmarks must guide future limits.

## Offline model

The service worker precaches the app shell and first-party modules. The first successful visit requires a connection so the shell can be cached. After that, cached application files and IndexedDB projects are available offline. Browser storage is still subject to browser/OS eviction and user clearing.

## Deliberate V0.1 boundaries

No backend, GPU, AI model, external API, cloud renderer or third-party runtime package. Video encoding, advanced rigging, city streaming, pack installation UI and full multi-touch gestures are future milestones.
