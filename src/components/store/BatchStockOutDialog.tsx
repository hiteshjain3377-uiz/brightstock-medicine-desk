import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { stockOutBatches } from "@/lib/batch-stock-out";
import type { BatchAlert } from "@/lib/medicine-batches";
import { useToast } from "@/hooks/use-toast";

export function BatchStockOutDialog({ storeId, batches, onClose, onDone }: { storeId: string; batches: BatchAlert[]; onClose: () => void; onDone: () => void }) {
  const [quantities, setQuantities] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [supplier, setSupplier] = useState("");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  useEffect(() => { setQuantities(batches.map(b => String(b.qty))); setReason(batches.every(b => b.days < 0) ? "Expired" : ""); setNote(""); setSupplier(""); }, [batches]);
  const valid = batches.length > 0 && batches.every((b, i) => Number.isInteger(Number(quantities[i])) && Number(quantities[i]) > 0 && Number(quantities[i]) <= b.qty);
  const save = async () => {
    setSaving(true);
    try { await stockOutBatches(storeId, batches.map((b, i) => ({ item_id: b.itemId, batch_id: b.batchId, quantity: Number(quantities[i]) })), reason, note, supplier); toast({ title: "Batch stock-out recorded" }); onDone(); onClose(); }
    catch (error) { toast({ title: "Stock-out not saved", description: (error as Error).message, variant: "destructive" }); }
    finally { setSaving(false); }
  };
  return <Dialog open={batches.length > 0} onOpenChange={open => { if (!open && !saving) onClose(); }}><DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
    <DialogHeader><DialogTitle>Batch Stock Out</DialogTitle></DialogHeader>
    <div className="space-y-4">{batches.map((b, i) => <div key={`${b.itemId}:${b.batchId}`} className="space-y-1"><Label htmlFor={`remove-batch-${i}`}>{b.name} · {b.batch_number} · {b.qty} remaining</Label><Input id={`remove-batch-${i}`} aria-label={`Quantity to remove from ${b.batch_number}`} type="number" min="1" max={b.qty} step="1" value={quantities[i] || ""} onChange={e => setQuantities(q => q.map((v, j) => i === j ? e.target.value : v))} /></div>)}
      <Label>Reason *</Label><Select value={reason} onValueChange={setReason}><SelectTrigger aria-label="Batch stock-out reason"><SelectValue placeholder="Select reason" /></SelectTrigger><SelectContent>{["Return", "Expired", "Damaged", "Lost / Stolen", "Other"].map(r => <SelectItem key={r} value={r}>{r === "Return" ? "Return to distributor" : r === "Expired" ? "Expired — write-off / destroy" : r}</SelectItem>)}</SelectContent></Select>
      {reason === "Return" && <div><Label htmlFor="batch-supplier">Supplier *</Label><Input id="batch-supplier" value={supplier} onChange={e => setSupplier(e.target.value)} maxLength={120} /></div>}
      <Label htmlFor="batch-note">Note{reason === "Other" ? " *" : ""}</Label><Textarea id="batch-note" value={note} onChange={e => setNote(e.target.value)} maxLength={300} />
    </div><DialogFooter><Button variant="outline" disabled={saving} onClick={onClose}>Cancel</Button><Button variant="destructive" disabled={saving || !valid || !reason || (reason === "Other" && !note.trim()) || (reason === "Return" && !supplier.trim())} onClick={save}>{saving ? "Saving…" : "Confirm Stock Out"}</Button></DialogFooter>
  </DialogContent></Dialog>;
}