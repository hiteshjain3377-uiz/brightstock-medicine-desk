// Stable, URL-safe customer identifier derived from store + phone.
// Encodes "storeId:phone" as base64url so each customer always resolves
// to the same /loyalty-card/:customerId URL without extra DB columns.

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

export const encodeCustomerId = (storeId: string, phone: string) => {
  const cleanPhone = (phone || "").replace(/[^0-9]/g, "");
  return toBase64Url(`${storeId}:${cleanPhone}`);
};

export const decodeCustomerId = (
  customerId: string
): { storeId: string; phone: string } | null => {
  const decoded = fromBase64Url(customerId);
  const idx = decoded.indexOf(":");
  if (idx === -1) return null;
  const storeId = decoded.slice(0, idx);
  const phone = decoded.slice(idx + 1);
  if (!storeId || !phone) return null;
  return { storeId, phone };
};

export const buildLoyaltyCardUrl = (storeId: string, phone: string) => {
  const id = encodeCustomerId(storeId, phone);
  // Use the production domain so the link works from WhatsApp on customer phones.
  const origin =
    typeof window !== "undefined" && window.location.hostname.includes("salezy.bisionn.in")
      ? "https://salezy.bisionn.in"
      : typeof window !== "undefined"
        ? window.location.origin
        : "https://salezy.bisionn.in";
  return `${origin}/loyalty-card/${id}`;
};
