import { supabase } from "@/lib/supabase";
import type { VariantRow } from "@/lib/variants";

const REQUIRED = ["store_id", "catalog_item_id", "name", "price"];

/** Run a write, dropping any optional column the store table does not have yet. */
async function withColumnFallback(
  payloads: Record<string, unknown>[],
  run: (p: Record<string, unknown>[]) => PromiseLike<{ error: any }>,
) {
  let res = await run(payloads);
  for (let i = 0; i < 12 && res.error; i++) {
    const msg = `${res.error.message ?? ""} ${res.error.details ?? ""}`;
    const m = msg.match(/Could not find the '([^']+)' column/i) || msg.match(/column "([^"]+)"/i);
    if (!m || REQUIRED.includes(m[1]) || !payloads.some(p => m[1] in p)) break;
    // Never report a saved alert threshold when the connected store cannot persist it.
    if (m[1] === "low_stock_threshold" && payloads.some(p => p.low_stock_threshold != null)) break;
    if (["manufacture_date", "expiry_date", "use_item_dates"].includes(m[1]) && payloads.some(p => p.use_item_dates === false || p.manufacture_date != null || p.expiry_date != null)) break;
    payloads.forEach(p => delete p[m[1]]);
    res = await run(payloads);
  }
  return res;
}

const toPayload = (storeId: string, itemId: string, r: VariantRow, idx: number) => ({
  store_id: storeId,
  catalog_item_id: itemId,
  name: r.name,
  price: Number(r.price) || 0,
  display_order: idx,
  is_available: Number(r.stock) > 0,
  option_values: r.option_values,
  stock: r.stock === "" ? null : Number(r.stock),
  cost_price: r.cost_price === "" ? null : Number(r.cost_price),
  barcode: r.barcode.trim() || null,
  sku: r.sku.trim() || null,
  low_stock_threshold: r.low_stock_threshold === "" ? null : Number(r.low_stock_threshold),
  use_item_dates: r.use_item_dates !== false,
  manufacture_date: r.use_item_dates !== false ? null : r.manufacture_date || null,
  expiry_date: r.use_item_dates !== false ? null : r.expiry_date || null,
});

/** Replace an item's variants with the given rows (update kept, insert new, delete removed). */
export async function saveItemVariants(storeId: string, itemId: string, rows: VariantRow[]) {
  const { data: existing } = await supabase.from("medico_item_variants").select("id").eq("catalog_item_id", itemId);
  const keep = new Set(rows.map(r => r.id).filter(Boolean) as string[]);
  const removed = (existing || []).map((e: any) => e.id).filter((id: string) => !keep.has(id));
  if (removed.length) {
    const del = await supabase.from("medico_item_variants").delete().in("id", removed);
    if (del.error) return del;
  }
  for (const [idx, r] of rows.entries()) {
    if (!r.id) continue;
    const variantId = r.id;
    const res = await withColumnFallback([toPayload(storeId, itemId, r, idx)], p =>
      supabase.from("medico_item_variants").update(p[0] as never).eq("id", variantId));
    if (res.error) return res;
  }
  const fresh = rows.map((r, idx) => (r.id ? null : toPayload(storeId, itemId, r, idx))).filter(Boolean) as Record<string, unknown>[];
  if (fresh.length) {
    const res = await withColumnFallback(fresh, p => supabase.from("medico_item_variants").insert(p as never));
    if (res.error) return res;
  }
  return { error: null };
}
