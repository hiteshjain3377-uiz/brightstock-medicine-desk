/**
 * Helpers for flipping a store between cloud and local storage modes.
 *
 * Call `setStoreToLocal(storeId)` right after activating a Local-plan
 * subscription, and `setStoreToCloud(storeId)` when the Local plan expires or
 * the store upgrades back to Starter / Pro.
 */
import { supabase } from "@/integrations/supabase/client";
import {
  clearStorageModeCache,
  refreshStorageMode,
  type StorageMode,
} from "@/lib/storage-mode";

async function setStorageMode(storeId: string, mode: StorageMode): Promise<void> {
  if (!storeId) throw new Error("setStorageMode: storeId required");
  const { error } = await supabase
    .from("stores")
    .update({ storage_mode: mode })
    .eq("id", storeId);
  if (error) throw error;
  clearStorageModeCache(storeId);
  await refreshStorageMode(storeId);
}

export function setStoreToLocal(storeId: string) {
  return setStorageMode(storeId, "local");
}

export function setStoreToCloud(storeId: string) {
  return setStorageMode(storeId, "cloud");
}
