# Performance strategy

V0.1 is CPU-only. Canvas 2D draws a 1280×720 logical scene. Device pixel ratio is capped to reduce backing-store memory. Asset cache is byte-budgeted and evicts least-recently-used entries. Hidden/background tabs pause timeline playback.

## Benchmark procedure

Use the same project and browser build on each device. Record device model, Android version, browser/WebView version, RAM class, canvas size, object count and whether power-saving mode is active.

Measure cold load, warm load, scene load, average frame time, p95 frame time, dropped frames, JS heap where exposed, total browser memory where measurable, battery drain over a fixed playback interval and export duration.

Test 10/50/100/200 objects. A 2 GB Android phone may have very different memory available to the browser depending on OS and background apps. Browser APIs do not provide a reliable way for a web app to cap total process memory. Therefore scene limits and preview quality must be adjusted from real-device evidence.
