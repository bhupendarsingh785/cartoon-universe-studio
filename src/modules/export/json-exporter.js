export function exportProjectJSON(project) {
  if (!project || !project.id) throw new Error("project chahiye");
  const text = JSON.stringify(project, null, 2);
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `${project.name.replace(/\s+/g, "_")}.cus.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { ok: true, bytes: text.length };
}

export function importProjectJSON(text) {
  const p = JSON.parse(text);
  if (!p || !p.name || !Array.isArray(p.scenes)) throw new Error("project file galat");
  return p;
}
