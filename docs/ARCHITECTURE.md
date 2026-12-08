# Architecture — Cartoon Universe Studio

## 5 layers
1. **UI** — toolbar, panels, canvas, timeline
2. **Modules** — characters, outfits, animals, objects, buildings, worlds, scenes, animation, stories, assets, projects, export
3. **Core engine** — event-bus, project-engine, scene-engine, renderer, asset-engine, animation-engine, history-engine, validation-engine, lifecycle-manager
4. **Storage** — IndexedDB (projects, assets, backups, settings) + memory fallback
5. **Device** — Android 2–4 GB, browser, touch

## Niyam
- Module doosre module ka internal file import **nahi** karta — sirf event-bus ya public API.
- Character ki definition scene me **copy nahi** hoti — sirf `ref` id ka instance banta hai.
- Har save se pehle **backup** (transactional), fail par purana data safe.
- Asset packs **lazy load** — 96 MB cache limit, LRU evict.
- `lifecycle-manager` editor band hone par listeners, RAF, cache sab release karta hai.

## Data flow
UI → service API → core engine → storage → event-bus → UI redraw
