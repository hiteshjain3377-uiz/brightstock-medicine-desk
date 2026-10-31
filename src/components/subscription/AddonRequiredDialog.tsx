import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Lock, Check, Sparkles, X } from "lucide-react";
import type { AddonKey } from "@/lib/subscription-plans";
import LoyaltyCardShowcase from "@/components/LoyaltyCardShowcase";
import WhatsAppBillShowcase from "@/components/WhatsAppBillShowcase";
import MembershipShowcase from "@/components/MembershipShowcase";
import VirtualWalletShowcase from "@/components/VirtualWalletShowcase";

interface AddonInfo {
  tagline: string;
  useCases: string[];
  benefits: string[];
  Hero: React.ComponentType;
}

const ADDON_INFO: Record<AddonKey, AddonInfo> = {
  whatsapp_bill: {
    tagline: "WhatsApp Bill Sharing",
    useCases: [
      "Send GST-ready digital bills directly to customer WhatsApp",
      "Reduce paper printing cost & save the environment",
      "Customers always have their bill saved in chat history",
      "Auto-attach itemised invoice with logo & branding",
    ],
    benefits: [
      "Faster checkout — no waiting for printer",
      "Builds trust with branded digital receipts",
      "Reuse the chat to send offers & re-engage customers",
      "Lower operating costs (paper, ink, printer maintenance)",
    ],
    Hero: WhatsAppBillShowcase,
  },
  loyalty_card: {
    tagline: "Loyalty Card",
    useCases: [
      "Reward customers with stamps for every visit or order",
      "Offer free items, % off, or flat discounts on completion",
      "Engage customers automatically through your digital catalog",
      "Track which customers are most loyal to your brand",
    ],
    benefits: [
      "Increases repeat visits & order frequency",
      "Captures customer phone numbers for marketing",
      "No physical cards — fully digital & trackable",
      "Turns first-time guests into long-term regulars",
    ],
    Hero: LoyaltyCardShowcase,
  },
  membership: {
    tagline: "Membership",
    useCases: [
      "Sell paid Bronze / Silver / Gold tier memberships",
      "Offer member-only discounts & birthday rewards",
      "Generate predictable upfront recurring revenue",
      "Showcase premium branded membership cards in your catalog",
    ],
    benefits: [
      "Locks in customer loyalty for months at a time",
      "Premium feel — branded membership cards",
      "Boost average customer lifetime value",
      "Differentiates your brand from competitors",
    ],
    Hero: MembershipShowcase,
  },
  virtual_wallet: {
    tagline: "Virtual Wallet",
    useCases: [
      "Let customers prepay any amount into a digital wallet",
      "Deduct future bills directly from the wallet balance at POS",
      "Share a unique wallet link with each customer over WhatsApp",
      "Encourage larger top-ups with cashback or bonus offers",
    ],
    benefits: [
      "Upfront cash flow — customers pay before they consume",
      "Faster billing — no payment step for wallet-paying customers",
      "Strong retention — customers come back to use their balance",
      "Each customer sees their balance live on a private link",
    ],
    Hero: VirtualWalletShowcase,
  },
};

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  addonKey: AddonKey | null;
  canPurchase: boolean;
}

export const AddonRequiredDialog = ({ open, onOpenChange, addonKey, canPurchase }: Props) => {
  if (!addonKey) return null;
  const info = ADDON_INFO[addonKey];
  const Hero = info.Hero;

  const handleSubscribe = () => {
    if (!canPurchase) return;
    onOpenChange(false);
    // Trigger the headless AddonPurchaseSection (mounted in StoreSettings)
    // to open Razorpay directly for this add-on.
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent("open-addon-purchase", { detail: addonKey }));
    }, 150);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="!max-w-[95vw] xl:!max-w-[1280px] w-full max-h-[95vh] overflow-y-auto p-0 gap-0"
      >
        {/* Close button */}
        <button
          onClick={() => onOpenChange(false)}
          className="absolute right-4 top-4 z-50 rounded-full bg-background/80 backdrop-blur p-2 hover:bg-background border border-border shadow-sm"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Hero (full homepage element) */}
        <div className="bg-background">
          <Hero />
        </div>

        {/* Details: use cases + benefits */}
        <div className="px-6 md:px-12 pb-6 space-y-6">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-border p-5 bg-muted/30">
              <h4 className="font-semibold mb-3 text-base">
                What is this feature for?
              </h4>
              <ul className="space-y-2.5">
                {info.useCases.map((u) => (
                  <li key={u} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <Check className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                    <span>{u}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-border p-5 bg-muted/30">
              <h4 className="font-semibold mb-3 text-base">
                Why your business needs it
              </h4>
              <ul className="space-y-2.5">
                {info.benefits.map((b) => (
                  <li key={b} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <Check className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex items-center gap-2 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-sm text-amber-800 dark:text-amber-200">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              {canPurchase ? (
                <>This feature is locked. Subscribe to the <b>{info.tagline}</b> add-on to enable it for your store.</>
              ) : (
                <>Add-ons are available only on Pro plans. Upgrade your store to Pro to buy the <b>{info.tagline}</b> add-on.</>
              )}
            </span>
          </div>
        </div>

        <DialogFooter className="px-6 md:px-12 pb-6 gap-2 sm:gap-2 sm:justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Maybe Later
          </Button>
          {canPurchase && (
            <Button onClick={handleSubscribe} size="lg">
              Subscribe to {info.tagline}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
