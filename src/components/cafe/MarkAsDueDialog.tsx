import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { Loader2, BookMarked } from "lucide-react";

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
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open && order) {
      setName(order.customer_name || "");
      setPhone(String(order.customer_phone || "").replace(/\D/g, "").slice(-10));
    }
  }, [open, order]);

  if (!order) return null;

  const phone10 = phone.length === 10;
  const total = Number(order.total_amount || 0);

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
    setBusy(true);
    try {
      // Apply customer due via RPC (creates customer if missing, updates balance, writes ledger)
      const { data: duesRes, error: duesErr } = await (supabase as any).rpc("apply_menufy_customer_due", {
        _store_id: storeId,
        _customer_phone: phone,
        _customer_name: name,
        _order_id: order.id,
        _order_number: order.order_number || null,
        _add: total,
        _clear: 0,
      });
      if (duesErr) throw duesErr;
      const remaining = Number((duesRes as any)?.balance ?? 0);

      // Update order to mark as due
      const updatePayload: any = {
        payment_status: "due",
        payment_method: "due",
        due_amount: total,
        amount_paid: 0,
        customer_name: name,
        customer_phone: phone,
      };
      if (counterName) updatePayload.counter_name = counterName;

      const { error: updErr } = await (supabase as any)
        .from("menufy_orders")
        .update(updatePayload)
        .eq("id", order.id);
      if (updErr) throw updErr;

      // Audit log (best-effort)
      try {
        await (supabase as any).from("menufy_dues_audit_log").insert({
          store_id: storeId,
          order_id: order.id,
          order_number: order.order_number || null,
          customer_phone: phone,
          customer_name: name,
          actor_counter: counterName || null,
          action: "mark_due",
          bill_total: total,
          previous_due_balance: Math.max(0, remaining - total),
          previous_dues_cleared: 0,
          new_due_amount: total,
          amount_paid: 0,
          remaining_dues_after: remaining,
        });
      } catch (logErr) {
        console.warn("dues audit log skipped:", logErr);
      }

      toast({
        title: "Marked as due",
        description: `${currencySymbol}${total.toFixed(2)} added to ${name}'s khata`,
      });
      onSuccess?.();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Failed to mark as due", description: e?.message || "Try again", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookMarked className="w-4 h-4 text-red-600" /> Mark as Due
          </DialogTitle>
          <DialogDescription>
            {order.order_number ? `Order ${order.order_number} · ` : ""}{currencySymbol}{total.toFixed(2)}
            <br />
            This amount will be added to the customer's khata.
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
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !phone10 || !name.trim()}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Confirm Due"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
