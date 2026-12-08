export function createBackupService({ store, db }) {
  const MAX = 10;

  async function snapshot(project) {
    if (!project || !project.id) throw new Error("project chahiye");
    const id = `${project.id}_${Date.now()}`;
    await db.put("backups", { id, projectId: project.id, data: project, at: Date.now() });
    const all = (await db.all("backups")).filter((b) => b.projectId === project.id).sort((a, b) => b.at - a.at);
    for (const old of all.slice(MAX)) await db.delete("backups", old.id);
    return { id, kept: Math.min(all.length, MAX) };
  }

  async function list(projectId) { return store.listBackups(projectId); }
  async function restore(id) { return store.restoreBackup(id); }

  return { snapshot, list, restore, MAX };
}
