import { Shield } from "lucide-react";
import menufyLogo from "@/assets/menufy-logo.png";
import { useNavigate } from "react-router-dom";
import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
  const [clickCount, setClickCount] = useState(0);
  const [showSuperAdminDialog, setShowSuperAdminDialog] = useState(false);
  const clickTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleLogoClick = () => {
    if (clickTimeoutRef.current) {
      clearTimeout(clickTimeoutRef.current);
    }
    const newCount = clickCount + 1;
    setClickCount(newCount);

    if (newCount >= 5) {
      setShowSuperAdminDialog(true);
      setClickCount(0);
      return;
    }

    clickTimeoutRef.current = setTimeout(() => {
      setClickCount(0);
    }, 2000);
  };

  return (
    <ReactLenis root>
      <div className="min-h-screen bg-background flex flex-col">
        {/* Header */}
        <header className="relative z-10 px-4 md:px-8 py-4 md:py-6 flex justify-between items-center">
          <img
            src={menufyLogo}
            alt="MENUfy by Bisionn"
            onClick={handleLogoClick}
            className="h-8 sm:h-10 cursor-pointer select-none"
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

        {/* Super Admin Dialog */}
        <Dialog open={showSuperAdminDialog} onOpenChange={setShowSuperAdminDialog}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
                  <Shield className="w-5 h-5 text-primary-foreground" />
                </div>
                Super Admin Access
              </DialogTitle>
              <DialogDescription>
                Access the Super Admin dashboard to manage all stores, generate access codes, and oversee the entire platform.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-3 mt-4">
              <Button
                onClick={() => {
                  setShowSuperAdminDialog(false);
                  navigate("/super-admin/login");
                }}
                className="w-full"
              >
                <Shield className="w-4 h-4 mr-2" />
                Continue to Super Admin Login
              </Button>
              <Button variant="outline" onClick={() => setShowSuperAdminDialog(false)} className="w-full">
                Cancel
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </ReactLenis>
  );
};

export default Index;
