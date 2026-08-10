import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { CreditCard, Clock, AlertTriangle, Check, Crown, Gift } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useCurrency } from "@/hooks/useCurrency";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase";
import { format, addMonths, differenceInDays } from "date-fns";
import { FREE_TRIAL_MONTHS, getTierFromPlanType, getEffectivePlanType, type SubscriptionPlan } from "@/lib/subscription-plans";
import { useDbPlans } from "@/hooks/useDbPlans";

interface SubscriptionStatusProps {
  storeId: string;
  storeCreatedAt: string;
}

interface Subscription {
  id: string;
  plan_type: string;
  start_date: string;
  end_date: string | null;
  payment_status: string;
  amount: number;
  upi_transaction_id?: string | null;
}

const getPlanDisplayName = (planType: string): string => {
  const t = getTierFromPlanType(planType);
  if (t === "pro") return "Pro";
  if (t === "local") return "Local";
  return "Starter";
};

export const SubscriptionStatus = ({ storeId, storeCreatedAt }: SubscriptionStatusProps) => {
  const navigate = useNavigate();
  const { starterPlans, proPlans } = useDbPlans();
  const currencySymbol = useCurrency(storeId);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showRechargeDialog, setShowRechargeDialog] = useState(false);

  useEffect(() => {
    fetchSubscription();
  }, [storeId]);

  const fetchSubscription = async () => {
    setIsLoading(true);
    
    const { data: subs } = await supabase
      .from("SALEzy_store_subscriptions")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    // Treat the end date as inclusive — access stays valid through the end of that day.
    const endOfDay = (iso: string) => {
      const d = new Date(iso);
      d.setHours(23, 59, 59, 999);
      return d;
    };

    if (subs && subs.length > 0) {
      const activeSub = subs.find(s => {
        if (!s.end_date) return true;
        return endOfDay(s.end_date) >= new Date();
      });
      
      if (activeSub) {
        setSubscription(activeSub);
        setIsLoading(false);
        return;
      }
    }

    const storeCreated = new Date(storeCreatedAt);
    const freeTrialEnd = addMonths(storeCreated, FREE_TRIAL_MONTHS);
    freeTrialEnd.setHours(23, 59, 59, 999);
    if (new Date() <= freeTrialEnd) {
      setSubscription({
        id: "free_trial",
        plan_type: "starter_3",
        start_date: storeCreated.toISOString(),
        end_date: freeTrialEnd.toISOString(),
        payment_status: "completed",
        amount: 0,
      });
    }


    setIsLoading(false);
  };

  const getProgressInfo = () => {
    if (!subscription || !subscription.end_date) {
      return { progress: 0, daysLeft: 0, totalDays: 0, isExpiringSoon: false, isExpired: false };
    }
    const startDate = new Date(subscription.start_date);
    const endDate = new Date(subscription.end_date);
    const today = new Date();
    const endOfEndDate = new Date(endDate);
    endOfEndDate.setHours(23, 59, 59, 999);
    const totalDays = Math.max(1, differenceInDays(endOfEndDate, startDate));
    const daysUsed = differenceInDays(today, startDate);
    // Inclusive: same calendar day as end_date counts as 1 day left, not 0.
    const daysLeft = differenceInDays(endOfEndDate, today) + (endOfEndDate >= today ? 1 : 0);
    const progress = Math.min(100, Math.max(0, (daysUsed / totalDays) * 100));
    return {
      progress,
      daysLeft: Math.max(0, daysLeft),
      totalDays,
      isExpiringSoon: daysLeft <= 30 && daysLeft > 0,
      isExpired: endOfEndDate < today,
    };
  };


  const handleSelectPlan = (plan: SubscriptionPlan) => {
    const endDate = subscription?.end_date || null;
    const encodedEndDate = endDate ? encodeURIComponent(endDate) : null;
    navigate(`/checkout/subscription?plan=${plan.id}&storeId=${storeId}${encodedEndDate ? `&endDate=${encodedEndDate}` : ''}`);
    setShowRechargeDialog(false);
  };

  const progressInfo = getProgressInfo();
  const effectivePlanType = subscription
    ? getEffectivePlanType(subscription.plan_type, subscription.upi_transaction_id)
    : "starter_3";
  const currentTier = getTierFromPlanType(effectivePlanType);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-6">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-muted rounded w-1/3" />
            <div className="h-2 bg-muted rounded" />
            <div className="h-4 bg-muted rounded w-1/2" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className={progressInfo.isExpiringSoon ? "border-destructive" : ""}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg">
              <CreditCard className="w-5 h-5" /> Subscription Status
            </CardTitle>
            <div className="flex items-center gap-2">
              {subscription && (
                <Badge 
                  variant={progressInfo.isExpired ? "destructive" : progressInfo.isExpiringSoon ? "secondary" : "default"}
                  className={progressInfo.isExpiringSoon && !progressInfo.isExpired ? "bg-yellow-500/20 text-yellow-600 border-yellow-500/30" : ""}
                >
                  {progressInfo.isExpired ? "Expired" : progressInfo.isExpiringSoon ? "Expiring Soon" : "Active"}
                </Badge>
              )}
            </div>
          </div>
          {subscription && (
            <CardDescription>
              {subscription.amount === 0 ? (
                <span className="flex items-center gap-1">
                  <Gift className="w-4 h-4 text-green-500" /> Free Trial Period
                </span>
              ) : (
                <span className="flex items-center gap-1">
                  {currentTier === "pro" && <Crown className="w-4 h-4 text-primary" />}
                  {getPlanDisplayName(effectivePlanType)} Plan
                </span>
              )}
            </CardDescription>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {subscription ? (
            <>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subscription Progress</span>
                  <span className="font-medium">{progressInfo.daysLeft} days left</span>
                </div>
                <Progress 
                  value={progressInfo.progress} 
                  className={`h-3 ${progressInfo.isExpiringSoon ? "[&>div]:bg-yellow-500" : progressInfo.isExpired ? "[&>div]:bg-destructive" : ""}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg text-sm">
                <div>
                  <p className="text-muted-foreground">Start Date</p>
                  <p className="font-medium">{format(new Date(subscription.start_date), "dd MMM yyyy")}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">End Date</p>
                  <p className="font-medium">
                    {subscription.end_date ? format(new Date(subscription.end_date), "dd MMM yyyy") : "Unlimited"}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Plan</p>
                  <p className="font-medium">{getPlanDisplayName(effectivePlanType)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Amount Paid</p>
                  <p className="font-medium">
                    {subscription.amount === 0 ? "FREE" : `${currencySymbol}${subscription.amount.toLocaleString()}`}
                  </p>
                </div>
              </div>

              {progressInfo.isExpiringSoon && progressInfo.daysLeft <= 30 && (
                <div className="flex items-start gap-3 p-4 bg-destructive/10 border border-destructive/30 rounded-lg">
                  <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-medium text-destructive">Subscription Expiring Soon!</p>
                    <p className="text-sm text-muted-foreground">
                      Your subscription will expire in {progressInfo.daysLeft} days. Recharge now to continue using all features.
                    </p>
                  </div>
                </div>
              )}

              <Button 
                onClick={() => navigate("/subscription")} 
                className="w-full"
                variant={progressInfo.isExpiringSoon ? "destructive" : "default"}
              >
                {progressInfo.isExpired ? "Reactivate Subscription" : "Extend Subscription"}
              </Button>
            </>
          ) : (
            <div className="text-center py-6">
              <p className="text-muted-foreground mb-4">No active subscription found</p>
              <Button onClick={() => navigate("/subscription")}>Subscribe Now</Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showRechargeDialog} onOpenChange={setShowRechargeDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5" /> Choose Your Plan
            </DialogTitle>
            <DialogDescription>Select a subscription plan to extend your access</DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Starter */}
            <div className="space-y-3">
              <h3 className="font-semibold text-lg">🟢 Starter</h3>
              <p className="text-sm text-muted-foreground">Core POS features</p>
              {starterPlans.map(plan => (
                <div key={plan.id} className="p-4 rounded-lg border border-border cursor-pointer hover:border-primary transition-all" onClick={() => handleSelectPlan(plan)}>
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="font-medium">{plan.duration} months</div>
                      <div className="text-xs text-muted-foreground">{currencySymbol}{plan.perMonth}/mo</div>
                    </div>
                    <div className="text-xl font-bold">{currencySymbol}{plan.price.toLocaleString()}</div>
                  </div>
                </div>
              ))}
            </div>
            {/* Pro */}
            <div className="space-y-3">
              <h3 className="font-semibold text-lg flex items-center gap-2">
                🟣 Pro <Badge className="bg-primary text-primary-foreground text-xs">Recommended</Badge>
              </h3>
              <p className="text-sm text-muted-foreground">All features unlocked</p>
              {proPlans.map(plan => (
                <div key={plan.id} className={`p-4 rounded-lg border cursor-pointer hover:border-primary transition-all ${plan.popular ? 'border-primary ring-1 ring-primary/20' : 'border-border'}`} onClick={() => handleSelectPlan(plan)}>
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="font-medium">{plan.duration} months</div>
                      <div className="text-xs text-muted-foreground">{currencySymbol}{plan.perMonth}/mo</div>
                    </div>
                    <div className="text-xl font-bold">{currencySymbol}{plan.price.toLocaleString()}</div>
                  </div>
                  {plan.popular && <Badge variant="secondary" className="mt-2 bg-green-500/20 text-green-500 text-xs">Best Value</Badge>}
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
