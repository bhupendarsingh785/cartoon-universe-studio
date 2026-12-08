export function exportPNG(canvas, filename = "frame.png") {
  if (!canvas || typeof canvas.toDataURL !== "function") throw new Error("canvas chahiye");
  const url = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  return { ok: true, filename };
}

export function canvasToBlob(canvas) {
  return new Promise((res, rej) => {
    if (canvas.toBlob) canvas.toBlob((b) => (b ? res(b) : rej(new Error("blob fail"))), "image/png");
    else rej(new Error("toBlob nahi hai"));
  });
}
