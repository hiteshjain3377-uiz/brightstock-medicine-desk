import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import "./index.css";
import { setupAutoSync } from "./lib/offline-sync";

// Unregister service workers in preview/iframe contexts
const isInIframe = (() => {
  try { return window.self !== window.top; } catch { return true; }
})();
const isPreviewHost =
  window.location.hostname.includes("id-preview--") ||
  window.location.hostname.includes("lovableproject.com");

const shouldDisablePwa = isPreviewHost || isInIframe;

const resetPreviewPwaState = async () => {
  const registrations = await navigator.serviceWorker?.getRegistrations();
  await Promise.all((registrations ?? []).map((registration) => registration.unregister()));

  if ("caches" in window) {
    const cacheKeys = await window.caches.keys();
    await Promise.all(cacheKeys.map((cacheKey) => window.caches.delete(cacheKey)));
  }

  const previewResetKey = "__menufy_preview_pwa_reset__";
  if (!window.sessionStorage.getItem(previewResetKey)) {
    window.sessionStorage.setItem(previewResetKey, "done");
    window.location.reload();
  }
};

if (shouldDisablePwa) {
  void resetPreviewPwaState();
} else {
  registerSW({
    immediate: true,
    onNeedRefresh() {
      // A new build is available — activate it and reload so users always
      // see the latest BillView code (fixes stale "Invoice not found").
      window.location.reload();
    },
  });
}

// Initialize offline sync
setupAutoSync();

createRoot(document.getElementById("root")!).render(<App />);

