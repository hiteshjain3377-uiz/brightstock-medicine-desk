import { useNavigate } from "react-router-dom";
import { ArrowLeft, Check, Sparkles, MessageSquare, Gift, Wallet, BadgeCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import LoyaltyCardShowcase from "@/components/LoyaltyCardShowcase";
import WhatsAppBillShowcase from "@/components/WhatsAppBillShowcase";
import MembershipShowcase from "@/components/MembershipShowcase";
import VirtualWalletShowcase from "@/components/VirtualWalletShowcase";
import BrandFooter from "@/components/BrandFooter";

type Addon = {
  key: string;
  icon: React.ElementType;
  name: string;
  tagline: string;
  intro: string;
  Hero: React.ComponentType;
  useCases: string[];
  benefits: string[];
  outcomes: { label: string; value: string }[];
};

const ADDONS: Addon[] = [
  {
    key: "loyalty_card",
    icon: Gift,
    name: "Loyalty Card",
    tagline: "Digital stamp & rewards program",
    intro:
      "A fully digital loyalty program built into your menu. Customers collect stamps on every visit or order and unlock a reward you choose — no plastic cards, no apps, no manual tracking.",
    Hero: LoyaltyCardShowcase,
    useCases: [
      "Reward customers with a stamp for every visit or completed order",
      "Offer free items, percentage discounts, or flat-amount rewards on completion",
      "Engage customers automatically through your digital menu and bill links",
      "Identify and track which customers are most loyal to your brand",
      "Send personalised offers to high-value repeat customers",
    ],
    benefits: [
      "Increases repeat visit frequency and average orders per customer",
      "Captures verified customer phone numbers for re-marketing",
      "Fully digital and trackable — no printing, no lost cards, no fraud",
      "Converts first-time guests into long-term regulars predictably",
      "Differentiates your brand from cafés without a retention program",
    ],
    outcomes: [
      { label: "Repeat-visit lift", value: "25–40%" },
      { label: "Setup time", value: "< 60 sec" },
      { label: "Hardware needed", value: "None" },
    ],
  },
  {
    key: "whatsapp_bill",
    icon: MessageSquare,
    name: "WhatsApp Bill Sharing",
    tagline: "One-tap digital receipts on WhatsApp",
    intro:
      "Send GST-ready, professionally branded digital bills straight to the customer's WhatsApp the moment the order is closed. Every receipt becomes a marketing touchpoint and a permanent record in their chat history.",
    Hero: WhatsAppBillShowcase,
    useCases: [
      "Send fully itemised, GST-ready invoices to customer WhatsApp with one tap",
      "Auto-attach your store logo, branding, and a link to the full online bill",
      "Eliminate paper printing — reduce supply and printer maintenance costs",
      "Give customers a permanent receipt they can search anytime in chat",
      "Use the same WhatsApp thread to follow up with offers and announcements",
    ],
    benefits: [
      "Faster checkout — no waiting on slow thermal printers or reprints",
      "Builds trust with a branded, professional digital receipt experience",
      "Opens a direct re-engagement channel with every paying customer",
      "Lowers operating cost on paper, ink, and printer servicing",
      "Reduces billing disputes — customers always have the original copy",
    ],
    outcomes: [
      { label: "Avg send time", value: "1 tap" },
      { label: "Paper saved / month", value: "Significant" },
      { label: "Re-engagement channel", value: "Built-in" },
    ],
  },
  {
    key: "virtual_wallet",
    icon: Wallet,
    name: "Virtual Wallet",
    tagline: "Prepaid customer wallets with cashback",
    intro:
      "Let customers prepay any amount into a private digital wallet linked to their phone number. Future bills deduct automatically at the POS — generating upfront cash flow and giving customers a reason to keep coming back.",
    Hero: VirtualWalletShowcase,
    useCases: [
      "Allow customers to top-up any amount into a private digital wallet",
      "Deduct bills directly from wallet balance at POS — no card swipe",
      "Share each customer a private wallet link to check live balance and history",
      "Run top-up cashback offers (e.g. Recharge ₹1,000 → get ₹1,100)",
      "Track wallet liability and transactions from a single dashboard",
    ],
    benefits: [
      "Upfront cash flow — collect money before customers consume",
      "Faster billing for wallet customers — no payment step at all",
      "Strong retention lock-in — customers return to use their balance",
      "Higher average ticket size with cashback-funded top-ups",
      "Transparent, dispute-free customer experience via private link",
    ],
    outcomes: [
      { label: "Cash flow", value: "Upfront" },
      { label: "Checkout speed", value: "Instant" },
      { label: "Retention impact", value: "High" },
    ],
  },
  {
    key: "membership",
    icon: BadgeCheck,
    name: "Membership",
    tagline: "Bronze · Silver · Gold paid memberships",
    intro:
      "Sell paid memberships from your menu — Bronze, Silver, or Gold tiers — with auto-applied member discounts and birthday rewards. Membership fees are collected upfront at POS, turning regulars into a predictable recurring revenue stream.",
    Hero: MembershipShowcase,
    useCases: [
      "Sell Bronze, Silver, and Gold tier memberships directly from POS",
      "Auto-apply member-only discounts on every future order",
      "Trigger birthday rewards and exclusive offers automatically",
      "Issue a branded digital membership card with a shareable link",
      "Track active members, expiry, and lifetime value per tier",
    ],
    benefits: [
      "Locks in customer loyalty for the entire membership duration",
      "Premium, branded experience that elevates your café's positioning",
      "Boosts average customer lifetime value significantly",
      "Differentiates you from competitors without a membership tier",
      "Generates upfront, predictable revenue at the point of sale",
    ],
    outcomes: [
      { label: "Revenue type", value: "Upfront" },
      { label: "Tiers", value: "Bronze · Silver · Gold" },
      { label: "Physical card", value: "Not needed" },
    ],
  },
];

const AddonsShowcase = () => {
  const navigate = useNavigate();

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 h-14 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div className="hidden md:flex items-center gap-1">
            {ADDONS.map((a) => (
              <button
                key={a.key}
                onClick={() => scrollTo(a.key)}
                className="text-xs px-3 py-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                {a.name}
              </button>
            ))}
          </div>
          <Button size="sm" onClick={() => navigate("/subscription")} className="gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            View Plans
          </Button>
        </div>
      </header>

      {/* Hero */}
      <section className="border-b border-border/60">
        <div className="container mx-auto px-4 py-16 md:py-24 max-w-4xl text-center">
          <Badge variant="secondary" className="mb-5 font-normal">
            Optional Add-ons · Sold separately
          </Badge>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight">
            All Add-on Features, in one place.
          </h1>
          <p className="mt-5 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Powerful retention, billing, and revenue add-ons that plug directly into your MENUfy store.
            Pick exactly what you need — or bundle them together at a discounted combo price.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            {ADDONS.map((a) => (
              <button
                key={a.key}
                onClick={() => scrollTo(a.key)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
              >
                <a.icon className="h-3.5 w-3.5 text-primary" />
                {a.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Add-on sections */}
      <div className="divide-y divide-border/60">
        {ADDONS.map((addon, idx) => {
          const Hero = addon.Hero;
          const Icon = addon.icon;
          return (
            <section
              key={addon.key}
              id={addon.key}
              className="scroll-mt-20 py-16 md:py-24"
            >
              <div className="container mx-auto px-4 max-w-6xl">
                {/* Section header */}
                <div className="max-w-3xl mb-10 md:mb-14">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-border bg-muted">
                      <Icon className="h-4.5 w-4.5 text-primary" />
                    </div>
                    <Badge variant="outline" className="font-normal text-xs">
                      Add-on {String(idx + 1).padStart(2, "0")}
                    </Badge>
                  </div>
                  <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
                    {addon.name}
                  </h2>
                  <p className="mt-2 text-sm font-medium text-primary">{addon.tagline}</p>
                  <p className="mt-5 text-base md:text-lg text-muted-foreground leading-relaxed">
                    {addon.intro}
                  </p>
                </div>

                {/* Hero showcase */}
                <div className="rounded-2xl border border-border bg-card/40 overflow-hidden mb-10">
                  <Hero />
                </div>

                {/* Outcomes strip */}
                <div className="grid grid-cols-3 gap-3 md:gap-4 mb-10">
                  {addon.outcomes.map((o) => (
                    <div
                      key={o.label}
                      className="rounded-xl border border-border bg-card p-4 md:p-5 text-center"
                    >
                      <div className="text-lg md:text-2xl font-semibold tracking-tight">
                        {o.value}
                      </div>
                      <div className="mt-1 text-[11px] md:text-xs uppercase tracking-wider text-muted-foreground">
                        {o.label}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Detail cards */}
                <div className="grid md:grid-cols-2 gap-4 md:gap-5">
                  <div className="rounded-2xl border border-border bg-card p-6 md:p-7">
                    <h3 className="text-base md:text-lg font-semibold mb-4">
                      What is this feature for?
                    </h3>
                    <ul className="space-y-3">
                      {addon.useCases.map((u) => (
                        <li key={u} className="flex items-start gap-2.5 text-sm text-muted-foreground leading-relaxed">
                          <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-500 shrink-0 mt-0.5" />
                          <span>{u}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-2xl border border-border bg-card p-6 md:p-7">
                    <h3 className="text-base md:text-lg font-semibold mb-4">
                      Why your business needs it
                    </h3>
                    <ul className="space-y-3">
                      {addon.benefits.map((b) => (
                        <li key={b} className="flex items-start gap-2.5 text-sm text-muted-foreground leading-relaxed">
                          <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-500 shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Button onClick={() => navigate("/subscription")} className="gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    Subscribe to {addon.name}
                  </Button>
                  <Button variant="outline" onClick={() => scrollTo(ADDONS[(idx + 1) % ADDONS.length].key)}>
                    Explore next add-on
                  </Button>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* Combo CTA */}
      <section className="border-t border-border/60 bg-muted/30">
        <div className="container mx-auto px-4 py-16 md:py-20 max-w-3xl text-center">
          <Badge variant="secondary" className="mb-5 font-normal">
            Combo Bundle
          </Badge>
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
            Get all 4 add-ons together — at a discounted combo price.
          </h2>
          <p className="mt-4 text-base md:text-lg text-muted-foreground">
            Unlock the full retention & revenue stack: Loyalty, WhatsApp Billing, Virtual Wallet, and
            Membership — billed together for the best value.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" onClick={() => navigate("/subscription")} className="gap-1.5">
              <Sparkles className="h-4 w-4" />
              See pricing & subscribe
            </Button>
            <Button size="lg" variant="outline" onClick={() => navigate("/")}>
              Back to home
            </Button>
          </div>
        </div>
      </section>

      <BrandFooter />
    </div>
  );
};

export default AddonsShowcase;
