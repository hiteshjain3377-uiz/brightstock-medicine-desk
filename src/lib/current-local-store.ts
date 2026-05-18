/**
 * Tracks "which store is the user currently operating?" so the
 * supabase proxy in `@/lib/supabase` can route Local-plan writes to
 * IndexedDB without each call site needing to know the store id.
 *
 * Set by AdminDashboard when the active store loads.
 */
import { getStorageModeSync } from "@/lib/storage-mode";

let currentStoreId: string | null = null;

export function setCurrentLocalStoreId(storeId: string | null) {
  currentStoreId = storeId;
}

export function getCurrentLocalStoreId(): string | null {
  return currentStoreId;
}

/** True if there's an active store AND it's on the Local plan. */
export function shouldRouteLocal(): boolean {
  if (!currentStoreId) return false;
  return getStorageModeSync(currentStoreId) === "local";
}
