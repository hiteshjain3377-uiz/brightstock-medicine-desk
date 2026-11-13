import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Calendar, CreditCard, FileText, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import SubscriptionInvoice, { type InvoiceSubscription } from "@/components/shared/SubscriptionInvoice";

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

interface SubscriptionHistoryTabProps {
  storeId: string;
  storeName: string;
  storeCreatedAt?: string;
}

const SubscriptionHistoryTab = ({ storeId, storeName, storeCreatedAt }: SubscriptionHistoryTabProps) => {
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [addons, setAddons] = useState<SubscriptionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [invoiceSub, setInvoiceSub] = useState<InvoiceSubscription | null>(null);
  const [storeEmail, setStoreEmail] = useState<string>("");

  useEffect(() => {
    const fetchData = async () => {
      const [{ data: subData }, { data: addonData }, { data: storeData }] = await Promise.all([
        supabase
          .from("medico_store_subscriptions")
          .select("*")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false }),
        supabase
          .from("medico_store_addon_subscriptions" as any)
          .select("id, addon_key, amount, payment_status, start_date, end_date, created_at, upi_transaction_id")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false }),
        supabase
          .from("medico_stores")
          .select("email")
          .eq("id", storeId)
          .maybeSingle(),
      ]);
      setSubscriptions(subData || []);
      // Map add-on rows into the shared SubscriptionRecord shape using `addon_<key>` as plan_type.
      setAddons(
        ((addonData as any[]) || []).map((a) => ({
          id: a.id,
          plan_type: `addon_${a.addon_key}`,
          amount: Number(a.amount) || 0,
          payment_status: a.payment_status,
          start_date: a.start_date,
          end_date: a.end_date,
          created_at: a.created_at,
          upi_transaction_id: a.upi_transaction_id,
        })),
      );
      setStoreEmail(storeData?.email || "");
      setLoading(false);
    };
    fetchData();
  }, [storeId]);

  const getPlanLabel = (planType: string) => {
    if (planType.startsWith("addon_")) {
      const key = planType.replace("addon_", "");
      const map: Record<string, string> = {
        whatsapp_bill: "WhatsApp Bill Sharing",
        loyalty_card: "Loyalty Card",
        e_invoice: "E-Invoice Sharing",
      };
      return `${map[key] || key} (Add-on)`;
    }
    if (planType.startsWith("pro_")) return `Pro — ${planType.replace("pro_", "")} Months`;
    if (planType.startsWith("starter_")) return `Starter — ${planType.replace("starter_", "")} Months`;
    if (planType === "12_months") return "Starter — 12 Months";
    if (planType === "6_months") return "Starter — 6 Months";
    if (planType === "3_months") return "Starter — 3 Months";
    return planType;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
      case "paid":
        return <Badge className="bg-green-500/20 text-green-500 border-green-500/30 text-[10px]">Paid</Badge>;
      case "pending":
        return <Badge className="bg-yellow-500/20 text-yellow-500 border-yellow-500/30 text-[10px]">Pending</Badge>;
      default:
        return <Badge variant="secondary" className="text-[10px]">{status}</Badge>;
    }
  };

  const isPaid = (status: string) => status === "completed" || status === "paid";

  const isActive = (sub: SubscriptionRecord) => {
    if (!sub.end_date) return true;
    return new Date(sub.end_date) > new Date();
  };

  const activeSub = subscriptions.find((s) => isPaid(s.payment_status) && isActive(s));
  const previousSubs = subscriptions.filter((s) => s !== activeSub);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const InvoiceButton = ({ sub }: { sub: SubscriptionRecord }) =>
    isPaid(sub.payment_status) ? (
      <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => setInvoiceSub(sub)}>
        <FileText className="w-3.5 h-3.5" />
        E-Invoice
      </Button>
    ) : null;

  return (
    <>
      <div className="space-y-5">
        {storeCreatedAt && (
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Store Created
              </p>
              <p className="font-semibold text-foreground mt-1">
                {format(new Date(storeCreatedAt), "dd MMM yyyy, hh:mm a")}
              </p>
            </CardContent>
          </Card>
        )}

        <div>
          <h4 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-1.5">
            <CreditCard className="w-4 h-4 text-primary" />
            Current Plan
          </h4>
          {activeSub ? (
            <Card className="border-primary/20 bg-primary/5">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">{getPlanLabel(activeSub.plan_type)}</span>
                  <div className="flex items-center gap-2">
                    <InvoiceButton sub={activeSub} />
                    {getStatusBadge(activeSub.payment_status)}
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-muted-foreground">
                  <div>
                    <p>Amount</p>
                    <p className="font-medium text-foreground">
                      {activeSub.amount === 0 ? "Free Trial" : `₹${activeSub.amount.toLocaleString("en-IN")}`}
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
              </CardContent>
            </Card>
          ) : (
            <p className="text-sm text-muted-foreground italic">No active plan</p>
          )}
        </div>

        <div>
          <h4 className="text-sm font-semibold text-foreground mb-2">Previous Plans</h4>
          {previousSubs.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">No previous plans</p>
          ) : (
            <div className="space-y-2">
              {previousSubs.map((sub) => (
                <Card key={sub.id} className="bg-muted/30">
                  <CardContent className="p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-foreground">{getPlanLabel(sub.plan_type)}</span>
                      <div className="flex items-center gap-2">
                        <InvoiceButton sub={sub} />
                        {getStatusBadge(sub.payment_status)}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-muted-foreground">
                      <div>
                        <p>Amount</p>
                        <p className="font-medium text-foreground">
                          {sub.amount === 0 ? "Free Trial" : `₹${sub.amount.toLocaleString("en-IN")}`}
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
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div>
          <h4 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-primary" />
            Add-on Purchases
          </h4>
          {addons.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">No add-ons purchased yet</p>
          ) : (
            <div className="space-y-2">
              {addons.map((sub) => {
                const expired = sub.end_date ? new Date(sub.end_date) <= new Date() : false;
                const active = isPaid(sub.payment_status) && !expired;
                return (
                  <Card key={sub.id} className={active ? "border-emerald-500/30 bg-emerald-500/5" : "bg-muted/30"}>
                    <CardContent className="p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-foreground">{getPlanLabel(sub.plan_type)}</span>
                          {active && (
                            <Badge className="bg-emerald-500/20 text-emerald-600 border-emerald-500/30 text-[10px]">Active</Badge>
                          )}
                          {!active && isPaid(sub.payment_status) && expired && (
                            <Badge variant="secondary" className="text-[10px]">Expired</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <InvoiceButton sub={sub} />
                          {getStatusBadge(sub.payment_status)}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-muted-foreground">
                        <div>
                          <p>Amount</p>
                          <p className="font-medium text-foreground">₹{sub.amount.toLocaleString("en-IN")}</p>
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
                            <p>Payment ID</p>
                            <p className="font-medium text-foreground break-all">{sub.upi_transaction_id}</p>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <SubscriptionInvoice
        subscription={invoiceSub}
        storeName={storeName}
        storeEmail={storeEmail}
        storeId={storeId}
        open={!!invoiceSub}
        onOpenChange={(o) => !o && setInvoiceSub(null)}
      />
    </>
  );
};

export default SubscriptionHistoryTab;
