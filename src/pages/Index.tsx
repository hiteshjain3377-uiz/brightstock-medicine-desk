import menufyLogo from "@/assets/menufy-logo.png";
import whyChooseUsImage from "@/assets/why-choose-us.webp";
import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Hero195 } from "@/components/ui/hero-195";
import { FeaturesGrid } from "@/components/ui/features-grid";
import { TemplateCarousel } from "@/components/ui/template-carousel";
import StackingCards from "@/components/ui/stacking-card";
import { FAQSection } from "@/components/ui/faq-section";
import { ReactLenis } from "lenis/react";
import ContactQueryFooterSection from "@/components/ContactQueryFooterSection";
import { Check, Minus, Shield, ChevronDown, ChevronUp, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { STARTER_FEATURES, PRO_FEATURES } from "@/lib/subscription-plans";
import { useDbPlans } from "@/hooks/useDbPlans";

const addOnFeatures = [
  {
    title: "WhatsApp Bill Sharing",
    description:
      "Send digital bills to customers via WhatsApp with one tap. Professional receipts with your branding, order details, and a link to view the full bill online.",
    icon: "message-square",
    color: "#1a1a2e",
  },
  {
    title: "Kitchen Display (KDS)",
    description:
      "Real-time kitchen order display with status tracking. Never miss an order again. Staff can mark items as preparing or ready, keeping the entire workflow in sync.",
    icon: "chef-hat",
    color: "#1a1a2e",
  },
  {
    title: "Customer Management",
    description:
      "Manage customer profiles, VIP tagging, loyalty points, and order history. Identify repeat customers and reward them to build lasting relationships.",
    icon: "users",
    color: "#1a1a2e",
  },
];

const Index = () => {
  const navigate = useNavigate();
  const { starterPlans, proPlans } = useDbPlans();
  const [selectedDuration, setSelectedDuration] = useState<3 | 6 | 12>(12);
  const [showAllFeatures, setShowAllFeatures] = useState(false);
  const INITIAL_FEATURES_COUNT = 8;

  const starterPlan = starterPlans.find(p => p.duration === selectedDuration);
  const proPlan = proPlans.find(p => p.duration === selectedDuration);

  const allFeatures = [
    ...STARTER_FEATURES.map(f => ({ name: f, starter: true, pro: true })),
    ...PRO_FEATURES.map(f => ({ name: f, starter: false, pro: true })),
  ];

  return (
    <ReactLenis root>
      <div className="min-h-screen bg-background flex flex-col">
        {/* Header spacer - logo is in Hero */}

        {/* Hero Section */}
        <main className="relative z-10 flex-1">
          <Hero195 />
          <FeaturesGrid />
          <TemplateCarousel />

          {/* Why Choose Us Banner - Full Width */}
          <section className="w-full md:-mx-4 lg:mx-0">
            <img
              src={whyChooseUsImage}
              alt="Why Choose Us - Trusted and Secure Restaurant Management Platform"
              className="w-full h-auto"
              loading="lazy"
            />
          </section>

          {/* Subscription Plans Section */}
          <section className="py-16 md:py-24">
            <div className="mx-auto px-4 md:px-8 lg:px-12 max-w-7xl">
              <div className="text-center mb-4">
                <Badge variant="outline" className="mb-4 text-xs font-semibold uppercase tracking-widest px-4 py-1.5 rounded-full">
                  Pricing
                </Badge>
                <h2 className="text-3xl md:text-5xl font-extrabold mb-3 text-foreground leading-tight">
                  Flexible Plans Built For Growth
                </h2>
                <p className="text-muted-foreground max-w-lg mx-auto text-sm md:text-base">
                  Select the ideal plan for your business, with no hidden fees or surprises.
                </p>
              </div>

              {/* Duration Selector */}
              <div className="flex justify-center gap-2 sm:gap-3 mb-10">
                {([3, 6, 12] as const).map(d => (
                  <button
                    key={d}
                    onClick={() => setSelectedDuration(d)}
                    className={`relative min-w-[92px] px-4 sm:px-6 py-3 rounded-full text-sm font-semibold transition-all duration-200 ${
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

              {/* Comparison Table - Mobile */}
              <div className="mb-6 sm:hidden">
                <div className="overflow-hidden rounded-[1.75rem] border border-border bg-card">
                  <table className="w-full table-fixed text-xs">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="w-[40%] px-4 py-5 text-left align-top">
                          <div>
                            <span className="block text-[1.3rem] font-bold leading-none text-foreground">Key</span>
                            <span className="mt-1 block text-[1.3rem] font-bold leading-none text-foreground">Features</span>
                          </div>
                        </th>
                        <th className="w-[27%] border-l border-border px-2 py-5 text-center align-top">
                          <div className="space-y-1">
                            <span className="block text-base font-bold leading-none text-foreground">Starter</span>
                            <div className="text-[10px] leading-4 text-muted-foreground">
                              <span className="block font-semibold text-foreground">₹{starterPlan?.price.toLocaleString() ?? "999"}</span>
                              <span className="block">₹{starterPlan?.perMonth ?? "333"}/mo</span>
                            </div>
                          </div>
                        </th>
                        <th className="relative w-[33%] border-l border-primary/20 bg-primary/5 px-2 py-5 text-center align-top">
                          <Badge className="absolute left-1/2 top-2 h-5 -translate-x-1/2 rounded-full bg-primary px-2 py-0 text-[9px] font-semibold text-primary-foreground">
                            Popular
                          </Badge>
                          <div className="space-y-1 pt-4">
                            <span className="block text-base font-bold leading-none text-foreground">Pro</span>
                            <div className="text-[10px] leading-4 text-muted-foreground">
                              <span className="block font-semibold text-foreground">₹{proPlan?.price.toLocaleString() ?? "1,999"}</span>
                              <span className="block">₹{proPlan?.perMonth ?? "666"}/mo</span>
                            </div>
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(showAllFeatures ? allFeatures : allFeatures.slice(0, INITIAL_FEATURES_COUNT)).map((f, i, visibleFeatures) => {
                        const isLast = i === visibleFeatures.length - 1;

                        return (
                          <tr key={f.name} className={isLast ? "" : "border-b border-border"}>
                            <td className="px-4 py-3 text-left text-[13px] leading-5 text-foreground">{f.name}</td>
                            <td className="border-l border-border px-2 py-3 text-center">
                              {f.starter ? <Check className="mx-auto h-5 w-5 text-foreground" /> : <X className="mx-auto h-4 w-4 text-muted-foreground/40" />}
                            </td>
                            <td className="border-l border-primary/20 bg-primary/5 px-2 py-3 text-center">
                              {f.pro ? <Check className="mx-auto h-5 w-5 text-primary" /> : <X className="mx-auto h-4 w-4 text-muted-foreground/40" />}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Button
                    variant="outline"
                    className="h-11 rounded-xl"
                    onClick={() => navigate("/admin/login")}
                  >
                    Get Started
                  </Button>
                  <Button
                    className="h-11 rounded-xl"
                    onClick={() => navigate("/admin/login")}
                  >
                    Get Started
                  </Button>
                </div>
              </div>

              {/* Comparison Table - Desktop */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-sm border-separate border-spacing-x-3 border-spacing-y-0">
                  <thead>
                    <tr>
                      <th className="text-left p-5 w-[36%] border border-border rounded-t-xl bg-card">
                        <div>
                          <span className="text-lg font-bold text-foreground">Key Features</span>
                          <p className="text-xs text-muted-foreground mt-1 font-normal">Here are the key features that highlight our two plans:</p>
                        </div>
                      </th>
                      <th className="text-left p-5 w-[32%] border border-border rounded-t-xl bg-card">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xl font-bold text-foreground">Starter</span>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            ₹{starterPlan?.price.toLocaleString() ?? "999"} • ₹{starterPlan?.perMonth ?? "333"}/mo
                            {starterPlan?.savings && (
                              <span className="ml-2 text-green-600 font-semibold">Save ₹{starterPlan.savings.toLocaleString()}</span>
                            )}
                          </div>
                          <Button
                            variant="outline"
                            className="w-full rounded-full"
                            onClick={() => navigate("/admin/login")}
                          >
                            Get Started
                          </Button>
                        </div>
                      </th>
                      <th className="text-left p-5 w-[32%] border-2 border-primary rounded-t-xl bg-primary/5">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xl font-bold text-foreground">Pro</span>
                            <Badge className="bg-primary text-primary-foreground text-xs px-3 py-0.5 rounded-full font-semibold">
                              🔥 Popular
                            </Badge>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            ₹{proPlan?.price.toLocaleString() ?? "1,999"} • ₹{proPlan?.perMonth ?? "666"}/mo
                            {proPlan?.savings && (
                              <span className="ml-2 text-primary font-semibold">Save ₹{proPlan.savings.toLocaleString()}</span>
                            )}
                          </div>
                          <Button
                            className="w-full rounded-full"
                            onClick={() => navigate("/admin/login")}
                          >
                            Get Started
                          </Button>
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(showAllFeatures ? allFeatures : allFeatures.slice(0, INITIAL_FEATURES_COUNT)).map((f, i) => {
                      const visibleFeatures = showAllFeatures ? allFeatures : allFeatures.slice(0, INITIAL_FEATURES_COUNT);
                      const isLast = i === visibleFeatures.length - 1 && showAllFeatures;
                      return (
                        <tr key={f.name}>
                          <td className={`p-4 pl-5 font-medium text-foreground border-x border-border ${isLast ? "border-b rounded-b-xl" : ""} bg-card`}>
                            {f.name}
                          </td>
                          <td className={`p-4 text-center border-x border-border ${isLast ? "border-b rounded-b-xl" : ""} bg-card`}>
                            {f.starter ? <Check className="w-5 h-5 text-muted-foreground mx-auto" /> : <X className="w-4 h-4 text-muted-foreground/30 mx-auto" />}
                          </td>
                          <td className={`p-4 text-center border-x border-primary/30 ${isLast ? "border-b-2 border-primary rounded-b-xl" : ""} bg-primary/5`}>
                            {f.pro ? <Check className="w-5 h-5 text-primary mx-auto" /> : <X className="w-4 h-4 text-muted-foreground/30 mx-auto" />}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Show More / Show Less Button */}
              <button
                onClick={() => setShowAllFeatures(!showAllFeatures)}
                className="w-full mt-4 py-3 rounded-xl border border-border bg-card text-foreground font-semibold text-sm hover:bg-muted transition-colors flex items-center justify-center gap-2"
              >
                {showAllFeatures ? (
                  <>Show Less <ChevronUp className="w-4 h-4" /></>
                ) : (
                  <>Show More <ChevronDown className="w-4 h-4" /></>
                )}
              </button>

              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground mt-6">
                <Shield className="w-4 h-4" />
                <span>Secure payment • Instant activation after verification</span>
              </div>
            </div>
          </section>

          <FAQSection />
          <ContactQueryFooterSection />
        </main>

        {/* Footer inside red section */}
        <footer className="relative z-10 bg-primary text-center py-8 text-xs md:text-sm">
          <p className="mb-1 text-white/80">© 2025 MENUfy. All rights reserved.</p>
          <a
            href="http://bleuaiofficial.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-white hover:text-white/80 transition-colors font-semibold tracking-wider"
          >
            POWERED BY BLEU
          </a>
        </footer>
      </div>
    </ReactLenis>
  );
};

export default Index;
