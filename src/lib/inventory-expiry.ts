/** Helpers for item expiry dates (YYYY-MM-DD, store-local calendar day). */

export const DEFAULT_NEAR_EXPIRY_DAYS = 2;

const nearKey = (storeId: string) => `inventory_near_expiry_days_${storeId}`;

export function getNearExpiryDays(storeId: string): number {
  try {
    const v = parseInt(localStorage.getItem(nearKey(storeId)) || "");
    return Number.isFinite(v) && v >= 0 ? v : DEFAULT_NEAR_EXPIRY_DAYS;
  } catch {
    return DEFAULT_NEAR_EXPIRY_DAYS;
  }
}

export function setNearExpiryDays(storeId: string, days: number) {
  try { localStorage.setItem(nearKey(storeId), String(days)); } catch { /* ignore */ }
}

function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Whole days from today until expiry (negative = already expired). */
export function daysUntilExpiry(expiry?: string | null): number | null {
  if (!expiry) return null;
  const a = Date.parse(`${todayLocal()}T00:00:00Z`);
  const b = Date.parse(`${String(expiry).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(b)) return null;
  return Math.round((b - a) / 86_400_000);
}

export type ExpiryState = "expired" | "near" | "ok" | null;

export function expiryState(expiry: string | null | undefined, nearDays: number): ExpiryState {
  const d = daysUntilExpiry(expiry);
  if (d === null) return null;
  if (d < 0) return "expired";
  if (d <= nearDays) return "near";
  return "ok";
}

export function expiryLabel(expiry?: string | null): string {
  const d = daysUntilExpiry(expiry);
  if (d === null) return "—";
  if (d < 0) return `Expired ${-d} day${d === -1 ? "" : "s"} ago`;
  if (d === 0) return "Expires today";
  if (d === 1) return "Expires tomorrow";
  return `Expires in ${d} days`;
}

export function formatExpiryDate(expiry?: string | null): string {
  if (!expiry) return "—";
  const [y, m, d] = String(expiry).slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

export const STOCK_OUT_REASONS = [
  "Expired",
  "Damaged",
  "Defective",
  "Wastage",
  "Lost / Stolen",
  "Return",
  "Other",
] as const;
