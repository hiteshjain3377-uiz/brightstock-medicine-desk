import { batchesFromRow, batchPayload, isActiveBatch, type MedicineBatch } from './medicine-batches';
import { daysUntilExpiry } from './inventory-expiry';
import { getIstDateString } from './business-day';
import type { StockMovement } from './medicine-stock-service';
export type DailyCloseKind = 'carry' | 'return' | 'waste' | 'adjust';
export interface DailyCloseRow { item_id: string; batch_id: string; expected_remaining: number; kind: DailyCloseKind; quantity: number; note: string; supplier?: string }
export interface DailyEnrollment { item_id: string; name: string; enrolled_at: string; batches: MedicineBatch[] }
export interface DailyCloseEvent extends DailyCloseRow { id: string; created_at: string; movement_id?: string }
export interface DailyFreshState { enabled: boolean; enrollments: DailyEnrollment[]; events: DailyCloseEvent[]; movements: StockMovement[]; setup_required?: boolean }
export const emptyDailyFreshState = (): DailyFreshState => ({ enabled: false, enrollments: [], events: [], movements: [] });
export const dailyCloseReason = (kind: DailyCloseKind) => ({ carry: 'Usable stock carried forward', return: 'Supplier return', waste: 'Daily stock waste', adjust: 'Physical count correction' }[kind]);
export function planDailyClose(item: Record<string, any>, row: DailyCloseRow) {
  const batches = batchesFromRow(item), batch = batches.find(b => b.id === row.batch_id);
  if (!batch || batch.qty !== row.expected_remaining) throw new Error('Batch stock changed. Refresh and review the count.');
  if (Number(item.stock) !== batches.reduce((n,b) => n+b.qty,0)) throw new Error('Batch stock does not reconcile. Review inventory first.');
  if (!row.note.trim()) throw new Error('A reason is required.');
  if (!Number.isSafeInteger(Number(item.stock)) || !Number.isSafeInteger(Number(item.stock)+row.quantity)) throw new Error('Enter a whole number of base units within the stock limit.');
  if (!Number.isSafeInteger(row.quantity)) throw new Error('Enter a whole number of base units.');
  if (row.kind === 'carry') { if (row.quantity !== 0 || batch.qty <= 0 || !isActiveBatch(batch) || (daysUntilExpiry(batch.expiry_date) ?? -1) < 0) throw new Error('Only usable, unexpired stock can be carried forward.'); }
  else if (row.kind === 'adjust') { if (row.quantity === 0 || batch.qty + row.quantity < 0) throw new Error('Enter a non-zero signed correction within the batch stock.'); }
  else if (row.kind === 'return' || row.kind === 'waste') { if (row.quantity <= 0 || row.quantity > batch.qty) throw new Error('Removal exceeds remaining batch stock.'); if (row.kind === 'return' && !row.supplier?.trim()) throw new Error('Supplier is required for a return.'); }
  else throw new Error('Choose a valid daily close action.');
  const delta = row.kind === 'carry' ? 0 : row.kind === 'adjust' ? row.quantity : -row.quantity;
  const next = batches.map(b => b.id === batch.id ? { ...b, qty: b.qty + delta } : b);
  return { batch, delta, payload: { ...batchPayload(next), is_available: Number(item.stock) + delta > 0 && item.is_available } };
}
/** Starts at an explicit opening snapshot; never invents stock history before enrollment. */
export function dailyFreshReport(state: DailyFreshState, items: Record<string, any>[], start: string, end: string, now = new Date().toISOString()) {
  const startMs=Date.parse(start),asOfMs=Math.min(Date.parse(end),Date.parse(now));
  const asOf = new Date(asOfMs).toISOString();
  return state.enrollments.flatMap(enrollment => {
    const enrolledMs=Date.parse(enrollment.enrolled_at);
    if (enrolledMs >= asOfMs) return [];
    const item = items.find(i => i.id === enrollment.item_id);
    const known = new Map(enrollment.batches.map(b => [b.id,b]));
    for (const b of batchesFromRow(item)) if (!known.has(b.id)) known.set(b.id, { ...b, qty: 0 });
    for (const m of state.movements.filter(m => m.catalog_item_id === enrollment.item_id)) if (!known.has(m.batch_id)) known.set(m.batch_id,{ id:m.batch_id, batch_number:m.batch_number, expiry_date:null, qty:0 });
    return [...known.values()].map(batch => {
      const moves = state.movements.filter(m => m.catalog_item_id === enrollment.item_id && m.batch_id === batch.id && Date.parse(m.created_at) > enrolledMs && Date.parse(m.created_at) < asOfMs);
      const opening = enrolledMs < startMs ? batch.qty + moves.filter(m => Date.parse(m.created_at) < startMs).reduce((n,m) => n+Number(m.quantity),0) : 0;
      const day = moves.filter(m => Date.parse(m.created_at) >= startMs);
      const sum = (type:string) => day.filter(m => m.movement_type === type).reduce((n,m) => n+Number(m.quantity),0);
      const closes = state.events.filter(e => e.item_id===enrollment.item_id && e.batch_id===batch.id && Date.parse(e.created_at)>=startMs && Date.parse(e.created_at)<asOfMs);
      const received = sum('purchase') + sum('opening');
      const enrolled = enrolledMs >= startMs ? batch.qty : 0;
      const closing = opening + enrolled + day.reduce((n,m) => n+Number(m.quantity),0);
      const waste = closes.filter(e => e.kind==='waste').reduce((n,e) => n+e.quantity,0);
      const closeMovementIds = new Set(closes.map(e => e.movement_id || e.id));
      const wasteIds = new Set(closes.filter(e => e.kind==='waste').map(e => e.movement_id || e.id));
      const wasteMoves = day.filter(m => m.movement_type==='daily-waste' || wasteIds.has(m.id));
      const wasteCost = wasteMoves.every(m => m.purchase_rate != null && ((m as any).price_units != null || batch.price_units != null)) ? wasteMoves.reduce((n,m) => n+Math.abs(m.quantity)*Number(m.purchase_rate)/Math.max(1,Number((m as any).price_units ?? batch.price_units)||1),0) : null;
      const current = batchesFromRow(item).find(b => b.id===batch.id);
      return { Medicine: enrollment.name, Batch: batch.batch_number, 'Expiry Date': current?.expiry_date ?? batch.expiry_date ?? '', Opening: opening, 'Opening enrolled': enrolled, Received: received, Sold: Math.max(0,-sum('sale')), Returned: closes.filter(e=>e.kind==='return').reduce((n,e)=>n+e.quantity,0), Waste: waste, Correction: sum('daily-adjust'), 'Other stock out': Math.max(0,-day.filter(m=>m.movement_type==='stock-out' && !closeMovementIds.has(m.id)).reduce((n,m)=>n+m.quantity,0)), Closing: closing, Sellable: current && isActiveBatch(current) && current.expiry_date && current.expiry_date>=getIstDateString(new Date(asOf)) ? Math.max(0,closing) : 0, 'Waste cost': wasteCost ?? 'Cost not recorded', 'Tracked since': enrollment.enrolled_at };
    }).filter(r => r.Opening || r['Opening enrolled'] || r.Received || r.Sold || r.Returned || r.Waste || r.Correction || r['Other stock out'] || r.Closing);
  });
}
