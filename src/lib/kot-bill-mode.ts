/**
 * Modular toggle for "KOT + Bill" mode.
 *
 * When ENABLED  → only the KOT + Bill formats (kot_thermal58 / kot_thermal80)
 *                 are offered as bill formats (Settings + print dialogs).
 * When DISABLED → the KOT + Bill formats are hidden from every selector,
 *                 leaving only the plain Thermal / A4 / A5 formats.
 *
 * Stored per-browser in localStorage so it survives reloads without a schema
 * change. Default is OFF.
 */
const KEY = "menufy:kot_bill_mode_enabled";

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
    window.dispatchEvent(new CustomEvent("menufy:kot-bill-mode-change", { detail: enabled }));
  } catch {
    /* no-op */
  }
}

/**
 * Returns the list of bill format values that should be visible given the
 * current KOT + Bill mode. Pass the master list; formats not allowed by the
 * current mode are filtered out.
 */
export function filterFormatsByKotBillMode<T extends { value: string }>(all: T[]): T[] {
  const kotOnly = isKotBillModeEnabled();
  return all.filter((f) => {
    const isKot = f.value === "kot_thermal58" || f.value === "kot_thermal80";
    return kotOnly ? isKot : !isKot;
  });
}
