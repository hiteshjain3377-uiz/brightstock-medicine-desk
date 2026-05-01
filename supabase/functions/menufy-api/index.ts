// MENUfy public REST API consumed by add-on softwares.
// Auth: Authorization: Bearer mfy_live_xxx — verified by SHA-256 hash match
// against store_addon_connections. Permission per endpoint enforced by data_permissions.
//
// Routes (all GET):
//   /verify, /sales, /orders, /expenses, /staff, /cash-register, /inventory, /customers

import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders, jsonResponse, sha256Hex } from "../_shared/addon-integration.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface AuthContext {
  connection_id: string;
  store_id: string;
  software_id: string;
  permissions: string[];
}

async function authenticate(req: Request, admin: SupabaseClient): Promise<{ ctx: AuthContext } | { error: Response }> {
  const auth = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) {
    return { error: jsonResponse({ error: "Missing or invalid Authorization header" }, 401) };
  }
  const raw = auth.slice("Bearer ".length).trim();
  if (!raw.startsWith("mfy_live_")) {
    return { error: jsonResponse({ error: "Invalid API key format" }, 401) };
  }
  const hash = await sha256Hex(raw);
  const { data: conn } = await admin
    .from("store_addon_connections")
    .select("id, store_id, software_id, status, data_permissions")
    .eq("api_key_hash", hash)
    .maybeSingle();
  if (!conn) return { error: jsonResponse({ error: "Invalid API key" }, 401) };
  if (conn.status !== "active") {
    return { error: jsonResponse({ error: `API key is ${conn.status}` }, 401) };
  }
  // Update last_used_at (fire-and-forget)
  admin.from("store_addon_connections")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", conn.id)
    .then(() => {});
  return {
    ctx: {
      connection_id: conn.id,
      store_id: conn.store_id,
      software_id: conn.software_id,
      permissions: conn.data_permissions ?? [],
    },
  };
}

function requirePerm(ctx: AuthContext, perm: string): Response | null {
  if (!ctx.permissions.includes(perm)) {
    return jsonResponse({ error: `API key lacks '${perm}' permission` }, 403);
  }
  return null;
}

function getRange(url: URL): { from?: string; to?: string } {
  return {
    from: url.searchParams.get("from_date") ?? undefined,
    to: url.searchParams.get("to_date") ?? undefined,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);
  // Path looks like: /menufy-api/sales  -> last segment is the route
  const segments = url.pathname.split("/").filter(Boolean);
  const route = segments[segments.length - 1] || "";

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  const authResult = await authenticate(req, admin);
  if ("error" in authResult) return authResult.error;
  const ctx = authResult.ctx;

  try {
    switch (route) {
      case "verify": {
        const { data: store } = await admin.from("stores").select("name").eq("id", ctx.store_id).maybeSingle();
        const { data: conn } = await admin.from("store_addon_connections").select("connected_at").eq("id", ctx.connection_id).maybeSingle();
        return jsonResponse({
          store_id: ctx.store_id,
          store_name: store?.name ?? null,
          permissions: ctx.permissions,
          connected_at: conn?.connected_at ?? null,
        });
      }

      case "sales": {
        const fail = requirePerm(ctx, "sales"); if (fail) return fail;
        const { from, to } = getRange(url);
        let q = admin.from("orders")
          .select("id, total_amount, tax_amount, discount_amount, created_at, status, payment_status")
          .eq("store_id", ctx.store_id)
          .neq("status", "cancelled");
        if (from) q = q.gte("created_at", from);
        if (to) q = q.lte("created_at", to);
        const { data, error } = await q;
        if (error) return jsonResponse({ error: error.message }, 500);
        // Aggregate daily
        const byDay = new Map<string, { date: string; total_orders: number; gross_revenue: number; tax_collected: number; discount_given: number; net_revenue: number }>();
        for (const o of data ?? []) {
          const date = (o.created_at as string).slice(0, 10);
          const row = byDay.get(date) ?? { date, total_orders: 0, gross_revenue: 0, tax_collected: 0, discount_given: 0, net_revenue: 0 };
          row.total_orders += 1;
          row.gross_revenue += Number(o.total_amount ?? 0);
          row.tax_collected += Number(o.tax_amount ?? 0);
          row.discount_given += Number(o.discount_amount ?? 0);
          row.net_revenue = row.gross_revenue - row.tax_collected;
          byDay.set(date, row);
        }
        return jsonResponse({ data: Array.from(byDay.values()).sort((a, b) => a.date.localeCompare(b.date)) });
      }

      case "orders": {
        const fail = requirePerm(ctx, "orders"); if (fail) return fail;
        const { from, to } = getRange(url);
        const status = url.searchParams.get("status");
        const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), 500);
        const offset = Number(url.searchParams.get("offset") ?? 0);
        let q = admin.from("orders")
          .select("*, order_items(*)", { count: "exact" })
          .eq("store_id", ctx.store_id)
          .order("created_at", { ascending: false })
          .range(offset, offset + limit - 1);
        if (from) q = q.gte("created_at", from);
        if (to) q = q.lte("created_at", to);
        if (status) q = q.eq("status", status);
        const { data, error, count } = await q;
        if (error) return jsonResponse({ error: error.message }, 500);
        return jsonResponse({ data, count, limit, offset });
      }

      case "expenses": {
        const fail = requirePerm(ctx, "expenses"); if (fail) return fail;
        const { from, to } = getRange(url);
        const category = url.searchParams.get("category");
        let q = admin.from("expenses").select("*").eq("store_id", ctx.store_id).order("expense_date", { ascending: false });
        if (from) q = q.gte("expense_date", from);
        if (to) q = q.lte("expense_date", to);
        if (category) q = q.eq("category", category);
        const { data, error } = await q;
        if (error) return jsonResponse({ error: error.message }, 500);
        return jsonResponse({ data });
      }

      case "staff": {
        const fail = requirePerm(ctx, "staff"); if (fail) return fail;
        const { data, error } = await admin.from("store_counters")
          .select("id, counter_name, cashier_name, is_active, created_at")
          .eq("store_id", ctx.store_id);
        if (error) return jsonResponse({ error: error.message }, 500);
        return jsonResponse({ data });
      }

      case "cash-register": {
        const fail = requirePerm(ctx, "cash_register"); if (fail) return fail;
        const { from, to } = getRange(url);
        let q = admin.from("cash_register").select("*").eq("store_id", ctx.store_id).order("date", { ascending: false });
        if (from) q = q.gte("date", from);
        if (to) q = q.lte("date", to);
        const { data, error } = await q;
        if (error) return jsonResponse({ error: error.message }, 500);
        return jsonResponse({ data });
      }

      case "inventory": {
        const fail = requirePerm(ctx, "inventory"); if (fail) return fail;
        const { data, error } = await admin.from("menu_items")
          .select("id, name, category_id, stock, is_available, price")
          .eq("store_id", ctx.store_id)
          .not("stock", "is", null);
        if (error) return jsonResponse({ error: error.message }, 500);
        return jsonResponse({ data });
      }

      case "customers": {
        const fail = requirePerm(ctx, "customers"); if (fail) return fail;
        const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), 500);
        const offset = Number(url.searchParams.get("offset") ?? 0);
        const search = url.searchParams.get("search");
        let q = admin.from("customers")
          .select("*", { count: "exact" })
          .eq("store_id", ctx.store_id)
          .order("created_at", { ascending: false })
          .range(offset, offset + limit - 1);
        if (search) q = q.or(`name.ilike.%${search}%,phone.ilike.%${search}%`);
        const { data, error, count } = await q;
        if (error) return jsonResponse({ error: error.message }, 500);
        return jsonResponse({ data, count, limit, offset });
      }

      default:
        return jsonResponse({ error: `Unknown route: ${route}` }, 404);
    }
  } catch (e) {
    return jsonResponse({ error: (e as Error).message }, 500);
  }
});
