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

// Public customer routes (bill links, digital menu, loyalty card, reservation)
// must NEVER be served by a stale service worker — older SW builds may have
// cached an outdated index.html that breaks fresh invoice/loyalty links.
const PUBLIC_ROUTES_RE = /^\/(bill|menu|loyalty|loyalty-card|loyality-card|reserve)\//;
const isPublicCustomerRoute = PUBLIC_ROUTES_RE.test(window.location.pathname);

const shouldDisablePwa = isPreviewHost || isInIframe || isPublicCustomerRoute;

const resetPreviewPwaState = async () => {
  const registrations = await navigator.serviceWorker?.getRegistrations();
  const hadRegistrations = (registrations?.length ?? 0) > 0;
  await Promise.all((registrations ?? []).map((registration) => registration.unregister()));

  let hadCaches = false;
  if ("caches" in window) {
    const cacheKeys = await window.caches.keys();
    hadCaches = cacheKeys.length > 0;
    await Promise.all(cacheKeys.map((cacheKey) => window.caches.delete(cacheKey)));
  }

  // Only reload once per context, and only if we actually purged something
  // (avoids reload loops on fresh visits to public routes).
  const previewResetKey = isPublicCustomerRoute
    ? "__menufy_public_pwa_reset__"
    : "__menufy_preview_pwa_reset__";
  if ((hadRegistrations || hadCaches) && !window.sessionStorage.getItem(previewResetKey)) {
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

