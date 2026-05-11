import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  getSyncConfig,
  pushStores,
  pushSubscriptions,
  pushTickets,
  pushLeads,
  pushTransactions,
  pushStoreDirectory,
  SYNC_CONFIG_UPDATED_EVENT,
} from "@/lib/superadmin-sync";

/**
 * Hook that subscribes to Supabase Realtime on key local tables
 * and auto-pushes changed data to the SuperAdmin edge function.
 *
 * Includes a periodic fallback sync (every 60s) to recover from
 * silent Realtime disconnections.
 *
 * @param configStoreId - The storeId key used in localStorage for parent integration config (e.g. "head-admin")
 */
export function useSuperAdminAutoSync(configStoreId: string) {
  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastRunAt = useRef<Record<string, number>>({});

  useEffect(() => {
    // Heavier debounce (5s) collapses bursts; tracks lastRunAt so the periodic
    // fallback can skip when realtime already ran a sync recently.
    const debouncedSync = (key: string, fn: () => Promise<void>, delay = 5000) => {
      if (debounceTimers.current[key]) clearTimeout(debounceTimers.current[key]);
      debounceTimers.current[key] = setTimeout(() => {
        lastRunAt.current[key] = Date.now();
        fn().catch(console.warn);
      }, delay);
    };

    const syncStores = async () => {
      // Only sync locally-created stores — hierarchy stores are already in SuperAdmin
      const { data } = await supabase
        .from("stores")
        .select("id, name, slug, status, owner_name, email, address, contact_number, access_code, created_at, created_via")
        .neq("created_via", "hierarchy");
      await Promise.all([
        pushStores(configStoreId, data ?? []),
        pushStoreDirectory(configStoreId, data ?? []),
      ]);
    };

    const syncSubscriptions = async () => {
      const { data: subscriptions, error } = await supabase
        .from("store_subscriptions")
        .select("*");

      if (error) {
        console.warn("[SuperAdmin Sync] Failed to load subscriptions for bulk sync", error);
        return;
      }

      if (!subscriptions || subscriptions.length === 0) {
        await pushSubscriptions(configStoreId, []);
        return;
      }

      const storeIds = [...new Set(subscriptions.map((subscription) => subscription.store_id))];
      const { data: stores } = await supabase
        .from("stores")
        .select("id, name, email, access_code")
        .in("id", storeIds);

      const storeMap = new Map((stores || []).map((store) => [store.id, store]));
      const enrichedSubscriptions = subscriptions.map((subscription) => {
        const store = storeMap.get(subscription.store_id);
        return {
          ...subscription,
          store_name: store?.name || null,
          store_email: store?.email || null,
          store_code: store?.access_code || null,
        };
      });

      await pushSubscriptions(configStoreId, enrichedSubscriptions as Record<string, unknown>[]);
    };

    const syncTickets = async () => {
      const { data } = await supabase.from("support_tickets" as any).select("*");
      await pushTickets(configStoreId, (data as any) ?? []);
    };

    const syncLeads = async () => {
      const { data } = await supabase.from("contact_queries").select("*");
      await pushLeads(configStoreId, data ?? []);
    };

    const syncTransactions = async () => {
      const { data: subs, error } = await supabase
        .from("store_subscriptions")
        .select("id, store_id, amount, payment_status, plan_type, created_at, start_date, end_date");

      if (error) {
        console.warn("[SuperAdmin Sync] Failed to load subscriptions for transaction sync", error);
        return;
      }

      const activeSubscriptions = (subs || []).filter((subscription) => subscription.payment_status !== "cancelled");

      if (activeSubscriptions.length === 0) {
        await pushTransactions(configStoreId, []);
        return;
      }

      const storeIds = [...new Set(activeSubscriptions.map(s => s.store_id))];
      const { data: stores } = await supabase.from("stores").select("id, name, email").in("id", storeIds);
      const storeMap = new Map((stores || []).map(s => [s.id, s]));
      const enriched = activeSubscriptions.map(s => {
        const store = storeMap.get(s.store_id);
        return {
          id: s.id,
          store_id: s.store_id,
          store_name: store?.name || "Unknown Store",
          store_email: store?.email || "",
          amount: s.amount,
          payment_status: s.payment_status,
          transaction_type: s.plan_type,
          payment_method: ["approved", "completed", "paid"].includes(s.payment_status) ? "subscription" : null,
          transaction_date: s.created_at,
          start_date: s.start_date,
          end_date: s.end_date,
        };
      });
      await pushTransactions(configStoreId, enriched as Record<string, unknown>[]);
    };

    const syncAll = () => {
      const config = getSyncConfig(configStoreId);
      if (!config) return;
      console.info("[SuperAdmin Sync] Syncing all data to:", config.superadminUrl);
      debouncedSync("stores", syncStores, 400);
      debouncedSync("subscriptions", syncSubscriptions, 600);
      debouncedSync("transactions", syncTransactions, 800);
      debouncedSync("tickets", syncTickets, 1000);
      debouncedSync("leads", syncLeads, 1200);
    };

    const handleConfigUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{ storeId?: string }>;
      if (customEvent.detail?.storeId && customEvent.detail.storeId !== configStoreId) return;
      syncAll();
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === `parent_integration_${configStoreId}`) {
        syncAll();
      }
    };

    // Initial sync on mount
    if (getSyncConfig(configStoreId)) {
      syncAll();
    }

    // Periodic fallback sync every 10 minutes — only when tab is visible —
    // to recover from silent Realtime disconnections without burning Cloud compute.
    intervalRef.current = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      if (getSyncConfig(configStoreId)) {
        console.info("[SuperAdmin Sync] Periodic fallback sync triggered");
        syncAll();
      }
    }, 10 * 60_000);

    const channel = supabase
      .channel(`auto-sync-to-superadmin-${configStoreId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "stores" }, () => {
        debouncedSync("stores", syncStores);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "store_subscriptions" }, () => {
        debouncedSync("subscriptions", syncSubscriptions);
        debouncedSync("transactions", syncTransactions, 3000);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "support_tickets" }, () => {
        debouncedSync("tickets", syncTickets);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "contact_queries" }, () => {
        debouncedSync("leads", syncLeads);
      })
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.warn("[SuperAdmin Sync] Realtime channel issue:", status, "— will rely on periodic sync");
        }
      });

    window.addEventListener("storage", handleStorage);
    window.addEventListener(SYNC_CONFIG_UPDATED_EVENT, handleConfigUpdated as EventListener);

    return () => {
      Object.values(debounceTimers.current).forEach(clearTimeout);
      if (intervalRef.current) clearInterval(intervalRef.current);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(SYNC_CONFIG_UPDATED_EVENT, handleConfigUpdated as EventListener);
      supabase.removeChannel(channel);
    };
  }, [configStoreId]);
}
