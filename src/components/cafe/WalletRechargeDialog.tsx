import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { applyMenufyWalletTransaction } from "@/lib/menufy-wallet";
import { Loader2, Wallet } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  storeId: string;
  customerName: string;
  customerPhone: string; // 10 digits
  currencySymbol?: string;
  counterName?: string | null;
  onSuccess?: (newBalance: number, customerId: string) => void;
}

export const WalletRechargeDialog = ({
  open,
  onOpenChange,
  storeId,
  customerName,
  customerPhone,
  currencySymbol = "₹",
  counterName,
  onSuccess,
}: Props) => {
  const { toast } = useToast();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setAmount("");
    setMethod("cash");
    setNote("");
  };

  const submit = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      toast({ title: "Enter a valid amount", variant: "destructive" });
      return;
    }
    if (customerPhone.length !== 10) {
      toast({ title: "Customer phone required", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const result = await applyMenufyWalletTransaction({
        storeId,
        customerPhone,
        customerName: customerName || null,
        type: "recharge",
        amount: amt,
        paymentMethod: method,
        note: note || null,
        counterName: counterName || null,
      });
      toast({
        title: "Wallet recharged",
        description: `New balance: ${currencySymbol}${result.balance.toFixed(2)}`,
      });
      onSuccess?.(result.balance, result.customerId);
      reset();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Recharge failed", description: e?.message || "Try again", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wallet className="w-4 h-4" /> Recharge Wallet
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="text-xs text-muted-foreground">
            {customerName || "Customer"} · +91 {customerPhone}
          </div>
          <div>
            <Label>Amount</Label>
            <Input
              type="number"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div>
            <Label>Payment Method</Label>
            <Select value={method} onValueChange={setMethod}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="upi">UPI</SelectItem>
                <SelectItem value="card">Card</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Note (optional)</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Recharge"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
