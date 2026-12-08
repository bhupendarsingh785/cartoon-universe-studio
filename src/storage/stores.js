// Project store — atomic save: pehle backup, phir write
export function createProjectStore({ db }) {
  async function saveProject(p) {
    if (!p || !p.id) throw new Error("project.id chahiye");
    const prev = await db.get("projects", p.id);
    if (prev) await db.put("backups", { id: `${p.id}_${Date.now()}`, projectId: p.id, data: prev, at: Date.now() });
    await db.put("projects", p);          // ek hi put = atomic
    return true;
  }

  async function loadProject(id) { return db.get("projects", id); }
  async function deleteProject(id) { return db.delete("projects", id); }
  async function listProjects() {
    const rows = await db.all("projects");
    return rows.map((r) => ({ id: r.id, name: r.name, updatedAt: r.updatedAt }));
  }
  async function listBackups(projectId) {
    const rows = await db.all("backups");
    return rows.filter((b) => b.projectId === projectId).sort((a, b) => b.at - a.at);
  }
  async function restoreBackup(backupId) {
    const b = await db.get("backups", backupId);
    if (!b) return null;
    await db.put("projects", b.data);
    return b.data;
  }

  return { saveProject, loadProject, deleteProject, listProjects, listBackups, restoreBackup };
}
