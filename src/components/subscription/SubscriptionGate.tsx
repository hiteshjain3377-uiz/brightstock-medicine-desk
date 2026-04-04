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
import { supabase } from "@/integrations/supabase/client";
import { format, addMonths, differenceInDays } from "date-fns";
import { STARTER_FEATURES, GROWTH_FEATURES, PRO_FEATURES, FREE_TRIAL_MONTHS, type SubscriptionPlan } from "@/lib/subscription-plans";
import { useDbPlans } from "@/hooks/useDbPlans";
import { syncStoreById, syncSubscriptionAndTransactionById } from "@/lib/superadmin-sync";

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
  const { starterPlans, growthPlans, proPlans } = useDbPlans();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [upiTransactionId, setUpiTransactionId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    checkSubscription();
  }, [storeId]);

  const checkSubscription = async () => {
    setIsLoading(true);

    const { data: subs } = await supabase
      .from("store_subscriptions")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (subs && subs.length > 0) {
      const activeSub = subs.find(s => {
        if (s.payment_status !== "completed") return false;
        if (!s.end_date) return true;
        return new Date(s.end_date) > new Date();
      });

      if (activeSub) {
        setSubscription(activeSub);
        await supabase.from("stores").update({ status: "active" }).eq("id", storeId).eq("status", "frozen");
        void syncStoreById("head-admin", storeId);
        setIsLoading(false);
        return;
      }
    }

    const storeCreated = new Date(storeCreatedAt);
    const freeTrialEnd = addMonths(storeCreated, FREE_TRIAL_MONTHS);
    const now = new Date();

    if (now < freeTrialEnd) {
      const { data: newSub, error } = await supabase
        .from("store_subscriptions")
        .insert({
          store_id: storeId,
          plan_type: "starter_3",
          amount: 0,
          start_date: storeCreated.toISOString(),
          end_date: freeTrialEnd.toISOString(),
          payment_status: "completed",
        })
        .select()
        .single();

      if (!error && newSub) {
        setSubscription(newSub);
        await supabase.from("stores").update({ status: "active" }).eq("id", storeId).eq("status", "frozen");
        void syncSubscriptionAndTransactionById("head-admin", newSub.id);
        void syncStoreById("head-admin", storeId);
      }
    } else {
      await supabase.from("stores").update({ status: "frozen" }).eq("id", storeId).neq("status", "frozen");
      void syncStoreById("head-admin", storeId);
    }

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
      .from("store_subscriptions")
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

  if (status?.active) {
    return (
      <>
        {status.daysLeft !== null && status.daysLeft <= 28 && (
          <div className={`fixed top-14 lg:top-0 left-0 right-0 z-40 px-4 py-2 text-center text-sm font-medium ${status.daysLeft <= 7 ? 'bg-destructive text-destructive-foreground' : 'bg-yellow-500 text-yellow-950'}`}>
            <Clock className="w-4 h-4 inline mr-2" />
            {status.isFreeTrial ? "Free trial" : "Subscription"} expires in {status.daysLeft} day{status.daysLeft !== 1 ? 's' : ''}!
            <Button variant="outline" size="sm" className="ml-4" onClick={() => setShowPaymentDialog(true)}>
              Renew Now
            </Button>
          </div>
        )}
        {children}

        <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" /> Choose Your Plan
              </DialogTitle>
              <DialogDescription>Select a subscription plan to continue using MENUfy</DialogDescription>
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
                {/* Growth Column */}
                <div className="space-y-3">
                  <h3 className="font-semibold text-lg flex items-center gap-2">🟠 Growth <Badge className="bg-amber-500 text-white text-xs">Popular</Badge></h3>
                  {growthPlans.map(plan => (
                    <div key={plan.id} className={`p-3 rounded-lg border cursor-pointer hover:border-amber-500 transition-all ${plan.popular ? 'border-amber-500 ring-1 ring-amber-500/20' : 'border-border'}`} onClick={() => handleSelectPlan(plan)}>
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-medium">{plan.duration} months</div>
                          <div className="text-xs text-muted-foreground">₹{plan.perMonth}/mo</div>
                        </div>
                        <div className="text-lg font-bold">₹{plan.price.toLocaleString()}</div>
                      </div>
                      {plan.popular && <Badge variant="secondary" className="mt-1 bg-amber-500/20 text-amber-600 text-xs">Best Value</Badge>}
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
                        {selectedPlan.tier === "pro" ? "🟣 Pro" : selectedPlan.tier === "growth" ? "🟠 Growth" : "🟢 Starter"}
                      </Badge>
                    </div>
                    <div className="text-2xl font-bold">₹{selectedPlan.price.toLocaleString()}</div>
                  </div>
                </div>

                <div className="p-4 border rounded-lg space-y-3">
                  <h4 className="font-medium">Pay via UPI</h4>
                  <div className="p-3 bg-muted rounded-lg text-center font-mono text-lg">menufy@upi</div>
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

  navigate("/subscription");
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
    </div>
  );
};
