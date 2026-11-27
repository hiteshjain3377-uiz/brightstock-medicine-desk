import { getRazorpayBranding } from "@/lib/razorpay-branding";
import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, Crown, Smartphone, Building2, CreditCard, Shield, TrendingUp, Tag, Puzzle, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { addMonths, format, parseISO, isValid } from "date-fns";
import {
  STARTER_FEATURES,
  PRO_FEATURES,
  LOCAL_FEATURES,
  ADDON_CATALOG, OFFERED_ADDONS,
  type PlanTier,
  type AddonKey,
} from "@/lib/subscription-plans";
import { useDbPlans } from "@/hooks/useDbPlans";
import { useStoreAddons } from "@/hooks/useStoreAddons";
import { useStoreCurrencyPricing } from "@/hooks/useStoreCurrencyPricing";
import { sendSubscriptionConfirmationEmail, buildPlanLabel, getPlanTierLabel } from "@/lib/subscription-email";
import { enableStoreAddonFeatures } from "@/lib/addon-activation";
import { PaymentStatusPanel, type PaymentVerificationStatus } from "@/components/subscription/PaymentStatusPanel";
import { AddonTermsDialog, LOCAL_PLAN_TERMS } from "@/components/AddonTermsDialog";

interface AddonPlanRow {
  id: string;
  addon_key: AddonKey;
  name: string;
  duration_months: number;
  price: number;
  is_active: boolean;
}

const ADDON_VIDEOS: Record<string, { src: string; title: string; poster: string }> = {
  whatsapp_bill:  { src: "/videos/whatsapp-bill-sharing.mp4", title: "WhatsApp Bill Sharing — Demo", poster: "/videos/whatsapp-bill-sharing-thumb.jpg" },
  loyalty_card:   { src: "/videos/loyalty-card.mp4",          title: "Loyalty Card — Demo",          poster: "/videos/loyalty-card-thumb.jpg" },
  membership:     { src: "/videos/membership-card.mp4",       title: "Membership — Demo",            poster: "/videos/membership-thumb.jpg" },
  virtual_wallet: { src: "/videos/virtual-wallet.mp4",        title: "Virtual Wallet — Demo",        poster: "/videos/virtual-wallet-thumb.jpg" },
};

const SubscriptionCheckout = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { starterPlans, proPlans, localPlans, getPlanById } = useDbPlans();

  const planId = searchParams.get("plan");
  const paramStoreId = searchParams.get("storeId");
  const currentEndDate = searchParams.get("endDate");

  const [resolvedStoreId, setResolvedStoreId] = useState<string | null>(paramStoreId || (() => {
    try { const s = localStorage.getItem("currentStore"); return s ? JSON.parse(s).id : null; } catch { return null; }
  })());
  const { currencySymbol: cs, adjustPrice } = useStoreCurrencyPricing(resolvedStoreId);
  const [selectedDuration, setSelectedDuration] = useState<3 | 6 | 12>(12);
  const [selectedTier, setSelectedTier] = useState<PlanTier>("local");
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "netbanking" | "card">("upi");
  const [storeName, setStoreName] = useState("");
  const [storeEmail, setStoreEmail] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [promoApplied, setPromoApplied] = useState(false);
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);
  const { hasAddon } = useStoreAddons(resolvedStoreId);
  const [addonPlans, setAddonPlans] = useState<AddonPlanRow[]>([]);
  const [selectedAddons, setSelectedAddons] = useState<AddonKey[]>([]);
  const [videoAddon, setVideoAddon] = useState<AddonKey | null>(null);
  
  const [gstPercent, setGstPercent] = useState<number>(18);
  const [comboPrice, setComboPrice] = useState<number>(0);

  useEffect(() => {
    const fetchSettings = async () => {
      const { data } = await supabase
        .from("medico_head_admin_settings")
        .select("subscription_gst_percent, addon_combo_price")
        .limit(1)
        .single();
      if (data) {
        if ((data as any).subscription_gst_percent != null) {
          setGstPercent(Number((data as any).subscription_gst_percent));
        }
        setComboPrice(Number((data as any).addon_combo_price ?? 0));
      }
    };
    fetchSettings();
  }, []);

  useEffect(() => {
    const fetchAddons = async () => {
      const { data } = await supabase
        .from("medico_addon_plans" as any)
        .select("*")
        .eq("is_active", true)
        .eq("duration_months", 12);
      const rows = ((data as any) || []) as AddonPlanRow[];
      setAddonPlans(rows);
    };
    fetchAddons();
  }, []);

  // Auto-select all add-ons by default (not allowed on Local plan)
  useEffect(() => {
    if (addonPlans.length === 0) return;
    if (selectedTier === "local") {
      setSelectedAddons([]);
      return;
    }
    setSelectedAddons(addonPlans.map((p) => p.addon_key));
  }, [addonPlans, selectedTier]);


  const initializedFromUrl = useRef(false);
  useEffect(() => {
    if (initializedFromUrl.current) return;
    if (!planId) return;
    const plan = getPlanById(planId);
    if (plan && plan.tier === "local") {
      setSelectedTier(plan.tier);
      setSelectedDuration(plan.duration as 3 | 6 | 12);
      initializedFromUrl.current = true;
    }
  }, [planId, getPlanById]);

  const selectedPlan =
    selectedTier === "pro"
      ? proPlans.find((p) => p.duration === selectedDuration)
      : selectedTier === "local"
        ? localPlans.find((p) => p.duration === selectedDuration)
        : starterPlans.find((p) => p.duration === selectedDuration);

  useEffect(() => {
    let storeId = paramStoreId;
    if (!storeId) {
      try {
        const stored = localStorage.getItem("currentStore");
        if (stored) {
          const parsed = JSON.parse(stored);
          storeId = parsed.id;
          setResolvedStoreId(parsed.id);
        }
      } catch {}
    }
    if (!storeId) {
      navigate("/subscription");
      return;
    }
    const fetchStore = async () => {
      const { data } = await supabase
        .from("medico_stores")
        .select("name, email")
        .eq("id", storeId!)
        .single();
      if (data) {
        setStoreName(data.name);
        setStoreEmail(data.email || "");
      }
    };
    fetchStore();
  }, [paramStoreId, navigate]);

  const getSubscriptionDates = () => {
    let startDate = new Date();
    if (currentEndDate) {
      try {
        const parsed = parseISO(currentEndDate);
        if (isValid(parsed)) startDate = parsed;
      } catch {
        startDate = new Date();
      }
    }
    const endDate = addMonths(startDate, selectedPlan?.duration || 0);
    return { startDate, endDate };
  };

  const adjustedPlanPrice = adjustPrice(selectedPlan?.price || 0);
  const adjustedPerMonth = adjustPrice(selectedPlan?.perMonth || 0);
  const adjustedSavings = selectedPlan?.savings ? adjustPrice(selectedPlan.savings) : null;

  
  const selectedAddonPlans = addonPlans.filter((p) => selectedAddons.includes(p.addon_key));
  const addonsTotal = selectedAddonPlans.reduce((sum, p) => sum + adjustPrice(p.price), 0);

  // Combo discount: applies when ALL active add-ons are selected and a combo price is configured.
  const allAddonsSelected =
    addonPlans.length > 0 &&
    selectedAddonPlans.length === addonPlans.length;
  const adjustedComboPrice = comboPrice > 0 ? adjustPrice(comboPrice) : 0;
  const comboDiscount =
    allAddonsSelected && adjustedComboPrice > 0 && adjustedComboPrice < addonsTotal
      ? addonsTotal - adjustedComboPrice
      : 0;

  const subtotal = Math.max(0, adjustedPlanPrice + addonsTotal - comboDiscount - promoDiscount);
  const gstAmount = Math.round(subtotal * gstPercent) / 100;
  const finalPrice = Math.round((subtotal + gstAmount) * 100) / 100;

  const isLocalTier = selectedTier === "local";

  const toggleAddon = (key: AddonKey) => {
    if (isLocalTier) return;
    setSelectedAddons((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };


  const handleApplyPromo = async () => {
    if (!promoCode.trim()) return;
    setIsApplyingPromo(true);
    const { data, error } = await supabase
      .from("medico_registration_promo_codes")
      .select("*")
      .eq("code", promoCode.trim().toUpperCase())
      .eq("is_active", true)
      .single();

    if (error || !data) {
      toast({ title: "Invalid promo code", description: "This code doesn't exist or is inactive.", variant: "destructive" });
      setIsApplyingPromo(false);
      return;
    }

    const promo = data as any;
    if (promo.applies_to === "registration") {
      toast({ title: "Invalid code", description: "This code is only for registration.", variant: "destructive" });
      setIsApplyingPromo(false);
      return;
    }
    // Check if promo is restricted to specific plans
    if (promo.applicable_plan_ids && promo.applicable_plan_ids.length > 0 && selectedPlan) {
      if (!promo.applicable_plan_ids.includes(selectedPlan.id)) {
        toast({ title: "Not applicable", description: "This promo code is not valid for the selected plan.", variant: "destructive" });
        setIsApplyingPromo(false);
        return;
      }
    }
    if (promo.usage_limit && promo.used_count >= promo.usage_limit) {
      toast({ title: "Code expired", description: "This promo code has reached its usage limit.", variant: "destructive" });
      setIsApplyingPromo(false);
      return;
    }
    if (promo.valid_until && new Date(promo.valid_until) < new Date()) {
      toast({ title: "Code expired", description: "This promo code has expired.", variant: "destructive" });
      setIsApplyingPromo(false);
      return;
    }

    let discount = 0;
    const orderTotal = selectedPlan?.price || 0;
    if (promo.min_order_value && orderTotal < promo.min_order_value) {
      toast({ title: "Minimum not met", description: `Minimum order value is ${cs}${promo.min_order_value}`, variant: "destructive" });
      setIsApplyingPromo(false);
      return;
    }

    if (promo.discount_type === "percentage") {
      discount = (orderTotal * promo.discount_value) / 100;
      if (promo.max_discount) discount = Math.min(discount, promo.max_discount);
    } else {
      discount = promo.discount_value;
    }

    setPromoDiscount(Math.min(discount, orderTotal));
    setPromoApplied(true);
    toast({ title: "Promo code applied!", description: `You saved ${cs}${Math.min(discount, orderTotal)}` });
    setIsApplyingPromo(false);
  };

  const handleRemovePromo = () => {
    setPromoCode("");
    setPromoDiscount(0);
    setPromoApplied(false);
  };

  const sendSubscriptionEmail = () => {
    if (!storeEmail || !selectedPlan || !resolvedStoreId) return;
    const dates = getSubscriptionDates();
    // Stable, deterministic id so retries are idempotent.
    const subscriptionId = `${resolvedStoreId.slice(0, 8)}-${selectedPlan.id}-${dates.startDate.getTime()}`;
    sendSubscriptionConfirmationEmail({
      subscriptionId,
      recipientEmail: storeEmail,
      ownerName: storeName || "Store Owner",
      storeName,
      planLabel: buildPlanLabel(selectedPlan.id, selectedPlan.name),
      tierLabel: getPlanTierLabel(selectedPlan.id),
      durationMonths: selectedPlan.duration,
      startDate: dates.startDate,
      endDate: dates.endDate,
      amount: finalPrice,
      subtotal,
      gstAmount,
      gstPercent,
      currencySymbol: cs,
      paymentMethod: paymentMethod === "upi" ? "UPI" : paymentMethod === "card" ? "Card" : "Net Banking",
      loginUrl: `${window.location.origin}/admin/login`,
    });
  };

  const loadRazorpayScript = (): Promise<boolean> =>
    new Promise((resolve) => {
      if ((window as any).Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<PaymentVerificationStatus>("idle");
  const [paymentReason, setPaymentReason] = useState<string | null>(null);
  const [lastPaymentId, setLastPaymentId] = useState<string | null>(null);

  const handlePayNow = async () => {
    if (!selectedPlan || !resolvedStoreId) return;
    if (finalPrice <= 0) {
      toast({ title: "Invalid amount", description: "Order total must be greater than zero.", variant: "destructive" });
      return;
    }

    setIsProcessing(true);
    setPaymentStatus("pending");
    setPaymentReason(null);
    setLastPaymentId(null);
    try {
      const ok = await loadRazorpayScript();
      if (!ok) {
        toast({ title: "Network error", description: "Could not load Razorpay. Check your connection.", variant: "destructive" });
        setPaymentStatus("failed");
        setPaymentReason("Could not load Razorpay checkout script.");
        setIsProcessing(false);
        return;
      }

      // 1. Create order on server
      const { data: orderData, error: orderError } = await edgeClient.functions.invoke(
        "razorpay-create-order",
        {
          body: {
            amount: finalPrice,
            currency: "INR",
            planId: selectedPlan.id,
            storeId: resolvedStoreId,
            notes: { storeName, planName: selectedPlan.name, duration: selectedPlan.duration },
          },
        },
      );

      if (orderError || !orderData?.orderId) {
        const reason = orderError?.message || "Order creation failed.";
        toast({ title: "Could not start payment", description: reason, variant: "destructive" });
        setPaymentStatus("failed");
        setPaymentReason(reason);
        setIsProcessing(false);
        return;
      }

      const { startDate } = getSubscriptionDates();

      // 2. Open Razorpay Checkout
      const rzp = new (window as any).Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        ...getRazorpayBranding(paymentMethod),
        description: `${selectedPlan.name} Plan • ${selectedPlan.duration} months`,
        order_id: orderData.orderId,
        prefill: {
          name: storeName,
          email: storeEmail,
        },
        modal: {
          ondismiss: () => {
            setIsProcessing(false);
            setPaymentStatus("failed");
            setPaymentReason("You closed the payment window before completing payment.");
            toast({ title: "Payment cancelled", description: "You closed the payment window." });
          },
        },
        handler: async (response: any) => {
          setLastPaymentId(response.razorpay_payment_id);
          setPaymentStatus("verifying");
          // 3. Verify on server and activate subscription
          const { data: verifyData, error: verifyError } = await edgeClient.functions.invoke(
            "razorpay-verify-payment",
            {
              body: {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                storeId: resolvedStoreId,
                planId: selectedPlan.id,
                amount: finalPrice,
                durationMonths: selectedPlan.duration,
                startDateIso: startDate.toISOString(),
              },
            },
          );

          if (verifyError || !verifyData?.verified) {
            const reason =
              verifyError?.message ||
              verifyData?.error ||
              verifyData?.details ||
              "Signature verification failed. Contact support with the payment ID.";
            toast({
              title: "Payment verification failed",
              description: `${reason} • Payment ID: ${response.razorpay_payment_id}`,
              variant: "destructive",
            });
            setPaymentStatus("failed");
            setPaymentReason(reason);
            setIsProcessing(false);
            return;
          }

          // Send confirmation email (fire and forget)
          sendSubscriptionEmail();

          // Activate selected add-ons (12-month) alongside the plan
          if (selectedAddonPlans.length > 0 && resolvedStoreId) {
            const addonRows = selectedAddonPlans.map((p) => ({
              store_id: resolvedStoreId,
              addon_key: p.addon_key,
              addon_plan_id: p.id,
              amount: adjustPrice(p.price),
              start_date: startDate.toISOString(),
              end_date: addMonths(startDate, p.duration_months).toISOString(),
              payment_status: "completed",
              upi_transaction_id: response.razorpay_payment_id,
            }));
            const { error: addonError } = await supabase.from("medico_store_addon_subscriptions" as any).insert(addonRows);
            if (addonError) throw addonError;
            await enableStoreAddonFeatures(resolvedStoreId, selectedAddonPlans.map((p) => p.addon_key));
          }

          toast({
            title: "Payment successful 🎉",
            description: `${selectedPlan.name} plan activated for ${selectedPlan.duration} months.`,
          });

          setPaymentStatus("success");
          setPaymentReason(null);
          setIsProcessing(false);
          setTimeout(() => navigate("/admin/dashboard"), 1500);
        },
      });

      rzp.on("payment.failed", (resp: any) => {
        console.error("Razorpay payment failed:", resp?.error);
        const reason = resp?.error?.description || resp?.error?.reason || "Payment was declined.";
        toast({
          title: "Payment failed",
          description: reason,
          variant: "destructive",
        });
        setPaymentStatus("failed");
        setPaymentReason(reason);
        setIsProcessing(false);
      });

      rzp.open();
    } catch (err: any) {
      console.error(err);
      const reason = err?.message || "Unexpected error during payment.";
      toast({ title: "Unexpected error", description: reason, variant: "destructive" });
      setPaymentStatus("failed");
      setPaymentReason(reason);
      setIsProcessing(false);
    }
  };


  if (!selectedPlan) return null;

  const { startDate, endDate } = getSubscriptionDates();
  const features =
    selectedTier === "pro"
      ? [...STARTER_FEATURES, ...PRO_FEATURES]
      : selectedTier === "local"
        ? LOCAL_FEATURES
        : STARTER_FEATURES;

  const tierCycle: PlanTier[] = ["local"];
  const tierLabel = (t: PlanTier) =>
    t === "local" ? "Local" : t.charAt(0).toUpperCase() + t.slice(1);
  const nextTier = (): PlanTier => {
    const idx = tierCycle.indexOf(selectedTier);
    return tierCycle[(idx + 1) % tierCycle.length];
  };
  const switchTier = (t: PlanTier) => {
    setSelectedTier(t);
    handleRemovePromo();
    if (t === "local") setSelectedAddons([]);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (window.history.length > 1) navigate(-1);
              else navigate("/subscription");
            }}
            className="gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
          {storeName && (
            <span className="text-sm text-muted-foreground">
              Store: <span className="text-foreground font-semibold">{storeName}</span>
            </span>
          )}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6 md:py-8">
        {/* Title */}
        <div className="text-center mb-6">
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            Complete Your Purchase
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Review your plan and choose a payment method
          </p>
        </div>

        <div className="grid lg:grid-cols-5 gap-6 items-start">
          {/* Left: Plan + Features */}
          <div className="lg:col-span-3 space-y-4">
            {/* Add-ons (moved above plan) */}
            {OFFERED_ADDONS.length > 0 && addonPlans.length > 0 && (
              <Card className={`border-border shadow-sm ${isLocalTier ? "opacity-60" : ""}`}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-foreground">
                      Optional Add-ons
                    </h4>
                    <span className="text-xs text-muted-foreground">12-month plan</span>
                  </div>
                  {isLocalTier && (
                    <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded px-2 py-1.5">
                      Add-ons are only available on Starter or Pro plans. Switch tier to enable them.
                    </p>
                  )}
                  <div className="grid sm:grid-cols-2 gap-3">
                    {OFFERED_ADDONS.map((addon) => {
                      const plan = addonPlans.find((p) => p.addon_key === addon.key);
                      const hasPricing = !!plan;
                      const isActive = hasAddon(addon.key);
                      const checked = hasPricing && selectedAddons.includes(addon.key);
                      const video = ADDON_VIDEOS[addon.key];
                      return (
                        <div
                          key={addon.key}
                          className={`p-3 rounded-xl border-2 transition-all ${
                            checked
                              ? "border-red-500 bg-red-50 dark:bg-red-500/10"
                              : isActive
                              ? "border-emerald-500/40 bg-emerald-500/5"
                              : "border-muted bg-muted/40 hover:border-red-400/40"
                          }`}
                        >
                          {video && (
                            <button
                              type="button"
                              onClick={() => setVideoAddon(addon.key)}
                              className="relative w-full aspect-video rounded-lg overflow-hidden bg-muted mb-3 group"
                            >
                              <img
                                src={video.poster}
                                alt={addon.name}
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                              <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition">
                                <div className="w-9 h-9 rounded-full bg-background/90 flex items-center justify-center shadow">
                                  <Play className="w-4 h-4 text-primary fill-primary ml-0.5" />
                                </div>
                              </div>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (!hasPricing || isLocalTier) return;
                              toggleAddon(addon.key);
                            }}
                            aria-pressed={checked}
                            disabled={!hasPricing || isLocalTier}
                            className={`w-full text-left ${(!hasPricing || isLocalTier) ? "cursor-not-allowed" : ""}`}
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <h5 className="text-sm font-semibold text-foreground">{addon.name}</h5>
                              {checked && (
                                <Badge className="bg-red-500 text-white text-[9px] px-1.5 py-0 h-4 hover:bg-red-500">Selected</Badge>
                              )}
                              {isActive && !checked && (
                                <Badge className="bg-emerald-500 text-white text-[9px] px-1.5 py-0 h-4">Active</Badge>
                              )}
                              {!hasPricing && (
                                <Badge variant="secondary" className="text-[9px] px-1.5 py-0 h-4">Pricing pending</Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                              {addon.description}
                            </p>
                            <div className="flex items-center justify-between mt-2">
                              <span className="text-sm font-bold text-foreground">
                                {hasPricing ? (
                                  <>
                                    {cs}{adjustPrice(plan!.price).toLocaleString()}
                                    <span className="text-[10px] font-normal text-muted-foreground"> /12mo</span>
                                  </>
                                ) : (
                                  <span className="text-[11px] font-normal text-muted-foreground">
                                    Ask admin to set price
                                  </span>
                                )}
                              </span>
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}


            {/* Plan selector card */}
            <Card className="border-border shadow-sm">
              <CardContent className="p-0">
                {/* Plan header */}
                <div className="p-4 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div>
                      <h3 className="font-bold text-foreground flex items-center gap-2">
                        {selectedPlan.name} Plan
                        {selectedTier === "local" && (
                          <AddonTermsDialog {...LOCAL_PLAN_TERMS} compact variant="neutral" label="Local Plan Terms" />
                        )}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {selectedDuration} months • {cs}{adjustedPerMonth.toLocaleString()}/mo
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 p-0.5 rounded-full bg-secondary">
                    {tierCycle.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => switchTier(t)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                          selectedTier === t
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {tierLabel(t)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Duration pills */}
                <div className="px-4 py-3 border-b border-border flex gap-2">
                  {([3, 6, 12] as const).map((d) => (
                    <button
                      key={d}
                      onClick={() => { setSelectedDuration(d); handleRemovePromo(); }}
                      className={`relative px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                        selectedDuration === d
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-secondary text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {d} mo
                      {d === 12 && (
                        <Badge variant="default" className="absolute -top-2 -right-2 text-[9px] px-1.5 py-0 h-4">
                          Best
                        </Badge>
                      )}
                    </button>
                  ))}
                </div>

                {/* Features grid */}
                <div className="p-4">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                    What's included
                  </h4>
                  <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1.5">
                    {features.map((feature) => (
                      <div key={feature} className="flex items-center gap-2 py-1">
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 ${
                          selectedTier === "pro"
                            ? "bg-primary/10 text-primary"
                            : "bg-green-100 text-green-600"
                        }`}>
                          <Check className="w-2.5 h-2.5" />
                        </div>
                        <span className="text-sm text-foreground">{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right: Summary + Payment */}
          <div className="lg:col-span-2">
            <div className="sticky top-16 space-y-4">
              {/* Payment verification status */}
              <PaymentStatusPanel
                status={paymentStatus}
                reason={paymentReason}
                paymentId={lastPaymentId}
              />

              {/* Promo Code */}
              <Card className="border-border shadow-sm">
                <CardContent className="p-4 space-y-3">
                  <h4 className="font-bold text-foreground flex items-center gap-2">
                    <Tag className="w-4 h-4" /> Promo Code
                  </h4>
                  {promoApplied ? (
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-green-500/10 border border-green-500/30">
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-green-600" />
                        <span className="text-sm font-mono font-bold text-green-600">{promoCode}</span>
                        <span className="text-xs text-green-600">(-{cs}{promoDiscount})</span>
                      </div>
                      <Button variant="ghost" size="sm" className="text-xs" onClick={handleRemovePromo}>Remove</Button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter promo code"
                        value={promoCode}
                        onChange={e => setPromoCode(e.target.value.toUpperCase())}
                        className="font-mono"
                      />
                      <Button variant="outline" onClick={handleApplyPromo} disabled={isApplyingPromo || !promoCode.trim()} className="shrink-0">
                        {isApplyingPromo ? "..." : "Apply"}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Order Summary */}
              <Card className="border-border shadow-sm">
                <CardContent className="p-4 space-y-4">
                  <h4 className="font-bold text-foreground">Order Summary</h4>

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between text-muted-foreground">
                      <span>{selectedPlan.name} ({selectedPlan.duration} mo)</span>
                      <span>{cs}{adjustedPlanPrice.toLocaleString()}</span>
                    </div>
                    {selectedPlan.savings && (
                      <div className="flex justify-between text-green-600 font-medium">
                        <span>Savings</span>
                        <span>-{cs}{adjustedSavings?.toLocaleString()}</span>
                      </div>
                    )}
                    {selectedAddonPlans.map((p) => {
                      const def = ADDON_CATALOG.find((a) => a.key === p.addon_key);
                      return (
                        <div key={p.id} className="flex justify-between text-muted-foreground">
                          <span className="truncate pr-2">+ {def?.name || p.name}</span>
                          <span>{cs}{adjustPrice(p.price).toLocaleString()}</span>
                        </div>
                      );
                    })}
                    {comboDiscount > 0 && (
                      <div className="flex justify-between text-green-600 font-medium">
                        <span>Combo Discount (all 4 add-ons)</span>
                        <span>-{cs}{comboDiscount.toLocaleString()}</span>
                      </div>
                    )}
                    {promoDiscount > 0 && (
                      <div className="flex justify-between text-green-600 font-medium">
                        <span>Promo Discount</span>
                        <span>-{cs}{promoDiscount.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-border flex justify-between text-sm text-foreground">
                      <span>Subtotal</span>
                      <span>{cs}{subtotal.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>GST ({gstPercent}%)</span>
                      <span>{cs}{gstAmount.toFixed(2)}</span>
                    </div>
                    <div className="pt-2 border-t border-border flex justify-between font-bold text-base text-foreground">
                      <span>Grand Total</span>
                      <span className="text-primary">{cs}{finalPrice.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Dates */}
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="p-2.5 bg-secondary rounded-lg">
                      <p className="text-muted-foreground text-xs">Start Date</p>
                      <p className="font-semibold text-foreground">{format(startDate, "dd MMM yyyy")}</p>
                    </div>
                    <div className="p-2.5 bg-secondary rounded-lg">
                      <p className="text-muted-foreground text-xs">End Date</p>
                      <p className="font-semibold text-foreground">{format(endDate, "dd MMM yyyy")}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Payment Method */}
              <Card className="border-border shadow-sm">
                <CardContent className="p-4 space-y-4">
                  <h4 className="font-bold text-foreground">Payment Method</h4>

                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { id: "upi" as const, label: "UPI", icon: Smartphone },
                      { id: "netbanking" as const, label: "Net Banking", icon: Building2 },
                      { id: "card" as const, label: "Card", icon: CreditCard },
                    ]).map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        onClick={() => setPaymentMethod(id)}
                        className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 text-xs font-semibold transition-all ${
                          paymentMethod === id
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-border bg-secondary text-muted-foreground hover:border-primary/30"
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        {label}
                      </button>
                    ))}
                  </div>

                  <p className="text-xs text-muted-foreground text-center">
                    You'll be redirected to complete payment securely
                  </p>

                  <Button
                    className="w-full h-11 text-base rounded-xl"
                    onClick={handlePayNow}
                    disabled={isProcessing}
                  >
                    {isProcessing ? "Processing…" : `Pay ${cs}${finalPrice.toLocaleString()}`}
                  </Button>

                  <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                    <Shield className="w-3.5 h-3.5" />
                    <span>Secure payment • Instant activation</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={!!videoAddon} onOpenChange={(o) => !o && setVideoAddon(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{videoAddon ? ADDON_VIDEOS[videoAddon].title : ""}</DialogTitle>
          </DialogHeader>
          {videoAddon && (
            <video
              src={ADDON_VIDEOS[videoAddon].src}
              controls
              autoPlay
              className="w-full rounded-lg bg-black"
            />
          )}
        </DialogContent>
      </Dialog>

    </div>
  );
};

export default SubscriptionCheckout;
