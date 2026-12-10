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
import PlatformSupportSection from "@/components/PlatformSupportSection";
import { Check, Shield, ArrowUpRight, ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LOCAL_FEATURES } from "@/lib/subscription-plans";
import { AddonTermsDialog, LOCAL_PLAN_TERMS } from "@/components/AddonTermsDialog";
import { useDbPlans } from "@/hooks/useDbPlans";
import { supabase } from "@/lib/supabase";

const ADDON_HIGHLIGHT = "hsl(var(--primary))";

const Index = () => {
  const navigate = useNavigate();
  const { localPlans } = useDbPlans();
  const [selectedDuration, setSelectedDuration] = useState<3 | 6 | 12>(12);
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

  const localPlan = localPlans.find((p) => p.duration === selectedDuration);
  const localPlanName = "COMPLETE";

  const pickLocalFeatures = (names: string[]) => LOCAL_FEATURES.filter((f) => names.includes(f));

  const featureSegments = [
    {
      id: "billing-pos",
      label: "Billing & POS",
      features: pickLocalFeatures([
        "POS Billing",
        "Order Management",
        "Easy GST Billing",
        "Barcode Scanner Billing",
        "Item-level GST",
        "Bargain Price",
        "Promo Codes & Default Discounts",
        "Customer Returns & Refunds",
        "Cash Register",
        "Customer Dues (Khata) Management",
        "Combo & Occasion Catalogs",
      ]),
    },
    {
      id: "inventory-operations",
      label: "Inventory & Operations",
      features: pickLocalFeatures([
        "Inventory Management",
        "Barcode Generation & Label Printing",
        "Product Details (Unit, Batch, MFG & Expiry Date)",
        "Stock Out & Near-Expiry Tracking",
        "Low-Stock Alerts & Stock Adjustments",
        "Item Variants & Modifiers",
        "Analytics Dashboard",
        "Store Assistant (AI)",
        "Settings & Customization",
        "Offline Mode Support",
        "Basic Reports & Export",
        "Priority Support",
      ]),
    },
    {
      id: "accountancy",
      label: "Accountancy",
      features: [
        "Profit & Loss Statement",
        "Balance Sheet",
        "Operational Expense Tracking",
        "Expense Analytics",
        "GSTR-2B Import & Reconciliation",
        "ITC Reversal Tracking",
        "Excel Export of Accounts",
      ],
    },
    {
      id: "vendors",
      label: "Vendors",
      features: [
        "Vendor List & Profiles",
        "Quick Vendor Add",
        "Vendor-wise Purchase Spend",
        "Vendor Purchase Dues",
        "Purchase Returns to Vendors",
      ],
    },
    {
      id: "gst",
      label: "GST",
      features: [
        "GST Reports",
        "GST Summary by Tax Rate",
        "HSN-wise Tax Summary",
        "Item-level GST Rates",
        "Input Tax Credit (ITC) Tracking",
        "GST Report Export",
      ],
    },
  ];

  const visibleGroups = featureSegments;

  // Only the first two segments start open; the rest start collapsed.
  const DEFAULT_OPEN_SEGMENT_IDS = ["billing-pos", "inventory-operations"];
  const [openSegments, setOpenSegments] = useState<Record<string, boolean>>({});
  const isSegmentOpen = (id: string) => openSegments[id] ?? DEFAULT_OPEN_SEGMENT_IDS.includes(id);
  const toggleSegment = (id: string) =>
    setOpenSegments((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? DEFAULT_OPEN_SEGMENT_IDS.includes(id)),
    }));

  return (
    <ReactLenis root>
      <div className="min-h-screen bg-background flex flex-col">
        <main className="relative z-10 flex-1">
          <Hero195 />
          <FeaturesGrid />






          <section className="relative z-10 w-full bg-background mt-20 sm:mt-24 md:mt-28 lg:mt-32 px-4 sm:px-6 md:px-8 lg:px-12">
            <div className="mx-auto w-full max-w-4xl min-w-0">
              <img
                src="/subida-5b435df8.webp"
                alt="Everything works on your device"
                className="block w-full max-w-full h-auto mx-auto"
                loading="lazy"
              />
            </div>
          </section>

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
            <div className="w-full min-w-0 px-4 sm:px-6 md:px-8 lg:px-12">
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

              <div className="mx-auto w-full max-w-6xl min-w-0">
                <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
                  <div className="flex min-h-11 items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                    <p className="text-xs font-medium text-foreground">Complete Plan Features</p>
                    <AddonTermsDialog {...LOCAL_PLAN_TERMS} compact variant="neutral" label="Local Plan Terms" />
                  </div>

                  {/* Mobile stacked layout */}
                  <div className="sm:hidden">
                    <div className="relative border-b border-border bg-primary/10 px-4 py-5">
                      <div className="absolute inset-x-0 top-0 h-0.5 bg-primary/70" />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-lg font-semibold text-foreground">{localPlanName}</span>
                        {localPlan?.savings ? (
                          <Badge variant="default" className="text-[10px] px-2 py-0.5">
                            Save ₹{localPlan.savings.toLocaleString()}
                          </Badge>
                        ) : null}
                      </div>
                      <div className="mt-2 flex flex-wrap items-baseline gap-x-1.5">
                        <span className="text-3xl font-semibold tracking-tight text-foreground">
                          ₹{localPlan?.price.toLocaleString() ?? "799"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          for {selectedDuration} months · ₹{localPlan?.perMonth ?? "266"}/mo
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground break-words">
                        Offline pharmacy software — your data stays on your computer
                      </p>
                      <Button
                        className="mt-4 w-full rounded-md bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5"
                        onClick={() => navigate("/admin/login")}
                      >
                        <span>Get Started</span>
                        <ArrowUpRight className="size-3.5 shrink-0" />
                      </Button>
                    </div>

                    <div className="divide-y divide-border/50">
                      {visibleGroups.map((group) => (
                        <div key={group.id}>
                          <button
                            type="button"
                            aria-expanded={isSegmentOpen(group.id)}
                            onClick={() => toggleSegment(group.id)}
                            className="flex min-h-11 w-full items-center justify-between gap-2 border-y border-border bg-muted/90 px-4 py-2 text-left text-[10px] font-medium uppercase tracking-widest text-muted-foreground"
                          >
                            <span className="min-w-0 break-words">{group.label}</span>
                            <ChevronDown
                              aria-hidden="true"
                              className={`size-4 shrink-0 transition-transform duration-200 ${isSegmentOpen(group.id) ? "rotate-180" : ""}`}
                            />
                          </button>
                          {isSegmentOpen(group.id) && (
                          <ul className="divide-y divide-border/40">
                            {group.features.map((feature) => (
                              <li key={feature} className="flex items-start justify-between gap-3 px-4 py-2.5 text-xs text-foreground">
                                <span className="min-w-0 flex-1 break-words leading-relaxed">{feature}</span>
                                <span
                                  aria-label="Included"
                                  className="mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
                                >
                                  <Check className="size-3 stroke-[2.2]" />
                                </span>
                              </li>
                            ))}
                          </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Desktop two-column spotlight comparison table */}
                  <div className="relative isolate hidden sm:block overflow-hidden">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 right-0 z-0 w-[38%] border-l border-primary/10 bg-primary/10"
                    >
                      <div className="absolute inset-x-0 top-0 h-0.5 bg-primary/70" />
                      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-primary/10 to-transparent" />
                    </div>
                    <table className="relative z-10 w-full table-fixed border-collapse text-xs">
                      <colgroup>
                        <col className="w-[62%]" />
                        <col className="w-[38%]" />
                      </colgroup>
                      <thead>
                        <tr>
                          <th scope="col" className="px-4 pb-4 pt-4 text-left align-bottom font-normal">
                            <span className="block text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
                              The essentials
                            </span>
                            <span className="mt-1 block text-[11px] text-muted-foreground">
                              {LOCAL_FEATURES.length} / {LOCAL_FEATURES.length} features included
                            </span>
                          </th>
                          <th scope="col" className="px-4 py-4 text-left align-top font-normal">
                            <div className="mb-1 flex min-h-4 items-center gap-2">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                                Complete Plan
                              </span>
                              {localPlan?.savings ? (
                                <span className="text-[10px] font-semibold text-primary">
                                  Save ₹{localPlan.savings.toLocaleString()}
                                </span>
                              ) : null}
                            </div>
                            <div className="text-base font-semibold text-foreground">{localPlanName}</div>
                            <div className="mt-1 flex flex-wrap items-baseline gap-x-1">
                              <span className="text-2xl font-semibold leading-7 tracking-tight text-foreground">
                                ₹{localPlan?.price.toLocaleString() ?? "799"}
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                / {selectedDuration} mo · ₹{localPlan?.perMonth ?? "266"}/mo
                              </span>
                            </div>
                            <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground break-words">
                              Offline pharmacy software — your data stays on your computer
                            </p>
                            <Button
                              size="sm"
                              className="mt-3 h-8 w-full rounded-md bg-primary text-xs font-medium text-primary-foreground hover:bg-primary/90 gap-1"
                              onClick={() => navigate("/admin/login")}
                            >
                              <span>Get Started</span>
                              <ArrowUpRight className="size-3.5 shrink-0" />
                            </Button>
                          </th>
                        </tr>
                      </thead>
                      {visibleGroups.map((group) => (
                        <tbody key={group.id}>
                          <tr>
                            <th
                              scope="rowgroup"
                              colSpan={2}
                              className="border-y border-border bg-muted/90 p-0 text-left text-[10px] font-medium uppercase tracking-widest text-muted-foreground"
                            >
                              <button
                                type="button"
                                aria-expanded={isSegmentOpen(group.id)}
                                onClick={() => toggleSegment(group.id)}
                                className="flex min-h-11 w-full items-center justify-between gap-2 px-4 py-2 text-left text-[10px] font-medium uppercase tracking-widest text-muted-foreground sm:min-h-8 sm:py-0"
                              >
                                <span className="min-w-0 break-words">{group.label}</span>
                                <ChevronDown
                                  aria-hidden="true"
                                  className={`size-4 shrink-0 transition-transform duration-200 ${isSegmentOpen(group.id) ? "rotate-180" : ""}`}
                                />
                              </button>
                            </th>
                          </tr>
                          {isSegmentOpen(group.id) && group.features.map((feature) => (
                            <tr key={feature} className="border-b border-border/40 last:border-b-0">
                              <th scope="row" className="px-4 py-2 text-left font-normal text-foreground">
                                <span className="block break-words whitespace-normal leading-snug">{feature}</span>
                              </th>
                              <td className="px-4 py-2 text-center">
                                <div className="flex items-center justify-center">
                                  <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                    <Check className="size-3 stroke-[2.2]" />
                                  </span>
                                  <span className="sr-only">Included</span>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      ))}
                    </table>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground mt-6">
                <Shield className="w-4 h-4" />
                <span>Secure payment • Instant activation after verification</span>
              </div>
            </div>
          </section>

          <PlatformSupportSection />

          <FAQSection />
          <ContactQueryFooterSection />
        </main>

        <footer className="relative z-10 bg-primary py-6 px-4 -mt-px">
          <div className="w-full px-4 md:px-8 flex flex-col sm:flex-row items-center sm:justify-between gap-6 sm:gap-4 md:gap-8">
            
            {/* Left Section - Copyright and Policy Links */}
            <div className="flex flex-col items-center sm:items-start text-center sm:text-left">
              <p className="mb-1 text-white/80 text-[10px] sm:text-[11px] md:text-sm">
                © 2025 MEDIco Local.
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
