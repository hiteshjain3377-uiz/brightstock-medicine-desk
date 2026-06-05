import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, Loader2, MessageSquare, Gift, Crown, Wallet, Puzzle, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { addMonths } from "date-fns";
import { ADDON_CATALOG, type AddonKey } from "@/lib/subscription-plans";
import { useStoreCurrencyPricing } from "@/hooks/useStoreCurrencyPricing";
import { enableStoreAddonFeatures } from "@/lib/addon-activation";
import { getRazorpayBranding } from "@/lib/razorpay-branding";

interface AddonPlanRow {
  id: string;
  addon_key: AddonKey;
  name: string;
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

const loadRazorpayScript = (): Promise<boolean> =>
  new Promise((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

const AddonCheckout = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  const paramStoreId = searchParams.get("storeId");
  const [storeId] = useState<string | null>(
    paramStoreId ||
      (() => {
        try {
          const s = localStorage.getItem("currentStore");
          return s ? JSON.parse(s).id : null;
        } catch {
          return null;
        }
      })(),
  );

  const { currencySymbol: cs, adjustPrice } = useStoreCurrencyPricing(storeId);
  const [plans, setPlans] = useState<AddonPlanRow[]>([]);
  const [selected, setSelected] = useState<AddonKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [gstPercent, setGstPercent] = useState<number>(18);
  const [comboPrice, setComboPrice] = useState<number>(0);
  const [storeMeta, setStoreMeta] = useState<{ name: string; email: string }>({ name: "", email: "" });
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: settings } = await supabase
        .from("menufy_head_admin_settings")
        .select("subscription_gst_percent, addon_combo_price")
        .limit(1)
        .single();
      if (settings) {
        if ((settings as any).subscription_gst_percent != null)
          setGstPercent(Number((settings as any).subscription_gst_percent));
        setComboPrice(Number((settings as any).addon_combo_price ?? 0));
      }

      const { data: addons } = await supabase
        .from("menufy_addon_plans" as any)
        .select("*")
        .eq("is_active", true)
        .eq("duration_months", 12);
      const rows = ((addons as any) || []) as AddonPlanRow[];
      setPlans(rows);
      // Pre-select all by default
      setSelected(rows.map((r) => r.addon_key));
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (!storeId) return;
    (async () => {
      const { data } = await supabase
        .from("menufy_stores")
        .select("name, email")
        .eq("id", storeId)
        .maybeSingle();
      if (data) setStoreMeta({ name: data.name || "", email: data.email || "" });
    })();
  }, [storeId]);

  const toggle = (key: AddonKey) => {
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const selectedPlans = useMemo(() => plans.filter((p) => selected.includes(p.addon_key)), [plans, selected]);
  const addonsTotal = selectedPlans.reduce((sum, p) => sum + adjustPrice(p.price), 0);

  const allSelected = plans.length > 0 && selectedPlans.length === plans.length;
  const adjustedCombo = comboPrice > 0 ? adjustPrice(comboPrice) : 0;
  const comboDiscount =
    allSelected && adjustedCombo > 0 && adjustedCombo < addonsTotal ? addonsTotal - adjustedCombo : 0;

  const subtotal = Math.max(0, addonsTotal - comboDiscount);
  const gstAmount = Math.round(subtotal * gstPercent) / 100;
  const finalPrice = Math.round((subtotal + gstAmount) * 100) / 100;

  const handlePay = async () => {
    if (!storeId) {
      toast({ title: "Store not selected", variant: "destructive" });
      return;
    }
    if (selectedPlans.length === 0) {
      toast({ title: "Select at least one add-on", variant: "destructive" });
      return;
    }
    setIsProcessing(true);
    try {
      const ok = await loadRazorpayScript();
      if (!ok) {
        toast({ title: "Network error", description: "Could not load Razorpay.", variant: "destructive" });
        setIsProcessing(false);
        return;
      }

      const { data: orderData, error: orderError } = await edgeClient.functions.invoke(
        "razorpay-create-order",
        {
          body: {
            amount: finalPrice,
            currency: "INR",
            planId: "addon_bundle",
            storeId,
            notes: {
              addons: selectedPlans.map((p) => p.addon_key).join(","),
              storeName: storeMeta.name,
            },
          },
        },
      );

      if (orderError || !orderData?.orderId) {
        toast({ title: "Could not start payment", description: orderError?.message || "Try again.", variant: "destructive" });
        setIsProcessing(false);
        return;
      }

      const startDate = new Date();

      const rzp = new (window as any).Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        ...getRazorpayBranding(),
        description: `Add-ons (${selectedPlans.length}) • 12 months`,
        order_id: orderData.orderId,
        prefill: { name: storeMeta.name, email: storeMeta.email },
        modal: {
          ondismiss: () => {
            setIsProcessing(false);
            toast({ title: "Payment cancelled", description: "You closed the payment window." });
          },
        },
        handler: async (response: any) => {
          const { data: verifyData, error: verifyError } = await edgeClient.functions.invoke(
            "razorpay-verify-payment",
            {
              body: {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                storeId,
                planId: "addon_bundle",
                amount: finalPrice,
                durationMonths: 12,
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
            setIsProcessing(false);
            return;
          }

          const rows = selectedPlans.map((p) => ({
            store_id: storeId,
            addon_key: p.addon_key,
            addon_plan_id: p.id,
            amount: adjustPrice(p.price),
            start_date: startDate.toISOString(),
            end_date: addMonths(startDate, p.duration_months).toISOString(),
            payment_status: "completed",
            upi_transaction_id: response.razorpay_payment_id,
          }));
          const { error: insertError } = await supabase
            .from("menufy_store_addon_subscriptions" as any)
            .insert(rows);
          if (insertError) {
            toast({
              title: "Activation failed",
              description: `Payment received but activation failed. Contact support with: ${response.razorpay_payment_id}`,
              variant: "destructive",
            });
            setIsProcessing(false);
            return;
          }

          try {
            await enableStoreAddonFeatures(storeId, selectedPlans.map((p) => p.addon_key));
            window.dispatchEvent(
              new CustomEvent("store-addon-activated", {
                detail: { storeId, addonKeys: selectedPlans.map((p) => p.addon_key) },
              }),
            );
          } catch (err) {
            console.error("Feature enable failed:", err);
          }

          toast({
            title: "Add-ons activated 🎉",
            description: `${selectedPlans.length} add-on${selectedPlans.length > 1 ? "s" : ""} active for 12 months.`,
          });
          setIsProcessing(false);
          setTimeout(() => navigate("/admin/dashboard"), 1200);
        },
      });

      rzp.on("payment.failed", (resp: any) => {
        toast({
          title: "Payment failed",
          description: resp?.error?.description || "Please try again.",
          variant: "destructive",
        });
        setIsProcessing(false);
      });

      rzp.open();
    } catch (err: any) {
      console.error(err);
      toast({ title: "Unexpected error", description: err?.message || "Try again.", variant: "destructive" });
      setIsProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-5xl mx-auto px-4 py-6">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="mb-4">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>

        <div className="mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-600 text-xs font-semibold mb-2">
            <Puzzle className="w-3.5 h-3.5" /> Add-on Checkout
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Renew your add-on features</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Select the add-ons to renew. All are pre-selected by default. Each add-on is for 12 months.
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Add-on list */}
          <div className="lg:col-span-2 space-y-3">
            {plans.length === 0 && (
              <p className="text-sm text-muted-foreground">No add-on plans available.</p>
            )}
            {ADDON_CATALOG.map((addon) => {
              const plan = plans.find((p) => p.addon_key === addon.key);
              if (!plan) return null;
              const Icon = ICONS[addon.key];
              const isSelected = selected.includes(addon.key);
              const price = adjustPrice(plan.price);
              return (
                <Card
                  key={addon.key}
                  className={`cursor-pointer transition-all border ${
                    isSelected ? "border-blue-500/60 bg-blue-500/5" : "border-border hover:border-blue-500/30"
                  }`}
                  onClick={() => toggle(addon.key)}
                >
                  <CardContent className="p-4 flex items-center gap-3">
                    <Checkbox checked={isSelected} onCheckedChange={() => toggle(addon.key)} />
                    <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/20 shrink-0">
                      <Icon className="w-5 h-5 text-blue-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold text-foreground">{addon.name}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">{addon.description}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base font-bold text-foreground">
                        {cs}{price.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-muted-foreground">/ 12mo</div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Summary */}
          <div className="lg:col-span-1">
            <Card className="sticky top-4">
              <CardContent className="p-5 space-y-4">
                <h3 className="text-base font-bold text-foreground">Order Summary</h3>

                <div className="space-y-2 text-sm">
                  {selectedPlans.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">No add-ons selected</p>
                  ) : (
                    selectedPlans.map((p) => {
                      const addonDef = ADDON_CATALOG.find((a) => a.key === p.addon_key);
                      return (
                        <div key={p.id} className="flex justify-between gap-2">
                          <span className="text-muted-foreground truncate">{addonDef?.name || p.addon_key}</span>
                          <span className="font-medium text-foreground">
                            {cs}{adjustPrice(p.price).toFixed(2)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="border-t border-border pt-3 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Add-ons Total</span>
                    <span className="text-foreground">{cs}{addonsTotal.toFixed(2)}</span>
                  </div>
                  {comboDiscount > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Combo Discount</span>
                      <span>-{cs}{comboDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="text-foreground">{cs}{subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">GST ({gstPercent}%)</span>
                    <span className="text-foreground">{cs}{gstAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-base font-bold pt-2 border-t border-border">
                    <span className="text-foreground">Total</span>
                    <span className="text-foreground">{cs}{finalPrice.toFixed(2)}</span>
                  </div>
                </div>

                <Button
                  className="w-full"
                  size="lg"
                  onClick={handlePay}
                  disabled={isProcessing || selectedPlans.length === 0 || finalPrice <= 0}
                >
                  {isProcessing ? (
                    <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Opening payment…</>
                  ) : (
                    <>Pay {cs}{finalPrice.toFixed(2)}</>
                  )}
                </Button>

                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground justify-center">
                  <Shield className="w-3 h-3" /> Secured by Razorpay
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddonCheckout;
