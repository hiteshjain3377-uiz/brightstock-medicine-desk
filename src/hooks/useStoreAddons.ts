import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { AddonKey } from "@/lib/subscription-plans";

export interface ActiveAddon {
  addon_key: AddonKey;
  end_date: string | null;
}

export const useStoreAddons = (storeId: string | null) => {
  const [activeAddons, setActiveAddons] = useState<AddonKey[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!storeId) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    const load = async () => {
      const { data } = await supabase
        .from("store_addon_subscriptions")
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
    load();
    return () => { cancelled = true; };
  }, [storeId]);

  const hasAddon = (key: AddonKey) => activeAddons.includes(key);
  return { activeAddons, hasAddon, isLoading };
};
