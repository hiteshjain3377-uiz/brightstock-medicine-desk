// SALEzy public REST API consumed by add-on softwares.
// Auth: Authorization: Bearer mfy_live_xxx — verified by SHA-256 hash match
// against store_addon_connections. Permission per endpoint enforced by data_permissions.
//
// Routes (all GET):
//   /verify, /sales, /orders, /expenses, /staff, /cash-register, /inventory, /customers
//
// Date handling (canonical):
//   - All date filters operate in the requested IANA timezone (default Asia/Kolkata).
//   - `from_date` / `to_date` are local YYYY-MM-DD strings, BOTH INCLUSIVE
//     (to_date is treated as end-of-day in that timezone).
//   - Convenience: `preset=today|yesterday|last_7_days|this_month|this_year|custom`
//   - `/sales` returns daily rows AND a `totals` block — accountancy/add-on
//     apps MUST use `totals` for KPI cards, not recalculate from rows.

import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders, jsonResponse, sha256Hex } from "../_shared/addon-integration.ts";
import { getHostUrl, getHostServiceRoleKey } from "../_shared/host-client.ts";

// SUPABASE_URL is kept ONLY to build externally-callable function endpoints
// (which still live on the Lovable Cloud project). All `SALEzy_*` DB reads/writes
// go through the host helper, which targets NEW_HOST_*.
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const HOST_URL = getHostUrl();
const HOST_KEY = getHostServiceRoleKey();

const DEFAULT_TZ = "Asia/Kolkata";
const DASHBOARD_STATUSES = ["accepted", "preparing", "ready", "served", "completed", "delivered"];

const INBOUND_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
function generateInboundKey(storeId: string): { raw: string; prefix: string } {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let random = "";
  for (const b of bytes) random += INBOUND_ALPHABET[b % INBOUND_ALPHABET.length];
  const storePrefix = storeId.replace(/-/g, "").slice(0, 8);
  return { raw: `mfy_inbound_${storePrefix}_${random}`, prefix: `mfy_inbound_${storePrefix}` };
}

interface InboundItem {
  name: string;
  quantity: number;
  unit_price?: number;
  selling_price?: number;
  buying_price?: number;
  category?: string;
  unit?: string;
  is_veg?: boolean;
  merge_mode?: "merge" | "separate" | string;
}

function resolveMergeMode(item: InboundItem, bodyMode?: unknown): "merge" | "separate" {
  const record = item as Record<string, unknown>;
  const raw = record.merge_mode ?? record.mergeMode ?? record.inventory_merge_mode ?? record.inventoryMergeMode ?? record.add_mode ?? record.addMode ?? bodyMode;

  if (typeof raw === "string") {
    const normalized = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (["separate", "seperate", "new", "create_new", "add_separate", "separate_item"].includes(normalized)) {
      return "separate";
    }
    return "merge";
  }

  if (
    record.add_as_separate === true ||
    record.addAsSeparate === true ||
    record.separate === true ||
    record.is_separate === true ||
    record.create_new_item === true
  ) {
    return "separate";
  }

  return "merge";
}

async function handleInventoryIngest(req: Request, admin: SupabaseClient): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "method not allowed" }, 405);

  const auth = req.headers.get("authorization") || req.headers.get("Authorization") || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return jsonResponse({ error: "missing bearer token" }, 401);
  const rawKey = m[1].trim();
  if (!rawKey.startsWith("mfy_inbound_")) {
    return jsonResponse({ error: "invalid inbound key format" }, 401);
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return jsonResponse({ error: "invalid body" }, 400);
  const {
    expense_id,
    tombstone,
    items,
    merge_mode: bodyMergeMode,
  }: {
    expense_id?: string;
    tombstone?: boolean;
    items?: InboundItem[];
    merge_mode?: unknown;
  } = body;

  if (!expense_id) return jsonResponse({ error: "expense_id required" }, 400);
  if (!tombstone && (!Array.isArray(items) || items.length === 0)) {
    return jsonResponse({ error: "items required" }, 400);
  }

  const inboundHash = await sha256Hex(rawKey);
  const { data: conn, error: cErr } = await admin
    .from("medico_store_addon_connections")
    .select("id, store_id, inbound_permissions, status")
    .eq("inbound_key_hash", inboundHash)
    .maybeSingle();
  if (cErr) return jsonResponse({ error: cErr.message }, 500);
  if (!conn) return jsonResponse({ error: "unknown inbound key" }, 401);
  if (conn.status !== "active") return jsonResponse({ error: "connection not active" }, 403);
  if (!(conn.inbound_permissions ?? []).includes("inventory.write")) {
    return jsonResponse({ error: "missing permission inventory.write" }, 403);
  }

  const storeId = conn.store_id as string;

  if (tombstone) {
    const { data: deleted, error: delErr } = await admin
      .from("medico_catalog_items")
      .delete()
      .eq("store_id", storeId)
      .eq("expense_id", expense_id)
      .select("id");
    if (delErr) return jsonResponse({ error: delErr.message }, 500);

    await admin.from("medico_store_addon_connections")
      .update({ inbound_last_used_at: new Date().toISOString() })
      .eq("id", conn.id);
    return jsonResponse({ ok: true, reverted: deleted?.length ?? 0 });
  }

  // Resolve / create the destination category.
  const categoryName = (items![0]?.category || "Expenses").trim() || "Expenses";
  let categoryId: string | null = null;
  {
    const { data: existing } = await admin
      .from("medico_catalog_categories")
      .select("id")
      .eq("store_id", storeId)
      .ilike("name", categoryName)
      .maybeSingle();
    if (existing?.id) {
      categoryId = existing.id;
    } else {
      const { data: cat, error: catErr } = await admin
        .from("medico_catalog_categories")
        .insert({ store_id: storeId, name: categoryName, is_active: true })
        .select("id")
        .single();
      if (catErr || !cat) return jsonResponse({ error: catErr?.message || "category insert failed" }, 500);
      categoryId = cat.id;
    }
  }

  let created = 0;
  let updated = 0;

  for (const it of items!) {
    const name = (it.name || "").trim();
    if (!name) continue;
    const qty = Number(it.quantity) || 0;
    if (qty <= 0) continue;
    const sellingPrice = Number(it.selling_price ?? it.unit_price ?? 0) || 0;
    const buyingPrice = Number(it.buying_price ?? it.unit_price ?? 0) || 0;
    const isVeg = it.is_veg === false ? false : true;
    const mode = resolveMergeMode(it, bodyMergeMode);
    console.log(`[inventory-ingest] item="${name}" qty=${qty} price=${sellingPrice} mode=${mode} keys=${Object.keys(it as Record<string, unknown>).join(",")}`);

    if (mode === "separate") {
      let finalName = name;
      const { data: existingRows } = await admin
        .from("medico_catalog_items")
        .select("name")
        .eq("store_id", storeId)
        .ilike("name", `${name}%`);
      const existingNames = new Set((existingRows ?? []).map((r) => String(r.name).toLowerCase()));
      if (existingNames.has(name.toLowerCase())) {
        let n = 2;
        while (existingNames.has(`${name} (${n})`.toLowerCase())) n++;
        finalName = `${name} (${n})`;
      }

      const { error: insErr } = await admin.from("medico_catalog_items").insert({
        store_id: storeId,
        category_id: categoryId,
        name: finalName,
        price: sellingPrice,
        cost_price: buyingPrice,
        stock: qty,
        is_veg: isVeg,
        is_vegetarian: isVeg,
        is_available: true,
        expense_id,
      });
      if (insErr) return jsonResponse({ error: `insert failed for "${finalName}": ${insErr.message}` }, 500);
      created++;
      continue;
    }

    const { data: rows } = await admin
      .from("medico_catalog_items")
      .select("id, name, stock, price")
      .eq("store_id", storeId)
      .ilike("name", name)
      .limit(1);
    const row = rows?.[0];

    if (row) {
      const newStock = Number(row.stock || 0) + qty;
      const newPrice = sellingPrice > 0 ? sellingPrice : row.price;
      await admin.from("medico_catalog_items").update({
        stock: newStock,
        price: newPrice,
        cost_price: buyingPrice,
        is_veg: isVeg,
        is_vegetarian: isVeg,
        is_available: true,
        category_id: categoryId,
      }).eq("id", row.id);
      updated++;
    } else {
      const { error: insErr } = await admin.from("medico_catalog_items").insert({
        store_id: storeId,
        category_id: categoryId,
        name,
        price: sellingPrice,
        cost_price: buyingPrice,
        stock: qty,
        is_veg: isVeg,
        is_vegetarian: isVeg,
        is_available: true,
        expense_id,
      });
      if (insErr) return jsonResponse({ error: `insert failed for "${name}": ${insErr.message}` }, 500);
      created++;
    }
  }

  await admin.from("medico_store_addon_connections")
    .update({ inbound_last_used_at: new Date().toISOString() })
    .eq("id", conn.id);

  return jsonResponse({ ok: true, created, updated });
}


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
    .from("medico_store_addon_connections")
    .select("id, store_id, software_id, status, data_permissions")
    .eq("api_key_hash", hash)
    .maybeSingle();
  if (!conn) return { error: jsonResponse({ error: "Invalid API key" }, 401) };
  if (conn.status !== "active") {
    return { error: jsonResponse({ error: `API key is ${conn.status}` }, 401) };
  }
  admin.from("medico_store_addon_connections")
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

// ----------------- Timezone-aware date helpers -----------------

/** Returns the offset in minutes for `date` in `timezone` (e.g. +330 for IST). */
function tzOffsetMinutes(date: Date, timezone: string): number {
  // Build a "fake UTC" date that reflects the wall-clock time in `timezone`.
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour12: false,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const parts = fmt.formatToParts(date).reduce<Record<string, string>>((acc, p) => {
    if (p.type !== "literal") acc[p.type] = p.value;
    return acc;
  }, {});
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second),
  );
  return Math.round((asUtc - date.getTime()) / 60000);
}

/** Convert a local YYYY-MM-DD HH:mm:ss in `timezone` to a real UTC Date. */
function localToUtc(year: number, month1: number, day: number, h: number, m: number, s: number, timezone: string): Date {
  // Start from a UTC guess at the same wall-clock time, then correct for offset.
  const guess = new Date(Date.UTC(year, month1 - 1, day, h, m, s));
  const off = tzOffsetMinutes(guess, timezone);
  return new Date(guess.getTime() - off * 60000);
}

/** Format a UTC Date to YYYY-MM-DD in `timezone`. */
function localDateString(date: Date, timezone: string): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric", month: "2-digit", day: "2-digit",
  });
  return fmt.format(date); // en-CA gives YYYY-MM-DD
}

function parseLocalDate(s: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

interface ResolvedRange {
  from_date: string;          // YYYY-MM-DD local
  to_date: string;            // YYYY-MM-DD local (inclusive)
  from_utc: string;           // ISO
  to_utc_exclusive: string;   // ISO (exclusive upper bound)
  timezone: string;
  preset: string;
}

function resolveRange(url: URL): ResolvedRange | { error: Response } {
  const timezone = url.searchParams.get("timezone")?.trim() || DEFAULT_TZ;
  const preset = (url.searchParams.get("preset") || "").toLowerCase();

  // Compute "today" as a local YYYY-MM-DD in the requested timezone.
  const now = new Date();
  const todayStr = localDateString(now, timezone);
  const today = parseLocalDate(todayStr)!;

  function shift(days: number): { y: number; m: number; d: number } {
    const utc = localToUtc(today.y, today.m, today.d, 12, 0, 0, timezone);
    const shifted = new Date(utc.getTime() + days * 86400000);
    const s = localDateString(shifted, timezone);
    return parseLocalDate(s)!;
  }

  let from: { y: number; m: number; d: number };
  let to: { y: number; m: number; d: number };
  let usedPreset = preset || "custom";

  switch (preset) {
    case "today":
      from = today; to = today; break;
    case "yesterday": {
      const y = shift(-1); from = y; to = y; break;
    }
    case "last_7_days":
    case "7d":
    case "week":
      from = shift(-6); to = today; break;
    case "this_month":
    case "month":
      from = { y: today.y, m: today.m, d: 1 }; to = today; break;
    case "this_year":
    case "year":
      from = { y: today.y, m: 1, d: 1 }; to = today; break;
    case "":
    case "custom": {
      const fd = url.searchParams.get("from_date");
      const td = url.searchParams.get("to_date");
      if (!fd || !td) {
        // Fall back to today instead of failing — still returns useful data.
        from = today; to = today;
        usedPreset = "today_default";
        break;
      }
      const fp = parseLocalDate(fd);
      const tp = parseLocalDate(td);
      if (!fp || !tp) {
        return { error: jsonResponse({ error: "from_date and to_date must be YYYY-MM-DD" }, 400) };
      }
      from = fp; to = tp;
      usedPreset = "custom";
      break;
    }
    default:
      return { error: jsonResponse({ error: `Unknown preset '${preset}'` }, 400) };
  }

  const fromUtc = localToUtc(from.y, from.m, from.d, 0, 0, 0, timezone);
  // to is inclusive → upper bound = next day 00:00 local
  const toExclusiveUtc = (() => {
    const utcNoon = localToUtc(to.y, to.m, to.d, 12, 0, 0, timezone);
    const nextDay = new Date(utcNoon.getTime() + 86400000);
    const s = localDateString(nextDay, timezone);
    const np = parseLocalDate(s)!;
    return localToUtc(np.y, np.m, np.d, 0, 0, 0, timezone);
  })();

  const pad = (n: number) => String(n).padStart(2, "0");
  const fromStr = `${from.y}-${pad(from.m)}-${pad(from.d)}`;
  const toStr = `${to.y}-${pad(to.m)}-${pad(to.d)}`;

  return {
    from_date: fromStr,
    to_date: toStr,
    from_utc: fromUtc.toISOString(),
    to_utc_exclusive: toExclusiveUtc.toISOString(),
    timezone,
    preset: usedPreset,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);
  const segments = url.pathname.split("/").filter(Boolean);
  const route = segments[segments.length - 1] || "";

  const admin = createClient(HOST_URL, HOST_KEY, { auth: { persistSession: false } });

  // Inbound ingest uses a different bearer key (mfy_inbound_*); handle before mfy_live_ auth.
  if (route === "inventory-ingest") {
    return await handleInventoryIngest(req, admin);
  }

  const authResult = await authenticate(req, admin);
  if ("error" in authResult) return authResult.error;
  const ctx = authResult.ctx;

  try {
    switch (route) {
      case "verify": {
        const { data: store } = await admin.from("medico_stores").select("name").eq("id", ctx.store_id).maybeSingle();
        const { data: conn } = await admin
          .from("medico_store_addon_connections")
          .select("connected_at, inbound_key_hash, inbound_key_prefix, inbound_permissions, data_permissions")
          .eq("id", ctx.connection_id)
          .maybeSingle();

        // Mint an inbound key on first verify so the add-on can push back into SALEzy.
        const wantsInventoryWrite =
          (conn?.data_permissions ?? []).includes("inventory") ||
          (conn?.data_permissions ?? []).includes("inventory.write") ||
          true; // grant by default — connection itself is the trust anchor
        let mintedRaw: string | null = null;
        let inboundPrefix = conn?.inbound_key_prefix ?? null;
        let inboundPerms = conn?.inbound_permissions ?? [];
        if (wantsInventoryWrite && !conn?.inbound_key_hash) {
          const { raw, prefix } = generateInboundKey(ctx.store_id);
          const hash = await sha256Hex(raw);
          await admin
            .from("medico_store_addon_connections")
            .update({
              inbound_key_hash: hash,
              inbound_key_prefix: prefix,
              inbound_permissions: ["inventory.write"],
            })
            .eq("id", ctx.connection_id);
          mintedRaw = raw;
          inboundPrefix = prefix;
          inboundPerms = ["inventory.write"];
        }

        const inboundEndpoint = `${SUPABASE_URL}/functions/v1/SALEzy-api/inventory-ingest`;

        return jsonResponse({
          verified: true,
          store_id: ctx.store_id,
          store_name: store?.name ?? null,
          permissions: ctx.permissions,
          connected_at: conn?.connected_at ?? null,
          api_version: "v1",
          default_timezone: DEFAULT_TZ,
          // Inbound (push back into SALEzy) — raw key only returned the first time.
          inbound_api_key: mintedRaw,
          inbound_api_key_prefix: inboundPrefix,
          inbound_endpoint: inboundEndpoint,
          inbound_permissions: inboundPerms,
        });
      }

      case "sales": {
        const fail = requirePerm(ctx, "sales"); if (fail) return fail;
        const range = resolveRange(url);
        if ("error" in range) return range.error;

        // basis: dashboard (all non-cancelled active orders) | paid (financial books)
        const basis = (url.searchParams.get("basis") || "dashboard").toLowerCase() === "paid" ? "paid" : "dashboard";

        let q = admin.from("medico_orders")
          .select("id, total_amount, tax_amount, discount_amount, subtotal, created_at, status, payment_status, is_online_order, online_platform")
          .eq("store_id", ctx.store_id)
          .gte("created_at", range.from_utc)
          .lt("created_at", range.to_utc_exclusive);

        if (basis === "dashboard") {
          q = q.in("status", DASHBOARD_STATUSES);
        } else {
          q = q.in("status", DASHBOARD_STATUSES).eq("payment_status", "paid");
        }

        const { data, error } = await q;
        if (error) return jsonResponse({ error: error.message }, 500);

        const byDay = new Map<string, {
          date: string;
          total_orders: number;
          gross_revenue: number;
          tax_collected: number;
          discount_given: number;
          net_revenue: number;
        }>();

        const totals = {
          total_orders: 0,
          gross_revenue: 0,
          tax_collected: 0,
          discount_given: 0,
          net_revenue: 0,
          online_revenue: 0,
          offline_revenue: 0,
          online_orders: 0,
          offline_orders: 0,
        };

        for (const o of data ?? []) {
          const localDay = localDateString(new Date(o.created_at as string), range.timezone);
          const row = byDay.get(localDay) ?? {
            date: localDay,
            total_orders: 0,
            gross_revenue: 0,
            tax_collected: 0,
            discount_given: 0,
            net_revenue: 0,
          };
          const gross = Number(o.total_amount ?? 0);
          const tax = Number(o.tax_amount ?? 0);
          const disc = Number(o.discount_amount ?? 0);

          row.total_orders += 1;
          row.gross_revenue += gross;
          row.tax_collected += tax;
          row.discount_given += disc;
          row.net_revenue = row.gross_revenue - row.tax_collected;
          byDay.set(localDay, row);

          totals.total_orders += 1;
          totals.gross_revenue += gross;
          totals.tax_collected += tax;
          totals.discount_given += disc;
          if (o.is_online_order) {
            totals.online_revenue += gross;
            totals.online_orders += 1;
          } else {
            totals.offline_revenue += gross;
            totals.offline_orders += 1;
          }
        }
        totals.net_revenue = totals.gross_revenue - totals.tax_collected;

        return jsonResponse({
          basis,
          timezone: range.timezone,
          range: {
            preset: range.preset,
            from_date: range.from_date,
            to_date: range.to_date,
            from_utc: range.from_utc,
            to_utc_exclusive: range.to_utc_exclusive,
          },
          totals,
          data: Array.from(byDay.values()).sort((a, b) => a.date.localeCompare(b.date)),
        });
      }

      case "orders": {
        const fail = requirePerm(ctx, "orders"); if (fail) return fail;
        const range = resolveRange(url);
        if ("error" in range) return range.error;
        const status = url.searchParams.get("status");
        const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), 500);
        const offset = Number(url.searchParams.get("offset") ?? 0);

        let q = admin.from("medico_orders")
          .select("*, order_items(*)", { count: "exact" })
          .eq("store_id", ctx.store_id)
          .gte("created_at", range.from_utc)
          .lt("created_at", range.to_utc_exclusive)
          .order("created_at", { ascending: false })
          .range(offset, offset + limit - 1);
        if (status) q = q.eq("status", status);

        const { data, error, count } = await q;
        if (error) return jsonResponse({ error: error.message }, 500);
        return jsonResponse({
          data,
          count,
          limit,
          offset,
          range: {
            preset: range.preset,
            from_date: range.from_date,
            to_date: range.to_date,
            from_utc: range.from_utc,
            to_utc_exclusive: range.to_utc_exclusive,
          },
          timezone: range.timezone,
        });
      }

      case "expenses": {
        const fail = requirePerm(ctx, "expenses"); if (fail) return fail;
        const range = resolveRange(url);
        if ("error" in range) return range.error;
        const category = url.searchParams.get("category");
        let q = admin.from("medico_expenses").select("*").eq("store_id", ctx.store_id).order("expense_date", { ascending: false });
        // expense_date is a date column → compare to local date strings directly.
        q = q.gte("expense_date", range.from_date).lte("expense_date", range.to_date);
        if (category) q = q.eq("category", category);
        const { data, error } = await q;
        if (error) return jsonResponse({ error: error.message }, 500);
        return jsonResponse({ data, range, timezone: range.timezone });
      }

      case "staff": {
        const fail = requirePerm(ctx, "staff"); if (fail) return fail;
        const { data, error } = await admin.from("medico_store_counters")
          .select("id, counter_name, cashier_name, is_active, created_at")
          .eq("store_id", ctx.store_id);
        if (error) return jsonResponse({ error: error.message }, 500);
        return jsonResponse({ data });
      }

      case "cash-register": {
        const fail = requirePerm(ctx, "cash_register"); if (fail) return fail;
        const range = resolveRange(url);
        if ("error" in range) return range.error;
        let q = admin.from("medico_cash_register").select("*").eq("store_id", ctx.store_id).order("date", { ascending: false });
        q = q.gte("date", range.from_date).lte("date", range.to_date);
        const { data, error } = await q;
        if (error) return jsonResponse({ error: error.message }, 500);
        return jsonResponse({ data, range, timezone: range.timezone });
      }

      case "inventory": {
        const fail = requirePerm(ctx, "inventory"); if (fail) return fail;
        const { data, error } = await admin.from("medico_catalog_items")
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
        let q = admin.from("medico_customers")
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
