import { lineBillRevenue } from "./report-calculations";

export const PHARMACY_SALE_STATUSES = ["accepted", "preparing", "packing", "ready", "completed", "delivered"];
export interface PharmacyItem {
  id: string; name: string; manufacturer?: string | null; brand?: string | null;
  rack_location?: string | null; stock?: number | null; created_at?: string | null;
}
export interface PharmacyLine {
  catalog_item_id?: string | null; quantity?: number; total_price?: number | string | null;
  total?: number | string | null;
}
export interface PharmacyOrder {
  id: string; status: string; created_at: string; total_amount?: number | string | null;
  medico_order_items: PharmacyLine[];
}

export function manufacturerSales(items: PharmacyItem[], orders: PharmacyOrder[]) {
  const catalog = new Map(items.map(item => [item.id, item]));
  const groups = new Map<string, { name: string; revenue: number; bills: Set<string> }>();
  for (const order of orders) {
    if (!PHARMACY_SALE_STATUSES.includes(order.status)) continue;
    const lines = order.medico_order_items.map(line => ({ ...line, total_price: line.total_price ?? line.total }));
    for (const line of lines) {
      const item = catalog.get(line.catalog_item_id ?? "");
      const name = item?.manufacturer?.trim() || item?.brand?.trim() || "Unassigned";
      const key = name.toLowerCase();
      const group = groups.get(key) ?? { name, revenue: 0, bills: new Set<string>() };
      group.revenue += lineBillRevenue({ ...order, medico_order_items: lines }, line);
      group.bills.add(order.id);
      groups.set(key, group);
    }
  }
  const total = [...groups.values()].reduce((sum, group) => sum + group.revenue, 0);
  return [...groups.values()].map(group => ({ name: group.name, revenue: group.revenue, bills: group.bills.size,
    share: total > 0 ? group.revenue / total * 100 : 0 })).sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name));
}

export function slowMovingStock(items: PharmacyItem[], orders: PharmacyOrder[], days: 30 | 60 | 90, now = new Date()) {
  const lastSales = new Map<string, number>();
  for (const order of orders) {
    const date = Date.parse(order.created_at);
    if (!PHARMACY_SALE_STATUSES.includes(order.status) || !Number.isFinite(date) || date > now.getTime()) continue;
    for (const line of order.medico_order_items) {
      if (!line.catalog_item_id || !Number.isFinite(Number(line.quantity)) || Number(line.quantity) <= 0) continue;
      lastSales.set(line.catalog_item_id, Math.max(lastSales.get(line.catalog_item_id) ?? 0, date));
    }
  }
  return items.flatMap(item => {
    if (item.stock == null || item.stock <= 0) return [];
    const lastSale = lastSales.get(item.id);
    const start = lastSale ?? Date.parse(item.created_at ?? "");
    if (!Number.isFinite(start)) return [];
    const inactiveDays = Math.floor((now.getTime() - start) / 86_400_000);
    if (inactiveDays < days) return [];
    return [{ ...item, inactiveDays, lastSale: lastSale ? new Date(lastSale).toISOString() : null }];
  }).sort((a, b) => b.inactiveDays - a.inactiveDays || a.name.localeCompare(b.name));
}