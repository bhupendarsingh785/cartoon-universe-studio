# Test Plan

## Unit (tests/unit)
- event-bus: on/emit/off, crash isolation, clear
- validation: required, type, range, minLen
- history: undo/redo, limit
- ids: unique + format
- asset-engine: lazy load, cache, missing asset/pack error
- interpolation: keyframe sampling, edge cases

## Integration (tests/integration)
- full flow: project → character → scene → keyframe → save → load
- transactional save: backup banta hai, restore kaam karta hai
- character validation: galat skin/template reject
- undo: project mutate wapas
- scene: object add/update/remove

## Chalane ka tareeka
```bash
npm test          # unit + integration
npm run check     # missing files, syntax, broken imports
```

## Regression
Har bug fix ke baad ek test add karo — `tests/regression/`.
