import { batchesFromRow, isActiveBatch, sortFefo, type MedicineBatch } from "./medicine-batches";
import { daysUntilExpiry } from "./inventory-expiry";
import { hasPackaging, packagingFromRow, packOptionsFromRow, resolveSellChoice } from "./medicine-packaging";
import { round2 } from "./money";

export interface BatchCartLine {
  id: string; catalogItem: Record<string, any> | null; variant?: unknown; quantity: number;
  modifiers: { name: string; price: number }[]; totalPrice: number; sellMode?: string;
  bargainUnitPrice?: number; batchSnapshot?: MedicineBatch; batchRegularPrice?: number; batchShortfall?: boolean;
}
/** Reallocate the entire cart so lines cannot reserve the same batch twice. */
export function priceMedicineCart<T extends BatchCartLine>(lines: T[]): (T & BatchCartLine)[] {
  const remaining = new Map<string, number>(); const result: (T & BatchCartLine)[] = [];
  for (const line of lines) {
    const item = line.catalogItem;
    const saved = item ? batchesFromRow(item) : [];
    // Activate only for explicit new batch prices; legacy pricing remains unchanged.
    if (!item || line.variant || !saved.some(b => b.mrp != null)) { result.push(line); continue; }
    const packing = hasPackaging(item) ? packagingFromRow(item) : null;
    const choice = packing ? resolveSellChoice(line.sellMode, item.price, packing, packOptionsFromRow(item)) : { units: 1, price: item.price };
    let left = line.quantity;
    for (const b of sortFefo(saved)) {
      if (!isActiveBatch(b) || (daysUntilExpiry(b.expiry_date) ?? 0) < 0) continue;
      const key = `${item.id}:${b.id}`;
      const available = remaining.get(key) ?? b.qty;
      const take = Math.min(left, Math.floor(available / choice.units)); if (!take) continue;
      const alt = line.sellMode?.startsWith("alt:") ? packOptionsFromRow({ pack_options: b.pack_options }).find(o => o.units === choice.units) : null;
      // Existing extra-pack prices remain authoritative unless this batch explicitly overrides them.
      const batchPrice = alt?.price ?? (line.sellMode?.startsWith("alt:") ? choice.price : (b.mrp ?? item.price) / Math.max(1, b.price_units ?? item.units_per_pack ?? 1) * choice.units);
      const regular = round2(batchPrice + line.modifiers.reduce((sum, m) => sum + m.price, 0));
      const id = line.batchSnapshot?.id === b.id ? line.id : `${line.id.split("::batch:")[0]}::batch:${b.id}`;
      result.push({ ...line, id, quantity: take, batchSnapshot: { ...b, mrp: b.mrp ?? item.price, price_units: b.price_units ?? item.units_per_pack ?? 1 }, batchRegularPrice: regular, batchShortfall: false, totalPrice: round2(take * (line.bargainUnitPrice ?? regular)) });
      remaining.set(key, available - take * choice.units); left -= take; if (!left) break;
    }
    if (left) result.push({ ...line, id: `${line.id}::shortfall`, quantity: left, batchShortfall: true, totalPrice: round2(left * (line.bargainUnitPrice ?? line.batchRegularPrice ?? choice.price)) });
  }
  return result;
}