import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Trash2, Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { RETURN_REASONS, REFUND_MODES, saveCustomerReturn, type ReturnLine } from "@/lib/customer-returns";

interface Line extends ReturnLine { maxQty: number | null; key: string }

export function CustomerReturnDialog({ storeId, open, onOpenChange, onSaved }: { storeId: string; open: boolean; onOpenChange: (o: boolean) => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [orderQuery, setOrderQuery] = useState("");
  const [order, setOrder] = useState<any>(null);
  const [orderItems, setOrderItems] = useState<any[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [itemQuery, setItemQuery] = useState("");
  const [itemResults, setItemResults] = useState<any[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [refundMode, setRefundMode] = useState<string>("Cash");
  const [note, setNote] = useState("");
  const [by, setBy] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setOrderQuery(""); setOrder(null); setOrderItems([]); setLines([]); setItemQuery(""); setItemResults([]);
    setCustomerName(""); setCustomerPhone(""); setRefundMode("Cash"); setNote("");
    try { setBy(localStorage.getItem(`salezy:stockout-by:${storeId}`) || ""); } catch { /* ignore */ }
  }, [open, storeId]);

  const findOrder = async () => {
    const q = orderQuery.trim();
    if (!q) return;
    const { data: o } = await (supabase as any).from("medico_orders").select("*").neq("status", "deleted").eq("store_id", storeId).ilike("order_number", `%${q}%`).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!o) { toast({ title: "Order not found", variant: "destructive" }); return; }
    const { data: items } = await (supabase as any).from("medico_order_items").select("*").eq("order_id", o.id);
    const { data: prev } = await (supabase as any).from("medico_customer_returns").select("catalog_item_id, item_name, quantity").eq("order_id", o.id);
    const returned = new Map<string, number>();
    (prev || []).forEach((p: any) => { const k = p.catalog_item_id || p.item_name; returned.set(k, (returned.get(k) || 0) + Number(p.quantity)); });
    setOrder(o);
    setOrderItems((items || []).map((i: any) => ({ ...i, left: Number(i.quantity) - (returned.get(i.catalog_item_id || i.item_name) || 0) })));
    setCustomerName(o.customer_name || ""); setCustomerPhone(o.customer_phone || "");
    setLines([]);
  };

  // Exact GST % of a catalog item, same rule as POS: item tax % → item GST → store default.
  const itemGstRate = async (catalogId: string | null): Promise<number | null> => {
    if (!catalogId) return null;
    const { data } = await (supabase as any).from("medico_catalog_items").select("*").eq("id", catalogId).maybeSingle();
    if (!data) return null;
    if (!(Number(data.tax_percentage) > 0) && String(data.tax_mode || "").toLowerCase() === "inclusive") return 0;
    for (const v of [data.tax_percentage, data.gst_rate]) {
      if (v === null || v === undefined || v === "") continue;
      const n = Number(v);
      if (Number.isFinite(n)) return n;
    }
    return null;
  };
  const storeGstRate = async (): Promise<number> => {
    const { data } = await (supabase as any).from("medico_stores").select("gst_percentage").eq("id", storeId).maybeSingle();
    return Number(data?.gst_percentage) || 0;
  };

  const addFromOrder = async (i: any) => {
    if (i.left <= 0 || lines.some((l) => l.key === i.id)) return;
    const qty = Number(i.quantity) || 1;
    const unit = (Number(i.total_price) || Number(i.unit_price) * qty) / qty;
    let rate: number | null = i.gst_rate !== null && i.gst_rate !== undefined ? Number(i.gst_rate) : null;
    let tax: number;
    if (rate !== null && Number.isFinite(rate)) {
      // Exact tax charged at sale time on this line.
      tax = Number(i.tax_amount) > 0 ? Number(i.tax_amount) / qty : unit * rate / 100;
    } else {
      // Older orders: fall back to the item's GST %, then the order's blended rate.
      rate = await itemGstRate(i.catalog_item_id || null);
      if (rate === null) {
        const r = order && Number(order.subtotal) > 0 ? Number(order.tax_amount || 0) / Number(order.subtotal) : 0;
        rate = Math.round(r * 10000) / 100;
      }
      tax = unit * rate / 100;
    }
    tax = Math.round(tax * 100) / 100;
    setLines((ls) => ls.some((l) => l.key === i.id) ? ls : [...ls, { key: i.id, catalog_item_id: i.catalog_item_id || null, item_name: i.item_name, quantity: 1, unit_price: unit, tax_amount: tax, gst_rate: rate, restocked: true, reason: RETURN_REASONS[0], refund_amount: Math.round((unit + tax) * 100) / 100, maxQty: i.left }]);
  };

  const searchItems = async (q: string) => {
    setItemQuery(q);
    if (q.trim().length < 2) { setItemResults([]); return; }
    const { data } = await (supabase as any).from("medico_catalog_items").select("id, name, price, barcode").eq("store_id", storeId).or(`name.ilike.%${q}%,barcode.eq.${q}`).limit(8);
    setItemResults(data || []);
  };

  const addCatalog = async (it: any) => {
    setItemQuery(""); setItemResults([]);
    let rate = await itemGstRate(it.id);
    if (rate === null) rate = await storeGstRate();
    const unit = Number(it.price) || 0;
    const tax = Math.round(unit * rate / 100 * 100) / 100;
    setLines((ls) => [...ls, { key: crypto.randomUUID(), catalog_item_id: it.id, item_name: it.name, quantity: 1, unit_price: unit, tax_amount: tax, gst_rate: rate, restocked: true, reason: RETURN_REASONS[0], refund_amount: Math.round((unit + tax) * 100) / 100, maxQty: null }]);
  };

  const upd = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => {
    if (l.key !== key) return l;
    const n = { ...l, ...patch };
    if (patch.quantity !== undefined) {
      if (n.maxQty !== null && n.quantity > n.maxQty) n.quantity = n.maxQty;
      n.refund_amount = Math.round((n.unit_price + n.tax_amount) * n.quantity * 100) / 100;
    }
    return n;
  }));

  const total = lines.reduce((s, l) => s + (Number(l.refund_amount) || 0), 0);

  const save = async () => {
    if (!lines.length) { toast({ title: "Add at least one item", variant: "destructive" }); return; }
    if (lines.some((l) => !(l.quantity > 0))) { toast({ title: "Quantity must be more than 0", variant: "destructive" }); return; }
    setSaving(true);
    try {
      try { localStorage.setItem(`salezy:stockout-by:${storeId}`, by); } catch { /* ignore */ }
      const r = await saveCustomerReturn({ storeId, orderId: order?.id, orderNumber: order?.order_number, customerName, customerPhone, refundMode: refundMode === "No refund (exchange)" ? refundMode : refundMode, note, performedBy: by, counterName: order?.counter_name || null, fullyReturned: !!order && orderItems.length > 0 && orderItems.every((i: any) => i.left - (lines.find((l) => l.key === i.id)?.quantity || 0) <= 0), lines: refundMode === "No refund (exchange)" ? lines.map((l) => ({ ...l, refund_amount: 0 })) : lines });
      toast({ title: `Return saved · ${r.creditNote}` });
      onOpenChange(false); onSaved();
    } catch (e: any) {
      toast({ title: "Couldn't save return", description: e?.message || "Run the customer returns database setup.", variant: "destructive" });
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New Customer Return</DialogTitle>
          <DialogDescription>Find the original order (optional), pick the items and choose how to refund.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Original order number (optional)</Label>
            <div className="flex gap-2">
              <Input value={orderQuery} onChange={(e) => setOrderQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && findOrder()} placeholder="Type or scan order number" autoFocus />
              <Button variant="outline" onClick={findOrder}><Search className="w-4 h-4 mr-1" />Find</Button>
            </div>
            {order && (
              <div className="rounded-md border p-2 space-y-1">
                <p className="text-xs text-muted-foreground">Order {order.order_number} · {new Date(order.created_at).toLocaleDateString("en-IN")}</p>
                {orderItems.map((i) => (
                  <button key={i.id} type="button" disabled={i.left <= 0} onClick={() => addFromOrder(i)} className="w-full flex justify-between text-sm px-2 py-1 rounded hover:bg-muted disabled:opacity-50">
                    <span>{i.item_name} × {i.quantity}</span>
                    <span className="text-xs text-muted-foreground">{i.left <= 0 ? "Already returned" : `Can return ${i.left}`}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {!order && (
            <div className="space-y-2 relative">
              <Label>Or add item from catalog</Label>
              <Input value={itemQuery} onChange={(e) => searchItems(e.target.value)} placeholder="Search name or scan barcode" />
              {itemResults.length > 0 && (
                <div className="absolute z-10 w-full bg-popover border rounded-md shadow-md">
                  {itemResults.map((it) => (
                    <button key={it.id} type="button" onClick={() => addCatalog(it)} className="w-full text-left px-3 py-2 text-sm hover:bg-muted flex justify-between"><span>{it.name}</span><span>{it.price}</span></button>
                  ))}
                </div>
              )}
            </div>
          )}

          {lines.map((l) => (
            <div key={l.key} className="rounded-md border p-3 space-y-3">
              <div className="flex justify-between items-center">
                <p className="font-medium text-sm">{l.item_name}</p>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}><Trash2 className="w-4 h-4" /></Button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <div className="space-y-1"><Label className="text-xs">Quantity{l.maxQty !== null ? ` (max ${l.maxQty})` : ""}</Label><Input type="number" min={1} value={l.quantity} onChange={(e) => upd(l.key, { quantity: Number(e.target.value) })} /></div>
                <div className="space-y-1"><Label className="text-xs">Reason</Label>
                  <Select value={l.reason} onValueChange={(v) => upd(l.key, { reason: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{RETURN_REASONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent></Select>
                </div>
                <div className="space-y-1"><Label className="text-xs">Refund amount</Label><Input type="number" min={0} value={l.refund_amount} onChange={(e) => upd(l.key, { refund_amount: Number(e.target.value) })} /></div>
              </div>
              <div className="flex items-center gap-3">
                <Switch checked={l.restocked} onCheckedChange={(v) => upd(l.key, { restocked: v })} />
                <span className="text-sm">{l.restocked ? "Put back in stock (sellable)" : "Throw away (not sellable — stock unchanged)"}</span>
              </div>
            </div>
          ))}
          {!lines.length && <p className="text-sm text-muted-foreground flex items-center gap-1"><Plus className="w-4 h-4" />Pick an item above to start.</p>}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Refund mode</Label>
              <Select value={refundMode} onValueChange={setRefundMode}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{REFUND_MODES.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent></Select>
            </div>
            <div className="space-y-1"><Label>Processed by</Label><Input value={by} onChange={(e) => setBy(e.target.value)} placeholder="Staff name" /></div>
            <div className="space-y-1"><Label>Customer name</Label><Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} /></div>
            <div className="space-y-1"><Label>Customer phone{refundMode === "Wallet" || refundMode === "Adjust against dues" ? " *" : ""}</Label><Input type="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} /></div>
          </div>
          <div className="space-y-1"><Label>Note</Label><Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} /></div>
        </div>

        <DialogFooter className="items-center gap-2">
          <p className="text-sm font-medium mr-auto">Total refund: {refundMode === "No refund (exchange)" ? "0.00" : total.toFixed(2)}</p>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save Return"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
