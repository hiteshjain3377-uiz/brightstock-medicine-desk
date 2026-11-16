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
const whatsappTabName = "medico_whatsapp_share";

export function openWhatsAppShare(phone: string, message: string): void {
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