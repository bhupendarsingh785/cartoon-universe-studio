# Cartoon Universe Studio V0.2 upgrade notes

This V0.2 package is an additive upgrade of the previously generated `cartoon-universe-studio-v0.1-foundation.zip`. The original ZIP remains unchanged.

## Added
- Audio Studio panel in the editor UI.
- Local audio decode/playback, waveform, transcript and timestamp entry.
- Scene-character speaker assignment and multiple dialogue lines.
- Editable approximate viseme cues and mouth-shape preview synchronized to audio playback and scene timeline.
- 60 named procedural building variants, 20 vehicle names, 40 animal names and 30 environment names, exposed in the asset library UI.
- Deep-learning research plan, model candidate evaluation, resource profiles and measurable benchmark gates.
- Audio project metadata schema and unit tests.

## Verification
- `npm run build`: passed; JavaScript syntax/import paths and JSON files validated.
- `npm test`: 32 passed, 0 failed, 0 skipped.
- HTML static check: 72 unique IDs; no duplicate IDs; no missing static `$('id')` references.
- ZIP integrity is checked after packaging.
- Android real-device test, browser interactive E2E, model inference benchmarks, and video-with-audio export have not been run/implemented in this package.

## Important boundary
The GitHub repository's current `main` is a separate, much larger source tree. A feature branch creation attempt was rejected by the GitHub integration with HTTP 403 (`Resource not accessible by integration`), so no GitHub branch, commit, pull request or main-branch change was made. This deliverable is a local upgrade ZIP of the prior V0.1 foundation package, not a claim that the entire current GitHub repository has been merged or updated.

## Known V0.2 limitations
- The current viseme generator is a deterministic grapheme heuristic; it is not neural phoneme alignment.
- ASR, diarization, emotion/gesture inference and local model downloads are research/integration work, not active features.
- Audio bytes remain in the current browser session and must be re-imported after reload; project JSON stores dialogue/speaker/cue metadata only.
- Catalogues are metadata/procedural base drawings; they are not 60 individually hand-crafted production building models or a fully realistic 3D city.
- Video export with original audio muxing remains pending; PNG/SVG/JSON export is retained.
