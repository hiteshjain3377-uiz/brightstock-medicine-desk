import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { fetchStoreOperatingHours, getCurrentBusinessDate } from "@/lib/business-day";

/**
 * Single source of truth for the store's Daily Refresh Time.
 *
 * Returns the configured reset time plus the business date that "now" belongs
 * to, and re-renders automatically when the business day rolls over, so every
 * page (admin tabs and shared counter links alike) resets at the same moment.
 */
export function useStoreBusinessDay(storeId?: string | null) {
  const [resetTime, setResetTime] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [businessDate, setBusinessDate] = useState<string>(() => getCurrentBusinessDate(null));

  useEffect(() => {
    if (!storeId) return;
    let cancelled = false;
    setLoaded(false);
    const refresh = () => {
      void fetchStoreOperatingHours(supabase, storeId).then(h => {
        if (cancelled) return;
        setResetTime(h.resetTime);
        setBusinessDate(getCurrentBusinessDate(h.resetTime));
        setLoaded(true);
      });
    };
    const onStorage = (event: StorageEvent) => { if (event.key === `business_day_reset_time:${storeId}`) refresh(); };
    const onVisibility = () => { if (document.visibilityState === "visible") refresh(); };
    refresh();
    const refreshTimer = window.setInterval(refresh, 5 * 60_000);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);
    return () => { cancelled = true; window.clearInterval(refreshTimer); window.removeEventListener("storage", onStorage); document.removeEventListener("visibilitychange", onVisibility); };
  }, [storeId]);

  useEffect(() => {
    const tick = setInterval(() => {
      setBusinessDate((prev) => {
        const next = getCurrentBusinessDate(resetTime);
        return next === prev ? prev : next;
      });
    }, 30_000);
    return () => clearInterval(tick);
  }, [resetTime]);

  return { resetTime, businessDate, loaded };
}
