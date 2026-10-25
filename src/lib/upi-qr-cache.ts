/** Device-local static payment QR; bill QRs keep their exact amounts. */
import QRCode from "qrcode";
import { buildUpiString, upiQrDataUrl } from "./qr";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { getStorageModeSync } from "./storage-mode";
import { isDemoMode } from "./demo-supabase";
import { isOnlineNow } from "./offline/connectivity";

interface StoredQr {
  upiId: string;
  payeeName: string;
  png: string;
  uploadedUrl?: string;
  savedAt: string;
}
const key = (storeId: string) => `salezy:upi-qr:${storeId}`;
const inFlight = new Map<string, Promise<string | null>>();

function readStored(storeId: string): StoredQr | null {
  try {
    const raw = localStorage.getItem(key(storeId));
    const row = raw ? JSON.parse(raw) : null;
    return row && typeof row.upiId === "string" && typeof row.payeeName === "string" &&
      typeof row.png === "string" && row.png.startsWith("data:image/png;base64,") ? row : null;
  } catch { return null; }
}
function writeStored(storeId: string, row: StoredQr) {
  try { localStorage.setItem(key(storeId), JSON.stringify(row)); } catch { /* Local SVG still renders if storage is full. */ }
}
export function clearStaticUpiQr(storeId: string) {
  if (!storeId) return;
  try { localStorage.removeItem(key(storeId)); } catch { /* Storage unavailable. */ }
}
export async function generateStaticUpiPng(upiId: string, payeeName: string): Promise<string> {
  return QRCode.toDataURL(buildUpiString({ upiId: upiId.trim(), payeeName }), {
    width: 512, margin: 2, errorCorrectionLevel: "M",
  });
}

/** Never upload during rendering; only a successful Settings save requests a backup. */
export async function saveStaticUpiQr(storeId: string, upiId: string, payeeName: string): Promise<string | null> {
  const trimmed = upiId.trim();
  if (!storeId || !trimmed) { clearStaticUpiQr(storeId); return null; }
  const existing = readStored(storeId);
  if (existing?.upiId === trimmed && existing.payeeName === payeeName) return existing.png;
  const requestKey = JSON.stringify([storeId, trimmed, payeeName]);
  const pending = inFlight.get(requestKey);
  if (pending) return pending;
  // Also prevents an earlier PNG generation from overwriting newer payment details.
  writeStored(storeId, { upiId: trimmed, payeeName, png: "", savedAt: new Date().toISOString() });
  const task = (async () => {
    try {
      const png = await generateStaticUpiPng(trimmed, payeeName);
      const raw = localStorage.getItem(key(storeId));
      const current = raw ? JSON.parse(raw) : null;
      if (current?.upiId === trimmed && current?.payeeName === payeeName) {
        writeStored(storeId, { upiId: trimmed, payeeName, png, savedAt: new Date().toISOString() });
      }
      return png;
    } catch { return null; }
    finally { inFlight.delete(requestKey); }
  })();
  inFlight.set(requestKey, task);
  return task;
}

export async function syncStaticUpiQr(
  storeId: string, upiId: string | null | undefined, payeeName: string,
  options?: { upload?: boolean },
): Promise<void> {
  const trimmed = (upiId || "").trim();
  if (!storeId) return;
  if (!trimmed) { clearStaticUpiQr(storeId); return; }
  const png = await saveStaticUpiQr(storeId, trimmed, payeeName);
  if (!png || !options?.upload || !isOnlineNow() || isDemoMode() || getStorageModeSync(storeId) === "local") return;
  const saved = readStored(storeId);
  if (!saved || saved.upiId !== trimmed || saved.payeeName !== payeeName || saved.uploadedUrl) return;
  try {
    const raw = localStorage.getItem("currentStore");
    const store = raw ? JSON.parse(raw) : null;
    if (store?.id !== storeId || !store.access_code) return;
    const { data, error } = await edgeClient.functions.invoke("upload-public-asset", {
      body: { bucket: "store-logos", fileName: `salezy-${storeId}-upi-qr-${Date.now()}.png`,
        contentType: "image/png", dataBase64: png, storeId, accessCode: store.access_code },
    });
    const current = readStored(storeId);
    if (!error && data?.success && data?.publicUrl && current?.upiId === trimmed && current.payeeName === payeeName) {
      writeStored(storeId, { ...current, uploadedUrl: data.publicUrl });
    }
  } catch { /* Backup failure never replaces the offline device copy. */ }
}

/** Read-only preview: stale PNGs are never used for another payee. */
export function getStaticUpiQr(storeId: string, upiId: string | null | undefined, payeeName: string, size = 200): string {
  const trimmed = (upiId || "").trim();
  if (!trimmed) return "";
  const stored = storeId ? readStored(storeId) : null;
  return stored?.upiId === trimmed && stored.payeeName === payeeName
    ? stored.png : upiQrDataUrl({ upiId: trimmed, payeeName }, size);
}