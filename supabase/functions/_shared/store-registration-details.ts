/** Country-owned state options are saved with the existing country configuration. */
export function normalizeCountryStates(states: unknown): string[] {
  if (!Array.isArray(states)) return [];
  const names = new Map<string, string>();
  for (const state of states) {
    if (typeof state !== "string" || !state.trim()) continue;
    const name = state.trim();
    if (!names.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b));
}

export function storeRegistrationDetails(gstNumber: unknown, state: unknown) {
  return {
    gst_number: typeof gstNumber === "string" ? gstNumber.trim().toUpperCase() || null : null,
    address_state: typeof state === "string" ? state.trim() || null : null,
  };
}