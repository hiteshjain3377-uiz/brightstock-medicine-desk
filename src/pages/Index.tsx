import menufyLogo from "@/assets/menufy-logo.png";
import bisionnLogo from "@/assets/bisionn-logo.png";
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
...
        {/* Footer inside red section */}
        <footer className="relative z-10 bg-primary py-8 text-center text-xs md:text-sm">
          <div className="mx-auto mb-4 flex w-fit items-center justify-center rounded-2xl bg-background/95 px-5 py-3 shadow-sm">
            <img
              src={bisionnLogo}
              alt="Bisionn logo"
              className="h-12 w-auto object-contain md:h-14"
            />
          </div>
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
