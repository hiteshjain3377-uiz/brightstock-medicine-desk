import { cq, ck } from "@/lib/offline/cached-query";
import { isOnlineNow } from "@/lib/offline/connectivity";
import { resolveSubscriptionTier } from "@/lib/plan-entitlements";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { CreditCard, Gift, Check, Crown, Clock, AlertCircle, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { format, addMonths, differenceInDays } from "date-fns";
import { STARTER_FEATURES, PRO_FEATURES, FREE_TRIAL_MONTHS, type SubscriptionPlan } from "@/lib/subscription-plans";
import { useDbPlans } from "@/hooks/useDbPlans";
import { syncStoreById, syncSubscriptionAndTransactionById } from "@/lib/superadmin-sync";
import { getActiveMainSubscription } from "@/lib/store-subscription-status";

interface SubscriptionGateProps {
  storeId: string;
  storeName: string;
  storeCreatedAt: string;
  children: React.ReactNode;
}

interface Subscription {
  id: string;
  plan_type: string;
  start_date: string;
  end_date: string | null;
  payment_status: string;
  amount: number;
}

export const SubscriptionGate = ({ storeId, storeName, storeCreatedAt, children }: SubscriptionGateProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { starterPlans, proPlans } = useDbPlans();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [upiTransactionId, setUpiTransactionId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [canAccessDashboard, setCanAccessDashboard] = useState(false);

  useEffect(() => {
    checkSubscription();

    const refresh = () => checkSubscription({ silent: true });

    const channel = supabase
      .channel(`subscription-gate-${storeId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "salezy_store_subscriptions",
          filter: `store_id=eq.${storeId}`,
        },
        refresh,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "salezy_stores",
          filter: `id=eq.${storeId}`,
        },
        refresh,
      )
      .subscribe();

    const tick = setInterval(refresh, 30000);

    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  const checkSubscription = async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setIsLoading(true);

    if (!isOnlineNow()) {
      const { data } = await cq(ck(storeId, "subscription:entitlements"), () => supabase.from("salezy_store_subscriptions").select("*").eq("store_id", storeId));
      const active = (data || []).find((sub: any) => resolveSubscriptionTier([sub]) !== null);
      setSubscription(active || null);
      setCanAccessDashboard(Boolean(active));
      setIsLoading(false);
      return;
    }

    const { data: store } = await supabase
      .from("salezy_stores")
      .select("status")
      .eq("id", storeId)
      .maybeSingle();

    const activeSub = await getActiveMainSubscription(storeId);

    if (activeSub) {
      setSubscription(activeSub);
      setCanAccessDashboard(true);
      if ((store as any)?.status === "frozen") {
        await supabase.from("salezy_stores").update({ status: "active" }).eq("id", storeId).eq("status", "frozen");
        void syncStoreById("head-admin", storeId);
      }
      setIsLoading(false);
      return;
    }

    // No active subscription found. Check if there's an expired sub — if so, freeze the store.
    const { data: anySubs } = await supabase
      .from("salezy_store_subscriptions")
      .select("end_date, payment_status, amount")
      .eq("store_id", storeId)
      .in("payment_status", ["completed", "paid"])
      .order("created_at", { ascending: false })
      .limit(1);

    const latestSub = (anySubs || [])[0];
    const isExpired = latestSub?.end_date && new Date(latestSub.end_date) <= new Date();

    if (isExpired && (store as any)?.status !== "frozen") {
      await supabase.from("salezy_stores").update({ status: "frozen" }).eq("id", storeId);
      void syncStoreById("head-admin", storeId);
    }

    setSubscription(null);
    setCanAccessDashboard(!isExpired && (store as any)?.status !== "frozen");

    setIsLoading(false);
  };

  const getSubscriptionStatus = () => {
    if (!subscription) return null;
    if (!subscription.end_date) return { active: true, daysLeft: null };
    const endDate = new Date(subscription.end_date);
    const today = new Date();
    const daysLeft = differenceInDays(endDate, today);
    return {
      active: daysLeft >= 0,
      daysLeft: daysLeft >= 0 ? daysLeft : 0,
      isFreeTrial: subscription.amount === 0,
    };
  };

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    setSelectedPlan(plan);
    setShowPaymentDialog(true);
  };

  const handleSubmitPayment = async () => {
    if (!selectedPlan || !upiTransactionId.trim()) {
      toast({ title: "Transaction ID required", description: "Please enter your UPI transaction ID after payment.", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    const startDate = subscription?.end_date ? new Date(subscription.end_date) : new Date();
    const endDate = addMonths(startDate, selectedPlan.duration);

    const { data: newSubscription, error } = await supabase
      .from("salezy_store_subscriptions")
      .insert({
        store_id: storeId,
        plan_type: selectedPlan.id,
        amount: selectedPlan.price,
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString(),
        payment_status: "pending",
        upi_transaction_id: upiTransactionId,
      })
      .select("id")
      .single();

    if (error) {
      toast({ title: "Error", description: "Failed to submit payment. Please try again.", variant: "destructive" });
      setIsSubmitting(false);
      return;
    }

    if (newSubscription?.id) {
      void syncSubscriptionAndTransactionById("head-admin", newSubscription.id);
    }

    toast({ title: "Payment submitted!", description: "Your subscription will be activated once payment is verified." });
    setShowPaymentDialog(false);
    setSelectedPlan(null);
    setUpiTransactionId("");
    setIsSubmitting(false);
    checkSubscription();
  };

  const status = getSubscriptionStatus();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (canAccessDashboard) {
    const showBanner = Boolean(status?.active && status.daysLeft !== null && status.daysLeft <= 28);
    return (
      <>
        {showBanner && (
          <div className="fixed top-20 lg:top-0 left-0 right-0 z-40 flex justify-center pointer-events-none">
            <div className={`pointer-events-auto mt-2 mx-3 lg:mx-4 flex min-w-0 max-w-[calc(100%-1.5rem)] items-center gap-2 lg:gap-3 rounded-2xl lg:rounded-full border px-3 lg:px-5 py-2 text-xs sm:text-sm font-medium shadow-lg backdrop-blur-md ${status.daysLeft <= 7 ? 'bg-destructive/95 border-destructive-foreground/20 text-destructive-foreground lg:bg-primary/95 lg:border-primary-foreground/20 lg:text-primary-foreground' : 'bg-subscription-warning/95 border-subscription-warning-border/20 text-subscription-warning-foreground'}`}>
              <Clock className="w-4 h-4 shrink-0" />
              <span className="min-w-0 leading-snug lg:whitespace-nowrap">
                {status.isFreeTrial ? "Free trial" : "Subscription"} expires in <strong>{status.daysLeft} day{status.daysLeft !== 1 ? 's' : ''}</strong>
              </span>
              <Button
                size="sm"
                variant="secondary"
                className="h-7 shrink-0 rounded-full px-3 text-xs font-semibold"
                onClick={() => navigate(`/subscription?store_id=${storeId}`)}
              >
                Renew Now
              </Button>
            </div>
          </div>
        )}
        <div className={showBanner ? "pt-16" : ""}>{children}</div>

        <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" /> Choose Your Plan
              </DialogTitle>
              <DialogDescription>Select a subscription plan to continue using MEDIco</DialogDescription>
            </DialogHeader>
            
            {!selectedPlan ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Starter Column */}
                <div className="space-y-3">
                  <h3 className="font-semibold text-lg">🟢 Starter</h3>
                  {starterPlans.map(plan => (
                    <div key={plan.id} className="p-3 rounded-lg border border-border cursor-pointer hover:border-green-500 transition-all" onClick={() => handleSelectPlan(plan)}>
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-medium">{plan.duration} months</div>
                          <div className="text-xs text-muted-foreground">₹{plan.perMonth}/mo</div>
                        </div>
                        <div className="text-lg font-bold">₹{plan.price.toLocaleString()}</div>
                      </div>
                    </div>
                  ))}
                </div>
                {/* Pro Column */}
                <div className="space-y-3">
                  <h3 className="font-semibold text-lg flex items-center gap-2">🟣 Pro <Crown className="w-4 h-4 text-primary" /></h3>
                  {proPlans.map(plan => (
                    <div key={plan.id} className="p-3 rounded-lg border border-border cursor-pointer hover:border-primary transition-all" onClick={() => handleSelectPlan(plan)}>
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-medium">{plan.duration} months</div>
                          <div className="text-xs text-muted-foreground">₹{plan.perMonth}/mo</div>
                        </div>
                        <div className="text-lg font-bold">₹{plan.price.toLocaleString()}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="p-4 bg-muted rounded-lg">
                  <div className="flex justify-between items-center">
                    <div>
                      <h4 className="font-semibold">{selectedPlan.name} Plan - {selectedPlan.duration} months</h4>
                      <Badge variant="secondary">
                        {selectedPlan.tier === "pro" ? "🟣 Pro" : "🟢 Starter"}
                      </Badge>
                    </div>
                    <div className="text-2xl font-bold">₹{selectedPlan.price.toLocaleString()}</div>
                  </div>
                </div>

                <div className="p-4 border rounded-lg space-y-3">
                  <h4 className="font-medium">Pay via UPI</h4>
                  <div className="p-3 bg-muted rounded-lg text-center font-mono text-lg">SALEzy@upi</div>
                  <div className="space-y-2">
                    <Label htmlFor="txnId">UPI Transaction ID</Label>
                    <Input id="txnId" placeholder="Enter your UPI transaction ID" value={upiTransactionId} onChange={(e) => setUpiTransactionId(e.target.value)} />
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => setSelectedPlan(null)}>Back</Button>
                  <Button className="flex-1" onClick={handleSubmitPayment} disabled={isSubmitting}>
                    {isSubmitting ? "Submitting..." : "Submit Payment"}
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return <ExpiredRedirect />;
};

const ExpiredRedirect = () => {
  const navigate = useNavigate();
  useEffect(() => {
    navigate("/subscription", { replace: true });
  }, [navigate]);
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
    </div>
  );
};
