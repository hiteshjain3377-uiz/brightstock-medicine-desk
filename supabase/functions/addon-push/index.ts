// Generic outbound dispatcher: pushes a SALEzy event to every add-on that
// the given store has installed and that has the matching permission.
//
// Replaces the narrower `SALEzy-webhook-dispatch` function — the old one
// dispatched to add-ons configured in `platform_softwares` directly.
// This one reads from `installed_addons` (per-branch, with the add-on's own
// API key) and POSTs to `${addon_base_url}/ingest`.

import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import {
  corsHeaders,
  jsonResponse,
  decryptApiKey,
} from "../_shared/addon-integration.ts";
import { getHostUrl, getHostServiceRoleKey } from "../_shared/host-client.ts";
import { validateAddonPushInput } from "../_shared/addon-push-input.ts";
import { verifyStaffSession } from "../_shared/order-staff-session.ts";

const HOST_URL = getHostUrl();
const HOST_KEY = getHostServiceRoleKey();

async function authorizeStoreCaller(
  req: Request,
  admin: SupabaseClient,
  storeId: string,
  body: Record<string, unknown>,
): Promise<boolean> {
  const authHeader = req.headers.get("authorization") || "";
  const bearer = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";

  // 1. Trusted internal service-role invocation.
  const localServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (bearer && ((HOST_KEY && bearer === HOST_KEY) || (localServiceKey && bearer === localServiceKey))) {
    return true;
  }

  // 2. Store access code bound to this store_id.
  const accessCode = (
    req.headers.get("x-store-access-code") ||
    (typeof body.access_code === "string" ? body.access_code : "")
  ).trim();
  if (accessCode) {
    const { data: store } = await admin
      .from("medico_stores")
      .select("id, access_code")
      .eq("id", storeId)
      .maybeSingle();
    if (store && store.access_code === accessCode) return true;
  }

  // 3. Active store admin session bound to this store_id.
  const sessionToken = (
    req.headers.get("x-store-session-token") ||
    (typeof body.session_token === "string" ? body.session_token : "")
  ).trim();
  if (sessionToken.length >= 20 && sessionToken.length <= 200) {
    const { data: session } = await admin
      .from("medico_store_admin_sessions")
      .select("id, store_id, revoked_at")
      .eq("session_token", sessionToken)
      .eq("store_id", storeId)
      .is("revoked_at", null)
      .maybeSingle();
    if (session) return true;
  }

  // 4. Signed staff session token scoped to this store_id.
  const staffToken = (req.headers.get("x-staff-token") || "").trim();
  if (staffToken && HOST_KEY) {
    const { data: store } = await admin
      .from("medico_stores")
      .select("admin_password, access_code")
      .eq("id", storeId)
      .maybeSingle();
    const adminCred = String(store?.admin_password || store?.access_code || "").trim();
    if (adminCred && await verifyStaffSession(staffToken, HOST_KEY, { storeId, mode: "admin" }, adminCred)) {
      return true;
    }
    const { data: counters } = await admin
      .from("medico_store_counters")
      .select("counter_name, password, is_active")
      .eq("store_id", storeId)
      .eq("is_active", true);
    for (const c of counters ?? []) {
      const cred = String(c.password || "").trim();
      if (cred && await verifyStaffSession(staffToken, HOST_KEY, { storeId, mode: "counter", counterName: c.counter_name }, cred)) {
        return true;
      }
    }
  }

  // 5. Authenticated Supabase user whose email owns this store.
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  if (bearer && supabaseUrl && anonKey && bearer !== anonKey) {
    try {
      const authClient = createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false },
        global: { headers: { Authorization: `Bearer ${bearer}` } },
      });
      const { data: userData } = await authClient.auth.getUser(bearer);
      const userEmail = userData?.user?.email?.trim().toLowerCase();
      if (userEmail) {
        const { data: store } = await admin
          .from("medico_stores")
          .select("id, email")
          .eq("id", storeId)
          .maybeSingle();
        if (store?.email && String(store.email).trim().toLowerCase() === userEmail) {
          return true;
        }
      }
    } catch {
      // Unauthorized
    }
  }

  return false;
}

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

    const authorized = await authorizeStoreCaller(req, admin, store_id, body);
    if (!authorized) {
      return jsonResponse({ error: "Unauthorized for this store" }, 403);
    }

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
