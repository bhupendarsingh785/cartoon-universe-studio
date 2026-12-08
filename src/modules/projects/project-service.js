// Backup + migration — purane project naye schema par
export function createProjectService({ store, bus }) {
  const CURRENT = 1;
  const migrations = {
    // 0 -> 1: purane project me scenes nahi the
    0: (p) => ({ ...p, scenes: p.scenes || [], characters: p.characters || [], schemaVersion: 1 }),
  };

  function migrate(p) {
    let cur = p.schemaVersion ?? 0;
    let out = { ...p };
    while (cur < CURRENT) {
      const fn = migrations[cur];
      if (!fn) throw new Error(`migration nahi mila: v${cur} -> v${cur + 1}`);
      out = fn(out);
      cur = out.schemaVersion;
      bus.emit("project:migrated", { from: cur - 1, to: cur });
    }
    return out;
  }

  async function list() { return store.listProjects(); }
  async function backups(projectId) { return store.listBackups(projectId); }
  async function restore(backupId) {
    const p = await store.restoreBackup(backupId);
    if (p) bus.emit("project:restored", { backupId });
    return p;
  }

  return { migrate, list, backups, restore, CURRENT };
}
