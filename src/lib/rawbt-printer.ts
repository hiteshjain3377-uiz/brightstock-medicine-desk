/**
 * Optional "Print with RawBT" mode for Android POS terminals with a built-in
 * printer (Sunmi, iMin, Telpo, etc.). Receipts are rendered with the same
 * layout as Bluetooth printing and handed to the free RawBT app, which talks
 * to the built-in printer. Per-device setting; off by default.
 */
import { canvasToEscPos, detectHtmlWidth, renderHtml, type BtPrinterConfig } from "@/lib/bluetooth-printer";

const KEY = "salezy:rawbt_printer";

export interface RawBtConfig {
  enabled: boolean;
  width: 58 | 80;
  cut: boolean;
  drawer: boolean;
}

export function isAndroidDevice(): boolean {
  return typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);
}

export function getRawBtConfig(): RawBtConfig | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as RawBtConfig) : null;
  } catch {
    return null;
  }
}

export function saveRawBtConfig(cfg: RawBtConfig | null) {
  try {
    if (cfg) localStorage.setItem(KEY, JSON.stringify(cfg));
    else localStorage.removeItem(KEY);
  } catch { /* no-op */ }
  window.dispatchEvent(new Event("salezy:rawbt-change"));
}

export function isRawBtActive(): boolean {
  return isAndroidDevice() && !!getRawBtConfig()?.enabled;
}

function toBase64(bytes: Uint8Array): string {
  let s = "";
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode(...bytes.subarray(i, i + CH));
  return btoa(s);
}

/** Returns true when handed to RawBT; false means caller should use the print window. */
export async function tryPrintHtmlViaRawBt(fullHtml: string): Promise<boolean> {
  const saved = getRawBtConfig();
  if (!saved || !isRawBtActive()) return false;
  const cfg: BtPrinterConfig = {
    id: "rawbt",
    name: "RawBT",
    // Always use the physical printer width chosen for this device. Using the
    // bill format width (e.g. 80mm) on a 58mm head makes rows wrap, printing
    // the receipt twice side by side and squashed.
    width: saved.width,
    cut: saved.cut,
    drawer: saved.drawer,
  };
  try {
    const canvas = await renderHtml(fullHtml, cfg);
    const b64 = toBase64(canvasToEscPos(canvas, cfg));
    const url = `intent:base64,${b64}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
    // An anchor click is handled by the installed app's WebView as an external-app launch;
    // plain location changes are sometimes swallowed there.
    const a = document.createElement("a");
    a.href = url;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 1000);
    return true;
  } catch (err) {
    console.warn("RawBT print failed, using print window", err);
    return false;
  }
}
