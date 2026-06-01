import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { AddonKey } from "@/lib/subscription-plans";

export interface ActiveAddon {
  addon_key: AddonKey;
  end_date: string | null;
}

export const useStoreAddons = (storeId: string | null) => {
  const [activeAddons, setActiveAddons] = useState<AddonKey[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const load = async () => {
    if (!storeId) {
      setActiveAddons([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const { data } = await supabase
      .from("menufy_store_addon_subscriptions")
      .select("addon_key, end_date, payment_status")
      .eq("store_id", storeId)
      .in("payment_status", ["completed", "paid"]);

    const now = new Date();
    const active = (data || [])
      .filter((s: any) => !s.end_date || new Date(s.end_date) > now)
      .map((s: any) => s.addon_key as AddonKey);
    setActiveAddons(Array.from(new Set(active)));
    setIsLoading(false);
  };

  useEffect(() => {
    if (!storeId) {
      setActiveAddons([]);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    const loadForStore = async () => {
      const { data } = await supabase
        .from("menufy_store_addon_subscriptions")
        .select("addon_key, end_date, payment_status")
        .eq("store_id", storeId)
        .in("payment_status", ["completed", "paid"]);

      if (cancelled) return;
      const now = new Date();
      const active = (data || [])
        .filter((s: any) => !s.end_date || new Date(s.end_date) > now)
        .map((s: any) => s.addon_key as AddonKey);
      setActiveAddons(Array.from(new Set(active)));
      setIsLoading(false);
    };
    loadForStore();
    return () => { cancelled = true; };
  }, [storeId]);

  const hasAddon = (key: AddonKey) => activeAddons.includes(key);
  return { activeAddons, hasAddon, isLoading, refetch: load };
};
