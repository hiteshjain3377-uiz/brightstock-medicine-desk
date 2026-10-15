import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PackageMinus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { insertRow, updateRow } from "@/lib/offline/writes";
import { STOCK_OUT_REASONS } from "@/lib/inventory-expiry";
import { supabase } from "@/lib/supabase";

export interface StockOutTarget {
  id: string;
  name: string;
  stock: number | null;
  price: number;
  is_available: boolean;
  expired?: boolean;
}

interface Props {
  storeId: string;
  item: StockOutTarget | null;
  onClose: () => void;
  onDone: (itemId: string, newStock: number, available: boolean) => void;
}

const byKey = (storeId: string) => `salezy:stockout-by:${storeId}`;

export function StockOutDialog({ storeId, item, onClose, onDone }: Props) {
  const { toast } = useToast();
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [by, setBy] = useState("");
  const [saving, setSaving] = useState(false);
  const [unitCost, setUnitCost] = useState<number | null>(null);
  const [vendors, setVendors] = useState<{ id: string; name: string }[]>([]);
  const [vendorId, setVendorId] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundStatus, setRefundStatus] = useState("Received");
  const [refundMode, setRefundMode] = useState("Cash");

  useEffect(() => {
    if (!item) return;
    setQty(String(Math.max(item.stock ?? 0, 0)));
    setReason(item.expired ? "Expired" : "");
    setNote("");
    try { setBy(localStorage.getItem(byKey(storeId)) || ""); } catch { setBy(""); }
    setUnitCost(null); setVendorId(""); setRefundAmount(""); setRefundStatus("Received"); setRefundMode("Cash");
    let alive = true;
    (async () => {
      try {
        const { data, error } = await (supabase as any).from("salezy_catalog_items").select("cost_price").eq("id", item.id).maybeSingle();
        const c = !error && data && data.cost_price != null && Number(data.cost_price) > 0 ? Number(data.cost_price) : null;
        if (alive) setUnitCost(c);
      } catch { /* offline or no column */ }
      try {
        const { data, error } = await (supabase as any).from("salezy_expenses_vendors").select("id, name").eq("store_id", storeId).order("name");
        if (alive) setVendors(!error && Array.isArray(data) ? data : []);
      } catch { if (alive) setVendors([]); }
    })();
    return () => { alive = false; };
  }, [item, storeId]);

  const isReturn = reason === "Return";
  useEffect(() => {
    if (!isReturn) return;
    const qn = parseInt(qty);
    if (Number.isFinite(qn) && qn > 0) setRefundAmount(String(((unitCost ?? item?.price ?? 0) * qn).toFixed(2)));
  }, [isReturn, qty, unitCost, item]);

  const current = Math.max(item?.stock ?? 0, 0);
  const q = parseInt(qty);
  const qtyValid = Number.isFinite(q) && q > 0 && q <= current;
  const noteNeeded = reason === "Other" && !note.trim();
  const canSave = !!item && qtyValid && !!reason && !noteNeeded && !saving;

  const handleSave = async () => {
    if (!item || !canSave) return;
    setSaving(true);
    const newStock = current - q;
    const available = newStock > 0 ? item.is_available : false;
    try {
      const upd = await updateRow(
        storeId,
        "catalog_items",
        item.id,
        newStock > 0 ? { stock: newStock } : { stock: newStock, is_available: false },
        { label: `Stock out · ${item.name}` },
      );
      if (upd.error) throw new Error(upd.error);
      const vendor = vendors.find((v) => v.id === vendorId);
      const extra: Record<string, unknown> = { unit_cost: unitCost };
      if (isReturn) {
        Object.assign(extra, {
          return_type: "supplier",
          refund_amount: Number(refundAmount) || 0,
          refund_status: refundStatus,
          refund_mode: refundMode,
          supplier_name: vendor?.name || null,
          vendor_id: vendor?.id || null,
        });
      }
      const basePayload = {
        id: crypto.randomUUID(),
        store_id: storeId,
        catalog_item_id: item.id,
        item_name: item.name,
        quantity: q,
        reason,
        note: note.trim() || null,
        performed_by: by.trim() || null,
        stock_before: current,
        stock_after: newStock,
        unit_price: Number(item.price) || 0,
        created_at: new Date().toISOString(),
      };
      let ins = await insertRow(storeId, "inventory_stock_outs", { ...basePayload, ...extra }, `Stock out · ${item.name}`);
      // Older database without the new money columns: still save the basic history.
      if (ins.error && /column|schema cache/i.test(String(ins.error))) {
        ins = await insertRow(storeId, "inventory_stock_outs", basePayload, `Stock out · ${item.name}`);
      }
      if (ins.error) {
        toast({
          title: "Stock reduced, but history wasn't saved",
          description: "Ask your admin to finish the one-time inventory setup.",
          variant: "destructive",
        });
      } else {
        toast({
          title: `${q} × ${item.name} stocked out`,
          description: (upd.queued || ins.queued) ? "Saved on this device — will sync when internet is back." : newStock === 0 ? "Item is now out of stock and hidden from POS." : undefined,
        });
      }
      try { if (by.trim()) localStorage.setItem(byKey(storeId), by.trim()); } catch { /* ignore */ }
      onDone(item.id, newStock, available);
      onClose();
    } catch (e) {
      toast({ title: "Stock out failed", description: String((e as Error).message || e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!item} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><PackageMinus className="w-5 h-5" /> Stock Out</DialogTitle>
          <DialogDescription>
            {item?.name} · Current stock: <span className="font-semibold text-foreground">{current}</span>
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Quantity to remove *</Label>
            <Input type="number" min={1} max={current} value={qty} onChange={(e) => setQty(e.target.value)} />
            {qty !== "" && !qtyValid && (
              <p className="text-xs text-destructive mt-1">Enter a number between 1 and {current}.</p>
            )}
          </div>
          <div>
            <Label>Reason *</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger><SelectValue placeholder="Select a reason" /></SelectTrigger>
              <SelectContent>
                {STOCK_OUT_REASONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {isReturn && (
            <div className="space-y-3 rounded-md border p-3">
              <p className="text-sm font-medium">Return to supplier</p>
              <div>
                <Label>Vendor</Label>
                {vendors.length > 0 ? (
                  <Select value={vendorId} onValueChange={setVendorId}>
                    <SelectTrigger><SelectValue placeholder="Select vendor (optional)" /></SelectTrigger>
                    <SelectContent>{vendors.map((v) => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}</SelectContent>
                  </Select>
                ) : (
                  <Select value="" onValueChange={() => {}}>
                    <SelectTrigger><SelectValue placeholder="Connect Expenses" /></SelectTrigger>
                    <SelectContent><SelectItem value="connect" disabled>Connect Expenses to see your vendors</SelectItem></SelectContent>
                  </Select>
                )}
              </div>
              <div>
                <Label>Amount refunded / credited</Label>
                <Input type="number" min={0} step="0.01" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} />
                {unitCost == null && <p className="text-xs text-muted-foreground mt-1">Cost price not set — using selling price. Connect Expenses to use cost price.</p>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Refund status</Label>
                  <Select value={refundStatus} onValueChange={setRefundStatus}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{["Received", "Pending", "Credit note"].map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Refund mode</Label>
                  <Select value={refundMode} onValueChange={setRefundMode}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{["Cash", "UPI", "Bank", "Adjust in next bill"].map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}
          <div>
            <Label>Note{reason === "Other" ? " *" : ""}</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={reason === "Other" ? "Describe the reason" : "Optional"} maxLength={300} />
          </div>
          <div>
            <Label>Done by</Label>
            <Input value={by} onChange={(e) => setBy(e.target.value)} placeholder="Name of admin / staff" maxLength={80} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button variant="destructive" onClick={handleSave} disabled={!canSave}>
            {saving ? "Saving..." : "Confirm Stock Out"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
