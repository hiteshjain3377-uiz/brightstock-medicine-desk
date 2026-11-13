// Generic outbound dispatcher: pushes a SALEzy event to every add-on that
// the given store has installed and that has the matching permission.
//
// Replaces the narrower `SALEzy-webhook-dispatch` function — the old one
// dispatched to add-ons configured in `platform_softwares` directly.
// This one reads from `installed_addons` (per-branch, with the add-on's own
// API key) and POSTs to `${addon_base_url}/ingest`.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import {
  corsHeaders,
  jsonResponse,
  decryptApiKey,
} from "../_shared/addon-integration.ts";
import { getHostUrl, getHostServiceRoleKey } from "../_shared/host-client.ts";
import { validateAddonPushInput } from "../_shared/addon-push-input.ts";

const HOST_URL = getHostUrl();
const HOST_KEY = getHostServiceRoleKey();

// event → permission needed on the add-on side
const EVENT_PERMISSION: Record<string, string> = {
  "order.completed": "orders",
  "order.created": "orders",
  "return.created": "orders",
  "expense.created": "expenses",
  "expenses.snapshot": "expenses",
  "cash_register.closed": "cash_register",
  "cash_register.snapshot": "cash_register",
  "customer.created": "customers",
  "customers.snapshot": "customers",
  "inventory.snapshot": "inventory",
  "staff.snapshot": "staff",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => null);
    const validationError = validateAddonPushInput(body);
    if (validationError) return jsonResponse({ error: validationError }, 400);
    const { store_id, event, data, addon_slug } = body;

    const admin = createClient(HOST_URL, HOST_KEY, {
      auth: { persistSession: false },
    });

    let q = admin
      .from("medico_installed_addons")
      .select("id, addon_slug, addon_base_url, api_key_encrypted, granted_permissions")
      .eq("store_id", store_id)
      .eq("status", "active");
    if (addon_slug) q = q.eq("addon_slug", addon_slug);

    const { data: rows, error } = await q;
    if (error) {
      // Table missing (e.g. add-on integration not provisioned on this host)
      // → treat as "no installed add-ons" instead of 500-ing the caller.
      const msg = (error.message || "").toLowerCase();
      if (
        msg.includes("could not find the table") ||
        msg.includes("schema cache") ||
        msg.includes("does not exist")
      ) {
        return jsonResponse({ dispatched: 0, skipped: 0, results: [], note: "installed_addons table not provisioned" });
      }
      return jsonResponse({ error: error.message }, 500);
    }
    if (!rows || rows.length === 0) {
      return jsonResponse({ dispatched: 0, skipped: 0, results: [] });
    }

    const requiredPerm = EVENT_PERMISSION[event];
    const targets = rows.filter((r: any) =>
      !requiredPerm || (r.granted_permissions ?? []).includes(requiredPerm),
    );

    const envelope = {
      source_software: "SALEzy",
      source_store_id: store_id,
      event,
      occurred_at: new Date().toISOString(),
      data: data ?? {},
    };

    const results = await Promise.allSettled(
      targets.map(async (row: any) => {
        const raw = await decryptApiKey(row.api_key_encrypted);
        const url = `${row.addon_base_url.replace(/\/$/, "")}/ingest`;
        const resp = await fetch(url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${raw}`,
            "Content-Type": "application/json",
            "X-Source-Software": "SALEzy",
            "X-Source-Store": store_id,
            "X-Event": event,
          },
          body: JSON.stringify(envelope),
        });
        const ok = resp.ok;
        await admin
          .from("medico_installed_addons")
          .update({
            last_pushed_at: new Date().toISOString(),
            last_error: ok ? null : `HTTP ${resp.status}`,
            status: ok ? "active" : "error",
          })
          .eq("id", row.id);
        return { id: row.id, ok, status: resp.status };
      }),
    );

    return jsonResponse({
      dispatched: targets.length,
      skipped: rows.length - targets.length,
      results: results.map((r) =>
        r.status === "fulfilled" ? r.value : { ok: false, error: String(r.reason) },
      ),
    });
  } catch (e) {
    return jsonResponse({ error: (e as Error).message }, 500);
  }
});
