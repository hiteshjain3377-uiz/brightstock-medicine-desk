// SALEzy-branded payment page. Customers land here from the "Proceed to Pay"
// button in the payment-request email. They see:
//   • their store name + the plan/add-ons being purchased
//   • a clean price breakdown (registration fee, plan, add-ons, total)
//   • the list of features included
// Clicking "Pay Now" opens the standard Razorpay JS checkout popup with the
// same Bisionn branding used everywhere else in MEDIco.

import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, Check, Shield, AlertTriangle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { getRazorpayBranding } from "@/lib/razorpay-branding";
import {
  STARTER_FEATURES,
  PRO_FEATURES,
  LOCAL_FEATURES,
  ADDON_CATALOG,
  type AddonKey,
} from "@/lib/subscription-plans";
import { SOFTWARE_LOGO_URL as salezyLogo } from "@/lib/brand";

interface AddonLine {
  addon_key: string;
  price: number;
  duration_months: number;
}

interface Summary {
  pendingId: string;
  amount: number;
  currency: string;
  currencySymbol: string;
  storeName: string | null;
  ownerName: string | null;
  ownerEmail: string;
  ownerContact: string;
  plan: { id: string; name: string; duration: number; price: number } | null;
  planPrice: number | null;
  registrationFee: number;
  addons: AddonLine[];
  totalAmount: number;
  status: string;
  alreadyPaid: boolean;
  createdStoreId: string | null;
}

interface RazorpayInit {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
}

const formatMoney = (n: number, sym = "₹") =>
  `${sym}${(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const loadRazorpayScript = (): Promise<boolean> =>
  new Promise((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

const getPlanTier = (planId?: string | null): "starter" | "pro" | "local" => {
  if (!planId) return "starter";
  if (planId.startsWith("pro")) return "pro";
  if (planId.startsWith("local")) return "local";
  return "starter";
};

const getPlanFeatures = (planId?: string | null) => {
  const tier = getPlanTier(planId);
  if (tier === "pro") return [...STARTER_FEATURES, ...PRO_FEATURES];
  if (tier === "local") return LOCAL_FEATURES;
  return STARTER_FEATURES;
};

const StoreSignupPay = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [params] = useSearchParams();
  const pendingId = params.get("pending_id") || "";

  const [summary, setSummary] = useState<Summary | null>(null);
  const [rzp, setRzp] = useState<RazorpayInit | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isPaying, setIsPaying] = useState(false);
  const payLockRef = useRef(false);

  useEffect(() => {
    if (!pendingId) {
      setLoadError("Missing payment reference.");
      return;
    }
    (async () => {
      const { data, error } = await edgeClient.functions.invoke(
        "pending-store-checkout",
        { body: { action: "info", pendingId } },
      );
      if (error || !data?.summary) {
        setLoadError(
          (data as any)?.error || error?.message || "Could not load payment.",
        );
        return;
      }
      setSummary(data.summary as Summary);
      if (data.razorpay) setRzp(data.razorpay as RazorpayInit);
      if ((data.summary as Summary).alreadyPaid) {
        // If the store is already created, send them to the credentials page.
        navigate(`/store-signup/payment-callback?pending_id=${pendingId}`, {
          replace: true,
        });
      }
    })();
  }, [pendingId, navigate]);

  const handlePayNow = async () => {
    if (payLockRef.current || !summary || !rzp) return;
    payLockRef.current = true;
    setIsPaying(true);
    try {
      const ok = await loadRazorpayScript();
      if (!ok) {
        toast({
          title: "Couldn't load Razorpay",
          description: "Check your internet connection and try again.",
          variant: "destructive",
        });
        payLockRef.current = false;
        setIsPaying(false);
        return;
      }

      const checkout = new (window as any).Razorpay({
        key: rzp.keyId,
        amount: rzp.amount,
        currency: rzp.currency,
        order_id: rzp.orderId,
        ...getRazorpayBranding(),
        description: summary.plan
          ? `${summary.plan.name} • ${summary.plan.duration} months`
          : "MEDIco Local Store Registration",
        prefill: {
          name: summary.ownerName || "",
          email: summary.ownerEmail,
          contact: summary.ownerContact,
        },
        modal: {
          ondismiss: () => {
            payLockRef.current = false;
            setIsPaying(false);
          },
        },
        handler: async (resp: any) => {
          try {
            const { data, error } = await edgeClient.functions.invoke(
              "pending-store-checkout",
              {
                body: {
                  action: "verify",
                  pendingId,
                  razorpay_order_id: resp.razorpay_order_id,
                  razorpay_payment_id: resp.razorpay_payment_id,
                  razorpay_signature: resp.razorpay_signature,
                },
              },
            );
            if (error || !data?.verified) {
              toast({
                title: "Verification failed",
                description:
                  (data as any)?.error ||
                  error?.message ||
                  `Please contact support with payment id ${resp.razorpay_payment_id}`,
                variant: "destructive",
              });
              return;
            }
            if (data.paymentReceived && data.finalized === false) {
              toast({
                title: "Payment received",
                description: "We received your payment and are activating your store now.",
              });
              navigate(`/store-signup/payment-callback?pending_id=${pendingId}`);
              return;
            }
            if (data?.accessCode && data?.password) {
              sessionStorage.setItem(
                `salezy-payment-result-${pendingId}`,
                JSON.stringify(data),
              );
            }
            toast({ title: "Payment successful 🎉" });
            navigate(`/store-signup/payment-callback?pending_id=${pendingId}`);
          } finally {
            payLockRef.current = false;
            setIsPaying(false);
          }
        },
      });

      checkout.on("payment.failed", (resp: any) => {
        console.error("razorpay payment.failed", resp?.error);
        toast({
          title: "Payment failed",
          description: resp?.error?.description || "Please try again.",
          variant: "destructive",
        });
        payLockRef.current = false;
        setIsPaying(false);
      });

      checkout.open();
    } catch (err) {
      console.error(err);
      toast({
        title: "Unexpected error",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
      payLockRef.current = false;
      setIsPaying(false);
    }
  };

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 flex flex-col items-center text-center gap-4">
            <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center">
              <AlertTriangle className="w-7 h-7 text-primary" />
            </div>
            <h2 className="text-xl font-bold">Couldn't load your payment</h2>
            <p className="text-sm text-muted-foreground">{loadError}</p>
            <Button onClick={() => navigate("/store-signup")}>
              Back to Signup
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const sym = summary.currencySymbol || "₹";
  const planTier = getPlanTier(summary.plan?.id);
  const features = getPlanFeatures(summary.plan?.id);

  return (
    <div className="min-h-screen bg-gradient-to-b from-rose-50/40 via-background to-background py-10 px-4">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Brand header */}
        <div className="flex flex-col items-center text-center gap-3">
          <img src={salezyLogo} alt="MEDIco Local" className="h-14 w-auto" />
          <Badge
            variant="secondary"
            className="uppercase tracking-[0.2em] text-[10px] font-bold bg-rose-100 text-rose-700 hover:bg-rose-100"
          >
            Secure Payment Request
          </Badge>
          <h1 className="text-2xl md:text-3xl font-bold">
            Complete your payment
          </h1>
          <p className="text-sm text-muted-foreground max-w-lg">
            You're one step away from going live on MEDIco Local. Review your plan
            and pay securely — your store is created automatically the moment
            payment is confirmed.
          </p>
        </div>

        <div className="grid md:grid-cols-5 gap-6">
          {/* LEFT — features & store info */}
          <div className="md:col-span-3 space-y-6">
            {summary.storeName && (
              <Card>
                <CardContent className="p-6">
                  <p className="text-[11px] font-bold tracking-[0.15em] text-muted-foreground">
                    STORE
                  </p>
                  <p className="text-lg font-bold mt-1">{summary.storeName}</p>
                  {summary.ownerName && (
                    <p className="text-sm text-muted-foreground mt-1">
                      Owner: {summary.ownerName}
                    </p>
                  )}
                  <p className="text-sm text-muted-foreground">
                    {summary.ownerEmail}
                  </p>
                </CardContent>
              </Card>
            )}

            {summary.plan && (
              <Card>
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-bold tracking-[0.15em] text-muted-foreground">
                        PLAN
                      </p>
                      <p className="text-lg font-bold mt-1">
                        {summary.plan.name}{" "}
                        <span className="text-muted-foreground font-medium">
                          · {summary.plan.duration} months
                        </span>
                      </p>
                    </div>
                    <Badge className="bg-rose-600 hover:bg-rose-600 text-white capitalize">
                      {planTier}
                    </Badge>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold tracking-[0.15em] text-muted-foreground flex items-center gap-1.5 mb-3">
                      <Sparkles className="w-3.5 h-3.5" /> WHAT'S INCLUDED
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                      {features.slice(0, 16).map((f) => (
                        <div
                          key={f}
                          className="flex items-start gap-2 text-sm text-foreground/80"
                        >
                          <Check className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {summary.addons.length > 0 && (
              <Card>
                <CardContent className="p-6">
                  <p className="text-[11px] font-bold tracking-[0.15em] text-muted-foreground mb-3">
                    ADD-ONS
                  </p>
                  <div className="space-y-2">
                    {summary.addons.map((a) => {
                      const meta = ADDON_CATALOG.find((x) => x.key === a.addon_key);
                      return (
                        <div
                          key={a.addon_key}
                          className="flex items-center justify-between text-sm"
                        >
                          <div>
                            <p className="font-medium">
                              {meta?.name || a.addon_key}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {a.duration_months} months
                            </p>
                          </div>
                          <p className="font-semibold">
                            {formatMoney(a.price, sym)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* RIGHT — order summary + pay */}
          <div className="md:col-span-2">
            <Card className="md:sticky md:top-6">
              <CardContent className="p-6 space-y-5">
                <div>
                  <p className="text-[11px] font-bold tracking-[0.15em] text-muted-foreground">
                    ORDER SUMMARY
                  </p>
                </div>

                <div className="space-y-2 text-sm">
                  {summary.registrationFee > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Registration fee
                      </span>
                      <span className="font-medium">
                        {formatMoney(summary.registrationFee, sym)}
                      </span>
                    </div>
                  )}
                  {summary.plan && (summary.planPrice ?? 0) > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        {summary.plan.name} ({summary.plan.duration} mo)
                      </span>
                      <span className="font-medium">
                        {formatMoney(summary.planPrice ?? 0, sym)}
                      </span>
                    </div>
                  )}
                  {summary.addons.map((a) => {
                    const meta = ADDON_CATALOG.find((x) => x.key === a.addon_key);
                    return (
                      <div
                        key={a.addon_key}
                        className="flex justify-between"
                      >
                        <span className="text-muted-foreground">
                          {meta?.name || a.addon_key}
                        </span>
                        <span className="font-medium">
                          {formatMoney(a.price, sym)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t pt-4 flex items-end justify-between">
                  <div>
                    <p className="text-[11px] font-bold tracking-[0.15em] text-muted-foreground">
                      AMOUNT PAYABLE
                    </p>
                    <p className="text-3xl font-bold text-rose-600 mt-1">
                      {formatMoney(summary.totalAmount, sym)}
                    </p>
                  </div>
                </div>

                <Button
                  size="lg"
                  className="w-full bg-rose-600 hover:bg-rose-700 text-white h-12 text-base font-semibold"
                  onClick={handlePayNow}
                  disabled={isPaying || !rzp}
                >
                  {isPaying ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Opening secure checkout…
                    </>
                  ) : (
                    <>Pay {formatMoney(summary.totalAmount, sym)} Now</>
                  )}
                </Button>

                <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Shield className="w-3.5 h-3.5" />
                  <span>Secured by Razorpay · UPI / Card / Net Banking</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} MEDIco Local by Bisionn. Your store is
          activated automatically once payment is confirmed.
        </p>
      </div>
    </div>
  );
};

export default StoreSignupPay;
