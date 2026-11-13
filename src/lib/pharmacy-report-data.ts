import { supabase } from "./supabase";
import { PHARMACY_SALE_STATUSES, type PharmacyOrder, type PharmacyItem } from "./pharmacy-reports";

/** Page every read; partial sales history must never imply unsold stock. */
async function allPages(query: () => any): Promise<any[]> {
  const rows: any[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await query().range(from, from + 499);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 500) return rows;
  }
}

export async function fetchPharmacyOrders(storeId: string, from?: Date, to?: Date): Promise<PharmacyOrder[]> {
  const orders = await allPages(() => {
    let query = (supabase.from("medico_orders") as any).select("id, status, created_at, total_amount")
      .eq("store_id", storeId).in("status", PHARMACY_SALE_STATUSES).order("id");
    if (from) query = query.gte("created_at", from.toISOString());
    if (to) query = query.lte("created_at", to.toISOString());
    return query;
  });
  const grouped = new Map<string, any[]>();
  for (let i = 0; i < orders.length; i += 100) {
    const ids = orders.slice(i, i + 100).map(order => order.id);
    const lines = await allPages(() => (supabase.from("medico_order_items") as any).select("*").in("order_id", ids).order("id"));
    lines.forEach(line => { const group = grouped.get(line.order_id) ?? []; group.push(line); grouped.set(line.order_id, group); });
  }
  return orders.map(order => ({ ...order, medico_order_items: grouped.get(order.id) ?? [] }));
}

export async function fetchManufacturerCatalog(storeId: string): Promise<PharmacyItem[]> {
  const items = await allPages(() => (supabase.from("medico_catalog_items") as any).select("*").eq("store_id", storeId).order("id"));
  // Independent optional reads keep older hosts usable without losing legacy brands.
  for (const field of ["manufacturer", "brand"]) {
    try {
      const extras = await allPages(() => (supabase.from("medico_catalog_items") as any).select(`id, ${field}`).eq("store_id", storeId).order("id"));
      const values = new Map(extras.map(row => [row.id, row[field]]));
      items.forEach(item => { item[field] = values.get(item.id); });
    } catch (error: any) {
      if (!["42703", "PGRST204"].includes(error?.code)) throw error;
    }
  }
  return items;
}