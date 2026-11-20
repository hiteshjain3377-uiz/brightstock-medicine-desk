import { useNavigate } from "react-router-dom";
import { ArrowLeft, Check, Sparkles, MessageSquare, Gift, Wallet, BadgeCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import LoyaltyCardShowcase from "@/components/LoyaltyCardShowcase";
import WhatsAppBillShowcase from "@/components/WhatsAppBillShowcase";
import MembershipShowcase from "@/components/MembershipShowcase";
import VirtualWalletShowcase from "@/components/VirtualWalletShowcase";
import bisionnLogo from "@/assets/bisionn-footer-logo-new.png.asset.json";
import onionLogoAsset from "@/assets/onion-logo.png.asset.json";
import { Link } from "react-router-dom";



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
      "A fully digital loyalty program built into your catalog. Customers collect stamps on every visit or order and unlock a reward you choose — no plastic cards, no apps, no manual tracking.",
    Hero: LoyaltyCardShowcase,
    useCases: [
      "Reward customers with a stamp for every visit or completed order",
      "Offer free items, percentage discounts, or flat-amount rewards on completion",
      "Engage customers automatically through your digital catalog and bill links",
      "Identify and track which customers are most loyal to your brand",
      "Send personalised offers to high-value repeat customers",
    ],
    benefits: [
      "Increases repeat visit frequency and average orders per customer",
      "Captures verified customer phone numbers for re-marketing",
      "Fully digital and trackable — no printing, no lost cards, no fraud",
      "Converts first-time guests into long-term regulars predictably",
      "Differentiates your brand from stores without a retention program",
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
      "Let customers prepay and pay from a digital wallet balance on every visit. Your counter can recharge a customer's wallet from POS and deduct from the balance on future purchases — and each customer gets their own shareable wallet link.",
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
      "Sell paid memberships from your catalog — Bronze, Silver, or Gold tiers — with auto-applied member discounts and birthday rewards. Membership fees are collected upfront at POS, turning regulars into a predictable recurring revenue stream.",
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
      "Premium, branded experience that elevates your store's positioning",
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
      <header className="border-b border-border/60 bg-background">
        <div className="container mx-auto px-4 h-14 flex items-center">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back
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
            Powerful retention, billing, and revenue add-ons that plug directly into your MEDIco store.
            Pick exactly what you need — or bundle them together at a discounted combo price.
          </p>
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


                {/* Hero showcase */}
                <div className="mb-10">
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
              </div>
            </section>
          );
        })}
      </div>

      {/* Footer */}
      <footer className="relative z-10 bg-primary py-6 px-4">
        <div className="w-full px-4 md:px-8 flex flex-col sm:flex-row items-center sm:justify-between gap-6 sm:gap-4 md:gap-8">
          
          {/* Left Section - Copyright and Policy Links */}
          <div className="flex flex-col items-center sm:items-start text-center sm:text-left">
            <p className="mb-1 text-white/80 text-[10px] sm:text-[11px] md:text-sm">
              © 2025 MEDIco.
            </p>
            <div className="flex items-center gap-x-2 text-[10px] sm:text-[11px] md:text-sm whitespace-nowrap">
              <span className="text-white/40">•</span>
              <Link to="/privacy" className="text-white/85 hover:text-white transition-colors">Privacy</Link>
              <span className="text-white/40">•</span>
              <Link to="/terms" className="text-white/85 hover:text-white transition-colors">Terms</Link>
              <span className="text-white/40">•</span>
              <Link to="/refund" className="text-white/85 hover:text-white transition-colors">Cancellation & Refund</Link>
            </div>
          </div>

          {/* Center Section - Bisionn Logo and Powered By */}
          <div className="flex flex-col items-center order-first sm:order-none">
            <img
              src={bisionnLogo.url}
              alt="Bisionn logo"
              className="h-7 w-auto object-contain sm:h-10 md:h-12 mb-1.5"
            />
            <span className="text-[8px] sm:text-[9px] md:text-[11px] font-black uppercase tracking-[0.2em] text-white">
              POWERED BY BISIONN
            </span>
          </div>

          {/* Right Section - Designed and Developed */}
          <div className="flex flex-col items-center">
            <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.25em] text-white">
              DESIGNED AND DEVELOPED
            </span>
            <div className="flex flex-col items-center">
              <img 
                src={onionLogoAsset.url} 
                alt="Onion Logo" 
                className="h-6 sm:h-7 md:h-10 w-auto opacity-100 transition-opacity my-1" 
              />
              <span className="text-[8px] sm:text-[9px] md:text-[10px] font-normal uppercase tracking-widest text-primary-foreground/40">
                BY BLEU CAPITAL
              </span>
            </div>
          </div>
          
        </div>
      </footer>


      
    </div>
  );
};

export default AddonsShowcase;
