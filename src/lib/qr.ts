/**
 * Fully offline QR generation.
 *
 * Receipts used to point <img> at api.qrserver.com, so the UPI QR disappeared
 * the moment the connection dropped. This builds the QR locally and returns a
 * self-contained data URL that prints fine with no network at all.
 */
import QRCode from "qrcode";

/** Synchronous QR -> inline SVG data URL (safe inside HTML strings and JSX). */
export function qrDataUrl(text: string, size = 160): string {
  if (!text) return "";
  try {
    const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
    const count = qr.modules.size;
    const data = qr.modules.data;
    const margin = 2;
    const dim = count + margin * 2;

    let path = "";
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (data[row * count + col]) {
          path += `M${col + margin} ${row + margin}h1v1h-1z`;
        }
      }
    }

    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges">` +
      `<rect width="${dim}" height="${dim}" fill="#ffffff"/>` +
      `<path d="${path}" fill="#000000"/>` +
      `</svg>`;

    // Percent-encoded SVG is supported directly by browsers and print windows.
    // It avoids the deprecated unescape/btoa path that produced broken images
    // in some Chromium/PWA sessions while offline.
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  } catch {
    return "";
  }
}

/** Standard UPI intent string used by all bill/QR surfaces. */
export function buildUpiString(opts: {
  upiId: string;
  payeeName?: string | null;
  amount?: number | null;
  note?: string | null;
}): string {
  const parts = [
    `pa=${encodeURIComponent(opts.upiId)}`,
    `pn=${encodeURIComponent(opts.payeeName || "")}`,
  ];
  if (opts.amount != null && Number.isFinite(opts.amount) && opts.amount > 0) {
    parts.push(`am=${Number(opts.amount).toFixed(2)}`);
  }
  parts.push("cu=INR");
  if (opts.note) parts.push(`tn=${encodeURIComponent(opts.note)}`);
  return `upi://pay?${parts.join("&")}`;
}

/** Convenience: UPI payment QR as a data URL. */
export function upiQrDataUrl(
  opts: { upiId: string; payeeName?: string | null; amount?: number | null; note?: string | null },
  size = 160,
): string {
  if (!opts.upiId) return "";
  return qrDataUrl(buildUpiString(opts), size);
}
