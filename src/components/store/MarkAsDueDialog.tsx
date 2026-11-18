import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { Loader2, BookMarked, Wallet, Smartphone, CreditCard, Coins, Split } from "lucide-react";
import { applySALEzyWalletTransaction } from "@/lib/salezy-wallet";
import { SplitPaymentFields } from "./SplitPaymentFields";
import { emptySplitDraft, validateSplitPayment } from "@/lib/split-payment";
import { settleSplitDue, requireSplitPaymentSupport } from "@/lib/split-payment-service";

interface MarkAsDueOrder {
  id: string;
  order_number?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  total_amount: number;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  storeId: string;
  order: MarkAsDueOrder | null;
  counterName?: string | null;
  currencySymbol?: string;
  onSuccess?: () => void;
}

type PayMethod = "cash" | "upi" | "card" | "wallet" | "split";

export const MarkAsDueDialog = ({
  open,
  onOpenChange,
  storeId,
  order,
  counterName,
  currencySymbol = "₹",
  onSuccess,
}: Props) => {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [dueInput, setDueInput] = useState("");
  const [payMethod, setPayMethod] = useState<PayMethod>("cash");
  const [splitDraft, setSplitDraft] = useState(emptySplitDraft);
  const [walletEnabled, setWalletEnabled] = useState(false);
  const [busy, setBusy] = useState(false);

  const total = Number(order?.total_amount || 0);

  useEffect(() => {
    if (open && order) {
      setName(order.customer_name || "");
      setPhone(String(order.customer_phone || "").replace(/\D/g, "").slice(-10));
      setDueInput(total.toFixed(2));
      setPayMethod("cash"); setSplitDraft(emptySplitDraft());
    }
  }, [open, order, total]);

  useEffect(() => {
    if (!open) return;
    supabase.from("medico_stores").select("wallet_enabled").eq("id", storeId).maybeSingle()
      .then(({ data }: any) => setWalletEnabled(!!data?.wallet_enabled));
  }, [open, storeId]);

  const dueAmt = useMemo(() => {
    const n = parseFloat(dueInput);
    if (!isFinite(n) || n < 0) return 0;
    return Math.min(n, total);
  }, [dueInput, total]);
  const payNow = Math.max(0, +(total - dueAmt).toFixed(2));
  const isPartial = payNow > 0 && dueAmt > 0;
  const isFullDue = dueAmt >= total && total > 0;

  if (!order) return null;

  const phone10 = phone.length === 10;

  const submit = async () => {
    if (!phone10) {
      toast({ title: "Enter a 10-digit phone number", variant: "destructive" });
      return;
    }
    if (!name.trim()) {
      toast({ title: "Enter customer name", variant: "destructive" });
      return;
    }
    if (!total || total <= 0) {
      toast({ title: "Invalid order total", variant: "destructive" });
      return;
    }
    if (dueAmt <= 0) {
      toast({ title: "Due amount must be greater than 0", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const parts = isPartial && payMethod === "split" ? validateSplitPayment(payNow, splitDraft) : null;
      if (parts) {
        await requireSplitPaymentSupport(storeId);
        if (await settleSplitDue(storeId, order.id, total, dueAmt, parts, name, phone, counterName || null)) {
          toast({ title: "Partial due recorded", description: `${currencySymbol}${dueAmt.toFixed(2)} on khata` });
          onSuccess?.(); onOpenChange(false); return;
        }
      }
      // 1) Wallet deduct if partial paid via wallet
      if (isPartial && payMethod === "wallet") {
        const res: any = await applySALEzyWalletTransaction({
          storeId,
          customerPhone: phone,
          customerName: name,
          type: "deduct",
          amount: payNow,
          paymentMethod: "wallet",
          counterName: counterName || undefined,
          orderId: order.id,
          orderNumber: order.order_number || null,
          note: "Partial payment for due order",
        });
        if (res?.status && res.status !== "ok") {
          throw new Error(res.status === "insufficient_balance" ? "Insufficient wallet balance" : res.status);
        }
      }

      // 2) Apply customer due via RPC
      const { data: duesRes, error: duesErr } = await (supabase as any).rpc("medico_apply_customer_due", {
        _store_id: storeId,
        _customer_phone: phone,
        _customer_name: name,
        _order_id: order.id,
        _order_number: order.order_number || null,
        _add: dueAmt,
        _clear: 0,
      });
      if (duesErr) throw duesErr;
      const remaining = Number((duesRes as any)?.balance ?? 0);

      // 3) Update order
      const updatePayload: any = {
        ...(parts ? { payment_breakdown: parts } : {}),
        payment_status: isFullDue ? "due" : "partial",
        payment_method: isFullDue ? "due" : payMethod,
        due_amount: dueAmt,
        amount_paid: payNow,
        wallet_paid_amount: isPartial && payMethod === "wallet" ? payNow : 0,
        customer_name: name,
        customer_phone: phone,
      };
      if (counterName) updatePayload.counter_name = counterName;

      const { error: updErr } = await (supabase as any)
        .from("medico_orders")
        .update(updatePayload)
        .eq("id", order.id)
        .eq("store_id", storeId);
      if (updErr) throw updErr;

      // 4) Audit log (best-effort)
      try {
        await (supabase as any).from("medico_dues_audit_log").insert({
          store_id: storeId,
          order_id: order.id,
          order_number: order.order_number || null,
          customer_phone: phone,
          customer_name: name,
          actor_counter: counterName || null,
          action: "mark_due",
          bill_total: total,
          previous_due_balance: Math.max(0, remaining - dueAmt),
          previous_dues_cleared: 0,
          new_due_amount: dueAmt,
          amount_paid: payNow,
          remaining_dues_after: remaining,
        });
      } catch (logErr) {
        console.warn("dues audit log skipped:", logErr);
      }

      toast({
        title: isFullDue ? "Marked as due" : "Partial due recorded",
        description: `${currencySymbol}${dueAmt.toFixed(2)} on khata${payNow > 0 ? ` · ${currencySymbol}${payNow.toFixed(2)} paid via ${payMethod}` : ""}`,
      });
      onSuccess?.();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Failed to record due", description: e?.message || "Try again", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const setFullBill = () => setDueInput(total.toFixed(2));

  const methodOptions: { value: PayMethod; label: string; icon: any; cls: string }[] = [
    { value: "cash", label: "Cash", icon: Wallet, cls: "bg-green-500/10 border-green-500/30 text-green-700" },
    { value: "upi", label: "UPI", icon: Smartphone, cls: "bg-blue-500/10 border-blue-500/30 text-blue-700" },
    { value: "card", label: "Card", icon: CreditCard, cls: "bg-purple-500/10 border-purple-500/30 text-purple-700" },
    { value: "split", label: "Split Payment", icon: Split, cls: "bg-primary/10 border-primary/30 text-primary" },
    ...(walletEnabled ? [{ value: "wallet" as PayMethod, label: "Wallet", icon: Coins, cls: "bg-amber-500/10 border-amber-500/30 text-amber-700" }] : []),
  ];

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookMarked className="w-4 h-4 text-red-600" /> Mark as Due
          </DialogTitle>
          <DialogDescription>
            {order.order_number ? `Order ${order.order_number} · ` : ""}Bill {currencySymbol}{total.toFixed(2)}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Customer Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" />
          </div>
          <div>
            <Label>Phone Number (10 digits)</Label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              inputMode="numeric"
              placeholder="9876543210"
            />
          </div>

          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2">
            <Label className="text-amber-800 text-xs font-medium">
              Due Amount (ask the customer how much to put on khata)
            </Label>
            <div className="flex gap-2">
              <Input
                value={dueInput}
                onChange={(e) => setDueInput(e.target.value.replace(/[^0-9.]/g, ""))}
                inputMode="decimal"
                placeholder={`Max ${currencySymbol}${total.toFixed(2)}`}
              />
              <Button type="button" variant="outline" size="sm" onClick={setFullBill}>Full bill</Button>
            </div>
            <p className="text-xs text-amber-800">
              {currencySymbol}{dueAmt.toFixed(2)} will be added to khata · Pay now {currencySymbol}{payNow.toFixed(2)}
            </p>
          </div>

          {isPartial && (
            <div className="rounded-lg border bg-muted/40 p-3 space-y-2">
              <Label className="text-xs">Payment method for {currencySymbol}{payNow.toFixed(2)}</Label>
              <div className="grid grid-cols-2 gap-2">
                {methodOptions.map(opt => {
                  const Icon = opt.icon;
                  const active = payMethod === opt.value;
                  return (
                    <Button
                      key={opt.value}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setPayMethod(opt.value)}
                      className={active ? opt.cls + " ring-2 ring-offset-1 ring-current" : ""}
                    >
                      <Icon className="w-3.5 h-3.5 mr-1" /> {opt.label}
                    </Button>
                  );
                })}
              </div>
              {payMethod === "split" && <SplitPaymentFields total={payNow} value={splitDraft} onChange={setSplitDraft} currencySymbol={currencySymbol} disabled={busy} />}
              {payMethod === "wallet" && !phone10 && (
                <p className="text-[11px] text-red-600">Wallet payment needs a 10-digit phone.</p>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !phone10 || !name.trim() || dueAmt <= 0}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : isFullDue ? "Confirm Due" : "Confirm & Pay Rest"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
