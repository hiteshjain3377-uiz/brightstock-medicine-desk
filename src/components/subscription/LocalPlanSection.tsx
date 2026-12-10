import { Check, X, Monitor, HardDrive, ShieldCheck, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { LOCAL_FEATURES, LOCAL_EXCLUDED_FEATURES, type SubscriptionPlan } from "@/lib/subscription-plans";
import { AddonTermsDialog, LOCAL_PLAN_TERMS } from "@/components/AddonTermsDialog";

interface LocalPlanSectionProps {
  plans: SubscriptionPlan[];
  selectedDuration: 3 | 6 | 12;
  currencySymbol: string;
  adjustPrice: (n: number) => number;
}

/**
 * Local plan card. Data stays on the user's own computer (SQLite via Tauri).
 * Shown alongside Starter/Pro on the Subscription page.
 */
export default function LocalPlanSection({
  plans,
  selectedDuration,
  currencySymbol: cs,
  adjustPrice,
}: LocalPlanSectionProps) {
  const navigate = useNavigate();
  const plan = plans.find((p) => p.duration === selectedDuration);

  return (
    <div className="mb-8">
      <Card className="border-2 border-dashed border-amber-500/40 bg-gradient-to-br from-amber-50/40 via-background to-background dark:from-amber-900/10">
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <Monitor className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-lg font-bold text-foreground">Local</span>
                  <Badge variant="outline" className="text-[10px] uppercase border-amber-500/60 text-amber-700 dark:text-amber-300">
                    Beta
                  </Badge>
                  <AddonTermsDialog {...LOCAL_PLAN_TERMS} compact variant="neutral" label="Local Plan Terms" />
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 max-w-md">
                  Runs as a real installable desktop app. All your sales, inventory and khata data stay on your own computer — never sent to our cloud.
                </p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-foreground">
                {cs}{adjustPrice(plan?.price ?? 799).toLocaleString()}
              </div>
              <div className="text-xs text-muted-foreground">
                {cs}{adjustPrice(plan?.perMonth ?? 266).toLocaleString()}/mo · {selectedDuration} months
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <div className="flex items-start gap-2 p-3 rounded-md bg-background/60 border border-border">
              <HardDrive className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-foreground">Real .db on disk</div>
                <div className="text-muted-foreground leading-snug">SQLite file you can backup, email, copy to USB.</div>
              </div>
            </div>
            <div className="flex items-start gap-2 p-3 rounded-md bg-background/60 border border-border">
              <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-foreground">Offline-first</div>
                <div className="text-muted-foreground leading-snug">Works without internet. License checks once a day.</div>
              </div>
            </div>
            <div className="flex items-start gap-2 p-3 rounded-md bg-background/60 border border-border">
              <Download className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-foreground">.exe / .dmg installer</div>
                <div className="text-muted-foreground leading-snug">Installs like Tally or WhatsApp Desktop.</div>
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2">
            <div>
              <div className="text-xs font-semibold text-foreground mb-2 uppercase tracking-wide">Included</div>
              <ul className="space-y-1.5">
                {LOCAL_FEATURES.map((f) => (
                  <li key={`local-inc-${f}`} className="flex items-start gap-2 text-sm">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="text-foreground/90 leading-snug">{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="text-xs font-semibold text-foreground mb-2 uppercase tracking-wide">Not available (requires server)</div>
              <ul className="space-y-1.5">
                {LOCAL_EXCLUDED_FEATURES.map((f) => (
                  <li key={`local-exc-${f}`} className="flex items-start gap-2 text-sm">
                    <X className="w-4 h-4 text-muted-foreground/50 shrink-0 mt-0.5" />
                    <span className="text-muted-foreground leading-snug">{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Button
              className="rounded-full"
              onClick={() => {
                if (plan) navigate(`/checkout/subscription?plan=${plan.id}`);
              }}
              disabled={!plan}
            >
              Buy Local plan
            </Button>
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => {
                window.open("/desktop-download", "_blank");
              }}
            >
              <Download className="w-4 h-4 mr-2" />
              Download desktop app
            </Button>
          </div>

          <p className="text-[11px] text-muted-foreground leading-snug">
            After purchase you'll receive a license key. Install the MEDIco Local desktop app (Windows / Mac), enter the key once, and your shop runs entirely on your machine.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
