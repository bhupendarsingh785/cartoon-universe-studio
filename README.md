# Cartoon Universe Studio

Offline **2D cartoon animation studio** — PWA, free, Android 2–4 GB ke liye. Koi cloud nahi, koi GPU nahi, koi paisa nahi.

## Chalao
```bash
npm run serve      # http://localhost:8080
```
Ya seedha `index.html` khol lo (service worker ke liye server behtar).

## Test
```bash
npm test
npm run check
```

## Kya kar sakta hai (abhi)
- Project banao, save karo (IndexedDB, backup ke saath)
- Kirdaar banao — body template, skin, baal, aankh, bhav (6 expressions)
- Scene me kirdaar rakho, keyframe se chalayo
- Timeline scrub + play
- PNG export

## Structure
`src/core` (engine) · `src/modules` (features) · `src/storage` · `src/ui` · `schemas` · `tests` · `docs`

Poora naksha: `docs/ARCHITECTURE.md`
