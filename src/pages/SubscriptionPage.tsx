import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, AlertCircle, Check, CreditCard, Clock, Shield, Loader2, CheckCircle2, PartyPopper, Minus } from "lucide-react";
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
import { supabase } from "@/integrations/supabase/client";
import { addMonths } from "date-fns";
import { STARTER_FEATURES, GROWTH_FEATURES, PRO_FEATURES, type SubscriptionPlan } from "@/lib/subscription-plans";
import { useDbPlans } from "@/hooks/useDbPlans";
import { syncSubscriptionAndTransactionById } from "@/lib/superadmin-sync";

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
  const { starterPlans, growthPlans, proPlans } = useDbPlans();
  const [store, setStore] = useState<StoreData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFrozen, setIsFrozen] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [upiTransactionId, setUpiTransactionId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentEndDate, setCurrentEndDate] = useState<string | null>(null);
  const [storeActivated, setStoreActivated] = useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState(5);
  const [selectedDuration, setSelectedDuration] = useState<3 | 6 | 12>(12);

  const starterPlan = starterPlans.find(p => p.duration === selectedDuration);
  const growthPlan = growthPlans.find(p => p.duration === selectedDuration);
  const proPlan = proPlans.find(p => p.duration === selectedDuration);

  useEffect(() => {
    const loadStore = async () => {
      const storedStore = localStorage.getItem("currentStore");
      if (!storedStore) { navigate("/admin/login"); return; }

      try {
        const parsed = JSON.parse(storedStore);
        const { data, error } = await supabase
          .from("stores")
          .select("id, name, email, status, created_at")
          .eq("id", parsed.id)
          .maybeSingle();

        if (!data || error) { localStorage.removeItem("currentStore"); navigate("/admin/login"); return; }

        setStore(data);
        setIsFrozen(data.status === "frozen");

        const { data: subs } = await supabase
          .from("store_subscriptions")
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
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'stores', filter: `id=eq.${store.id}` },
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
      .from("store_subscriptions")
      .insert({
        store_id: store.id,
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
  const allFeatures = [
    ...STARTER_FEATURES.map(f => ({ name: f, starter: true, growth: true, pro: true })),
    ...GROWTH_FEATURES.map(f => ({ name: f, starter: false, growth: true, pro: true })),
    ...PRO_FEATURES.map(f => ({ name: f, starter: false, growth: false, pro: true })),
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between px-6 py-3 border-b border-border bg-card/80 backdrop-blur-sm">
        <Button variant="ghost" size="sm" onClick={handleBackToLogin} className="gap-2 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4" /> Back to Login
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
                  Everything your café needs.<br />One simple price.
                </h1>
                <p className="text-muted-foreground max-w-lg mx-auto text-sm md:text-base">
                  Zero hidden fees. Zero surprise charges.<br />
                  Pick a plan. Start growing. It's that simple.
                </p>
                {(isFrozen || isUpgrade) && (
                  <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-destructive/10 text-destructive text-sm font-medium">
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
                        : "bg-secondary text-muted-foreground hover:bg-muted border border-border"
                    }`}
                  >
                    {d} Months
                    {d === 12 && (
                      <Badge variant="destructive" className="absolute -top-2 -right-1 text-[10px] px-2 py-0 h-4">
                        Best
                      </Badge>
                    )}
                  </button>
                ))}
              </div>

              {/* Comparison Table */}
              <Card className="border-border shadow-sm overflow-hidden mb-8">
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-secondary/50">
                        <th className="text-left p-5 w-[34%]"><span className="text-2xl font-black uppercase text-primary tracking-wide">FEATURES</span></th>
                        <th className="text-center p-5 w-[22%] border-l border-border">
                          <div className="space-y-1.5">
                            <span className="text-lg font-bold text-foreground">Starter</span>
                            <div className="text-2xl font-extrabold text-foreground">
                              ₹{starterPlan?.price.toLocaleString()}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              ₹{starterPlan?.perMonth}/mo
                            </div>
                            {starterPlan?.savings && (
                              <span className="inline-block bg-green-100 text-green-700 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                                Save ₹{starterPlan.savings.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </th>
                        <th className="text-center p-5 w-[22%] border-l border-border">
                          <div className="space-y-1.5">
                            <span className="text-lg font-bold text-foreground">Growth</span>
                            <div className="text-2xl font-extrabold text-amber-600">
                              ₹{growthPlan?.price.toLocaleString()}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              ₹{growthPlan?.perMonth}/mo
                            </div>
                            {growthPlan?.savings && (
                              <span className="inline-block bg-amber-100 text-amber-700 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                                Save ₹{growthPlan.savings.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </th>
                        <th className="text-center p-5 bg-primary/10 w-[22%] border-l border-border">
                          <div className="space-y-1.5">
                            <span className="text-lg font-bold text-foreground">Pro</span>
                            <div className="text-2xl font-extrabold text-primary">
                              ₹{proPlan?.price.toLocaleString()}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              ₹{proPlan?.perMonth}/mo
                            </div>
                            {proPlan?.savings && (
                              <span className="inline-block bg-primary/10 text-primary text-xs font-semibold px-2.5 py-0.5 rounded-full">
                                Save ₹{proPlan.savings.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {allFeatures.map((f, i) => (
                        <tr key={f.name} className={`${i % 2 === 0 ? "bg-card" : "bg-secondary/30"} transition-colors`}>
                          <td className="p-3.5 pl-5 font-medium text-foreground">{f.name}</td>
                          <td className="p-3.5 text-center border-l border-border">
                            {f.starter ? <Check className="w-5 h-5 text-green-500 mx-auto" /> : <Minus className="w-5 h-5 text-muted-foreground/30 mx-auto" />}
                          </td>
                          <td className="p-3.5 text-center border-l border-border">
                            {f.growth ? <Check className="w-5 h-5 text-amber-500 mx-auto" /> : <Minus className="w-5 h-5 text-muted-foreground/30 mx-auto" />}
                          </td>
                          <td className="p-3.5 text-center border-l border-border">
                            {f.pro ? <Check className="w-5 h-5 text-primary mx-auto" /> : <Minus className="w-5 h-5 text-muted-foreground/30 mx-auto" />}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-border bg-secondary/30">
                        <td className="p-5"></td>
                        <td className="p-5 text-center border-l border-border">
                          <Button
                            variant="outline"
                            className="w-full rounded-full"
                            onClick={() => {
                              if (starterPlan) navigate(`/checkout/subscription?plan=${starterPlan.id}`);
                            }}
                          >
                            Choose Starter
                          </Button>
                        </td>
                        <td className="p-5 text-center border-l border-border">
                          <Button
                            variant="outline"
                            className="w-full rounded-full border-amber-500 text-amber-600 hover:bg-amber-50"
                            onClick={() => {
                              if (growthPlan) navigate(`/checkout/subscription?plan=${growthPlan.id}`);
                            }}
                          >
                            Choose Growth
                          </Button>
                        </td>
                        <td className="p-5 text-center border-l border-border">
                          <Button
                            className="w-full rounded-full"
                            onClick={() => {
                              if (proPlan) navigate(`/checkout/subscription?plan=${proPlan.id}`);
                            }}
                          >
                            Choose Pro
                          </Button>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </CardContent>
              </Card>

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
              <div className="p-4 bg-secondary rounded-lg">
                <div className="flex justify-between items-center">
                  <div>
                    <h4 className="font-semibold">{selectedPlan.name} Plan</h4>
                    <p className="text-sm text-muted-foreground">{selectedPlan.duration} months</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-primary">₹{selectedPlan.price.toLocaleString()}</div>
                    <div className="text-xs text-muted-foreground">₹{selectedPlan.perMonth}/month</div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="p-4 border border-border rounded-lg">
                  <h4 className="font-medium mb-2">Pay via UPI</h4>
                  <p className="text-sm text-muted-foreground mb-3">
                    Send ₹{selectedPlan.price.toLocaleString()} to the UPI ID below and enter the transaction ID
                  </p>
                  <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg text-center font-mono text-lg mb-4">
                    menufy@upi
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
    </div>
  );
};

export default SubscriptionPage;
