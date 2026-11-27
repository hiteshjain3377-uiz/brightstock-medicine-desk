import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Loader2,
  Play,
  Shield,
  Smartphone,
  Building2,
  CreditCard,
  Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { addMonths, format } from "date-fns";
import { ADDON_CATALOG, OFFERED_ADDONS, type AddonKey } from "@/lib/subscription-plans";
import { useStoreCurrencyPricing } from "@/hooks/useStoreCurrencyPricing";
import { useStoreAddons } from "@/hooks/useStoreAddons";
import { enableStoreAddonFeatures } from "@/lib/addon-activation";
import { getRazorpayBranding } from "@/lib/razorpay-branding";
import {
  PaymentStatusPanel,
  type PaymentVerificationStatus,
} from "@/components/subscription/PaymentStatusPanel";

interface AddonPlanRow {
  id: string;
  addon_key: AddonKey;
  name: string;
  duration_months: number;
  price: number;
  is_active: boolean;
}

const ADDON_VIDEOS: Record<string, { src: string; title: string; poster: string }> = {
  whatsapp_bill: {
    src: "/videos/whatsapp-bill-sharing.mp4",
    title: "WhatsApp Bill Sharing — Demo",
    poster: "/videos/whatsapp-bill-sharing-thumb.jpg",
  },
  loyalty_card: {
    src: "/videos/loyalty-card.mp4",
    title: "Loyalty Card — Demo",
    poster: "/videos/loyalty-card-thumb.jpg",
  },
  membership: {
    src: "/videos/membership-card.mp4",
    title: "Membership — Demo",
    poster: "/videos/membership-thumb.jpg",
  },
  virtual_wallet: {
    src: "/videos/virtual-wallet.mp4",
    title: "Virtual Wallet — Demo",
    poster: "/videos/virtual-wallet-thumb.jpg",
  },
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
  const { hasAddon } = useStoreAddons(storeId);
  const [plans, setPlans] = useState<AddonPlanRow[]>([]);
  const [selected, setSelected] = useState<AddonKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [gstPercent, setGstPercent] = useState<number>(18);
  const [comboPrice, setComboPrice] = useState<number>(0);
  const [storeMeta, setStoreMeta] = useState<{ name: string; email: string }>({
    name: "",
    email: "",
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [videoAddon, setVideoAddon] = useState<AddonKey | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "netbanking" | "card">("upi");

  const [promoCode, setPromoCode] = useState("");
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [promoApplied, setPromoApplied] = useState(false);
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);

  const [paymentStatus, setPaymentStatus] = useState<PaymentVerificationStatus>("idle");
  const [paymentReason, setPaymentReason] = useState<string | null>(null);
  const [lastPaymentId, setLastPaymentId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: settings } = await supabase
        .from("medico_head_admin_settings")
        .select("subscription_gst_percent, addon_combo_price")
        .limit(1)
        .single();
      if (settings) {
        if ((settings as any).subscription_gst_percent != null)
          setGstPercent(Number((settings as any).subscription_gst_percent));
        setComboPrice(Number((settings as any).addon_combo_price ?? 0));
      }

      const { data: addons } = await supabase
        .from("medico_addon_plans" as any)
        .select("*")
        .eq("is_active", true)
        .eq("duration_months", 12);
      const rows = ((addons as any) || []) as AddonPlanRow[];
      setPlans(rows);
      setSelected(rows.map((r) => r.addon_key));
      setLoading(false);
    })();
  }, []);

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

  const toggle = (key: AddonKey) => {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const selectedPlans = useMemo(
    () => plans.filter((p) => selected.includes(p.addon_key)),
    [plans, selected],
  );
  const addonsTotal = selectedPlans.reduce((sum, p) => sum + adjustPrice(p.price), 0);

  const allSelected = plans.length > 0 && selectedPlans.length === plans.length;
  const adjustedCombo = comboPrice > 0 ? adjustPrice(comboPrice) : 0;
  const comboDiscount =
    allSelected && adjustedCombo > 0 && adjustedCombo < addonsTotal
      ? addonsTotal - adjustedCombo
      : 0;

  const subtotal = Math.max(0, addonsTotal - comboDiscount - promoDiscount);
  const gstAmount = Math.round(subtotal * gstPercent) / 100;
  const finalPrice = Math.round((subtotal + gstAmount) * 100) / 100;

  const startDate = new Date();
  const endDate = addMonths(startDate, 12);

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

    const orderTotal = addonsTotal - comboDiscount;
    if (promo.min_order_value && orderTotal < promo.min_order_value) {
      toast({ title: "Minimum not met", description: `Minimum order value is ${cs}${promo.min_order_value}`, variant: "destructive" });
      setIsApplyingPromo(false);
      return;
    }

    let discount = 0;
    if (promo.discount_type === "percentage") {
      discount = (orderTotal * promo.discount_value) / 100;
      if (promo.max_discount) discount = Math.min(discount, promo.max_discount);
    } else {
      discount = promo.discount_value;
    }
    discount = Math.min(discount, orderTotal);

    setPromoDiscount(discount);
    setPromoApplied(true);
    toast({ title: "Promo applied!", description: `You saved ${cs}${discount.toFixed(2)}` });
    setIsApplyingPromo(false);
  };

  const handleRemovePromo = () => {
    setPromoCode("");
    setPromoDiscount(0);
    setPromoApplied(false);
  };

  const handlePay = async () => {
    if (!storeId) {
      toast({ title: "Store not selected", variant: "destructive" });
      return;
    }
    if (selectedPlans.length === 0) {
      toast({ title: "Select at least one add-on", variant: "destructive" });
      return;
    }
    if (finalPrice <= 0) {
      toast({ title: "Invalid amount", variant: "destructive" });
      return;
    }

    setIsProcessing(true);
    setPaymentStatus("pending");
    setPaymentReason(null);
    setLastPaymentId(null);
    try {
      const ok = await loadRazorpayScript();
      if (!ok) {
        toast({ title: "Network error", description: "Could not load Razorpay.", variant: "destructive" });
        setPaymentStatus("failed");
        setPaymentReason("Could not load Razorpay checkout script.");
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
        const reason = orderError?.message || "Order creation failed.";
        toast({ title: "Could not start payment", description: reason, variant: "destructive" });
        setPaymentStatus("failed");
        setPaymentReason(reason);
        setIsProcessing(false);
        return;
      }

      const rzp = new (window as any).Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        ...getRazorpayBranding(paymentMethod),
        description: `Add-ons (${selectedPlans.length}) • 12 months`,
        order_id: orderData.orderId,
        prefill: { name: storeMeta.name, email: storeMeta.email },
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
            const reason =
              verifyError?.message ||
              verifyData?.error ||
              `Contact support with payment ID: ${response.razorpay_payment_id}`;
            toast({ title: "Payment verification failed", description: reason, variant: "destructive" });
            setPaymentStatus("failed");
            setPaymentReason(reason);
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
            .from("medico_store_addon_subscriptions" as any)
            .insert(rows);
          if (insertError) {
            toast({
              title: "Activation failed",
              description: `Payment received but activation failed. Contact support with: ${response.razorpay_payment_id}`,
              variant: "destructive",
            });
            setPaymentStatus("failed");
            setPaymentReason(insertError.message);
            setIsProcessing(false);
            return;
          }

          try {
            await enableStoreAddonFeatures(
              storeId,
              selectedPlans.map((p) => p.addon_key),
            );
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
          setPaymentStatus("success");
          setPaymentReason(null);
          setIsProcessing(false);
          setTimeout(() => navigate("/admin/dashboard"), 1500);
        },
      });

      rzp.on("payment.failed", (resp: any) => {
        const reason = resp?.error?.description || "Payment was declined.";
        toast({ title: "Payment failed", description: reason, variant: "destructive" });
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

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
              else navigate("/admin/dashboard");
            }}
            className="gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
          {storeMeta.name && (
            <span className="text-sm text-muted-foreground">
              Store: <span className="text-foreground font-semibold">{storeMeta.name}</span>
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
            Review your add-ons and choose a payment method
          </p>
        </div>

        <div className="grid lg:grid-cols-5 gap-6 items-start">
          {/* Left: Add-ons */}
          <div className="lg:col-span-3 space-y-4">
            <Card className="border-border shadow-sm">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-foreground">Optional Add-ons</h4>
                  <span className="text-xs text-muted-foreground">12-month plan</span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  {OFFERED_ADDONS.map((addon) => {
                    const plan = plans.find((p) => p.addon_key === addon.key);
                    const hasPricing = !!plan;
                    const isActive = hasAddon(addon.key);
                    const checked = hasPricing && selected.includes(addon.key);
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
                            if (!hasPricing) return;
                            toggle(addon.key);
                          }}
                          aria-pressed={checked}
                          disabled={!hasPricing}
                          className={`w-full text-left ${!hasPricing ? "cursor-not-allowed" : ""}`}
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <h5 className="text-sm font-semibold text-foreground">{addon.name}</h5>
                            {checked && (
                              <Badge className="bg-red-500 text-white text-[9px] px-1.5 py-0 h-4 hover:bg-red-500">
                                Selected
                              </Badge>
                            )}
                            {isActive && !checked && (
                              <Badge className="bg-emerald-500 text-white text-[9px] px-1.5 py-0 h-4">
                                Active
                              </Badge>
                            )}
                            {!hasPricing && (
                              <Badge variant="secondary" className="text-[9px] px-1.5 py-0 h-4">
                                Pricing pending
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                            {addon.description}
                          </p>
                          <div className="flex items-center justify-between mt-2">
                            <span className="text-sm font-bold text-foreground">
                              {hasPricing ? (
                                <>
                                  {cs}
                                  {adjustPrice(plan!.price).toLocaleString()}
                                  <span className="text-[10px] font-normal text-muted-foreground">
                                    {" "}
                                    /12mo
                                  </span>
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
          </div>

          {/* Right: Summary + Payment */}
          <div className="lg:col-span-2">
            <div className="sticky top-16 space-y-4">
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
                        <span className="text-sm font-mono font-bold text-green-600">
                          {promoCode}
                        </span>
                        <span className="text-xs text-green-600">
                          (-{cs}
                          {promoDiscount.toFixed(2)})
                        </span>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs"
                        onClick={handleRemovePromo}
                      >
                        Remove
                      </Button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter promo code"
                        value={promoCode}
                        onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                        className="font-mono"
                      />
                      <Button
                        variant="outline"
                        onClick={handleApplyPromo}
                        disabled={isApplyingPromo || !promoCode.trim()}
                        className="shrink-0"
                      >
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
                    {selectedPlans.length === 0 ? (
                      <p className="text-xs text-muted-foreground italic">
                        No add-ons selected
                      </p>
                    ) : (
                      selectedPlans.map((p) => {
                        const def = ADDON_CATALOG.find((a) => a.key === p.addon_key);
                        return (
                          <div
                            key={p.id}
                            className="flex justify-between text-muted-foreground"
                          >
                            <span className="truncate pr-2">+ {def?.name || p.name}</span>
                            <span>
                              {cs}
                              {adjustPrice(p.price).toLocaleString()}
                            </span>
                          </div>
                        );
                      })
                    )}
                    {comboDiscount > 0 && (
                      <div className="flex justify-between text-green-600 font-medium">
                        <span>Combo Discount (all {plans.length} add-ons)</span>
                        <span>
                          -{cs}
                          {comboDiscount.toFixed(2)}
                        </span>
                      </div>
                    )}
                    {promoDiscount > 0 && (
                      <div className="flex justify-between text-green-600 font-medium">
                        <span>Promo Discount</span>
                        <span>
                          -{cs}
                          {promoDiscount.toFixed(2)}
                        </span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-border flex justify-between text-sm text-foreground">
                      <span>Subtotal</span>
                      <span>
                        {cs}
                        {subtotal.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>GST ({gstPercent}%)</span>
                      <span>
                        {cs}
                        {gstAmount.toFixed(2)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-border flex justify-between font-bold text-base text-foreground">
                      <span>Grand Total</span>
                      <span className="text-primary">
                        {cs}
                        {finalPrice.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="p-2.5 bg-secondary rounded-lg">
                      <p className="text-muted-foreground text-xs">Start Date</p>
                      <p className="font-semibold text-foreground">
                        {format(startDate, "dd MMM yyyy")}
                      </p>
                    </div>
                    <div className="p-2.5 bg-secondary rounded-lg">
                      <p className="text-muted-foreground text-xs">End Date</p>
                      <p className="font-semibold text-foreground">
                        {format(endDate, "dd MMM yyyy")}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Payment Method */}
              <Card className="border-border shadow-sm">
                <CardContent className="p-4 space-y-4">
                  <h4 className="font-bold text-foreground">Payment Method</h4>

                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "upi" as const, label: "UPI", icon: Smartphone },
                        { id: "netbanking" as const, label: "Net Banking", icon: Building2 },
                        { id: "card" as const, label: "Card", icon: CreditCard },
                      ]
                    ).map(({ id, label, icon: Icon }) => (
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
                    onClick={handlePay}
                    disabled={
                      isProcessing || selectedPlans.length === 0 || finalPrice <= 0
                    }
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin mr-2" /> Processing…
                      </>
                    ) : (
                      <>
                        Pay {cs}
                        {finalPrice.toFixed(2)}
                      </>
                    )}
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

export default AddonCheckout;
