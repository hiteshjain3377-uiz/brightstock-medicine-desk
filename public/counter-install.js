// Keep this document independent of the Admin shell and browser storage.
export function counterTarget(search, origin) {
  const target = new URLSearchParams(search).get("counter");
  if (!target || !/^\/cash-counter\/[^/?#]+\/[^/?#]+$/.test(target)) return null;
  try {
    const url = new URL(target, origin);
    if (url.origin !== origin || url.pathname !== target) return null;
    for (const segment of target.split("/").slice(2)) {
      const decoded = decodeURIComponent(segment);
      if (!decoded.trim() || decoded === "." || decoded === ".." || /[\u0000-\u001f\u007f]/.test(decoded)) return null;
    }
    return target;
  } catch { return null; }
}

export function initializeCounterInstall() {
  const target = counterTarget(window.location.search, window.location.origin);
  const status = document.getElementById("status");
  const open = document.getElementById("open-counter");
  if (!target) {
    if (status) status.textContent = "No counter linked. Open your counter shared link and tap Get Counter App again.";
    return;
  }
  if (open) { open.setAttribute("href", target); open.hidden = false; }
  const standalone = navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
  if (standalone) window.location.replace(target);
}