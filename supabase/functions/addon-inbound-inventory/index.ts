// Reverse channel: an installed add-on (e.g. the Expense Tracker) calls this
// to write line-items back into the source store's Inventory (menu_items).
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
//       "category": "Raw Materials", "unit": "kg" }
//   ]
// }
//
// Result: { ok:true, created, updated, reverted }
//
// Strategy:
//  - Resolve / create a category in menu_categories (default: "Expenses").
//  - For each item: upsert by (store_id, lower(name)). Stock is incremented by
//    quantity (or decremented on tombstone). cost_price set to unit_price;
//    price set to unit_price only if currently 0/null.
//  - We tag `description` with "expense:<expense_id>" so the UI/badge can detect
//    add-on-sourced rows, and so tombstones can find them.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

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
    }: {
      expense_id?: string;
      expense_date?: string;
      vendor_name?: string;
      tombstone?: boolean;
      items?: InboundItem[];
    } = body;

    if (!expense_id) return json({ error: "expense_id required" }, 400);
    if (!tombstone && (!Array.isArray(items) || items.length === 0)) {
      return json({ error: "items required" }, 400);
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    const inboundHash = await sha256Hex(rawKey);
    const { data: conn, error: cErr } = await admin
      .from("installed_addons")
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
    const tag = `expense:${expense_id}`;

    // Tombstone path: revert prior items by tag.
    if (tombstone) {
      const { data: prior, error: pErr } = await admin
        .from("menu_items")
        .select("id, name, stock, description")
        .eq("store_id", storeId)
        .ilike("description", `%${tag}%`);
      if (pErr) return json({ error: pErr.message }, 500);

      let reverted = 0;
      for (const it of prior ?? []) {
        // Best-effort: parse "qty:N" hint from description. Otherwise leave stock.
        const qm = (it.description || "").match(/qty:(\d+(?:\.\d+)?)/);
        const qty = qm ? Number(qm[1]) : 0;
        const newStock = Math.max(Number(it.stock || 0) - qty, 0);
        await admin
          .from("menu_items")
          .update({
            stock: newStock,
            description: (it.description || "").replace(
              new RegExp(`\\[${tag}[^\\]]*\\]`, "g"),
              "",
            ).trim() || null,
          })
          .eq("id", it.id);
        reverted++;
      }
      await admin
        .from("installed_addons")
        .update({ inbound_last_used_at: new Date().toISOString() })
        .eq("id", conn.id);
      return json({ ok: true, reverted });
    }

    // Resolve / create the destination category.
    // Use payload-provided category, fallback to "Expenses".
    const categoryName = (items![0]?.category || "Expenses").trim() || "Expenses";

    let categoryId: string | null = null;
    {
      const { data: existing } = await admin
        .from("menu_categories")
        .select("id")
        .eq("store_id", storeId)
        .ilike("name", categoryName)
        .maybeSingle();
      if (existing?.id) {
        categoryId = existing.id;
      } else {
        const { data: cat, error: catErr } = await admin
          .from("menu_categories")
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
      const sellingPrice = Number(
        it.selling_price ?? it.unit_price ?? 0,
      ) || 0;
      const buyingPrice = Number(
        it.buying_price ?? it.unit_price ?? 0,
      ) || 0;
      const isVeg = it.is_veg === false ? false : true;

      // Find by case-insensitive name within this store
      const { data: rows } = await admin
        .from("menu_items")
        .select("id, name, stock, price, description")
        .eq("store_id", storeId)
        .ilike("name", name)
        .limit(1);
      const row = rows?.[0];

      const tagNote = `[${tag} qty:${qty}${it.unit ? ` unit:${it.unit}` : ""}${
        vendor_name ? ` vendor:${vendor_name.replace(/\]/g, "")}` : ""
      }${expense_date ? ` date:${expense_date}` : ""}]`;

      if (row) {
        const newStock = Number(row.stock || 0) + qty;
        // Always reflect the latest selling price from the add-on.
        const newPrice = sellingPrice > 0 ? sellingPrice : row.price;
        await admin
          .from("menu_items")
          .update({
            stock: newStock,
            price: newPrice,
            cost_price: buyingPrice,
            is_veg: isVeg,
            is_vegetarian: isVeg,
            is_available: true,
            description: [(row.description || "").trim(), tagNote]
              .filter(Boolean)
              .join(" "),
          })
          .eq("id", row.id);
        updated++;
      } else {
        const { error: insErr } = await admin.from("menu_items").insert({
          store_id: storeId,
          category_id: categoryId,
          name,
          price: sellingPrice,
          cost_price: buyingPrice,
          stock: qty,
          is_veg: isVeg,
          is_vegetarian: isVeg,
          is_available: true,
          description: tagNote,
        });
        if (insErr) {
          return json({ error: `insert failed for "${name}": ${insErr.message}` }, 500);
        }
        created++;
      }
    }

    await admin
      .from("installed_addons")
      .update({ inbound_last_used_at: new Date().toISOString() })
      .eq("id", conn.id);

    return json({ ok: true, created, updated });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
