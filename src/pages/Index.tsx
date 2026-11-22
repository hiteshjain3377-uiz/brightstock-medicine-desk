import bisionnLogo from "@/assets/bisionn-footer-logo-new.png.asset.json";
import onionLogoAsset from "@/assets/onion-logo.png.asset.json";
import whyChooseUsAsset from "@/assets/medico/why-choose-us.webp.asset.json";
const whyChooseUsImage = whyChooseUsAsset.url;
const whyChooseUsMobileImage = whyChooseUsAsset.url;
import localRmsBanner from "@/assets/local-rms-banner.webp.asset.json";
import localRmsBannerMobile from "@/assets/local-rms-banner-mobile.webp.asset.json";
import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Hero195 } from "@/components/ui/hero-195";
import { FeaturesGrid } from "@/components/ui/features-grid";

import { FAQSection } from "@/components/ui/faq-section";
import { ReactLenis } from "lenis/react";
import ContactQueryFooterSection from "@/components/ContactQueryFooterSection";
import TestimonialsSection from "@/components/TestimonialsSection";
import TrustedShowcaseSection from "@/components/TrustedShowcaseSection";
import LoyaltyCardShowcase from "@/components/LoyaltyCardShowcase";
import WhatsAppBillShowcase from "@/components/WhatsAppBillShowcase";
import MembershipShowcase from "@/components/MembershipShowcase";
import VirtualWalletShowcase from "@/components/VirtualWalletShowcase";
import { Check, Shield, ChevronDown, ChevronUp, X, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { STARTER_FEATURES, PRO_FEATURES, LOCAL_FEATURES, ADDON_CATALOG } from "@/lib/subscription-plans";
import { AddonTermsDialog, LOCAL_PLAN_TERMS } from "@/components/AddonTermsDialog";
import { useDbPlans } from "@/hooks/useDbPlans";
import { supabase } from "@/lib/supabase";

const ADDON_HIGHLIGHT = "hsl(var(--primary))";

const ADDON_VIDEOS: Record<string, { src: string; title: string }> = {
  whatsapp_bill:  { src: "/videos/whatsapp-bill-sharing.mp4", title: "WhatsApp Bill Sharing — Demo" },
  loyalty_card:   { src: "/videos/loyalty-card.mp4",          title: "Loyalty Card — Demo" },
  membership:     { src: "/videos/membership-card.mp4",       title: "Membership — Demo" },
  virtual_wallet: { src: "/videos/virtual-wallet.mp4",        title: "Virtual Wallet — Demo" },
};

const Index = () => {
  const navigate = useNavigate();
  const { starterPlans, proPlans, localPlans } = useDbPlans();
  const [selectedDuration, setSelectedDuration] = useState<3 | 6 | 12>(12);
  const [showAllFeatures, setShowAllFeatures] = useState(false);
  const INITIAL_FEATURES_COUNT = 8;
  const [addonPlans, setAddonPlans] = useState<Array<{ addon_key: string; duration_months: number; price: number }>>([]);
  const [videoAddon, setVideoAddon] = useState<string | null>(null);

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

  const starterPlan = starterPlans.find((p) => p.duration === selectedDuration);
  const proPlan = proPlans.find((p) => p.duration === selectedDuration);
  const localPlan = localPlans.find((p) => p.duration === selectedDuration);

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

          <section className="relative z-10 w-full bg-background mt-20 sm:mt-24 md:mt-28 lg:mt-32 overflow-hidden">
            <img
              src={localRmsBannerMobile.url}
              alt="India's First Local RMS — Store Management Software"
              className="w-full h-auto block md:hidden"
              loading="lazy"
            />
            <img
              src={localRmsBanner.url}
              alt="India's First Local RMS — Store Management Software"
              className="w-full h-auto hidden md:block"
              loading="lazy"
            />
          </section>



          <div className="relative bg-background">
            <div className="sticky top-0 bg-background">
              <LoyaltyCardShowcase />
            </div>
            <div className="sticky top-0 bg-background">
              <WhatsAppBillShowcase />
            </div>
            <div className="sticky top-0 bg-background">
              <MembershipShowcase />
            </div>
            <div className="sticky top-0 bg-transparent relative z-20">
              <VirtualWalletShowcase />
            </div>
          </div>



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


          <TestimonialsSection />

          <TrustedShowcaseSection />

          <section className="py-8 md:py-12">
            <div className="mx-auto px-4 md:px-8 lg:px-12 max-w-7xl">
              <div className="text-center mb-4">
                <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-primary shadow-sm mb-4">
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

              <div className="mb-6 sm:hidden">
                <div className="overflow-hidden rounded-[1.75rem] border border-border bg-card">
                  <table className="w-full table-fixed text-xs">
                    <thead>
                       <tr className="border-b border-border">
                         <th className="w-[40%] px-3 py-5 text-left align-top">
                           <div>
                             <span className="block text-[1.1rem] font-bold leading-none text-foreground">Key</span>
                             <span className="mt-1 block text-[1.1rem] font-bold leading-none text-foreground">Features</span>
                           </div>
                         </th>
                         <th className="w-[20%] border-l border-border px-2 py-5 text-center align-top">
                           <div className="space-y-1">
                             <span className="block text-base font-bold leading-none text-foreground">Local</span>
                             <div className="text-[10px] leading-4 text-muted-foreground">
                               <span className="block font-semibold text-foreground">₹{localPlan?.price.toLocaleString() ?? "799"}</span>
                               <span className="block">₹{localPlan?.perMonth ?? "266"}/mo</span>
                             </div>
                           </div>
                         </th>
                         <th className="w-[20%] border-l border-border px-2 py-5 text-center align-top">
                           <div className="space-y-1">
                             <span className="block text-base font-bold leading-none text-foreground">Starter</span>
                             <div className="text-[10px] leading-4 text-muted-foreground">
                               <span className="block font-semibold text-foreground">₹{starterPlan?.price.toLocaleString() ?? "999"}</span>
                               <span className="block">₹{starterPlan?.perMonth ?? "333"}/mo</span>
                             </div>
                           </div>
                         </th>
                         <th className="relative w-[20%] border-l border-primary/20 bg-primary/5 px-2 py-5 text-center align-top">
                           <Badge className="absolute top-1 right-1 h-4 rounded-full bg-primary px-1.5 py-0 text-[8px] font-semibold text-primary-foreground shadow-sm">
                             Popular
                           </Badge>
                           <div className="space-y-1">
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
                             <td className="px-3 py-3 text-left text-[13px] leading-5 text-foreground">{f.name}</td>
                             <td className="border-l border-border px-2 py-3 text-center">
                               {f.local ? <Check className="mx-auto h-5 w-5 text-foreground" /> : <X className="mx-auto h-4 w-4 text-muted-foreground/40" />}
                             </td>
                             <td className="border-l border-border px-2 py-3 text-center">
                               {f.starter ? <Check className="mx-auto h-5 w-5 text-foreground" /> : <X className="mx-auto h-4 w-4 text-muted-foreground/40" />}
                             </td>
                             <td className="border-l border-primary/20 bg-primary/5 px-2 py-3 text-center">
                               {f.pro ? <Check className="mx-auto h-5 w-5 text-primary" /> : <X className="mx-auto h-4 w-4 text-muted-foreground/40" />}
                             </td>
                           </tr>
                         );
                       })}
                       {ADDON_CATALOG.map((addon) => {
                         const price = getAddonPrice(addon.key) ?? addonPlans.find((p) => p.addon_key === addon.key && p.duration_months === 12)?.price ?? null;
                         return (
                           <tr key={`m-addon-${addon.key}`} style={{ backgroundColor: ADDON_HIGHLIGHT }}>
                             <td colSpan={4} className="px-3 py-3">
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  {ADDON_VIDEOS[addon.key] && (
                                    <button
                                      type="button"
                                      onClick={() => setVideoAddon(addon.key)}
                                      className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-white/25 hover:bg-white/40 transition-colors shrink-0"
                                      title="Watch demo"
                                    >
                                      <Play className="w-3 h-3 text-white fill-white" />
                                    </button>
                                  )}
                                  <div className="min-w-0">
                                    <div className="text-white font-semibold text-[13px] leading-tight">{addon.name}</div>
                                    <div className="text-[9px] text-white/70 uppercase tracking-wide mt-0.5">Add-on</div>
                                  </div>
                                </div>
                                <div className="text-white text-right shrink-0">
                                  {price !== null ? (
                                    <>
                                      <span className="text-[13px] font-bold whitespace-nowrap">₹{price.toLocaleString()}</span>
                                      <span className="text-[10px] text-white/80 ml-0.5">/{selectedDuration}mo</span>
                                    </>
                                  ) : (
                                    <span className="text-white/70 text-xs italic">—</span>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
              </div>
            </div>

              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-sm border-separate border-spacing-x-3 border-spacing-y-0">
                  <thead>
                    <tr>
                      <th className="text-left p-5 w-[28%] border border-border rounded-t-xl bg-card">
                        <div>
                          <span className="text-lg font-bold text-foreground">Key Features</span>
                          <p className="text-xs text-muted-foreground mt-1 font-normal">Here are the key features that highlight our plans:</p>
                        </div>
                      </th>
                      <th className="text-left p-5 w-[24%] border border-border rounded-t-xl bg-card">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xl font-bold text-foreground">Local</span>
                            <AddonTermsDialog {...LOCAL_PLAN_TERMS} compact variant="neutral" label="Local Plan Terms" />
                          </div>
                          <div className="text-xs text-muted-foreground">
                            ₹{localPlan?.price.toLocaleString() ?? "799"} @₹{localPlan?.perMonth ?? "266"}/mo
                            <span className="block mt-0.5 text-[10px]">Data stays on your device</span>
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
                      <th className="text-left p-5 w-[24%] border border-border rounded-t-xl bg-card">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xl font-bold text-foreground">Starter</span>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            ₹{starterPlan?.price.toLocaleString() ?? "999"} @₹{starterPlan?.perMonth ?? "333"}/mo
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
                      <th className="text-left p-5 w-[24%] border-2 border-primary rounded-t-xl bg-primary/5">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xl font-bold text-foreground">Pro</span>
                            <Badge className="bg-primary text-primary-foreground text-xs px-3 py-0.5 rounded-full font-semibold">
                              Popular
                            </Badge>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            ₹{proPlan?.price.toLocaleString() ?? "1,999"} @₹{proPlan?.perMonth ?? "666"}/mo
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
                            {f.local ? <Check className="w-5 h-5 text-muted-foreground mx-auto" /> : <X className="w-4 h-4 text-muted-foreground/30 mx-auto" />}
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
                    <tr>
                      <td colSpan={4} className="p-0 pt-2">
                        <div className="rounded-xl overflow-hidden" style={{ backgroundColor: ADDON_HIGHLIGHT }}>
                          {ADDON_CATALOG.map((addon, i) => {
                            const price = getAddonPrice(addon.key) ?? addonPlans.find((p) => p.addon_key === addon.key && p.duration_months === 12)?.price ?? null;
                            return (
                              <div
                                key={`addon-row-${addon.key}`}
                                className={`px-4 py-3 grid grid-cols-[minmax(0,36%)_1fr_auto] items-center gap-4 ${i > 0 ? "border-t border-white/15" : ""}`}
                              >
                                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                                  <span className="font-semibold text-white text-sm">{addon.name}</span>
                                  <span className="text-[10px] uppercase tracking-wide bg-white/20 text-white px-2 py-0.5 rounded-full whitespace-nowrap">Add-on</span>
                                  {ADDON_VIDEOS[addon.key] && (
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); setVideoAddon(addon.key); }}
                                      title="Watch demo"
                                      className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-white/25 hover:bg-white/40 transition-colors shrink-0"
                                    >
                                      <Play className="w-3.5 h-3.5 text-white fill-white" />
                                    </button>
                                  )}
                                </div>
                                <p className="text-xs text-white/90 leading-snug min-w-0">{addon.description}</p>
                                <div className="text-white shrink-0 text-right">
                                  {price !== null ? (
                                    <>
                                      <span className="text-base md:text-lg font-bold whitespace-nowrap">₹{price.toLocaleString()}</span>
                                      <span className="text-[11px] text-white/80 ml-1">/{selectedDuration}mo</span>
                                    </>
                                  ) : (
                                    <span className="text-white/70 text-xs italic">N/A</span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <button
                onClick={() => setShowAllFeatures(!showAllFeatures)}
                className="w-full mt-4 py-3 rounded-xl border border-border bg-card text-foreground font-semibold text-sm hover:bg-muted transition-colors flex items-center justify-center gap-2"
              >
                {showAllFeatures ? (
                  <>
                    Show Less <ChevronUp className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    Show More <ChevronDown className="w-4 h-4" />
                  </>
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

        <Dialog open={!!videoAddon} onOpenChange={(o) => !o && setVideoAddon(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{videoAddon ? ADDON_VIDEOS[videoAddon].title : ""}</DialogTitle>
            </DialogHeader>
            {videoAddon && (
              <video
                src={ADDON_VIDEOS[videoAddon].src}
                controls
                autoPlay
                playsInline
                className="w-full rounded-lg bg-black"
              />
            )}
          </DialogContent>
        </Dialog>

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
