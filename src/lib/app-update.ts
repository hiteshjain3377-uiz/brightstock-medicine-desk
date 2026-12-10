import { Workbox } from "workbox-window";
import { toast } from "sonner";
import { offlineDb } from "./offline/db";
import { getUnsyncedOrders } from "./offline-db";
import { isStandaloneApp } from "./counter-pwa";
import { canRefreshApp, createOnlineUpdateCheck, isAppPreviewHost, isStaffAppPath } from "./app-update-policy";

const blockers = new Set<symbol>();
export function blockAppRefresh(): () => void {
  const key = Symbol();
  blockers.add(key);
  return () => { blockers.delete(key); window.dispatchEvent(new Event("salezy-update-safe")); };
}

/** The only app-shell registrar. Does not alter installation metadata or browser storage. */
export async function setupAppUpdates() {
  const disabled = !import.meta.env.PROD || __APP_TARGET__ === "desktop" ||
    window.self !== window.top || isAppPreviewHost(location.hostname) ||
    new URLSearchParams(location.search).get("sw") === "off" || !isStaffAppPath(location.pathname);
  if (!("serviceWorker" in navigator)) return;
  if (disabled) {
    const registrations = await navigator.serviceWorker.getRegistrations().catch(() => []);
    await Promise.all(registrations.filter(r => [r.active, r.waiting, r.installing].some(w =>
      w && new URL(w.scriptURL).origin === location.origin && new URL(w.scriptURL).pathname === "/sw.js"
    )).map(r => r.unregister()));
    return;
  }

  let editing = false;
  let pending = false;
  let refreshing = false;
  let notified = false;
  // Conservative protection for existing forms and button-triggered async writes.
  // Once used, this document is never automatically discarded; the next clean opening updates.
  const markEditing = () => { editing = true; };
  document.addEventListener("input", markEditing, true);
  document.addEventListener("change", markEditing, true);
  document.addEventListener("click", event => {
    if (event.target instanceof Element && event.target.closest('button, a, [role="button"], [role="option"], [role="switch"], [role="checkbox"], [contenteditable="true"]')) markEditing();
  }, true);

  const refreshIfSafe = async () => {
    if (!pending || refreshing) return;
    try {
      // All stores, including legacy durable bills; queue uncertainty fails closed.
      const [queued, legacy] = await Promise.all([offlineDb.sync_queue.count(), getUnsyncedOrders()]);
      if (!pending || refreshing || !isStaffAppPath(location.pathname)) return;
      const safe = canRefreshApp({
        online: navigator.onLine, visible: document.visibilityState === "visible",
        installed: isStandaloneApp(), editing, blocked: blockers.size > 0,
        queued: queued + legacy.length,
        dialogOpen: !!document.querySelector('[role="dialog"], [role="alertdialog"], [aria-busy="true"]'),
      });
      if (safe) { refreshing = true; location.reload(); }
      else if (!notified && isStandaloneApp() && document.visibilityState === "visible") {
        notified = true;
        toast.info("MEDIco Local update ready", { description: "Finish your work, then close and reopen MEDIco Local to update." });
      }
    } catch { /* Never risk pending work when local storage cannot be checked. */ }
  };

  const worker = new Workbox("/sw.js", { scope: "/", updateViaCache: "none" });
  worker.addEventListener("activated", event => {
    if (event.isUpdate) { pending = true; void refreshIfSafe(); }
  });
  // Includes updates discovered by another same-origin tab.
  worker.addEventListener("controlling", event => {
    if (event.isUpdate) { pending = true; void refreshIfSafe(); }
  });
  const check = createOnlineUpdateCheck(() => worker.update(), () =>
    navigator.onLine && document.visibilityState === "visible" && isStaffAppPath(location.pathname));
  const foreground = () => { void check(); void refreshIfSafe(); };
  document.addEventListener("visibilitychange", foreground);
  window.addEventListener("pageshow", foreground);
  window.addEventListener("online", foreground);
  window.addEventListener("salezy-update-safe", () => { void refreshIfSafe(); });
  window.addEventListener("salezy-offline-synced", () => { void refreshIfSafe(); });
  try { await worker.register(); await check(); } catch { /* Registration is best-effort. */ }
}