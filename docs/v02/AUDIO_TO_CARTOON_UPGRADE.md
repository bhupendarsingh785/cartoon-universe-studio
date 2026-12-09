# Audio-to-Cartoon Upgrade — V1 foundation

## Integrated in this build
- Local audio file import and browser decoding (codec support depends on the Android browser).
- Peak waveform display and local playback.
- Hindi / Indian English / mixed-language transcript entry.
- Multiple scene-character speaker mapping.
- Editable dialogue time ranges and generated mouth-shape cues (closed, teeth, round, open, wide, small, rest).
- Mouth-shape preview and the scene animation timeline follow the imported audio playback clock; the active scene duration is set to the imported track duration.
- Dialogue, speaker mapping and cue metadata are stored with the local project and included in JSON export.
- A procedural catalogue contains 60 named building variants, 20 vehicle types, 40 animal types and 30 environment types. These are catalogue records, not 150 finished illustrated assets.

## Accuracy and limits
The current cue generator is a deterministic grapheme-to-viseme heuristic. It does **not** perform speech recognition, true phoneme recognition, forced alignment, speaker diarization, emotion recognition or neural deep learning. It requires a manually entered transcript, speaker assignment and start/end times. The cues are editable and are a first integration layer for later model adapters. The imported audio binary remains in the browser session; the user must re-import it after a reload. JSON export contains the timing and mapping metadata, not the audio bytes.

## Research-backed architecture direction
- Use Web Audio API for decode/playback and AudioWorklet or Worker/WASM for heavier analysis off the UI thread. AudioWorklet runs processing on a separate audio thread; it requires a secure context in supported browsers. See [MDN AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet) and [MDN guide](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Using_AudioWorklet).
- Evaluate OpenBone as an optional rig/timeline interoperability reference, not as a blind dependency. Its public documentation describes sound timeline, mixer, voice-recording lip-sync and video export; audit package size, runtime integration and device performance before adoption. See [OpenBone](https://openbone.io/) and [audio/lip-sync guide](https://openbone.io/guides/audio-lip-sync/).
- WhisperX can provide word-level alignment and diarization experiments, but its own documentation notes limitations with overlapping speech and diarization accuracy; model and Hindi-language coverage must be benchmarked on target Android CPUs. See [WhisperX](https://github.com/m-bain/whisperx).

## Next implementation gates
1. Persist audio bytes in a dedicated IndexedDB audio store with quota checks and backup/restore policy.
2. Add Hindi ASR, language-specific forced alignment and speaker diarization behind optional local model adapters.
3. Replace heuristic grapheme timing with phoneme timestamps and confidence scores; retain manual correction.
4. Add character rig/viseme asset slots, jaw/eye/eyebrow/gesture tracks and overlapping-speaker tests.
5. Render deterministic frame sequences and mux audio into MP4/WebM where browser codecs support it; always provide PNG/frame-sequence fallback.
6. Benchmark 2 GB and 4 GB Android devices separately; no GPU or cloud dependency.

## Acceptance checks
- Audio import must reject files above 100 MB and unsupported formats with clear errors.
- Dialogue timestamps must be finite, positive, ordered and within the loaded audio duration.
- Speaker IDs must map to scene character instance IDs.
- Same transcript/time input must generate deterministic editable cue records.
- Audio playback must animate only the assigned character mouth; other characters remain at rest.
- Audio bytes must never be uploaded; the current build keeps them in the current browser session.
