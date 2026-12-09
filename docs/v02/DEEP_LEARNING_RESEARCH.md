# Deep-learning research plan for Cartoon Universe Studio

## Research conclusion
Do not ship one giant neural model inside the PWA. Keep the editor, project storage, waveform and deterministic animation engine CPU-only and offline. Load optional speech models as separately versioned packs only after the device profile and free storage have been checked. The 2 GB profile must work without any neural model; the 4 GB profile can offer a small optional model after real-device benchmarks.

## Candidate speech engines

| Candidate | Evidence from upstream | Fit / risk | Recommendation |
|---|---|---|---|
| sherpa-onnx | Upstream documents offline local ASR, VAD, speaker diarization, forced alignment, Android and ONNX Runtime support. Apache-2.0. | Broad feature coverage and ONNX CPU path; exact Hindi model availability, model size, memory and latency must be measured per model. | First integration candidate for Android model adapters; do not assume every feature/model supports Hindi. |
| whisper.cpp | C/C++ CPU inference, Android support and integer quantization. Upstream model list gives multilingual tiny at 75 MiB and base at 142 MiB; a community Android build reports approximate runtime memory around 273 MB and 388 MB respectively. | Good portability; Hindi supported through multilingual models, but model quality/latency varies. Speaker diarization is not a complete multi-speaker solution. | Benchmark tiny first; base only in advanced profile. Use the official upstream project, not an unverified fork. |
| AI4Bharat IndicConformer | IndicConformer is designed for 22 Indian languages and is MIT licensed. The published multilingual checkpoint is 600M parameters; Hindi-specific checkpoints are also listed. | Strong Hindi/Indian-language research candidate, but NeMo/PyTorch dependency and model/runtime memory can be too heavy for 2 GB Android. | Advanced optional backend or desktop preprocessing; not a default mobile dependency until profiled. |
| WhisperX | Provides ASR plus word-level forced alignment and speaker diarization integration. | Python/PyTorch/large alignment models make it unsuitable as the default in-browser mobile engine; upstream warns overlapping speech and diarization are imperfect. | Desktop/offline research adapter and benchmark reference, not the phone-first runtime. |

## Pipeline design

1. **Import and decode** — accept supported audio formats, inspect duration/channels/sample rate, preserve the original audio, create a resampled analysis copy (16 kHz mono where required), and show waveform.
2. **Voice activity detection** — segment speech and silence; never discard original timing. Keep non-speech sounds for ambience/SFX tracks.
3. **ASR** — selectable language (`hi`, `en`, mixed/Hinglish); output transcript tokens with confidence and model/version metadata. The user can correct every word.
4. **Speaker diarization** — assign speaker turns and overlap regions. Treat the result as a suggestion; allow manual speaker-to-character mapping and correction.
5. **Forced alignment** — align corrected transcript words to the audio, then use a language-specific phoneme/G2P stage to produce phoneme timestamps. Do not pretend grapheme duration is phoneme alignment.
6. **Viseme mapping** — map phoneme groups to mouth shapes (closed, teeth/labiodental, small, open, wide, round, rest), smooth transitions for co-articulation, and allow frame-level overrides.
7. **Performance generation** — use prosody (energy, pitch, rate, pauses) for conservative head/face/body suggestions. Semantic gestures require transcript/story context and user review; voice alone cannot reliably infer walking direction, scene blocking or intent.
8. **Render and mux** — deterministic frame timestamps, original audio track, optional ambience/music/SFX buses, and video export only where the browser encoder supports it. Keep PNG/frame-sequence fallback.

## Android resource profiles

- **Lite (2 GB target):** no neural model required; manual transcript, waveform, hand-authored word/viseme timing, one or two active character rigs, low-resolution preview, frame-sequence export.
- **Balanced (4 GB target):** optional quantized multilingual tiny ASR model after install-time disk and runtime RAM checks; process short chunks; user-approved model downloads; background analysis worker/native adapter.
- **Advanced / desktop:** benchmark sherpa-onnx and IndicConformer/WhisperX; optional diarization and forced alignment; never make cloud mandatory.

Model disk size is not peak RAM. Every candidate must be measured on real target phones for peak resident memory, CPU time, real-time factor, battery/thermal behavior, Hindi WER/CER, word-alignment error and speaker diarization error. No model should be enabled by default from a paper/model-card claim alone.

## Training versus inference

The current V0.2 code is not training a neural network. It only generates deterministic approximate mouth cues from a manually supplied transcript. Production deep learning first means integrating pretrained inference adapters. Fine-tuning a Hindi phoneme/viseme or emotion model is a separate research project requiring licensed, consented, speaker-diverse recordings, phonetic transcripts, speaker labels, train/validation/test separation and evaluation. User-uploaded private audio must not be silently collected for training.

## Required benchmark protocol

- Dataset: consented Hindi, English and Hinglish speech; male/female/child/adult voice diversity; rural/urban accents; clean/noisy/overlap conditions; never train/test on the same speaker session.
- ASR: WER and CER by language/accent/noise group.
- Alignment: median and 95th-percentile word/phoneme boundary absolute error against human-labelled timestamps.
- Diarization: DER and overlap-speaker assignment accuracy.
- Lip sync: measured audio/video drift and human-rated viseme match; compare against manual ground truth.
- Runtime: cold-start time, peak RAM, model disk size, RTF, CPU load, thermal throttling and battery drain on 2 GB and 4 GB Android devices.
- Regression: retain fixed reference clips, transcripts, speaker labels, timestamps and expected cue sequences per engine/version.

## References

- [AI4Bharat IndicConformer](https://ai4bharat.iitm.ac.in/areas/model/ASR/IndicConformer/) — 22-language ASR overview and MIT license.
- [IndicConformerASR repository](https://github.com/AI4Bharat/IndicConformerASR) — checkpoint families and NeMo setup.
- [whisper.cpp](https://github.com/ggml-org/whisper.cpp) and [model size table](https://github.com/ggml-org/whisper.cpp/blob/master/models/README.md) — CPU inference, Android and quantized model sizes.
- [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) and [documentation](https://k2-fsa.github.io/sherpa/onnx/) — offline ASR, diarization, forced alignment, Android and ONNX.
- [WhisperX](https://github.com/m-bain/whisperX) — word alignment and diarization pipeline; documented limitations must be included in evaluation.
- [OpenBone](https://openbone.io/) and [audio/lip-sync guide](https://openbone.io/guides/audio-lip-sync/) — skeletal animation, audio timeline, voice-recording lip-sync and export reference. Audit compatibility and performance before adopting it as a dependency.
- [MDN AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet) — audio processing on a separate audio thread; secure-context requirement applies.

## Status
Research candidates identified; no neural model is bundled or claimed as integrated in V0.2. Integration is blocked on device-specific benchmarks, exact model/license review and a stable local inference adapter.
