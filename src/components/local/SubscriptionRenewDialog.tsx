import { useState } from "react";
import { CreditCard, Loader2, WifiOff } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useConnectivity } from "@/lib/offline/connectivity";
import { getRazorpayBranding } from "@/lib/razorpay-branding";
import type { SubscriptionPlan } from "@/lib/subscription-plans";
import { getStoreSessionToken } from "@/lib/medicolocal-store-session";
import { FunctionsHttpError } from "@supabase/supabase-js";

const errorText = async (e: unknown) => {
  if (e instanceof FunctionsHttpError) {
    try { const b = await e.context.json(); return b?.error || e.message; } catch { return e.message; }
  }
  return (e as Error)?.message;
};

interface SubscriptionRenewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  storeId: string;
  plans: SubscriptionPlan[];
  currencySymbol: string;
  onRenewed: () => void | Promise<void>;
}

type RazorpayInstance = {
  on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
  open: () => void;
};
type RazorpayCtor = new (options: Record<string, unknown>) => RazorpayInstance;

const getRazorpay = () => (window as unknown as { Razorpay?: RazorpayCtor }).Razorpay;

const loadRazorpayScript = (): Promise<boolean> =>
  new Promise((resolve) => {
    if (getRazorpay()) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

/** Lets the user extend the Local plan. Payment needs internet; nothing is queued offline. */
export function SubscriptionRenewDialog({
  open,
  onOpenChange,
  plans,
  currencySymbol: cs,
  onRenewed,
}: SubscriptionRenewDialogProps) {
  const { toast } = useToast();
  const { isOnline } = useConnectivity();
  const [payingId, setPayingId] = useState<string | null>(null);

  const payPlan = async (plan: SubscriptionPlan) => {
    if (!isOnline || payingId) return;
    setPayingId(plan.id);
    try {
      const storeSession = getStoreSessionToken();
      if (!storeSession) {
        toast({ title: "Please sign in again", description: "Your store sign-in has expired. Sign in again, then extend your plan.", variant: "destructive" });
        setPayingId(null);
        return;
      }
      const loaded = await loadRazorpayScript();
      const Checkout = getRazorpay();
      if (!loaded || !Checkout) {
        toast({
          title: "Payment unavailable",
          description: "Could not load the payment window. Check your internet connection and try again.",
          variant: "destructive",
        });
        setPayingId(null);
        return;
      }

      const { data: order, error: orderError } = await edgeClient.functions.invoke(
        "medicolocal-renew-subscription",
        { body: { action: "create_order", planId: plan.id, storeSession } },
      );
      if (orderError || !order?.orderId) {
        toast({
          title: "Could not start payment",
          description: (await errorText(orderError)) || "Please try again.",
          variant: "destructive",
        });
        setPayingId(null);
        return;
      }

      const checkout = new Checkout({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        ...getRazorpayBranding(),
        description: `Local plan • ${plan.duration} months`,
        order_id: order.orderId,
        modal: {
          ondismiss: () => {
            document.body.style.pointerEvents = "";
            setPayingId(null);
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const { data: verified, error: verifyError } = await edgeClient.functions.invoke(
            "medicolocal-renew-subscription",
            {
              body: {
                action: "verify",
                storeSession,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                planId: plan.id,
              },
            },
          );

          if (verifyError || !verified?.verified) {
            toast({
              title: "Payment verification failed",
              description:
                (await errorText(verifyError)) ||
                `Keep this payment ID for support: ${response.razorpay_payment_id}`,
              variant: "destructive",
            });
            setPayingId(null);
            return;
          }

          await onRenewed();
          toast({
            title: "Subscription extended",
            description: `Your Local plan now runs for ${plan.duration} more months.`,
          });
          setPayingId(null);
        },
      });

      checkout.on("payment.failed", (resp) => {
        toast({
          title: "Payment failed",
          description: resp?.error?.description || "Please try again.",
          variant: "destructive",
        });
        setPayingId(null);
      });
      // Close our dialog first: while it is open it blocks clicks and focus
      // everywhere else, including inside the Razorpay window.
      onOpenChange(false);
      await new Promise((r) => setTimeout(r, 250));
      document.body.style.pointerEvents = "";
      checkout.open();
    } catch (err) {
      console.error(err);
      toast({
        title: "Unexpected error",
        description: (err as Error)?.message || "Please try again.",
        variant: "destructive",
      });
      setPayingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5" /> Extend Local plan
          </DialogTitle>
          <DialogDescription>
            Choose a plan. The new period is added after your current end date.
          </DialogDescription>
        </DialogHeader>

        {!isOnline && (
          <div className="flex items-start gap-2 rounded-md border border-border bg-muted/50 p-3 text-sm">
            <WifiOff className="w-4 h-4 mt-0.5 shrink-0" />
            <span>Internet is required to extend your subscription. Connect and try again.</span>
          </div>
        )}

        <div className="space-y-3">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border p-4"
            >
              <div className="min-w-0">
                <div className="font-medium">{plan.duration} months</div>
                <div className="text-xs text-muted-foreground">
                  {cs}
                  {plan.perMonth}/mo
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="text-xl font-bold">
                  {cs}
                  {plan.price.toLocaleString()}
                </div>
                <Button
                  onClick={() => payPlan(plan)}
                  disabled={!isOnline || payingId !== null}
                >
                  {payingId === plan.id ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Opening…
                    </>
                  ) : !isOnline ? (
                    "Internet required"
                  ) : (
                    "Pay"
                  )}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default SubscriptionRenewDialog;
