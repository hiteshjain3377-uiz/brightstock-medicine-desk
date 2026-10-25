import { createRoot } from "react-dom/client";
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

// Public customer routes (bill links, digital catalog, loyalty card, reservation)
// must NEVER be served by a stale service worker — older SW builds may have
// cached an outdated index.html that breaks fresh invoice/loyalty links.
const PUBLIC_ROUTES_RE = /^\/(bill|catalog|loyalty|loyalty-card|loyality-card|membership-card|wallet|reserve)(\/|$)/;
const isPublicCustomerRoute = PUBLIC_ROUTES_RE.test(window.location.pathname);

const shouldDisablePwa = import.meta.env.DEV || isPreviewHost || isInIframe || isPublicCustomerRoute || new URLSearchParams(window.location.search).get("sw") === "off";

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
    ? "__SALEzy_public_pwa_reset__"
    : "__SALEzy_preview_pwa_reset__";
  if ((hadRegistrations || hadCaches) && !window.sessionStorage.getItem(previewResetKey)) {
    window.sessionStorage.setItem(previewResetKey, "done");
    window.location.reload();
  }
};

// Keep the staff offline shell separate from preview and public customer pages.
if (shouldDisablePwa) {
  void resetPreviewPwaState();
} else if ("serviceWorker" in navigator && /^\/(admin|cash-counter|counter-app|shared)(\/|$)/.test(window.location.pathname)) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  });
}

// Initialize offline sync
setupAutoSync();

const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);

