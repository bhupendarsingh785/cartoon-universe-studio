# Existing GitHub repository — read-only audit

Audited repository: `bhupendarsingh785/cartoon-universe-studio`, branch `main`.

The existing repository is not empty and must not be replaced by a fresh foundation ZIP. It already contains a richer procedural cartoon renderer (`src/core/toon/*`), physics helpers, data-driven human/animal/world presets, timeline/keyframe services, test suites and several GitHub Actions workflows.

At audit time, GitHub reported the latest CI workflow run as completed successfully for commit `c8054284c65873933c0b9550bcc8bb8ba5838f36` (workflow run 48321262942, 9 Dec 2026). A green workflow is useful evidence but does not prove every product requirement is complete.

## High-priority issues observed in the current main source

1. **Scene persistence gap:** `src/core/scene-engine.js` owns scene objects in a private in-memory `Map`; `src/core/project-engine.js` stores project metadata and scene IDs. `src/storage/database.js` defines `projects`, `assets`, `backups` and `settings` stores, but no scene store or embedded scene snapshot. The integration test saves a project but does not reopen and compare the full scene graph.
2. **Startup behaviour:** `src/app.js` calls `await newProject()` on startup, rather than listing and reopening the most recently saved project.
3. **Animation persistence:** keyframes live in the keyframe service's in-memory `Map`; the app does not persist the serialized tracks with the project.
4. **Continuous rendering:** `src/app.js` schedules a permanent `requestAnimationFrame` loop even when nothing changes. This is avoidable CPU/battery work on low-memory Android devices.
5. **History async completion:** `src/core/history-engine.js` calls command callbacks without awaiting returned promises. A storage-backed undo/redo can report completion before persistence finishes.
6. **Asset cache accounting:** `src/core/asset-engine.js` increments by declared byte size but eviction subtracts a fixed 4096 bytes. This can make memory accounting inaccurate.
7. **UI text safety:** the existing character list uses `innerHTML` with a character name. User-controlled names should be inserted with `textContent` or sanitized templating.
8. **Pointer editing gap:** the current canvas handler selects the nearest object but does not implement the full select/drag/transform interaction described in the specification.

## Recommended integration order

1. Add a full scene graph round-trip test before changing storage.
2. Persist scene data, character/animal/building/prop definitions and keyframe tracks in a versioned project payload.
3. Add project-list/open/recovery UX and stop unconditional demo-project creation.
4. Make history callbacks awaitable and add failure/rollback tests.
5. Correct asset-cache byte accounting and dependency-cycle validation.
6. Make rendering dirty-driven or cap animation preview to a measured low-end frame budget.
7. Replace unsafe `innerHTML`, then add import-size and schema validation tests.
8. Run the existing repository's full CI and Android browser tests before merging.

This report is an audit artifact, not a claim that the existing GitHub repository was modified. The GitHub write operation was denied by the connected integration (HTTP 403), so no branch, commit or pull request was created.
