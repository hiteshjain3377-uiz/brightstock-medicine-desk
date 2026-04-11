import menufyLogo from "@/assets/menufy-logo.png";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Hero195 } from "@/components/ui/hero-195";
import { FeaturesGrid } from "@/components/ui/features-grid";
import StackingCards from "@/components/ui/stacking-card";
import { FAQSection } from "@/components/ui/faq-section";
import { ReactLenis } from "lenis/react";
import ContactQueryFooterSection from "@/components/ContactQueryFooterSection";
import { Check, Minus, Shield } from "lucide-react";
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

  const starterPlan = starterPlans.find(p => p.duration === selectedDuration);
  const proPlan = proPlans.find(p => p.duration === selectedDuration);

  const allFeatures = [
    ...STARTER_FEATURES.map(f => ({ name: f, starter: true, pro: true })),
    ...PRO_FEATURES.map(f => ({ name: f, starter: false, pro: true })),
  ];

  return (
    <ReactLenis root>
      <div className="min-h-screen bg-background flex flex-col">
        {/* Header */}
        <header className="relative z-10 px-4 md:px-8 py-4 md:py-6 flex justify-between items-center">
          <img
            src={menufyLogo}
            alt="MENUfy by Bisionn"
            className="h-8 sm:h-10 select-none"
          />
        </header>

        {/* Hero Section */}
        <main className="relative z-10 flex-1">
          <Hero195 />
          <FeaturesGrid />

          <StackingCards
            title="Add-On Attributes"
            subtitle="Enhance your operations with these powerful add-on features."
            projects={addOnFeatures}
          />

          {/* Subscription Plans Section */}
          <section className="py-16 md:py-24">
            <div className="container mx-auto px-4 max-w-5xl">
              <div className="text-center mb-10">
                <h2 className="text-3xl md:text-4xl font-extrabold mb-3 text-foreground leading-tight">
                  Simple, Transparent Pricing
                </h2>
                <p className="text-muted-foreground max-w-lg mx-auto text-sm md:text-base">
                  Zero hidden fees. Zero surprise charges. Pick a plan. Start growing.
                </p>
              </div>

              {/* Duration Selector */}
              <div className="flex justify-center gap-3 mb-10">
                {([3, 6, 12] as const).map(d => (
                  <button
                    key={d}
                    onClick={() => setSelectedDuration(d)}
                    className={`relative px-6 py-3 rounded-full text-sm font-semibold transition-all duration-200 ${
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

              {/* Comparison Table */}
              <Card className="border-border shadow-sm overflow-hidden mb-8">
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-secondary/50">
                        <th className="text-left p-5 w-[34%]">
                          <span className="text-2xl font-black uppercase text-primary tracking-wide">FEATURES</span>
                        </th>
                        <th className="text-center p-5 w-[22%] border-l border-border">
                          <div className="space-y-1.5">
                            <span className="text-lg font-bold text-foreground">Starter</span>
                            <div className="text-2xl font-extrabold text-foreground">
                              ₹{starterPlan?.price.toLocaleString() ?? "999"}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              ₹{starterPlan?.perMonth ?? "333"}/mo
                            </div>
                            {starterPlan?.savings && (
                              <span className="inline-block bg-green-100 text-green-700 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                                Save ₹{starterPlan.savings.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </th>
                        <th className="text-center p-5 bg-primary/10 w-[22%] border-l border-border">
                          <div className="space-y-1.5">
                            <span className="text-lg font-bold text-foreground">Pro</span>
                            <div className="text-2xl font-extrabold text-primary">
                              ₹{proPlan?.price.toLocaleString() ?? "1,999"}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              ₹{proPlan?.perMonth ?? "666"}/mo
                            </div>
                            {proPlan?.savings && (
                              <span className="inline-block bg-primary/10 text-primary text-xs font-semibold px-2.5 py-0.5 rounded-full">
                                Save ₹{proPlan.savings.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {allFeatures.map((f, i) => (
                        <tr key={f.name} className={`${i % 2 === 0 ? "bg-card" : "bg-secondary/30"} transition-colors`}>
                          <td className="p-3.5 pl-5 font-medium text-foreground">{f.name}</td>
                          <td className="p-3.5 text-center border-l border-border">
                            {f.starter ? <Check className="w-5 h-5 text-green-500 mx-auto" /> : <Minus className="w-5 h-5 text-muted-foreground/30 mx-auto" />}
                          </td>
                          <td className="p-3.5 text-center border-l border-border">
                            {f.pro ? <Check className="w-5 h-5 text-primary mx-auto" /> : <Minus className="w-5 h-5 text-muted-foreground/30 mx-auto" />}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-border bg-secondary/30">
                        <td className="p-5"></td>
                        <td className="p-5 text-center border-l border-border">
                          <Button
                            variant="outline"
                            className="w-full rounded-full"
                            onClick={() => navigate("/admin/login")}
                          >
                            Get Started
                          </Button>
                        </td>
                        <td className="p-5 text-center border-l border-border">
                          <Button
                            className="w-full rounded-full"
                            onClick={() => navigate("/admin/login")}
                          >
                            Get Started
                          </Button>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </CardContent>
              </Card>

              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Shield className="w-4 h-4" />
                <span>Secure payment • Instant activation after verification</span>
              </div>
            </div>
          </section>

          <FAQSection />
          <ContactQueryFooterSection />
        </main>

        {/* Footer */}
        <footer className="relative z-10 text-center py-4 md:py-6 text-muted-foreground text-xs md:text-sm">
          <p className="mb-1">© 2025 MENUfy. All rights reserved.</p>
          <a
            href="http://bleuaiofficial.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:text-primary/80 transition-colors font-medium"
          >
            POWERED BY BLEU
          </a>
        </footer>
      </div>
    </ReactLenis>
  );
};

export default Index;
