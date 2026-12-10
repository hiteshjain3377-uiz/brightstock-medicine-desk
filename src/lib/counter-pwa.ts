import icon192 from "@/assets/medico/install-192.png.asset.json";
import icon512 from "@/assets/medico/install-512.png.asset.json";
import appleIcon from "@/assets/medico/install-180.png.asset.json";
import { counterTarget } from "../../public/counter-install.js";

const TARGET_KEY = "medico_counter_app_target";
const MANIFEST_ID = "salezy-counter-manifest";
export const COUNTER_ICON_URL = icon192.url;
const COUNTER_THEME = "#01a0a6";

export interface CounterAppIdentity {
  storeId: string;
  counterName: string;
  storeName?: string | null;
}

export function counterStartUrl({ storeId, counterName }: CounterAppIdentity): string {
  return `/cash-counter/${encodeURIComponent(storeId)}/${encodeURIComponent(counterName)}`;
}

/** Safari installs a separate document whose query carries the exact counter. */
export function counterIosInstallUrl(path: string): string | null {
  const search = new URLSearchParams({ counter: path }).toString();
  return counterTarget(search, window.location.origin) ? `/counter-install.html?${search}` : null;
}

export function counterManifest(identity: CounterAppIdentity) {
  const path = counterStartUrl(identity);
  return {
    id: path,
    name: `MEDIco Local Counter · ${identity.storeName?.trim() || identity.counterName} · ${identity.counterName}`,
    short_name: "MEDIco Local Counter",
    start_url: path,
    scope: path,
    display: "standalone",
    orientation: "any",
    theme_color: COUNTER_THEME,
    background_color: COUNTER_THEME,
    icons: [
      { src: new URL(icon192.url, window.location.origin).href, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: new URL(icon512.url, window.location.origin).href, sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}

export function rememberCounterTarget(identity: CounterAppIdentity) {
  try { localStorage.setItem(TARGET_KEY, JSON.stringify({ ...identity, path: counterStartUrl(identity) })); } catch { /* Blocked storage does not change the installed direct URL. */ }
}

export function readCounterTarget(): { path: string; storeName: string | null; counterName: string } | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(TARGET_KEY) || "null");
    if (typeof parsed?.path !== "string" || !counterIosInstallUrl(parsed.path)) return null;
    return { path: parsed.path, storeName: parsed.storeName ?? null, counterName: parsed.counterName ?? "Counter" };
  } catch { return null; }
}

export function isIosDevice(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && "ontouchend" in document);
}

export function isStandaloneApp(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** Return a cleanup that restores Admin metadata on client-side navigation. */
export function applyCounterManifest(identity: CounterAppIdentity): () => void {
  rememberCounterTarget(identity);
  const manifests = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="manifest"]'));
  manifests.forEach(link => link.remove());
  const previous: Array<() => void> = [];
  function change(selector: string, tag: "meta" | "link", attribute: string, value: string, extras: Record<string, string>) {
    const existing = document.querySelector<HTMLElement>(selector);
    const element = existing || document.createElement(tag);
    const oldValue = element.getAttribute("data-salezy-original") ?? element.getAttribute(attribute);
    Object.entries(extras).forEach(([key, content]) => element.setAttribute(key, content));
    element.setAttribute(attribute, value);
    if (!existing) document.head.appendChild(element);
    previous.push(() => {
      if (!existing) element.remove();
      else if (oldValue !== null) element.setAttribute(attribute, oldValue);
      else element.removeAttribute(attribute);
    });
  }
  change('link[rel="apple-touch-icon"]', "link", "href", appleIcon.url, { rel: "apple-touch-icon" });
  change('link[rel="icon"]', "link", "href", "/subida-ff3b3e57.webp", { rel: "icon", type: "image/webp" });
  change('meta[name="apple-mobile-web-app-title"]', "meta", "content", "MEDIco Local Counter", { name: "apple-mobile-web-app-title" });
  change('meta[name="theme-color"]', "meta", "content", COUNTER_THEME, { name: "theme-color" });
  const originalTitle = document.querySelector("title")?.getAttribute("data-salezy-original") ?? document.title;
  document.title = `MEDIco Local Counter · ${identity.storeName?.trim() || ""} · ${identity.counterName}`;
  let link: HTMLLinkElement | undefined;
  if (!isIosDevice()) {
    link = document.createElement("link");
    link.id = MANIFEST_ID;
    link.rel = "manifest";
    link.href = `data:application/manifest+json,${encodeURIComponent(JSON.stringify(counterManifest(identity)))}`;
    document.head.appendChild(link);
  }
  return () => {
    link?.remove();
    previous.forEach(restore => restore());
    document.title = originalTitle;
    if (!/^\/cash-counter\//.test(window.location.pathname)) {
      document.querySelectorAll<HTMLLinkElement>('link[data-salezy-admin-manifest]').forEach(node => node.removeAttribute("data-salezy-admin-manifest"));
      manifests.forEach(manifest => { if (manifest.id !== MANIFEST_ID) document.head.appendChild(manifest); });
      const stored = document.documentElement.getAttribute("data-salezy-admin-manifest");
      if (stored && !document.querySelector('link[rel="manifest"]')) {
        const admin = document.createElement("link"); admin.rel = "manifest"; admin.href = stored; document.head.appendChild(admin);
      }
    }
  };
}