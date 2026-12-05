import bisionnLogo from "@/assets/bisionn-footer-logo-new.png.asset.json";
import onionLogoAsset from "@/assets/onion-logo.png.asset.json";
import whyChooseUsAsset from "@/assets/medico/why-choose-us.webp.asset.json";
const whyChooseUsImage = whyChooseUsAsset.url;
const whyChooseUsMobileImage = whyChooseUsAsset.url;
import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Hero195 } from "@/components/ui/hero-195";
import { FeaturesGrid } from "@/components/ui/features-grid";

import { FAQSection } from "@/components/ui/faq-section";
import { ReactLenis } from "lenis/react";
import ContactQueryFooterSection from "@/components/ContactQueryFooterSection";
import TestimonialsSection from "@/components/TestimonialsSection";
import TrustedShowcaseSection from "@/components/TrustedShowcaseSection";
import { Check, Shield, ChevronDown, ChevronUp, X, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { STARTER_FEATURES, PRO_FEATURES, LOCAL_FEATURES, ADDON_CATALOG, PRO_PLANS } from "@/lib/subscription-plans";
import { AddonTermsDialog, LOCAL_PLAN_TERMS } from "@/components/AddonTermsDialog";
import { useDbPlans } from "@/hooks/useDbPlans";
import { supabase } from "@/lib/supabase";

const ADDON_HIGHLIGHT = "hsl(var(--primary))";

const Index = () => {
  const navigate = useNavigate();
  const { localPlans } = useDbPlans();
  const [selectedDuration, setSelectedDuration] = useState<3 | 6 | 12>(12);
  const [showAllFeatures, setShowAllFeatures] = useState(false);
  const INITIAL_FEATURES_COUNT = 8;
  const [addonPlans, setAddonPlans] = useState<Array<{ addon_key: string; duration_months: number; price: number }>>([]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("medico_addon_plans" as any)
        .select("addon_key, duration_months, price")
        .eq("is_active", true);
      setAddonPlans((data as any) || []);
    })();
  }, []);

  const getAddonPrice = (key: string) =>
    addonPlans.find((p) => p.addon_key === key && p.duration_months === selectedDuration)?.price ?? null;

  const proPlan = PRO_PLANS.find((p) => p.duration === selectedDuration);
  const localPlan = localPlans.find((p) => p.duration === selectedDuration);

  // Single plan: the full Pro package (Starter features plus Pro features)
  const singlePlanFeatures = [...STARTER_FEATURES, ...PRO_FEATURES];

  const proHeader = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-2xl font-bold text-foreground">Pro</span>
        {proPlan?.popular && (
          <Badge variant="default" className="text-[10px] px-2 py-0 h-4">
            Most popular
          </Badge>
        )}
      </div>
      <div className="mt-2 text-sm text-muted-foreground">
        <span className="text-2xl font-extrabold text-foreground">₹{proPlan?.price.toLocaleString() ?? "—"}</span>
        <span className="ml-1">for {selectedDuration} months · ₹{proPlan?.perMonth ?? "—"}/mo</span>
        {proPlan?.savings ? (
          <span className="ml-2 text-primary font-semibold">Save ₹{proPlan.savings.toLocaleString()}</span>
        ) : null}
      </div>
      <Button className="w-full rounded-full mt-6 bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => navigate("/admin/login")}>
        Get Started
      </Button>
    </>
  );

  const localSet = new Set(LOCAL_FEATURES);
  const allFeatures = [
    ...STARTER_FEATURES.map((f) => ({ name: f, starter: true, pro: true, local: localSet.has(f) })),
    ...PRO_FEATURES.map((f) => ({ name: f, starter: false, pro: true, local: false })),
  ].filter((feature) =>
    feature.name !== "Combo & Occasion Catalogs" && feature.name !== "Item Variants & Modifiers"
  ).sort((a, b) => {
    const count = (x: typeof a) => (x.local ? 1 : 0) + (x.starter ? 1 : 0) + (x.pro ? 1 : 0);
    return count(b) - count(a);
  });

  return (
    <ReactLenis root>
      <div className="min-h-screen bg-background flex flex-col">
        <main className="relative z-10 flex-1">
          <Hero195 />
          <FeaturesGrid />






          <section className="relative z-10 w-full md:-mx-4 lg:mx-0 bg-background mt-20 sm:mt-24 md:mt-28 lg:mt-32 overflow-hidden pointer-events-none">
            <div className="block md:hidden bg-background">
              <img
                src={whyChooseUsMobileImage}
                alt="Why Choose Us - Trusted and Secure Store Management Platform"
                className="w-full h-auto align-bottom"
                loading="lazy"
              />
            </div>
            <img
              src={whyChooseUsImage}
              alt="Why Choose Us - Trusted and Secure Store Management Platform"
              className="w-full h-auto hidden md:block align-bottom"
              loading="lazy"
            />
          </section>


          <TrustedShowcaseSection />

          <TestimonialsSection />

          <section id="pricing" className="py-8 md:py-12">
            <div className="mx-auto px-4 md:px-8 lg:px-12 max-w-7xl">
              <div className="text-center mb-4">
                <span className="inline-flex items-center rounded-full border border-gray-300 bg-gray-100 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-gray-700 shadow-sm mb-4">
                  Pricing
                </span>
                <h2 className="text-3xl md:text-5xl font-extrabold mb-3 text-foreground leading-tight">
                  Flexible Plans Built For Growth
                </h2>
                <p className="text-muted-foreground max-w-lg mx-auto text-sm md:text-base">
                  Select the ideal plan for your business, with no hidden fees or surprises.
                </p>
              </div>
              <div className="flex justify-center gap-2 sm:gap-3 mb-10">
                {([3, 6, 12] as const).map((d) => (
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
                      <Badge variant="default" className="absolute -top-2 -right-1 text-[10px] px-2 py-0 h-4">
                        Best
                      </Badge>
                    )}
                  </button>
                ))}
              </div>

              {/* Desktop: two-column feature table with the single plan on the right */}
              <div className="hidden md:grid md:grid-cols-2 mx-auto max-w-4xl rounded-2xl border border-border bg-card overflow-hidden mb-6">
                <div className="p-8 border-b border-border min-w-0">
                  <h3 className="text-xl font-bold text-foreground">Key Features</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Here are the key features that highlight our plans:</p>
                </div>
                <div className="relative flex flex-col p-8 border-b border-l border-primary/30 bg-primary/5 min-w-0">
                  {proHeader}
                </div>
                {singlePlanFeatures.map((f) => (
                  <div key={f} className="contents">
                    <div className="flex items-center px-8 py-3 border-b border-border text-sm text-foreground min-w-0">
                      <span className="break-words min-w-0">{f}</span>
                    </div>
                    <div className="flex items-center justify-center py-3 border-b border-l border-primary/30 bg-primary/5">
                      <Check className="h-4 w-4 text-primary" />
                    </div>
                  </div>
                ))}
              </div>

              {/* Phone: the plan card stacks with its feature list underneath */}
              <div className="md:hidden mx-auto max-w-xl rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm min-w-0 mb-6">
                {proHeader}
                <ul className="mt-6 grid gap-3">
                  {singlePlanFeatures.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-foreground min-w-0">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span className="break-words min-w-0">{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mx-auto max-w-xl rounded-2xl border-2 border-primary/30 bg-card p-6 sm:p-8 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-2xl font-bold text-foreground">Local</span>
                  <AddonTermsDialog {...LOCAL_PLAN_TERMS} compact variant="neutral" label="Local Plan Terms" />
                </div>
                <div className="mt-2 text-sm text-muted-foreground">
                  <span className="text-2xl font-extrabold text-foreground">₹{localPlan?.price.toLocaleString() ?? "799"}</span>
                  <span className="ml-1">for {selectedDuration} months · ₹{localPlan?.perMonth ?? "266"}/mo</span>
                  {localPlan?.savings ? (
                    <span className="ml-2 text-primary font-semibold">Save ₹{localPlan.savings.toLocaleString()}</span>
                  ) : null}
                  <span className="block mt-1 text-xs">Offline pharmacy software — your data stays on your computer</span>
                </div>
                <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                  {(showAllFeatures ? LOCAL_FEATURES : LOCAL_FEATURES.slice(0, INITIAL_FEATURES_COUNT)).map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-foreground">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                {LOCAL_FEATURES.length > INITIAL_FEATURES_COUNT && (
                  <button
                    onClick={() => setShowAllFeatures(!showAllFeatures)}
                    className="w-full mt-4 py-2 rounded-xl border border-border bg-card text-foreground font-semibold text-sm hover:bg-muted transition-colors flex items-center justify-center gap-2"
                  >
                    {showAllFeatures ? <>Show Less <ChevronUp className="w-4 h-4" /></> : <>Show More <ChevronDown className="w-4 h-4" /></>}
                  </button>
                )}
                <Button className="w-full rounded-full mt-6 bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => navigate("/admin/login")}>
                  Get Started
                </Button>
              </div>


              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground mt-6">
                <Shield className="w-4 h-4" />
                <span>Secure payment • Instant activation after verification</span>
              </div>
            </div>
          </section>

          <FAQSection />
          <ContactQueryFooterSection />
        </main>

        <footer className="relative z-10 bg-primary py-6 px-4 -mt-px">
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
    </ReactLenis>
  );
};

export default Index;
