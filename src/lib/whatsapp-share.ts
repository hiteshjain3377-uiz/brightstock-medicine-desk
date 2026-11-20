/** HTTPS sharing works without an installed WhatsApp protocol handler. */
export function whatsappShareUrl(phone: string, message: string, userAgent = navigator.userAgent): string {
  const digits = phone.replace(/[^0-9]/g, "");
  // Local Indian numbers are ten digits; do not double-prefix numbers starting in 91.
  const recipient = digits.length === 10 ? `91${digits}` : digits;
  const mobile = /Android|iPhone|iPad|iPod/i.test(userAgent);
  const url = new URL(mobile ? "https://api.whatsapp.com/send" : "https://web.whatsapp.com/send");
  url.searchParams.set("phone", recipient);
  url.searchParams.set("text", message);
  return url.toString();
}

let whatsappTab: Window | null = null;
const whatsappTabName = "glamzy_whatsapp_share";

const modeKey = "glamzy_whatsapp_mode"; // "app" | "web"
let appAttemptPending = false;

function readMode(): string | null {
  try { return localStorage.getItem(modeKey); } catch { return null; }
}
function saveMode(mode: "app" | "web") {
  try { localStorage.setItem(modeKey, mode); } catch { /* storage unavailable */ }
}

/** Native WhatsApp (desktop or phone app) deep link for the same chat and text. */
export function whatsappAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/[^0-9]/g, "");
  const recipient = digits.length === 10 ? `91${digits}` : digits;
  return `whatsapp://send?phone=${recipient}&text=${encodeURIComponent(message)}`;
}

/**
 * Prefer the installed WhatsApp app: it always reuses the one running app window.
 * When no app answers the link, fall back to one reused WhatsApp Web tab.
 */
export function openWhatsAppShare(phone: string, message: string): void {
  const mode = readMode();
  if (mode === "web") return openWhatsAppWeb(phone, message);
  if (appAttemptPending) return;
  const appUrl = whatsappAppUrl(phone, message);
  if (mode === "app") {
    window.location.href = appUrl;
    return;
  }
  // First use on this device: detect whether an app handled the link.
  appAttemptPending = true;
  let handled = false;
  const markHandled = () => { handled = true; };
  window.addEventListener("blur", markHandled, { once: true });
  document.addEventListener("visibilitychange", markHandled, { once: true });
  try { window.location.href = appUrl; } catch { /* unsupported scheme */ }
  window.setTimeout(() => {
    appAttemptPending = false;
    window.removeEventListener("blur", markHandled);
    document.removeEventListener("visibilitychange", markHandled);
    if (handled) { saveMode("app"); return; }
    saveMode("web");
    openWhatsAppWeb(phone, message);
  }, 1500);
}

/** Lets staff retry app detection (e.g. after installing WhatsApp Desktop). */
export function resetWhatsAppMode(): void {
  try { localStorage.removeItem(modeKey); } catch { /* ignore */ }
}

function openWhatsAppWeb(phone: string, message: string): void {
  const url = whatsappShareUrl(phone, message);
  if (whatsappTab && !whatsappTab.closed) {
    try {
      // Cross-origin content is never read; retain the handle to navigate/focus it.
      whatsappTab.location.href = url;
      whatsappTab.focus();
      return;
    } catch {
      // If WhatsApp isolates its tab, do not accumulate another sharing tab.
      whatsappTab.focus();
      window.location.assign(url);
      return;
    }
  }
  const opened = window.open(url, whatsappTabName);
  if (opened) {
    whatsappTab = opened;
    // Keep the browser's opener relationship for this fixed WhatsApp destination:
    // severing it prevents named-tab reuse and later cross-origin navigation.
    opened.focus();
  } else {
    // Saving a bill/membership can consume the browser's popup permission.
    // An ordinary navigation still works when the new tab was blocked.
    window.location.assign(url);
  }
}
