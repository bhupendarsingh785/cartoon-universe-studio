// Undo/redo — har badlav ek command, aur snapshot (memory cap ke saath)
export function createHistoryEngine({ limit = 100 } = {}) {
  const undoStack = [];
  const redoStack = [];
  let locked = false;

  function push({ label, undo, redo, snapshot = null }) {
    if (locked) return false;
    if (typeof undo !== "function") throw new TypeError("undo function chahiye");
    undoStack.push({ label: label || "edit", undo, redo: redo || null, snapshot });
    if (undoStack.length > limit) undoStack.shift();
    redoStack.length = 0;
    return true;
  }

  function undo() {
    const cmd = undoStack.pop();
    if (!cmd) return null;
    locked = true;
    try { cmd.undo(); if (cmd.redo) redoStack.push(cmd); } finally { locked = false; }
    return { label: cmd.label, snapshot: cmd.snapshot };
  }

  function redo() {
    const cmd = redoStack.pop();
    if (!cmd) return null;
    locked = true;
    try { cmd.redo(); undoStack.push(cmd); } finally { locked = false; }
    return { label: cmd.label, snapshot: cmd.snapshot };
  }

  function canUndo() { return undoStack.length > 0; }
  function canRedo() { return redoStack.length > 0; }
  function size() { return { undo: undoStack.length, redo: redoStack.length }; }
  function clear() { undoStack.length = 0; redoStack.length = 0; }

  return { push, undo, redo, canUndo, canRedo, size, clear };
}
