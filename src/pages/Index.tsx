import menufyLogo from "@/assets/menufy-logo.png";
import { useNavigate } from "react-router-dom";
import { Hero195 } from "@/components/ui/hero-195";
import { FeaturesGrid } from "@/components/ui/features-grid";
import StackingCards from "@/components/ui/stacking-card";
import { FAQSection } from "@/components/ui/faq-section";
import { ReactLenis } from "lenis/react";
import ContactQueryFooterSection from "@/components/ContactQueryFooterSection";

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
