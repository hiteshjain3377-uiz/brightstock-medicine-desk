import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Puzzle, Check, MessageSquare, Gift, CreditCard, Clock, Shield } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ADDON_CATALOG, type AddonKey } from "@/lib/subscription-plans";
import { useStoreAddons } from "@/hooks/useStoreAddons";
import { addMonths } from "date-fns";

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
};

interface Props {
  storeId: string | null;
  currencySymbol: string;
  adjustPrice: (n: number) => number;
  headless?: boolean;
}

const AddonPurchaseSection = ({ storeId, currencySymbol: cs, adjustPrice, headless = false }: Props) => {
  const { toast } = useToast();
  const { hasAddon, isLoading: addonsLoading } = useStoreAddons(storeId);
  const [plans, setPlans] = useState<AddonPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AddonPlan | null>(null);
  const [upiTxn, setUpiTxn] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [duration] = useState<12>(12);

  // Allow external triggers (e.g. from the comparison table) to open the purchase dialog.
  useEffect(() => {
    const handler = (e: Event) => {
      const key = (e as CustomEvent<string>).detail;
      const plan = plans.find((p) => p.addon_key === key && p.duration_months === 12);
      if (plan) setSelected(plan);
    };
    window.addEventListener("open-addon-purchase", handler as EventListener);
    return () => window.removeEventListener("open-addon-purchase", handler as EventListener);
  }, [plans]);

  useEffect(() => {
    const fetchPlans = async () => {
      const { data } = await supabase
        .from("addon_plans" as any)
        .select("*")
        .eq("is_active", true)
        .order("duration_months", { ascending: true });
      setPlans((data as any) || []);
      setLoading(false);
    };
    fetchPlans();
  }, []);

  const handleSubmit = async () => {
    if (!selected || !storeId || !upiTxn.trim()) {
      toast({ title: "Transaction ID required", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    const start = new Date();
    const end = addMonths(start, selected.duration_months);
    const { error } = await supabase
      .from("store_addon_subscriptions" as any)
      .insert({
        store_id: storeId,
        addon_key: selected.addon_key,
        addon_plan_id: selected.id,
        amount: adjustPrice(selected.price),
        start_date: start.toISOString(),
        end_date: end.toISOString(),
        payment_status: "pending",
        upi_transaction_id: upiTxn,
      });
    if (error) {
      toast({ title: "Error", description: "Failed to submit add-on purchase.", variant: "destructive" });
    } else {
      toast({ title: "Add-on purchase submitted!", description: "Will be activated once verified." });
      setSelected(null);
      setUpiTxn("");
    }
    setSubmitting(false);
  };

  if (loading || addonsLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (plans.length === 0) return null;

  if (headless) {
    return (
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5" /> Complete Add-on Payment
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="p-4 bg-white dark:bg-secondary rounded-lg border border-border">
                <div className="flex justify-between items-center">
                  <div>
                    <h4 className="font-semibold">{selected.name}</h4>
                    <p className="text-sm text-muted-foreground">{selected.duration_months} months</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-primary">
                      {cs}{adjustPrice(selected.price).toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-4 border border-border rounded-lg space-y-3">
                <h4 className="font-medium">Pay via UPI</h4>
                <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg text-center font-mono text-lg">
                  menufy@upi
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addon-txn-h">UPI Transaction ID *</Label>
                  <Input
                    id="addon-txn-h"
                    placeholder="Enter reference number"
                    value={upiTxn}
                    onChange={(e) => setUpiTxn(e.target.value)}
                  />
                </div>
              </div>
              <Button
                className="w-full h-12 text-base"
                onClick={handleSubmit}
                disabled={submitting || !upiTxn.trim()}
              >
                {submitting ? (
                  <><Clock className="w-4 h-4 animate-spin mr-2" /> Processing...</>
                ) : (
                  "Submit Payment"
                )}
              </Button>
              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Shield className="w-4 h-4" />
                <span>Activates after verification</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    );
  }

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
          Sold separately — works on top of your Starter or Pro plan.
        </p>
      </div>

      {/* Fixed 12-month plan for add-ons */}
      <div className="flex justify-center mb-6">
        <span className="px-4 py-2 rounded-full text-xs font-semibold bg-primary text-primary-foreground shadow">
          12 Months Plan
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ADDON_CATALOG.map((addon) => {
          const Icon = ICONS[addon.key];
          const plan = plans.find(
            (p) => p.addon_key === addon.key && p.duration_months === duration,
          );
          const owned = hasAddon(addon.key);
          const perMonth = plan ? Math.round(plan.price / plan.duration_months) : 0;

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
                      onClick={() => setSelected(plan)}
                      disabled={!storeId}
                    >
                      {owned ? "Renew Add-on" : "Buy Add-on"}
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

      {/* Payment Dialog */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5" /> Complete Add-on Payment
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="p-4 bg-white dark:bg-secondary rounded-lg border border-border">
                <div className="flex justify-between items-center">
                  <div>
                    <h4 className="font-semibold">{selected.name}</h4>
                    <p className="text-sm text-muted-foreground">{selected.duration_months} months</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-primary">
                      {cs}{adjustPrice(selected.price).toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 border border-border rounded-lg space-y-3">
                <h4 className="font-medium">Pay via UPI</h4>
                <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg text-center font-mono text-lg">
                  menufy@upi
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addon-txn">UPI Transaction ID *</Label>
                  <Input
                    id="addon-txn"
                    placeholder="Enter reference number"
                    value={upiTxn}
                    onChange={(e) => setUpiTxn(e.target.value)}
                  />
                </div>
              </div>

              <Button
                className="w-full h-12 text-base"
                onClick={handleSubmit}
                disabled={submitting || !upiTxn.trim()}
              >
                {submitting ? (
                  <><Clock className="w-4 h-4 animate-spin mr-2" /> Processing...</>
                ) : (
                  "Submit Payment"
                )}
              </Button>

              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Shield className="w-4 h-4" />
                <span>Activates after verification</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default AddonPurchaseSection;
