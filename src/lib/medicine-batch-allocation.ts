import { batchesFromRow, isActiveBatch } from "./medicine-batches";
import { daysUntilExpiry } from "./inventory-expiry";
export function validateSavedBatchAllocation(item: Record<string, any>, allocation: Record<string, any>) {
  const batch = batchesFromRow(item).find(b => b.id === allocation.batch_id);
  if (!batch || !Number.isSafeInteger(allocation.qty) || allocation.qty <= 0 || allocation.qty > batch.qty) return "Batch stock changed; review this bill.";
  if (!isActiveBatch(batch) || (daysUntilExpiry(batch.expiry_date) ?? 0) < 0) return "This batch is no longer sellable.";
  if ((batch.mrp ?? item.price) !== allocation.mrp || (batch.price_units ?? item.units_per_pack ?? 1) !== allocation.price_units) return "Batch MRP changed; refresh and confirm this bill.";
  return null;
}