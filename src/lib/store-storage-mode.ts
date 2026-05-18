/**
 * Helpers for flipping a store between cloud and local storage modes.
 *
 * Storage mode is now derived from the active subscription instead of a store
 * column, so these helpers only clear/reload the local cache after plan changes.
 */
import {
  clearStorageModeCache,
  refreshStorageMode,
  type StorageMode,
} from "@/lib/storage-mode";

async function setStorageMode(storeId: string, mode: StorageMode): Promise<void> {
  if (!storeId) throw new Error("setStorageMode: storeId required");
  clearStorageModeCache(storeId);
  await refreshStorageMode(storeId);
}

export function setStoreToLocal(storeId: string) {
  return setStorageMode(storeId, "local");
}

export function setStoreToCloud(storeId: string) {
  return setStorageMode(storeId, "cloud");
}
