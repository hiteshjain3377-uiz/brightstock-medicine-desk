/**
 * Modular toggle for "Order Ticket + Bill" mode.
 *
 * When ENABLED  → only the Order Ticket + Bill formats (order ticket_thermal58 / order ticket_thermal80)
 *                 are offered as bill formats (Settings + print dialogs).
 * When DISABLED → the Order Ticket + Bill formats are hidden from every selector,
 *                 leaving only the plain Thermal / A4 / A5 formats.
 *
 * Stored per-browser in localStorage so it survives reloads without a schema
 * change. Default is OFF.
 */
const KEY = "SALEzy:order ticket_bill_mode_enabled";

export function isKotBillModeEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setKotBillModeEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(KEY, enabled ? "1" : "0");
    // Notify listeners in the same tab (the native `storage` event only fires
    // in *other* tabs).
    window.dispatchEvent(new CustomEvent("SALEzy:order ticket-bill-mode-change", { detail: enabled }));
  } catch {
    /* no-op */
  }
}

/**
 * Returns the list of bill format values that should be visible given the
 * current Order Ticket + Bill mode. Pass the master list; formats not allowed by the
 * current mode are filtered out.
 */
export function filterFormatsByKotBillMode<T extends { value: string }>(all: T[]): T[] {
  const order ticketOnly = isKotBillModeEnabled();
  return all.filter((f) => {
    const isKot = f.value === "order ticket_thermal58" || f.value === "order ticket_thermal80";
    return order ticketOnly ? isKot : !isKot;
  });
}

/**
 * Returns the format that should actually be used for printing. When Order Ticket + Bill
 * mode is OFF, any stored `order ticket_thermal*` format is downgraded to the equivalent
 * plain thermal format so the customer bill prints alone (no operations ticket,
 * no token block).
 */
export function effectiveBillFormat<T extends string | null | undefined>(fmt: T): string {
  const f = (fmt || "thermal58") as string;
  if (!isKotBillModeEnabled()) {
    if (f === "order ticket_thermal58") return "thermal58";
    if (f === "order ticket_thermal80") return "thermal80";
  }
  return f;
}

/**
 * True when order tokens (T-###) should be visible on the app and printed on
 * bills. Tokens are part of the Order Ticket + Bill flow, so they follow the toggle.
 */
export function shouldShowToken(): boolean {
  return isKotBillModeEnabled();
}

/** Subscribe to Order Ticket+Bill mode changes (same tab + other tabs). */
export function subscribeKotBillMode(cb: (enabled: boolean) => void): () => void {
  const local = (e: Event) => cb(Boolean((e as CustomEvent).detail));
  const cross = (e: StorageEvent) => {
    if (e.key === "SALEzy:order ticket_bill_mode_enabled") cb(e.newValue === "1");
  };
  window.addEventListener("SALEzy:order ticket-bill-mode-change", local as EventListener);
  window.addEventListener("storage", cross);
  return () => {
    window.removeEventListener("SALEzy:order ticket-bill-mode-change", local as EventListener);
    window.removeEventListener("storage", cross);
  };
}
