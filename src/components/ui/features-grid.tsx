import desktopAsset from "@/assets/features/features-retail-desktop.webp.asset.json";
import tabletAsset from "@/assets/features/features-retail-tablet.webp.asset.json";
import mobileAsset from "@/assets/features/features-retail-mobile.webp.asset.json";
const featuresBentoDesktop = desktopAsset.url;
const featuresBentoTablet = tabletAsset.url;
const featuresBentoMobile = mobileAsset.url;
import S5 from "@/assets/features/S5.png";
import { BarChart3, ScanBarcode, Boxes, BookOpen, Wallet } from "lucide-react";

const addonFeatures = [
  {
    icon: ScanBarcode,
    title: "Barcode Billing & Label Printing",
    description: "Scan or paste barcodes to bill instantly, generate unique barcodes and print custom-size labels.",
  },
  {
    icon: Boxes,
    title: "Inventory & Stock Tracking",
    description: "Stock updates with every sale — track units, batches, MFG and expiry dates, HSN and SKU codes.",
  },
  {
    icon: BookOpen,
    title: "Customer Khata & Dues",
    description: "Record credit sales and pending payments per customer, and clear dues on the next bill.",
  },
  {
    icon: BarChart3,
    title: "Sales Analytics & Reports",
    description: "See best sellers, slow-moving stock, peak hours and daily cash reports in real time.",
  },
  {
    icon: Wallet,
    title: "Multiple Cash Counters with Analytics",
    description: "Run multiple counters with per-counter cash register, expenses and detailed analytics.",
  },
];

export const FeaturesGrid = () => {
  return (
    <section className="pt-8 md:pt-12 pb-4 md:pb-6">
      <div className="mx-auto px-2 sm:px-4 md:px-6 lg:px-10">
        <div className="mb-12 text-center">
          <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-primary shadow-sm mb-6">
            Features
          </span>
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl">
            Powerful Tools for Modern Retail Stores
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            Fast billing, barcode inventory, and smart analytics — 
            we handle the tech so you can focus on selling.
          </p>
        </div>
        <div className="w-full">
          {/* Desktop (1024px+) */}
          <img
            src={featuresBentoDesktop}
            alt="SALEzy Features - Multi-Store Management, Analytics, Chatbot Support, Promotions, POS Billing, QR Code Digital Catalog"
            className="hidden lg:block w-full h-auto rounded-2xl"
            loading="lazy"
          />
          {/* Tablet (640px–1023px) */}
          <img
            src={featuresBentoTablet}
            alt="SALEzy Features"
            className="hidden sm:block lg:hidden w-full h-auto rounded-2xl"
            loading="lazy"
          />
          {/* Mobile (<640px) */}
          <img
            src={featuresBentoMobile}
            alt="SALEzy Features"
            className="block sm:hidden w-full h-auto rounded-2xl"
            loading="lazy"
          />
        </div>

        {/* Add-on features left + Monitor mockup right */}
        <div className="grid grid-cols-1 md:grid-cols-[55%_45%] gap-4 mt-10 md:mt-14 items-center">
          {/* Left: Add-on features list */}
          <div className="space-y-0 sm:space-y-0 md:space-y-0 lg:space-y-2 pl-4 sm:pl-8 md:pl-12 lg:pl-40 pr-0 md:pr-4 -mt-4">
            <h3 className="text-xl md:text-[1.35rem] lg:text-2xl font-bold text-foreground mb-2 md:mb-3 lg:mb-5">More Features</h3>
            {addonFeatures.map((feature) => (
              <div key={feature.title} className="flex items-start gap-3 md:gap-3 lg:gap-4 p-2 sm:p-2 md:p-2.5 lg:p-4 rounded-xl hover:bg-muted/50 transition-colors">
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mt-0.5">
                  <feature.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-semibold text-foreground text-sm md:text-[0.9rem] lg:text-base">{feature.title}</p>
                  <p className="text-muted-foreground text-xs md:text-[0.8rem] lg:text-sm leading-relaxed">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Right: Monitor mockup */}
          <div className="flex justify-end">
            <img
              src={S5}
              alt="SALEzy Retail Management on Desktop"
              className="w-full h-auto"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
