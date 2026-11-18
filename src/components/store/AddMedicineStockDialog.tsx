import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertTriangle, Plus } from "lucide-react";
import { packagingFromRow, toBaseUnits, type StockEntryMode } from "@/lib/medicine-packaging";
import { planStockReceipt, type StockReceipt } from "@/lib/medicine-restock";
import { receiveMedicineStock } from "@/lib/medicine-stock-service";
import { daysUntilExpiry } from "@/lib/inventory-expiry";
import { useCurrency } from "@/hooks/useCurrency";

export function AddMedicineStockDialog({ storeId, item, onClose, onDone }: { storeId: string; item: Record<string, any>; onClose: () => void; onDone: () => void }) {
  const currency = useCurrency(storeId);
  const packing = packagingFromRow(item.packaging ?? item);
  const [number, setNumber] = useState(""); const [expiry, setExpiry] = useState(""); const [mfg, setMfg] = useState("");
  const [quantity, setQuantity] = useState(""); const [mode, setMode] = useState<StockEntryMode>(packing.units_per_pack > 1 ? "pack" : "loose");
  const [mrp, setMrp] = useState(String(item.price ?? "")); const [cost, setCost] = useState(""); const [supplier, setSupplier] = useState("");
  const [quarantine, setQuarantine] = useState(false); const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const [requestId] = useState(() => crypto.randomUUID());
  const units = toBaseUnits(Number(quantity), mode, packing);
  const priceUnits = mode === "loose" ? 1 : mode === "box" ? packing.units_per_pack * (packing.packs_per_box ?? 1) : packing.units_per_pack;
  const expired = expiry && (daysUntilExpiry(expiry) ?? 0) < 0;
  const changed = () => { setConfirm(false); setError(""); };
  async function save() {
    if (busy) return;
    if (quantity === "" || !Number.isSafeInteger(Number(quantity)) || Number(quantity) <= 0 || mrp === "") { setError("Enter a positive whole quantity and MRP."); return; }
    const receipt: StockReceipt = { request_id: requestId, batch_number: number, expiry_date: expiry, manufacture_date: mfg || null, quantity: units, mrp: Number(mrp), price_units: priceUnits, purchase_rate: cost === "" ? null : Number(cost), supplier, quarantine, confirm_conflict: confirm };
    try {
      const plan = planStockReceipt({ ...item.packaging, ...item }, receipt);
      if (plan.conflict) { setError(plan.conflict); setConfirm(true); return; }
      setBusy(true); await receiveMedicineStock(storeId, item.id, receipt); onDone(); onClose();
    } catch (e) { setError(e instanceof Error ? e.message : "Stock could not be saved."); } finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={v => { if (!v && !busy) onClose(); }}><DialogContent className="w-[calc(100%-2rem)] max-w-xl max-h-[90dvh] overflow-y-auto" onInteractOutside={e => { if (busy) e.preventDefault(); }} onEscapeKeyDown={e => { if (busy) e.preventDefault(); }}><DialogHeader><DialogTitle>Add Stock · {item.name}</DialogTitle><DialogDescription>{packing.units_per_pack} {packing.base_unit} per {packing.pack_unit}</DialogDescription></DialogHeader>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" onChange={changed}>
      <div className="space-y-2"><Label htmlFor="receipt-batch">Batch Number *</Label><Input id="receipt-batch" value={number} onChange={e => setNumber(e.target.value)} autoFocus required /></div>
      <div className="space-y-2"><Label htmlFor="receipt-expiry">Expiry Date *</Label><Input id="receipt-expiry" type="date" value={expiry} onChange={e => setExpiry(e.target.value)} required /></div>
      <div className="space-y-2"><Label htmlFor="receipt-mfg">MFG Date</Label><Input id="receipt-mfg" type="date" value={mfg} onChange={e => setMfg(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="receipt-quantity">Quantity *</Label><Input id="receipt-quantity" type="number" min="1" step="1" value={quantity} onChange={e => setQuantity(e.target.value)} required /></div>
      <div className="space-y-2"><Label>Quantity / price unit</Label><Select value={mode} onValueChange={v => { setMode(v as StockEntryMode); setMrp(""); setCost(""); changed(); }}><SelectTrigger aria-label="Receipt unit"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="loose">{packing.base_unit}</SelectItem>{packing.units_per_pack > 1 && <SelectItem value="pack">{packing.pack_unit} of {packing.units_per_pack}</SelectItem>}{packing.packs_per_box && <SelectItem value="box">Box of {packing.packs_per_box} {packing.pack_unit}s</SelectItem>}</SelectContent></Select></div>
      <div className="space-y-2"><Label htmlFor="receipt-mrp">MRP per {mode === "loose" ? packing.base_unit : mode === "box" ? "Box" : packing.pack_unit} ({currency}) *</Label><Input id="receipt-mrp" type="number" min="0" step="0.01" value={mrp} onChange={e => setMrp(e.target.value)} required /></div>
      <div className="space-y-2"><Label htmlFor="receipt-cost">Purchase Rate · same unit ({currency})</Label><Input id="receipt-cost" type="number" min="0" step="0.01" value={cost} onChange={e => setCost(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="receipt-supplier">Supplier</Label><Input id="receipt-supplier" value={supplier} onChange={e => setSupplier(e.target.value)} maxLength={120} /></div>
    </div>
    <p className="text-sm text-muted-foreground">Incoming: {units} {packing.base_unit}s · {currency}{mrp === "" ? "—" : (Number(mrp) / priceUnits).toFixed(2)} per {packing.base_unit}</p>
    {expired && <Label className="flex gap-2 items-center text-destructive"><Checkbox checked={quarantine} onCheckedChange={v => { setQuarantine(v === true); changed(); }} /> Receive expired stock into quarantine only</Label>}
    {error && <div role="alert" className="text-sm text-destructive flex gap-2"><AlertTriangle className="h-4 w-4 shrink-0" />{error}</div>}
    <DialogFooter><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button disabled={busy} onClick={save}><Plus className="h-4 w-4 mr-2" />{busy ? "Saving…" : confirm ? "Confirm Separate Lot" : "Add Stock"}</Button></DialogFooter>
  </DialogContent></Dialog>;
}