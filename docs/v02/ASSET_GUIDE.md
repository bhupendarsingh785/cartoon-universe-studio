# Asset pack guide

Each pack has a `manifest.json` containing:

- globally unique pack ID and semantic version;
- category, minimum app version and explicit dependencies;
- asset IDs, types, relative file paths, SHA-256 hashes and licence declarations.

Asset paths must be relative and must not contain `..`. Duplicate pack IDs and duplicate asset IDs are rejected. Dependency cycles and missing dependencies are rejected. Packs should be lazy-loaded and bounded by a configurable memory budget.

Sample packs in V0.1 contain original minimal vector art. Their manifests declare CC0-1.0. Any third-party asset added later must include a source URL, author, licence name, attribution text where required, and a verification date. Never infer a licence from an image search result.
