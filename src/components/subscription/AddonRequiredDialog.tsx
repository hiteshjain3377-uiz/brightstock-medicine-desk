import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Lock, Check, Sparkles } from "lucide-react";
import type { AddonKey } from "@/lib/subscription-plans";

interface AddonInfo {
  title: string;
  tagline: string;
  description: string;
  videoSrc?: string;
  posterSrc?: string;
  useCases: string[];
  benefits: string[];
  badge: string;
  badgeClass: string;
}

const ADDON_INFO: Record<AddonKey, AddonInfo> = {
  whatsapp_bill: {
    title: "Send Bills Instantly on WhatsApp",
    tagline: "WhatsApp Billing",
    description:
      "Skip the paper. Share digital bills with customers in one tap — fast, eco-friendly, and always in their pocket.",
    videoSrc: "/videos/whatsapp-bill-sharing.mp4",
    useCases: [
      "Send GST-ready digital bills directly to customer WhatsApp",
      "Reduce paper printing cost & save the environment",
      "Customers always have their bill saved in chat history",
    ],
    benefits: [
      "Faster checkout, no waiting for printer",
      "Builds trust with branded digital receipts",
      "Reuse the chat to send offers & re-engage customers",
    ],
    badge: "WHATSAPP BILLING",
    badgeClass: "bg-green-100 text-green-700",
  },
  loyalty_card: {
    title: "Reward Every Visit, Build Lifelong Customers",
    tagline: "Loyalty Card",
    description:
      "Turn one-time guests into regulars with a beautiful digital stamp card built into your menu.",
    videoSrc: "/videos/loyalty-card.mp4",
    useCases: [
      "Reward customers with stamps for every visit or order",
      "Offer free items, % off, or flat discounts on completion",
      "Engage customers automatically through your digital menu",
    ],
    benefits: [
      "Increases repeat visits & order frequency",
      "Captures customer phone numbers for marketing",
      "No physical cards — fully digital & trackable",
    ],
    badge: "LOYALTY",
    badgeClass: "bg-red-100 text-red-700",
  },
  membership: {
    title: "Premium Membership Cards That Drive Revenue",
    tagline: "Membership",
    description:
      "Launch paid Bronze, Silver and Gold memberships with exclusive perks, birthday rewards and recurring revenue — built right into your menu.",
    videoSrc: "/videos/membership-card.mp4",
    useCases: [
      "Sell paid Bronze / Silver / Gold tier memberships",
      "Offer member-only discounts & birthday rewards",
      "Generate predictable upfront recurring revenue",
    ],
    benefits: [
      "Locks in customer loyalty for months",
      "Premium feel — branded membership cards",
      "Boost average customer lifetime value",
    ],
    badge: "MEMBERSHIP",
    badgeClass: "bg-amber-100 text-amber-700",
  },
};

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  addonKey: AddonKey | null;
}

export const AddonRequiredDialog = ({ open, onOpenChange, addonKey }: Props) => {
  const navigate = useNavigate();
  if (!addonKey) return null;
  const info = ADDON_INFO[addonKey];

  const handleSubscribe = () => {
    onOpenChange(false);
    navigate(`/subscription?addon=${addonKey}#addons`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="text-center items-center">
          <div className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold tracking-wider ${info.badgeClass}`}>
            {info.badge}
          </div>
          <DialogTitle className="text-2xl md:text-3xl font-bold mt-3">
            {info.title}
          </DialogTitle>
          <DialogDescription className="text-base max-w-xl">
            {info.description}
          </DialogDescription>
        </DialogHeader>

        {info.videoSrc && (
          <div className="rounded-xl overflow-hidden bg-black aspect-video">
            <video
              src={info.videoSrc}
              poster={info.posterSrc}
              controls
              autoPlay
              muted
              loop
              playsInline
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-4 mt-2">
          <div className="rounded-lg border border-border p-4 bg-muted/30">
            <h4 className="font-semibold flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-primary" />
              What is it for?
            </h4>
            <ul className="space-y-2">
              {info.useCases.map((u) => (
                <li key={u} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <Check className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                  <span>{u}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-border p-4 bg-muted/30">
            <h4 className="font-semibold flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-primary" />
              Why your business needs it
            </h4>
            <ul className="space-y-2">
              {info.benefits.map((b) => (
                <li key={b} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <Check className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-sm text-amber-800 dark:text-amber-200">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            This feature is locked. Subscribe to the <b>{info.tagline}</b> add-on to enable it for your store.
          </span>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Maybe Later
          </Button>
          <Button onClick={handleSubscribe} className="gap-2">
            <Sparkles className="w-4 h-4" />
            Subscribe to {info.tagline}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
