import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, AlertCircle, Check, X, CreditCard, Clock, Shield, Loader2, CheckCircle2, PartyPopper, Minus, Play, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { addMonths } from "date-fns";
import { STARTER_FEATURES, PRO_FEATURES, LOCAL_FEATURES, canPurchaseStoreAddons, type SubscriptionPlan } from "@/lib/subscription-plans";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { AddonTermsDialog, LOCAL_PLAN_TERMS } from "@/components/AddonTermsDialog";
import { useDbPlans } from "@/hooks/useDbPlans";
import { syncSubscriptionAndTransactionById } from "@/lib/superadmin-sync";
import { useStoreCurrencyPricing } from "@/hooks/useStoreCurrencyPricing";
import AddonPurchaseSection from "@/components/subscription/AddonPurchaseSection";
import { activateStoreIfMainPlanActive } from "@/lib/store-subscription-status";

import { ADDON_CATALOG } from "@/lib/subscription-plans";
import { Puzzle } from "lucide-react";

const ADDON_HIGHLIGHT = "hsl(var(--primary))";

const ADDON_VIDEOS: Record<string, { src: string; title: string }> = {
  whatsapp_bill:  { src: "/videos/whatsapp-bill-sharing.mp4", title: "WhatsApp Bill Sharing — Demo" },
  loyalty_card:   { src: "/videos/loyalty-card.mp4",          title: "Loyalty Card — Demo" },
  membership:     { src: "/videos/membership-card.mp4",       title: "Membership — Demo" },
  virtual_wallet: { src: "/videos/virtual-wallet.mp4",        title: "Virtual Wallet — Demo" },
};

interface StoreData {
  id: string;
  name: string;
  email: string;
  status: string;
  created_at: string;
}

const SubscriptionPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isUpgrade = searchParams.get("upgrade") === "true";
  const { toast } = useToast();
  const { starterPlans, proPlans, localPlans } = useDbPlans();
  const [storeId, setStoreId] = useState<string | null>(null);
  const { tier, isLoading: tierLoading } = useSubscriptionTier(storeId);
  const canBuyAddons = canPurchaseStoreAddons(tier, tierLoading);
  const { currencySymbol: cs, adjustPrice } = useStoreCurrencyPricing(storeId);
  const [store, setStore] = useState<StoreData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFrozen, setIsFrozen] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [upiTransactionId, setUpiTransactionId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentEndDate, setCurrentEndDate] = useState<string | null>(null);
  const [videoAddon, setVideoAddon] = useState<string | null>(null);
  const [storeActivated, setStoreActivated] = useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState(5);
  const [selectedDuration, setSelectedDuration] = useState<3 | 6 | 12>(12);

  const starterPlan = starterPlans.find(p => p.duration === selectedDuration);
  const proPlan = proPlans.find(p => p.duration === selectedDuration);
  const localPlan = localPlans.find(p => p.duration === selectedDuration);
  const [addonPlans, setAddonPlans] = useState<Array<{ addon_key: string; duration_months: number; price: number }>>([]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("salezy_addon_plans" as any)
        .select("addon_key, duration_months, price")
        .eq("is_active", true);
      setAddonPlans((data as any) || []);
    })();
  }, []);

  // Auto-trigger add-on purchase when navigated with ?addon=<key>
  useEffect(() => {
    const addon = searchParams.get("addon");
    if (!addon || !storeId) return;
    const t = setTimeout(() => {
      window.dispatchEvent(new CustomEvent("open-addon-purchase", { detail: addon }));
    }, 600);
    return () => clearTimeout(t);
  }, [searchParams, storeId]);

  const getAddonPrice = (key: string) =>
    addonPlans.find(p => p.addon_key === key && p.duration_months === selectedDuration)?.price ?? null;

  useEffect(() => {
    const loadStore = async () => {
      const storedStore = localStorage.getItem("currentStore");
      if (!storedStore) { navigate("/admin/login"); return; }

      try {
        const parsed = JSON.parse(storedStore);
        const { data, error } = await supabase
          .from("salezy_stores")
          .select("id, name, email, status, created_at")
          .eq("id", parsed.id)
          .maybeSingle();

        if (!data || error) { localStorage.removeItem("currentStore"); navigate("/admin/login"); return; }

        const activeMainSubscription = data.status === "frozen"
          ? await activateStoreIfMainPlanActive(data.id)
          : null;
        const resolvedStore = activeMainSubscription ? { ...data, status: "active" } : data;

        setStore(resolvedStore);
        setStoreId(resolvedStore.id);
        setIsFrozen(resolvedStore.status === "frozen");

        const { data: subs } = await supabase
          .from("salezy_store_subscriptions")
          .select("*")
          .eq("store_id", data.id)
          .in("payment_status", ["completed", "paid"])
          .order("created_at", { ascending: false });

        if (subs && subs.length > 0) {
          const latestSub = subs[0];
          if (latestSub?.end_date) setCurrentEndDate(latestSub.end_date);
        }
      } catch {
        localStorage.removeItem("currentStore");
        navigate("/admin/login");
        return;
      }

      setIsLoading(false);
    };

    loadStore();
  }, [navigate]);

  useEffect(() => {
    if (!store?.id) return;
    const channel = supabase
      .channel('store-activation-watch')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'salezy_stores', filter: `id=eq.${store.id}` },
        (payload: any) => {
          if (payload.new.status === 'active') {
            setStoreActivated(true);
            setIsFrozen(false);
            setShowPaymentDialog(false);
          }
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [store?.id]);

  useEffect(() => {
    if (!storeActivated) return;
    const timer = setInterval(() => {
      setRedirectCountdown(prev => {
        if (prev <= 1) { clearInterval(timer); navigate("/admin/dashboard"); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [storeActivated, navigate]);

  const handleSubmitPayment = async () => {
    if (!selectedPlan || !upiTransactionId.trim() || !store) {
      toast({ title: "Transaction ID required", description: "Please enter your UPI transaction ID after payment.", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    const startDate = currentEndDate ? new Date(currentEndDate) : new Date();
    const endDate = addMonths(startDate, selectedPlan.duration);

    const { data: newSubscription, error } = await supabase
      .from("salezy_store_subscriptions")
      .insert({
        store_id: store.id,
        plan_type: selectedPlan.id,
        amount: adjustPrice(selectedPlan.price),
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

    toast({ title: "Payment submitted successfully!", description: "Your subscription will be activated once payment is verified by Super Admin." });
    setShowPaymentDialog(false);
    setSelectedPlan(null);
    setUpiTransactionId("");
    setIsSubmitting(false);
  };

  const handleBackToLogin = () => {
    localStorage.removeItem("currentStore");
    navigate("/admin/login");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // All features combined for the comparison table
  const localSet = new Set(LOCAL_FEATURES);
  const allFeatures = [
    ...STARTER_FEATURES.map(f => ({ name: f, starter: true, pro: true, local: localSet.has(f) })),
    ...PRO_FEATURES.map(f => ({ name: f, starter: false, pro: true, local: false })),
  ].sort((a, b) => {
    const count = (x: typeof a) => (x.local ? 1 : 0) + (x.starter ? 1 : 0) + (x.pro ? 1 : 0);
    return count(b) - count(a);
  });

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between px-6 py-3 border-b border-border bg-card/80 backdrop-blur-sm">
        <Button variant="ghost" size="sm" onClick={() => navigate("/admin/dashboard")} className="gap-2 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            localStorage.removeItem("currentStore");
            navigate("/admin/login");
          }}
          className="gap-2 text-red-600 hover:text-red-700 hover:bg-red-50"
        >
          <LogOut className="w-4 h-4" /> Logout
        </Button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="max-w-6xl w-full">
          {storeActivated ? (
            <div className="text-center py-16 space-y-6 animate-in fade-in zoom-in duration-500">
              <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto ring-4 ring-primary/20">
                <CheckCircle2 className="w-10 h-10 text-primary" />
              </div>
              <div>
                <h1 className="text-3xl font-bold flex items-center justify-center gap-2 text-foreground">
                  <PartyPopper className="w-7 h-7 text-primary" /> Store Activated!
                </h1>
                <p className="text-muted-foreground mt-2 max-w-md mx-auto">
                  Your store <span className="font-semibold text-foreground">"{store?.name}"</span> is now active.
                </p>
              </div>
              <div className="flex flex-col items-center gap-3">
                <div className="text-sm text-muted-foreground">
                  Redirecting in <span className="font-bold text-primary">{redirectCountdown}s</span>
                </div>
                <Button onClick={() => navigate("/admin/dashboard")}>Go to Dashboard Now</Button>
              </div>
            </div>
          ) : (
            <>
              {/* Title */}
              <div className="text-center mb-10">
                <h1 className="text-3xl md:text-4xl font-extrabold mb-3 text-foreground leading-tight">
                  Everything your store needs.<br />One simple price.
                </h1>
                <p className="text-muted-foreground max-w-lg mx-auto text-sm md:text-base">
                  Zero hidden fees. Zero surprise charges.<br />
                  Pick a plan. Start growing. It's that simple.
                </p>
                {(isFrozen || isUpgrade) && (
                  <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium">
                    <AlertCircle className="w-4 h-4" />
                    {isFrozen
                      ? `Store "${store?.name}" is frozen — subscribe to reactivate`
                      : `Upgrade to unlock more features for "${store?.name}"`
                    }
                  </div>
                )}
              </div>

              {/* Duration Selector */}
              <div className="flex justify-center gap-3 mb-10">
                {([3, 6, 12] as const).map(d => (
                  <button
                    key={d}
                    onClick={() => setSelectedDuration(d)}
                    className={`relative px-6 py-3 rounded-full text-sm font-semibold transition-all duration-200 ${
                      selectedDuration === d
                        ? "bg-primary text-primary-foreground shadow-md"
                        : "bg-white dark:bg-secondary text-muted-foreground hover:bg-muted border border-border"
                    }`}
                  >
                    {d} Months
                    {d === 12 && (
                      <Badge variant="default" className="absolute -top-2 -right-1 text-[10px] px-2 py-0 h-4">
                        Best
                      </Badge>
                    )}
                  </button>
                ))}
              </div>

              {/* Comparison Table */}
              <div className="mb-8 sm:hidden space-y-4">
                <Card className="border-2 border-dashed border-amber-500/40 bg-amber-50/30 dark:bg-amber-900/10 shadow-sm">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-lg font-bold text-foreground flex items-center gap-2">
                          Local
                          <AddonTermsDialog {...LOCAL_PLAN_TERMS} compact variant="neutral" label="Local Plan Terms" />
                        </p>
                        <div className="mt-2 text-sm text-muted-foreground">
                          <span className="font-semibold text-foreground">{cs}{adjustPrice(localPlan?.price ?? 799).toLocaleString()}</span>
                          <span className="block">{cs}{adjustPrice(localPlan?.perMonth ?? 266).toLocaleString()}/mo</span>
                          <span className="block text-[11px] mt-0.5">Data stays on your device</span>
                        </div>
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      className="w-full rounded-full"
                      onClick={() => {
                        if (localPlan) navigate(`/checkout/subscription?plan=${localPlan.id}`);
                      }}
                    >
                      Choose Local
                    </Button>
                    <div className="space-y-3 border-t border-border pt-4">
                      {allFeatures.map((f) => (
                        <div key={`local-${f.name}`} className="flex items-start justify-between gap-3">
                          <span className="text-sm text-foreground leading-snug">{f.name}</span>
                          {f.local ? (
                            <Check className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          ) : (
                            <X className="w-4 h-4 text-muted-foreground/30 shrink-0 mt-0.5" />
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-border shadow-sm">
                  <CardContent className="p-5 space-y-4">
                    <div>
                      <p className="text-lg font-bold text-foreground">Starter</p>
                      <div className="mt-2 text-sm text-muted-foreground">
                        <span className="font-semibold text-foreground">{cs}{adjustPrice(starterPlan?.price ?? 999).toLocaleString()}</span>
                        <span className="block">{cs}{adjustPrice(starterPlan?.perMonth ?? 333).toLocaleString()}/mo</span>
                        {starterPlan?.savings && (
                          <span className="block font-semibold text-emerald-600">Save {cs}{adjustPrice(starterPlan.savings).toLocaleString()}</span>
                        )}
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      className="w-full rounded-full"
                      onClick={() => {
                        if (starterPlan) navigate(`/checkout/subscription?plan=${starterPlan.id}`);
                      }}
                    >
                      Choose Starter
                    </Button>

                    <div className="space-y-3 border-t border-border pt-4">
                      {allFeatures.map((f) => (
                        <div key={`starter-${f.name}`} className="flex items-start justify-between gap-3">
                          <span className="text-sm text-foreground leading-snug">{f.name}</span>
                          {f.starter ? (
                            <Check className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                          ) : (
                            <X className="w-4 h-4 text-muted-foreground/30 shrink-0 mt-0.5" />
                          )}
                        </div>
                      ))}
                      {ADDON_CATALOG.map((addon) => (
                        <div
                          key={`starter-addon-${addon.key}`}
                          className="flex items-start justify-between gap-3 -mx-5 px-5 py-2 rounded-md"
                          style={{ backgroundColor: ADDON_HIGHLIGHT }}
                        >
                          <div className="flex-1 min-w-0">
                            <span className="text-sm font-semibold text-white leading-snug flex items-center gap-2 flex-wrap">
                              {addon.name}
                              <span className="text-[10px] uppercase bg-white/20 text-white px-1.5 py-0.5 rounded">Add-on</span>
                              {ADDON_VIDEOS[addon.key] && (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); setVideoAddon(addon.key); }}
                                  title="Watch demo"
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white/25 hover:bg-white/40 transition-colors"
                                >
                                  <Play className="w-3 h-3 text-white fill-white" />
                                </button>
                              )}
                            </span>
                            <p className="text-xs text-white/85 mt-1 leading-snug">{addon.description}</p>
                          </div>
                          <Check className="w-4 h-4 text-white shrink-0 mt-0.5" />
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2 border-primary bg-primary/5 shadow-sm overflow-hidden">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-lg font-bold text-foreground">Pro</p>
                        <div className="mt-2 text-sm text-muted-foreground">
                          <span className="font-semibold text-foreground">{cs}{adjustPrice(proPlan?.price ?? 1999).toLocaleString()}</span>
                          <span className="block">{cs}{adjustPrice(proPlan?.perMonth ?? 666).toLocaleString()}/mo</span>
                          {proPlan?.savings && (
                            <span className="block font-semibold text-primary">Save {cs}{adjustPrice(proPlan.savings).toLocaleString()}</span>
                          )}
                        </div>
                      </div>
                      <Badge className="bg-primary text-primary-foreground text-xs px-3 py-0.5 rounded-full font-semibold shrink-0">
                        Best
                      </Badge>
                    </div>

                    <Button
                      className="w-full rounded-full"
                      onClick={() => {
                        if (proPlan) navigate(`/checkout/subscription?plan=${proPlan.id}`);
                      }}
                    >
                      Choose Pro
                    </Button>

                    <div className="space-y-3 border-t border-primary/20 pt-4">
                      {allFeatures.map((f) => (
                        <div key={`pro-${f.name}`} className="flex items-start justify-between gap-3">
                          <span className="text-sm text-foreground leading-snug">{f.name}</span>
                          {f.pro ? (
                            <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                          ) : (
                            <X className="w-4 h-4 text-muted-foreground/30 shrink-0 mt-0.5" />
                          )}
                        </div>
                      ))}
                      {ADDON_CATALOG.map((addon) => (
                        <div
                          key={`pro-addon-${addon.key}`}
                          className="flex items-start justify-between gap-3 -mx-5 px-5 py-2 rounded-md"
                          style={{ backgroundColor: ADDON_HIGHLIGHT }}
                        >
                          <div className="flex-1 min-w-0">
                            <span className="text-sm font-semibold text-white leading-snug flex items-center gap-2 flex-wrap">
                              {addon.name}
                              <span className="text-[10px] uppercase bg-white/20 text-white px-1.5 py-0.5 rounded">Add-on</span>
                              {ADDON_VIDEOS[addon.key] && (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); setVideoAddon(addon.key); }}
                                  title="Watch demo"
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white/25 hover:bg-white/40 transition-colors"
                                >
                                  <Play className="w-3 h-3 text-white fill-white" />
                                </button>
                              )}
                            </span>
                            <p className="text-xs text-white/85 mt-1 leading-snug">{addon.description}</p>
                          </div>
                          <Check className="w-4 h-4 text-white shrink-0 mt-0.5" />
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="hidden sm:block overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 mb-8">
                <table className="w-full table-fixed text-sm border-separate border-spacing-x-3 border-spacing-y-0 min-w-[760px]">
                  <colgroup>
                    <col className="w-[28%]" />
                    <col className="w-[24%]" />
                    <col className="w-[24%]" />
                    <col className="w-[24%]" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th className="text-left p-5 border border-border rounded-t-xl bg-white dark:bg-card">
                        <div>
                          <span className="text-lg font-bold text-foreground">Key Features</span>
                          <p className="text-xs text-muted-foreground mt-1 font-normal">Compare plans:</p>
                        </div>
                      </th>
                      <th className="text-left p-5 border border-border rounded-t-xl bg-white dark:bg-card">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xl font-bold text-foreground">Local</span>
                            <AddonTermsDialog {...LOCAL_PLAN_TERMS} compact variant="neutral" label="Local Plan Terms" />
                          </div>

                          <div className="text-xs text-muted-foreground">
                            <span className="font-semibold">{cs}{adjustPrice(localPlan?.price ?? 799).toLocaleString()}</span>
                            <span> • {cs}{adjustPrice(localPlan?.perMonth ?? 266).toLocaleString()}/mo</span>
                            <span className="block mt-0.5 text-[10px]">Data stays on your device</span>
                          </div>
                          <Button
                            variant="outline"
                            className="w-full rounded-full"
                            onClick={() => {
                              if (localPlan) navigate(`/checkout/subscription?plan=${localPlan.id}`);
                            }}
                          >
                            Choose Local
                          </Button>
                        </div>
                      </th>
                      <th className="text-left p-5 border border-border rounded-t-xl bg-white dark:bg-card">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xl font-bold text-foreground">Starter</span>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            <span className="font-semibold">{cs}{adjustPrice(starterPlan?.price ?? 999).toLocaleString()}</span>
                            <span> • {cs}{adjustPrice(starterPlan?.perMonth ?? 333).toLocaleString()}/mo</span>
                            {starterPlan?.savings && (
                              <span className="ml-2 font-semibold text-emerald-600">Save {cs}{adjustPrice(starterPlan.savings).toLocaleString()}</span>
                            )}
                          </div>
                          <Button
                            variant="outline"
                            className="w-full rounded-full"
                            onClick={() => {
                              if (starterPlan) navigate(`/checkout/subscription?plan=${starterPlan.id}`);
                            }}
                          >
                            Choose Starter
                          </Button>
                        </div>
                      </th>
                      <th className="text-left p-5 border-2 border-primary rounded-t-xl bg-primary/5">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xl font-bold text-foreground">Pro</span>
                            <Badge className="bg-primary text-primary-foreground text-xs px-3 py-0.5 rounded-full font-semibold">
                              Popular
                            </Badge>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            <span className="font-semibold">{cs}{adjustPrice(proPlan?.price ?? 1999).toLocaleString()}</span>
                            <span> • {cs}{adjustPrice(proPlan?.perMonth ?? 666).toLocaleString()}/mo</span>
                            {proPlan?.savings && (
                              <span className="ml-2 text-primary font-semibold">Save {cs}{adjustPrice(proPlan.savings).toLocaleString()}</span>
                            )}
                          </div>
                          <Button
                            className="w-full rounded-full"
                            onClick={() => {
                              if (proPlan) navigate(`/checkout/subscription?plan=${proPlan.id}`);
                            }}
                          >
                            Choose Pro
                          </Button>
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {allFeatures.map((f, i) => {
                      return (
                        <tr key={f.name}>
                          <td className="p-4 pl-5 font-medium text-foreground border-x border-border bg-white dark:bg-card">
                            {f.name}
                          </td>
                          <td className="p-4 text-center border-x border-border bg-white dark:bg-card">
                            {f.local ? <Check className="w-5 h-5 text-amber-600 mx-auto" /> : <X className="w-4 h-4 text-muted-foreground/30 mx-auto" />}
                          </td>
                          <td className="p-4 text-center border-x border-border bg-white dark:bg-card">
                            {f.starter ? <Check className="w-5 h-5 text-muted-foreground mx-auto" /> : <X className="w-4 h-4 text-muted-foreground/30 mx-auto" />}
                          </td>
                          <td className="p-4 text-center border-x border-primary/30 bg-primary/5">
                            {f.pro ? <Check className="w-5 h-5 text-primary mx-auto" /> : <X className="w-4 h-4 text-muted-foreground/30 mx-auto" />}
                          </td>
                        </tr>
                      );
                    })}
                    <tr>
                      <td className="p-0 pt-2 align-top pr-0">
                        <div
                          className="rounded-xl overflow-hidden flex flex-col"
                          style={{ backgroundColor: ADDON_HIGHLIGHT }}
                        >
                          {ADDON_CATALOG.map((addon, i) => (
                            <div
                              key={`addon-name-${addon.key}`}
                              className={`px-4 py-2.5 flex items-center gap-2 ${i > 0 ? "border-t border-white/15" : ""}`}
                            >
                              <span className="font-semibold text-white">{addon.name}</span>
                              <span className="text-[10px] uppercase tracking-wide bg-white/20 text-white px-2 py-0.5 rounded-full">
                                Add-on
                              </span>
                              {ADDON_VIDEOS[addon.key] && (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); setVideoAddon(addon.key); }}
                                  title="Watch demo"
                                  className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-white/25 hover:bg-white/40 transition-colors"
                                >
                                  <Play className="w-3.5 h-3.5 text-white fill-white" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td colSpan={3} className="p-0 pt-2 align-top pl-0">
                        <div
                          className="rounded-xl overflow-hidden flex flex-col"
                          style={{ backgroundColor: ADDON_HIGHLIGHT }}
                        >
                          {ADDON_CATALOG.map((addon, i) => {
                            const price = getAddonPrice(addon.key) ?? addonPlans.find(p => p.addon_key === addon.key && p.duration_months === 12)?.price ?? null;
                            return (
                              <div
                                key={`addon-detail-${addon.key}`}
                                className={`px-4 py-2.5 flex items-center justify-between gap-4 ${i > 0 ? "border-t border-white/15" : ""}`}
                              >
                                {price !== null ? (
                                  <>
                                    <p className="text-xs text-white/90 leading-snug flex-1">
                                      {addon.description}
                                    </p>
                                    <div className="flex items-center gap-3 shrink-0">
                                      <div className="text-white">
                                        <span className="text-lg font-bold">{cs}{adjustPrice(price).toLocaleString()}</span>
                                        <span className="text-[11px] text-white/80 ml-1">/12mo</span>
                                      </div>
                                      <Button
                                        size="sm"
                                        variant="secondary"
                                        disabled={!canBuyAddons}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          window.dispatchEvent(new CustomEvent("open-addon-purchase", { detail: addon.key }));
                                        }}
                                        className="px-3 py-1 text-[11px] font-semibold"
                                      >
                                        {canBuyAddons ? "Buy Add-on" : "Pro plan required"}
                                      </Button>
                                    </div>
                                  </>
                                ) : (
                                  <span className="text-white/70 text-xs italic">N/A</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground mb-6">
                <Shield className="w-4 h-4" />
                <span>Secure payment • Instant activation after verification</span>
              </div>

              {/* Headless add-on purchase dialog (triggered from comparison table) */}
              <AddonPurchaseSection
                storeId={storeId}
                currencySymbol={cs}
                adjustPrice={adjustPrice}
                headless
              />
            </>
          )}
        </div>
      </main>

      {/* Payment Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5" /> Complete Payment
            </DialogTitle>
          </DialogHeader>
          
          {selectedPlan && (
            <div className="space-y-6">
              <div className="p-4 bg-white dark:bg-secondary rounded-lg border border-border">
                <div className="flex justify-between items-center">
                  <div>
                    <h4 className="font-semibold">{selectedPlan.name} Plan</h4>
                    <p className="text-sm text-muted-foreground">{selectedPlan.duration} months</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-primary">{cs}{adjustPrice(selectedPlan.price).toLocaleString()}</div>
                    <div className="text-xs text-muted-foreground">{cs}{adjustPrice(selectedPlan.perMonth).toLocaleString()}/month</div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="p-4 border border-border rounded-lg">
                  <h4 className="font-medium mb-2">Pay via UPI</h4>
                  <p className="text-sm text-muted-foreground mb-3">
                    Send {cs}{adjustPrice(selectedPlan.price).toLocaleString()} to the UPI ID below and enter the transaction ID
                  </p>
                  <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg text-center font-mono text-lg mb-4">
                    salezy@upi
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="txnId">UPI Transaction ID *</Label>
                    <Input
                      id="txnId"
                      placeholder="Enter 12-digit reference number"
                      value={upiTransactionId}
                      onChange={(e) => setUpiTransactionId(e.target.value)}
                    />
                  </div>
                </div>

                <Button 
                  className="w-full h-12 text-base" 
                  onClick={handleSubmitPayment} 
                  disabled={isSubmitting || !upiTransactionId.trim()}
                >
                  {isSubmitting ? (
                    <><Clock className="w-4 h-4 animate-spin mr-2" /> Processing...</>
                  ) : (
                    "Submit Payment"
                  )}
                </Button>

                <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Shield className="w-4 h-4" />
                  <span>Secure payment • Instant activation after verification</span>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add-on demo video dialog */}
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
              playsInline
              className="w-full rounded-lg bg-black"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SubscriptionPage;
