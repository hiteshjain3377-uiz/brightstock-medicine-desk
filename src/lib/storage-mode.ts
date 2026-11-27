/**
 * Per-store storage mode resolver.
 *
 * Every store row has a `storage_mode` column:
 *   - "cloud"  → data goes to Supabase (Starter / Pro plans)
 *   - "local"  → data stays in the user's browser via IndexedDB (Local plan)
 *
 * Login + subscription/license checks ALWAYS use Supabase regardless of this
 * value. Only domain data (orders, catalog, inventory, khata, customers, cash,
 * settings) is forked.
 *
 * The value is cached in memory + localStorage so the UI does not need to
 * await a Supabase round-trip on every render.
 */
import { useEffect, useState } from "react";
import { sharedBackendClient } from "@/lib/shared-backend";
import { isEffectiveLocalPlan } from "@/lib/subscription-plans";

export type StorageMode = "cloud" | "local";

const memCache = new Map<string, StorageMode>();
const LS_PREFIX = "SALEzy:storage-mode:";

function readLs(storeId: string): StorageMode | null {
  try {
    const v = localStorage.getItem(LS_PREFIX + storeId);
    return v === "local" || v === "cloud" ? v : null;
  } catch {
    return null;
  }
}

function writeLs(storeId: string, mode: StorageMode) {
  try {
    localStorage.setItem(LS_PREFIX + storeId, mode);
  } catch {
    /* private mode / quota — ignore */
  }
}

/**
 * Fetch the storage mode for a store. Falls back to "cloud" so any read error
 * keeps existing Starter/Pro stores behaving exactly as today.
 */
export async function getStorageMode(storeId: string): Promise<StorageMode> {
  return 'local';
  /* Retained legacy resolver; this software no longer has online pharmacy plans.
  if (!storeId) return "cloud";
  const mem = memCache.get(storeId);
  if (mem) return mem;
  const ls = readLs(storeId);
  if (ls) {
    memCache.set(storeId, ls);
    // Re-validate in background so a plan change propagates within ~1 page nav.
    void refreshStorageMode(storeId);
    return ls;
  }
  return refreshStorageMode(storeId);
  */
}

export async function refreshStorageMode(storeId: string): Promise<StorageMode> {
  return 'local';
  /* Retained legacy resolver; namespace selection does not grant a licence.
  try {
    const { data, error } = await sharedBackendClient
      .from("medico_store_subscriptions")
      .select("plan_type, upi_transaction_id, end_date, payment_status, created_at")
      .eq("store_id", storeId)
      .in("payment_status", ["completed", "paid"])
      .order("created_at", { ascending: false });
    if (error) throw error;

    const activeSub = (data || []).find((sub) => {
      if (!sub.end_date) return true;
      return new Date(sub.end_date) > new Date();
    });
    const mode: StorageMode = activeSub && isEffectiveLocalPlan(activeSub.plan_type, activeSub.upi_transaction_id)
      ? "local"
      : "cloud";
    memCache.set(storeId, mode);
    writeLs(storeId, mode);
    return mode;
  } catch {
    return memCache.get(storeId) ?? readLs(storeId) ?? "cloud";
  }
  */
}

/** Synchronous read of the last-known mode. Returns "cloud" if unknown. */
export function getStorageModeSync(storeId: string): StorageMode {
  return 'local';
}

export function clearStorageModeCache(storeId?: string) {
  if (storeId) {
    memCache.delete(storeId);
    try {
      localStorage.removeItem(LS_PREFIX + storeId);
    } catch {
      /* ignore */
    }
  } else {
    memCache.clear();
  }
}

/** React hook — resolves the storage mode for a given store. */
export function useStorageMode(storeId: string | null | undefined): {
  mode: StorageMode;
  loading: boolean;
} {
  const [mode, setMode] = useState<StorageMode>(
    storeId ? getStorageModeSync(storeId) : "cloud",
  );
  const [loading, setLoading] = useState<boolean>(!!storeId && !memCache.has(storeId ?? ""));

  useEffect(() => {
    let cancelled = false;
    if (!storeId) {
      setMode("cloud");
      setLoading(false);
      return;
    }
    setLoading(true);
    getStorageMode(storeId).then((m) => {
      if (!cancelled) {
        setMode(m);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  return { mode, loading };
}

export function useIsLocalStore(storeId: string | null | undefined): boolean {
  return useStorageMode(storeId).mode === "local";
}
