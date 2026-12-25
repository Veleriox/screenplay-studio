export function downloadText(filename, content, type = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function safeFilename(title, extension) {
  const name = (title || "Untitled screenplay")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .trim()
    .replace(/\s+/g, " ");
  return `${name || "Untitled screenplay"}.${extension}`;
}

export function printScreenplay() {
  document.querySelector("#app")?.classList.remove("fullscreen-mode");
  window.print();
}
