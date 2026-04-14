import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Calendar, CreditCard, FileText, Loader2, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import SubscriptionInvoice, { type InvoiceSubscription } from "@/components/shared/SubscriptionInvoice";
import { useCurrency } from "@/contexts/CurrencyContext";

interface SubscriptionRecord {
  id: string;
  plan_type: string;
  amount: number;
  payment_status: string;
  start_date: string;
  end_date: string | null;
  created_at: string;
  upi_transaction_id: string | null;
}

interface StoreSubscriptionHistoryProps {
  store: { id: string; name: string; created_at: string; email?: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const StoreSubscriptionHistory = ({ store, open, onOpenChange }: StoreSubscriptionHistoryProps) => {
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const { formatPrice, currencySymbol } = useCurrency();
  const [loading, setLoading] = useState(false);
  const [invoiceSub, setInvoiceSub] = useState<InvoiceSubscription | null>(null);

  const fetchSubscriptions = useCallback(async () => {
    if (!store) return;
    setLoading(true);

    try {
      const { data: localData } = await supabase
        .from("store_subscriptions")
        .select("*")
        .eq("store_id", store.id)
        .order("created_at", { ascending: false });

      const records: SubscriptionRecord[] = (localData || []).map((subscription: any) => ({
        id: subscription.id,
        plan_type: subscription.plan_type,
        amount: subscription.amount,
        payment_status: subscription.payment_status,
        start_date: subscription.start_date,
        end_date: subscription.end_date,
        created_at: subscription.created_at,
        upi_transaction_id: subscription.upi_transaction_id,
      }));

      setSubscriptions(records);
    } finally {
      setLoading(false);
    }
  }, [store]);

  useEffect(() => {
    if (store && open) {
      fetchSubscriptions();

      const channel = supabase
        .channel(`sub-history-${store.id}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "store_subscriptions" }, () => {
          fetchSubscriptions();
        })
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [store, open]);

  const getPlanLabel = (planType: string) => {
    if (planType.startsWith("pro_")) return `Pro — ${planType.replace("pro_", "")} Months`;
    if (planType.startsWith("starter_")) return `Starter — ${planType.replace("starter_", "")} Months`;
    if (planType.startsWith("growth_")) return `Starter — ${planType.replace("growth_", "")} Months`;
    if (planType === "12_months") return "Starter — 12 Months";
    if (planType === "6_months") return "Starter — 6 Months";
    if (planType === "3_months") return "Starter — 3 Months";
    return planType;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
      case "paid":
      case "approved":
        return <Badge className="bg-green-500/20 text-green-500 border-green-500/30 text-[10px]">Paid</Badge>;
      case "pending":
        return <Badge className="bg-yellow-500/20 text-yellow-500 border-yellow-500/30 text-[10px]">Pending</Badge>;
      case "rejected":
        return <Badge className="bg-red-500/20 text-red-500 border-red-500/30 text-[10px]">Rejected</Badge>;
      default:
        return <Badge variant="secondary" className="text-[10px]">{status}</Badge>;
    }
  };

  const isPaid = (status: string) => status === "completed" || status === "paid" || status === "approved";

  const isActive = (sub: SubscriptionRecord) => {
    if (!sub.end_date) return true;
    return new Date(sub.end_date) > new Date();
  };

  const activeSub = subscriptions.find(
    (s) => isPaid(s.payment_status) && isActive(s)
  );
  const previousSubs = subscriptions.filter((s) => s !== activeSub);

  const InvoiceButton = ({ sub }: { sub: SubscriptionRecord }) =>
    isPaid(sub.payment_status) ? (
      <Button variant="ghost" size="sm" className="h-6 gap-1 text-[10px] px-1.5" onClick={() => setInvoiceSub(sub)}>
        <FileText className="w-3 h-3" />
        E-Bill
      </Button>
    ) : null;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="bg-card border-border max-w-lg max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="w-5 h-5 text-primary" />
              Subscription History
            </DialogTitle>
            <DialogDescription>
              {store?.name} — Plan details & history
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <ScrollArea className="max-h-[65vh] pr-2">
              <div className="space-y-5 mt-2">
                {/* Store Created */}
                <div className="bg-muted/50 rounded-lg p-3 border border-border">
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Store Created
                  </p>
                  <p className="font-semibold text-foreground mt-1">
                    {store?.created_at ? format(new Date(store.created_at), "dd MMM yyyy, hh:mm a") : "-"}
                  </p>
                </div>

                {/* Current Active Plan */}
                <div>
                  <h4 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-primary" />
                    Current Plan
                  </h4>
                  {activeSub ? (
                    <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-foreground">{getPlanLabel(activeSub.plan_type)}</span>
                        <div className="flex items-center gap-1.5">
                          <InvoiceButton sub={activeSub} />
                          {getStatusBadge(activeSub.payment_status)}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                        <div>
                          <p>Amount</p>
                          <p className="font-medium text-foreground">
                            {activeSub.amount === 0 ? "Free Trial" : `${currencySymbol}${activeSub.amount.toLocaleString("en-IN")}`}
                          </p>
                        </div>
                        <div>
                          <p>Start Date</p>
                          <p className="font-medium text-foreground">{format(new Date(activeSub.start_date), "dd MMM yyyy")}</p>
                        </div>
                        {activeSub.end_date && (
                          <div>
                            <p>End Date</p>
                            <p className="font-medium text-foreground">{format(new Date(activeSub.end_date), "dd MMM yyyy")}</p>
                          </div>
                        )}
                        {activeSub.upi_transaction_id && (
                          <div>
                            <p>Transaction ID</p>
                            <p className="font-medium text-foreground">{activeSub.upi_transaction_id}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">No active plan</p>
                  )}
                </div>

                {/* Previous Plans */}
                <div>
                  <h4 className="text-sm font-semibold text-foreground mb-2">Previous Plans</h4>
                  {previousSubs.length === 0 ? (
                    <p className="text-sm text-muted-foreground italic">No previous plans</p>
                  ) : (
                    <div className="space-y-2">
                      {previousSubs.map((sub) => (
                        <div key={sub.id} className="bg-muted/30 border border-border rounded-lg p-3 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-foreground">{getPlanLabel(sub.plan_type)}</span>
                            <div className="flex items-center gap-1.5">
                              <InvoiceButton sub={sub} />
                              {getStatusBadge(sub.payment_status)}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                            <div>
                              <p>Amount</p>
                              <p className="font-medium text-foreground">
                                {sub.amount === 0 ? "Free Trial" : `${currencySymbol}${sub.amount.toLocaleString("en-IN")}`}
                              </p>
                            </div>
                            <div>
                              <p>Start</p>
                              <p className="font-medium text-foreground">{format(new Date(sub.start_date), "dd MMM yyyy")}</p>
                            </div>
                            {sub.end_date && (
                              <div>
                                <p>End</p>
                                <p className="font-medium text-foreground">{format(new Date(sub.end_date), "dd MMM yyyy")}</p>
                              </div>
                            )}
                            {sub.upi_transaction_id && (
                              <div>
                                <p>Transaction ID</p>
                                <p className="font-medium text-foreground">{sub.upi_transaction_id}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>

      <SubscriptionInvoice
        subscription={invoiceSub}
        storeName={store?.name || ""}
        storeEmail={store?.email || ""}
        open={!!invoiceSub}
        onOpenChange={(o) => !o && setInvoiceSub(null)}
      />
    </>
  );
};

export default StoreSubscriptionHistory;
