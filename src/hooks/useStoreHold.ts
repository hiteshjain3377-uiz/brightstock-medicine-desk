import { cq, ck } from "@/lib/offline/cached-query";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export interface StoreHoldState {
  isOnHold: boolean;
  holdStartedAt: string | null;
  isLoading: boolean;
  refresh: () => Promise<void>;
}

/**
 * Watches `medico_stores.is_on_hold` for a given store and updates in realtime.
 * Use the last known hold snapshot only offline; unknown states block operations.
 */
export const useStoreHold = (storeId: string | null | undefined): StoreHoldState => {
  const [isOnHold, setIsOnHold] = useState(true);
  const [holdStartedAt, setHoldStartedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    if (!storeId) {
      setIsOnHold(false);
      setHoldStartedAt(null);
      setIsLoading(false);
      return;
    }
    try {
      const { data, error } = await cq(ck(storeId, "store:hold"), () => supabase
        .from("medico_stores")
        .select("is_on_hold, hold_started_at")
        .eq("id", storeId)
        .maybeSingle(), { fresh: true, offlineOnlyFallback: true });
      if (error) throw error;
      setIsOnHold(!data || !!(data as any)?.is_on_hold);
      setHoldStartedAt(((data as any)?.hold_started_at as string) ?? null);
    } catch {
      setIsOnHold(true);
      setHoldStartedAt(null);
    } finally {
      setIsLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Realtime — flip the overlay the moment the toggle changes anywhere.
  useEffect(() => {
    if (!storeId) return;
    const channel = supabase
      .channel(`store-hold-${storeId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "medico_stores", filter: `id=eq.${storeId}` },
        (payload) => {
          const next: any = payload.new;
          if (next && "is_on_hold" in next) {
            setIsOnHold(!!next.is_on_hold);
            setHoldStartedAt(next.hold_started_at ?? null);
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [storeId]);

  return { isOnHold, holdStartedAt, isLoading, refresh: load };
};
