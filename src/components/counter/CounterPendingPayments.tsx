import { useState, useEffect } from "react";
import { Wallet, Smartphone, CreditCard, Clock, Coins, Plus, BookMarked, MessageCircle, Split } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { format } from "date-fns";
import { useCurrency } from "@/hooks/useCurrency";
import { useStoreAddons } from "@/hooks/useStoreAddons";
import { applySALEzyWalletTransaction } from "@/lib/salezy-wallet";
import { WalletRechargeDialog } from "@/components/store/WalletRechargeDialog";
import { MarkAsDueDialog } from "@/components/store/MarkAsDueDialog";
import { generateBillPdfAndSendWhatsApp } from "@/lib/whatsapp-bill";
import { SplitPaymentDialog } from "@/components/store/SplitPaymentDialog";
import { receiptPaymentLabel } from "@/lib/receipt-payment-label";

interface CounterPendingPaymentsProps {
  storeId: string;
  counterName: string;
}

export const CounterPendingPayments = ({ storeId, counterName }: CounterPendingPaymentsProps) => {
  const cs = useCurrency(storeId);
  const { hasAddon } = useStoreAddons(storeId);
  const hasWalletAddon = hasAddon("virtual_wallet");
  const hasWhatsAppAddon = hasAddon("whatsapp_bill");
  const [storeInfo, setStoreInfo] = useState<any>(null);
  const [paidOrders, setPaidOrders] = useState<any[]>([]);
  const [sharingOrder, setSharingOrder] = useState<string | null>(null);

  const { toast } = useToast();
  const today = new Date().toISOString().split("T")[0];
  const [pendingOrders, setPendingOrders] = useState<any[]>([]);
  const [walletEnabled, setWalletEnabled] = useState(false);
  const [walletBusy, setWalletBusy] = useState<string | null>(null);
  const [rechargeOrder, setRechargeOrder] = useState<any>(null);
  const [dueOrder, setDueOrder] = useState<any>(null);
  const [splitOrder, setSplitOrder] = useState<any>(null);

  const walletActive = walletEnabled;

  const rememberPayment = (order: any, method: string) => {
    setPaidOrders(prev => [{ ...order, payment_method: method, payment_status: "paid", payment_label: order.payment_breakdown ? receiptPaymentLabel(order, cs) : method }, ...prev.filter(o => o.id !== order.id)]);
    setPendingOrders(prev => prev.filter(o => o.id !== order.id));
    void fetchPendingPayments();
  };

  const handleSendWhatsApp = async (order: any) => {
    if (sharingOrder || !hasWhatsAppAddon || !storeInfo?.whatsapp_bill_enabled || !order.customer_phone || !storeInfo?.slug) return;
    setSharingOrder(order.id);
    try {
      const { data: fullOrder, error: orderError } = await supabase
        .from("medico_orders").select("*").eq("store_id", storeId)
        .eq("id", order.id).neq("status", "deleted").maybeSingle();
      if (orderError) throw orderError;
      if (!fullOrder || fullOrder.payment_status !== "paid" || (fullOrder.counter_name && fullOrder.counter_name !== counterName)) {
        throw new Error("This paid bill is no longer available for this counter.");
      }
      const { data: items, error: itemsError } = await supabase
        .from("medico_order_items").select("item_name, quantity, total_price")
        .eq("order_id", order.id);
      if (itemsError) throw itemsError;
      await generateBillPdfAndSendWhatsApp({
        storeId,
        storeName: storeInfo.name,
        storeSlug: storeInfo.slug,
        customerName: fullOrder.customer_name || "Customer",
        customerPhone: fullOrder.customer_phone || order.customer_phone,
        customerGstNumber: fullOrder.customer_gst_number,
        orderNumber: fullOrder.order_number,
        orderTotal: Number(fullOrder.total_amount),
        paymentMethod: (fullOrder as any).payment_breakdown ? receiptPaymentLabel(fullOrder as any, cs) : (fullOrder.payment_method || order.payment_method),
        items: (items || []).map(item => ({ name: item.item_name, quantity: item.quantity, totalPrice: item.total_price })),
        logoUrl: storeInfo.logo_url || null,
        storeAddress: storeInfo.address || null,
        storePhone: storeInfo.contact_number || null,
        gstAmount: fullOrder.tax_amount ?? undefined,
        packingCharge: Number(fullOrder.packing_charge || 0),
        discountAmount: fullOrder.discount_amount ?? undefined,
        subtotal: fullOrder.subtotal ?? undefined,
        milestoneDiscount: Number(fullOrder.milestone_discount || 0),
        milestonePercent: Number(fullOrder.milestone_percent || 0),
        membershipDiscount: Number(fullOrder.membership_discount || 0),
        membershipPercent: Number(fullOrder.membership_percent || 0),
        membershipLabel: fullOrder.membership_label || undefined,
        promoDiscount: Number(fullOrder.promo_discount || 0),
        promoCode: fullOrder.promo_code || undefined,
        stampRewardDiscount: Number(fullOrder.stamp_reward_discount || 0),
        stampRewardLabel: fullOrder.stamp_reward_label || undefined,
        orderType: fullOrder.order_type,
        previousDuesCleared: Number(fullOrder.previous_dues_cleared || 0),
        newDueAmount: Number(fullOrder.due_amount || 0),
        amountPaid: Number(fullOrder.amount_paid || 0),
        currencySymbol: cs,
      });
      setPaidOrders(prev => prev.filter(o => o.id !== order.id));
    } catch (error) {
      toast({ title: "Couldn't share bill", description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
    } finally {
      setSharingOrder(null);
    }
  };

  useEffect(() => {
    setPaidOrders([]);
    setStoreInfo(null);
    fetchPendingPayments();
    loadStoreFlag();

    const channel = supabase
      .channel(`counter-pending-${counterName}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'medico_orders',
        filter: `store_id=eq.${storeId}`
      }, () => {
        fetchPendingPayments();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [storeId, counterName]);

  const loadStoreFlag = async () => {
    const { data } = await supabase
      .from("medico_stores")
      .select("name, address, slug, whatsapp_bill_enabled, wallet_enabled, logo_url, contact_number")
      .eq("id", storeId)
      .maybeSingle();
    setWalletEnabled(!!(data as any)?.wallet_enabled);
    setStoreInfo(data || null);
  };

  const fetchPendingPayments = async () => {
    const { data } = await supabase
      .from("medico_orders")
      .select("*").neq("status", "deleted")
      .eq("store_id", storeId)
      .gte("created_at", `${today}T00:00:00`)
      .in("status", ["pending", "accepted", "preparing", "ready", "served", "completed"])
      .not("payment_status", "in", "(paid,due,partial)")
      .order("created_at", { ascending: false });
    const filtered = (data || []).filter(o => !o.counter_name || o.counter_name === counterName);
    setPendingOrders(filtered);
  };

  const handlePayment = async (orderId: string, method: string) => {
    const { error } = await supabase
      .from("medico_orders")
      .update({ payment_method: method, payment_status: "paid", counter_name: counterName })
      .eq("id", orderId).eq("store_id", storeId);
    if (error) {
      toast({ title: "Error updating payment", variant: "destructive" });
    } else {
      toast({ title: `Payment recorded as ${method}` });
      const order = pendingOrders.find(o => o.id === orderId);
      if (order) rememberPayment(order, method);
    }
  };

  const handleWalletPayment = async (order: any) => {
    const phone = String(order.customer_phone || "").replace(/\D/g, "").slice(-10);
    if (phone.length !== 10) {
      toast({ title: "Wallet needs a 10-digit customer phone", variant: "destructive" });
      return;
    }
    const amount = Number(order.total_amount || 0);
    if (!amount || amount <= 0) {
      toast({ title: "Invalid amount", variant: "destructive" });
      return;
    }
    setWalletBusy(order.id);
    try {
      await applySALEzyWalletTransaction({
        storeId,
        customerPhone: phone,
        customerName: order.customer_name || null,
        type: "deduct",
        amount,
        paymentMethod: "wallet",
        counterName,
        orderId: order.id,
        orderNumber: order.order_number || null,
        note: "Pending payment cleared from wallet",
      });
      const { error } = await supabase
        .from("medico_orders")
        .update({ payment_method: "wallet", payment_status: "paid", counter_name: counterName })
        .eq("id", order.id).eq("store_id", storeId);
      if (error) throw error;
      toast({ title: "Paid from wallet" });
      rememberPayment(order, "wallet");
    } catch (e: any) {
      toast({ title: "Wallet payment failed", description: e?.message || "Try again", variant: "destructive" });
    } finally {
      setWalletBusy(null);
    }
  };

  if (pendingOrders.length === 0 && paidOrders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <Clock className="w-12 h-12 text-muted-foreground/40 mb-3" />
        <p className="text-lg font-medium text-muted-foreground">No pending payments</p>
        <p className="text-sm text-muted-foreground/70">All orders have been paid</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-3">
      {paidOrders.length > 0 && (
        <section className="space-y-3" aria-label="Payment Registered">
          <h3 className="font-semibold">Payment Registered</h3>
          {paidOrders.map(order => (
            <Card key={order.id}>
              <CardContent className="p-3 flex flex-wrap items-center gap-3">
                <span className="font-bold text-sm">{order.order_number}</span>
                <Badge variant="outline" className={`max-w-full break-words whitespace-normal ${order.payment_label && order.payment_label !== order.payment_method ? "" : "capitalize"}`}>{order.payment_label || order.payment_method}</Badge>
                <span className="font-bold">{cs}{Number(order.total_amount || 0).toFixed(2)}</span>
                {storeInfo?.whatsapp_bill_enabled && hasWhatsAppAddon && (order.customer_phone ? (
                  <Button size="sm" disabled={sharingOrder !== null} onClick={() => handleSendWhatsApp(order)}>
                    <MessageCircle className="w-3 h-3 mr-1" />{sharingOrder === order.id ? "Preparing…" : "Send WhatsApp"}
                  </Button>
                ) : <span className="text-xs text-muted-foreground">No phone number</span>)}
                <Button size="sm" variant="ghost" onClick={() => setPaidOrders(prev => prev.filter(o => o.id !== order.id))}>Dismiss</Button>
              </CardContent>
            </Card>
          ))}
        </section>
      )}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Badge className="bg-orange-500/20 text-orange-500 border-orange-500/30">
            {pendingOrders.length} pending
          </Badge>
        </div>
        <p className="text-sm font-medium">
          Total: {cs}{pendingOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0).toLocaleString()}
        </p>
      </div>

      {pendingOrders.map(order => {
        const dueAmt = Number(order.due_amount || 0);
        const cleared = Number(order.previous_dues_cleared || 0);
        const isDue = order.payment_status === "due" || order.payment_status === "partial" || dueAmt > 0;
        const phone10 = String(order.customer_phone || "").replace(/\D/g, "").slice(-10).length === 10;
        return (
        <Card key={order.id}>
          <CardContent className="p-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm">{order.order_number}</span>
                <Badge variant="outline" className="text-xs">{order.order_type?.replace("_", " ")}</Badge>
                {isDue && (
                  <Badge className="bg-red-100 text-red-700 border border-red-200 text-xs">
                    On Khata
                  </Badge>
                )}
              </div>
              <span className="text-xs text-muted-foreground">{format(new Date(order.created_at), "h:mm a")}</span>
            </div>
            {(dueAmt > 0 || cleared > 0) && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {dueAmt > 0 && (
                  <Badge variant="secondary" className="bg-red-50 text-red-700 border border-red-200 text-[10px]">
                    New Due: {cs}{dueAmt.toFixed(2)}
                  </Badge>
                )}
                {cleared > 0 && (
                  <Badge variant="secondary" className="bg-green-50 text-green-700 border border-green-200 text-[10px]">
                    Cleared: {cs}{cleared.toFixed(2)}
                  </Badge>
                )}
              </div>
            )}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-lg font-bold">{cs}{(order.total_amount || 0).toLocaleString()}</span>
              <div className="flex gap-1 flex-wrap justify-end">
                <Button size="sm" variant="outline" onClick={() => handlePayment(order.id, "cash")}>
                  <Wallet className="w-3 h-3 mr-1" /> Cash
                </Button>
                <Button size="sm" variant="outline" onClick={() => handlePayment(order.id, "upi")}>
                  <Smartphone className="w-3 h-3 mr-1" /> UPI
                </Button>
                <Button size="sm" variant="outline" onClick={() => handlePayment(order.id, "card")}>
                  <CreditCard className="w-3 h-3 mr-1" /> Card
                </Button>
                <Button size="sm" variant="outline" onClick={() => setSplitOrder(order)}>
                  <Split className="w-3 h-3 mr-1" /> Split Payment
                </Button>
                {walletActive && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!phone10 || walletBusy === order.id}
                    title={!phone10 ? "Needs 10-digit customer phone" : "Pay from customer wallet"}
                    onClick={() => handleWalletPayment(order)}
                  >
                    <Coins className="w-3 h-3 mr-1" /> {walletBusy === order.id ? "..." : "Wallet"}
                  </Button>
                )}
                {walletActive && phone10 && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-amber-500/40 text-amber-700 hover:bg-amber-500/10"
                    onClick={() => setRechargeOrder(order)}
                    title="Recharge customer wallet"
                  >
                    <Plus className="w-3 h-3 mr-1" /> Recharge
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="border-red-500/40 text-red-700 hover:bg-red-500/10"
                  onClick={() => setDueOrder(order)}
                  title="Mark as due (Khata)"
                >
                  <BookMarked className="w-3 h-3 mr-1" /> Due
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
        );
      })}

      <WalletRechargeDialog
        open={!!rechargeOrder}
        onOpenChange={(o) => { if (!o) setRechargeOrder(null); }}
        storeId={storeId}
        customerName={rechargeOrder?.customer_name || ""}
        customerPhone={String(rechargeOrder?.customer_phone || "").replace(/\D/g, "").slice(-10)}
        currencySymbol={cs}
        counterName={counterName}
        onSuccess={() => { setRechargeOrder(null); fetchPendingPayments(); }}
      />
      <SplitPaymentDialog
        order={splitOrder}
        storeId={storeId}
        counterName={counterName}
        currencySymbol={cs}
        onClose={() => setSplitOrder(null)}
        onSuccess={(saved) => { toast({ title: "Split payment recorded" }); rememberPayment(saved, "split"); }}
      />
      <MarkAsDueDialog
        open={!!dueOrder}
        onOpenChange={(o) => { if (!o) setDueOrder(null); }}
        storeId={storeId}
        order={dueOrder}
        counterName={counterName}
        currencySymbol={cs}
        onSuccess={() => { setDueOrder(null); fetchPendingPayments(); }}
      />
    </div>
  );
};
