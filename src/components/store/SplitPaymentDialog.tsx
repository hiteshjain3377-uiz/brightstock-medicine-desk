import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SplitPaymentFields } from "./SplitPaymentFields";
import { emptySplitDraft, validateSplitPayment } from "@/lib/split-payment";
import { settleSplitPayment } from "@/lib/split-payment-service";
import { blockAppRefresh } from "@/lib/app-update";

interface SplitOrder { id: string; total_amount: number; order_number?: string | null }

export function SplitPaymentDialog({ order, storeId, counterName = null, currencySymbol, onClose, onSuccess }: { order: SplitOrder | null; storeId: string; counterName?: string | null; currencySymbol: string; onClose: () => void; onSuccess: (saved: any) => void }) {
  const [draft, setDraft] = useState(emptySplitDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Keep an unfinished split draft safe from installed-app refreshes.
  useEffect(() => { setDraft(emptySplitDraft()); setError(""); if (order) return blockAppRefresh(); }, [order]);
  const total = Number(order?.total_amount || 0);
  let valid = false;
  try { if (order) { validateSplitPayment(total, draft); valid = true; } } catch { valid = false; }
  const submit = async () => {
    if (!order || busy) return;
    setBusy(true); setError("");
    try {
      const allocation = validateSplitPayment(total, draft);
      const saved = await settleSplitPayment(storeId, order.id, total, allocation, counterName);
      onSuccess(saved);
      onClose();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not record payment."); }
    finally { setBusy(false); }
  };
  return <Dialog open={!!order} onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
      <DialogHeader><DialogTitle>Split Payment</DialogTitle><DialogDescription>{order?.order_number ? `Order ${order.order_number}` : "Collect this bill with Cash, UPI and Card"}</DialogDescription></DialogHeader>
      <SplitPaymentFields total={total} value={draft} onChange={setDraft} currencySymbol={currencySymbol} disabled={busy} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <DialogFooter className="gap-2"><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={submit} disabled={!valid || busy}>{busy ? "Recording…" : "Confirm Payment"}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
