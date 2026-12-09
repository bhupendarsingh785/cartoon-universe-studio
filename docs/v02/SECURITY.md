# Security and data integrity

- Project JSON is untrusted input. Parse it, validate the entire project, enforce size/dimension/object-count limits, and only then make it active.
- Do not execute imported HTML, JavaScript, event handlers or arbitrary SVG markup.
- Asset pack file paths must be relative and traversal-free; hashes should be checked before installation.
- Do not put user project data, personal information or secrets into logs or GitHub Actions artifacts.
- No API keys or backend credentials are required by this offline-first V0.1 app.
- Exported JSON backups may contain the user's entire project; the user chooses where to store/share them.
- IndexedDB can be cleared by the user or evicted by the browser/OS. Encourage periodic JSON export and clearly display storage failures.
