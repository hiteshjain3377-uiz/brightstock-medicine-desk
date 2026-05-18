// Shareable per-customer wallet link, mirroring the loyalty-card link scheme.
// Uses base64url(storeId:customerId) so each customer maps to /wallet/:walletId.

const toBase64Url = (str: string) =>
  btoa(unescape(encodeURIComponent(str)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const fromBase64Url = (str: string) => {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + pad;
  try {
    return decodeURIComponent(escape(atob(b64)));
  } catch {
    return "";
  }
};

export const encodeWalletId = (storeId: string, customerId: string) =>
  toBase64Url(`${storeId}:${customerId}`);

export const decodeWalletId = (
  walletId: string,
): { storeId: string; customerId: string } | null => {
  const decoded = fromBase64Url(walletId);
  const idx = decoded.indexOf(":");
  if (idx === -1) return null;
  const storeId = decoded.slice(0, idx);
  const customerId = decoded.slice(idx + 1);
  if (!storeId || !customerId) return null;
  return { storeId, customerId };
};

export const buildWalletUrl = (storeId: string, customerId: string) => {
  const id = encodeWalletId(storeId, customerId);
  const origin =
    typeof window !== "undefined" && window.location.hostname.includes("menufy.bisionn.in")
      ? "https://menufy.bisionn.in"
      : typeof window !== "undefined"
        ? window.location.origin
        : "https://menufy.bisionn.in";
  return `${origin}/wallet/${id}`;
};

export const buildWalletWhatsAppMessage = (
  storeName: string,
  customerName: string | null | undefined,
  balance: number,
  walletUrl: string,
  currencySymbol = "₹",
) => {
  const hi = customerName ? `Hi ${customerName},` : "Hi,";
  return (
    `${hi}\n\n` +
    `Your *${storeName}* wallet balance is *${currencySymbol}${balance.toFixed(2)}*.\n\n` +
    `View your wallet & transactions anytime here:\n${walletUrl}\n\n` +
    `You can pay from this balance on your next visit.`
  );
};
