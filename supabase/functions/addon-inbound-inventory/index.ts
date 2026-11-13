// Reverse channel: an installed add-on (e.g. the Expense Tracker) calls this
// to write line-items back into the source store's Inventory (catalog_items).
//
// Auth: Bearer <inbound_key> issued at install time.
// Identity: looked up by SHA-256(inbound_key) on installed_addons.
//
// Body:
// {
//   "expense_id":   "uuid",         // for idempotency / tombstones
//   "expense_date": "YYYY-MM-DD",
//   "vendor_name":  "Acme Foods",
//   "tombstone":    false,           // true to revert a previously-sent expense
//   "items": [
//     { "name": "Tomato", "quantity": 5, "unit_price": 30,
//       "category": "Raw Materials", "unit": "kg",
//       "merge_mode": "merge" | "separate" }
//   ]
// }
//
// merge_mode (per item, default "merge"):
//   - "merge"    → upsert by (store_id, lower(name)). Adds qty to stock,
//                  overwrites price/category/is_veg.
//   - "separate" → always insert a new catalog_items row. If name collides
//                  for the store, append " (2)", " (3)", … so both rows
//                  coexist with independent stock/price.
//
// Tombstone: deletes only catalog_items rows whose expense_id == expense_id.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { getHostUrl, getHostServiceRoleKey } from "../_shared/host-client.ts";

const HOST_URL = getHostUrl();
const HOST_KEY = getHostServiceRoleKey();

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-source-store",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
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
  gst_rate?: number | string | null;
  tax_percentage?: number | string | null;
  tax_mode?: string | null;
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  try {
    const auth = req.headers.get("authorization") || "";
    const m = auth.match(/^Bearer\s+(.+)$/i);
    if (!m) return json({ error: "missing bearer token" }, 401);
    const rawKey = m[1].trim();
    if (rawKey.length < 16) return json({ error: "invalid token" }, 401);

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return json({ error: "invalid body" }, 400);
    const {
      expense_id,
      expense_date,
      vendor_name,
      tombstone,
      items,
      merge_mode: bodyMergeMode,
    }: {
      expense_id?: string;
      expense_date?: string;
      vendor_name?: string;
      tombstone?: boolean;
      items?: InboundItem[];
      merge_mode?: unknown;
    } = body;

    if (!expense_id) return json({ error: "expense_id required" }, 400);
    if (!tombstone && (!Array.isArray(items) || items.length === 0)) {
      return json({ error: "items required" }, 400);
    }

    const admin = createClient(HOST_URL, HOST_KEY, {
      auth: { persistSession: false },
    });

    const inboundHash = await sha256Hex(rawKey);
    const { data: conn, error: cErr } = await admin
      .from("medico_installed_addons")
      .select("id, store_id, inbound_permissions, status")
      .eq("inbound_key_hash", inboundHash)
      .maybeSingle();
    if (cErr) return json({ error: cErr.message }, 500);
    if (!conn) return json({ error: "unknown inbound key" }, 401);
    if (conn.status !== "active") return json({ error: "connection not active" }, 403);
    if (!(conn.inbound_permissions ?? []).includes("inventory.write")) {
      return json({ error: "missing permission inventory.write" }, 403);
    }

    const storeId = conn.store_id as string;

    // Tombstone path: delete only rows that originated from this expense_id.
    if (tombstone) {
      const { data: deleted, error: delErr } = await admin
        .from("medico_catalog_items")
        .delete()
        .eq("store_id", storeId)
        .eq("expense_id", expense_id)
        .select("id");
      if (delErr) return json({ error: delErr.message }, 500);

      await admin
        .from("medico_installed_addons")
        .update({ inbound_last_used_at: new Date().toISOString() })
        .eq("id", conn.id);
      return json({ ok: true, reverted: deleted?.length ?? 0 });
    }

    // Resolve / create the destination category (per first item).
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
        if (catErr || !cat) return json({ error: catErr?.message || "cat insert failed" }, 500);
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
      const rawTax = it.gst_rate ?? it.tax_percentage;
      const taxNum = rawTax === null || rawTax === undefined || rawTax === "" ? null : Number(rawTax);
      const taxFields: Record<string, unknown> = {};
      if (taxNum !== null && Number.isFinite(taxNum)) taxFields.gst_rate = taxNum;
      if (typeof it.tax_mode === "string" && it.tax_mode.trim()) taxFields.tax_mode = it.tax_mode.trim().toLowerCase();
      console.log(`[inbound-inventory] item="${name}" qty=${qty} price=${sellingPrice} mode=${mode} keys=${Object.keys(it as Record<string, unknown>).join(",")}`);

      if (mode === "merge") {
        // Find by case-insensitive name within this store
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
          const { error: updErr } = await admin
            .from("medico_catalog_items")
            .update({
              stock: newStock,
              price: newPrice,
              cost_price: buyingPrice,
              is_veg: isVeg,
              is_vegetarian: isVeg,
              is_available: true,
              category_id: categoryId,
              ...taxFields,
            })
            .eq("id", row.id);
          if (updErr) return json({ error: `update failed for "${name}": ${updErr.message}` }, 500);
          updated++;
          continue;
        }
        // fall through to insert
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
          ...taxFields,
        });
        if (insErr) return json({ error: `insert failed for "${name}": ${insErr.message}` }, 500);
        created++;
      } else {
        // separate: always insert. Suffix name if it collides.
        let finalName = name;
        const { data: existingRows } = await admin
          .from("medico_catalog_items")
          .select("name")
          .eq("store_id", storeId)
          .ilike("name", `${name}%`);
        const existingNames = new Set(
          (existingRows ?? []).map((r) => String(r.name).toLowerCase()),
        );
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
          ...taxFields,
        });
        if (insErr) return json({ error: `insert failed for "${finalName}": ${insErr.message}` }, 500);
        created++;
      }
    }

    await admin
      .from("medico_installed_addons")
      .update({ inbound_last_used_at: new Date().toISOString() })
      .eq("id", conn.id);

    return json({ ok: true, created, updated });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
