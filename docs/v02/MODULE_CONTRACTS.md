# Module contracts

All services expose public methods and own their private state. The app orchestrator (`src/app.js`) wires services; feature modules must not reach into another module's internal map.

| Service | Public responsibility | V0.1 status |
|---|---|---|
| `ProjectEngine` | Create/open/save/list/duplicate/delete project, backups, active scene | Implemented core lifecycle |
| `SceneEngine` | Create/select scene, add/update/remove object | Implemented |
| `SceneRenderer` | Draw scene, transform pointer coordinates, hit-test | Implemented Canvas 2D primitives |
| `CharacterService` | Character definition CRUD and validation | Basic create/read/update/delete |
| `OutfitService` | Outfit definitions and body-template compatibility | Basic service; UI uses colour override |
| `AnimalService` | Animal definition CRUD/presets | Basic procedural cat in editor |
| `AssetEngine` | Register packs, validate IDs/dependencies, bounded cache | Metadata/cache core; no install UI |
| `AnimationEngine` | Keyframes, interpolation, timeline playback | Position tracks in editor |
| `HistoryEngine` | Bounded undo/redo snapshots | Implemented for scene edits |
| `LocalDatabase` | IndexedDB CRUD, atomic project save, snapshots | Implemented |
| Exporters | PNG, SVG, JSON | Implemented |

## Project API

- `createProject(options)` — creates and persists a project record.
- `openProject(id)` — loads and validates a saved project.
- `saveProject()` — validates, snapshots previous revision and persists atomically.
- `listProjects()` — returns metadata sorted by most recently updated.
- `listBackups(projectId)` / `restoreBackup(projectId, backupId)` — inspect and restore a previous revision.

## Scene API

- `createScene({name, duration})`
- `setActiveScene(sceneId)`
- `getScene(sceneId)`
- `addObject(sceneId, object)`
- `updateObject(sceneId, objectId, changes)`
- `removeObject(sceneId, objectId)`

Object transforms must contain finite `x`, `y`, `scaleX`, `scaleY` and `rotation` values. Scale must be greater than zero and no more than 20.

## Animation contract

Initial animated properties: `transform.x`, `transform.y`, `transform.scaleX`, `transform.scaleY`, `transform.rotation`, `opacity`, `expression`. Supported easing: linear, ease-in, ease-out, ease-in-out and step. Evaluation is deterministic for a fixed timeline and timestamp.

## Error contract

Services throw `StudioError` with a stable `code` for invalid projects, missing records, invalid assets, incompatible packs and unsupported operations. UI catches errors and displays a human-readable message; technical errors are logged without project contents.
