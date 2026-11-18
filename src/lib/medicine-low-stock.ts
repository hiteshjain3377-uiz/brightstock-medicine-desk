import { batchesFromRow, isActiveBatch } from "./medicine-batches";
import { daysUntilExpiry } from "./inventory-expiry";
import { packagingFromRow, toBaseUnits, unitLabel, type StockEntryMode } from "./medicine-packaging";

export type MinimumStockUnit = StockEntryMode;
export interface StockDefault { quantity: number; unit: MinimumStockUnit }
export function minimumStockError(value: string): string | null {
  return value !== "" && (!Number.isFinite(Number(value)) || Number(value) < 0 || !Number.isInteger(Number(value)))
    ? "Minimum stock must be a whole number of zero or more" : null;
}
export function sellableMedicineStock(row: Record<string, any>): number | null {
  if (row.stock == null) return null;
  if (row.quarantined === true || row.is_quarantined === true) return 0;
  const batches = batchesFromRow(row);
  if (!batches.length) return Math.max(0, Number(row.stock) || 0);
  // Preserve quarantine flags from hosts that already carry them without inventing a quarantine workflow.
  const raw = Array.isArray(row.medicine_batches) ? row.medicine_batches : [];
  return Math.min(Math.max(0, Number(row.stock) || 0), batches.reduce((sum, batch) => {
    const source = raw.find((b: any) => String(b.id) === batch.id);
    const expired = (daysUntilExpiry(batch.expiry_date) ?? 0) < 0;
    return expired || !isActiveBatch(batch) || source?.quarantined === true || source?.is_quarantined === true ? sum : sum + batch.qty;
  }, 0));
}
export function medicineStockStatus(row: Record<string, any>, fallback: StockDefault) {
  const p = packagingFromRow(row.packaging ?? row);
  const hasMinimum = row.minimum_stock != null && row.minimum_stock !== "" && Number.isFinite(Number(row.minimum_stock));
  const quantity = Math.max(0, hasMinimum ? Number(row.minimum_stock) : fallback.quantity);
  const selected = hasMinimum ? row.minimum_stock_unit : fallback.unit;
  const unit: MinimumStockUnit = selected === "pack" || selected === "box" ? selected : "loose";
  const threshold = toBaseUnits(quantity, unit, p);
  const stock = sellableMedicineStock(row);
  const factor = toBaseUnits(1, unit, p);
  const label = unit === "box" ? "Box" : unit === "pack" ? p.pack_unit : p.base_unit;
  const remaining = stock == null ? null : Math.round(stock / factor * 100) / 100;
  return { stock, threshold, quantity, unit, remaining,
    stockLabel: remaining == null ? "Unlimited" : `${remaining} ${unitLabel(label, remaining)}`,
    minimumLabel: `${quantity} ${unitLabel(label, quantity)}`,
    inherited: !hasMinimum,
    state: stock == null || stock > threshold ? "in" : stock <= 0 ? "out" : "low" };
}
export const canEnableMedicine = (row: Record<string, any>) => {
  const stock = sellableMedicineStock(row);
  return stock == null || stock > 0;
};