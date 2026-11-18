import { batchesFromRow, batchPayload, isActiveBatch, sortFefo, type MedicineBatch } from "./medicine-batches";
import { daysUntilExpiry } from "./inventory-expiry";

export interface StockReceipt {
  request_id: string; batch_number: string; expiry_date: string; manufacture_date?: string | null;
  quantity: number; mrp: number; price_units: number; purchase_rate?: number | null; supplier?: string;
  confirm_conflict?: boolean; quarantine?: boolean;
}
export const normalizedBatchNumber = (value: string) => value.trim().toUpperCase();
export function validateStockReceipt(r: StockReceipt) {
  if (!normalizedBatchNumber(r.batch_number)) return "Batch Number is required.";
  const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
  if (!validDate(r.expiry_date)) return "A valid Expiry Date is required.";
  if (r.manufacture_date && (!validDate(r.manufacture_date) || r.manufacture_date > r.expiry_date)) return "MFG Date cannot be later than Expiry Date.";
  if (!Number.isSafeInteger(r.quantity) || r.quantity <= 0) return "Quantity must be a positive whole number of base units.";
  if (!Number.isFinite(r.mrp) || r.mrp < 0 || !Number.isSafeInteger(r.price_units) || r.price_units < 1) return "Enter a valid MRP and price unit.";
  if (r.purchase_rate != null && (!Number.isFinite(r.purchase_rate) || r.purchase_rate < 0)) return "Purchase Rate cannot be negative.";
  if ((daysUntilExpiry(r.expiry_date) ?? 0) < 0 && !r.quarantine) return "Expired stock must be explicitly received into quarantine.";
  return null;
}
export function planStockReceipt(row: Record<string, any>, r: StockReceipt) {
  const error = validateStockReceipt(r); if (error) throw new Error(error);
  const batches = batchesFromRow(row);
  if (row.stock != null && (!Number.isSafeInteger(Number(row.stock)) || Number(row.stock) < 0)) throw new Error("Existing stock must contain whole base units.");
  if (batches.length && batches.reduce((sum, b) => sum + b.qty, 0) !== Number(row.stock ?? batches.reduce((sum, b) => sum + b.qty, 0))) throw new Error("Stock and batches do not reconcile. Review before restocking.");
  if (!batches.length && Number(row.stock) > 0) batches.push({ id: `item:${row.id}`, batch_number: row.batch_number || "Legacy opening", expiry_date: row.expiry_date || null, qty: Number(row.stock), mrp: Number(row.price), price_units: Number(row.units_per_pack ?? 1), legacy_price: true });
  const number = normalizedBatchNumber(r.batch_number);
  const same = batches.filter(b => normalizedBatchNumber(b.batch_number) === number);
  const status = r.quarantine ? "quarantined" : "active";
  const match = same.find(b => b.expiry_date === r.expiry_date && (b.mrp ?? Number(row.price)) === r.mrp && (b.price_units ?? Number(row.units_per_pack ?? 1)) === r.price_units && (b.status ?? "active") === status);
  const conflict = same.some(b => b.expiry_date !== r.expiry_date) ? "This batch number already has a different expiry date. Correct the date or confirm a separate lot." : same.length && !match ? "This batch has a different MRP or status. Confirm a separate lot; existing stock will keep its price." : null;
  if (conflict && !r.confirm_conflict) return { conflict, payload: null, batch: null };
  const incoming: MedicineBatch = { id: `receipt:${r.request_id}`, batch_number: number, expiry_date: r.expiry_date, manufacture_date: r.manufacture_date || null, qty: r.quantity, mrp: r.mrp, price_units: r.price_units, purchase_rate: r.purchase_rate ?? null, supplier: r.supplier?.trim() || null, status };
  const batch = match ? { ...match, qty: match.qty + r.quantity } : incoming;
  const next = match ? batches.map(b => b.id === match.id ? batch : b) : [...batches, incoming];
  return { conflict: null, payload: batchPayload(next), batch };
}

/** Allocation preview only: authoritative transactions must revalidate before payment. */
export function allocatePricedBatches(row: Record<string, any>, units: number, sealedSize = 1) {
  if (!Number.isSafeInteger(units) || units <= 0 || !Number.isSafeInteger(sealedSize) || sealedSize < 1 || units % sealedSize) throw new Error("Invalid whole-unit sale quantity.");
  let left = units;
  const allocations: { batch: MedicineBatch; units: number; unitPrice: number }[] = [];
  for (const batch of sortFefo(batchesFromRow(row))) {
    if (!isActiveBatch(batch) || (daysUntilExpiry(batch.expiry_date) ?? 0) < 0) continue;
    const available = Math.floor(batch.qty / sealedSize) * sealedSize;
    const take = Math.min(left, available); if (!take) continue;
    allocations.push({ batch, units: take, unitPrice: (batch.mrp ?? Number(row.price)) / Math.max(1, batch.price_units ?? Number(row.units_per_pack ?? 1)) });
    left -= take; if (!left) break;
  }
  return { allocations, shortfall: left };
}