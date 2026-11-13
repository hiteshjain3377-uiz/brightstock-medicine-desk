// Periodic snapshot dispatcher for non-realtime data types.
// Runs on cron (e.g. every 5 min). For each active installed_addons row,
// pushes snapshot events through addon-push for any permission the add-on has.
//
// Snapshots sent:
//   inventory.snapshot       (perm: inventory)        — current catalog_items with stock tracking
//   staff.snapshot           (perm: staff)            — store_counters
//   customers.snapshot       (perm: customers)        — last 500 customers
//   expenses.snapshot        (perm: expenses)         — last 90 days
//   cash_register.snapshot   (perm: cash_register)    — last 90 days

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { getHostUrl, getHostServiceRoleKey } from "../_shared/host-client.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// SUPABASE_URL/SERVICE_ROLE_KEY are kept for invoking the addon-push function
// which lives on Lovable Cloud. DB reads go through the host helper.
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const HOST_URL = getHostUrl();
const HOST_KEY = getHostServiceRoleKey();

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  try {
    const { data: rows, error } = await admin
      .from("medico_installed_addons")
      .select("id, store_id, addon_slug, granted_permissions")
      .eq("status", "active");
    if (error) return jsonResponse({ error: error.message }, 500);
    if (!rows || rows.length === 0) return jsonResponse({ ticked: 0 });

    // Group by store to fetch each table only once per store.
    const byStore = new Map<string, { perms: Set<string>; addons: any[] }>();
    for (const r of rows) {
      const entry = byStore.get(r.store_id) ?? { perms: new Set<string>(), addons: [] };
      for (const p of r.granted_permissions ?? []) entry.perms.add(p);
      entry.addons.push(r);
      byStore.set(r.store_id, entry);
    }

    const sinceIso = new Date(Date.now() - 90 * 86400 * 1000).toISOString().slice(0, 10);
    let pushes = 0;

    for (const [storeId, info] of byStore) {
      const events: { event: string; data: any; perm: string }[] = [];

      if (info.perms.has("inventory")) {
        const { data } = await admin
          .from("medico_catalog_items")
          .select("id, name, category_id, stock, is_available, price, updated_at")
          .eq("store_id", storeId)
          .not("stock", "is", null);
        events.push({
          event: "inventory.snapshot",
          perm: "inventory",
          data: { items: data ?? [], snapshot_at: new Date().toISOString() },
        });
      }

      if (info.perms.has("staff")) {
        const { data } = await admin
          .from("medico_store_counters")
          .select("id, counter_name, cashier_name, is_active, created_at")
          .eq("store_id", storeId);
        events.push({
          event: "staff.snapshot",
          perm: "staff",
          data: { staff: data ?? [], snapshot_at: new Date().toISOString() },
        });
      }

      if (info.perms.has("customers")) {
        const { data } = await admin
          .from("medico_customers")
          .select("*")
          .eq("store_id", storeId)
          .order("updated_at", { ascending: false })
          .limit(500);
        events.push({
          event: "customers.snapshot",
          perm: "customers",
          data: { customers: data ?? [], snapshot_at: new Date().toISOString() },
        });
      }

      if (info.perms.has("expenses")) {
        const { data } = await admin
          .from("medico_expenses")
          .select("*")
          .eq("store_id", storeId)
          .gte("expense_date", sinceIso)
          .order("expense_date", { ascending: false });
        events.push({
          event: "expenses.snapshot",
          perm: "expenses",
          data: { expenses: data ?? [], snapshot_at: new Date().toISOString() },
        });
      }

      if (info.perms.has("cash_register")) {
        const { data } = await admin
          .from("medico_cash_register")
          .select("*")
          .eq("store_id", storeId)
          .gte("date", sinceIso)
          .order("date", { ascending: false });
        events.push({
          event: "cash_register.snapshot",
          perm: "cash_register",
          data: { entries: data ?? [], snapshot_at: new Date().toISOString() },
        });
      }

      for (const ev of events) {
        const resp = await fetch(`${SUPABASE_URL}/functions/v1/addon-push`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ store_id: storeId, event: ev.event, data: ev.data }),
        });
        if (resp.ok) pushes += 1;
      }
    }

    return jsonResponse({ stores: byStore.size, pushes });
  } catch (e) {
    return jsonResponse({ error: (e as Error).message }, 500);
  }
});
