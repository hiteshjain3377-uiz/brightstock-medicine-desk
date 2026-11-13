import { useEffect, useRef, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import type { AddonKey } from "@/lib/subscription-plans";

export interface ActiveAddon {
  addon_key: AddonKey;
  end_date: string | null;
}

export const useStoreAddons = (storeId: string | null) => {
  const [activeAddons, setActiveAddons] = useState<AddonKey[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const rowsRef = useRef<{ addon_key: AddonKey; end_date: string | null }[]>([]);

  const recompute = useCallback(() => {
    const now = new Date();
    const active = rowsRef.current
      .filter((s) => !s.end_date || new Date(s.end_date) > now)
      .map((s) => s.addon_key);
    setActiveAddons((prev) => {
      const next = Array.from(new Set(active));
      if (prev.length === next.length && prev.every((k) => next.includes(k))) return prev;
      return next;
    });
  }, []);

  const load = useCallback(async () => {
    if (!storeId) {
      rowsRef.current = [];
      setActiveAddons([]);
      setIsLoading(false);
      return;
    }
    const { data } = await supabase
      .from("medico_store_addon_subscriptions")
      .select("addon_key, end_date, payment_status")
      .eq("store_id", storeId)
      .in("payment_status", ["completed", "paid"]);
    rowsRef.current = (data || []).map((s: any) => ({
      addon_key: s.addon_key as AddonKey,
      end_date: s.end_date,
    }));
    recompute();
    setIsLoading(false);
  }, [storeId, recompute]);

  useEffect(() => {
    if (!storeId) {
      rowsRef.current = [];
      setActiveAddons([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    load();

    // Periodic tick to re-evaluate expiry without a refresh
    const tick = setInterval(recompute, 30_000);

    // Re-fetch when tab regains focus
    const onVis = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onVis);

    // Realtime: refetch when this store's addon rows change
    const channel = supabase
      .channel(`store_addons:${storeId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "medico_store_addon_subscriptions",
          filter: `store_id=eq.${storeId}`,
        },
        () => load(),
      )
      .subscribe();

    return () => {
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVis);
      supabase.removeChannel(channel);
    };
  }, [storeId, load, recompute]);

  const hasAddon = (key: AddonKey) => activeAddons.includes(key);
  return { activeAddons, hasAddon, isLoading, refetch: load };
};
