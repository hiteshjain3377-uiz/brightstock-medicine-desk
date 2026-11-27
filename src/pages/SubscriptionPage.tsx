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

import { ADDON_CATALOG, OFFERED_ADDONS } from "@/lib/subscription-plans";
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
        .from("medico_addon_plans" as any)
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
          .from("medico_stores")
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
          .from("medico_store_subscriptions")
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
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'medico_stores', filter: `id=eq.${store.id}` },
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
      .from("medico_store_subscriptions")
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
              <div className="mb-8 mx-auto max-w-xl space-y-4">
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

              </div>


              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground mb-6">
                <Shield className="w-4 h-4" />
                <span>Secure payment • Instant activation after verification</span>
              </div>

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
