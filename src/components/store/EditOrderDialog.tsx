import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Minus, Lock, Search, ChefHat, Save } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { formatToken } from "./OrderManagement";
import { shouldShowToken } from "@/lib/kot-bill-mode";
import { round2 } from "@/lib/money";
import { splitGstFromTaxable } from "@/lib/order-math";
import { promotionDiscount, readDefaultPromotionSnapshot } from "@/lib/default-promotion";

interface ExistingItem {
  id: string;
  catalog_item_id: string | null;
  item_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

interface CatalogItem {
  id: string;
  name: string;
  price: number;
  category_id: string | null;
  is_available: boolean | null;
  stock: number | null;
}

interface NewLine {
  catalog_item_id: string;
  item_name: string;
  unit_price: number;
  quantity: number;
}

interface DeltaInc {
  // increment on existing order_items row
  order_item_id: string;
  delta: number;
}

export interface EditOrderDialogProps {
  open: boolean;
  storeId: string;
  order: {
    id: string;
    order_number: string;
    token_number: number | null;
    subtotal: number;
    tax_amount: number;
    total_amount: number;
    packing_charge: number | null;
    discount_amount: number;
    payment_status: string;
    payment_method: string | null;
    status: string;
    order_type: string;
    special_instructions?: string | null;
    // Discount breakdown — used to recompute totals on edit
    milestone_discount?: number | null;
    milestone_percent?: number | null;
    membership_discount?: number | null;
    membership_percent?: number | null;
    membership_label?: string | null;
    promo_discount?: number | null;
    promo_code?: string | null;
    stamp_reward_discount?: number | null;
    stamp_reward_label?: string | null;
  } | null;
  gstPercent: number;
  storeName: string;
  currencySymbol: string;
  onClose: () => void;
  onSaved: () => void;
}

export const EditOrderDialog = ({
  open,
  storeId,
  order,
  gstPercent,
  storeName,
  currencySymbol,
  onClose,
  onSaved,
}: EditOrderDialogProps) => {
  const { toast } = useToast();
  const [existing, setExisting] = useState<ExistingItem[]>([]);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [increments, setIncrements] = useState<Record<string, number>>({}); // order_item_id -> +qty
  const [newLines, setNewLines] = useState<Record<string, NewLine>>({}); // catalog_item_id -> line
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [milestones, setMilestones] = useState<Array<{ threshold: number; discount_percentage: number }>>([]);

  useEffect(() => {
    if (!open || !order) return;
    setIncrements({});
    setNewLines({});
    setSearch("");
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, order?.id]);

  const loadData = async () => {
    if (!order) return;
    setLoading(true);
    const [itemsRes, catalogRes, milestoneRes] = await Promise.all([
      supabase.from("medico_order_items").select("id, catalog_item_id, item_name, quantity, unit_price, total_price").eq("order_id", order.id),
      supabase.from("medico_catalog_items").select("id, name, price, category_id, is_available, stock").eq("store_id", storeId).eq("is_available", true).order("display_order"),
      supabase.from("medico_discount_milestones").select("threshold, discount_percentage").eq("store_id", storeId).order("threshold", { ascending: true }),
    ]);
    setExisting((itemsRes.data as any) || []);
    setCatalogItems(((catalogRes.data as any) || []).filter((m: CatalogItem) => m.price != null));
    setMilestones(((milestoneRes.data as any) || []).map((m: any) => ({ threshold: Number(m.threshold), discount_percentage: Number(m.discount_percentage) })));
    setLoading(false);
  };

  const incOnExisting = (orderItemId: string) => {
    setIncrements((p) => ({ ...p, [orderItemId]: (p[orderItemId] || 0) + 1 }));
  };
  const decOnExisting = (orderItemId: string) => {
    setIncrements((p) => {
      const next = { ...p };
      const cur = (next[orderItemId] || 0) - 1;
      if (cur <= 0) delete next[orderItemId];
      else next[orderItemId] = cur;
      return next;
    });
  };

  const addCatalogItem = (m: CatalogItem) => {
    // If item already exists on order → bump existing
    const matching = existing.find((e) => e.catalog_item_id === m.id);
    if (matching) {
      incOnExisting(matching.id);
      return;
    }
    setNewLines((p) => {
      const cur = p[m.id];
      if (cur) return { ...p, [m.id]: { ...cur, quantity: cur.quantity + 1 } };
      return { ...p, [m.id]: { catalog_item_id: m.id, item_name: m.name, unit_price: Number(m.price), quantity: 1 } };
    });
  };

  const bumpNew = (catalogItemId: string, delta: number) => {
    setNewLines((p) => {
      const cur = p[catalogItemId];
      if (!cur) return p;
      const q = cur.quantity + delta;
      if (q <= 0) {
        const { [catalogItemId]: _, ...rest } = p;
        return rest;
      }
      return { ...p, [catalogItemId]: { ...cur, quantity: q } };
    });
  };

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return catalogItems;
    return catalogItems.filter((m) => m.name.toLowerCase().includes(q));
  }, [catalogItems, search]);

  const deltaAdded = Object.values(newLines);
  const deltaIncList: DeltaInc[] = Object.entries(increments).map(([id, delta]) => ({ order_item_id: id, delta }));

  // ── Recompute new totals using the same cascade as POSBilling ──
  // Cascade: milestone% → membership% → stamp(flat) → promo% → GST on net taxable
  const newSubtotalDelta =
    deltaAdded.reduce((s, l) => s + l.unit_price * l.quantity, 0) +
    deltaIncList.reduce((s, inc) => {
      const ex = existing.find((e) => e.id === inc.order_item_id);
      return s + (ex ? Number(ex.unit_price) * inc.delta : 0);
    }, 0);

  const oldSubtotal = round2(Number(order?.subtotal || 0));
  const newSubtotal = round2(oldSubtotal + newSubtotalDelta);
  const packing = round2(Number(order?.packing_charge || 0));
  const oldTaxableBase = round2(oldSubtotal + packing);
  const newTaxableBase = round2(newSubtotal + packing);

  // Re-evaluate milestone tier against the new (subtotal + packing).
  // Pick the highest threshold the new base crosses; fall back to stored percent if no milestones loaded.
  const storedMilestonePct = Number(order?.milestone_percent || 0);
  const recomputedMilestonePct = (() => {
    if (milestones.length === 0) return storedMilestonePct;
    let pct = 0;
    for (const m of milestones) {
      if (newTaxableBase >= m.threshold) pct = m.discount_percentage;
    }
    // Never go below the percent already applied — protects the customer.
    return Math.max(pct, storedMilestonePct);
  })();

  const newMilestoneDiscount = round2((newTaxableBase * recomputedMilestonePct) / 100);
  const afterMilestone = Math.max(0, round2(newTaxableBase - newMilestoneDiscount));

  // Membership %: kept identical to original order.
  const membershipPct = Number(order?.membership_percent || 0);
  const newMembershipDiscount = round2((afterMilestone * membershipPct) / 100);
  const afterMembership = Math.max(0, round2(afterMilestone - newMembershipDiscount));

  // Stamp reward is a flat ₹ amount captured at original order time — does not scale.
  const stampReward = round2(Number(order?.stamp_reward_discount || 0));
  const afterStamp = Math.max(0, round2(afterMembership - stampReward));

  // Promo: derive original promo% from old order, then re-apply on new cascaded base.
  const oldMilestoneAmt = round2(Number(order?.milestone_discount || 0));
  const oldMembershipAmt = round2(Number(order?.membership_discount || 0));
  const oldPromoAmt = round2(Number(order?.promo_discount || 0));
  const oldPromoBase = Math.max(0, round2(oldTaxableBase - oldMilestoneAmt - oldMembershipAmt - stampReward));
  const defaultSnapshot = readDefaultPromotionSnapshot(order?.promo_code);
  const oldDefault = defaultSnapshot ? promotionDiscount(oldPromoBase, defaultSnapshot.type, defaultSnapshot.value) : 0;
  const codeBase = Math.max(0, oldPromoBase - oldDefault);
  const promoPct = oldPromoAmt > oldDefault && codeBase > 0 ? round2(((oldPromoAmt - oldDefault) / codeBase) * 100) : 0;
  const newDefault = defaultSnapshot ? promotionDiscount(afterStamp, defaultSnapshot.type, defaultSnapshot.value) : 0;
  const newPromoDiscount = round2(newDefault + promotionDiscount(afterStamp - newDefault, "percentage", promoPct));

  const newTotalDiscount = round2(newMilestoneDiscount + newMembershipDiscount + stampReward + newPromoDiscount);
  const netTaxable = Math.max(0, round2(newTaxableBase - newTotalDiscount));
  // Tax = round2(netTaxable * gst%); halves derived from this so total never inflates.
  const newTax = gstPercent > 0 ? round2((netTaxable * gstPercent) / 100) : 0;
  const newTotal = round2(netTaxable + newTax);

  const oldTax = round2(Number(order?.tax_amount || 0));
  const oldGrand = round2(Number(order?.total_amount || 0));
  const hasChanges = deltaAdded.length > 0 || deltaIncList.length > 0;

  const handleSave = async () => {
    if (!order || !hasChanges) return;
    setSaving(true);
    const { data: batchBill, error: batchReadError } = await supabase.from("medico_orders").select("* ").eq("store_id", storeId).eq("id", order.id).maybeSingle();
    if (batchReadError || (batchBill as any)?.batch_commit) {
      toast({ title: "Batch bill quantities are protected", description: "Use a new bill for additional medicines and the return workflow for reversals; an ordinary edit cannot replace batch allocations.", variant: "destructive" });
      setSaving(false); return;
    }

    // Re-check payment lock
    const { data: latest, error: chkErr } = await supabase
      .from("medico_orders")
      .select("payment_status, payment_method, status, edit_history")
      .eq("id", order.id)
      .single();
    if (chkErr) {
      toast({ title: "Could not verify order", description: chkErr.message, variant: "destructive" });
      setSaving(false);
      return;
    }
    if (latest.payment_method || latest.payment_status === "paid" || latest.status === "completed" || latest.status === "rejected") {
      toast({
        title: "This order has already been settled",
        description: "Changes cannot be saved.",
        variant: "destructive",
      });
      setSaving(false);
      onClose();
      onSaved();
      return;
    }

    // Apply qty increments
    for (const inc of deltaIncList) {
      const ex = existing.find((e) => e.id === inc.order_item_id);
      if (!ex) continue;
      const newQty = ex.quantity + inc.delta;
      const newTotal = +(Number(ex.unit_price) * newQty).toFixed(2);
      const { error } = await supabase
        .from("medico_order_items")
        .update({ quantity: newQty, total_price: newTotal })
        .eq("id", ex.id);
      if (error) {
        toast({ title: "Failed to update item", description: error.message, variant: "destructive" });
        setSaving(false);
        return;
      }
    }

    // Insert new lines
    if (deltaAdded.length > 0) {
      const rows = deltaAdded.map((l) => ({
        order_id: order.id,
        catalog_item_id: l.catalog_item_id,
        item_name: l.item_name,
        quantity: l.quantity,
        unit_price: l.unit_price,
        total_price: +(l.unit_price * l.quantity).toFixed(2),
      }));
      const { error } = await supabase.from("medico_order_items").insert(rows);
      if (error) {
        toast({ title: "Failed to add items", description: error.message, variant: "destructive" });
        setSaving(false);
        return;
      }
    }

    // Build audit entry
    const prevHistory: any[] = Array.isArray((latest as any).edit_history) ? (latest as any).edit_history : [];
    const auditEntry = {
      at: new Date().toISOString(),
      by: "Admin",
      added_items: deltaAdded.map((l) => ({ name: l.item_name, quantity: l.quantity, unit_price: l.unit_price })),
      incremented_items: deltaIncList.map((inc) => {
        const ex = existing.find((e) => e.id === inc.order_item_id)!;
        return { name: ex.item_name, delta: inc.delta, new_quantity: ex.quantity + inc.delta };
      }),
      subtotal_before: oldSubtotal,
      subtotal_after: newSubtotal,
      total_before: Number(order.total_amount || 0),
      total_after: newTotal,
    };

    // Update order totals + history (recompute discount breakdown too)
    const { error: updErr } = await supabase
      .from("medico_orders")
      .update({
        subtotal: newSubtotal,
        tax_amount: newTax,
        total_amount: newTotal,
        milestone_discount: newMilestoneDiscount,
        milestone_percent: recomputedMilestonePct,
        membership_discount: newMembershipDiscount,
        promo_discount: newPromoDiscount,
        discount_amount: newTotalDiscount,
        edit_history: [...prevHistory, auditEntry],
      })
      .eq("id", order.id);
    if (updErr) {
      toast({ title: "Failed to save totals", description: updErr.message, variant: "destructive" });
      setSaving(false);
      return;
    }

    // Print Additional Order Ticket for delta items only
    printAdditionalKOT();

    toast({ title: "Order updated", description: `Added items sent to operations as Additional Order Ticket.` });
    setSaving(false);
    onClose();
    onSaved();
  };

  const printAdditionalKOT = () => {
    if (!order) return;
    const token = formatToken(order.token_number);
    const lines = [
      ...deltaIncList.map((inc) => {
        const ex = existing.find((e) => e.id === inc.order_item_id)!;
        return { name: ex.item_name, qty: inc.delta };
      }),
      ...deltaAdded.map((l) => ({ name: l.item_name, qty: l.quantity })),
    ];
    if (lines.length === 0) return;

    const html = `<!DOCTYPE html><html><head><title>Additional Order Ticket ${token}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}@page{size:58mm auto;margin:0}
body{font-family:'Courier New',monospace;font-size:11px;width:58mm;background:#fff;color:#000}
.k{padding:2mm}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style>
</head><body><div class="k">
<div style="text-align:center;font-weight:bold;font-size:12px">${storeName}</div>
<div style="text-align:center;font-size:9px;margin-bottom:2px">*** ADDITIONAL Order Ticket ***</div>
<div style="border:2px solid #000;padding:4px;text-align:center;margin:4px 0">
  <div style="font-size:9px;letter-spacing:1px">TOKEN</div>
  <div style="font-size:30px;font-weight:bold;line-height:1">${token || "—"}</div>
  <div style="font-size:9px;margin-top:2px;font-weight:bold">ADD-ON ITEMS ONLY</div>
</div>
<div style="font-size:10px;margin-bottom:2px">
  <div style="display:flex;justify-content:space-between"><span>Order:</span><span style="font-weight:bold">${order.order_number}</span></div>
  <div style="display:flex;justify-content:space-between"><span>Time:</span><span>${new Date().toLocaleString("en-IN",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})}</span></div>
  <div style="display:flex;justify-content:space-between"><span>Type:</span><span style="text-transform:uppercase">${order.order_type.replace("_"," ")}</span></div>
</div>
<div style="border-top:1px dashed #000;border-bottom:1px dashed #000;padding:2px 0;font-weight:bold;font-size:10px;display:flex">
  <span style="width:26px">QTY</span><span style="flex:1">ADDITIONAL ITEM</span>
</div>
<div style="padding:2px 0;font-size:11px">
${lines.map(l => `<div style="display:flex;margin-bottom:3px"><span style="width:26px;font-weight:bold">+${l.qty}x</span><span style="flex:1;font-weight:bold">${l.name}</span></div>`).join("")}
</div>
<div style="border-top:1px dashed #000;text-align:center;padding-top:3px;margin-top:2px;font-size:9px">
*** ADD TO ORDER ${token} ***<br/>--- END OF ADDITIONAL Order Ticket ---
</div>
</div>
<script>window.onload=function(){setTimeout(function(){window.print();window.onafterprint=function(){window.close()}},100)}</script>
</body></html>`;

    const w = window.open("", "_blank");
    if (w) { w.document.write(html); w.document.close(); }
  };

  if (!order) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !saving && onClose()}>
      <DialogContent className="max-w-3xl w-[calc(100vw-2rem)] max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 flex-wrap">
            Edit Order {order.order_number}
            {shouldShowToken() && order.token_number != null && (
              <Badge className="bg-primary text-primary-foreground font-mono">{formatToken(order.token_number)}</Badge>
            )}
            <Badge variant="outline" className="ml-2">Add-Only</Badge>
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            You can only add new items or increase quantity. Existing items are locked. Token stays the same.
          </p>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1 overflow-hidden min-h-0">
          {/* LEFT: existing items */}
          <div className="flex flex-col min-h-0 border rounded-lg p-3">
            <div className="font-semibold text-sm mb-2 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5" /> Original Items (locked)
            </div>
            <ScrollArea className="flex-1 -mx-3 px-3">
              <div className="space-y-2">
                {existing.map((it) => {
                  const delta = increments[it.id] || 0;
                  const newQty = it.quantity + delta;
                  return (
                    <div key={it.id} className="bg-muted/40 rounded p-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">{it.item_name}</div>
                          <div className="text-xs text-muted-foreground">{currencySymbol}{Number(it.unit_price).toFixed(2)} ea</div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button size="icon" variant="outline" className="h-7 w-7 opacity-50 cursor-not-allowed" disabled title="Cannot remove original items">
                            <Minus className="w-3 h-3" />
                          </Button>
                          <span className="min-w-[36px] text-center text-sm font-medium">
                            {it.quantity}
                            {delta > 0 && <span className="text-primary"> +{delta}</span>}
                          </span>
                          <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => incOnExisting(it.id)}>
                            <Plus className="w-3 h-3" />
                          </Button>
                          {delta > 0 && (
                            <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground" onClick={() => decOnExisting(it.id)} title="Undo last increment">
                              <Minus className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      </div>
                      {delta > 0 && (
                        <div className="text-[11px] text-primary mt-1">→ new qty {newQty}</div>
                      )}
                    </div>
                  );
                })}
                {/* New added lines (not in original) */}
                {deltaAdded.map((l) => (
                  <div key={l.catalog_item_id} className="bg-primary/5 border border-primary/30 rounded p-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{l.item_name}</div>
                        <div className="text-xs text-primary">NEW · {currencySymbol}{l.unit_price.toFixed(2)} ea</div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => bumpNew(l.catalog_item_id, -1)}>
                          <Minus className="w-3 h-3" />
                        </Button>
                        <span className="min-w-[24px] text-center text-sm font-medium">{l.quantity}</span>
                        <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => bumpNew(l.catalog_item_id, +1)}>
                          <Plus className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
                {loading && <div className="text-xs text-muted-foreground">Loading…</div>}
              </div>
            </ScrollArea>
          </div>

          {/* RIGHT: catalog picker */}
          <div className="flex flex-col min-h-0 border rounded-lg p-3">
            <div className="font-semibold text-sm mb-2">Add from catalog</div>
            <div className="relative mb-2">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input className="pl-8 h-9" placeholder="Search catalog…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <ScrollArea className="flex-1 -mx-3 px-3">
              <div className="grid grid-cols-1 gap-1.5">
                {filteredCatalog.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => addCatalogItem(m)}
                    className="flex items-center justify-between gap-2 p-2 rounded hover:bg-muted text-left border border-transparent hover:border-border"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{m.name}</div>
                      <div className="text-xs text-muted-foreground">{currencySymbol}{Number(m.price).toFixed(2)}</div>
                    </div>
                    <Plus className="w-4 h-4 text-primary shrink-0" />
                  </button>
                ))}
                {filteredCatalog.length === 0 && (
                  <div className="text-xs text-muted-foreground py-4 text-center">No catalog items match</div>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>

        {/* Totals preview */}
        <div className="border-t pt-3 text-sm space-y-1">
          <div className="flex justify-between text-muted-foreground">
            <span>Subtotal</span>
            <span className="tabular-nums">{currencySymbol}{oldSubtotal.toFixed(2)} {hasChanges && <span className="text-primary">→ {currencySymbol}{newSubtotal.toFixed(2)}</span>}</span>
          </div>
          {packing > 0 && (
            <div className="flex justify-between text-muted-foreground">
              <span>Packing</span>
              <span className="tabular-nums">{currencySymbol}{packing.toFixed(2)}</span>
            </div>
          )}
          {(newMilestoneDiscount > 0 || oldMilestoneAmt > 0) && (
            <div className="flex justify-between text-green-600">
              <span>Milestone ({recomputedMilestonePct}%)</span>
              <span className="tabular-nums">−{currencySymbol}{oldMilestoneAmt.toFixed(2)} {hasChanges && <span className="text-primary">→ −{currencySymbol}{newMilestoneDiscount.toFixed(2)}</span>}</span>
            </div>
          )}
          {(newMembershipDiscount > 0 || oldMembershipAmt > 0) && (
            <div className="flex justify-between text-green-600">
              <span>{order.membership_label || "Member Discount"} ({membershipPct}%)</span>
              <span className="tabular-nums">−{currencySymbol}{oldMembershipAmt.toFixed(2)} {hasChanges && <span className="text-primary">→ −{currencySymbol}{newMembershipDiscount.toFixed(2)}</span>}</span>
            </div>
          )}
          {stampReward > 0 && (
            <div className="flex justify-between text-green-600">
              <span>{order.stamp_reward_label || "Stamp Reward"}</span>
              <span className="tabular-nums">−{currencySymbol}{stampReward.toFixed(2)}</span>
            </div>
          )}
          {(newPromoDiscount > 0 || oldPromoAmt > 0) && (
            <div className="flex justify-between text-green-600">
              <span>Promo{order.promo_code ? ` (${order.promo_code})` : ""}{!defaultSnapshot ? ` (${promoPct}%)` : ""}</span>
              <span className="tabular-nums">−{currencySymbol}{oldPromoAmt.toFixed(2)} {hasChanges && <span className="text-primary">→ −{currencySymbol}{newPromoDiscount.toFixed(2)}</span>}</span>
            </div>
          )}
          {gstPercent > 0 && (
            <div className="flex justify-between text-muted-foreground pt-1 border-t">
              <span>Tax ({gstPercent}% on {currencySymbol}{netTaxable.toFixed(2)})</span>
              <span className="tabular-nums">{currencySymbol}{oldTax.toFixed(2)} {hasChanges && <span className="text-primary">→ {currencySymbol}{newTax.toFixed(2)}</span>}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-base pt-1 border-t">
            <span>Grand Total</span>
            <span className="tabular-nums">{currencySymbol}{oldGrand.toFixed(2)} {hasChanges && <span className="text-primary">→ {currencySymbol}{newTotal.toFixed(2)}</span>}</span>
          </div>
          {hasChanges && recomputedMilestonePct > storedMilestonePct && (
            <p className="text-[11px] text-green-600 pt-1">
              🎉 Order crossed a new milestone tier — {recomputedMilestonePct}% discount auto-applied.
            </p>
          )}
        </div>


        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={!hasChanges || saving}>
            {saving ? <>Saving…</> : <><Save className="w-4 h-4 mr-1" /> Save & Print Additional Order Ticket <ChefHat className="w-4 h-4 ml-1" /></>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
