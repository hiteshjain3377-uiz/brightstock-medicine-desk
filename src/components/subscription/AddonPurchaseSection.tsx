import { getRazorpayBranding } from "@/lib/razorpay-branding";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Puzzle, Check, MessageSquare, Gift, Crown, Wallet } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ADDON_CATALOG, OFFERED_ADDONS, canPurchaseStoreAddons, type AddonKey } from "@/lib/subscription-plans";
import { useStoreAddons } from "@/hooks/useStoreAddons";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { addMonths } from "date-fns";
import { enableStoreAddonFeatures } from "@/lib/addon-activation";

interface AddonPlan {
  id: string;
  addon_key: string;
  name: string;
  description: string | null;
  duration_months: number;
  price: number;
  is_active: boolean;
}

const ICONS: Record<AddonKey, React.ElementType> = {
  whatsapp_bill: MessageSquare,
  loyalty_card: Gift,
  membership: Crown,
  virtual_wallet: Wallet,
};

interface Props {
  storeId: string | null;
  currencySymbol: string;
  adjustPrice: (n: number) => number;
  headless?: boolean;
}

const loadRazorpayScript = (): Promise<boolean> =>
  new Promise((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

const AddonPurchaseSection = ({ storeId, currencySymbol: cs, adjustPrice, headless = false }: Props) => {
  const { toast } = useToast();
  const { tier, isLoading: tierLoading } = useSubscriptionTier(storeId);
  const canBuyAddons = canPurchaseStoreAddons(tier, tierLoading);
  const { hasAddon, isLoading: addonsLoading, refetch } = useStoreAddons(storeId) as any;
  const [plans, setPlans] = useState<AddonPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingKey, setProcessingKey] = useState<string | null>(null);
  const [duration] = useState<12>(12);
  const [storeMeta, setStoreMeta] = useState<{ name: string; email: string }>({ name: "", email: "" });

  useEffect(() => {
    if (!storeId) return;
    (async () => {
      const { data } = await supabase
        .from("medico_stores")
        .select("name, email")
        .eq("id", storeId)
        .maybeSingle();
      if (data) setStoreMeta({ name: data.name || "", email: data.email || "" });
    })();
  }, [storeId]);

  const startRazorpayPurchase = async (plan: AddonPlan) => {
    if (!canBuyAddons) {
      toast({ title: "Pro plan required", description: "Add-ons are available only on Pro plans. Upgrade to Pro to buy or renew add-ons.", variant: "destructive" });
      return;
    }
    if (!storeId) {
      toast({ title: "Store not selected", description: "Please select a store first.", variant: "destructive" });
      return;
    }
    setProcessingKey(plan.addon_key);
    try {
      const ok = await loadRazorpayScript();
      if (!ok) {
        toast({ title: "Network error", description: "Could not load Razorpay.", variant: "destructive" });
        setProcessingKey(null);
        return;
      }

      const amount = adjustPrice(plan.price);

      const { data: orderData, error: orderError } = await edgeClient.functions.invoke(
        "razorpay-create-order",
        {
          body: {
            amount,
            currency: "INR",
            planId: `addon_${plan.addon_key}`,
            storeId,
            notes: { addon: plan.addon_key, addonPlanId: plan.id, duration: plan.duration_months },
          },
        },
      );

      if (orderError || !orderData?.orderId) {
        toast({ title: "Could not start payment", description: orderError?.message || "Try again.", variant: "destructive" });
        setProcessingKey(null);
        return;
      }

      const startDate = new Date();
      const endDate = addMonths(startDate, plan.duration_months);

      const rzp = new (window as any).Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        ...getRazorpayBranding(),
        description: `${plan.name} • ${plan.duration_months} months`,
        order_id: orderData.orderId,
        prefill: { name: storeMeta.name, email: storeMeta.email },
        modal: {
          ondismiss: () => {
            setProcessingKey(null);
            toast({ title: "Payment cancelled", description: "You closed the payment window." });
          },
        },
        handler: async (response: any) => {
          // Verify signature server-side (skip auto subscription insert — we handle add-on row ourselves)
          const { data: verifyData, error: verifyError } = await edgeClient.functions.invoke(
            "razorpay-verify-payment",
            {
              body: {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                storeId,
                planId: `addon_${plan.addon_key}`,
                amount,
                durationMonths: plan.duration_months,
                startDateIso: startDate.toISOString(),
                skipSubscriptionInsert: true,
              },
            },
          );

          if (verifyError || !verifyData?.verified) {
            toast({
              title: "Payment verification failed",
              description: verifyError?.message || `Contact support with payment ID: ${response.razorpay_payment_id}`,
              variant: "destructive",
            });
            setProcessingKey(null);
            return;
          }

          // Activate add-on for THIS store only
          const { error: insertError } = await supabase
            .from("medico_store_addon_subscriptions" as any)
            .insert({
              store_id: storeId,
              addon_key: plan.addon_key,
              addon_plan_id: plan.id,
              amount,
              start_date: startDate.toISOString(),
              end_date: endDate.toISOString(),
              payment_status: "completed",
              upi_transaction_id: response.razorpay_payment_id,
            });

          if (insertError) {
            toast({
              title: "Activation failed",
              description: `Payment received but activation failed. Contact support with: ${response.razorpay_payment_id}`,
              variant: "destructive",
            });
            setProcessingKey(null);
            return;
          }

          try {
            await enableStoreAddonFeatures(storeId, [plan.addon_key as AddonKey]);
            window.dispatchEvent(new CustomEvent("store-addon-activated", { detail: { storeId, addonKey: plan.addon_key } }));
          } catch (activationError) {
            console.error("Add-on feature auto-enable failed:", activationError);
            toast({
              title: "Activation failed",
              description: `Payment received but feature activation failed. Contact support with: ${response.razorpay_payment_id}`,
              variant: "destructive",
            });
            setProcessingKey(null);
            return;
          }

          toast({
            title: "Add-on activated 🎉",
            description: `${plan.name} is now active for ${plan.duration_months} months.`,
          });
          if (typeof refetch === "function") refetch();
          setProcessingKey(null);
        },
      });

      rzp.on("payment.failed", (resp: any) => {
        console.error("Razorpay add-on payment failed:", resp?.error);
        toast({
          title: "Payment failed",
          description: resp?.error?.description || "Please try again.",
          variant: "destructive",
        });
        setProcessingKey(null);
      });

      rzp.open();
    } catch (err: any) {
      console.error(err);
      toast({ title: "Unexpected error", description: err?.message || "Try again.", variant: "destructive" });
      setProcessingKey(null);
    }
  };

  // Allow external triggers (e.g. from the comparison table) to start Razorpay directly.
  useEffect(() => {
    const handler = (e: Event) => {
      const key = (e as CustomEvent<string>).detail;
      const plan = plans.find((p) => p.addon_key === key && p.duration_months === 12);
      if (plan) startRazorpayPurchase(plan);
    };
    window.addEventListener("open-addon-purchase", handler as EventListener);
    return () => window.removeEventListener("open-addon-purchase", handler as EventListener);
  }, [plans, storeId, storeMeta, canBuyAddons]);

  useEffect(() => {
    const fetchPlans = async () => {
      const { data } = await supabase
        .from("medico_addon_plans" as any)
        .select("*")
        .eq("is_active", true)
        .order("duration_months", { ascending: true });
      setPlans((data as any) || []);
      setLoading(false);
    };
    fetchPlans();
  }, []);

  if (loading || addonsLoading || tierLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (plans.length === 0) return null;

  // Headless mode renders nothing — purchases are triggered by the
  // `open-addon-purchase` window event (Razorpay opens directly).
  if (headless) return null;

  return (
    <section className="mt-12 mb-8">
      <div className="text-center mb-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-600 text-xs font-semibold mb-3">
          <Puzzle className="w-3.5 h-3.5" /> Optional Add-ons
        </div>
        <h2 className="text-2xl md:text-3xl font-bold text-foreground">
          Power-up your store with add-ons
        </h2>
        <p className="text-sm text-muted-foreground mt-2">
          Sold separately — purchases and renewals require a Pro plan. Existing active add-ons remain available.
        </p>
      </div>

      <div className="flex justify-center mb-6">
        <span className="px-4 py-2 rounded-full text-xs font-semibold bg-primary text-primary-foreground shadow">
          12 Months Plan
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {OFFERED_ADDONS.map((addon) => {
          const Icon = ICONS[addon.key];
          const plan = plans.find(
            (p) => p.addon_key === addon.key && p.duration_months === duration,
          );
          const owned = hasAddon(addon.key);
          const perMonth = plan ? Math.round(plan.price / plan.duration_months) : 0;
          const isProcessing = processingKey === addon.key;

          return (
            <Card key={addon.key} className="border border-blue-500/30 bg-gradient-to-br from-blue-500/5 to-transparent">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/20 shrink-0">
                    <Icon className="w-5 h-5 text-blue-500" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-foreground">{addon.name}</h3>
                      {owned && (
                        <Badge className="bg-emerald-500 text-white text-[10px] gap-1">
                          <Check className="w-3 h-3" /> Active
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{addon.description}</p>
                  </div>
                </div>

                {plan ? (
                  <>
                    <div className="flex items-baseline justify-between border-t border-border pt-3">
                      <div>
                        <span className="text-2xl font-bold text-foreground">
                          {cs}{adjustPrice(plan.price).toLocaleString()}
                        </span>
                        <span className="text-xs text-muted-foreground ml-1">
                          / {plan.duration_months}mo
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {cs}{adjustPrice(perMonth).toLocaleString()}/mo
                      </span>
                    </div>

                    <Button
                      className="w-full rounded-full"
                      variant={owned ? "outline" : "default"}
                      onClick={() => startRazorpayPurchase(plan)}
                      disabled={!storeId || isProcessing || !canBuyAddons}
                    >
                      {isProcessing ? (
                        <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Opening payment…</>
                      ) : !canBuyAddons ? "Pro plan required" : owned ? "Renew Add-on" : "Buy Add-on"}
                    </Button>
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground italic">
                    No pricing available for {duration} months.
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
};

export default AddonPurchaseSection;
