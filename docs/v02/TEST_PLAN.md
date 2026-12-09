# Test plan

## Automated checks

- `npm run check` parses every JavaScript file, resolves relative imports and parses JSON files.
- `npm test` runs Node's built-in test runner.
- Unit tests cover project validation, scene transforms, history, keyframe interpolation and asset-pack validation.
- Integration tests cover create → add object → save → reopen, backup snapshots and restore.
- Regression tests cover invalid imported transforms and stable IDs.
- Performance fixtures create scenes with 10, 50, 100 and 200 objects. These are test loads, not certified device limits.

## Manual device checks before release

1. Install on Android Chrome and a representative Android WebView.
2. Load once online; verify service-worker installation and cached reload.
3. Enable airplane mode; create/edit/save/reopen/export.
4. Force-stop and reopen; verify project and backup records.
5. Test 2 GB and 4 GB RAM devices separately; record browser version and device model.
6. Exercise touch dragging, zoom buttons, timeline scrubbing and repeated scene switching.
7. Fill storage close to quota; verify save errors are visible and previous project revision remains intact.
8. Export PNG/SVG/JSON; re-import JSON and compare project data.

## Release gates

- Unit/integration/regression tests pass.
- No unhandled JavaScript errors in supported browsers.
- No known critical project data-loss defect.
- Offline app-shell test passes after first online install.
- Android performance numbers are measured and published; do not claim a generic FPS/RAM guarantee from desktop tests.
